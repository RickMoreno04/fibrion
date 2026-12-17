import fs from 'node:fs'
import sharp from 'sharp'

const IN_DIR = '.local/halls-hires'
const OUT_DIR = 'public/art'

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function sampleGradient(stops, tRaw) {
  const t = clamp(tRaw, 0, 1)
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]
    const b = stops[i + 1]
    if (t <= b.t) {
      const k = (t - a.t) / (b.t - a.t)
      return [lerp(a.c[0], b.c[0], k), lerp(a.c[1], b.c[1], k), lerp(a.c[2], b.c[2], k)]
    }
  }
  return stops[stops.length - 1].c
}

// ---------------------------------------------------------------------------
// 1. SINGAPORE MARINA BAY SKYLINE (Crisp, Straight, Calm Reflections — ZERO wobble!)
// ---------------------------------------------------------------------------
const BAY_SKY = [
  { t: 0.0, c: [6, 8, 18] },
  { t: 0.36, c: [26, 16, 38] },
  { t: 0.64, c: [110, 40, 54] },
  { t: 0.86, c: [232, 102, 48] },
  { t: 1.0, c: [255, 196, 100] },
]

function sampleMarinaBay(nx, ny) {
  const waterY = 0.77

  const getSky = (sx, sy) => {
    let [r, g, b] = sampleGradient(BAY_SKY, sy / waterY)
    // Subtle soft twilight stars in upper sky
    const gx = Math.floor(sx * 44)
    const gy = Math.floor(sy * 32)
    if (sy < 0.36 && (gx * 73 + gy * 151) % 193 === 0) {
      const d = Math.hypot((sx * 44) % 1 - 0.5, (sy * 32) % 1 - 0.5)
      if (d < 0.22) {
        const s = 1 - d / 0.22
        r = lerp(r, 255, s * 0.85)
        g = lerp(g, 246, s * 0.85)
        b = lerp(b, 224, s * 0.85)
      }
    }
    // Clean, smooth golden setting sun orb low behind skyline
    const sunX = 0.62
    const sunY = 0.64
    const dist = Math.hypot((sx - sunX) * 1.45, (sy - sunY) * 1.95)
    if (dist < 0.13) {
      const edge = clamp((0.13 - dist) / 0.015, 0, 1)
      const k = clamp((sy - (sunY - 0.13)) / 0.26, 0, 1)
      r = lerp(r, 255, edge)
      g = lerp(g, lerp(244, 198, k), edge)
      b = lerp(b, lerp(186, 108, k), edge)
    }
    if (dist < 0.44) {
      const glow = Math.pow(1 - dist / 0.44, 2) * 0.46
      r += glow * 124
      g += glow * 72
      b += glow * 28
    }
    return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
  }

  const getForeground = (sx, sy) => {
    // 1. Marina Bay Sands: RAZOR-STRAIGHT tapered architectural towers + sleek SkyPark boat deck!
    const mbsX = 0.38
    // Gentle smooth convex curve for the cantilevered SkyPark deck
    const relX = (sx - mbsX) / 0.215
    if (Math.abs(relX) <= 1.0) {
      const deckTop = 0.445 + 0.014 * relX * relX
      const deckBot = deckTop + 0.036 * (1 - 0.25 * relX * relX)
      if (sy >= deckTop && sy <= deckBot) {
        if (sy <= deckTop + 0.011) return [56, 224, 194] // SkyPark turquoise rim
        if (sy <= deckTop + 0.020) return [255, 206, 118] // Warm gold SkyPark promenade
        return [15, 18, 32]
      }
    }

    // Three RAZOR-STRAIGHT Marina Bay Sands towers (slight architectural A-frame taper wider at base, ZERO wobble!)
    for (const offset of [-0.105, 0.0, 0.105]) {
      const tc = mbsX + offset
      const hFrac = clamp((sy - 0.48) / (waterY - 0.48), 0, 1)
      const halfW = 0.028 + 0.008 * hFrac
      const dx = sx - tc
      if (Math.abs(dx) <= halfW && sy >= 0.48 && sy <= waterY) {
        // Crisp architectural teal left edge accent
        if (dx < -halfW + 0.006) return [106, 218, 212]
        // Crisp uniform horizontal hotel window rows (razor-straight!)
        const rowPos = (sy * 96) % 1
        const colPos = ((dx + halfW) * 185) % 1
        if (Math.abs(dx) < halfW - 0.007 && rowPos > 0.30 && rowPos < 0.64 && colPos > 0.22 && colPos < 0.78) {
          const rowIdx = Math.floor(sy * 96)
          return (rowIdx + Math.round(offset * 40)) % 4 === 0 ? [255, 208, 134] : [130, 146, 188]
        }
        return [20, 23, 42]
      }
    }

    // 2. Gardens by the Bay Supertrees (clean flared silhouettes with glowing pink/violet rims!)
    for (const [tx, th, capW] of [
      [0.74, 0.49, 0.095],
      [0.85, 0.56, 0.075],
      [0.64, 0.58, 0.068],
    ]) {
      const dx = Math.abs(sx - tx)
      const trunkHalf = 0.008 + Math.max(0, sy - th) * 0.042
      if (sy >= th && sy <= waterY && dx <= trunkHalf) {
        if (sx < tx - trunkHalf * 0.55) return [246, 118, 184]
        if (sx > tx + trunkHalf * 0.55) return [172, 92, 248]
        return [22, 24, 46]
      }
      if (sy >= th - 0.032 && sy <= th + 0.018) {
        const canopyHalf = capW * (1 - Math.abs(sy - (th - 0.006)) / 0.038)
        if (dx <= canopyHalf) {
          if (sy < th - 0.012) return [236, 114, 242]
          return [24, 24, 48]
        }
      }
    }

    // 3. Clean distant Marina Bay financial skyline + subtle warm office windows
    const bIdx = Math.floor(sx * 28)
    const bTop = 0.625 + ((bIdx * 19) % 7) * 0.019
    if (sy >= bTop && sy <= waterY) {
      const wy = (sy * 110) % 1
      const wx = (sx * 160) % 1
      if (wy > 0.34 && wy < 0.64 && wx > 0.28 && wx < 0.72 && (Math.floor(sy * 110) * 7 + bIdx * 3) % 5 === 0) {
        return [255, 206, 128]
      }
      return [16, 19, 34]
    }
    return null
  }

  if (ny < waterY) {
    return getForeground(nx, ny) ?? getSky(nx, ny)
  }

  // CALM, GLASSY HARBOR WATER REFLECTION (subtle 5-tap horizontal soft blur — ZERO zig-zag wobble, ZERO diagonal bars!)
  const depth = (ny - waterY) / (1 - waterY)
  const mirrorY = clamp(waterY - (ny - waterY) * 1.15, 0.08, waterY - 0.004)
  const spread = 0.003 + depth * 0.008
  let rr = 0,
    rg = 0,
    rb = 0
  const offsets = [-2, -1, 0, 1, 2]
  for (const o of offsets) {
    const c = getForeground(nx + o * spread, mirrorY) ?? getSky(nx + o * spread, mirrorY)
    rr += c[0]
    rg += c[1]
    rb += c[2]
  }
  rr /= 5
  rg /= 5
  rb /= 5

  // Subtle horizontal breeze sheen fading gently deeper into the bay water
  const sheen = 0.90 + 0.10 * Math.sin(ny * 220)
  const fade = lerp(0.68, 0.42, depth)
  return [
    clamp(rr * fade * sheen + 8, 0, 255),
    clamp(rg * fade * sheen + 7, 0, 255),
    clamp(rb * fade * sheen + 14, 0, 255),
  ]
}

