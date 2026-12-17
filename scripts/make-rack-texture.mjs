import fs from 'node:fs'
import sharp from 'sharp'

const OUT_DIR = '.local/canopy-pixel'
fs.mkdirSync(OUT_DIR, { recursive: true })

// High-craft 16-bit pixel-art 42U AWS Cloud Server Rack face texture (160x384 native pixels!)
// Generates BOTH diffuse albedo (`rack-front.png`) and clean emissive mask (`rack-emit.png`)
// for UV-mapping onto 3D server cabinets with `Closest` (nearest) filtering in Blender.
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
        px(albedo, cx + dx, cy + dy, 62, 76, 98)
      } else if (d < 3.2) {
        px(albedo, cx + dx, cy + dy, 48, 60, 80)
      } else {
        const ang = Math.atan2(dy, dx)
        const blade = Math.sin(ang * 7 + d * 0.25) > 0.15
        px(albedo, cx + dx, cy + dy, blade ? 34 : 14, blade ? 44 : 18, blade ? 58 : 26)
      }
    }
  }
  // Subtle cyan hub ring highlight
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2
    px(albedo, cx + Math.round(Math.cos(ang) * 3.5), cy + Math.round(Math.sin(ang) * 3.5), 44, 150, 175)
  }
}

// 1. Base brushed gunmetal cabinet frame & recessed inner rack cavity
rect(albedo, 0, 0, W, H, 28, 36, 52)
// Metallic bevel outer border
rect(albedo, 0, 0, W, 8, 44, 56, 78)
rect(albedo, 0, H - 10, W, 10, 22, 28, 40)
rect(albedo, 0, 0, 10, H, 38, 48, 68)
rect(albedo, W - 10, 0, 10, H, 32, 42, 60)
// Bright steel inner edge highlight
rect(albedo, 10, 8, W - 20, H - 18, 12, 16, 24)
strokeRect(albedo, 10, 8, W - 20, H - 18, 64, 80, 108)

// Vertical 19-inch rack-mounting rails with screw holes on left & right!
for (const rx of [12, W - 17]) {
  rect(albedo, rx, 10, 5, H - 20, 48, 58, 78)
  for (let y = 14; y < H - 14; y += 6) {
    rect(albedo, rx + 1, y, 3, 2, 16, 20, 30)
  }
}

// Left & right vertical cable-management comb ducts
rect(albedo, 3, 14, 5, H - 28, 18, 24, 36)
rect(albedo, W - 8, 14, 5, H - 28, 18, 24, 36)
for (let y = 20; y < H - 20; y += 10) {
  rect(albedo, 4, y, 3, 3, 52, 66, 90)
  rect(albedo, W - 7, y, 3, 3, 52, 66, 90)
}

// Top cabinet status header bar (sleek cloud cluster identifier & telemetry bar)
rect(albedo, 18, 12, W - 36, 14, 24, 32, 48)
strokeRect(albedo, 18, 12, W - 36, 14, 58, 74, 102)
// Subtle illuminated cyan header telemetry strip
rect(albedo, 24, 17, 44, 4, 60, 228, 242)
rect(emit, 24, 17, 44, 4, 55, 220, 238)
// Three warm status blocks on right of header
for (let i = 0; i < 3; i++) {
  const col = i === 0 ? [255, 134, 42] : [64, 228, 162]
  rect(albedo, W - 50 + i * 9, 17, 6, 4, col[0], col[1], col[2])
  rect(emit, W - 50 + i * 9, 17, 6, 4, col[0], col[1], col[2])
}

// Helper: draw one distinct Cloud Server Hardware Module between y and y + h!
const X0 = 19
const BW = W - 38 // 122px interior blade width

