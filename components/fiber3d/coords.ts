import * as THREE from 'three'
import type { BiomeSpec } from '@/lib/biomes'
import type { FiberRoute } from '@/lib/timeline/fiber'
import type { Outcome } from '@/lib/tiers'

// 1 Three.js world unit = 20 logical fiber units (vertical viewport = 400 logical = 20 world units)
export const UNIT = 20
export const BASE_FOV = 42
export const CAM_Z = 20 / (2 * Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)))

export const toX = (x2d: number) => x2d / UNIT
export const toY = (y2d: number) => -y2d / UNIT

export type FrameSnapshot = {
  route: FiberRoute
  tier: Outcome
  moving: boolean
  waiting: boolean
  reduced: boolean
  arrival: number
  progress: number
  time: number
  cameraX: number
  cameraY: number
  packetX: number
  packetY: number
  d: number
  meters: number
  boost: number
  paused: boolean
  atSea: boolean
  crossing: boolean
  receiving: boolean
  reveal: number
  seaSubmersion: number
  tone: string
  biome: BiomeSpec
  boostImpulse: number
}

export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function repeaterStops(route: FiberRoute, boosts: number): { x: number; y: number; dist: number; index: number }[] {
  if (!boosts) return []
  const stops: { x: number; y: number; dist: number; index: number }[] = []
  const span = Math.max(340, route.length - route.startX)
  // Place one 3D Optical Repeater Gate at every boost checkpoint along the active cable.
  const firstStopX = route.startX + Math.max(340, span > 0 ? 340 : 340) * 1.16
  const startDist = route.distances[2] ?? 0
  const endDist = route.staysBelow ? route.total - Math.max(340, route.total * 0.1) : route.total - (route.depth - 18)
  const effectiveFirst = Math.min(endDist, Math.max(startDist + 140, route.distances[2] + (firstStopX - route.shaftX - 18)))
  for (let i = 0; i < boosts; i++) {
    const frac = i / boosts
    const dist = effectiveFirst + (endDist - effectiveFirst) * frac
    const pt = route.sample(dist)
    stops.push({ x: pt.x, y: pt.y, dist, index: i })
  }
  return stops
}
