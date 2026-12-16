import regions from '@/content/regions.json'
import type { Destination, Home } from './destinations'

const codes = new Map(regions.map((r) => [r.code, r.cc]))
export function centerCode(home: Home, to?: Destination) {
  if (to?.kind === 'region') return codes.get(to.code) ?? home.cc
  return home.id === 'cebu-ph' ? 'CEB' : home.cc
}
export function centerArt(code: string) {
  return '/art/centers/' + code + '.webp'
}