// ---------------------------------------------------------------------------
// 2. SAN FRANCISCO GOLDEN GATE SUNSET BAY WINDOW (`bridge` hall!)
// ---------------------------------------------------------------------------
const BRIDGE_SKY = [
  { t: 0.0, c: [8, 18, 42] },
  { t: 0.38, c: [38, 56, 98] },
  { t: 0.68, c: [194, 82, 74] },
  { t: 0.88, c: [248, 146, 78] },
  { t: 1.0, c: [255, 224, 148] },
]

function sampleGoldenGate(nx, ny) {
  const waterY = 0.76
  const deckY = 0.62

  const getSky = (sx, sy) => {
    let [r, g, b] = sampleGradient(BRIDGE_SKY, sy / waterY)
    const dist = Math.hypot((sx - 0.5) * 1.35, (sy - 0.66) * 1.9)
    if (dist < 0.12) {
      const edge = clamp((0.12 - dist) / 0.015, 0, 1)
      r = lerp(r, 255, edge)
      g = lerp(g, 232, edge)
      b = lerp(b, 162, edge)
    }
    if (dist < 0.45) {
      const glow = Math.pow(1 - dist / 0.45, 2) * 0.42
      r += glow * 110
      g += glow * 70
      b += glow * 32
    }
    return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
  }

  const getBridge = (sx, sy) => {
    // Distant Marin Headlands dark hills
    const hill = 0.68 - 0.065 * Math.sin(sx * Math.PI * 2.2) - 0.03 * Math.cos(sx * 9.5)
    // Main suspension towers at sx = 0.27 & 0.73
    for (const tx of [0.27, 0.73]) {
      if (Math.abs(sx - tx) < 0.022 && sy >= 0.31 && sy <= waterY) {
        const legGap = Math.abs(sx - tx) < 0.007
        const crossBeam = Math.abs(sy - 0.36) < 0.012 || Math.abs(sy - 0.46) < 0.011 || Math.abs(sy - 0.56) < 0.011
        if (!legGap || crossBeam) {
          return sx < tx ? [214, 78, 46] : [142, 42, 28]
        }
      }
    }
    // Sweeping parabolic main suspension cable between towers & anchorages!
    let cableY
    if (sx >= 0.27 && sx <= 0.73) {
      const t = (sx - 0.27) / 0.46
      cableY = 0.32 + 0.27 * 4 * t * (1 - t)
    } else if (sx < 0.27) {
      const t = sx / 0.27
      cableY = 0.62 - 0.30 * t * t
    } else {
      const t = (1 - sx) / 0.27
      cableY = 0.62 - 0.30 * t * t
    }
    if (Math.abs(sy - cableY) < 0.0085) return [224, 88, 52]
    // Vertical suspender cables
    const susp = (sx * 46) % 1
    if (sy > cableY && sy < deckY && susp < 0.14) return [156, 54, 38]
    // Bridge roadway deck
    if (Math.abs(sy - deckY) < 0.012) return [124, 42, 34]
    if (sy >= hill && sy <= waterY) return [24, 24, 42]
    return null
  }

  if (ny < waterY) return getBridge(nx, ny) ?? getSky(nx, ny)

  const depth = (ny - waterY) / (1 - waterY)
  const mirrorY = clamp(waterY - (ny - waterY) * 1.12, 0.08, waterY - 0.004)
  const spread = 0.003 + depth * 0.008
  let rr = 0,
    rg = 0,
    rb = 0
  for (const o of [-2, -1, 0, 1, 2]) {
    const c = getBridge(nx + o * spread, mirrorY) ?? getSky(nx + o * spread, mirrorY)
    rr += c[0]
    rg += c[1]
    rb += c[2]
  }
  const fade = lerp(0.70, 0.42, depth)
  const sheen = 0.92 + 0.08 * Math.sin(ny * 220)
  return [
    clamp((rr / 5) * fade * sheen + 10, 0, 255),
    clamp((rg / 5) * fade * sheen + 8, 0, 255),
    clamp((rb / 5) * fade * sheen + 14, 0, 255),
  ]
}

