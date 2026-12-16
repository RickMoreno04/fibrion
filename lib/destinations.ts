import regions from '@/content/regions.json'
import cities from '@/content/cities.json'
import type { LL } from './geo'
import { kmBetween } from './distance'
import { guessHome as guess, nearestCity as nearest } from './home'
import { statsFor, type Outcome } from './tiers'
export type City = (typeof cities)[number]
export type Home = City & { exact?: boolean }
export type Destination =
  { kind: 'edge' } | { kind: 'orbit' } | ({ kind: 'region' } & Omit<(typeof regions)[number], 'cc'>)

const countries = new Map(regions.map((r) => [r.code, r.cc]))
// Look up the Region independently of the saved result so older replays work too.
export function usesSubmarineCable(from: Pick<Home, 'cc'>, destination: Destination, tier: Outcome) {
  if (tier < 3 || destination.kind !== 'region') return false
  const cc = countries.get(destination.code)
  return !!cc && cc !== from.cc
}

export function previewTrip(home: Home, tier: 2 | 3 | 4) {
  const available = tier >= 3 ? regions.filter((r) => r.cc !== home.cc) : regions
  return { ...trip(home, tier, available), tier }
}
export const nearestCity = (point: LL) => nearest(point.lat, point.lon, cities)
export function guessHome(
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  offset = new Date().getTimezoneOffset(),
) {
  const names: Record<string, string> = {
    'Asia/Calcutta': 'Asia/Kolkata',
    'Asia/Saigon': 'Asia/Ho_Chi_Minh',
    'Europe/Kiev': 'Europe/Kyiv',
    'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  }
  return guess(names[zone] ?? zone, offset, cities)
}
export function pickDestinations(home: LL, available = regions) {
  const sorted = available
    .map((r) => ({ ...r, km: kmBetween(home, r) }))
    .filter((r) => r.km > 350)
    .sort((a, b) => a.km - b.km)
  return {
    2: sorted[0],
    3: sorted[Math.floor(sorted.length * 0.3)],
    4: sorted[Math.floor(sorted.length * 0.62)],
    5: sorted[sorted.length - 1],
  }
}
export function trip(home: LL, tier: Outcome, available = regions) {
  let destination: Destination = { kind: 'edge' },
    distance = 0
  if (tier === 6) {
    destination = { kind: 'orbit' }
    distance = 2000
  } else if (tier !== 0 && tier !== 1) {
    const { km, code, city, lat, lon } = pickDestinations(home, available)[tier]
    distance = km
    destination = { kind: 'region', code, city, lat, lon }
  }
  return { destination, ...statsFor(tier, distance) }
}
export const where = (t: Outcome, to: Destination) =>
  !t ? 'dropped' : to.kind === 'edge' ? 'Edge cache' : to.kind === 'orbit' ? 'Orbit' : to.city
export const code = (t: Outcome, to: Destination) =>
  to.kind === 'region' ? to.code : to.kind === 'orbit' ? 'Ground Station' : t ? 'Edge cache' : '404'
