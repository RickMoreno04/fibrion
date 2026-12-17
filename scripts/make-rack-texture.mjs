import fs from 'node:fs'
import sharp from 'sharp'

const OUT_DIR = '.local/halls-hires/racks'
fs.mkdirSync(OUT_DIR, { recursive: true })

// 6 region-specific high-res 42U Cloud Server Rack hardware themes (160x384 -> 4x crisp 640x1536!)
const THEMES = {
  canopy: {
    frame: [26, 25, 29],
    trim: [66, 60, 64],
    rail: [50, 46, 50],
    primary: [255, 132, 38],
    secondary: [255, 194, 82],
    hot: [255, 76, 38],
    oledBg: [20, 12, 10],
    oledBorder: [168, 86, 42],
    fanHub: [186, 102, 48],
  },
  bridge: {
    frame: [24, 30, 42],
    trim: [68, 78, 98],
    rail: [52, 60, 76],
    primary: [255, 118, 44],
    secondary: [64, 214, 236],
    hot: [255, 178, 72],
    oledBg: [10, 18, 28],
    oledBorder: [198, 92, 48],
    fanHub: [198, 96, 48],
  },
  grid: {
    frame: [20, 18, 32],
    trim: [64, 54, 88],
    rail: [48, 42, 70],
    primary: [255, 62, 158],
    secondary: [56, 230, 245],
    hot: [255, 188, 76],
    oledBg: [16, 10, 28],
    oledBorder: [212, 56, 138],
    fanHub: [212, 64, 146],
  },
  polar: {
    frame: [20, 32, 46],
    trim: [74, 104, 128],
    rail: [56, 80, 102],
    primary: [82, 232, 248],
    secondary: [72, 236, 178],
    hot: [188, 248, 255],
    oledBg: [8, 22, 34],
    oledBorder: [64, 188, 214],
    fanHub: [76, 198, 224],
  },
  dunes: {
    frame: [34, 24, 20],
    trim: [108, 78, 48],
    rail: [78, 56, 38],
    primary: [255, 178, 58],
    secondary: [255, 122, 42],
    hot: [255, 228, 138],
    oledBg: [24, 15, 10],
    oledBorder: [196, 134, 52],
    fanHub: [202, 142, 58],
  },
  vault: {
    frame: [22, 27, 36],
    trim: [72, 82, 98],
    rail: [54, 62, 76],
    primary: [72, 176, 255],
    secondary: [255, 132, 48],
    hot: [132, 224, 255],
    oledBg: [10, 16, 28],
    oledBorder: [68, 136, 210],
    fanHub: [184, 104, 56],
  },
}

