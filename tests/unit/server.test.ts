import { describe, it, expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { transaction as tx } from '@/lib/server/database'
import { login, guestKey, limit } from '@/lib/server/security'
import {
  daily,
  publicSet,
  start,
  submit,
  claim,
  type Attempt,
  profile,
  recent,
  leaders,
} from '@/lib/server/game'
import { regionLadder, regionAt, singapore, journey } from '@/lib/journey'
import { tiers } from '@/lib/tiers'
import { offset } from '@/components/game/RollingNumber'
process.env.PTP_DATA_DIR = 'memory://'
const day = '2026-12-16',
  now = Date.parse(day + 'T12:20:00Z')
const key = guestKey(randomUUID())
const fresh = (round = 0): Attempt => ({ id: randomUUID(), round })
async function playRun(player: string, round: number, misses = false) {
  const attempt = fresh(round)
  const set = await daily(day, round)
  let total = 0
  for (const prompt of set.prompts) {
    const { token } = await tx((q) => start(q, player, set, prompt.id, now, attempt))
    const answer = misses ? '' : prompt.answers[0].aliases[0]
    const result = await tx((q) => submit(q, player, set, { ...attempt, token, answer }, now + 1))
    attempt.receipt = result.receipt
    total += result.points
    expect(result.destination).toEqual(regionAt(total * 10))
  }
  return { ...attempt, total }
}
it('uses increasing distances from Singapore and keeps the total across misses', () => {
  expect(regionAt(0).city).toBe('Singapore')
  expect(regionAt(2000).code).toBe('us-west-1')
  expect(regionAt(4000).city).toBe('Querétaro')
  for (const [i, r] of regionLadder.entries()) {
    expect(regionAt(r.meters).code).toBe(r.code)
    if (i) {
      expect(r.km).toBeGreaterThan(regionLadder[i - 1].km)
      expect(regionAt(r.meters - 1).code).toBe(regionLadder[i - 1].code)
    }
  }
  const run = ([6, 5, 3, 1, 0] as const).map((tier) => ({ result: { points: tiers[tier].points, tier } }))
  expect(journey(run)).toMatchObject({ meters: 1600, station: { city: 'Spain' } })
  expect(journey([...run].reverse()).station).toEqual(journey(run).station)
})
describe('daily game', () => {
  it('exposes only questions and ids', async () => {
    const set = publicSet(await daily(day))
    for (const p of set.prompts) expect(Object.keys(p)).toEqual(['text', 'id'])
    expect(JSON.stringify(set)).not.toMatch(/DynamoDB|aliases|seedTier/)
  })
  it('locks each clock, rejects another player and serializes double submits', async () => {
    const attempt = fresh()
    const set = await daily(day),
      id = set.prompts[0].id
    await expect(tx((q) => start(q, key, set, set.prompts[1].id, now, attempt))).rejects.toMatchObject({
      status: 409,
    })
    const { token } = await tx((q) => start(q, key, set, id, now, attempt))
    expect((await tx((q) => start(q, key, set, id, now + 7000, attempt))).serverStart).toBe(now)
    const req = { token, answer: ' aws Data Sync ', ...attempt }
    await expect(tx((q) => submit(q, key + '2', set, req, now))).rejects.toMatchObject({ status: 403 })
    await expect(tx((q) => submit(q, key, set, { ...req, token: token + '!' }, now))).rejects.toMatchObject(
      { status: 403 },
    )
    const results = await Promise.allSettled(
      [0, 1].map(() => tx((q) => submit(q, key, set, req, now + 18000))),
    )
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(results).toContainEqual(
      expect.objectContaining({ status: 'fulfilled', value: expect.objectContaining({ tier: 1 }) }),
    )
    expect((await tx((q) => profile(q, key, day))).results).toEqual([])
  })
  it('expires late answers and binds the receipt to the player and run', async () => {
    const a = fresh(),
      set = await daily(day)
    const { token } = await tx((q) => start(q, key, set, set.prompts[0].id, now, a))
    const late = await tx((q) => submit(q, key, set, { ...a, token, answer: 'DataSync' }, now + 18001))
    expect(late).toMatchObject({ tier: 0, accepted: '' })
    a.receipt = late.receipt
    for (const bad of [
      { ...a, id: randomUUID() },
      { ...a, receipt: a.receipt + 'x' },
      { ...a, round: 1 },
    ]) {
      await expect(tx((q) => start(q, key, set, set.prompts[1].id, now, bad))).rejects.toThrow()
    }
    await expect(tx((q) => claim(q, 'u:example', key, day, a.receipt))).rejects.toMatchObject({
      status: 409,
    })
  })
  it('keeps guests browser-only, imports once and preserves the best score over unlimited retries', async () => {
    const guest = await playRun(key, 0)
    expect(guest.total).toBeGreaterThan(0)
    expect(await tx((q) => leaders(q, day))).toEqual([])
    expect((await tx((q) => recent(q, day))).count).toBe(0)
    for (const name of ['run', 'player_day', 'answer_count', 'unmatched', 'player', 'prompt_total']) {
      expect(await tx((q) => q('select * from planet.' + name))).toEqual([])
    }
    const user = await login('local@example.com', 'local-test-pass', true)
    expect(await login('local@example.com', 'local-test-pass', false)).toBe(user)
    await expect(login('local@example.com', 'incorrect!', false)).rejects.toMatchObject({ status: 401 })
    await expect(
      tx((q) => claim(q, user, guestKey(randomUUID()), day, guest.receipt)),
    ).rejects.toMatchObject({ status: 403 })
    const saved = await tx((q) => claim(q, user, key, day, guest.receipt, 7))
    expect(saved).toMatchObject({
      rank: 1,
      streak: 7,
      cityId: singapore.id,
      signedIn: true,
      best: guest.total,
    })
    await tx((q) => claim(q, user, key, day, guest.receipt))
    expect((await daily(day, 1)).prompts).not.toEqual((await daily(day)).prompts)
    await playRun(user, 1, true)
    const latest = await tx((q) => profile(q, user, day))
    expect(latest).toMatchObject({ round: 1, streak: 7, best: guest.total })
    expect(latest.results.map((x) => x.result.points)).toEqual([0, 0, 0, 0, 0])
    expect(await tx((q) => leaders(q, day))).toMatchObject([{ rank: 1, total: guest.total }])
    expect(await tx((q) => q('select id from planet.run'))).toHaveLength(2)
    expect((await tx((q) => profile(q, key, day))).results).toEqual([])
  })
  it('updates an existing account when a later signed run improves its score', async () => {
    const user = 'u:' + randomUUID()
    await playRun(user, 0, true)
    const better = await playRun(user, 1)
    expect(better.total).toBeGreaterThan(0)
    const saved = await tx((q) => profile(q, user, day))
    expect(saved).toMatchObject({ best: better.total, streak: 1, history: [{ day, total: better.total }] })
    const rows = await tx((q) => leaders(q, day))
    expect(rows.filter((row) => row.name === saved.playerName)).toEqual([
      { name: saved.playerName, rank: saved.rank, total: better.total },
    ])
  })
  it('cycles through every question set before repeating, including after the authored dates', async () => {
    const future = '2028-02-29'
    const sets = await Promise.all(Array.from({ length: 37 }, (_, round) => daily(future, round)))
    const ids = sets.map((set) => set.prompts[0].id)
    expect(new Set(ids.slice(0, 36)).size).toBe(36)
    expect(ids[36]).toBe(ids[0])
    expect(sets.every((set) => set.date === future)).toBe(true)
  })
  it('enforces a rolling minute per bucket', async () => {
    for (let i = 0; i < 10; i++) await limit(['ip', 'user' + i], now + i)
    await expect(limit(['ip', 'other'], now + 59999)).rejects.toMatchObject({ status: 429 })
    await limit(['ip'], now + 60001)
  })
  it('moves each number window by 1.2em per digit', () => {
    expect(offset('9')).toBeCloseTo(-10.8)
    expect(offset('0')).toBeCloseTo(0)
  })
})

it('uses the counted distribution at 50 submissions and keeps only 50 public pings', async () => {
  const set = await daily('2026-12-17')
  const prompt = set.prompts[0]
  const time = Date.parse('2026-12-17T12:00:00Z')
  const play = async (answer: string) => {
    const player = 'u:' + randomUUID(),
      a = fresh()
    return tx(async (q) => {
      const { token } = await start(q, player, set, prompt.id, time, a)
      return submit(q, player, set, { token, answer, ...a }, time + 1000)
    })
  }
  for (let i = 0; i < 49; i++) await play('AWS DataSync')
  const fiftieth = await play('Data Transfer Terminal')
  expect(fiftieth).toMatchObject({ sharePct: 2, tier: 6, mostCommon: 'AWS DataSync', rarerThanPct: 99 })
  expect(fiftieth.curve).toEqual([1, 1 / 49])
  await play('not in the bank')
  const feed = await tx((q) => recent(q, set.date))
  expect(feed.count).toBe(51)
  expect(feed.pings).toHaveLength(50)
  expect(feed.pings[0]).toMatchObject({ tier: 0 })
  const counts = await tx((q) => q('select n from planet.prompt_total where prompt=$1', [prompt.id]))
  expect(counts).toEqual([{ n: 50 }])
})
