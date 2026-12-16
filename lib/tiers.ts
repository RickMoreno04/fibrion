export type Tier = 1 | 2 | 3 | 4 | 5 | 6
export type Outcome = Tier | 0
export const tiers = [
  { rank: 'Packet dropped', points: 0, color: '#ff4a2e', seedShare: 0, emoji: '❌' },
  { rank: 'Cache hit', points: 5, color: '#8fb0ff', seedShare: 38, emoji: '🔹' },
  { rank: 'Next door', points: 10, color: '#3ddcff', seedShare: 24, emoji: '🟦' },
  { rank: 'Long haul', points: 20, color: '#2fe3b4', seedShare: 16, emoji: '🟩' },
  { rank: 'Far away', points: 35, color: '#ffb547', seedShare: 11, emoji: '🟧' },
  { rank: 'Other side of the world', points: 55, color: '#ff6fb5', seedShare: 8, emoji: '🟪' },
  { rank: 'Orbit', points: 80, color: '#ffffff', seedShare: 3, emoji: '🛰️' },
] as const
export const rarity = { min: 50, full: 500, thresholds: [0.3, 0.15, 0.08, 0.03, 0.01, 0], buckets: 24 }
export function liveTierFromShare(share: number): Tier {
  return (1 + rarity.thresholds.findIndex((threshold) => share >= threshold)) as Tier
}
export function decideTier(seed: Tier, count: number, total: number): Tier {
  if (total < rarity.min) return seed
  const w = Math.min(1, (total - rarity.min) / (rarity.full - rarity.min))
  return Math.round(seed * (1 - w) + liveTierFromShare(count / total) * w) as Tier
}
export const latency = (tier: Outcome, km: number) =>
  tier === 0 ? 0 : tier === 1 ? 3 : tier === 6 ? 540 : Math.round(4 + km / 95)
export const hops = (tier: Outcome, km: number) =>
  tier === 0 ? 0 : tier === 1 ? 1 : Math.max(3, Math.round(3 + (tier === 6 ? 2000 : km) / 1800))
export const TIERS = tiers
export const latencyMs = (km: number) => latency(2, km)
export const hopsFor = (km: number) => hops(2, km)
export function statsFor(tier: Outcome, distance: number) {
  const km = tier === 6 ? 2000 : tier <= 1 ? 0 : Math.round(distance)
  return { ms: tier ? latency(tier, km) : 0, km, hops: hops(tier, km) }
}
export const seedRarerThan = (tier: Tier) =>
  Math.round(tiers.slice(1, tier).reduce((s, t) => s + t.seedShare, 0) + tiers[tier].seedShare / 2)
export function liveRarerThan(counts: number[], mine: number) {
  return Math.round(
    (100 * counts.reduce((s, n) => s + (n > mine ? n : n === mine ? n / 2 : 0), 0)) /
      Math.max(
        1,
        counts.reduce((a, b) => a + b, 0),
      ),
  )
}
export function buildCurve(counts: number[]) {
  const sorted = counts.slice().sort((a, b) => b - a)
  const n = Math.min(sorted.length, rarity.buckets)
  return Array.from(
    { length: n },
    (_, i) => sorted[Math.round((i * (sorted.length - 1)) / Math.max(1, n - 1))] / Math.max(1, sorted[0]),
  )
}
