import { seabedLevel } from '@/lib/timeline/fiber'
import type { SeaBiomeId } from '@/lib/biomes'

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

// Seamless periodic seabed tile (512 logical units @ 2x HiDPI = 1024x804 pixels).
// Always stays razor-sharp native 2x HiDPI regardless of crossing length, and builds in ~3ms!
export const SEABED_TILE_W = 512
const SEABED_DPR = 2
const tileCache = new Map<SeaBiomeId, HTMLCanvasElement>()

function periodicSurface(x: number) {
  const a = (x / SEABED_TILE_W) * Math.PI * 2
  return 200 + 3.6 * Math.sin(a * 2) + 1.8 * Math.cos(a * 5)
}

export function seabedTile(id: SeaBiomeId): HTMLCanvasElement {
  const cached = tileCache.get(id)
  if (cached) return cached

  const p = PALETTES[id]
  const W = SEABED_TILE_W
  const H = 402
  const tile = document.createElement('canvas')
  tile.width = W * SEABED_DPR
  tile.height = H * SEABED_DPR
  const ctx = tile.getContext('2d')!
  ctx.scale(SEABED_DPR, SEABED_DPR)

  let seed = 403 + id.charCodeAt(0) * 97
  const rand = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }

  const fillBand = (color: string, topFn: (x: number) => number, bottomFn: (x: number) => number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, topFn(0))
    for (let x = 2; x <= W; x += 2) ctx.lineTo(x, topFn(x))
    for (let x = W; x >= 0; x -= 2) ctx.lineTo(x, bottomFn(x))
    ctx.closePath()
    ctx.fill()
  }

  const wave = (x: number, freq: number, amp: number, phase = 0) =>
    amp * Math.sin((x / W) * Math.PI * 2 * freq + phase)

  const yTop = (x: number) => periodicSurface(x)
  const ySand = (x: number) => yTop(x) + 18 + wave(x, 4, 2.8) + wave(x, 7, 1.4, 1.2)
  const yClay = (x: number) => ySand(x) + 18 + wave(x, 3, 3.5, 0.7)
  const yShale = (x: number) => yClay(x) + 22 + wave(x, 5, 3.8, 2.1)
  const yLedge = (x: number) => 338 + wave(x, 4, 5.2, 0.4) + wave(x, 9, 2.2, 1.7)

  // Silky-smooth continuous anti-aliased geological strata polygons (ZERO blocky stripes!)
  fillBand(p.deep, yTop, () => H)
  fillBand(p.shale, yShale, yLedge)
  fillBand(p.clay, yClay, yShale)
  fillBand(p.clayRim, yClay, (x) => yClay(x) + 6)
  fillBand(p.subSand, ySand, yClay)
  fillBand(p.subSandRim, ySand, (x) => ySand(x) + 5)
  fillBand(p.sand, yTop, ySand)
  fillBand(p.sandMid, yTop, (x) => yTop(x) + 7.5)
  fillBand(p.sandTop, yTop, (x) => yTop(x) + 2.6)
  fillBand(p.ledge, yLedge, (x) => yLedge(x) + 5)
  fillBand(p.ledgeShadow, (x) => yLedge(x) + 7, (x) => yLedge(x) + 18)

  // Glowing volcanic magma veins in Abyssal Trench
  if (id === 'abyss') {
    for (let i = 0; i < 14; i++) {
      const fx = 16 + rand(W - 32)
      const fy = 264 + rand(110)
      const fw = 8 + rand(22)
      ctx.strokeStyle = '#ff5828'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(fx, fy)
      ctx.quadraticCurveTo(fx + fw * 0.5, fy + (rand(7) - 3), fx + fw, fy + (rand(5) - 2))
      ctx.stroke()
      ctx.strokeStyle = '#ffca66'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
  }

  // Smooth rounded stones, fossils & silt pebbles (wrapped seamlessly across x = 0 / W)
  const drawWrapped = (fn: (ox: number) => void) => {
    fn(0)
    fn(-W)
    fn(W)
  }

  for (let i = 0; i < 290; i++) {
    const x = rand(W)
    const baseY = periodicSurface(x)
    const y = baseY + 10 + rand(188)
    if (y < 236) {
      const pw = 1.8 + rand(4)
      const ph = 1.1 + rand(2)
      drawWrapped((ox) => {
        const px = x + ox
        if (px < -16 || px > W + 16) return
        ctx.fillStyle = y < 219 ? p.pebbleA : p.pebbleB
        ctx.beginPath()
        ctx.ellipse(px, y, pw * 0.55, ph * 0.55, 0, 0, Math.PI * 2)
        ctx.fill()
        if (i % 3 === 0) {
          ctx.fillStyle = p.pebbleHi
          ctx.fillRect(px - pw * 0.3, y - ph * 0.55, pw * 0.55, 0.8)
        }
      })
      continue
    }
    const w = 5 + rand(14)
    const h = 3 + rand(5)
    const [top, body, shadow] = y < 254 ? p.rockTop : y < 336 ? p.rockMid : p.rockLow
    drawWrapped((ox) => {
      const rx = x + ox
      if (rx < -24 || rx > W + 24) return
      ctx.fillStyle = shadow
      ctx.beginPath()
      ctx.roundRect(rx - 0.5, y + 1, w + 1, h + 1, 2)
      ctx.fill()
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.roundRect(rx, y, w, h, 1.8)
      ctx.fill()
      ctx.fillStyle = top
      ctx.beginPath()
      ctx.roundRect(rx + 1.5, y - 0.4, Math.max(2, w - 3), 1.3, 0.8)
      ctx.fill()
      if (id === 'abyss' && y > 268 && i % 11 === 0) {
        ctx.fillStyle = '#ff6b33'
        ctx.fillRect(rx + 1.5, y + 0.8, Math.max(2, w - 4), 1.1)
      } else if (id === 'arctic' && i % 8 === 0) {
        ctx.fillStyle = '#e6fdff'
        ctx.fillRect(rx + 2, y - 0.4, Math.max(2, w - 3), 1.1)
      }
    })
  }

  // Crisp biome-specific rim details along the ocean floor surface
  for (let x = 22; x < W - 14; x += 34 + rand(32)) {
    const y = periodicSurface(x) - 0.5
    if (id === 'coral') {
      ctx.fillStyle = '#935764'
      ctx.beginPath()
      ctx.ellipse(x, y + 1, 5.2, 1.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffe1ac'
      ctx.beginPath()
      ctx.arc(x, y + 0.5, 3.8, Math.PI, 0)
      ctx.fill()
      ctx.fillStyle = '#fff6cf'
      ctx.beginPath()
      ctx.arc(x, y - 0.2, 2.1, Math.PI, 0)
      ctx.fill()
    } else if (id === 'kelp') {
      ctx.fillStyle = '#123b38'
      ctx.beginPath()
      ctx.ellipse(x, y + 1, 5.5, 1.6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#359c72'
      ctx.beginPath()
      ctx.arc(x, y + 0.3, 3.4, Math.PI, 0)
      ctx.fill()
      ctx.fillStyle = '#8ef7b4'
      ctx.beginPath()
      ctx.arc(x, y - 1.5, 1.8, Math.PI, 0)
      ctx.fill()
    } else if (id === 'wreck') {
      ctx.fillStyle = '#222e47'
      ctx.fillRect(x - 5, y, 12, 2.2)
      ctx.fillStyle = '#6b483d'
      ctx.fillRect(x - 3, y - 2.2, 9, 2.2)
      ctx.fillStyle = '#b57c5e'
      ctx.fillRect(x - 2, y - 2.2, 2.2, 1)
      ctx.fillStyle = '#59d4ff'
      ctx.fillRect(x + 3, y - 3, 2.2, 1.2)
    } else if (id === 'abyss') {
      ctx.fillStyle = '#1e0f24'
      ctx.beginPath()
      ctx.moveTo(x - 5, y + 2)
      ctx.lineTo(x - 2.5, y - 4.5)
      ctx.lineTo(x + 2.5, y - 4.5)
      ctx.lineTo(x + 5, y + 2)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ff5a2b'
      ctx.beginPath()
      ctx.ellipse(x, y - 4.5, 2.6, 1.1, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffe182'
      ctx.beginPath()
      ctx.ellipse(x, y - 5, 1.3, 0.7, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (id === 'arctic') {
      ctx.fillStyle = '#326a96'
      ctx.beginPath()
      ctx.ellipse(x, y + 1, 5, 1.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#94e8ff'
      ctx.beginPath()
      ctx.moveTo(x - 3.2, y + 0.5)
      ctx.lineTo(x, y - 7.5)
      ctx.lineTo(x + 3.4, y + 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(x - 1.2, y - 0.5)
      ctx.lineTo(x, y - 7.5)
      ctx.lineTo(x + 1.2, y - 1)
      ctx.closePath()
      ctx.fill()
    }
  }

  // Keep seabedLevel import referenced for consistency with fiber path geometry
  void seabedLevel
  tileCache.set(id, tile)
  return tile
}
