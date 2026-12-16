import 'server-only'
import { readFile, readdir } from 'node:fs/promises'
import { Day, type Prompt } from '@/content/schema'
import { singapore, regionAt } from '../journey'
import { runMeters } from '../timeline/run'
import { kmBetween } from '../distance'
import { z } from 'zod'
import { GRACE, SECONDS, SIZE, dayNumber } from '../config'
import { addDays } from '../day'
import { normalize } from '../normalize'
import { code } from '../destinations'
import { tiers, decideTier, buildCurve, seedRarerThan, liveRarerThan, rarity } from '../tiers'
import { SavedSchema, type Saved, type SubmitRes } from '../api'
import { managed, type Query } from './database'
import { Problem, issue, verify, digest, seal, unseal } from './security'
let catalog: Promise<string[]> | undefined
const sets = new Map<string, Day>()
export async function daily(day: string, round = 0) {
  const folder = process.cwd() + '/content/days/'
  const files = await (catalog ??= readdir(folder).then((list) =>
    list.filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort(),
  ))
  if (!files.length) throw new Problem('The question bank is unavailable.', 503)
  const delta = Math.floor((Date.parse(day) - Date.parse(files[0].slice(0, 10))) / 86400000)
  const file = files[(((delta + round * 5) % files.length) + files.length) % files.length]
  let source = sets.get(file)
  if (!source) {
    source = Day.parse(JSON.parse(await readFile(folder + file, 'utf8')))
    if (file !== source.date + '.json') throw new Problem('Invalid prompt date.', 503)
    sets.set(file, source)
  }
  return { ...source, date: day }
}
export function publicSet({ date: day, prompts }: Day) {
  return { day, number: dayNumber(day), prompts: prompts.map(({ text, id }) => ({ text, id })) }
}
const signed = (key: string) => key.startsWith('u:')
const Card = z.strictObject({
  day: z.iso.date(),
  player: z.string(),
  id: z.uuid(),
  round: z.number().int().nonnegative(),
  results: z.array(SavedSchema).max(SIZE),
})
type Card = z.infer<typeof Card>
export type Attempt = { id: string; round: number; receipt?: string }
function readCard(key: string, day: string, attempt: Attempt) {
  if (!attempt.receipt) return { day, player: key, id: attempt.id, round: attempt.round, results: [] }
  const card = Card.parse(unseal(attempt.receipt))
  if (card.day !== day || card.player !== key || card.id !== attempt.id || card.round !== attempt.round)
    throw new Problem('This game has ended. Start a new run.', 409)
  return card
}
export async function profile(q: Query, key: string, day: string) {
  const empty = {
    local: !managed,
    signedIn: signed(key),
    cityId: singapore.id,
    results: [] as Saved[],
    history: [] as { day: string; total: number }[],
    rank: null as number | null,
    streak: 0,
    round: 0,
    best: 0,
    playerName: null as string | null,
  }
  if (!signed(key)) return empty
  const [account] = await q<{ streak: number; last_day: string }>(
    'select streak,last_day from planet.player where key=$1',
    [key],
  )
  const [latest] = await q<{ results: Saved[]; round_number: number }>(
    'select results,round_number from planet.run where player=$1 and day=$2 order by finished_at desc limit 1',
    [key, day],
  )
  const [best] = await q<{ results: Saved[]; total: number }>(
    'select results,total from planet.player_day where player=$1 and day=$2 and completed and signed',
    [key, day],
  )
  const history = await q<{ day: string; total: number }>(
    'select day,total from planet.player_day where player=$1 and signed and completed order by day desc limit 30',
    [key],
  )
  const [position] = best
    ? await q<{ rank: number }>(
        'select (1+count(*))::int as rank from planet.player_day where signed and completed and day=$1 and total>$2',
        [day, best.total],
      )
    : []
  return {
    ...empty,
    history,
    playerName: 'Player ' + digest(day + key).slice(0, 6),
    best: best?.total ?? 0,
    rank: position?.rank ?? null,
    round: latest?.round_number ?? 0,
    results: latest?.results ?? best?.results ?? [],
    streak: account?.last_day >= addDays(day, -1) ? account.streak : 0,
  }
}

