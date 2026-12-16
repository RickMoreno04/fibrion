export type LandBiomeId = 'canopy' | 'neon' | 'alpine' | 'canyon' | 'coast'
export type SeaBiomeId = 'coral' | 'kelp' | 'dropoff' | 'abyss' | 'arctic'
export type BiomeId = LandBiomeId | SeaBiomeId

export type BiomeSpec = {
  id: BiomeId
  medium: 'land' | 'submarine'
  label: string
  tag: string
  skyTop: string
  skyMid: string
  skyHorizon: string
  fogColor: string
  accent: string
  secondary: string
  groundColor: string
  groundHighlight: string
  tunnelColor: string
  lightColor: string
  ambientColor: string
}

export const LAND_BIOMES: readonly LandBiomeId[] = ['canopy', 'neon', 'alpine', 'canyon', 'coast']
export const SEA_BIOMES: readonly SeaBiomeId[] = ['coral', 'kelp', 'dropoff', 'abyss', 'arctic']

export const BIOMES: Record<BiomeId, BiomeSpec> = {
  canopy: {
    id: 'canopy',
    medium: 'land',
    label: 'Singapore Canopy',
    tag: 'OVERLAND',
    skyTop: '#061229',
    skyMid: '#183766',
    skyHorizon: '#f28b50',
    fogColor: '#1b2c4b',
    accent: '#3ddcff',
    secondary: '#ff761c',
    groundColor: '#171c26',
    groundHighlight: '#2d3748',
    tunnelColor: '#ff761c',
    lightColor: '#ffd4a3',
    ambientColor: '#4c75a8',
  },
  neon: {
    id: 'neon',
    medium: 'land',
    label: 'Neon Megacity',
    tag: 'OVERLAND',
    skyTop: '#08071a',
    skyMid: '#241447',
    skyHorizon: '#d94d7a',
    fogColor: '#1c1238',
    accent: '#ff4fd8',
    secondary: '#3ddcff',
    groundColor: '#141322',
    groundHighlight: '#2b2847',
    tunnelColor: '#3ddcff',
    lightColor: '#ffb5e8',
    ambientColor: '#564396',
  },
  alpine: {
    id: 'alpine',
    medium: 'land',
    label: 'Alpine Bore',
    tag: 'OVERLAND',
    skyTop: '#061124',
    skyMid: '#103c5c',
    skyHorizon: '#6edec0',
    fogColor: '#13314a',
    accent: '#63f5d0',
    secondary: '#9fd6ff',
    groundColor: '#18212b',
    groundHighlight: '#36495c',
    tunnelColor: '#63f5d0',
    lightColor: '#d9f7ff',
    ambientColor: '#4a7fa3',
  },
  canyon: {
    id: 'canyon',
    medium: 'land',
    label: 'Solar Canyon',
    tag: 'OVERLAND',
    skyTop: '#1c0d24',
    skyMid: '#6e2c36',
    skyHorizon: '#ffaa4c',
    fogColor: '#4d232b',
    accent: '#ffb547',
    secondary: '#ff6030',
    groundColor: '#291714',
    groundHighlight: '#613328',
    tunnelColor: '#ffb547',
    lightColor: '#ffd296',
    ambientColor: '#915241',
  },
  coast: {
    id: 'coast',
    medium: 'land',
    label: 'Coastal Landing',
    tag: 'OVERLAND',
    skyTop: '#081833',
    skyMid: '#284a75',
    skyHorizon: '#ff9c63',
    fogColor: '#1e3554',
    accent: '#ff8a47',
    secondary: '#6ce8ff',
    groundColor: '#1e1c24',
    groundHighlight: '#473e4f',
    tunnelColor: '#ff8a47',
    lightColor: '#ffe0ba',
    ambientColor: '#5b7ba3',
  },
  coral: {
    id: 'coral',
    medium: 'submarine',
    label: 'Coral Shelf',
    tag: 'SUBSEA',
    skyTop: '#24d9d5',
    skyMid: '#0778b8',
    skyHorizon: '#0a2d6b',
    fogColor: '#0b5c94',
    accent: '#59f7e8',
    secondary: '#ff8e5c',
    groundColor: '#1f364d',
    groundHighlight: '#597482',
    tunnelColor: '#59f7e8',
    lightColor: '#aef9ff',
    ambientColor: '#2292b8',
  },
  kelp: {
    id: 'kelp',
    medium: 'submarine',
    label: 'Kelp Cathedral',
    tag: 'SUBSEA',
    skyTop: '#29bfa3',
    skyMid: '#0a6e6b',
    skyHorizon: '#062638',
    fogColor: '#094f54',
    accent: '#57f2a5',
    secondary: '#3ddcff',
    groundColor: '#11292b',
    groundHighlight: '#27524f',
    tunnelColor: '#57f2a5',
    lightColor: '#9bf7d3',
    ambientColor: '#1f7a73',
  },
  dropoff: {
    id: 'dropoff',
    medium: 'submarine',
    label: 'Twilight Drop-Off',
    tag: 'SUBSEA',
    skyTop: '#164c8f',
    skyMid: '#0c2359',
    skyHorizon: '#080b2b',
    fogColor: '#0c1f4d',
    accent: '#c07bff',
    secondary: '#3ddcff',
    groundColor: '#10152e',
    groundHighlight: '#26315e',
    tunnelColor: '#c07bff',
    lightColor: '#b3baff',
    ambientColor: '#283d80',
  },
  abyss: {
    id: 'abyss',
    medium: 'submarine',
    label: 'Abyssal Vents',
    tag: 'SUBSEA',
    skyTop: '#0d1438',
    skyMid: '#080a21',
    skyHorizon: '#040512',
    fogColor: '#08091f',
    accent: '#ff5d38',
    secondary: '#ff6fb5',
    groundColor: '#0e0c14',
    groundHighlight: '#361a1a',
    tunnelColor: '#ff5d38',
    lightColor: '#ff9770',
    ambientColor: '#261e47',
  },
  arctic: {
    id: 'arctic',
    medium: 'submarine',
    label: 'Arctic Shelf',
    tag: 'SUBSEA',
    skyTop: '#7be8ff',
    skyMid: '#1f78ab',
    skyHorizon: '#092547',
    fogColor: '#155078',
    accent: '#9ef2ff',
    secondary: '#d9f8ff',
    groundColor: '#132638',
    groundHighlight: '#3b6687',
    tunnelColor: '#9ef2ff',
    lightColor: '#e0fbff',
    ambientColor: '#4da3c9',
  },
}

