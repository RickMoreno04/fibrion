import sharp from 'sharp'

const IN_DIR = '.local/canopy-pixel'
const OUT_DIR = 'public/art'

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

// Warm sunset twilight matching the underground Singapore horizon (`#05060f -> #241328 -> #7d2c36 -> #ec6a32 -> #ffc868`)
const BAY_SKY = [
  { t: 0.0, c: [5, 7, 16] },
  { t: 0.36, c: [26, 16, 36] },
  { t: 0.62, c: [108, 38, 52] },
  { t: 0.84, c: [232, 98, 46] },
  { t: 1.0, c: [255, 196, 98] },
]

function sampleBaySky(tRaw) {
  const t = clamp(tRaw, 0, 1)
  for (let i = 0; i < BAY_SKY.length - 1; i++) {
    const a = BAY_SKY[i]
    const b = BAY_SKY[i + 1]
    if (t <= b.t) {
      const k = (t - a.t) / (b.t - a.t)
      return [lerp(a.c[0], b.c[0], k), lerp(a.c[1], b.c[1], k), lerp(a.c[2], b.c[2], k)]
    }
  }
  return BAY_SKY[BAY_SKY.length - 1].c
}

/**
 * High-resolution twilight Singapore Marina Bay skyline painted natively inside the arched panoramic window
 * (crisp 2K resolution with smooth gradients, detailed Marina Bay Sands SkyPark, Supertrees, twinkling skyline
 * windows, and shimmering warm harbor reflections).
 */
function sampleMarinaBaySkyline(nx, ny, x) {
  const waterY = 0.78
  const isWater = ny >= waterY

  const getSky = (sx, sy) => {
    let [r, g, b] = sampleBaySky(sy / waterY)
    // Crisp high-res twilight stars in upper indigo-black sky
    const starCellX = Math.floor(sx * 48)
    const starCellY = Math.floor(sy * 34)
    const starHash = (starCellX * 73 + starCellY * 151) % 211
    if (sy < 0.38 && starHash === 0) {
      const fx = (sx * 48) % 1
      const fy = (sy * 34) % 1
      if (Math.hypot(fx - 0.5, fy - 0.5) < 0.28) {
        return [255, 247, 224]
      }
    }
    // Warm golden setting sun orb + smooth radial atmospheric glow
    const sunX = 0.64
    const sunY = 0.63
    const dist = Math.hypot((sx - sunX) * 1.45, (sy - sunY) * 1.95)
    if (dist < 0.145) {
      const band = Math.sin(sy * 170) > -0.35
      if (sy < sunY || band) {
        const k = clamp((sy - (sunY - 0.145)) / 0.29, 0, 1)
        return [255, lerp(244, 196, k), lerp(180, 102, k)]
      }
    }
    if (dist < 0.46) {
      const glow = Math.pow(1 - dist / 0.46, 2) * 0.52
      r += glow * 124
      g += glow * 72
      b += glow * 28
    }
    // Soft high-res twilight clouds catching warm orange rim light
    const cloudWave = Math.sin(sx * 14 + sy * 18) * Math.cos(sx * 9 - sy * 11)
    if (sy > 0.36 && sy < 0.70 && cloudWave > 0.62) {
      const cw = (cloudWave - 0.62) / 0.38
      r += cw * 42
      g += cw * 20
      b += cw * 18
    }
    return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
  }

  const getForeground = (sx, sy) => {
    // 1. Marina Bay Sands 3 sculpted hotel towers + turquoise/gold SkyPark boat deck
    const mbsX = 0.38
    const deckY = 0.46 - 0.022 * Math.cos((sx - mbsX) * Math.PI * 3.0)
    if (sx > mbsX - 0.215 && sx < mbsX + 0.215 && sy >= deckY && sy <= deckY + 0.044) {
      if (sy <= deckY + 0.013) return [56, 224, 192] // SkyPark turquoise infinity rim
      if (sy <= deckY + 0.024) return [255, 202, 113] // Warm gold deck band
      return [14, 17, 32]
    }
    for (const offset of [-0.11, 0.0, 0.11]) {
      const tc = mbsX + offset
      const curve = Math.sin((sy - deckY) * 18) * 0.008
      const dx = sx - (tc + curve)
      if (Math.abs(dx) < 0.036 && sy > deckY + 0.04 && sy <= waterY) {
        if (dx < -0.027) return [114, 224, 214] // Crisp teal architectural edge
        // Crisp high-res hotel floor window rows
        const floorY = (sy * 85) % 1
        const winX = ((dx + 0.036) * 210) % 1
        if (Math.abs(dx) < 0.025 && floorY > 0.25 && floorY < 0.65 && winX > 0.18 && winX < 0.82) {
          const flIdx = Math.floor(sy * 85) + Math.round(offset * 50)
          return flIdx % 3 === 0 ? [255, 206, 128] : [132, 146, 192]
        }
        return [24, 26, 48]
      }
    }

    // 2. Gardens by the Bay Supertrees (glowing rose-pink & violet canopies with golden tips)
    for (const [tx, th, capW] of [
      [0.74, 0.49, 0.10],
      [0.85, 0.56, 0.08],
      [0.64, 0.58, 0.07],
    ]) {
      const dx = Math.abs(sx - tx)
      const trunkHalf = 0.010 + Math.max(0, sy - th) * 0.055
      if (sy >= th && sy <= waterY && dx < trunkHalf) {
        if (sx < tx - trunkHalf * 0.6) return [254, 122, 188]
        if (sx > tx + trunkHalf * 0.6) return [176, 92, 255]
        return [24, 26, 48]
      }
      if (sy >= th - 0.036 && sy <= th + 0.022) {
        const canopyHalf = capW * (1 - Math.abs(sy - (th - 0.008)) / 0.044)
        if (dx < canopyHalf) {
          if (sy < th - 0.014) {
            const rib = Math.floor(sx * 120) % 4 === 0
            return rib ? [255, 204, 116] : [238, 102, 248]
          }
          return [26, 26, 52]
        }
      }
    }

    // 3. Distant Marina Bay financial skyline + glowing office windows
    const bIdx = Math.floor(sx * 26)
    const bTop = 0.62 + ((bIdx * 19) % 7) * 0.02
    if (sy >= bTop && sy <= waterY) {
      const wy = (sy * 95) % 1
      const wx = (sx * 130) % 1
      if (wy > 0.3 && wy < 0.65 && wx > 0.25 && wx < 0.75 && ((Math.floor(sy * 95) * 7 + bIdx * 3) % 5 === 0)) {
        return [255, 204, 122]
      }
      return [18, 20, 38]
    }
    return null
  }

  if (!isWater) {
    return getForeground(nx, ny) ?? getSky(nx, ny)
  }

  // Smooth shimmering high-res bay water reflections
  const depth = (ny - waterY) / (1 - waterY)
  const ripple = Math.sin(ny * 160 + nx * 18) * 0.012 * (0.35 + depth)
  const mirrorY = clamp(waterY - (ny - waterY) * 1.4, 0.06, waterY - 0.01)
  const ref = getForeground(nx + ripple, mirrorY) ?? getSky(nx + ripple, mirrorY)
  // Golden sun shimmer bands across water
  const shimmer = Math.abs(nx - 0.64 + ripple * 2.2) < 0.14 && Math.sin(ny * 260 + x * 0.15) > 0.72
  if (shimmer) return [255, 202, 118]
  return [
    clamp(ref[0] * 0.64 + 8, 0, 255),
    clamp(ref[1] * 0.62 + 8, 0, 255),
    clamp(ref[2] * 0.72 + 14, 0, 255),
  ]
}

