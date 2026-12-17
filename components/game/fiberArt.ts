import { landscape } from './landscape'
import { pip } from './drawPip'
import { drawOcean, cableArmor, type SeaArtMap } from './oceanArt'
import type { FiberRoute, Point } from '@/lib/timeline/fiber'
import { clamp } from '@/lib/timeline/fiber'
import { tiers, type Outcome } from '@/lib/tiers'
import { BIOMES, LAND_BIOMES, activeBiome, landBlend, type BiomePlan, type LandBiomeId } from '@/lib/biomes'

type Context = CanvasRenderingContext2D

// Build one crisp 2x HiDPI bedrock tile per Land Biome (768x512 scaled 0.5x -> silky-sharp Retina strata!)
export function bedrockTile(id: LandBiomeId) {
  const b = BIOMES[id]
  const tile = document.createElement('canvas')
  tile.width = 768
  tile.height = 512
  const ctx = tile.getContext('2d')!
  ctx.scale(2, 2)
  let seed = 71 + id.charCodeAt(0) * 19
  function random(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }
  ctx.fillStyle = b.rockBase
  ctx.fillRect(0, 0, 384, 256)

  // Biome-specific architectural masonry / strata accents
  if (id === 'neon') {
    ctx.fillStyle = '#1b1833'
    for (let y = 0; y < 256; y += 16) ctx.fillRect(0, y, 384, 0.75)
    for (let x = 0; x < 384; x += 24) ctx.fillRect(x, 0, 0.75, 256)
  } else if (id === 'bridge') {
    ctx.fillStyle = '#2d1e24'
    for (let y = 0; y < 256; y += 12) {
      ctx.fillRect(0, y, 384, 0.75)
      const off = (y / 12) % 2 ? 12 : 0
      for (let x = off; x < 384; x += 24) ctx.fillRect(x, y, 0.75, 12)
    }
  } else if (id === 'canyon') {
    for (let y = 0; y < 256; y += 18) {
      ctx.fillStyle = y % 36 === 0 ? '#361c15' : '#24120e'
      ctx.fillRect(0, y, 384, 7)
    }
  }

  for (let i = 0; i < 680; i++) {
    const x = random(384),
      y = random(256),
      w = 2 + random(13),
      h = 1 + random(4)
    const color = b.rockShades[random(5)]
    for (let row = 0; row < h; row++) {
      ctx.fillStyle = row === 0 && i % 5 === 0 ? b.rockHighlight : color
      const dx = x - row * 1.5,
        dy = y + row * 1.5
      ctx.fillRect(dx, dy, w, 1.5)
      if (dx + w > 384) ctx.fillRect(dx - 384, dy, w, 1.5)
      if (dx < 0) ctx.fillRect(dx + 384, dy, w, 1.5)
      if (dy >= 256) ctx.fillRect(dx, dy - 256, w, 1.5)
    }
  }

  if (id === 'alpine') {
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#78f5d6' : '#3a8c8f'
      ctx.fillRect(random(380), random(252), 2, 1.5)
    }
  }
  return tile
}

export function bedrockPatterns(ctx: Context): Record<LandBiomeId, CanvasPattern> {
  const map = {} as Record<LandBiomeId, CanvasPattern>
  for (const id of LAND_BIOMES) map[id] = ctx.createPattern(bedrockTile(id), 'repeat')!
  return map
}

