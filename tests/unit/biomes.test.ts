import { describe, expect, it } from 'vitest'
import { BIOMES, LAND_BIOMES, SEA_BIOMES, activeBiome, planBiomes } from '@/lib/biomes'

describe('biome deck', () => {
  it('defines 5 land biomes and 5 subsea biomes with valid metadata', () => {
    expect(LAND_BIOMES).toHaveLength(5)
    expect(SEA_BIOMES).toHaveLength(5)
    for (const id of [...LAND_BIOMES, ...SEA_BIOMES]) {
      const spec = BIOMES[id]
      expect(spec.id).toBe(id)
      expect(spec.label.length).toBeGreaterThan(3)
      expect(spec.medium).toBe(LAND_BIOMES.includes(id as never) ? 'land' : 'submarine')
    }
  })

  it('never repeats back-to-back land biomes across a 4-boost overland run', () => {
    const plan = planBiomes({
      origin: 'ap-southeast-1',
      destination: 'ap-northeast-1',
      submarine: false,
      area: 0,
      boosts: 4,
    })
    expect(plan.land).toHaveLength(5)
    const ids = plan.land.map((b) => b.id)
    expect(new Set(ids).size).toBe(5)
    expect(ids[0]).toBe('canopy')
  })

  it('never repeats subsea biomes across a 4-boost submarine crossing', () => {
    const plan = planBiomes({
      origin: 'ap-southeast-1',
      destination: 'us-west-1',
      submarine: true,
      area: 2,
      boosts: 4,
    })
    expect(plan.sea).toHaveLength(5)
    const ids = plan.sea.map((b) => b.id)
    expect(new Set(ids).size).toBe(5)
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

  it('switches activeBiome cleanly across overland boosts, sea segments, and arrival', () => {
    const plan = planBiomes({
      origin: 'ap-southeast-1',
      destination: 'us-west-1',
      submarine: true,
      area: 0,
      boosts: 4,
    })
    expect(activeBiome(plan, false, 0, 0, false).id).toBe('canopy')
    expect(activeBiome(plan, false, 1, 0, false).id).not.toBe('canopy')
    const seaFirst = activeBiome(plan, true, 1, 0.05, false)
    const seaMid = activeBiome(plan, true, 2, 0.5, false)
    const seaDeep = activeBiome(plan, true, 4, 0.92, false)
    expect(seaFirst.medium).toBe('submarine')
    expect(seaMid.medium).toBe('submarine')
    expect(seaDeep.medium).toBe('submarine')
    expect(new Set([seaFirst.id, seaMid.id, seaDeep.id]).size).toBe(3)
    expect(activeBiome(plan, false, 4, 1, true).id).toBe(plan.arrivalLand.id)
  })
})
