import { describe, expect, it } from 'vitest'
import { llToVec3, vec3ToLL, kmBetween, sunPosition, slerpPath } from '@/lib/geo'

describe('llToVec3', () => {
  it("matches three's sphere UVs: lat 0, lon 0 faces +x", () => {
    const v = llToVec3(0, 0, 2)
    expect(v.x).toBeCloseTo(2, 6)
    expect(v.y).toBeCloseTo(0, 6)
    expect(v.z).toBeCloseTo(0, 6)
  })
  it('puts the north pole on +y', () => expect(llToVec3(90, 0, 1).y).toBeCloseTo(1, 6))
  it('round-trips through vec3ToLL', () => {
    const ll = vec3ToLL(llToVec3(14.6, 121, 2))
    expect(ll.lat).toBeCloseTo(14.6, 6)
    expect(ll.lon).toBeCloseTo(121, 6)
  })
  it('round-trips western longitudes', () =>
    expect(vec3ToLL(llToVec3(-33.45, -70.67, 1)).lon).toBeCloseTo(-70.67, 6))
})

describe('kmBetween', () => {
  it('London to New York is about 5,570 km', () => {
    expect(kmBetween({ lat: 51.5, lon: -0.1 }, { lat: 40.7, lon: -74.0 })).toBeGreaterThan(5540)
    expect(kmBetween({ lat: 51.5, lon: -0.1 }, { lat: 40.7, lon: -74.0 })).toBeLessThan(5600)
  })
  it('is zero for the same point', () =>
    expect(kmBetween({ lat: 10, lon: 10 }, { lat: 10, lon: 10 })).toBeCloseTo(0, 6))
})

describe('sunPosition', () => {
  it('June solstice noon UTC: lat ≈ +23.4, lon ≈ 0', () => {
    const s = sunPosition(new Date(Date.UTC(2026, 5, 21, 12)))
    expect(s.lat).toBeGreaterThan(22.8)
    expect(s.lat).toBeLessThan(23.5)
    expect(s.lon).toBeCloseTo(0, 6)
  })
  it('December solstice: lat ≈ −23.4', () =>
    expect(sunPosition(new Date(Date.UTC(2026, 11, 21, 0))).lat).toBeLessThan(-22.8))
  it('March equinox: lat ≈ 0', () =>
    expect(Math.abs(sunPosition(new Date(Date.UTC(2026, 2, 20, 12))).lat)).toBeLessThan(1.5))
  it('06:00 UTC puts the sun over 90° E', () =>
    expect(sunPosition(new Date(Date.UTC(2026, 2, 20, 6))).lon).toBeCloseTo(90, 6))
  it('18:30 UTC puts the sun over 97.5° W', () =>
    expect(sunPosition(new Date(Date.UTC(2026, 2, 20, 18, 30))).lon).toBeCloseTo(-97.5, 6))
})

describe('slerpPath', () => {
  it('starts and ends on the endpoints at radius r * 1.004 and lifts in the middle', () => {
    const a = llToVec3(0, 0, 1),
      b = llToVec3(0, 90, 1)
    const pts = slerpPath(a, b, 160, 0.1, 2)
    expect(pts).toHaveLength(161)
    const len = (p: { x: number; y: number; z: number }) => Math.hypot(p.x, p.y, p.z)
    expect(len(pts[0])).toBeCloseTo(2 * 1.004, 6)
    expect(len(pts[160])).toBeCloseTo(2 * 1.004, 6)
    expect(len(pts[80])).toBeCloseTo(2 * (1.004 + 0.1), 6)
  })
})