function line(ctx: Context, pts: Point[], width: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}
const glowSprites = new Map<string, HTMLCanvasElement>()
function glowSprite(color: string) {
  let sprite = glowSprites.get(color)
  if (sprite) return sprite
  sprite = document.createElement('canvas')
  sprite.width = 64
  sprite.height = 64
  const gctx = sprite.getContext('2d')!
  const glow = gctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, color + 'af')
  glow.addColorStop(0.42, color + '43')
  glow.addColorStop(1, color + '00')
  gctx.fillStyle = glow
  gctx.fillRect(0, 0, 64, 64)
  glowSprites.set(color, sprite)
  return sprite
}
function light(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2)
}
function pipe(ctx: Context, pts: Point[], tint: string, size = 1) {
  line(ctx, pts, 16 * size, '#080809')
  line(ctx, pts, 13 * size, '#545453')
  line(ctx, pts, 11 * size, '#252525')
  line(ctx, pts, 7 * size, '#111111')
  line(ctx, pts, 3 * size, tint)
}
function clampRing(ctx: Context, x: number, y: number, vertical: boolean) {
  ctx.save()
  ctx.translate(x, y)
  if (vertical) ctx.rotate(Math.PI / 2)
  ctx.fillStyle = '#080809'
  ctx.fillRect(-5, -11, 10, 22)
  ctx.fillStyle = '#534b45'
  ctx.fillRect(-4, -10, 8, 20)
  ctx.fillStyle = '#a09b97'
  ctx.fillRect(-4, -8, 8, 3)
  ctx.fillStyle = '#312c28'
  ctx.fillRect(-4, 4, 8, 5)
  ctx.restore()
}
function repeater(ctx: Context, x: number, y: number, active: boolean, tint: string, pulse = 0) {
  const led = active ? tint : '#ffb355'
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = '#080808'
  ctx.fillRect(-21, -23, 42, 46)
  ctx.fillStyle = '#555250'
  ctx.fillRect(-19, -21, 38, 42)
  ctx.fillStyle = '#2c2926'
  ctx.fillRect(-17, -18, 34, 37)
  ctx.fillStyle = '#15110f'
  ctx.fillRect(-16, -10, 32, 20)
  for (let i = -13; i <= 11; i += 6) {
    ctx.fillStyle = '#171717'
    ctx.fillRect(i, 13, 4, 4)
    ctx.fillStyle = i > 2 ? '#716860' : led
    ctx.fillRect(i, -16, 4, 3)
  }
  ctx.fillStyle = led
  for (let i = -2; i <= 2; i++) ctx.fillRect(1 - Math.abs(i) * 3, i * 3 - 1, 5, 3)
  light(ctx, 0, 0, 25 + pulse * 14, led)
  ctx.restore()
}

function satellite(ctx: Context, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.32)
  ctx.fillStyle = '#d4dbe8'
  ctx.fillRect(-28, -1, 56, 3)
  for (const sign of [-1, 1]) {
    const left = sign < 0 ? -34 : 12
    ctx.fillStyle = '#e7c8ff'
    ctx.fillRect(left, -8, 22, 16)
    ctx.fillStyle = '#3756bd'
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ctx.fillRect(left + 1 + i * 7, -7 + j * 7, 6, 6)
  }
  ctx.fillStyle = '#ffba48'
  ctx.fillRect(-8, -10, 16, 18)
  ctx.fillStyle = '#fffadd'
  ctx.fillRect(-6, -9, 12, 5)
  ctx.fillRect(-9, 8, 18, 3)
  ctx.fillRect(-5, 11, 10, 3)
  ctx.restore()
}

