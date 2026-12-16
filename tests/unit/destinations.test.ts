import { describe, expect, it } from 'vitest'
import { pickDestinations, usesSubmarineCable, previewTrip, trip } from '@/lib/destinations'
import regions from '@/content/regions.json'
import cities from '@/content/cities.json'

const byName = (n: string) => cities.find((c) => c.city === n)!

describe('pickDestinations', () => {
  it.each(['Manila', 'London', 'New York', 'São Paulo', 'Sydney'])(
    '%s gets four distinct regions ordered by distance',
    (name) => {
      const d = pickDestinations(byName(name), regions)
      const list = [d[2], d[3], d[4], d[5]]
      expect(new Set(list.map((r) => r.code)).size).toBe(4)
      for (const r of list) expect(r.km).toBeGreaterThan(350)
      for (let i = 1; i < 4; i++) expect(list[i].km).toBeGreaterThan(list[i - 1].km)
    },
  )
  it('tier 5 is the farthest region', () => {
    const d = pickDestinations(byName('Manila'), regions)
    expect(d[5].code).toBe('sa-east-1')
  })
  it('tier 2 skips regions within 350 km (Dublin is next to eu-west-1)', () => {
    const d = pickDestinations(byName('Dublin'), regions)
    expect(d[2].code).not.toBe('eu-west-1')
  })
  it('every city gets four distinct destinations', () => {
    for (const c of cities) {
      const d = pickDestinations(c, regions)
      expect(new Set([d[2].code, d[3].code, d[4].code, d[5].code]).size).toBe(4)
    }
  })
})

describe('submarine routing', () => {
  it('offers both underground and submarine previews from every city', () => {
    for (const home of cities) {
      expect(usesSubmarineCable(home, previewTrip(home, 2).destination, 2)).toBe(false)
      expect(usesSubmarineCable(home, previewTrip(home, 3).destination, 3)).toBe(true)
      expect(usesSubmarineCable(home, previewTrip(home, 4).destination, 4)).toBe(true)
    }
  })
  it('can replay the original route without new fields in stored destinations', () => {
    const sydney = byName('Sydney')
    const { destination } = trip(sydney, 2)
    expect(destination.kind).toBe('region')
    expect(destination).not.toHaveProperty('cc')
    expect(usesSubmarineCable(sydney, destination, 3)).toBe(false)
    expect(usesSubmarineCable(byName('Manila'), destination, 2)).toBe(false)
    expect(usesSubmarineCable(byName('Manila'), destination, 3)).toBe(true)
  })
  it('keeps cache hits, drops and satellite links on their existing routes', () => {
    for (const tier of [0, 1, 6] as const) {
      const home = byName('Tokyo')
      expect(usesSubmarineCable(home, trip(home, tier).destination, tier)).toBe(false)
    }
  })
  it('has a country code for every Region', () => {
    for (const region of regions) expect(region.cc).toMatch(/^[A-Z]{2}$/)
  })
})
