import { answerRun, runMeters } from '../../lib/timeline/run'
import { tiers } from '../../lib/tiers'
import { describe, expect, it } from 'vitest'
import { fiberRoute, seabedLevel } from '../../lib/timeline/fiber'

describe.each([184, 640, 824])('fiber cutaway at width %i', (width) => {
  for (const tier of [0, 1, 2, 3, 4, 5, 6] as const) {
    it('runs a single answer from zero with automatic boosts for tier ' + tier, () => {
      const submarine = tier >= 3
      const run = answerRun(tier, { first: true, last: tier >= 3 })
      const route = fiberRoute(width, tier, submarine)
      const at = (seconds: number) => route.frame(seconds / run.duration)
      expect(at(0).meters).toBe(0)
      const stops = run.legs.filter((l) => l.end < l.resume)
      expect(stops.map((l) => runMeters(l.points))).toEqual(
        [100, 200, 350, 550].slice(0, Math.max(0, tier - 2)),
      )
      for (const leg of stops) {
        const pause = at(leg.end + 0.1),
          ready = at(leg.resume - 0.1)
        expect(pause.paused).toBe(true)
        expect(pause.packet).toEqual(ready.packet)
        expect(pause.cameraX).toEqual(ready.cameraX)
        expect(pause.cameraY).toEqual(ready.cameraY)
        expect(pause.meters).toBe(runMeters(leg.points))
        expect(ready.meters).toBe(pause.meters)
        const restart = at(leg.resume + 0.25)
        expect(restart.paused).toBe(false)
        expect(restart.packet.x).toBeGreaterThan(ready.packet.x)
        expect(restart.meters).toBeGreaterThan(ready.meters)
        expect(restart.boost).toBe(leg.boost + 1)
      }
      const readings = Array.from({ length: 201 }, (_, i) => route.frame(i / 200).meters)
      expect(readings).toEqual([...readings].sort((a, b) => a - b))
      expect(at(run.duration).meters).toBe(runMeters(tiers[tier].points))
      expect(at(run.duration).paused).toBe(false)
    })
  }
  for (const tier of [1, 2] as const) {
    it('ends tier ' + tier + ' on a continuous buried cable even across a border', () => {
      const route = fiberRoute(width, tier, true)
      expect(route.staysBelow).toBe(true)
      expect(route.ocean).toBeNull()
      const end = route.frame(1)
      expect(end.packet.x).toBeCloseTo(route.length)
      expect(end.packet.y).toBeCloseTo(route.depth)
      expect(end.receiving).toBe(false)
      for (let i = 40; i <= 100; i++) {
        const { packet, cameraY, atSea } = route.frame(i / 100)
        expect(atSea).toBe(false)
        expect(packet.y + 260 - cameraY).toBeGreaterThan(270)
        expect(packet.y + 260 - cameraY).toBeLessThanOrEqual(310)
      }
    })
  }
  for (const tier of [3, 4, 5, 6] as const) {
    it(
      'starts at the home outlet, crosses underground and surfaces at the receiver for tier ' + tier,
      () => {
        const route = fiberRoute(width, tier)
        expect(route.frame(0).packet).toEqual({ x: 0, y: 0 })
        expect(route.frame(0.05).packet.x).toBe(0)
        const middle = route.frame(0.5)
        expect(middle.cameraY).toBeGreaterThan(300)
        expect(middle.packet.x).toBeGreaterThan(0)
        const end = route.frame(1)
        expect(end.packet.x).toBeCloseTo(route.length)
        expect(end.packet.y).toBeCloseTo(0)
        expect(end.cameraY).toBeCloseTo(0)

        for (let i = 0; i <= 100; i++) {
          const { packet, cameraX, cameraY } = route.frame(i / 100)
          expect(Math.abs(packet.x - cameraX)).toBeLessThan(width * 0.4)
          expect(packet.y + 272 - cameraY).toBeGreaterThan(100)
          expect(packet.y + 272 - cameraY).toBeLessThan(368)
        }
      },
    )
  }
  it('leaves dropped packets underground', () => {
    const end = fiberRoute(width, 0).frame(1)
    expect(end.receiving).toBe(false)
    expect(end.packet.y).toBeGreaterThan(300)
  })
})