export function drawNetwork(
  ctx: Context,
  patterns: Record<LandBiomeId, CanvasPattern>,
  seaArt: SeaArtMap,
  route: FiberRoute,
  plan: BiomePlan,
  tier: Outcome,
  progress: number,
  arrival: number,
  time: number,
  width: number,
  port: number,
  ground: number,
  moving: boolean,
  reduced: boolean,
  dropped = false,
) {
  const { depth, length, points, distances, worldOffset, shaftX } = route
  const {
    packet,
    d,
    meters,
    boost,
    paused: holding,
    cameraX,
    cameraY,
    receiving,
    atSea,
    crossing,
  } = route.frame(progress)
  const tone = dropped || (moving && tier === 0) ? '#ff4a2e' : boost ? tiers[Math.min(6, boost + 2)].color : '#ff7a1c'
  const tint = dropped ? '#ff4a2e' : '#ff711c'
  const travel = Math.max(1, route.length - route.startX)
  const landProgress = clamp((cameraX - route.startX) / travel)
  const { from: rockFrom, to: rockTo, mix: rockMix } = landBlend(plan, landProgress, Boolean(route.ocean))
  const seaProgress = route.ocean
    ? clamp((cameraX - route.ocean.start) / Math.max(1, route.ocean.end - route.ocean.start))
    : 0
  const nearEnd = Boolean(route.ocean && cameraX > route.ocean.end) || receiving
  const biome = activeBiome(plan, atSea, boost, seaProgress, nearEnd, landProgress)
  const landBiome: LandBiomeId =
    biome.medium === 'land'
      ? (biome.id as LandBiomeId)
      : nearEnd
        ? (plan.arrivalLand.id as LandBiomeId)
        : (plan.land[0].id as LandBiomeId)
  const landSpec = BIOMES[landBiome]

  const x0 = width / 2 - cameraX,
    y0 = port - cameraY
  const left = -x0,
    right = width - x0
  ctx.save()
  ctx.translate(x0, y0)
  const base = Math.max(ground - port, 200 - y0)
  if (moving || cameraY > 26) {
    landscape(ctx, route, plan, width, cameraX, base - 200, time, clamp((cameraY - 26) / 160))
  }

  // Only expose the buried route when the camera passes through the floor.
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, base, width + 1, 960)
  ctx.clip()
  // Smoothly crossfade high-res 2x underground bedrock strata in lockstep with the skyline above
  const rockMatrix = new DOMMatrix().translate(-worldOffset, 0).scale(0.5)
  const patFrom = patterns[rockFrom]
  patFrom.setTransform(rockMatrix)
  ctx.fillStyle = patFrom
  ctx.fillRect(left, base, width + 1, 960)
  if (rockTo !== rockFrom && rockMix > 0.005) {
    ctx.save()
    ctx.globalAlpha = rockMix
    const patTo = patterns[rockTo]
    patTo.setTransform(rockMatrix)
    ctx.fillStyle = patTo
    ctx.fillRect(left, base, width + 1, 960)
    ctx.restore()
  }

  // Matching biome-tinted cutaway ducts & industrial tunnel pillars
  const ductColor = landSpec.ductAccent
  for (const [y, color] of [
    [base + 26, ductColor],
    [depth - 83, landBiome === 'neon' ? '#9e38c7' : landBiome === 'alpine' ? '#26787a' : '#793714'],
    [depth + 91, '#494644'],
  ] as const) {
    const a = Math.floor((left + worldOffset) / 84) * 84 - worldOffset
    pipe(
      ctx,
      [
        { x: a - 84, y },
        { x: right + 84, y },
      ],
      color,
      0.6,
    )
    for (let x = a + 24; x < right; x += 84) {
      ctx.fillStyle = '#42413f'
      ctx.fillRect(x - 2, y - 7, 4, 14)
      ctx.fillStyle = '#b0aca6'
      ctx.fillRect(x - 2, y - 5, 4, 2)
    }
  }
  for (let x = Math.floor((left + worldOffset) / 154) * 154 + 77 - worldOffset; x < right + 110; x += 154) {
    ctx.fillStyle = '#232323'
    ctx.fillRect(x - 5, depth - 124, 10, 255)
    ctx.fillStyle = '#3a3938'
    ctx.fillRect(x - 4, depth - 124, 2, 255)
    for (let y = depth - 124; y < depth + 136; y += 42) {
      ctx.fillStyle = '#4b4a48'
      ctx.fillRect(x - 7, y, 14, 4)
    }
    light(ctx, x, depth - 56, 38, ductColor)
    ctx.fillStyle = ductColor
    ctx.fillRect(x - 4, depth - 57, 8, 2)
  }

  // Utility ducts split around the vertical risers on both sides of the route.
  for (const riser of route.staysBelow ? [shaftX] : [shaftX, length]) {
    if (riser < left - 160 || riser > right + 160) continue
    for (const sign of [-1, 1]) {
      const x = riser + sign * 32
      const bend = sign === 1 ? 135 : 178
      pipe(
        ctx,
        [
          { x: riser + sign * 174, y: base + 26 },
          { x: riser + sign * 174, y: bend - 57 },
          { x: riser + sign * 160, y: bend - 43 },
          { x: x + sign * 17, y: bend - 43 },
          { x, y: bend - 26 },
          { x, y: depth - 101 },
          { x: x + sign * 18, y: depth - 83 },
        ],
        sign === 1 ? '#a5604f' : '#725848',
        0.63,
      )
      repeater(ctx, x, bend + 8, false, '#ffa741')
    }
  }
  ctx.restore()

  drawOcean(ctx, seaArt, route, plan, cameraX, width, port, time)

  ctx.save()
  ctx.beginPath()
  ctx.rect(left, base, width + 1, 960)
  ctx.clip()
  if (route.ocean) {
    const undersea = points.slice(3, route.staysBelow ? -1 : -3)
    line(ctx, undersea, 20, '#081844')
    line(ctx, undersea, 18, '#ffab55')
  }
  pipe(ctx, points, '#974416')
  cableArmor(ctx, route, d, tone, left, right)
  for (let y = base + 16; y < depth - 24; y += 49) {
    if (shaftX >= left - 24 && shaftX <= right + 24) clampRing(ctx, shaftX, y, true)
    if (!route.staysBelow && length >= left - 24 && length <= right + 24) clampRing(ctx, length, y, true)
  }
  for (let i = 2; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    if (a.y !== b.y) continue
    if (b.x < left - 48 || a.x > right + 48) continue
    const startClamp = Math.max(
      Math.ceil((a.x + worldOffset - 22) / 54) * 54 + 22 - worldOffset,
      Math.floor((left + worldOffset - 22) / 54) * 54 + 22 - worldOffset,
    )
    const endClamp = Math.min(b.x - 10, right + 24)
    for (let x = startClamp; x < endClamp; x += 54) clampRing(ctx, x, a.y, false)
    if (b.x - a.x === 84) {
      const rx = a.x + 42
      if (rx >= left - 48 && rx <= right + 48) {
        const active = d >= distances[i - 1] + 42
        const charging = holding && Math.abs(d - (distances[i - 1] + 42)) < 48 ? 0.5 + 0.5 * Math.sin(time * 16) : 0
        repeater(ctx, rx, a.y, active, tone, charging)
      }
    }
  }
  ctx.restore()

  const idleSize = width < 275 ? 1.6 : 2
  const hover = 15 * idleSize + 6 + Math.round(Math.sin(time * 3) * 1.5)
  if (!moving) {
    const radius = width <= 320 ? 46 : 56
    ctx.save()
    ctx.scale(1, 0.23)
    light(ctx, 0, 0, radius, tint)
    ctx.lineWidth = 1.4
    ctx.strokeStyle = dropped ? '#ff694f' : '#ffb35d'
    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3 + time * 0.65
      ctx.beginPath()
      ctx.arc(0, 1, radius, start, start + 1.12)
      ctx.stroke()
    }
    ctx.restore()
    for (let i = 0; i < 12; i++) {
      const age = (i * 0.42 + time * 0.36) % 1
      const x = Math.sin(i * 17.31) * radius * 0.86
      ctx.fillStyle = (dropped ? 'rgba(255,74,46,' : 'rgba(255,158,58,') + Math.sin(age * Math.PI) + ')'
      ctx.fillRect(x, 2 - age * 50, 0.9, i % 3 ? 1.8 : 4)
    }
    pip(ctx, 0, -hover, idleSize, time, dropped ? 'sad' : 'idle')
  } else {
    const reveal = clamp(cameraY / 70) * clamp(1 - cameraY / 260)
    ctx.save()
    ctx.globalAlpha = reveal
    ctx.fillStyle = '#ff7a1c'
    ctx.fillRect((receiving ? length : 0) - 1, 0, 2, base)
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.rect(left, base, width + 1, 960)
    ctx.clip()
    const lit = points.filter((_, i) => distances[i] < d)
    lit.push(packet)
    if (lit.length > 1) {
      line(ctx, lit, 10, tone + '41')
      line(ctx, lit, 3, tone)
      line(ctx, lit, 1, '#ffffff')
    }
    ctx.restore()
    if (tier === 6 && boost >= 3 && crossing && !atSea)
      satellite(ctx, left + width * 0.79 + Math.sin(time) * 12, base - 104)
    const trailCount = Math.min(14, 7 + boost * 2)
    for (let i = 1; i < trailCount && arrival < 0 && !holding; i++) {
      const b = route.sample(d - i * (6 + boost))
      light(ctx, b.x, b.y, Math.max(3, 14 - i * 0.8), tone)
    }
    if (boost && crossing && !holding && arrival < 0 && !reduced) {
      for (let i = 0; i < 4 + boost * 3; i++) {
        const age = (time * (2 + boost) + i * 0.137) % 1
        ctx.globalAlpha = (1 - age) * 0.75
        ctx.fillStyle = i % 3 ? tone : '#fff'
        ctx.fillRect(
          packet.x - 18 - age * (60 + boost * 24),
          packet.y + ((i * 23) % 41) - 20,
          4 + boost * 3,
          1,
        )
      }
      ctx.globalAlpha = 1
    }
    if (arrival >= 0 && !reduced && !route.staysBelow) {
      const r = clamp(arrival / 0.7)
      ctx.globalAlpha = 1 - r
      ctx.strokeStyle = tone
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(packet.x, packet.y, 8 + 50 * r, 0, 2 * Math.PI)
      ctx.stroke()
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? tone : '#ffffff'
        const a = i * 2.4,
          delta = r * (24 + (i % 5) * 12)
        ctx.fillRect(packet.x + Math.cos(a) * delta, packet.y + Math.sin(a) * delta, 3, 3)
      }
      ctx.globalAlpha = 1
    }
    const settled = arrival >= 0 || holding
    const onPad = 1 - clamp(packet.y / 65)
    const size = idleSize * onPad + (width < 275 ? 1 : 1.18) * (1 - onPad)
    packet.y -= hover * onPad
    const hop =
      !route.staysBelow && !holding && settled && !reduced && tier ? Math.abs(Math.sin(arrival * 5)) * 6 : 0
    light(ctx, packet.x, packet.y, 28, tone)
    pip(ctx, packet.x, packet.y - hop, size, time, settled ? (tier ? 'happy' : 'sad') : 'travel')
  }
  ctx.restore()
  return {
    cameraY,
    cameraX,
    meters,
    boost,
    paused: holding,
    receiving,
    atSea,
    crossing,
    biome,
    tone,
    packetX: x0 + packet.x,
    packetY: y0 + packet.y,
  }
}
