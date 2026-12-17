import { describe, expect, it } from 'vitest'
import { BIOMES, LAND_BIOMES, SEA_BIOMES, activeBiome, planBiomes } from '@/lib/biomes'

describe('biome deck', () => {
  it('defines 5 land biomes and 5 painted subsea biomes', () => {
    expect(LAND_BIOMES).toHaveLength(5)
    expect(SEA_BIOMES).toHaveLength(5)
    for (const id of LAND_BIOMES) {
      expect(BIOMES[id].medium).toBe('land')
      expect(BIOMES[id].rockShades).toHaveLength(5)
    }
    for (const id of SEA_BIOMES) {
      expect(BIOMES[id].medium).toBe('submarine')
      expect(BIOMES[id].sandStops).toHaveLength(3)
    }
    expect(BIOMES.coral.art).toBe('/art/reef.webp')
  })

  it('transitions smoothly through 2 distinct land biomes per boosted answer without rushing', () => {
    const plan = planBiomes({
      origin: 'ap-southeast-1',
      destination: 'ap-northeast-1',
      submarine: false,
      area: 0,
      boosts: 4,
    })
    expect(plan.land).toHaveLength(2)
    expect(new Set(plan.land.map((b) => b.id)).size).toBe(2)
    expect(plan.land[0].id).toBe('canopy')
  })

  it('hands off seamlessly from startLand across consecutive answers with zero biome snap', () => {
    const seen = new Set<string>()
    let current = undefined as import('@/lib/biomes').LandBiomeId | undefined
    for (let area = 0; area < 5; area++) {
      const plan = planBiomes({
        origin: 'ap-southeast-1',
        destination: 'us-west-1',
        submarine: false,
        area,
        boosts: 2,
        startLand: current,
      })
      if (current) expect(plan.land[0].id).toBe(current)
      expect(plan.land[1].id).not.toBe(plan.land[0].id)
      seen.add(plan.land[0].id)
      current = plan.land[1].id as import('@/lib/biomes').LandBiomeId
    }
    expect(seen.size).toBe(5)
  })

  it('progresses monotonically through all 5 ocean depths with ZERO repeats across a 5-prompt Tier-6 streak', () => {
    const seenSea: string[] = []
    const seenArrival: string[] = []
    let currentLand: import('@/lib/biomes').LandBiomeId | undefined
    let currentSea: import('@/lib/biomes').SeaBiomeId | undefined
    for (let area = 0; area < 5; area++) {
      const plan = planBiomes({
        origin: 'ap-southeast-1',
        destination: 'us-west-1',
        submarine: true,
        area,
        boosts: 4,
        meters: area * 800,
        startLand: currentLand,
        startSea: currentSea,
      })
      expect(plan.sea).toHaveLength(1)
      seenSea.push(plan.sea[0].id)
      seenArrival.push(plan.arrivalLand.id)
      currentLand = plan.arrivalLand.id as import('@/lib/biomes').LandBiomeId
      currentSea = plan.sea[0].id as import('@/lib/biomes').SeaBiomeId
    }
    expect(seenSea).toEqual(['coral', 'kelp', 'wreck', 'arctic', 'abyss'])
    expect(new Set(seenSea).size).toBe(5)
    expect(new Set(seenArrival).size).toBe(5)
  })

  it('rotates starting land and sea biomes across consecutive prompts (areas 0..4)', () => {
    const landStarts = new Set<string>()
    const seaStarts = new Set<string>()
    for (let area = 0; area < 5; area++) {
      const plan = planBiomes({
        origin: 'ap-southeast-1',
        destination: 'us-west-1',
        submarine: true,
        area,
        boosts: 3,
      })
      landStarts.add(plan.land[0].id)
      seaStarts.add(plan.sea[0].id)
    }
    expect(landStarts.size).toBe(5)
    expect(seaStarts.size).toBe(5)
  })

  it('transitions activeBiome cleanly across departure land, signature ocean depth, and arrival continent', () => {
    const plan = planBiomes({
      origin: 'ap-southeast-1',
      destination: 'us-west-1',
      submarine: true,
      area: 0,
      boosts: 4,
      meters: 0,
    })
    expect(activeBiome(plan, false, 0, 0, false, 0.1).id).toBe('canopy')
    expect(activeBiome(plan, false, 1, 0, false, 0.9).id).not.toBe('canopy')
    expect(activeBiome(plan, true, 2, 0.5, false).id).toBe('coral')
    expect(activeBiome(plan, false, 4, 1, true).id).toBe(plan.arrivalLand.id)
  })
})
