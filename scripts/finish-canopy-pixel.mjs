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

/**
 * Hand-pixelated 16-bit Twilight Singapore Marina Bay Skyline painted cleanly
 * inside the tall arched panoramic atrium window!
 * Features: warm sunset horizon -> twilight indigo sky -> Marina Bay Sands three towers + SkyPark
 * -> glowing cyan/magenta Supertree silhouettes -> twinkling skyline lights & shimmering harbor water.
 */
function sampleMarinaBaySkyline(nx, ny, x, y) {
  // nx in [0..1] left->right inside window, ny in [0..1] top->bottom inside window
  const d = BAYER4[y & 3][x & 3] * 0.04

  // 1. Waterline at ny = 0.78
  const isWater = ny >= 0.78
  const sampleSky = (sx, sy) => {
    const t = clamp(sy / 0.78 + d, 0, 1)
    let r, g, b
    if (t < 0.35) {
      const k = t / 0.35
      r = 14 + k * 24
      g = 22 + k * 26
      b = 52 + k * 34
    } else if (t < 0.72) {
      const k = (t - 0.35) / 0.37
      r = 38 + k * 145
      g = 48 + k * 54
      b = 86 + k * 8
    } else {
      const k = (t - 0.72) / 0.28
      r = 183 + k * 68
      g = 102 + k * 76
      b = 94 - k * 28
    }
    // Twinkling twilight pixel stars in upper indigo sky
    if (sy < 0.36 && ((x * 37 + y * 91) % 197 === 0)) {
      return [230, 245, 255]
    }
    // Soft low golden sun glow right behind Marina Bay Sands
    const sunDist = Math.hypot((sx - 0.50) * 1.4, (sy - 0.70) * 2.2)
    if (sunDist < 0.42) {
      const glow = Math.pow(1 - sunDist / 0.42, 2)
      r += glow * 85
      g += glow * 64
      b += glow * 26
    }
    return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)]
  }

  // Helper: check if (sx, sy) hits the Singapore Marina Bay silhouette!
  const sampleForeground = (sx, sy) => {
    // Marina Bay Sands iconic 3 sloped towers + curved SkyPark boat deck!
    const deckY = 0.43 - 0.03 * Math.cos((sx - 0.5) * Math.PI * 2.2)
    if (sx > 0.24 && sx < 0.76 && sy >= deckY && sy <= deckY + 0.048) {
      // SkyPark glowing rim highlight
      if (sy <= deckY + 0.014) return [255, 206, 118]
      return [24, 30, 48]
    }
    // Three Marina Bay Sands hotel towers supporting the SkyPark
    for (const tc of [0.34, 0.50, 0.66]) {
      if (Math.abs(sx - tc) < 0.044 && sy > deckY + 0.045 && sy <= 0.78) {
        // Twinkling warm golden hotel windows in crisp pixel rows
        if (Math.abs(sx - tc) < 0.032 && (y % 3 === 0) && ((x + y * 5) % 4 !== 0)) {
          return (x + y) % 7 === 0 ? [92, 238, 248] : [255, 194, 96]
        }
        return [18, 24, 40]
      }
    }

    // Glowing Gardens-by-the-Bay Supertrees flanking left & right of Marina Bay!
    for (const [tx, th, capW] of [
      [0.14, 0.54, 0.11],
      [0.86, 0.52, 0.12],
      [0.21, 0.62, 0.075],
      [0.79, 0.61, 0.08],
    ]) {
      // Flared tree trunk
      const dx = Math.abs(sx - tx)
      const trunkHalf = 0.012 + Math.max(0, sy - th) * 0.06
      if (sy >= th && sy <= 0.78 && dx < trunkHalf) {
        return ((y & 1) === 0 && dx < trunkHalf * 0.5) ? [66, 232, 218] : [22, 34, 52]
      }
      // Flared Supertree canopy umbrella with glowing cyan/magenta pixel rim!
      if (sy >= th - 0.045 && sy <= th + 0.025) {
        const canopyHalf = capW * (1 - Math.abs(sy - (th - 0.01)) / 0.05)
        if (dx < canopyHalf) {
          if (sy < th - 0.018) return tx < 0.5 ? [72, 242, 224] : [255, 108, 198]
          return [18, 42, 58]
        }
      }
    }

    // Distant financial district skyscraper silhouettes along the waterfront
    const bldgIdx = Math.floor(sx * 18)
    const bldgH = 0.60 + ((bldgIdx * 17) % 7) * 0.022
    if (sy >= bldgH && sy <= 0.78) {
      if ((y % 4 === 0) && ((x * 3 + bldgIdx) % 5 === 0)) {
        return [255, 204, 118]
      }
      return [22, 28, 46]
    }
    return null
  }

  if (!isWater) {
    return sampleForeground(nx, ny) ?? sampleSky(nx, ny)
  }

  // Shimmering Marina Bay harbor water reflections (horizontal pixel ripples!)
  const depth = (ny - 0.78) / 0.22
  const ripple = Math.sin(ny * 85 + (x % 3)) * 0.018 * (0.4 + depth)
  const mirrorY = clamp(0.78 - (ny - 0.78) * 1.45, 0.05, 0.77)
  const ref = sampleForeground(nx + ripple, mirrorY) ?? sampleSky(nx + ripple, mirrorY)
  // Darken & tint reflections slightly teal-indigo with shimmering golden water glints
  const glint = Math.abs(nx - 0.50 + ripple * 2) < 0.22 && (y % 2 === 0) && ((x + y * 3) % 5 === 0)
  if (glint) return [255, 196, 112]
  return [
    clamp(ref[0] * 0.58 + 6, 0, 255),
    clamp(ref[1] * 0.68 + 14, 0, 255),
    clamp(ref[2] * 0.78 + 22, 0, 255),
  ]
}