const clockFor = (card: Card, receipt = '') =>
  digest(
    'clock:' + JSON.stringify([card.player, card.day, card.id, card.round, card.results.length, receipt]),
  )
export async function start(q: Query, key: string, set: Day, id: string, now: number, attempt: Attempt) {
  const card = readCard(key, set.date, attempt)
  if (set.prompts[card.results.length]?.id !== id) throw new Problem('This prompt is not available.', 409)
  const clock = clockFor(card, attempt.receipt)
  const [row] = await q<{ started: string; used: boolean }>(
    `insert into planet.clock(digest,started) values($1,$2)
  on conflict(digest) do update set started=planet.clock.started returning started,used`,
    [clock, now],
  )
  if (row.used) throw new Problem('Already submitted.', 409)
  const serverStart = Number(row.started)
  return { serverStart, now, token: issue({ day: set.date, id, player: key, start: serverStart, clock }) }
}

async function score(
  q: Query,
  prompt: Prompt,
  answer: string,
  persist: boolean,
  previous: number,
): Promise<SubmitRes> {
  const id = prompt.id,
    normalized = normalize(answer)
  const match = prompt.answers.find((a) => a.aliases.includes(normalized))
  if (!match) {
    if (persist && normalized)
      await q(
        'insert into planet.unmatched values ($1,$2,1) on conflict(prompt,normalized) do update set n=planet.unmatched.n+1',
        [id, normalized],
      )
    return {
      tier: 0,
      points: 0,
      rank: tiers[0].rank,
      destination: regionAt(runMeters(previous)),
      km: 0,
      ms: 0,
      hops: 0,
      rarerThanPct: 0,
      sharePct: 0,
      curve: [],
      mostCommon: '',
    }
  }
  // Lock the total before touching individual answers, so concurrent players see a consistent distribution.
  const [total] = await q<{ n: number }>(
    persist
      ? 'insert into planet.prompt_total values($1,1) on conflict(prompt) do update set n=planet.prompt_total.n+1 returning n'
      : 'select coalesce((select n from planet.prompt_total where prompt=$1),0) as n',
    [id],
  )
  const [count] = await q<{ n: number }>(
    persist
      ? 'insert into planet.answer_count values($1,$2,1) on conflict(prompt,answer) do update set n=planet.answer_count.n+1 returning n'
      : 'select coalesce((select n from planet.answer_count where prompt=$1 and answer=$2),0) as n',
    [id, match.name],
  )
  const tier = decideTier(match.seedTier, count.n, total.n)
  const { rank, points } = tiers[tier]
  const live = total.n >= rarity.min
  const rows = live
    ? await q<{ answer: string; n: number }>(
        'select answer,n from planet.answer_count where prompt=$1 order by n desc,answer',
        [id],
      )
    : []
  const counts = live ? rows.map((r) => r.n) : tiers.slice(1).map((t) => t.seedShare)
  const destination = regionAt(runMeters(previous + points))
  const km = Math.round(kmBetween(singapore, destination))
  return {
    tier,
    rank,
    points,
    destination,
    km,
    ms: Math.round(3 + km / 95),
    hops: 1 + Math.round(km / 550),
    curve: buildCurve(counts),
    sharePct: live ? Math.round((1000 * count.n) / total.n) / 10 : tiers[tier].seedShare,
    mostCommon: live
      ? rows[0].answer
      : prompt.answers.reduce((a, b) => (b.seedTier < a.seedTier ? b : a)).name,
    rarerThanPct: live ? liveRarerThan(counts, count.n) : seedRarerThan(tier),
  }
}
async function record(q: Query, key: string, card: Card, guestStreak = 0) {
  const { day, results, id, round } = card
  if (!signed(key) || results.length !== SIZE)
    throw new Problem('Finish five answers to join the leaderboard.', 409)
  const total = results.reduce((sum, x) => sum + x.result.points, 0)
  const saved = await q(
    'insert into planet.run(id,player,day,round_number,results,total) values($1,$2,$3,$4,$5,$6) on conflict do nothing returning id',
    [id, key, day, round, JSON.stringify(results), total],
  )
  if (!saved.length) return
  await q(
    `insert into planet.player_day(player,day,signed,results,total,completed) values($1,$2,true,$3,$4,true)
  on conflict(player,day) do update set results=excluded.results,total=excluded.total,completed=true,signed=true
  where not planet.player_day.completed or excluded.total>planet.player_day.total`,
    [key, day, JSON.stringify(results), total],
  )
  await q('insert into planet.player(key,city) values($1,$2) on conflict(key) do update set city=$2', [
    key,
    singapore.id,
  ])
  await q(
    'update planet.player set last_day=$2, streak=case when last_day=$2 then streak when last_day=$3 then streak+1 else 1 end where key=$1',
    [key, day, addDays(day, -1)],
  )
  // The local streak is cosmetic. Ranking uses only the signed result above.
  await q(
    'update planet.player set streak=greatest(streak,$2),best=greatest(best,streak,$2) where key=$1',
    [key, guestStreak],
  )
}

