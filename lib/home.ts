import { kmBetween } from './distance'

export type City = {
  id: string
  city: string
  country: string
  cc: string
  lat: number
  lon: number
  tz?: string
}

export function nearestCity<C extends { lat: number; lon: number }>(
  lat: number,
  lon: number,
  cities: C[],
): C {
  let best = cities[0],
    bestKm = Infinity
  for (const c of cities) {
    const km = kmBetween({ lat, lon }, c)
    if (km < bestKm) {
      best = c
      bestKm = km
    }
  }
  return best
}

/**
 * Guess from the browser's time zone (section 8). `offsetMinutes` is what
 * Date#getTimezoneOffset returns: minutes behind UTC, so UTC+8 is −480.
 */
export function guessHome<C extends City>(tz: string, offsetMinutes: number, cities: C[]): C {
  return cities.find((c) => c.tz === tz) ?? nearestCity(15, -offsetMinutes / 4, cities)
}
