import { describe, expect, it } from 'vitest'
import {
  TIERS,
  decideTier,
  liveTierFromShare,
  latencyMs,
  hopsFor,
  statsFor,
  seedRarerThan,
  buildCurve,
  liveRarerThan,
} from '@/lib/tiers'

describe('tier table', () => {
  it('matches section 6.3', () => {
    expect([1, 2, 3, 4, 5, 6].map((t) => TIERS[t as 1].points)).toEqual([5, 10, 20, 35, 55, 80])
    expect([1, 2, 3, 4, 5, 6].map((t) => TIERS[t as 1].seedShare)).toEqual([38, 24, 16, 11, 8, 3])
    expect(TIERS[5].color).toBe('#ff6fb5')
    expect(TIERS[0]).toMatchObject({ rank: 'Packet dropped', points: 0, color: '#ff4a2e', emoji: '❌' })
    expect(TIERS[6]).toMatchObject({ rank: 'Orbit', emoji: '🛰️' })
  })
})

describe('liveTierFromShare', () => {
  it.each([
    [0.5, 1],
    [0.3, 1],
    [0.2999, 2],
    [0.15, 2],
    [0.1499, 3],
    [0.08, 3],
    [0.0799, 4],
    [0.03, 4],
    [0.0299, 5],
    [0.01, 5],
    [0.0099, 6],
    [0, 6],
  ])('share %f → tier %i', (share, tier) => expect(liveTierFromShare(share)).toBe(tier))
})

describe('decideTier', () => {
  it('uses the seed tier with no answers yet', () => expect(decideTier(4, 0, 0)).toBe(4))
  it('uses the seed tier at 49 answers', () => expect(decideTier(2, 49, 49)).toBe(2))
  it('still uses the seed tier at exactly 50 (weight 0)', () => expect(decideTier(5, 50, 50)).toBe(5))
  it('blends halfway at 275', () => {
    // seed 2, live share 2/275 → tier 6; 2*.5 + 6*.5 = 4
    expect(decideTier(2, 2, 275)).toBe(4)
  })
  it('uses live share alone at 500', () => expect(decideTier(6, 200, 500)).toBe(1))
  it('uses live share alone above 500', () => expect(decideTier(1, 9, 900)).toBe(5))
})

describe('latency and hops', () => {
  it('ms = round(4 + km / 95)', () => {
    expect(latencyMs(0)).toBe(4)
    expect(latencyMs(9000)).toBe(99)
    expect(latencyMs(18380)).toBe(197)
  })
  it('hops = max(3, round(3 + km / 1800))', () => {
    expect(hopsFor(0)).toBe(3)
    expect(hopsFor(18380)).toBe(13)
    expect(hopsFor(2000)).toBe(4)
  })
  it('cache hit shows 3 ms and 1 hop', () => expect(statsFor(1, 0)).toEqual({ ms: 3, km: 0, hops: 1 }))
  it('orbit shows 540 ms and uses km 2000', () =>
    expect(statsFor(6, 12345)).toEqual({ ms: 540, km: 2000, hops: 4 }))
  it('dropped shows zeros', () => expect(statsFor(0, 999)).toEqual({ ms: 0, km: 0, hops: 0 }))
  it('regions round km', () => expect(statsFor(5, 18380.4)).toEqual({ ms: 197, km: 18380, hops: 13 }))
})

describe('rarity numbers', () => {
  it('seed rarer-than is the cumulative share below plus half its own', () => {
    expect(seedRarerThan(1)).toBe(19)
    expect(seedRarerThan(5)).toBe(93)
    expect(seedRarerThan(6)).toBe(99)
  })
  it('live rarer-than counts answers more common than mine plus half my own', () => {
    // counts 50, 30, 20 (total 100); mine has 30 → 50 + 15 = 65
    expect(liveRarerThan([50, 30, 20], 30)).toBe(65)
  })
  it('buildCurve sorts most → least common and normalizes to max 1', () => {
    expect(buildCurve([1, 4, 2])).toEqual([1, 0.5, 0.25])
  })
  it('buildCurve keeps at most 24 buckets', () => {
    const c = buildCurve(Array.from({ length: 60 }, (_, i) => 60 - i))
    expect(c.length).toBe(24)
    expect(c[0]).toBe(1)
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeLessThanOrEqual(c[i - 1])
  })
  it('buildCurve of nothing is empty', () => expect(buildCurve([])).toEqual([]))
})
