import { tiers, type Outcome } from '@/lib/tiers'

export const runMeters = (points: number) => points * 10
export const boostCount = (tier: Outcome) => Math.max(0, tier - 2)
export const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ease = (t: number) => t * t * (3 - 2 * t)
export type RunBeat = { boost: number; paused: boolean; points: number }
type Leg = RunBeat & { start: number; end: number; resume: number; from: number }
export type Passage = { first: boolean; last: boolean }
export const singleRun: Passage = { first: true, last: true }

// One leg per speed increase. Both screen travel and meters per second
// increase on every restart, even on the first international crossing.
export function answerRun(tier: Outcome, passage: Passage = singleRun) {
  const boosts = boostCount(tier)
  const dive = passage.first ? 1.05 : 0
  const rise = passage.last ? 1.05 : 0
  const legs: Leg[] = []
  let start = dive
  for (let boost = 0; boost <= boosts; boost++) {
    const level = Math.min(tier, boost + 2)
    const points = tiers[level].points
    // Smooth, unhurried scenic leg pacing so boosts glide cleanly and players can enjoy every biome
    const duration = boost ? 2.45 * Math.pow(0.92, boost - 1) : [0.65, 1.75, 2.65][level]
    const end = start + duration
    const resume = end + (boost < boosts ? [0.75, 0.68, 0.72, 0.65][boost] : 0)
    legs.push({ start, end, resume, from: legs.at(-1)?.points ?? 0, points, boost, paused: false })
    start = resume
  }
  if (passage.last) start += 0.62
  const duration = start + rise
  function sample(progress: number) {
    const time = clamp(progress) * duration
    const leg = legs.find((l) => time < l.resume) ?? legs[legs.length - 1]
    const paused = time >= leg.end && time < leg.resume
    const t = clamp((time - leg.start) / (leg.end - leg.start))
    // Smooth cinematic ease-in-out on boosts (zero abrupt launch snap, silky deceleration)
    const fraction = !leg.boost ? ease(t) : 0.35 * t + 0.65 * ease(t)
    return {
      drop: dive ? clamp(time / dive) : 1,
      ascent: rise ? ease(clamp((time - start) / rise)) : 0,
      paused,
      boost: leg.boost,
      fraction,
      meters: Math.round(runMeters(leg.from + (leg.points - leg.from) * fraction)),
    }
  }
  return { duration, boosts, legs, sample }
}
