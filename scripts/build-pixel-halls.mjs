import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const BRAIN = '/Users/imoreno/.gemini/antigravity/brain/5c4bb940-0850-4aee-84c2-d383a42abbc4'
const ORIG = '.local/orig-halls'
const OUT = 'public/art'

// 4x4 Bayer ordered dithering matrix normalized to [-0.5, +0.5]
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16 - 0.5))

// Curated 16-bit SNES/GBA pixel-art palette for Singapore Canopy Bio-Data Center
// Deep obsidian charcoal racks, crisp steel highlights, lush tropical greens, glowing teal & amber LEDs
const CANOPY_PALETTE = [
  // Obsidian / dark charcoal / slate (server racks & floor)
  [7, 10, 14],
  [12, 17, 22],
  [19, 26, 33],
  [28, 37, 46],
  [41, 53, 64],
  [58, 74, 86],
  [82, 100, 112],
  // Deep emerald / tropical conservatory glass & shadow
  [6, 22, 26],
  [10, 36, 40],
  [15, 54, 58],
  [22, 78, 80],
  [30, 108, 106],
  // Lush pixel tropical foliage greens
  [12, 44, 28],
  [20, 74, 44],
  [34, 116, 64],
  [58, 158, 86],
  [104, 198, 114],
  // Glowing cyan / teal biophilic arches & launch pad
  [32, 148, 142],
  [52, 196, 184],
  [92, 232, 218],
  [164, 248, 240],
  [224, 255, 252],
  // Warm amber / orange fiber rails & blinking server LEDs
  [54, 22, 10],
  [98, 38, 14],
  [152, 60, 16],
  [206, 92, 22],
  [245, 132, 34],
  [255, 182, 72],
  [255, 228, 140],
]

function nearestPalette(r, g, b, palette) {
  let best = palette[0]
  let bestD = Infinity
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i]
    const dr = r - p[0]
    const dg = g - p[1]
    const db = b - p[2]
    // Perceptual RGB weights
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11
    if (d < bestD) {
      bestD = d
      best = p
    }
  }
  return best
}

function setPx(buf, w, h, x, y, col, alpha = 1) {
  const ix = Math.round(x)
  const iy = Math.round(y)
  if (ix < 0 || ix >= w || iy < 0 || iy >= h) return
  const i = (iy * w + ix) * 3
  if (alpha >= 1) {
    buf[i] = col[0]
    buf[i + 1] = col[1]
    buf[i + 2] = col[2]
  } else {
    buf[i] = Math.round(buf[i] * (1 - alpha) + col[0] * alpha)
    buf[i + 1] = Math.round(buf[i + 1] * (1 - alpha) + col[1] * alpha)
    buf[i + 2] = Math.round(buf[i + 2] * (1 - alpha) + col[2] * alpha)
  }
}

// Hand-pixelated tropical hanging vines & fern leaves along the Singapore biophilic arches!
function drawCanopyPixelFoliage(buf, w, h, portrait) {
  const leafDark = [12, 44, 28]
  const leafMid = [24, 92, 52]
  const leafHi = [58, 158, 86]
  const leafTip = [104, 198, 114]

  // Deterministic PRNG
  let seed = portrait ? 7711 : 3399
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Draw crisp 1px pixel vine clusters hanging from the biophilic arch ribs on left & right
  const vineBands = portrait
    ? [
        [0.08, 0.24, 0.04, 0.28],
        [0.76, 0.92, 0.04, 0.28],
        [0.14, 0.30, 0.20, 0.42],
        [0.70, 0.86, 0.20, 0.42],
      ]
    : [
        [0.24, 0.36, 0.02, 0.26],
        [0.64, 0.76, 0.02, 0.26],
        [0.32, 0.41, 0.14, 0.34],
        [0.59, 0.68, 0.14, 0.34],
      ]

  for (const [x0f, x1f, y0f, y1f] of vineBands) {
    const count = portrait ? 9 : 11
    for (let k = 0; k < count; k++) {
      const t = k / Math.max(1, count - 1)
      const vx = Math.round(w * (x0f + (x1f - x0f) * t))
      const vy0 = Math.round(h * (y0f + rand() * 0.05))
      const vLen = Math.round(h * (0.07 + rand() * (y1f - y0f - 0.05)))
      let cx = vx
      for (let dy = 0; dy < vLen; dy++) {
        if (dy % 5 === 0) cx += rand() < 0.5 ? -1 : 1
        setPx(buf, w, h, cx, vy0 + dy, leafDark)
        // Small alternating pixel leaves along the hanging vine
        if (dy % 3 === 1) {
          const dir = dy % 6 === 1 ? -1 : 1
          setPx(buf, w, h, cx + dir, vy0 + dy, leafMid)
          setPx(buf, w, h, cx + dir * 2, vy0 + dy + 1, dy < vLen * 0.5 ? leafHi : leafMid)
          setPx(buf, w, h, cx + dir, vy0 + dy + 1, leafDark)
          if (dy % 9 === 1) setPx(buf, w, h, cx + dir * 2, vy0 + dy, leafTip)
        }
      }
    }
  }

  // Crisp pixel conservatory skylight mullions at very top left & right corners (leaving center clean for title)
  for (let i = 0; i < 4; i++) {
    const xL = Math.round(w * (portrait ? 0.12 + i * 0.08 : 0.26 + i * 0.06))
    const xR = w - 1 - xL
    for (let y = 0; y < Math.round(h * 0.12); y++) {
      if (y % 2 === 0) {
        setPx(buf, w, h, xL, y, [15, 54, 58], 0.55)
        setPx(buf, w, h, xR, y, [15, 54, 58], 0.55)
      }
    }
  }

  // Crisp pixel fern clusters tucked cleanly along the bottom-left and bottom-right rack bases
  const planterXs = portrait
    ? [0.06, 0.14, 0.86, 0.94]
    : [0.22, 0.27, 0.73, 0.78]
  const baseY = Math.round(h * (portrait ? 0.74 : 0.72))
  for (const fx of planterXs) {
    const px = Math.round(w * fx)
    const inward = fx < 0.5 ? 1 : -1
    for (let frond = 0; frond < 5; frond++) {
      const len = Math.round(h * (0.045 + (frond % 3) * 0.015))
      const ang = (-0.55 - frond * 0.22) * (inward > 0 ? 1 : -1)
      for (let s = 0; s < len; s++) {
        const frac = s / len
        const dx = Math.round(Math.sin(ang) * s * 0.9 + inward * frac * 3)
        const dy = Math.round(-s * 0.85 + frac * frac * 3)
        const col = frac > 0.7 ? leafTip : frac > 0.35 ? leafHi : leafMid
        setPx(buf, w, h, px + dx, baseY + dy, col)
        setPx(buf, w, h, px + dx, baseY + dy + 1, leafDark)
      }
    }
  }
}

