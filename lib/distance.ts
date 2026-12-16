import type { LL } from './geo'
// Keep the browser's city picker independent of the WebGL bundle.
export function kmBetween(a: LL, b: LL) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(h, 1)))
}