async function processCanopy(inName, outName) {
  const { data, info } = await sharp(`${IN_DIR}/${inName}`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const w = info.width
  const h = info.height

  // 1. Detect exact chromakey magenta mask (including soft anti-aliased border pixels via chroma weight!)
  let winMinX = w,
    winMaxX = 0,
    winMinY = h,
    winMaxY = 0
  const mask = new Float32Array(w * h)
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

  // 2. Composite crisp native-resolution Marina Bay twilight skyline + subtle color polish!
  const out = Buffer.from(data)
  const ww = Math.max(1, winMaxX - winMinX)
  const wh = Math.max(1, winMaxY - winMinY)

  for (let y = 0; y < h; y++) {
    const yf = y / h
    // Gentle top ceiling vignette so FIBRION title pops crisply
    const topDim = yf < 0.22 ? 0.88 + 0.12 * (yf / 0.22) : 1.0
    for (let x = 0; x < w; x++) {
      const idx = y * w + x
      const i = idx * 3
      let r = data[i]
      let g = data[i + 1]
      let b = data[i + 2]

      const a = mask[idx]
      if (a > 0) {
        const nx = clamp((x - winMinX) / ww, 0, 1)
        const ny = clamp((y - winMinY) / wh, 0, 1)
        const [sr, sg, sb] = sampleMarinaBaySkyline(nx, ny, x)
        if (a >= 0.95) {
          r = sr
          g = sg
          b = sb
        } else {
          // Clean anti-aliased edge blend against dark steel window frame (zero magenta halo!)
          r = lerp(r * 0.45, sr, a)
          g = lerp(g, sg, a)
          b = lerp(b * 0.45, sb, a)
        }
      }

      // Apply subtle top dimming and clean vibrance polish at full 24-bit HiDPI quality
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
    .toFile(`${OUT_DIR}/${outName}`)
  console.log(
    `${OUT_DIR}/${outName}: ${(res.size / 1024).toFixed(1)} KB (${res.width}x${res.height}) [native high-res window=${ww}x${wh}]`,
  )
}

async function main() {
  await processCanopy('canopy.png', 'canopy.webp')
  await processCanopy('canopy-mobile.png', 'canopy-mobile.webp')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