async function buildPixelCanopy(srcPath, outPath, targetW, targetH, portrait) {
  // Authentic 8-bit/16-bit internal pixel resolution matching reef.webp / bridge / grid pixel chunkiness
  const pw = portrait ? 225 : 416
  const ph = portrait ? 375 : 208

  // 1. Downsample sharply with slight contrast & saturation punch so server LEDs pop
  const { data } = await sharp(srcPath)
    .resize(pw, ph, { kernel: 'lanczos3' })
    .modulate({ saturation: 1.22, brightness: 1.04 })
    .sharpen({ sigma: 0.9, m1: 1.6, m2: 2.2 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  // 2. Subtle pixel-art dark outline pass + Bayer 4x4 ordered dithering into curated 16-bit canopy palette
  const out = Buffer.alloc(pw * ph * 3)
  const luma = (x, y) => {
    const cx = Math.max(0, Math.min(pw - 1, x))
    const cy = Math.max(0, Math.min(ph - 1, y))
    const i = (cy * pw + cx) * 3
    return data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
  }

  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const i = (y * pw + x) * 3
      let r = data[i]
      let g = data[i + 1]
      let b = data[i + 2]

      // Preserve ultra-bright server rack LEDs cleanly as crisp glowing pixels!
      const isWarmLed = r > 170 && r - b > 65
      const isCyanGlow = g > 155 && b > 145

      // Subtle dark ink outline on strong structural edges (excluding glowing LEDs)
      if (!isWarmLed && !isCyanGlow) {
        const edge = Math.abs(luma(x + 1, y) - luma(x - 1, y)) + Math.abs(luma(x, y + 1) - luma(x, y - 1))
        if (edge > 58) {
          r *= 0.68
          g *= 0.68
          b *= 0.68
        }
      }

      // Bayer 4x4 ordered dithering
      const d = BAYER4[y & 3][x & 3] * (isWarmLed ? 12 : 24)
      const q = nearestPalette(r + d, g + d, b + d, CANOPY_PALETTE)
      out[i] = q[0]
      out[i + 1] = q[1]
      out[i + 2] = q[2]
    }
  }

  // 3. Add crisp hand-pixelated Singapore tropical vines & conservatory ferns
  drawCanopyPixelFoliage(out, pw, ph, portrait)

  // 4. Upscale with NEAREST neighbor so every single pixel stays razor-crisp!
  const info = await sharp(out, { raw: { width: pw, height: ph, channels: 3 } })
    .resize(targetW, targetH, { kernel: 'nearest' })
    .webp({ quality: 92, effort: 5 })
    .toFile(outPath)
  console.log(`${outPath}: ${(info.size / 1024).toFixed(1)} KB (${info.width}x${info.height}) [pixel canopy ${pw}x${ph}]`)
}

/**
 * Frame a 16:9 (1344x756) pixel-art data center into exact 2:1 (2080x1040) wide
 * and 3:5 (900x1500) mobile WebP while placing the circular launch pad at EXACT 64.5% down from top.
 * When extending below the bottom floor, cleanly continues the dark reflective tiled floor
 * with perspective-consistent vertical darkening so there is never a hard seam.
 */
