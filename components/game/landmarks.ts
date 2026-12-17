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
    p.fillRect(x, y, w, h)
  }
  const x = Math.round(center - Math.min(width * 0.28, 163)),
    z = Math.round(center + Math.min(width * 0.29, 166))
  function mast(mx: number, my: number, h: number, r: number, c = dark) {
    p.fillStyle = c
    p.beginPath()
    p.moveTo(mx, my)
    p.lineTo(mx + r, my + h)
    p.lineTo(mx - r, my + h)
    p.closePath()
    p.fill()
  }
  if (zone === 'bay') {
    // Three straight architectural A-frame towers, sleek cantilevered SkyPark, and smooth Supertrees.
    for (let k = -1; k <= 1; k++) {
      const a = x + 31 * k
      // Clean straight tapered hotel tower (zero sine wobble)
      p.fillStyle = night
      p.beginPath()
      p.moveTo(a - 9, 105)
      p.lineTo(a + 9, 105)
      p.lineTo(a + 12, 188)
      p.lineTo(a - 12, 188)
      p.closePath()
      p.fill()
      // Crisp cyan architectural edge trim
      p.strokeStyle = '#7ae5db'
      p.lineWidth = 1.6
      p.beginPath()
      p.moveTo(a - 9, 105)
      p.lineTo(a - 12, 188)
      p.stroke()
      // Warm & cool lit window bands
      for (let j = 0; j < 18; j++) {
        const t = j / 18
        const halfW = 7.2 + t * 2.6
        const wy = 109 + j * 4.2
        box(a - halfW + 1.2, wy, halfW * 2 - 2.4, 1.3, j % 3 ? '#8898c9' : '#ffd187')
      }
    }
    // Sleek cantilevered SkyPark boat deck
    p.fillStyle = dark
    p.beginPath()
    p.moveTo(x - 54, 101)
    p.quadraticCurveTo(x, 96, x + 55, 100)
    p.lineTo(x + 48, 107)
    p.lineTo(x - 45, 107)
    p.closePath()
    p.fill()
    p.strokeStyle = '#35dbbb'
    p.lineWidth = 2
    p.beginPath()
    p.moveTo(x - 52, 99.5)
    p.quadraticCurveTo(x, 95, x + 53, 99)
    p.stroke()
    p.strokeStyle = gold
    p.lineWidth = 1.2
    p.beginPath()
    p.moveTo(x - 50, 102)
    p.quadraticCurveTo(x, 98.5, x + 51, 101.5)
    p.stroke()
    // SkyPark palm silhouette accents
    for (let j = 0; j < 10; j++) {
      const px = x - 34 + j * 7.2
      p.fillStyle = '#155765'
      p.beginPath()
      p.arc(px, 95.5 + (j % 3) * 0.8, 2.6, 0, Math.PI * 2)
      p.fill()
    }
    // Smooth flared Supertrees
    for (let k = -1; k <= 1; k++) {
      const a = z + k * 38,
        top = 102 + Math.abs(k) * 28
      p.fillStyle = night
      p.beginPath()
      p.moveTo(a - 24, top)
      p.quadraticCurveTo(a - 5, top + 24, a - 4, top + 82)
      p.lineTo(a + 4, top + 82)
      p.quadraticCurveTo(a + 5, top + 24, a + 24, top)
      p.closePath()
      p.fill()
      p.strokeStyle = '#fe7abc'
      p.lineWidth = 1.4
      p.beginPath()
      p.moveTo(a - 24, top)
      p.quadraticCurveTo(a - 5, top + 24, a - 4, top + 82)
      p.stroke()
      p.strokeStyle = '#aa58ff'
      p.beginPath()
      p.moveTo(a + 24, top)
      p.quadraticCurveTo(a + 5, top + 24, a + 4, top + 82)
      p.stroke()
      const cg = p.createLinearGradient(a - 26, top, a + 26, top)
      cg.addColorStop(0, '#ee63ff')
      cg.addColorStop(0.5, '#ffc86f')
      cg.addColorStop(1, '#aa58ff')
      p.fillStyle = cg
      p.beginPath()
      p.ellipse(a, top - 1, 25, 4.2, 0, 0, Math.PI * 2)
      p.fill()
    }
  } else if (zone === 'bridge') {
    const red = '#a42f23',
      lit = '#ff8451'
    const gap = z - x
    // Smooth catenary suspension cables + crisp vertical suspender rods
    p.strokeStyle = red
    p.lineWidth = 2.6
    p.beginPath()
    for (let a = x - gap; a <= z + gap; a += 2) {
      const t = (((a - x + gap) % gap) + gap) % gap / gap
      const y = 81 + 65 * 4 * t * (1 - t)
      if (a === x - gap) p.moveTo(a, y)
      else p.lineTo(a, y)
    }
    p.stroke()
    p.strokeStyle = lit
    p.lineWidth = 1.1
    p.stroke()
    p.strokeStyle = red
    p.lineWidth = 1
    for (let a = x - gap; a < z + gap; a += 9) {
      const t = (((a - x + gap) % gap) + gap) % gap / gap
      const y = 81 + 65 * 4 * t * (1 - t)
      p.beginPath()
      p.moveTo(a, y)
      p.lineTo(a, 158)
      p.stroke()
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
    // 5-tier crimson pagoda + smooth Tokyo Tower lattice + Torii gate + vertical neon signs
    box(x, 57, 2, 128)
    for (let i = 0; i < 5; i++) {
      const y = 83 + i * 19,
        r = 12 + i * 4
      box(x - r, y, r * 2, 17, '#901f36')
      box(x - r, y + 5, r * 2, 4, gold)
      p.fillStyle = dark
      p.beginPath()
      p.moveTo(x - r - 10, y - 3)
      p.quadraticCurveTo(x, y - 10, x + r + 10, y - 3)
      p.lineTo(x + r + 7, y + 2)
      p.lineTo(x - r - 7, y + 2)
      p.closePath()
      p.fill()
    }
    // Smooth tapered Tokyo Tower
    const tx = Math.round((x + z) / 2 + 24)
    p.save()
    p.beginPath()
    p.moveTo(tx - 1, 66)
    p.lineTo(tx + 1, 66)
    p.quadraticCurveTo(tx + 6, 132, tx + 22, 184)
    p.lineTo(tx - 22, 184)
    p.quadraticCurveTo(tx - 6, 132, tx - 1, 66)
    p.closePath()
    p.clip()
    for (let j = 0; j < 118; j += 14) {
      box(tx - 24, 66 + j, 48, 14, Math.floor(j / 14) % 2 === 0 ? '#f04b37' : '#fff0e6')
    }
    p.restore()
    p.fillStyle = dark
    p.beginPath()
    p.moveTo(tx, 102)
    p.quadraticCurveTo(tx + 4, 140, tx + 15, 184)
    p.lineTo(tx - 15, 184)
    p.quadraticCurveTo(tx - 4, 140, tx, 102)
    p.closePath()
    p.fill()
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
    // Crisp snow-capped Alpine peaks + smooth shimmering emerald aurora ribbons
    for (const [px, py, ph, pw] of [
      [x - 36, 72, 118, 84],
      [x + 56, 62, 128, 98],
      [z - 10, 68, 122, 92],
      [z + 78, 82, 108, 76],
    ] as const) {
      const halfBase = pw / 2
      // Lit left face
      p.fillStyle = '#1b3554'
      p.beginPath()
      p.moveTo(px, py)
      p.lineTo(px, py + ph)
      p.lineTo(px - halfBase, py + ph)
      p.closePath()
      p.fill()
      // Shaded right face
      p.fillStyle = '#10223b'
      p.beginPath()
      p.moveTo(px, py)
      p.lineTo(px + halfBase, py + ph)
      p.lineTo(px, py + ph)
      p.closePath()
      p.fill()
      // Crisp snow cap
      const snowH = ph * 0.36
      const snowHalf = halfBase * 0.36
      p.fillStyle = '#d9f7ff'
      p.beginPath()
      p.moveTo(px, py)
      p.lineTo(px, py + snowH + 4)
      p.lineTo(px - snowHalf * 0.45, py + snowH - 3)
      p.lineTo(px - snowHalf, py + snowH + 2)
      p.closePath()
      p.fill()
      p.fillStyle = '#8fd8eb'
      p.beginPath()
      p.moveTo(px, py)
      p.lineTo(px + snowHalf, py + snowH + 2)
      p.lineTo(px + snowHalf * 0.45, py + snowH - 2)
      p.lineTo(px, py + snowH + 4)
      p.closePath()
      p.fill()
    }
    // Smooth glowing aurora ribbons in the upper sky
    p.save()
    p.lineCap = 'round'
    p.strokeStyle = 'rgba(99, 245, 208, 0.22)'
    p.lineWidth = 16
    p.beginPath()
    for (let ax = x - 120; ax <= z + 120; ax += 4) {
      const wave = 45 + Math.sin(ax * 0.032) * 14 + Math.cos(ax * 0.017) * 8
      if (ax === x - 120) p.moveTo(ax, wave)
      else p.lineTo(ax, wave)
    }
    p.stroke()
    p.strokeStyle = 'rgba(156, 255, 223, 0.38)'
    p.lineWidth = 5
    p.stroke()
    p.restore()
  } else if (zone === 'desert') {
    // Smooth red sandstone mesas + illuminated desert spires + solar panel collector arrays
    for (const [mx, my, mw, mh] of [
      [x - 66, 114, 72, 74],
      [z + 18, 104, 86, 84],
    ] as const) {
      const flare = mh * 0.32
      p.fillStyle = '#592122'
      p.beginPath()
      p.moveTo(mx, my)
      p.lineTo(mx + mw, my)
      p.lineTo(mx + mw + flare, my + mh)
      p.lineTo(mx - flare, my + mh)
      p.closePath()
      p.fill()
      // Sunlit rim + shadow cliff
      p.fillStyle = '#c75938'
      p.fillRect(mx, my, mw, 5)
      p.fillStyle = '#3b151c'
      p.beginPath()
      p.moveTo(mx + mw * 0.65, my)
      p.lineTo(mx + mw, my)
      p.lineTo(mx + mw + flare, my + mh)
      p.lineTo(mx + mw * 0.65, my + mh)
      p.closePath()
      p.fill()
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
    p.strokeStyle = dark
    p.lineCap = 'round'
    for (let i = -6; i <= 6; i++) {
      const a = x + i * 67,
        y = 136 + Math.sin(i * 12.45) * 20
      box(a - 1.5, y, 3, 62)
      p.lineWidth = 3.2
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue
        p.beginPath()
        p.moveTo(a, y + 1)
        p.quadraticCurveTo(a + k * 7, y - 15 + Math.abs(k) * 2.4, a + k * 11, y - 4 + Math.abs(k) * 3.5)
        p.stroke()
      }
    }
  }
}