// Module A: 48-Port Top-of-Rack Cloud Fiber Network Switch (with neat bundled patch cables!)
function drawNetworkSwitch(y, h = 34) {
  rect(albedo, X0, y, BW, h, 30, 39, 56)
  strokeRect(albedo, X0, y, BW, h, 72, 88, 118)
  rect(albedo, X0 + 1, y + 1, BW - 2, 2, 54, 68, 92) // top bevel
  // Two rows of 16 crisp SFP+ / RJ45 port cages
  for (let row = 0; row < 2; row++) {
    const py = y + 7 + row * 11
    for (let col = 0; col < 14; col++) {
      const px0 = X0 + 6 + col * 7
      rect(albedo, px0, py, 5, 7, 10, 14, 22)
      strokeRect(albedo, px0, py, 5, 7, 46, 58, 78)
      // Tiny active link LED above half the switch ports
      if ((col + row * 3) % 3 !== 0) {
        const isCyan = (col + row) % 2 === 0
        const c = isCyan ? [58, 226, 242] : [255, 148, 52]
        px(albedo, px0 + 1, py - 2, c[0], c[1], c[2])
        px(emit, px0 + 1, py - 2, c[0], c[1], c[2])
      }
    }
  }
  // Curved neat cyan & orange fiber-optic patch cords routing cleanly to the side management ducts!
  for (let k = 0; k < 4; k++) {
    const sx = X0 + 14 + k * 22
    const c = k % 2 === 0 ? [52, 212, 232] : [245, 128, 42]
    const dir = k < 2 ? -1 : 1
    const targetX = dir < 0 ? X0 - 4 : X0 + BW + 3
    line(albedo, sx, y + 18, sx + dir * 10, y + h - 4, c[0], c[1], c[2])
    line(albedo, sx + dir * 10, y + h - 4, targetX, y + h - 2, c[0], c[1], c[2])
    line(emit, sx, y + 18, sx + dir * 10, y + h - 4, Math.round(c[0] * 0.45), Math.round(c[1] * 0.45), Math.round(c[2] * 0.45))
  }
  // Right-side uplink SFP+ quad cage
  rect(albedo, X0 + BW - 16, y + 6, 12, h - 12, 18, 24, 36)
  strokeRect(albedo, X0 + BW - 16, y + 6, 12, h - 12, 64, 80, 108)
  rect(albedo, X0 + BW - 13, y + 9, 6, 4, 255, 138, 44)
  rect(emit, X0 + BW - 13, y + 9, 6, 4, 255, 138, 44)
}

// Module B: 2U High-Density NVMe Hot-Swap Storage Bay (8 crisp vertical SSD drive sleds!)
function drawNvmeStorage(y, h = 34) {
  rect(albedo, X0, y, BW, h, 24, 31, 45)
  strokeRect(albedo, X0, y, BW, h, 66, 82, 110)
  rect(albedo, X0 + 1, y + 1, BW - 2, 2, 50, 64, 88)
  // 8 individual vertical NVMe drive sled trays with silver release latches & activity bars
  const bays = 8
  const bayW = 12
  for (let b = 0; b < bays; b++) {
    const bx = X0 + 6 + b * (bayW + 2)
    rect(albedo, bx, y + 5, bayW, h - 10, 14, 19, 28)
    strokeRect(albedo, bx, y + 5, bayW, h - 10, 52, 66, 90)
    // Perforated front drive face
    for (let py = y + 8; py < y + h - 12; py += 3) {
      rect(albedo, bx + 2, py, bayW - 4, 1, 28, 38, 54)
    }
    // Silver brushed-aluminum hot-swap release latch at bottom of drive sled
    rect(albedo, bx + 2, y + h - 10, bayW - 4, 3, 94, 112, 138)
    // Crisp drive health LED (emerald/cyan) + occasional orange I/O flash
    const isIo = (b + y) % 5 === 0
    const col = isIo ? [255, 156, 56] : [58, 224, 178]
    rect(albedo, bx + 2, y + 6, 3, 2, col[0], col[1], col[2])
    rect(emit, bx + 2, y + 6, 3, 2, col[0], col[1], col[2])
  }
}

// Module C: 3U Cloud Compute & Telemetry Blade (OLED screen + Dual Cooling Fan Turbines!)
function drawComputeTelemetryUnit(y, h = 44) {
  rect(albedo, X0, y, BW, h, 28, 36, 52)
  strokeRect(albedo, X0, y, BW, h, 78, 96, 128)
  rect(albedo, X0 + 1, y + 1, BW - 2, 2, 58, 72, 98)

  // Left: Glowing cyan/amber OLED Server Telemetry Monitor with real pixel bar-chart & waveform!
  const sx = X0 + 6
  const sy = y + 6
  const sw = 48
  const sh = h - 12
  rect(albedo, sx, sy, sw, sh, 8, 20, 32)
  strokeRect(albedo, sx, sy, sw, sh, 52, 152, 176)
  // Subtle grid lines inside OLED
  for (let gy = sy + 6; gy < sy + sh - 2; gy += 6) {
    rect(albedo, sx + 2, gy, sw - 4, 1, 14, 40, 56)
  }
  // Telemetry load bars (cyan + warm orange peak)
  const bars = [10, 16, 12, 21, 18, 24, 15, 19, 13]
  for (let i = 0; i < bars.length; i++) {
    const bh = Math.min(sh - 8, bars[i])
    const isPeak = bh >= 20
    const col = isPeak ? [255, 144, 48] : [58, 232, 244]
    rect(albedo, sx + 4 + i * 4, sy + sh - 3 - bh, 3, bh, col[0], col[1], col[2])
    rect(emit, sx + 4 + i * 4, sy + sh - 3 - bh, 3, bh, Math.round(col[0] * 0.85), Math.round(col[1] * 0.85), Math.round(col[2] * 0.85))
  }

  // Right: Twin precision cooling fan turbines in protective shroud!
  circleFan(X0 + 74, y + Math.floor(h / 2), 14)
  circleFan(X0 + 105, y + Math.floor(h / 2), 14)
}

