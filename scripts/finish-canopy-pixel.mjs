import sharp from 'sharp'

const IN_DIR = '.local/canopy-pixel'
const OUT_DIR = 'public/art'

// 4x4 Bayer ordered dithering matrix in [-0.5, +0.5]
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16 - 0.5))

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

// EXACT `skies.bay` gradient stops from `components/game/landmarks.ts`:
// ['#040e2b', '#132768', '#624587', '#eb698e', '#ffb76b']
const BAY_SKY = [
  { t: 0.0, c: [4, 14, 43] },
  { t: 0.36, c: [19, 39, 104] },
  { t: 0.62, c: [98, 69, 135] },
  { t: 0.84, c: [235, 105, 142] },
  { t: 1.0, c: [255, 183, 107] },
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
 * Hand-pixelated 16-bit Singapore `bay` skyline matching `components/game/landmarks.ts` (`zone === 'bay'`)!
 * Features: exact `skies.bay` twilight gradient, low golden sun orb, Marina Bay Sands 3 towers + SkyPark
 * (#35dbbb turquoise + #ffca71 gold), glowing pink/violet Supertrees (#fe7abc / #aa58ff), tropical palms,
 * and shimmering twilight Marina Bay harbor reflections.
 */
function sampleMarinaBaySkyline(nx, ny, x, y) {
  const d = BAYER4[y & 3][x & 3] * 0.045
  const waterY = 0.78
  const isWater = ny >= waterY

  const getSky = (sx, sy) => {
    let [r, g, b] = sampleBaySky(sy / waterY + d)
    // Twinkling pixel stars in upper twilight navy
    if (sy < 0.34 && (x * 41 + y * 83) % 181 === 0) {
      return [255, 247, 219]
    }
    // Warm golden setting sun orb + radial glow low over the bay (exact match to landscape.ts!)
    const sunX = 0.64
    const sunY = 0.63
    const dist = Math.hypot((sx - sunX) * 1.45, (sy - sunY) * 1.95)
    if (dist < 0.145) {
      // Striped pixel sun disk (#fff2ad top, #ffce72 bottom)
      if (sy < sunY || y % 2 === 0) {
        return sy < sunY ? [255, 242, 173] : [255, 206, 114]
      }
    }
    if (dist < 0.44) {
      const glow = Math.pow(1 - dist / 0.44, 2) * 0.55
      r += glow * 120
      g += glow * 72
      b += glow * 28
    }
    // Soft twilight cloud wisps
    if (sy > 0.38 && sy < 0.68 && Math.sin(sx * 16 + sy * 22) > 0.82 && (y & 1) === 0) {
      r += 28
      g += 18
      b += 24
    }
    return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
  }

  const getForeground = (sx, sy) => {
    // 1. Marina Bay Sands 3 sculpted hotel towers + turquoise/gold SkyPark boat deck (left-center)
    const mbsX = 0.38
    const deckY = 0.46 - 0.022 * Math.cos((sx - mbsX) * Math.PI * 3.0)
    if (sx > mbsX - 0.21 && sx < mbsX + 0.21 && sy >= deckY && sy <= deckY + 0.044) {
      if (sy <= deckY + 0.014) return [53, 219, 187] // #35dbbb SkyPark turquoise crown
      if (sy <= deckY + 0.025) return [255, 202, 113] // #ffca71 gold deck accent
      return [11, 17, 38] // #0b1126 silhouette
    }
    for (const offset of [-0.11, 0.0, 0.11]) {
      const tc = mbsX + offset
      const curve = Math.sin((sy - deckY) * 18) * 0.008
      if (Math.abs(sx - (tc + curve)) < 0.036 && sy > deckY + 0.04 && sy <= waterY) {
        // Teal left edge highlight (#7ae5db) just like landmarks.ts!
        if (sx < tc + curve - 0.026) return [122, 229, 219]
        // Warm golden & lavender hotel window strips
        if (Math.abs(sx - (tc + curve)) < 0.024 && y % 3 === 0) {
          return (y + Math.round(offset * 50)) % 6 === 0 ? [255, 209, 135] : [136, 152, 201]
        }
        return [28, 33, 66] // #1c2142 night tower body
      }
    }

    // 2. Gardens by the Bay Supertrees (#fe7abc rose-pink & #aa58ff violet canopies with #ffc86f tips!)
    for (const [tx, th, capW] of [
      [0.74, 0.49, 0.10],
      [0.85, 0.56, 0.08],
      [0.64, 0.58, 0.07],
    ]) {
      const dx = Math.abs(sx - tx)
      const trunkHalf = 0.010 + Math.max(0, sy - th) * 0.055
      if (sy >= th && sy <= waterY && dx < trunkHalf) {
        if (sx < tx - trunkHalf * 0.55) return [254, 122, 188] // #fe7abc rose edge
        if (sx > tx + trunkHalf * 0.55) return [170, 88, 255] // #aa58ff violet edge
        return [28, 33, 66]
      }
      if (sy >= th - 0.036 && sy <= th + 0.022) {
        const canopyHalf = capW * (1 - Math.abs(sy - (th - 0.008)) / 0.044)
        if (dx < canopyHalf) {
          if (sy < th - 0.015) return (x & 3) === 0 ? [255, 200, 111] : [238, 99, 255]
          return [28, 33, 66]
        }
      }
    }

    // 3. Distant twilight skyline towers + bayfront palm silhouettes along the waterfront!
    const bIdx = Math.floor(sx * 24)
    const bTop = 0.63 + ((bIdx * 19) % 7) * 0.019
    if (sy >= bTop && sy <= waterY) {
      if (y % 4 === 0 && (x * 5 + bIdx) % 6 === 0) return [255, 204, 122]
      return [22, 26, 52]
    }
    return null
  }

  if (!isWater) {
    return getForeground(nx, ny) ?? getSky(nx, ny)
  }

  // Shimmering twilight bay harbor reflections!
  const depth = (ny - waterY) / (1 - waterY)
  const ripple = Math.sin(ny * 92 + (x % 3)) * 0.016 * (0.4 + depth)
  const mirrorY = clamp(waterY - (ny - waterY) * 1.4, 0.08, waterY - 0.01)
  const ref = getForeground(nx + ripple, mirrorY) ?? getSky(nx + ripple, mirrorY)
  // Warm golden sun shimmer path across the water
  if (Math.abs(nx - 0.64 + ripple * 2) < 0.16 && y % 2 === 0 && (x + y * 3) % 4 === 0) {
    return [255, 204, 120]
  }
  return [
    clamp(ref[0] * 0.62 + 8, 0, 255),
    clamp(ref[1] * 0.64 + 12, 0, 255),
    clamp(ref[2] * 0.78 + 20, 0, 255),
  ]
}

async function processCanopy(inName, outName, outW, outH) {
  const { data, info } = await sharp(`${IN_DIR}/${inName}`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const w = info.width
  const h = info.height

  // 1. Detect exact bounding box of the camera-only chromakey magenta observation wall
  let winMinX = w,
    winMaxX = 0,
    winMinY = h,
    winMaxY = 0
  const isKey = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      if (r > 105 && b > 100 && r - g > 60 && b - g > 55) {
        isKey[y * w + x] = 1
        if (x < winMinX) winMinX = x
        if (x > winMaxX) winMaxX = x
        if (y < winMinY) winMinY = y
        if (y > winMaxY) winMaxY = y
      }
    }
  }

  const painted = Buffer.from(data)
  if (winMaxX > winMinX && winMaxY > winMinY) {
    const ww = winMaxX - winMinX
    const wh = winMaxY - winMinY
    for (let y = winMinY; y <= winMaxY; y++) {
      for (let x = winMinX; x <= winMaxX; x++) {
        if (!isKey[y * w + x]) continue
        const nx = (x - winMinX) / ww
        const ny = (y - winMinY) / wh
        const [r, g, b] = sampleMarinaBaySkyline(nx, ny, x, y)
        const i = (y * w + x) * 3
        painted[i] = Math.round(r)
        painted[i + 1] = Math.round(g)
        painted[i + 2] = Math.round(b)
      }
    }
  }

  // 2. Crisp 16-bit Pixel-Art Finishing Pass (edge ink + Bayer ordered dithering + crisp color steps)
  const out = Buffer.alloc(w * h * 3)
  const luma = (x, y) => {
    const cx = clamp(x, 0, w - 1)
    const cy = clamp(y, 0, h - 1)
    const i = (cy * w + cx) * 3
    return painted[i] * 0.299 + painted[i + 1] * 0.587 + painted[i + 2] * 0.114
  }

  for (let y = 0; y < h; y++) {
    const yf = y / h
    const topDim = yf < 0.22 ? 0.88 + 0.12 * (yf / 0.22) : 1.0
    for (let x = 0; x < w; x++) {
      const idx = y * w + x
      const i = idx * 3
      let r = painted[i] * topDim
      let g = painted[i + 1] * topDim
      let b = painted[i + 2] * topDim

      const avg = (r + g + b) / 3
      r = clamp(avg + (r - avg) * 1.16, 0, 255)
      g = clamp(avg + (g - avg) * 1.16, 0, 255)
      b = clamp(avg + (b - avg) * 1.16, 0, 255)

      const isGlow = r > 195 || (g > 180 && b > 175)
      if (!isGlow && !isKey[idx]) {
        const edge = Math.abs(luma(x + 1, y) - luma(x - 1, y)) + Math.abs(luma(x, y + 1) - luma(x, y - 1))
        if (edge > 78) {
          r *= 0.64
          g *= 0.64
          b *= 0.68
        }
      }

      const step = isGlow ? 8 : 12
      const d = BAYER4[y & 3][x & 3] * step
      out[i] = clamp(Math.round((r + d) / step) * step, 0, 255)
      out[i + 1] = clamp(Math.round((g + d) / step) * step, 0, 255)
      out[i + 2] = clamp(Math.round((b + d) / step) * step, 0, 255)
    }
  }

  const res = await sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .resize(outW, outH, { kernel: 'nearest' })
    .webp({ quality: 92, effort: 5 })
    .toFile(`${OUT_DIR}/${outName}`)
  console.log(
    `${OUT_DIR}/${outName}: ${(res.size / 1024).toFixed(1)} KB (${res.width}x${res.height}) [window=${winMaxX - winMinX}x${winMaxY - winMinY}]`,
  )
}

async function main() {
  await processCanopy('canopy.png', 'canopy.webp', 2080, 1040)
  await processCanopy('canopy-mobile.png', 'canopy-mobile.webp', 900, 1500)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
