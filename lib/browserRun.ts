import { z } from 'zod'
import { SavedSchema, type Saved, type Profile, type Attempt } from './api'
import { SIZE } from './config'

const stored = z.object({
  day: z.iso.date(),
  id: z.uuid(),
  round: z.number().int().nonnegative(),
  receipt: z.string().optional(),
  results: z.array(SavedSchema).max(SIZE),
})
export type BrowserRun = z.infer<typeof stored>
export function fresh(day: string, round = 0): BrowserRun {
  return { day, id: crypto.randomUUID(), round, results: [] }
}
const slot = (profile: Profile) => 'ptp:run:' + (profile.playerName ?? 'guest')
function read(key: string, day: string) {
  try {
    const data = stored.parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    if (data.day === day) return data
  } catch {}
}
export function latest(profile: Profile, day: string) {
  const local = read(slot(profile), day)
  if (local && (!profile.signedIn || local.results.length < SIZE)) return local
  return { ...fresh(day, profile.round), results: profile.results }
}
export function attempt(run: BrowserRun): Attempt {
  return { id: run.id, round: run.round, receipt: run.receipt }
}
export function guestBest(day: string) {
  return read('ptp:best:guest', day)
}
const total = (results: Saved[]) => results.reduce((sum, x) => sum + x.result.points, 0)
export function save(profile: Profile, run: BrowserRun) {
  localStorage.setItem(slot(profile), JSON.stringify(run))
  if (profile.signedIn || run.results.length !== SIZE) return
  const best = guestBest(run.day)
  if (!best || total(best.results) < total(run.results))
    localStorage.setItem('ptp:best:guest', JSON.stringify(run))
  let history: { day: string; total: number }[] = []
  try {
    history = z
      .array(z.object({ day: z.string(), total: z.number() }))
      .parse(JSON.parse(localStorage.getItem('ptp:history') ?? '[]'))
  } catch {}
  localStorage.setItem(
    'ptp:history',
    JSON.stringify([{ day: run.day, total: total(run.results) }, ...history].slice(0, 30)),
  )
}