export async function submit(
  q: Query,
  key: string,
  set: Day,
  req: Attempt & { token: string; answer: string },
  now: number,
) {
  const day = set.date,
    card = readCard(key, day, req)
  const { id, start, clock } = verify(req.token, key, day)
  const prompt = set.prompts[card.results.length]
  if (prompt?.id !== id || clock !== clockFor(card, req.receipt) || now < start)
    throw new Problem('Invalid prompt.', 409)
  const changed = await q(
    'update planet.clock set used=true where digest=$1 and started=$2 and not used returning digest',
    [clock, start],
  )
  if (!changed.length) throw new Problem('Already submitted.', 409)
  const answer = now - start > (SECONDS + GRACE) * 1000 ? '' : req.answer.trim()
  const result = await score(
    q,
    prompt,
    answer,
    signed(key),
    card.results.reduce((sum, x) => sum + x.result.points, 0),
  )
  card.results.push({ result, answer, cityId: singapore.id })
  if (signed(key)) {
    if (card.results.length === SIZE) await record(q, key, card)
    const { destination, tier, ms } = result
    const [{ n }] = await q<{ n: number }>(
      'insert into planet.daily_count values ($1,1) on conflict(day) do update set n=planet.daily_count.n+1 returning n',
      [day],
    )
    await q(
      `insert into planet.recent_ping values ($1,$2,$3,$4,$5,$6,$7,now())
    on conflict(slot) do update set day=$2,n=$3,city=$4,region=$5,ms=$6,tier=$7,at=now()`,
      [n % 50, day, n, singapore.city, tier ? code(tier, destination) : '404', ms, tier],
    )
  }
  return { ...result, receipt: seal(card), accepted: answer }
}
export async function claim(
  q: Query,
  key: string,
  guest: string,
  day: string,
  receipt?: string,
  guestStreak = 0,
) {
  if (receipt) {
    const card = Card.parse(unseal(receipt))
    if (card.player !== guest || card.day !== day) throw new Problem('Invalid guest score.', 403)
    await record(q, key, card, guestStreak)
  }
  return profile(q, key, day)
}
export async function recent(q: Query, day: string) {
  const pings = await q(
    'select city as "cityName",region as "regionCode",ms,tier from planet.recent_ping where day=$1 order by n desc limit 50',
    [day],
  )
  const [counter] = await q<{ n: number }>('select n from planet.daily_count where day=$1', [day])
  return { pings, count: counter?.n ?? 0 }
}
export async function leaders(q: Query, day: string) {
  const rows = await q<{ player: string; total: number; rank: number }>(
    'select player,total,rank() over(order by total desc)::int as rank from planet.player_day where signed and completed and day=$1 order by total desc,player limit 50',
    [day],
  )
  return rows.map(({ player, total, rank }) => ({
    name: 'Player ' + digest(day + player).slice(0, 6),
    total,
    rank,
  }))
}
