import fs from 'node:fs'
import sharp from 'sharp'

const OUT_DIR = '.local/canopy-pixel'
fs.mkdirSync(OUT_DIR, { recursive: true })

// High-craft 16-bit pixel-art 42U AWS Cloud Server Rack face texture (160x384 native pixels!)
// Obsidian-charcoal steel chassis with warm AWS-orange, ember-red, and amber-gold telemetry
// so the starting server hall blends 100% seamlessly into the black & orange-red underground world!
const W = 160
const H = 384

const albedo = Buffer.alloc(W * H * 3)
const emit = Buffer.alloc(W * H * 3)

function px(buf, x, y, r, g, b) {
  const ix = x | 0
  const iy = y | 0
  if (ix < 0 || ix >= W || iy < 0 || iy >= H) return
  const i = (iy * W + ix) * 3
  buf[i] = r
  buf[i + 1] = g
  buf[i + 2] = b
}

function rect(buf, x, y, w, h, r, g, b) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      px(buf, x + dx, y + dy, r, g, b)
    }
  }
}

function strokeRect(buf, x, y, w, h, r, g, b) {
  rect(buf, x, y, w, 1, r, g, b)
  rect(buf, x, y + h - 1, w, 1, r, g, b)
  rect(buf, x, y, 1, h, r, g, b)
  rect(buf, x + w - 1, y, 1, h, r, g, b)
}

function line(buf, x0, y0, x1, y1, r, g, b) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  for (let s = 0; s <= steps; s++) {
    px(buf, Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), r, g, b)
  }
}

function circleFan(cx, cy, rad) {
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const d = Math.hypot(dx, dy)
      if (d > rad) continue
      if (d > rad - 1.4) {
        px(albedo, cx + dx, cy + dy, 74, 66, 62)
      } else if (d < 3.2) {
        px(albedo, cx + dx, cy + dy, 58, 50, 48)
      } else {
        const ang = Math.atan2(dy, dx)
        const blade = Math.sin(ang * 7 + d * 0.25) > 0.15
        px(albedo, cx + dx, cy + dy, blade ? 40 : 14, blade ? 36 : 13, blade ? 38 : 16)
      }
    }
  }
  // Subtle warm copper hub ring
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2
    px(albedo, cx + Math.round(Math.cos(ang) * 3.5), cy + Math.round(Math.sin(ang) * 3.5), 186, 102, 48)
  }
}

// 1. Base obsidian-charcoal cabinet frame & recessed inner rack cavity
rect(albedo, 0, 0, W, H, 26, 25, 29)
rect(albedo, 0, 0, W, 8, 44, 41, 46)
rect(albedo, 0, H - 10, W, 10, 20, 19, 23)
rect(albedo, 0, 0, 10, H, 38, 36, 40)
rect(albedo, W - 10, 0, 10, H, 32, 30, 35)
rect(albedo, 10, 8, W - 20, H - 18, 12, 11, 14)
strokeRect(albedo, 10, 8, W - 20, H - 18, 66, 60, 64)

// Vertical 19-inch rack-mounting rails with screw holes
for (const rx of [12, W - 17]) {
  rect(albedo, rx, 10, 5, H - 20, 50, 46, 50)
  for (let y = 14; y < H - 14; y += 6) {
    rect(albedo, rx + 1, y, 3, 2, 16, 15, 18)
  }
}

// Vertical cable-management comb ducts
rect(albedo, 3, 14, 5, H - 28, 18, 17, 21)
rect(albedo, W - 8, 14, 5, H - 28, 18, 17, 21)
for (let y = 20; y < H - 20; y += 10) {
  rect(albedo, 4, y, 3, 3, 56, 50, 54)
  rect(albedo, W - 7, y, 3, 3, 56, 50, 54)
}

// Top cabinet status header bar (warm AWS orange + amber telemetry)
rect(albedo, 18, 12, W - 36, 14, 24, 22, 27)
strokeRect(albedo, 18, 12, W - 36, 14, 68, 58, 56)
rect(albedo, 24, 17, 44, 4, 255, 132, 38)
rect(emit, 24, 17, 44, 4, 245, 118, 30)
for (let i = 0; i < 3; i++) {
  const col = i === 0 ? [255, 76, 38] : [255, 196, 86]
  rect(albedo, W - 50 + i * 9, 17, 6, 4, col[0], col[1], col[2])
  rect(emit, W - 50 + i * 9, 17, 6, 4, col[0], col[1], col[2])
}

