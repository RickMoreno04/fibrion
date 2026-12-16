import { describe, expect, it } from 'vitest'
import { guessHome, nearestCity } from '@/lib/home'
import cities from '@/content/cities.json'

describe('guessHome', () => {
  it('matches the time zone', () => expect(guessHome('Asia/Manila', -480, cities).city).toBe('Manila'))
  it('falls back to the city nearest lat 15, lon −offset/4', () => {
    // UTC+0 with an unknown zone → near (15, 0): Accra or Lagos-ish, never Manila
    const c = guessHome('Etc/Unknown', 0, cities)
    expect(Math.abs(c.lon)).toBeLessThan(20)
  })
  it('uses the offset sign the way getTimezoneOffset reports it', () => {
    // getTimezoneOffset() is −540 for UTC+9 → nearest to (15, +135), which is Manila, east of 100° E
    expect(guessHome('Asia/Unknown', -540, cities).lon).toBeGreaterThan(100)
    // and +300 for UTC−5 → (15, −75): somewhere in the Americas
    expect(guessHome('America/Unknown', 300, cities).lon).toBeLessThan(-60)
  })
})

describe('nearestCity', () => {
  it('finds the closest listed city', () => expect(nearestCity(51.4, -0.3, cities).city).toBe('London'))
})
