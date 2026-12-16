import type { LandBiomeId } from '@/lib/biomes'

// Pixel silhouettes are drawn on the town layer, behind the roadside.
type Pen = CanvasRenderingContext2D

export type District = 'bay' | 'bridge' | 'alpine' | 'pagoda' | 'desert' | 'oldtown' | 'islands' | 'city'

export function districtForBiome(biome: LandBiomeId): District {
  switch (biome) {
    case 'canopy':
      return 'bay'
    case 'neon':
      return 'pagoda'
    case 'bridge':
      return 'bridge'
    case 'alpine':
      return 'alpine'
    case 'canyon':
      return 'desert'
  }
}

export function district(code: string, area: number): District {
  if (code === 'ap-southeast-1' || code === 'SG') return 'bay'
  if (code === 'us-west-1' || code === 'US') return 'bridge'
  if (code === 'us-west-2' || code.startsWith('ca-') || code === 'eu-north-1') return 'alpine'
  if (code.startsWith('ap-northeast') || code === 'JP') return 'pagoda'
  if (code.startsWith('me-') || code.startsWith('ap-south-')) return 'desert'
  if (code.startsWith('eu-')) return 'oldtown'
  if (code === 'PH' || code === 'CEB' || code.startsWith('ap-southeast')) return 'islands'
  return (['city', 'alpine', 'oldtown', 'desert', 'islands'] as const)[area % 5]
}

export const skies: Record<District, readonly [string, string, string, string, string]> = {
  city: ['#050915', '#161d3c', '#783c50', '#ff8144', '#ffc362'],
  bay: ['#040e2b', '#132768', '#624587', '#eb698e', '#ffb76b'],
  islands: ['#091031', '#252356', '#b54268', '#ff774f', '#ffca71'],
  bridge: ['#081b38', '#304778', '#cf585c', '#fe945c', '#ffe19a'],
  alpine: ['#070e25', '#113863', '#26958c', '#7bd3b4', '#ffdb9d'],
  pagoda: ['#0e0824', '#2b1954', '#852869', '#ec5994', '#ffbe82'],
  desert: ['#270f30', '#682743', '#b64d32', '#f2912c', '#ffda7c'],
  oldtown: ['#071228', '#192b57', '#565e8f', '#b27087', '#fcaa78'],
}

