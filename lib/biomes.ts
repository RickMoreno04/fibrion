export type LandBiomeId = 'canopy' | 'neon' | 'bridge' | 'alpine' | 'canyon'
export type SeaBiomeId = 'coral' | 'kelp' | 'wreck' | 'abyss' | 'arctic'
export type BiomeId = LandBiomeId | SeaBiomeId

export type BiomeSpec = {
  id: BiomeId
  medium: 'land' | 'submarine'
  label: string
  tag: string
  accent: string
  /** Painted pixel-art panorama path for subsea biomes. */
  art?: string
  /** Underground bedrock or seabed palette for matching pixel strata. */
  rockBase: string
  rockShades: readonly [string, string, string, string, string]
  rockHighlight: string
  ductAccent: string
  /** Seabed surface sand/crust gradient stops (subsea only). */
  sandStops?: readonly [string, string, string]
}

export const LAND_BIOMES: readonly LandBiomeId[] = ['canopy', 'neon', 'bridge', 'alpine', 'canyon']
export const SEA_BIOMES: readonly SeaBiomeId[] = ['coral', 'kelp', 'wreck', 'abyss', 'arctic']

export const BIOMES: Record<BiomeId, BiomeSpec> = {
  canopy: {
    id: 'canopy',
    medium: 'land',
    label: 'Singapore Canopy',
    tag: 'OVERLAND',
    accent: '#3ddcff',
    rockBase: '#0e0e10',
    rockShades: ['#19191b', '#141415', '#1d1d1e', '#171718', '#232324'],
    rockHighlight: '#353536',
    ductAccent: '#ff761c',
  },
  neon: {
    id: 'neon',
    medium: 'land',
    label: 'Tokyo Neon',
    tag: 'OVERLAND',
    accent: '#ff4fd8',
    rockBase: '#0c0b16',
    rockShades: ['#161428', '#121122', '#1c1933', '#151427', '#232040'],
    rockHighlight: '#3c3663',
    ductAccent: '#3ddcff',
  },
  bridge: {
    id: 'bridge',
    medium: 'land',
    label: 'Coastal Bay',
    tag: 'OVERLAND',
    accent: '#ff8a47',
    rockBase: '#141014',
    rockShades: ['#221a1f', '#1c151a', '#291f24', '#1f181d', '#302429'],
    rockHighlight: '#4f3a40',
    ductAccent: '#ff8a47',
  },
  alpine: {
    id: 'alpine',
    medium: 'land',
    label: 'Alpine Bore',
    tag: 'OVERLAND',
    accent: '#63f5d0',
    rockBase: '#0c1218',
    rockShades: ['#14202b', '#101a24', '#192836', '#121d28', '#213445'],
    rockHighlight: '#3d5c73',
    ductAccent: '#63f5d0',
  },
  canyon: {
    id: 'canyon',
    medium: 'land',
    label: 'Solar Canyon',
    tag: 'OVERLAND',
    accent: '#ffb547',
    rockBase: '#1a0e0b',
    rockShades: ['#2b1711', '#23120d', '#361d15', '#27140f', '#422319'],
    rockHighlight: '#6b3826',
    ductAccent: '#ffb547',
  },
  coral: {
    id: 'coral',
    medium: 'submarine',
    label: 'Coral Reef',
    tag: 'SUBSEA',
    accent: '#59f7e8',
    art: '/art/reef.webp',
    rockBase: '#201843',
    rockShades: ['#1b1138', '#251a48', '#2f2153', '#160d2f', '#382a5e'],
    rockHighlight: '#50427a',
    ductAccent: '#59f7e8',
    sandStops: ['#ffe2a2', '#f1b370', '#a96259'],
  },
  kelp: {
    id: 'kelp',
    medium: 'submarine',
    label: 'Kelp Cathedral',
    tag: 'SUBSEA',
    accent: '#57f2a5',
    art: '/art/sea-kelp.webp',
    rockBase: '#0d2226',
    rockShades: ['#102b2f', '#0b1e22', '#17383b', '#0f262a', '#1f4748'],
    rockHighlight: '#3a7069',
    ductAccent: '#57f2a5',
    sandStops: ['#9ee3b8', '#4fa386', '#215450'],
  },
  wreck: {
    id: 'wreck',
    medium: 'submarine',
    label: 'Sunken Wreck',
    tag: 'SUBSEA',
    accent: '#63b8ff',
    art: '/art/sea-wreck.webp',
    rockBase: '#11192e',
    rockShades: ['#16213d', '#0f1629', '#1d2b4d', '#131d36', '#26375e'],
    rockHighlight: '#48608c',
    ductAccent: '#63b8ff',
    sandStops: ['#a8c3d9', '#5a7899', '#2b3d5c'],
  },
  abyss: {
    id: 'abyss',
    medium: 'submarine',
    label: 'Abyssal Trench',
    tag: 'SUBSEA',
    accent: '#ff6038',
    art: '/art/sea-abyss.webp',
    rockBase: '#0b0814',
    rockShades: ['#160f21', '#110b1a', '#211329', '#130c1c', '#2e1624'],
    rockHighlight: '#ff5d38',
    ductAccent: '#ff6038',
    sandStops: ['#472c4a', '#29172e', '#140b1a'],
  },
  arctic: {
    id: 'arctic',
    medium: 'submarine',
    label: 'Arctic Shelf',
    tag: 'SUBSEA',
    accent: '#9ef2ff',
    art: '/art/sea-arctic.webp',
    rockBase: '#0e1d30',
    rockShades: ['#142a42', '#0f2238', '#1c3957', '#11263d', '#284d73'],
    rockHighlight: '#7bd8f5',
    ductAccent: '#9ef2ff',
    sandStops: ['#e0fbff', '#8ad6ed', '#39739c'],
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
    return 'bridge'
  return LAND_BIOMES[((fallbackIndex % LAND_BIOMES.length) + LAND_BIOMES.length) % LAND_BIOMES.length]
}

function seaOrderFor(code: string, area: number): SeaBiomeId[] {
  const base: SeaBiomeId[] =
    code === 'us-west-2' || code.startsWith('ca-') || code === 'eu-north-1'
      ? ['arctic', 'wreck', 'kelp', 'abyss', 'coral']
      : ['coral', 'kelp', 'wreck', 'abyss', 'arctic']
  const shift = ((area % base.length) + base.length) % base.length
  return [...base.slice(shift), ...base.slice(0, shift)]
}

export type BiomePlan = {
  land: BiomeSpec[]
  sea: BiomeSpec[]
  arrivalLand: BiomeSpec
}

export function planBiomes(options: {
  origin: string
  destination: string
  submarine: boolean
  area: number
  boosts: number
  startLand?: LandBiomeId
  startSea?: SeaBiomeId
}): BiomePlan {
  const { origin, destination, area, boosts, startLand, startSea } = options
  // Always transition into a fresh overland biome on boosted hops AND on every subsequent prompt (area > 0)
  // so the land background never repeats the starting canopy across consecutive questions!
  const landCount = boosts > 0 || area > 0 ? 2 : 1

  const preferredStart =
    startLand ?? (area === 0 ? landForCode(origin, 0) : LAND_BIOMES[area % LAND_BIOMES.length])
  const preferredEnd = landForCode(destination, area + 2)

  const startIdx = LAND_BIOMES.indexOf(preferredStart)
  const rotatedLand = [...LAND_BIOMES.slice(startIdx), ...LAND_BIOMES.slice(0, startIdx)]
  const land: BiomeSpec[] = []
  for (let i = 0; i < landCount; i++) {
    land.push(BIOMES[rotatedLand[i % rotatedLand.length]])
  }

  const arrivalId: LandBiomeId =
    preferredEnd !== land[0].id ? preferredEnd : rotatedLand[Math.min(1, rotatedLand.length - 1)]

  const baseSea = seaOrderFor(destination, area)
  const seaStartIdx = startSea ? Math.max(0, baseSea.indexOf(startSea)) : 0
  const seaOrder = [...baseSea.slice(seaStartIdx), ...baseSea.slice(0, seaStartIdx)]
  // Scenic subsea pacing: 2 biomes on standard crossings, 3 on mega-rare (4-boost) crossings
  // so each painted underwater panorama stays on screen long enough to appreciate!
  const seaCount = boosts >= 4 ? 3 : 2
  const sea = seaOrder.slice(0, seaCount).map((id) => BIOMES[id])

  return { land, sea, arrivalLand: BIOMES[arrivalId] }
}

export function landBlend(
  plan: BiomePlan,
  rawProgress: number,
  hasOcean: boolean,
): { from: LandBiomeId; to: LandBiomeId; mix: number } {
  const p = Math.max(0, Math.min(1, rawProgress))
  if (hasOcean) {
    const from = plan.land[0].id as LandBiomeId
    const to = plan.arrivalLand.id as LandBiomeId
    const t = Math.max(0, Math.min(1, (p - 0.32) / 0.36))
    return { from, to, mix: t * t * (3 - 2 * t) }
  }
  if (plan.land.length <= 1) {
    const id = plan.land[0].id as LandBiomeId
    return { from: id, to: id, mix: 0 }
  }
  const scaled = p * (plan.land.length - 1)
  const idx = Math.min(plan.land.length - 2, Math.floor(scaled))
  const local = scaled - idx
  // Linger briefly on the starting biome (0..0.20), velvet-dissolve across 0.20..0.66, then savor the fresh biome!
  const t = Math.max(0, Math.min(1, (local - 0.2) / 0.46))
  return {
    from: plan.land[idx].id as LandBiomeId,
    to: plan.land[idx + 1].id as LandBiomeId,
    mix: t * t * (3 - 2 * t),
  }
}

export function activeBiome(
  plan: BiomePlan,
  atSea: boolean,
  boost: number,
  seaProgress: number,
  nearEnd: boolean,
  landProgress?: number,
): BiomeSpec {
  if (atSea && plan.sea.length > 0) {
    const clamped = Math.max(0, Math.min(0.9999, seaProgress))
    return plan.sea[Math.floor(clamped * plan.sea.length)]
  }
  if (nearEnd) return plan.arrivalLand
  if (typeof landProgress === 'number' && plan.land.length > 1) {
    const b = landBlend(plan, landProgress, false)
    return BIOMES[b.mix >= 0.5 ? b.to : b.from]
  }
  const idx = Math.max(0, Math.min(plan.land.length - 1, boost))
  return plan.land[idx]
}
