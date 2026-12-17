import { kmBetween } from './distance'
import { centerCode } from './centers'
import { type Home, type Destination } from './destinations'
import { type Flight } from './timeline/stage'
import { boostCount, runMeters } from './timeline/run'
import { tiers, type Outcome } from './tiers'
import regions from '@/content/regions.json'
import cities from '@/content/cities.json'

export function regionHall(cc: string, code = '') {
  switch (code) {
    case 'us-west-1':
      return 'bridge'
    case 'us-west-2':
      return 'polar'
    case 'us-east-1':
      return 'vault'
    case 'us-east-2':
      return 'dunes'
    case 'ap-northeast-3':
      return 'vault'
    case 'ap-south-2':
      return 'grid'
    case 'ap-southeast-4':
      return 'polar'
    case 'ca-west-1':
      return 'bridge'
  }
  if (['SG', 'MY', 'TH', 'ID', 'BR', 'VN', 'NZ', 'CO'].includes(cc)) return 'canopy'
  if (['US', 'AU', 'PT', 'NL', 'CL', 'ZA'].includes(cc)) return 'bridge'
  if (['CA', 'NO', 'SE', 'FI', 'CH', 'IE', 'AT'].includes(cc)) return 'polar'
  if (['JP', 'HK', 'KR', 'CN', 'TW'].includes(cc)) return 'grid'
  if (['IN', 'EG', 'IL', 'SA', 'AE', 'BH', 'KE', 'MA', 'ES', 'IT', 'MX'].includes(cc)) return 'dunes'
  if (['GB', 'DE', 'BE', 'FR', 'CZ', 'DK', 'PL', 'GR'].includes(cc)) return 'vault'
  return 'hall'
}
export type Place = { cc: string; city: string; code: string; hall: string }
export function place(home: Home, to?: Destination): Place {
  const cc = centerCode(home, to)
  const region = to?.kind === 'region' ? to : null
  const code = region?.code ?? regions.find((r) => r.city === home.city && r.cc === home.cc)?.code ?? cc
  return { cc, code, city: region?.city ?? home.city, hall: regionHall(cc, code) }
}
export function hallStyle(origin: Place, dest = origin) {
  return {
    '--origin': `url(/art/${origin.hall}.webp)`,
    '--origin-mobile': `url(/art/${origin.hall}-mobile.webp)`,
    '--arrival': `url(/art/${dest.hall}.webp)`,
    '--arrival-mobile': `url(/art/${dest.hall}-mobile.webp)`,
  }
}
export const spans = (tier: Outcome) =>
  tier === 0 ? 0 : tier === 1 ? 0.58 : 1.16 + boostCount(tier) * 1.86

export const singapore = cities.find((c) => c.id === 'singapore-sg')!
export const regionLadder = regions
  .map((r) => ({ ...r, km: kmBetween(singapore, r) }))
  .sort((a, b) => a.km - b.km)
  .map((r, index) => ({
    ...r,
    meters:
      index === 0
        ? 0
        : index <= 20
          ? 200 + index * 50
          : index <= 28
            ? 1200 + (index - 20) * 100
            : 2000 + (index - 28) * 400,
  }))

export function regionAt(meters: number) {
  const { city, code, lat, lon } = regionLadder.findLast((r) => r.meters <= meters) ?? regionLadder[0]
  return { kind: 'region' as const, city, code, lat, lon }
}

export function journey(flights: readonly { result: Pick<Flight['result'], 'tier' | 'points'> }[]) {
  let meters = 0,
    offset = 0
  for (const { result } of flights) {
    offset += spans(result.tier)
    meters += runMeters(result.points)
  }
  return { station: place(singapore, regionAt(meters)), meters, offset }
}

// Scripted service examples. Scores use the same tier values as a live run.
const samples = [
  ['Amazon S3', 2],
  ['Amazon RDS', 3],
  ['AWS Fargate', 4],
  ['AWS Snowball', 5],
  ['AWS HealthScribe', 6],
] as const
export const demoTrip = samples.map(([answer, tier], index) => {
  const total = samples.slice(0, index + 1).reduce((sum, [, t]) => sum + tiers[t].points, 0)
  return {
    index,
    answer,
    from: singapore,
    total,
    result: { tier, points: tiers[tier].points, destination: regionAt(runMeters(total)) },
  }
})
