import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import sheets from '@/content/centers.json'
import cities from '@/content/cities.json'
import regions from '@/content/regions.json'
import { centerArt, centerCode } from '@/lib/centers'

describe('Pip’s data centers', () => {
  it('packages a scene for every home and destination', () => {
    const codes = [...cities.map((c) => centerCode(c)), ...regions.map((r) => r.cc)]
    expect(sheets.flat().sort()).toEqual([...new Set(codes)].sort())
    for (const code of sheets.flat()) {
      const path = 'public' + centerArt(code)
      expect(existsSync(path), path).toBe(true)
    }
  })

  it('keeps the home scene for edge hits, drops and orbit launches', () => {
    for (const city of cities) {
      const code = city.id === 'cebu-ph' ? 'CEB' : city.cc
      expect(centerCode(city)).toBe(code)
      expect(centerCode(city, { kind: 'edge' })).toBe(code)
      expect(centerCode(city, { kind: 'orbit' })).toBe(code)
    }
  })

  it('looks up the country from a saved Region code', () => {
    for (const { cc, ...region } of regions) {
      expect(centerCode(cities[0], { kind: 'region', ...region })).toBe(cc)
    }
  })
})
