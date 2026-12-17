import { type Outcome } from '@/lib/tiers'
import { spans } from '../journey'
import { answerRun, clamp, type Passage } from './run'
export { clamp } from './run'

function smooth(n: number) {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}
export type Point = { x: number; y: number }

// The cutaway is 400 units tall. The waterline at the sand stays near halfway.
export const seabedLevel = (x: number) => 200 + Math.round(4 * Math.sin(x / 43) + 2 * Math.cos(x / 19))

// Coordinates in a 400-unit-high, side-scrolling world. The outlet is (0,0).
export type RouteOptions = Passage & {
  offset: number
  meters: number
  origin: string
  destination: string
  area: number
}
export function fiberRoute(
  width: number,
  tier: Outcome,
  submarine = false,
  options: RouteOptions = {
    first: true,
    last: tier >= 3,
    offset: 0,
    meters: 0,
    origin: 'PH',
    destination: 'PH',
    area: 0,
  },
) {
  const { first: launch, last: finish, offset, meters: prior } = options
  const staysBelow = !finish
  const span = Math.max(340, width)
  // Keep coordinates local to this answer. Extra buried cable extends behind
  // the camera when resuming from the previous underground stop.
  const startX = launch ? 0 : span
  const run = answerRun(tier, options)
  const first = startX + span * (tier === 0 ? 0 : tier === 1 ? 0.58 : 1.16)
  const length = startX + spans(tier) * span + (tier === 0 && finish ? 18 : 0)
  const ocean =
    submarine && tier >= 3
      ? { start: first + span * 0.31, end: length - span * (tier >= 4 ? 0.72 : 0.44) }
      : null
  const worldOffset = offset * span - startX
  const depth = 384
  // The cable stays at 75% of the screen, beneath the centre seam.
  const cameraDepth = depth - 40
  const shaftX = launch ? 0 : -span
  const points: Point[] = [
    { x: shaftX, y: 0 },
    { x: shaftX, y: depth - 18 },
    { x: shaftX + 18, y: depth },
  ]
  if (ocean) {
    // Dig below the sand on both shores, following the gentle slope of the bed.
    const span = ocean.end - ocean.start
    const n = Math.ceil(span / 14)
    points.push({ x: ocean.start, y: depth })
    for (let i = 1; i < n; i++) {
      const x = (span * i) / n
      const slope = smooth(Math.min(x, span - x) / Math.min(122, span * 0.32))
      const undulation = 1.5 * (seabedLevel(x) - 200)
      points.push({ x: ocean.start + x, y: depth + slope * (10 + undulation) })
    }
    points.push({ x: ocean.end, y: depth })
  } else if (run.boosts) {
    const stations = run.boosts + 1
    for (let i = 1; i < stations; i++) {
      const x = first + ((length - first) * (i - 0.5)) / run.boosts
      const rise = i % 2 === 1 ? 32 : -30
      points.push(
        { x: x - 68, y: depth },
        { x: x - 42, y: depth + rise },
        { x: x + 42, y: depth + rise },
        { x: x + 68, y: depth },
      )
    }
  }
  if (staysBelow) points.push({ x: length + width, y: depth })
  else points.push({ x: length - 18, y: depth }, { x: length, y: depth - 18 }, { x: length, y: 0 })
  const distances = [0]
  for (let i = 1; i < points.length; i++) {
    distances.push(
      distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y),
    )
  }
  const total = distances[distances.length - 1]
  function sample(at: number) {
    const d = Math.min(total, Math.max(0, at))
    const i = Math.max(
      1,
      distances.findIndex((v) => v >= d),
    )
    const a = points[i - 1],
      b = points[i]
    const t = (d - distances[i - 1]) / (distances[i] - distances[i - 1])
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  }
  // A short answer stops on a continuous cable. The tail stays visible to
  // the right and is excluded from the length travelled.
  const shaft = depth - 18
  const initial = launch ? shaft : distances[2] + startX - shaftX - 18
  const to = staysBelow ? total - width : total - shaft
  const firstStop = run.boosts
    ? distances[2] + first - shaftX - 18
    : tier === 0
      ? launch
        ? distances[2]
        : initial
      : to
  function frame(progress: number) {
    const { drop, ascent, boost, paused, fraction, meters } = run.sample(progress)
    const d =
      initial * drop +
      (firstStop - initial) * (boost ? 1 : fraction) +
      (boost ? ((to - firstStop) * (boost - 1 + fraction)) / run.boosts : 0) +
      (tier === 0 ? total - initial : shaft) * ascent
    const packet = sample(d)
    const cameraY = cameraDepth * (smooth(drop) - ascent)
    const cameraX = packet.x + (tier ? Math.min(width * 0.06, 30) * Math.sin(2 * Math.PI * fraction) : 0)
    const atSea = !!ocean && packet.x >= ocean.start && packet.x <= ocean.end
    return {
      d,
      meters: prior + meters,
      boost,
      paused,

      packet,
      cameraX,
      cameraY,

      atSea,
      crossing: drop === 1 && ascent === 0,
      receiving: finish && (ascent > 0 || packet.x >= (length + startX) / 2),
    }
  }
  return {
    options,
    worldOffset,
    startX,
    shaftX,
    staysBelow,
    points,
    distances,
    total,
    sample,
    frame,
    depth,
    length,
    ocean,
    cameraDepth,
  }
}
export type FiberRoute = ReturnType<typeof fiberRoute>
