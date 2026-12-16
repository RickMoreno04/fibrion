import { Vector3 } from 'three'
export const R = 2,
  DEG = Math.PI / 180
export type LL = { lat: number; lon: number }
export function llToVec3(p: LL, r?: number): Vector3
export function llToVec3(lat: number, lon: number, r?: number): Vector3
export function llToVec3(p: LL | number, b = R, c = R) {
  const { lat, lon } = typeof p === 'number' ? { lat: p, lon: b } : p
  const r = typeof p === 'number' ? c : b
  const phi = (90 - lat) * DEG,
    theta = (lon + 180) * DEG
  return new Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  )
}
export function vec3ToLL(v: Vector3) {
  return {
    lat: Math.asin(Math.min(1, Math.max(-1, v.y / v.length()))) / DEG,
    lon: ((Math.atan2(v.z, -v.x) / DEG + 360) % 360) - 180,
  }
}
export { kmBetween } from './distance'
export function greatCircle(a: LL, b: LL, lift: number) {
  return slerpPath(llToVec3(a, 1), llToVec3(b, 1), 160, lift, R)
}
export function slerpPath(start: Vector3, end: Vector3, samples: number, lift: number, radius: number) {
  const axis = new Vector3().crossVectors(start, end)
  if (axis.lengthSq() < 1e-18)
    axis.crossVectors(start, Math.abs(start.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
  axis.normalize()
  const angle = start.angleTo(end)
  return Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples
    return start
      .clone()
      .applyAxisAngle(axis, angle * t)
      .multiplyScalar(radius * (1.004 + Math.sin(Math.PI * t) * lift))
  })
}
export function sunPosition(date = new Date()): LL {
  const day = Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000)
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  return { lat: -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10)), lon: (12 - hours) * 15 }
}
export function wrapAngle(r: number) {
  return Math.atan2(Math.sin(r), Math.cos(r))
}