// Module D: 2U Horizontal Compute Blade Array (4 stacked 0.5U AWS Nitro compute sleds with pull handles)
function drawBladeStack(y, h = 42) {
  rect(albedo, X0, y, BW, h, 20, 26, 38)
  strokeRect(albedo, X0, y, BW, h, 64, 80, 108)
  for (let s = 0; s < 4; s++) {
    const sy = y + 3 + s * 9
    rect(albedo, X0 + 3, sy, BW - 6, 8, 30, 39, 54)
    rect(albedo, X0 + 3, sy, BW - 6, 1, 56, 70, 94) // sharp metallic top edge
    // Left pull tab handle
    rect(albedo, X0 + 5, sy + 2, 7, 4, 82, 98, 124)
    // Perforated vent slot grille in center
    for (let vx = X0 + 18; vx < X0 + BW - 26; vx += 4) {
      rect(albedo, vx, sy + 2, 2, 4, 12, 16, 24)
    }
    // Right status indicator bar (cyan + amber)
    const c = s % 2 === 0 ? [58, 224, 240] : [255, 138, 42]
    rect(albedo, X0 + BW - 20, sy + 3, 10, 2, c[0], c[1], c[2])
    rect(emit, X0 + BW - 20, sy + 3, 10, 2, c[0], c[1], c[2])
  }
}

// Module E: Heavy Bottom Cloud PDU & Redundant Power Module (copper busbars + warm power readout)
function drawPowerUnit(y, h = 36) {
  rect(albedo, X0, y, BW, h, 24, 30, 44)
  strokeRect(albedo, X0, y, BW, h, 76, 90, 116)
  // Heavy brushed-brass / copper power bus accents
  rect(albedo, X0 + 6, y + 6, 36, h - 12, 16, 20, 30)
  strokeRect(albedo, X0 + 6, y + 6, 36, h - 12, 168, 114, 58)
  rect(albedo, X0 + 10, y + 11, 28, 4, 255, 138, 42)
  rect(emit, X0 + 10, y + 11, 28, 4, 255, 138, 42)
  // Redundant PSU fan grille vents
  for (let i = 0; i < 2; i++) {
    const px0 = X0 + 48 + i * 35
    rect(albedo, px0, y + 6, 30, h - 12, 14, 18, 28)
    strokeRect(albedo, px0, y + 6, 30, h - 12, 56, 70, 94)
    for (let vy = y + 9; vy < y + h - 8; vy += 4) {
      rect(albedo, px0 + 3, vy, 24, 2, 34, 44, 62)
    }
    rect(albedo, px0 + 23, y + 8, 4, 3, 64, 232, 152)
    rect(emit, px0 + 23, y + 8, 4, 3, 64, 232, 152)
  }
}

// Assemble the full 42U Cloud Server Rack from top to bottom!
drawNetworkSwitch(30, 36)
drawNvmeStorage(70, 36)
drawComputeTelemetryUnit(110, 46)
drawBladeStack(160, 42)
drawNvmeStorage(206, 36)
drawNetworkSwitch(246, 34)
drawComputeTelemetryUnit(284, 44)
drawPowerUnit(332, 36)

await sharp(albedo, { raw: { width: W, height: H, channels: 3 } })
  .png()
  .toFile(`${OUT_DIR}/rack-front.png`)

await sharp(emit, { raw: { width: W, height: H, channels: 3 } })
  .png()
  .toFile(`${OUT_DIR}/rack-emit.png`)

console.log(`Saved ${OUT_DIR}/rack-front.png and ${OUT_DIR}/rack-emit.png (${W}x${H})`)