async function processCanopy(inName, outName, outW, outH) {
  const { data, info } = await sharp(`${IN_DIR}/${inName}`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const w = info.width
  const h = info.height

  // 1. Detect exact bounding box of the chromakey magenta skyline window!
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
      // Pure chromakey magenta (plus anti-aliased fringe inside window opening)
      if (r > 110 && b > 105 && r - g > 65 && b - g > 60) {
        isKey[y * w + x] = 1
        if (x < winMinX) winMinX = x
        if (x > winMaxX) winMaxX = x
        if (y < winMinY) winMinY = y
        if (y > winMaxY) winMaxY = y
      }
    }
  }

  // Paint our crisp 16-bit Marina Bay twilight skyline into every window pixel!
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

  // 2. Crisp 16-bit Pixel-Art Finishing Pass:
  //    - Subtle dark structural ink outlines on high-contrast architectural edges (just like bridge/vault/grid!)
  //    - Crisp Bayer 4x4 ordered dithering into rich 16-bit color steps (level=14 -> vibrant, zero muddy banding!)
  //    - Preserve glowing server LEDs & launch pad rings at full crispness!
  const out = Buffer.alloc(w * h * 3)
  const luma = (x, y) => {
    const cx = clamp(x, 0, w - 1)
    const cy = clamp(y, 0, h - 1)
    const i = (cy * w + cx) * 3
    return painted[i] * 0.299 + painted[i + 1] * 0.587 + painted[i + 2] * 0.114
  }

  for (let y = 0; y < h; y++) {
    const yf = y / h
    // Very gentle upper-center HUD readability veil (keeps FIBRION title razor-crisp)
    const topDim = yf < 0.24 ? 0.86 + 0.14 * (yf / 0.24) : 1.0
    for (let x = 0; x < w; x++) {
      const idx = y * w + x
      const i = idx * 3
      let r = painted[i] * topDim
      let g = painted[i + 1] * topDim
      let b = painted[i + 2] * topDim

      // Punch vibrance subtly to match the rich saturation of bridge/grid/reef!
      const avg = (r + g + b) / 3
      r = clamp(avg + (r - avg) * 1.18, 0, 255)
      g = clamp(avg + (g - avg) * 1.18, 0, 255)
      b = clamp(avg + (b - avg) * 1.18, 0, 255)

      const isGlow = r > 200 || (g > 185 && b > 180)
      if (!isGlow && !isKey[idx]) {
        const edge = Math.abs(luma(x + 1, y) - luma(x - 1, y)) + Math.abs(luma(x, y + 1) - luma(x, y - 1))
        if (edge > 72) {
          r *= 0.62
          g *= 0.62
          b *= 0.66
        }
      }

      // Bayer 4x4 ordered dithering into crisp 16-bit color steps (step=12)
      const step = isGlow ? 8 : 13
      const d = BAYER4[y & 3][x & 3] * step
      out[i] = clamp(Math.round((r + d) / step) * step, 0, 255)
      out[i + 1] = clamp(Math.round((g + d) / step) * step, 0, 255)
      out[i + 2] = clamp(Math.round((b + d) / step) * step, 0, 255)
    }
  }

  // 3. Exact nearest-neighbor upscale to 2080x1040 / 900x1500 so EVERY pixel stays 100% razor-sharp!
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