// ---------------------------------------------------------------------------
// 3. NORDIC NORTHERN LIGHTS AURORA WINDOW (`polar` hall!)
// ---------------------------------------------------------------------------
const POLAR_SKY = [
  { t: 0.0, c: [4, 10, 24] },
  { t: 0.45, c: [8, 28, 52] },
  { t: 0.82, c: [16, 62, 86] },
  { t: 1.0, c: [46, 126, 146] },
]

function samplePolarAurora(nx, ny) {
  let [r, g, b] = sampleGradient(POLAR_SKY, ny)
  // Crisp stars in upper arctic night sky
  const gx = Math.floor(nx * 50)
  const gy = Math.floor(ny * 36)
  if (ny < 0.65 && (gx * 89 + gy * 137) % 167 === 0) {
    const d = Math.hypot((nx * 50) % 1 - 0.5, (ny * 36) % 1 - 0.5)
    if (d < 0.22) {
      const s = 1 - d / 0.22
      r = lerp(r, 236, s)
      g = lerp(g, 250, s)
      b = lerp(b, 255, s)
    }
  }
  // Flowing silky emerald & turquoise Northern Lights aurora ribbons!
  for (const [cy, amp, freq, col] of [
    [0.34, 0.09, 5.2, [58, 245, 192]],
    [0.48, 0.07, 4.1, [82, 214, 255]],
  ]) {
    const wave = cy + Math.sin(nx * freq + 0.6) * amp + Math.cos(nx * freq * 1.7) * (amp * 0.35)
    const d = Math.abs(ny - wave)
    if (d < 0.16) {
      const glow = Math.pow(1 - d / 0.16, 2) * (0.55 + 0.35 * Math.sin(nx * 24))
      r += col[0] * glow * 0.55
      g += col[1] * glow * 0.65
      b += col[2] * glow * 0.55
    }
  }
  // Crisp snow-capped Nordic mountain peaks along bottom of window
  const peak =
    0.72 -
    0.16 * Math.max(0, 1 - Math.abs(nx - 0.22) * 3.8) -
    0.20 * Math.max(0, 1 - Math.abs(nx - 0.64) * 3.2) -
    0.11 * Math.max(0, 1 - Math.abs(nx - 0.90) * 4.5)
  if (ny >= peak) {
    const isSnow = ny < peak + 0.055 + 0.015 * Math.sin(nx * 32)
    return isSnow ? [188, 238, 250] : [16, 36, 58]
  }
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
}