function landForCode(code: string, fallbackIndex: number): LandBiomeId {
  if (code === 'ap-southeast-1' || code === 'SG') return 'canopy'
  if (code.startsWith('ap-northeast') || code === 'JP' || code === 'KR') return 'neon'
  if (code === 'us-west-2' || code.startsWith('ca-') || code === 'eu-north-1' || code === 'eu-central-2')
    return 'alpine'
  if (code.startsWith('me-') || code.startsWith('ap-south-') || code === 'us-east-2' || code === 'mx-central-1')
    return 'canyon'
  if (code === 'us-west-1' || code === 'US' || code.startsWith('ap-southeast') || code.startsWith('eu-'))
    return 'coast'
  return LAND_BIOMES[((fallbackIndex % LAND_BIOMES.length) + LAND_BIOMES.length) % LAND_BIOMES.length]
}

function seaOrderFor(code: string, area: number): SeaBiomeId[] {
  // Rotate starting ocean zone by prompt index (area) so back-to-back sea runs never begin in the same sea.
  const base: SeaBiomeId[] =
    code === 'us-west-2' || code.startsWith('ca-') || code === 'eu-north-1'
      ? ['arctic', 'dropoff', 'kelp', 'abyss', 'coral']
      : ['coral', 'kelp', 'dropoff', 'abyss', 'arctic']
  const shift = ((area % base.length) + base.length) % base.length
  return [...base.slice(shift), ...base.slice(0, shift)]
}

export type BiomePlan = {
  /** Distinct land biomes used for overland legs (one per boost leg, never repeating back-to-back). */
  land: BiomeSpec[]
  /** Distinct subsea biomes encountered across an international ocean crossing. */
  sea: BiomeSpec[]
  /** Destination land biome shown after emerging from sea (or at the final overland stop). */
  arrivalLand: BiomeSpec
}

export function planBiomes(options: {
  origin: string
  destination: string
  submarine: boolean
  area: number
  boosts: number
}): BiomePlan {
  const { origin, destination, area, boosts } = options
  const count = Math.max(1, boosts + 1)

  // Start each prompt with a fresh land biome by rotating with `area` while honoring Singapore on prompt 0.
  const preferredStart =
    area === 0 ? landForCode(origin, 0) : LAND_BIOMES[area % LAND_BIOMES.length]
  const preferredEnd = landForCode(destination, area + 2)

  // Build a non-repeating ordered sequence of land biomes.
  const startIdx = LAND_BIOMES.indexOf(preferredStart)
  const rotatedLand = [...LAND_BIOMES.slice(startIdx), ...LAND_BIOMES.slice(0, startIdx)]
  const land: BiomeSpec[] = []
  for (let i = 0; i < count; i++) {
    land.push(BIOMES[rotatedLand[i % rotatedLand.length]])
  }

  // Ensure arrival land differs from the opening land when possible.
  const arrivalId: LandBiomeId =
    preferredEnd !== land[0].id
      ? preferredEnd
      : rotatedLand[Math.min(1, rotatedLand.length - 1)]

  const seaOrder = seaOrderFor(destination, area)
  const seaCount = Math.max(2, Math.min(SEA_BIOMES.length, boosts + 1))
  const sea = seaOrder.slice(0, seaCount).map((id) => BIOMES[id])

  return { land, sea, arrivalLand: BIOMES[arrivalId] }
}

/**
 * Resolve the currently visible biome along the route.
 * - On submarine sections, smoothly step through the distinct sea biomes by ocean progress.
 * - On overland sections, advance to a new land biome on every boost leg (or show arrival land near destination).
 */
export function activeBiome(
  plan: BiomePlan,
  atSea: boolean,
  boost: number,
  seaProgress: number,
  nearEnd: boolean,
): BiomeSpec {
  if (atSea && plan.sea.length > 0) {
    const clamped = Math.max(0, Math.min(0.9999, seaProgress))
    const idx = Math.floor(clamped * plan.sea.length)
    return plan.sea[idx]
  }
  if (nearEnd) return plan.arrivalLand
  const idx = Math.max(0, Math.min(plan.land.length - 1, boost))
  return plan.land[idx]
}