async function frameGeneratedHall(name, srcPath, padY, opts = {}) {
  const { data: src, info } = await sharp(srcPath).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const sw = info.width
  const sh = info.height

  const cx = sw / 2
  const vy = sh * 0.44

  // Helper: map any out-of-bounds (x, y) cleanly along 1-point perspective rays
  // so glowing floor conduits & dark tiles extend razor-straight without mirror bends!
  function samplePixel(x, y) {
    if (y >= 0 && y < sh) {
      const sx = Math.max(0, Math.min(sw - 1, Math.round(x)))
      return { sx, sy: y, fade: 1.0 }
    }
    if (y >= sh) {
      const over = y - (sh - 1)
      // Extrapolate straight outward from the 1-point perspective vanishing point!
      const scale = (sh - 1 - vy) / (y - vy)
      const sx = Math.max(0, Math.min(sw - 1, Math.round(cx + (x - cx) * scale)))
      // Subtle tile-depth sampling from the clean bottom 6px strip (avoids repeating pad/horizontal seams)
      const sy = sh - 1 - (over % 4)
      const fade = Math.max(0.55, 1.0 - over / 260)
      return { sx, sy, fade }
    }
    // Above top: extrapolate straight upward along ceiling perspective
    const over = -y
    const scale = Math.min(1.0, Math.max(0.65, (vy - 0) / (vy - y)))
    const sx = Math.max(0, Math.min(sw - 1, Math.round(cx + (x - cx) * scale)))
    const sy = Math.min(6, over % 7)
    const fade = Math.max(0.45, 1.0 - over / 200)
    return { sx, sy, fade }
  }

  // Subtle upper-center HUD readability veil on bright skylights (e.g. dunes/polar)
  const topDarken = opts.topDarken ?? 0

  function renderFramed(cropX, cropW, outH, padTargetFrac, targetW, targetH, outPath, label) {
    const startY = Math.round(padY - padTargetFrac * outH)
    const buf = Buffer.alloc(cropW * outH * 3)
    for (let y = 0; y < outH; y++) {
      const yf = y / outH
      const hudDim = topDarken > 0 && yf < 0.34 ? 1 - topDarken * (1 - yf / 0.34) : 1
      for (let x = 0; x < cropW; x++) {
        const { sx, sy, fade } = samplePixel(cropX + x, startY + y)
        const mult = fade * hudDim
        const si = (sy * sw + sx) * 3
        const di = (y * cropW + x) * 3
        buf[di] = Math.round(src[si] * mult)
        buf[di + 1] = Math.round(src[si + 1] * mult)
        buf[di + 2] = Math.round(src[si + 2] * mult)
      }
    }
    return sharp(buf, { raw: { width: cropW, height: outH, channels: 3 } })
      .resize(targetW, targetH, { kernel: 'nearest' })
      .webp({ quality: 90, effort: 5 })
      .toFile(outPath)
      .then((res) => {
        console.log(`${outPath}: ${(res.size / 1024).toFixed(1)} KB (${res.width}x${res.height}) [${label} pad@64.5%]`)
      })
  }

  // 1. Wide 2:1 (2080x1040): full width sw=1344, height = 672
  const wideH = Math.round(sw / 2)
  await renderFramed(0, sw, wideH, 0.645, 2080, 1040, path.join(OUT, `${name}.webp`), 'wide')

  // 2. Mobile 3:5 (900x1500): centered vertical aisle showing both flanking server racks, center icon, and launch pad
  const mobW = Math.round(sw * 0.44) // 591px wide aisle
  const mobH = Math.round(mobW * (1500 / 900)) // 985px tall
  const mobX = Math.round((sw - mobW) / 2)
  await renderFramed(mobX, mobW, mobH, 0.645, 900, 1500, path.join(OUT, `${name}-mobile.webp`), 'mobile')
}

async function main() {
  // 1. Singapore Canopy — authentic 8-bit/16-bit pixel-art bio-data center
  await buildPixelCanopy(path.join(ORIG, 'canopy.webp'), path.join(OUT, 'canopy.webp'), 2080, 1040, false)
  await buildPixelCanopy(path.join(ORIG, 'canopy-mobile.webp'), path.join(OUT, 'canopy-mobile.webp'), 900, 1500, true)

  // 2. The 5 generated 16-bit pixel-art regional data centers framed to exact 64.5% pad alignment
  const generated = [
    ['bridge', path.join(BRAIN, 'bridge_pixel_hall_1797468193704.jpg'), 599, {}],
    ['grid', path.join(BRAIN, 'grid_tokyo_cyber_pixel_art_1797468199892.jpg'), 601, {}],
    ['polar', path.join(BRAIN, 'polar_cryo_datacenter_1797468195065.jpg'), 601, { topDarken: 0.25 }],
    ['dunes', path.join(BRAIN, 'dunes_datacenter_pixelart_1797468192975.jpg'), 532, { topDarken: 0.30 }],
    ['vault', path.join(BRAIN, 'vault_bunker_bg_1797468194511.jpg'), 584, { topDarken: 0.18 }],
  ]
  for (const [name, src, padY, opts] of generated) {
    if (!fs.existsSync(src)) throw new Error(`Missing source: ${src}`)
    await frameGeneratedHall(name, src, padY, opts)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