describe.each([184, 640, 824])('submarine path at width %i', (width) => {
  for (const tier of [3, 4, 5] as const) {
    it('crosses the reef exactly once and stays on screen for tier ' + tier, () => {
      const route = fiberRoute(width, tier, true)
      const segments = new Set<boolean>()
      let transitions = 0,
        last = false
      for (let i = 0; i <= 100; i++) {
        const { cameraX, cameraY, packet, atSea } = route.frame(i / 100)
        if (atSea) {
          const surface = seabedLevel(packet.x - route.ocean!.start)
          expect(Math.abs(surface - 200)).toBeLessThanOrEqual(6)
          // The full cable and its 20-unit fittings stay surrounded by rock even
          // at the smallest mobile port height.
          expect(packet.y + 250 - cameraY - 10).toBeGreaterThan(surface + 40)
          expect(cameraY).toBeCloseTo(route.cameraDepth)
        }
        segments.add(atSea)
        if (last !== atSea) transitions++
        last = atSea
        expect(Math.abs(packet.x - cameraX)).toBeLessThan(width * 0.35)
        expect(packet.y + 274 - cameraY).toBeLessThan(350)
        expect(packet.y + 255 - cameraY).toBeGreaterThan(130)
      }
      expect(segments.size).toBe(2)
      expect(transitions).toBe(2)
      const run = answerRun(tier)
      const firstPause = route.frame((run.legs[0].end + 0.3) / run.duration)
      expect(firstPause.paused).toBe(true)
      expect(firstPause.atSea).toBe(false)
      const middle = Array.from({ length: 100 }, (_, i) => route.frame(i / 100)).find(
        (f) => f.atSea && f.packet.y > route.depth,
      )
      expect(middle).toBeDefined()
      expect(route.frame(1).packet.y).toBeCloseTo(0)
      expect(route.frame(1).packet.x).toBeCloseTo(route.length)
    })
  }
})

describe('one cable across five prompts', () => {
  it('increases physical and scoring speeds at every restart', () => {
    for (const tier of [3, 4, 5, 6] as const) {
      const passage = { first: false, last: false }
      const run = answerRun(tier, passage)
      const route = fiberRoute(640, tier, true, {
        ...passage,
        area: 1,
        origin: 'SG',
        destination: 'US',
        offset: 1,
        meters: 50,
      })
      let previousSpeed = 0,
        previousRate = 0
      for (const leg of run.legs) {
        const start = route.frame(leg.start / run.duration)
        const end = route.frame(leg.end / run.duration)
        const speed = (end.packet.x - start.packet.x) / (leg.end - leg.start)
        const rate = (end.meters - start.meters) / (leg.end - leg.start)
        expect(speed).toBeGreaterThan(previousSpeed)
        expect(rate).toBeGreaterThan(previousRate)
        previousSpeed = speed
        previousRate = rate
      }
    }
  })
  it('does not surface between prompts and delivers even when the last answer misses', () => {
    const scores = [1, 3, 5, 6, 0] as const
    let meters = 0
    for (const [area, tier] of scores.entries()) {
      const route = fiberRoute(640, tier, true, {
        first: area === 0,
        last: area === 4,
        area,
        meters,
        offset: area * 2,
        origin: 'SG',
        destination: 'US',
      })
      const start = route.frame(0)
      expect(start.meters).toBe(meters)
      expect(start.packet.y).toBe(area ? 384 : 0)
      const stop = route.frame(1)
      meters += tiers[tier].points * 10
      expect(stop.meters).toBe(meters)
      expect(stop.packet.y).toBeCloseTo(area === 4 ? 0 : 384)
      expect(stop.receiving).toBe(area === 4)
    }
    expect(meters).toBe(1600)
  })
  for (const tier of [0, 1, 2, 3, 4, 5, 6] as const) {
    it('rises at the last hall on a final tier ' + tier, () => {
      const route = fiberRoute(184, tier, true, {
        first: false,
        last: true,
        area: 4,
        meters: 100,
        offset: 1,
        origin: 'SG',
        destination: 'US',
      })
      expect(route.frame(1).packet.y).toBeCloseTo(0)
      expect(route.frame(1).packet.x).toBeCloseTo(route.length)
      expect(route.frame(1).meters).toBe(100 + tiers[tier].points * 10)
    })
  }
})
