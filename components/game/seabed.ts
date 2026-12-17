import { seabedLevel } from '@/lib/timeline/fiber'
import type { BiomeSpec, SeaBiomeId } from '@/lib/biomes'

type SeabedPalette = {
  deep: string
  shale: string
  clay: string
  clayRim: string
  subSand: string
  subSandRim: string
  sand: string
  sandMid: string
  sandTop: string
  ledge: string
  ledgeShadow: string
  pebbleA: string
  pebbleB: string
  pebbleHi: string
  rockTop: [string, string, string]
  rockMid: [string, string, string]
  rockLow: [string, string, string]
}

const PALETTES: Record<SeaBiomeId, SeabedPalette> = {
  // Original golden reef sand + purple reef shale
  coral: {
    deep: '#14142f',
    shale: '#242044',
    clay: '#3d3057',
    clayRim: '#5a3955',
    subSand: '#975455',
    subSandRim: '#c57356',
    sand: '#e89e64',
    sandMid: '#f6c67c',
    sandTop: '#fff1b0',
    ledge: '#4b3455',
    ledgeShadow: '#211e40',
    pebbleA: '#cb7952',
    pebbleB: '#754450',
    pebbleHi: '#ffdda0',
    rockTop: ['#86556a', '#5a425d', '#352844'],
    rockMid: ['#49365f', '#352b54', '#191731'],
    rockLow: ['#30264b', '#211d3c', '#0e122b'],
  },
  // Emerald kelp mossy silt + dark teal basalt
  kelp: {
    deep: '#071a1e',
    shale: '#0d2b2e',
    clay: '#14403e',
    clayRim: '#1e574e',
    subSand: '#266957',
    subSandRim: '#3a876b',
    sand: '#55ab7f',
    sandMid: '#82cf9a',
    sandTop: '#c4f2be',
    ledge: '#1e504a',
    ledgeShadow: '#0b2226',
    pebbleA: '#3d8f6d',
    pebbleB: '#1f544a',
    pebbleHi: '#b9f5be',
    rockTop: ['#3a7d6d', '#24574e', '#133330'],
    rockMid: ['#234f4c', '#183b3c', '#0b2124'],
    rockLow: ['#19383a', '#10272b', '#07161a'],
  },
  // Moody cobalt shipwreck slate & weathered silt
  wreck: {
    deep: '#0b1024',
    shale: '#131d3b',
    clay: '#1f2e54',
    clayRim: '#31446e',
    subSand: '#425982',
    subSandRim: '#5d779e',
    sand: '#7d97b8',
    sandMid: '#a5bdd6',
    sandTop: '#d7e8f5',
    ledge: '#354970',
    ledgeShadow: '#121b36',
    pebbleA: '#647ea3',
    pebbleB: '#3b4e73',
    pebbleHi: '#d4e9ff',
    rockTop: ['#5e7599', '#3d5173', '#22314d'],
    rockMid: ['#35496e', '#263654', '#131d36'],
    rockLow: ['#253352', '#19243d', '#0d1429'],
  },
  // Deep obsidian volcanic trench + glowing magma fissures
  abyss: {
    deep: '#07050f',
    shale: '#120b1f',
    clay: '#1f122e',
    clayRim: '#381938',
    subSand: '#4a1f36',
    subSandRim: '#6e2833',
    sand: '#3b243d',
    sandMid: '#54304d',
    sandTop: '#8f4763',
    ledge: '#522238',
    ledgeShadow: '#12091c',
    pebbleA: '#7a2b38',
    pebbleB: '#421a2d',
    pebbleHi: '#ff8a5c',
    rockTop: ['#612c47', '#3d1d33', '#210f21'],
    rockMid: ['#3b1b33', '#271226', '#120817'],
    rockLow: ['#291326', '#1a0c1c', '#0b0510'],
  },
  // Frozen glacial white-cyan shelf + deep Arctic strata
  arctic: {
    deep: '#08172b',
    shale: '#102745',
    clay: '#1a3c63',
    clayRim: '#295785',
    subSand: '#3f76a3',
    subSandRim: '#62a2cc',
    sand: '#89cceb',
    sandMid: '#bdf0ff',
    sandTop: '#f0fdff',
    ledge: '#3b73a1',
    ledgeShadow: '#0f2542',
    pebbleA: '#6bb8de',
    pebbleB: '#356a94',
    pebbleHi: '#ffffff',
    rockTop: ['#6aaad1', '#427aa3', '#234a6e'],
    rockMid: ['#386b94', '#264d73', '#132a47'],
    rockLow: ['#24496e', '#173454', '#0b1c33'],
  },
}