function buildRackTheme(name, t) {
  const W = 160
  const H = 384
  const albedo = Buffer.alloc(W * H * 3)
  const emit = Buffer.alloc(W * H * 3)

  const px = (buf, x, y, r, g, b) => {
    const ix = x | 0
    const iy = y | 0
    if (ix < 0 || ix >= W || iy < 0 || iy >= H) return
    const i = (iy * W + ix) * 3
    buf[i] = r
    buf[i + 1] = g
    buf[i + 2] = b
  }
  const rect = (buf, x, y, w, h, r, g, b) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(buf, x + dx, y + dy, r, g, b)
  }
  const strokeRect = (buf, x, y, w, h, r, g, b) => {
    rect(buf, x, y, w, 1, r, g, b)
    rect(buf, x, y + h - 1, w, 1, r, g, b)
    rect(buf, x, y, 1, h, r, g, b)
    rect(buf, x + w - 1, y, 1, h, r, g, b)
  }
  const line = (buf, x0, y0, x1, y1, r, g, b) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    for (let s = 0; s <= steps; s++) {
      px(buf, Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), r, g, b)
    }
  }
  const circleFan = (cx, cy, rad) => {
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const d = Math.hypot(dx, dy)
        if (d > rad) continue
        if (d > rad - 1.4) px(albedo, cx + dx, cy + dy, t.trim[0] + 6, t.trim[1] + 6, t.trim[2] + 6)
        else if (d < 3.2) px(albedo, cx + dx, cy + dy, t.rail[0], t.rail[1], t.rail[2])
        else {
          const ang = Math.atan2(dy, dx)
          const blade = Math.sin(ang * 7 + d * 0.25) > 0.15
          px(
            albedo,
            cx + dx,
            cy + dy,
            blade ? t.frame[0] + 14 : 12,
            blade ? t.frame[1] + 14 : 12,
            blade ? t.frame[2] + 16 : 15,
          )
        }
      }
    }
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2
      px(albedo, cx + Math.round(Math.cos(ang) * 3.5), cy + Math.round(Math.sin(ang) * 3.5), ...t.fanHub)
    }
  }

  // Cabinet chassis
  rect(albedo, 0, 0, W, H, ...t.frame)
  rect(albedo, 0, 0, W, 8, t.frame[0] + 16, t.frame[1] + 16, t.frame[2] + 16)
  rect(albedo, 0, H - 10, W, 10, t.frame[0] - 6, t.frame[1] - 6, t.frame[2] - 6)
  rect(albedo, 0, 0, 10, H, t.frame[0] + 10, t.frame[1] + 10, t.frame[2] + 10)
  rect(albedo, W - 10, 0, 10, H, t.frame[0] + 6, t.frame[1] + 6, t.frame[2] + 6)
  rect(albedo, 10, 8, W - 20, H - 18, 10, 11, 14)
  strokeRect(albedo, 10, 8, W - 20, H - 18, ...t.trim)

  for (const rx of [12, W - 17]) {
    rect(albedo, rx, 10, 5, H - 20, ...t.rail)
    for (let y = 14; y < H - 14; y += 6) rect(albedo, rx + 1, y, 3, 2, 14, 15, 19)
  }
  rect(albedo, 3, 14, 5, H - 28, 16, 17, 21)
  rect(albedo, W - 8, 14, 5, H - 28, 16, 17, 21)
  for (let y = 20; y < H - 20; y += 10) {
    rect(albedo, 4, y, 3, 3, ...t.rail)
    rect(albedo, W - 7, y, 3, 3, ...t.rail)
  }

  // Header status bar
  rect(albedo, 18, 12, W - 36, 14, t.frame[0], t.frame[1], t.frame[2])
  strokeRect(albedo, 18, 12, W - 36, 14, ...t.trim)
  rect(albedo, 24, 17, 44, 4, ...t.primary)
  rect(emit, 24, 17, 44, 4, ...t.primary)
  for (let i = 0; i < 3; i++) {
    const col = i === 0 ? t.hot : t.secondary
    rect(albedo, W - 50 + i * 9, 17, 6, 4, ...col)
    rect(emit, W - 50 + i * 9, 17, 6, 4, ...col)
  }

  const X0 = 19
  const BW = W - 38

  const drawSwitch = (y, h = 34) => {
    rect(albedo, X0, y, BW, h, t.frame[0] + 4, t.frame[1] + 4, t.frame[2] + 4)
    strokeRect(albedo, X0, y, BW, h, ...t.trim)
    rect(albedo, X0 + 1, y + 1, BW - 2, 2, ...t.rail)
    for (let row = 0; row < 2; row++) {
      const py = y + 7 + row * 11
      for (let col = 0; col < 14; col++) {
        const px0 = X0 + 6 + col * 7
        rect(albedo, px0, py, 5, 7, 10, 11, 14)
        strokeRect(albedo, px0, py, 5, 7, ...t.rail)
        if ((col + row * 3) % 3 !== 0) {
          const c = (col + row) % 2 === 0 ? t.secondary : t.primary
          px(albedo, px0 + 1, py - 2, ...c)
          px(emit, px0 + 1, py - 2, ...c)
        }
      }
    }
    for (let k = 0; k < 4; k++) {
      const sx = X0 + 14 + k * 22
      const c = k % 2 === 0 ? t.primary : t.secondary
      const dir = k < 2 ? -1 : 1
      const targetX = dir < 0 ? X0 - 4 : X0 + BW + 3
      line(albedo, sx, y + 18, sx + dir * 10, y + h - 4, ...c)
      line(albedo, sx + dir * 10, y + h - 4, targetX, y + h - 2, ...c)
      line(emit, sx, y + 18, sx + dir * 10, y + h - 4, Math.round(c[0] * 0.42), Math.round(c[1] * 0.42), Math.round(c[2] * 0.42))
    }
    rect(albedo, X0 + BW - 16, y + 6, 12, h - 12, 16, 16, 20)
    strokeRect(albedo, X0 + BW - 16, y + 6, 12, h - 12, ...t.trim)
    rect(albedo, X0 + BW - 13, y + 9, 6, 4, ...t.primary)
    rect(emit, X0 + BW - 13, y + 9, 6, 4, ...t.primary)
  }

  const drawNvme = (y, h = 34) => {
    rect(albedo, X0, y, BW, h, t.frame[0], t.frame[1], t.frame[2])
    strokeRect(albedo, X0, y, BW, h, ...t.trim)
    rect(albedo, X0 + 1, y + 1, BW - 2, 2, ...t.rail)
    for (let b = 0; b < 8; b++) {
      const bx = X0 + 6 + b * 14
      rect(albedo, bx, y + 5, 12, h - 10, 12, 13, 17)
      strokeRect(albedo, bx, y + 5, 12, h - 10, ...t.rail)
      for (let py = y + 8; py < y + h - 12; py += 3) rect(albedo, bx + 2, py, 8, 1, t.frame[0] + 6, t.frame[1] + 6, t.frame[2] + 6)
      rect(albedo, bx + 2, y + h - 10, 8, 3, t.trim[0] + 24, t.trim[1] + 22, t.trim[2] + 20)
      const col = (b + y) % 5 === 0 ? t.hot : t.secondary
      rect(albedo, bx + 2, y + 6, 3, 2, ...col)
      rect(emit, bx + 2, y + 6, 3, 2, ...col)
    }
  }

  const drawTelemetry = (y, h = 44) => {
    rect(albedo, X0, y, BW, h, t.frame[0] + 3, t.frame[1] + 3, t.frame[2] + 3)
    strokeRect(albedo, X0, y, BW, h, ...t.trim)
    rect(albedo, X0 + 1, y + 1, BW - 2, 2, ...t.rail)
    const sx = X0 + 6
    const sy = y + 6
    const sw = 48
    const sh = h - 12
    rect(albedo, sx, sy, sw, sh, ...t.oledBg)
    strokeRect(albedo, sx, sy, sw, sh, ...t.oledBorder)
    const bars = [10, 16, 12, 21, 18, 24, 15, 19, 13]
    for (let i = 0; i < bars.length; i++) {
      const bh = Math.min(sh - 8, bars[i])
      const col = bh >= 20 ? t.hot : t.primary
      rect(albedo, sx + 4 + i * 4, sy + sh - 3 - bh, 3, bh, ...col)
      rect(emit, sx + 4 + i * 4, sy + sh - 3 - bh, 3, bh, Math.round(col[0] * 0.8), Math.round(col[1] * 0.8), Math.round(col[2] * 0.8))
    }
    circleFan(X0 + 74, y + Math.floor(h / 2), 14)
    circleFan(X0 + 105, y + Math.floor(h / 2), 14)
  }

  const drawBlades = (y, h = 42) => {
    rect(albedo, X0, y, BW, h, t.frame[0] - 4, t.frame[1] - 4, t.frame[2] - 4)
    strokeRect(albedo, X0, y, BW, h, ...t.trim)
    for (let s = 0; s < 4; s++) {
      const sy = y + 3 + s * 9
      rect(albedo, X0 + 3, sy, BW - 6, 8, t.frame[0] + 4, t.frame[1] + 4, t.frame[2] + 4)
      rect(albedo, X0 + 3, sy, BW - 6, 1, ...t.rail)
      rect(albedo, X0 + 5, sy + 2, 7, 4, ...t.trim)
      for (let vx = X0 + 18; vx < X0 + BW - 26; vx += 4) rect(albedo, vx, sy + 2, 2, 4, 12, 12, 15)
      const c = s % 2 === 0 ? t.primary : t.secondary
      rect(albedo, X0 + BW - 20, sy + 3, 10, 2, ...c)
      rect(emit, X0 + BW - 20, sy + 3, 10, 2, ...c)
    }
  }

  const drawPower = (y, h = 36) => {
    rect(albedo, X0, y, BW, h, t.frame[0], t.frame[1], t.frame[2])
    strokeRect(albedo, X0, y, BW, h, ...t.trim)
    rect(albedo, X0 + 6, y + 6, 36, h - 12, 14, 14, 18)
    strokeRect(albedo, X0 + 6, y + 6, 36, h - 12, ...t.fanHub)
    rect(albedo, X0 + 10, y + 11, 28, 4, ...t.primary)
    rect(emit, X0 + 10, y + 11, 28, 4, ...t.primary)
    for (let i = 0; i < 2; i++) {
      const px0 = X0 + 48 + i * 35
      rect(albedo, px0, y + 6, 30, h - 12, 12, 13, 16)
      strokeRect(albedo, px0, y + 6, 30, h - 12, ...t.rail)
      for (let vy = y + 9; vy < y + h - 8; vy += 4) rect(albedo, px0 + 3, vy, 24, 2, t.frame[0] + 8, t.frame[1] + 8, t.frame[2] + 8)
      rect(albedo, px0 + 23, y + 8, 4, 3, ...t.secondary)
      rect(emit, px0 + 23, y + 8, 4, 3, ...t.secondary)
    }
  }

  drawSwitch(30, 36)
  drawNvme(70, 36)
  drawTelemetry(110, 46)
  drawBlades(160, 42)
  drawNvme(206, 36)
  drawSwitch(246, 34)
  drawTelemetry(284, 44)
  drawPower(332, 36)

  return Promise.all([
    sharp(albedo, { raw: { width: W, height: H, channels: 3 } })
      .resize(W * 4, H * 4, { kernel: 'nearest' })
      .png()
      .toFile(`${OUT_DIR}/${name}-front.png`),
    sharp(emit, { raw: { width: W, height: H, channels: 3 } })
      .resize(W * 4, H * 4, { kernel: 'nearest' })
      .png()
      .toFile(`${OUT_DIR}/${name}-emit.png`),
  ])
}

async function main() {
  for (const [name, theme] of Object.entries(THEMES)) {
    await buildRackTheme(name, theme)
    console.log(`Built 640x1536 cloud rack texture for ${name}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