export function landmarks(p: Pen, zone: District, center: number, width: number) {
  const dark = '#0b1126',
    night = '#1c2142',
    gold = '#ffca71'
  const box = (x: number, y: number, w: number, h: number, c = dark) => {
    p.fillStyle = c
    p.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const x = Math.round(center - Math.min(width * 0.28, 163)),
    z = Math.round(center + Math.min(width * 0.29, 166))
  function mast(mx: number, my: number, h: number, r: number, c = dark) {
    for (let j = 0; j < h; j++) {
      const w = 1 + Math.floor((j * r) / h)
      box(mx - w, my + j, w * 2, 1, c)
    }
  }
  if (zone === 'bay') {
    // Three hotel towers, the cantilevered sky park and the illuminated Supertrees.
    for (let k = -1; k <= 1; k++) {
      const a = x + 30 * k
      box(a - 11, 106, 23, 82, night)
      for (let j = 0; j < 19; j++) {
        const b = a - 11 + Math.round(4 * Math.sin(j * 0.2))
        box(b, 107 + 4 * j, 20, 4, night)
        box(b + 2, 108 + 4 * j, 15, 1, j % 3 ? '#8898c9' : '#ffd187')
        box(b, 107 + 4 * j, 2, 4, '#7ae5db')
      }
    }
    for (let j = 0; j < 8; j++) box(x - 53 + j * 2, 99 + j, 107 - j * 3, 1, j === 1 ? gold : dark)
    box(x - 49, 97, 94, 2, '#35dbbb')
    for (let j = 0; j < 12; j++) box(x - 36 + j * 6, 93 + (j % 4), 4, 5, '#155765')
    for (let k = -1; k <= 1; k++) {
      const a = z + k * 38,
        top = 102 + Math.abs(k) * 29
      for (let j = 0; j < 78; j++) {
        const r = 3 + Math.floor(23 * Math.exp(-j / 9))
        box(a - r, top + j, 2 * r, 1, night)
        box(a - r, top + j, 2, 1, '#fe7abc')
        box(a + r, top + j, 2, 1, '#aa58ff')
      }
      for (let i = -25; i <= 25; i++)
        box(a + i, top - 4 + (i * i) / 150, 1, 5, i % 4 ? '#ee63ff' : '#ffc86f')
    }
  } else if (zone === 'bridge') {
    const red = '#a42f23',
      lit = '#ff8451'
    const gap = z - x
    for (let a = x - gap; a < z + gap; a++) {
      const t = ((a - x + gap) % gap) / gap
      const y = 81 + 65 * 4 * t * (1 - t)
      box(a, y, 1, 3, red)
      box(a, y, 1, 1, lit)
      if (a % 9 === 0) box(a, y, 1, 158 - y, red)
    }
    for (const a of [x, z]) {
      for (const b of [-11, 7]) {
        box(a + b, 74, 6, 116, red)
        box(a + b, 74, 2, 116, lit)
        box(a + b, 72, 5, 2, gold)
      }
      for (let i = 0; i < 5; i++) box(a - 10, 81 + i * 19, 21, 4, red)
    }
    box(x - gap, 156, gap * 3, 6, red)
    box(x - gap, 156, gap * 3, 2, lit)
    for (let i = -gap; i < gap * 2; i += 12) box(x + i, 154, 2, 2, gold)
  } else if (zone === 'pagoda') {
    // 5-tier crimson pagoda + glowing Tokyo Tower lattice + Torii gate + vertical neon signs
    box(x, 57, 2, 128)
    for (let i = 0; i < 5; i++) {
      const y = 83 + i * 19,
        r = 12 + i * 4
      box(x - r, y, r * 2, 17, '#901f36')
      box(x - r, y + 5, r * 2, 4, gold)
      for (let a = -r - 9; a <= r + 9; a++)
        box(x + a, y - 9 + Math.sin((Math.abs(a) / (r + 9)) * 2.5) * 9, 1, 6)
    }
    // Tokyo Tower in center-right
    const tx = Math.round((x + z) / 2 + 24)
    for (let j = 0; j < 118; j++) {
      const half = Math.max(1, Math.round(1 + (j * j) / 680))
      const band = Math.floor(j / 14) % 2 === 0 ? '#f04b37' : '#fff0e6'
      box(tx - half, 66 + j, half * 2, 1, band)
      if (j > 28 && j < 110 && half > 4) box(tx - half + 3, 66 + j, (half - 3) * 2, 1, dark)
    }
    box(tx - 12, 118, 24, 5, '#ff9852')
    box(tx - 8, 92, 16, 4, '#ffd782')
    // Glowing vertical neon billboards flanking the skyline
    for (const [nx, ny, nh, col] of [
      [x - 54, 96, 46, '#3ddcff'],
      [x + 48, 108, 38, '#ff4fd8'],
      [z + 44, 94, 48, '#3ddcff'],
    ] as const) {
      box(nx, ny, 7, nh, '#15122b')
      box(nx + 1, ny + 2, 5, nh - 4, col)
      for (let sy = ny + 5; sy < ny + nh - 4; sy += 6) box(nx + 2, sy, 3, 2, '#100c24')
    }
    // Classic Torii gate
    box(z - 22, 127, 5, 58)
    box(z + 17, 127, 5, 58)
    box(z - 30, 126, 60, 5, '#e83f35')
    box(z - 24, 138, 48, 4, '#dc472f')
  } else if (zone === 'alpine') {
    // Jagged snow-capped Alpine peaks + shimmering emerald aurora ribbons
    for (const [px, py, ph, pw] of [
      [x - 36, 72, 118, 84],
      [x + 56, 62, 128, 98],
      [z - 10, 68, 122, 92],
      [z + 78, 82, 108, 76],
    ] as const) {
      for (let j = 0; j < ph; j++) {
        const half = Math.max(1, Math.round((j * pw) / (2 * ph)))
        const snow = j < ph * 0.34 + Math.sin(j * 0.35 + px) * 5
        box(px - half, py + j, half * 2, 1, snow ? '#d9f7ff' : '#1b3554')
        box(px, py + j, half, 1, snow ? '#8fd8eb' : '#10223b')
      }
    }
    // Glowing aurora bands in the upper sky
    for (let ax = x - 120; ax < z + 120; ax += 3) {
      const wave = Math.sin(ax * 0.032) * 14 + Math.cos(ax * 0.017) * 8
      box(ax, 36 + wave, 3, 18, '#63f5d02c')
      box(ax, 42 + wave, 3, 6, '#9cffdf52')
    }
  } else if (zone === 'desert') {
    // Red sandstone mesas + illuminated desert spires + solar panel collector arrays
    for (const [mx, my, mw, mh] of [
      [x - 66, 114, 72, 74],
      [z + 18, 104, 86, 84],
    ] as const) {
      for (let j = 0; j < mh; j++) {
        const flare = Math.floor(j * 0.32)
        const col = j < 6 ? '#c75938' : j % 12 < 3 ? '#7d3027' : '#592122'
        box(mx - flare, my + j, mw + flare * 2, 1, col)
        box(mx + Math.floor(mw * 0.65), my + j, Math.floor(mw * 0.35) + flare, 1, '#3b151c')
      }
    }
    // Iconic sleek desert spires
    for (const [a, y] of [
      [x + 12, 66],
      [x + 38, 96],
      [z - 36, 88],
    ]) {
      mast(a, y - 19, 51, 10)
      box(a - 10, y + 32, 20, 92)
      box(a - 8, y + 34, 2, 58, gold)
    }
    // Ground-level solar collector panels glinting gold/blue
    for (let sx = x - 80; sx < z + 90; sx += 26) {
      box(sx, 178, 16, 4, '#24528a')
      box(sx + 1, 178, 14, 1, '#9cd9ff')
      box(sx + 7, 182, 2, 5, '#3b2421')
    }
  } else if (zone === 'oldtown' || zone === 'city') {
    for (const [a, y] of [
      [x, 74],
      [x + 27, 101],
      [z, 93],
    ]) {
      mast(a, y - 19, 51, 10)
      box(a - 10, y + 32, 20, 92)
      box(a - 8, y + 34, 2, 58, gold)
      if (zone === 'oldtown') {
        box(a - 5, y + 36, 10, 10, gold)
        box(a, y + 37, 1, 5)
        box(a - 4, y + 41, 4, 1)
      }
    }
  }
  if (zone === 'bay' || zone === 'islands') {
    for (let i = -6; i <= 6; i++) {
      const a = x + i * 67,
        y = 136 + Math.sin(i * 12.45) * 20
      box(a, y, 3, 62)
      for (let k = -3; k <= 3; k++)
        for (let j = 0; j < 20; j++)
          box(a + j * k * 0.44, y - j * (1.7 - 0.19 * Math.abs(k)) + j * j * 0.066, 3, 6)
    }
  }
}
