import type { FiberRoute } from '@/lib/timeline/fiber'
import { clamp } from '@/lib/timeline/fiber'
import { BIOMES, SEA_BIOMES, type BiomePlan, type SeaBiomeId } from '@/lib/biomes'
import { SEABED_TILE_W, seabedTile } from './seabed'

type Context = CanvasRenderingContext2D

export type SeaArtMap = Partial<Record<SeaBiomeId, HTMLImageElement>>

// Module-level persistent cache so subsea WebP panoramas preload once and never flash between prompts!
let cachedSeaArt: SeaArtMap | null = null
export function getSeaArtMap(): SeaArtMap {
  if (cachedSeaArt) return cachedSeaArt
  const map: SeaArtMap = {}
  if (typeof Image !== 'undefined') {
    for (const id of SEA_BIOMES) {
      const src = BIOMES[id].art
      if (!src) continue
      const img = new Image()
      img.src = src
      map[id] = img
    }
  }
  cachedSeaArt = map
  return map
}

function smoothstep(t: number) {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}

// Smooth anti-aliased reef fish school
function shoal(
  ctx: Context,
  x: number,
  y: number,
  t: number,
  sign: number,
  scale: number,
  colors: readonly [string, string, string] = ['#0a2a5e', '#ffa533', '#fff6b8'],
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sign * scale, scale)
  for (let i = 0; i < 5; i++) {
    ctx.save()
    ctx.translate(-i * 18, Math.sin(t * 2 + i) * 4 + [0, -14, 10, -3, -18][i])
    const s = i === 0 ? 1.25 : 0.92
    ctx.scale(s, s)
    const wag = Math.sin(t * 9 + i) * 1.4
    // Tail fin
    ctx.fillStyle = colors[1]
    ctx.beginPath()
    ctx.moveTo(-6, 0)
    ctx.lineTo(-12, -4.5 + wag)
    ctx.lineTo(-10.5, wag * 0.5)
    ctx.lineTo(-12, 4.5 + wag)
    ctx.closePath()
    ctx.fill()
    // Body
    ctx.fillStyle = colors[1]
    ctx.beginPath()
    ctx.ellipse(0, 0, 7.2, 4.2, 0, 0, Math.PI * 2)
    ctx.fill()
    // Highlight stripe & eye
    ctx.fillStyle = colors[2]
    ctx.beginPath()
    ctx.ellipse(1, -1.1, 4.5, 1.5, -0.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = colors[0]
    ctx.beginPath()
    ctx.arc(4.2, -0.7, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

// Smooth translucent glowing jellyfish
function jelly(p: Context, x: number, y: number, t: number, s: number, tint = '#fa76ff') {
  p.save()
  p.translate(x, y + Math.sin(t * 2) * 4)
  p.scale(s, s)
  const pulse = 1 + Math.sin(t * 3) * 0.1
  // Soft radial bioluminescence
  const glow = p.createRadialGradient(0, -2, 1, 0, -2, 32)
  glow.addColorStop(0, tint + '68')
  glow.addColorStop(1, tint + '00')
  p.fillStyle = glow
  p.fillRect(-32, -34, 64, 64)
  // Flowing curved tentacles
  p.strokeStyle = '#ffd9ffaa'
  p.lineWidth = 1.2
  p.lineCap = 'round'
  for (let a = -2; a <= 2; a++) {
    const len = 22 - Math.abs(a) * 3
    p.beginPath()
    p.moveTo(a * 4.2, 1)
    p.bezierCurveTo(
      a * 4.6 + Math.sin(t * 2.2 + a) * 4,
      len * 0.4,
      a * 4.2 - Math.cos(t * 2 + a) * 4,
      len * 0.75,
      a * 3.8 + Math.sin(t * 2.4 + a) * 3,
      len,
    )
    p.stroke()
  }
  // Smooth dome bell
  const dome = p.createLinearGradient(0, -13, 0, 2)
  dome.addColorStop(0, '#ffe8ff')
  dome.addColorStop(0.55, tint)
  dome.addColorStop(1, '#925ce8cc')
  p.fillStyle = dome
  p.beginPath()
  p.ellipse(0, 1, 13.5 * pulse, 12.5 / pulse, 0, Math.PI, 0)
  p.closePath()
  p.fill()
  p.restore()
}

// Smooth gliding manta ray silhouette
function mantaRay(p: Context, x: number, y: number, t: number) {
  p.save()
  p.translate(x, y)
  const flap = Math.sin(t * 2.1) * 9
  p.fillStyle = '#071a38d9'
  p.beginPath()
  p.moveTo(24, 0)
  p.quadraticCurveTo(6, -12, -26, -14 + flap)
  p.quadraticCurveTo(-8, -2, -16, 4)
  p.quadraticCurveTo(-8, 10, -24, 15 - flap * 0.7)
  p.quadraticCurveTo(8, 11, 24, 0)
  p.closePath()
  p.fill()
  // Whip tail
  p.strokeStyle = '#071a38cc'
  p.lineWidth = 1.6
  p.beginPath()
  p.moveTo(-14, 2)
  p.quadraticCurveTo(-30, 8 + Math.sin(t * 2.5) * 4, -46, 14 + Math.cos(t * 2.5) * 3)
  p.stroke()
  // Glowing eye glint
  p.fillStyle = '#99f7f9'
  p.beginPath()
  p.arc(14, -1.5, 1.3, 0, Math.PI * 2)
  p.fill()
  p.restore()
}

function fillWater(p: Context, width: number, colors: readonly string[]) {
  const g = p.createLinearGradient(0, -8, 0, 215)
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  p.fillStyle = g
  p.fillRect(0, -8, width, 223)
}

/** Paint a single subsea biome with aspect-preserving cover framing (ZERO vertical squashing!) + smooth marine life */
function drawSeaBiomeLayer(
  ctx: Context,
  biomeId: SeaBiomeId,
  art: SeaArtMap,
  left: number,
  top: number,
  width: number,
  progress: number,
  t: number,
  alpha: number,
) {
  if (alpha <= 0.005) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(left, top)

  const img = art[biomeId]
  const hasImg = Boolean(img?.complete && img.naturalWidth > 0)
  if (hasImg && img) {
    // Aspect-preserving panoramic cover crop so corals, kelp, shipwreck, magma vents & ice crystals stay 100% sharp and undistorted!
    const destH = 224
    const destW = Math.max(width * 1.18, destH * 1.9)
    const targetAspect = destW / destH
    const imgAspect = img.naturalWidth / img.naturalHeight
    let sx = 0,
      sy = 0,
      sw = img.naturalWidth,
      sh = img.naturalHeight
    if (targetAspect > imgAspect) {
      // Crop vertically, favoring the rich lower-mid ocean floor & midground landmarks
      sh = Math.max(img.naturalHeight * 0.56, img.naturalWidth / targetAspect)
      sy = Math.max(0, (img.naturalHeight - sh) * 0.72)
    } else {
      sw = img.naturalHeight * targetAspect
      sx = (img.naturalWidth - sw) * 0.5
    }
    ctx.drawImage(img, sx, sy, sw, sh, -(destW - width) * progress, 0, destW, destH)
  }

  const narrow = width < 320
  const size = narrow ? 0.75 : 1

  if (biomeId === 'coral') {
    if (!hasImg) fillWater(ctx, width, ['#36ddd9', '#0366be', '#153783', '#070d37'])
    shoal(ctx, width * (narrow ? 0.35 : 0.25) + Math.sin(t * 0.65) * 28, narrow ? 138 : 104, t, 1, size)
    shoal(ctx, width * (narrow ? 0.68 : 0.76) + Math.cos(t * 0.68) * 24, narrow ? 148 : 124, t + 3, -1, size)
  } else if (biomeId === 'kelp') {
    if (!hasImg) fillWater(ctx, width, ['#33cfb4', '#0b827d', '#063e54', '#071d34'])
    // Smooth swaying kelp stalks + gliding manta ray
    ctx.lineCap = 'round'
    for (let i = 0; i < Math.min(18, width / 30); i++) {
      const x = (((i * 113 + width * (2 - progress * 1.4)) % width) + width) % width
      const h = 42 + 28 * (1 + Math.sin(i * 32))
      const sway = Math.sin(t * 1.3 + i) * 7
      ctx.strokeStyle = i % 2 ? '#0e5c52aa' : '#1b856299'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.moveTo(x, 208)
      ctx.quadraticCurveTo(x + sway, 208 - h * 0.5, x - sway * 0.5, 208 - h)
      ctx.stroke()
    }
    mantaRay(ctx, width * (0.76 - progress * 0.38), 84 + Math.sin(t) * 12, t)
  } else if (biomeId === 'wreck') {
    if (!hasImg) fillWater(ctx, width, ['#1b4d8c', '#0d2b5e', '#0a193d', '#070c24'])
    const sr = ((t * 0.5) % 1) * 62
    ctx.strokeStyle = `rgba(110, 222, 255, ${(1 - sr / 62) * 0.48})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(width * (0.38 - progress * 0.14), 124, 6 + sr, 0, Math.PI * 2)
    ctx.stroke()
    shoal(ctx, width * 0.7 + Math.sin(t * 0.75) * 24, 98, t, -1, size * 0.9, ['#0d2147', '#6ec3ff', '#e0f5ff'])
  } else if (biomeId === 'abyss') {
    if (!hasImg) fillWater(ctx, width, ['#120e36', '#0c0926', '#09061a', '#060410'])
    for (let i = 0; i < 4; i++) {
      const vx = (((i * 0.27 + 0.15 - progress * 0.3) % 1 + 1) % 1) * width
      for (let e = 0; e < 5; e++) {
        const age = (t * 0.52 + i * 0.21 + e * 0.18) % 1
        const ex = vx + Math.sin(age * 9 + e) * 6
        const ey = 186 - age * 78
        ctx.fillStyle = age < 0.4 ? '#ffca66' : '#ff5828'
        ctx.globalAlpha = alpha * (1 - age) * 0.85
        ctx.beginPath()
        ctx.arc(ex, ey, 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = alpha
    }
    for (let i = 0; i < 5; i++) {
      const jx = ((((i * 0.27 + 1.4 - progress * 0.65) % 1) + 1) % 1) * width
      jelly(
        ctx,
        jx,
        74 + 34 * Math.cos(i * 1.9) + Math.sin(t + i) * 6,
        t + i,
        i % 3 === 0 ? 0.92 : 0.56,
        i % 2 === 0 ? '#fa76ff' : '#3ddcff',
      )
    }
  } else if (biomeId === 'arctic') {
    if (!hasImg) fillWater(ctx, width, ['#5ee4ff', '#1c78ad', '#0c3663', '#071c3b'])
    for (let i = 0; i < 22; i++) {
      const ix = (((i * 73 + t * 12) % width) + width) % width
      const iy = 30 + ((i * 47 + Math.sin(t + i) * 6) % 150)
      ctx.fillStyle = i % 3 === 0 ? '#ffffffcc' : '#a8f2ffaa'
      ctx.beginPath()
      ctx.arc(ix, iy, i % 3 === 0 ? 1.3 : 0.9, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()
}

function drawTiledSeabed(
  ctx: Context,
  biomeId: SeaBiomeId,
  left: number,
  top: number,
  width: number,
  worldOffset: number,
  alpha: number,
) {
  if (alpha <= 0.005) return
  const tile = seabedTile(biomeId)
  ctx.save()
  ctx.globalAlpha = alpha
  const firstTileX = Math.floor((left + worldOffset) / SEABED_TILE_W) * SEABED_TILE_W - worldOffset
  for (let x = firstTileX; x < left + width + SEABED_TILE_W; x += SEABED_TILE_W) {
    ctx.drawImage(tile, x, top, SEABED_TILE_W, 402)
  }
  ctx.restore()
}

/** Pre-build the crisp 2x HiDPI seabed tile(s) BEFORE animation starts (takes ~3ms, zero mid-boost stall!) */
export function warmOcean(route: FiberRoute, plan: BiomePlan) {
  if (!route.ocean) return
  for (const b of plan.sea) seabedTile(b.id as SeaBiomeId)
  if (!plan.sea.length) seabedTile('coral')
}

export function drawOcean(
  ctx: Context,
  art: SeaArtMap,
  route: FiberRoute,
  plan: BiomePlan,
  cameraX: number,
  width: number,
  port: number,
  t: number,
) {
  if (!route.ocean) return
  const margin = width * 0.6
  const start = route.ocean.start - margin
  const end = route.ocean.end + margin
  const left = cameraX - width / 2
  const transition = Math.min(180, Math.max(width, 340) * 0.34)
  const coastDistance = Math.min(cameraX - route.ocean.start, route.ocean.end - cameraX)
  const submersion = smoothstep(0.78 + coastDistance / transition)
  if (!submersion) return
  const top = route.cameraDepth - port
  const span = end - start
  ctx.save()
  ctx.beginPath()
  const waterline = top + 200 - 206 * submersion
  ctx.moveTo(left, top + 403)
  for (let x = left; x < left + width + 6; x += 6) {
    ctx.lineTo(x, waterline + Math.sin(x / 14 + t * 2) * 2 + Math.cos(x / 7 + t * 3))
  }
  ctx.lineTo(left + width + 6, top + 403)
  ctx.clip()

  const progress = clamp((cameraX - route.ocean.start) / Math.max(1, route.ocean.end - route.ocean.start))
  const seaList = plan.sea.length ? plan.sea : []
  const scaled = seaList.length > 1 ? progress * (seaList.length - 1) : 0
  const idx = Math.min(Math.max(0, seaList.length - 1), Math.floor(scaled))
  const nextIdx = Math.min(Math.max(0, seaList.length - 1), idx + 1)
  const localFrac = scaled - idx
  const blend = idx === nextIdx ? 0 : smoothstep((localFrac - 0.34) / 0.44)

  const curSeaId = (seaList[idx]?.id ?? 'coral') as SeaBiomeId
  const nextSeaId = (seaList[nextIdx]?.id ?? curSeaId) as SeaBiomeId

  drawSeaBiomeLayer(ctx, curSeaId, art, left, top, width, progress, t, 1)
  if (blend > 0 && nextSeaId !== curSeaId) {
    drawSeaBiomeLayer(ctx, nextSeaId, art, left, top, width, progress, t, blend)
  }

  // Rising crisp ocean bubbles
  for (let i = 0; i < 36; i++) {
    const x = start + ((i * 127) % span) + Math.sin(i + t * 1.8) * 3
    if (x < left - 5 || x > left + width + 5) continue
    const y = top + 191 - ((i * 59 + t * (11 + (i % 10))) % 181)
    const r = i % 5 === 0 ? 2.1 : 1.1
    ctx.strokeStyle = '#a2f8ff8f'
    ctx.lineWidth = 0.75
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#edffffd9'
    ctx.beginPath()
    ctx.arc(x - r * 0.3, y - r * 0.35, 0.55, 0, Math.PI * 2)
    ctx.fill()
  }

  // Always-native-2x HiDPI seamless seabed strata (smoothly crossfaded in lockstep with the ocean above!)
  const bedAlpha = smoothstep(submersion * 1.8)
  drawTiledSeabed(ctx, curSeaId, left, top, width, route.worldOffset, bedAlpha)
  if (blend > 0 && nextSeaId !== curSeaId) {
    drawTiledSeabed(ctx, nextSeaId, left, top, width, route.worldOffset, bedAlpha * blend)
  }

  ctx.fillStyle = '#99f2ff'
  ctx.fillRect(left, waterline - 4, width, 8)
  ctx.restore()
}

export function cableArmor(
  ctx: Context,
  route: FiberRoute,
  d: number,
  color: string,
  left = -Infinity,
  right = Infinity,
) {
  if (!route.ocean) return
  const a = route.distances[3],
    b = route.distances[route.points.length - (route.staysBelow ? 2 : 4)]
  for (let i = 0; i <= b - a; i += 24) {
    const at = a + i,
      p = route.sample(at)
    if (p.x < left - 36 || p.x > right + 36) continue
    const ahead = route.sample(at + 2)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.atan2(ahead.y - p.y, ahead.x - p.x))
    const housing = i % 168 === 0
    const half = housing ? 16 : 2
    ctx.fillStyle = '#061031'
    ctx.fillRect(-half, -10, half * 2, 20)
    ctx.fillStyle = housing ? '#f58a31' : '#6172aa'
    ctx.fillRect(-half + 1, -9, half * 2 - 2, 17)
    ctx.fillStyle = housing ? '#ffeab0' : '#bed9fc'
    ctx.fillRect(-half + 1, -8, half * 2 - 2, 2)
    ctx.fillStyle = housing ? '#974039' : '#29366c'
    ctx.fillRect(-half + 1, 4, half * 2 - 2, 3)
    if (housing) {
      ctx.fillStyle = '#141e45'
      ctx.fillRect(-12, -5, 24, 9)
      ctx.fillStyle = at < d ? color : '#ffbf55'
      for (let j = -8; j < 12; j += 7) ctx.fillRect(j, -3, 3, 4)
    }
    ctx.restore()
  }
}