// ---------------------------------------------------------------------------
// 4. DESERT TWILIGHT DUNES WINDOW (`dunes` hall!)
// ---------------------------------------------------------------------------
const DUNES_SKY = [
  { t: 0.0, c: [26, 12, 34] },
  { t: 0.38, c: [96, 36, 56] },
  { t: 0.72, c: [198, 86, 42] },
  { t: 1.0, c: [255, 206, 112] },
]

function sampleDesertDunes(nx, ny) {
  let [r, g, b] = sampleGradient(DUNES_SKY, ny)
  const dist = Math.hypot((nx - 0.5) * 1.4, (ny - 0.56) * 1.8)
  if (dist < 0.14) {
    const e = clamp((0.14 - dist) / 0.016, 0, 1)
    r = lerp(r, 255, e)
    g = lerp(g, 232, e)
    b = lerp(b, 168, e)
  }
  // Rolling layered golden sandstone dunes!
  const duneFar = 0.68 - 0.075 * Math.sin(nx * 4.6 + 0.4)
  const duneNear = 0.79 - 0.065 * Math.sin(nx * 5.2 + 2.6)
  if (ny >= duneNear) return [52, 26, 22]
  if (ny >= duneFar) {
    const lit = clamp(1 - (ny - duneFar) * 6, 0, 1)
    return [lerp(88, 178, lit), lerp(42, 92, lit), lerp(30, 46, lit)]
  }
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
}

const BACKDROPS = {
  canopy: sampleMarinaBay,
  bridge: sampleGoldenGate,
  polar: samplePolarAurora,
  dunes: sampleDesertDunes,
}

async function processHall(name, suffix) {
  const inPath = `${IN_DIR}/${name}${suffix}.png`
  if (!fs.existsSync(inPath)) return
  const outPath = `${OUT_DIR}/${name}${suffix}.webp`

  const { data, info } = await sharp(inPath).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const w = info.width
  const h = info.height
  const sampler = BACKDROPS[name] ?? null

  let winMinX = w,
    winMaxX = 0,
    winMinY = h,
    winMaxY = 0
  const mask = new Float32Array(w * h)
  if (sampler) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const excess = Math.min(r - g, b - g)
        if (excess > 35 && r > 75 && b > 70) {
          const a = clamp((excess - 35) / 55, 0, 1)
          mask[y * w + x] = a
          if (a > 0.4) {
            if (x < winMinX) winMinX = x
            if (x > winMaxX) winMaxX = x
            if (y < winMinY) winMinY = y
            if (y > winMaxY) winMaxY = y
          }
        }
      }
    }
  }

  const out = Buffer.from(data)
  const ww = Math.max(1, winMaxX - winMinX)
  const wh = Math.max(1, winMaxY - winMinY)

  for (let y = 0; y < h; y++) {
    const yf = y / h
    const topDim = yf < 0.22 ? 0.88 + 0.12 * (yf / 0.22) : 1.0
    for (let x = 0; x < w; x++) {
      const idx = y * w + x
      const i = idx * 3
      let r = data[i]
      let g = data[i + 1]
      let b = data[i + 2]

      const a = mask[idx]
      if (sampler && a > 0) {
        const nx = clamp((x - winMinX) / ww, 0, 1)
        const ny = clamp((y - winMinY) / wh, 0, 1)
        const [sr, sg, sb] = sampler(nx, ny)
        if (a >= 0.95) {
          r = sr
          g = sg
          b = sb
        } else {
          r = lerp(r * 0.45, sr, a)
          g = lerp(g, sg, a)
          b = lerp(b * 0.45, sb, a)
        }
      }

      r *= topDim
      g *= topDim
      b *= topDim
      const avg = (r + g + b) / 3
      out[i] = clamp(Math.round(avg + (r - avg) * 1.12), 0, 255)
      out[i + 1] = clamp(Math.round(avg + (g - avg) * 1.12), 0, 255)
      out[i + 2] = clamp(Math.round(avg + (b - avg) * 1.12), 0, 255)
    }
  }

  const res = await sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .sharpen({ sigma: 0.7, m1: 0.8, m2: 1.4 })
    .webp({ quality: 92, effort: 5 })
    .toFile(outPath)
  console.log(`${outPath}: ${(res.size / 1024).toFixed(1)} KB (${res.width}x${res.height})`)
}

async function main() {
  const only = process.argv[2] ? process.argv[2].split(',').map((s) => s.trim()) : ['canopy', 'bridge', 'grid', 'polar', 'dunes', 'vault']
  for (const name of only) {
    await processHall(name, '')
    await processHall(name, '-mobile')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