export const SEABED_DPR = 1.5

// Draw once per crossing (pre-warmed ahead of animation) at crisp HiDPI.
// Caps pixel buffer dimensions so even huge 4-boost ocean crossings stay super fast and smooth.
export function sediment(span: number, biomes?: readonly BiomeSpec[]) {
  const logicalW = Math.max(2, Math.ceil(span))
  const dpr = Math.min(SEABED_DPR, 3600 / Math.max(1, logicalW))
  const tile = document.createElement('canvas')
  tile.width = Math.max(2, Math.round(logicalW * dpr))
  tile.height = Math.round(402 * SEABED_DPR)
  const ctx = tile.getContext('2d')!
  ctx.scale(tile.width / logicalW, SEABED_DPR)
  let seed = 403
  const rand = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }

  const list: SeaBiomeId[] =
    biomes && biomes.length
      ? biomes.map((b) => (b.id in PALETTES ? (b.id as SeaBiomeId) : 'coral'))
      : ['coral']

  const biomeAt = (x: number, y = 240): SeaBiomeId => {
    if (list.length <= 1) return list[0]
    const scaled = Math.max(0, Math.min(list.length - 0.0001, (x / Math.max(1, logicalW)) * list.length))
    const idx = Math.floor(scaled)
    const frac = scaled - idx
    // Organic transition band near biome boundaries so strata blend seamlessly
    const band = 0.12
    const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1
    if (frac > 1 - band && idx + 1 < list.length) {
      const t = (frac - (1 - band)) / (band * 2)
      return hash < t ? list[idx + 1] : list[idx]
    }
    if (frac < band && idx > 0) {
      const t = (band - frac) / (band * 2)
      return hash < t ? list[idx - 1] : list[idx]
    }
    return list[idx]
  }

  for (let x = 0; x < logicalW; x += 2) {
    const id = biomeAt(x)
    const p = PALETTES[id]
    const y = seabedLevel(x)
    const sand = y + 17 + 3 * Math.sin(x / 13) + 2 * Math.cos(x / 31) + rand(2) * 0.6
    const clay = sand + 16 + 4 * Math.sin(x / 27) + rand(2) * 0.6
    const shale = clay + 19 + 4 * Math.cos(x / 23) + rand(3) * 0.6
    const ledge = 341 + 6 * Math.cos(x / 14) + 5 * Math.sin(x / 25) + rand(3) * 0.6
    rect(p.deep, x, y, 2.4, 402 - y)
    rect(p.shale, x, shale, 2.4, ledge - shale)
    rect(p.clay, x, clay, 2.4, shale - clay)
    rect(p.clayRim, x, clay, 2.4, 5.5 + rand(3))
    rect(p.subSand, x, sand, 2.4, clay - sand)
    rect(p.subSandRim, x, sand, 2.4, 4.5 + rand(4))
    rect(p.sand, x, y, 2.4, sand - y)
    rect(p.sandMid, x, y, 2.4, 6.5 + rand(4))
    rect(p.sandTop, x, y, 2.4, 2 + rand(2))
    rect(p.ledge, x, ledge, 2.4, 4 + rand(3))
    rect(p.ledgeShadow, x, ledge + 8, 2.4, 10 + rand(5))
    // Glowing magma veins along deep volcanic fissures in Abyssal Trench
    if (id === 'abyss' && rand(9) === 0) {
      const fy = ledge - 6 + rand(36)
      rect('#ff5828', x, fy, 2.2, 1.8)
      if (rand(3) === 0) rect('#ffca66', x, fy, 1.8, 1)
    }
  }

  // Smoothly rounded beds of stone and silt with lit upper faces matching each zone.
  const rockCount = Math.min(2600, Math.round(logicalW * 0.85))
  for (let i = 0; i < rockCount; i++) {
    const x = rand(logicalW),
      y = seabedLevel(x) + 9 + rand(192)
    const id = biomeAt(x)
    const p = PALETTES[id]
    if (y < 235) {
      const pw = 1.5 + rand(4)
      const ph = 1 + rand(2)
      ctx.fillStyle = y < 218 ? p.pebbleA : p.pebbleB
      ctx.beginPath()
      ctx.ellipse(x + pw * 0.5, y + ph * 0.5, pw * 0.55, ph * 0.55, 0, 0, Math.PI * 2)
      ctx.fill()
      if (rand(3) === 0) {
        ctx.fillStyle = p.pebbleHi
        ctx.fillRect(x, y - 0.5, pw * 0.6, 0.8)
      }
      continue
    }
    const w = 3.5 + rand(13),
      h = 2 + rand(5)
    const [top, body, shadow] = y < 252 ? p.rockTop : y < 337 ? p.rockMid : p.rockLow
    ctx.fillStyle = shadow
    ctx.beginPath()
    ctx.roundRect(x - 0.5, y + 1, w + 1, h + 1, 1.8)
    ctx.fill()
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 1.5)
    ctx.fill()
    ctx.fillStyle = top
    ctx.beginPath()
    ctx.roundRect(x + 1.5, y - 0.5, Math.max(1.5, w - 3), 1.3, 0.8)
    ctx.fill()
    // Occasional glowing hydrothermal ember or ice glint in abyss/arctic
    if (id === 'abyss' && y > 265 && rand(14) === 0) {
      rect('#ff6b33', x + 1, y + 0.5, Math.max(2, w - 4), 1.1)
    } else if (id === 'arctic' && rand(10) === 0) {
      rect('#e6fdff', x + 2, y - 0.5, Math.max(2, w - 3), 1.1)
    }
  }

  // Biome-specific surface details along the top seabed rim.
  for (let x = 15; x < logicalW; x += 24 + rand(38)) {
    const id = biomeAt(x)
    const y = seabedLevel(x) - 1
    if (id === 'coral') {
      // Smooth shells
      ctx.fillStyle = '#935764'
      ctx.beginPath()
      ctx.ellipse(x + 3.5, y + 0.8, 5, 1.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffe1ac'
      ctx.beginPath()
      ctx.arc(x + 3.5, y + 0.5, 3.6, Math.PI, 0)
      ctx.fill()
      ctx.fillStyle = '#fff6cf'
      ctx.beginPath()
      ctx.arc(x + 3.5, y - 0.2, 2, Math.PI, 0)
      ctx.fill()
      rect('#f99781', x + 3, y - 2, 1, 2.8)
    } else if (id === 'kelp') {
      // Mossy pebbles & glowing sea-green anemone tufts
      ctx.fillStyle = '#123b38'
      ctx.beginPath()
      ctx.ellipse(x + 3, y + 0.8, 5.5, 1.6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#359c72'
      ctx.beginPath()
      ctx.arc(x + 3, y + 0.2, 3.2, Math.PI, 0)
      ctx.fill()
      ctx.fillStyle = '#8ef7b4'
      ctx.beginPath()
      ctx.arc(x + 3, y - 1.5, 1.8, Math.PI, 0)
      ctx.fill()
    } else if (id === 'wreck') {
      // Weathered rusted iron rivets & broken timber planks
      rect('#222e47', x - 2, y, 12, 2)
      rect('#6b483d', x, y - 2, 9, 2)
      rect('#b57c5e', x + 1, y - 2, 2, 1)
      rect('#59d4ff', x + 6, y - 3, 2, 1.2)
    } else if (id === 'abyss') {
      // Glowing mini vent chimneys & bioluminescent spores
      ctx.fillStyle = '#1e0f24'
      ctx.beginPath()
      ctx.moveTo(x - 3, y + 2)
      ctx.lineTo(x - 1, y - 4)
      ctx.lineTo(x + 5, y - 4)
      ctx.lineTo(x + 7, y + 2)
      ctx.closePath()
      ctx.fill()
      rect('#ff5a2b', x, y - 4.5, 4, 2)
      rect('#ffe182', x + 1, y - 5.5, 2, 1.2)
    } else if (id === 'arctic') {
      // Crystalline ice shards poking out of the frozen shelf
      ctx.fillStyle = '#326a96'
      ctx.beginPath()
      ctx.ellipse(x + 3, y + 1, 4.5, 1.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#94e8ff'
      ctx.beginPath()
      ctx.moveTo(x, y + 0.5)
      ctx.lineTo(x + 2.5, y - 6.5)
      ctx.lineTo(x + 5.5, y + 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(x + 1.5, y - 0.5)
      ctx.lineTo(x + 2.5, y - 6.5)
      ctx.lineTo(x + 3.6, y - 1)
      ctx.closePath()
      ctx.fill()
    }
  }
  return tile
}