const X0 = 19
const BW = W - 38

// Module A: 48-Port Top-of-Rack Cloud Fiber Network Switch (warm orange & gold patch cables!)
function drawNetworkSwitch(y, h = 34) {
  rect(albedo, X0, y, BW, h, 30, 28, 33)
  strokeRect(albedo, X0, y, BW, h, 76, 68, 70)
  rect(albedo, X0 + 1, y + 1, BW - 2, 2, 56, 50, 54)
  for (let row = 0; row < 2; row++) {
    const py = y + 7 + row * 11
    for (let col = 0; col < 14; col++) {
      const px0 = X0 + 6 + col * 7
      rect(albedo, px0, py, 5, 7, 10, 10, 13)
      strokeRect(albedo, px0, py, 5, 7, 48, 44, 48)
      if ((col + row * 3) % 3 !== 0) {
        const isAmber = (col + row) % 2 === 0
        const c = isAmber ? [255, 188, 72] : [255, 106, 34]
        px(albedo, px0 + 1, py - 2, c[0], c[1], c[2])
        px(emit, px0 + 1, py - 2, c[0], c[1], c[2])
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const sx = X0 + 14 + k * 22
    const c = k % 2 === 0 ? [255, 138, 42] : [235, 74, 38]
    const dir = k < 2 ? -1 : 1
    const targetX = dir < 0 ? X0 - 4 : X0 + BW + 3
    line(albedo, sx, y + 18, sx + dir * 10, y + h - 4, c[0], c[1], c[2])
    line(albedo, sx + dir * 10, y + h - 4, targetX, y + h - 2, c[0], c[1], c[2])
    line(emit, sx, y + 18, sx + dir * 10, y + h - 4, Math.round(c[0] * 0.45), Math.round(c[1] * 0.45), Math.round(c[2] * 0.45))
  }
  rect(albedo, X0 + BW - 16, y + 6, 12, h - 12, 18, 16, 20)
  strokeRect(albedo, X0 + BW - 16, y + 6, 12, h - 12, 74, 62, 58)
  rect(albedo, X0 + BW - 13, y + 9, 6, 4, 255, 138, 44)
  rect(emit, X0 + BW - 13, y + 9, 6, 4, 255, 138, 44)
}

// Module B: 2U High-Density NVMe Hot-Swap Storage Bay (8 vertical SSD drive sleds!)
function drawNvmeStorage(y, h = 34) {
  rect(albedo, X0, y, BW, h, 24, 23, 27)
  strokeRect(albedo, X0, y, BW, h, 70, 62, 64)
  rect(albedo, X0 + 1, y + 1, BW - 2, 2, 52, 47, 50)
  const bays = 8
  const bayW = 12
  for (let b = 0; b < bays; b++) {
    const bx = X0 + 6 + b * (bayW + 2)
    rect(albedo, bx, y + 5, bayW, h - 10, 14, 13, 17)
    strokeRect(albedo, bx, y + 5, bayW, h - 10, 56, 50, 54)
    for (let py = y + 8; py < y + h - 12; py += 3) {
      rect(albedo, bx + 2, py, bayW - 4, 1, 32, 29, 34)
    }
    rect(albedo, bx + 2, y + h - 10, bayW - 4, 3, 112, 98, 92)
    const isHot = (b + y) % 5 === 0
    const col = isHot ? [255, 86, 40] : [255, 174, 64]
    rect(albedo, bx + 2, y + 6, 3, 2, col[0], col[1], col[2])
    rect(emit, bx + 2, y + 6, 3, 2, col[0], col[1], col[2])
  }
}

// Module C: 3U Cloud Compute & Telemetry Blade (Warm Amber/Orange OLED screen + Twin Cooling Fans!)
function drawComputeTelemetryUnit(y, h = 44) {
  rect(albedo, X0, y, BW, h, 28, 26, 31)
  strokeRect(albedo, X0, y, BW, h, 82, 72, 72)
  rect(albedo, X0 + 1, y + 1, BW - 2, 2, 60, 54, 56)

  const sx = X0 + 6
  const sy = y + 6
  const sw = 48
  const sh = h - 12
  rect(albedo, sx, sy, sw, sh, 20, 12, 10)
  strokeRect(albedo, sx, sy, sw, sh, 168, 86, 42)
  for (let gy = sy + 6; gy < sy + sh - 2; gy += 6) {
    rect(albedo, sx + 2, gy, sw - 4, 1, 44, 24, 18)
  }
  const bars = [10, 16, 12, 21, 18, 24, 15, 19, 13]
  for (let i = 0; i < bars.length; i++) {
    const bh = Math.min(sh - 8, bars[i])
    const isPeak = bh >= 20
    const col = isPeak ? [255, 82, 42] : [255, 168, 56]
    rect(albedo, sx + 4 + i * 4, sy + sh - 3 - bh, 3, bh, col[0], col[1], col[2])
    rect(emit, sx + 4 + i * 4, sy + sh - 3 - bh, 3, bh, Math.round(col[0] * 0.82), Math.round(col[1] * 0.82), Math.round(col[2] * 0.82))
  }

  circleFan(X0 + 74, y + Math.floor(h / 2), 14)
  circleFan(X0 + 105, y + Math.floor(h / 2), 14)
}

// Module D: 2U Horizontal AWS Nitro Compute Blade Stack
function drawBladeStack(y, h = 42) {
  rect(albedo, X0, y, BW, h, 20, 19, 23)
  strokeRect(albedo, X0, y, BW, h, 68, 60, 62)
  for (let s = 0; s < 4; s++) {
    const sy = y + 3 + s * 9
    rect(albedo, X0 + 3, sy, BW - 6, 8, 30, 28, 33)
    rect(albedo, X0 + 3, sy, BW - 6, 1, 60, 54, 58)
    rect(albedo, X0 + 5, sy + 2, 7, 4, 98, 86, 82)
    for (let vx = X0 + 18; vx < X0 + BW - 26; vx += 4) {
      rect(albedo, vx, sy + 2, 2, 4, 12, 11, 14)
    }
    const c = s % 2 === 0 ? [255, 138, 42] : [255, 204, 102]
    rect(albedo, X0 + BW - 20, sy + 3, 10, 2, c[0], c[1], c[2])
    rect(emit, X0 + BW - 20, sy + 3, 10, 2, c[0], c[1], c[2])
  }
}

// Module E: Heavy Bottom Cloud PDU & Redundant Power Module
function drawPowerUnit(y, h = 36) {
  rect(albedo, X0, y, BW, h, 24, 22, 26)
  strokeRect(albedo, X0, y, BW, h, 82, 70, 64)
  rect(albedo, X0 + 6, y + 6, 36, h - 12, 16, 14, 18)
  strokeRect(albedo, X0 + 6, y + 6, 36, h - 12, 184, 112, 52)
  rect(albedo, X0 + 10, y + 11, 28, 4, 255, 124, 34)
  rect(emit, X0 + 10, y + 11, 28, 4, 255, 124, 34)
  for (let i = 0; i < 2; i++) {
    const px0 = X0 + 48 + i * 35
    rect(albedo, px0, y + 6, 30, h - 12, 14, 13, 16)
    strokeRect(albedo, px0, y + 6, 30, h - 12, 60, 54, 56)
    for (let vy = y + 9; vy < y + h - 8; vy += 4) {
      rect(albedo, px0 + 3, vy, 24, 2, 36, 33, 38)
    }
    rect(albedo, px0 + 23, y + 8, 4, 3, 255, 168, 62)
    rect(emit, px0 + 23, y + 8, 4, 3, 255, 168, 62)
  }
}

drawNetworkSwitch(30, 36)
drawNvmeStorage(70, 36)
drawComputeTelemetryUnit(110, 46)
drawBladeStack(160, 42)
drawNvmeStorage(206, 36)
drawNetworkSwitch(246, 34)
drawComputeTelemetryUnit(284, 44)
drawPowerUnit(332, 36)

// Upscale 4x nearest to 640x1536 so every crisp hardware line stays razor-sharp in native 2K Blender renders!
await sharp(albedo, { raw: { width: W, height: H, channels: 3 } })
  .resize(W * 4, H * 4, { kernel: 'nearest' })
  .png()
  .toFile(`${OUT_DIR}/rack-front.png`)

await sharp(emit, { raw: { width: W, height: H, channels: 3 } })
  .resize(W * 4, H * 4, { kernel: 'nearest' })
  .png()
  .toFile(`${OUT_DIR}/rack-emit.png`)

console.log(`Saved high-res warm obsidian ${OUT_DIR}/rack-front.png and rack-emit.png (${W * 4}x${H * 4})`)
