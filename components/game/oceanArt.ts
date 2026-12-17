import type { FiberRoute } from '@/lib/timeline/fiber'
import { clamp } from '@/lib/timeline/fiber'
import { BIOMES, SEA_BIOMES, type BiomePlan, type SeaBiomeId } from '@/lib/biomes'
import { sediment } from './seabed'

const beds = new WeakMap<FiberRoute, HTMLCanvasElement>()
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

// Little reef fish sprite (dorsal fin to belly)
const fish = [
  '       11    ',
  '     112211  ',
  '1   13223221 ',
  '11 1322232121',
  ' 113322232312',
  '11 133333331 ',
  '1   1133311  ',
  '      11     ',
]

function shoal(
  ctx: Context,
  x: number,
  y: number,
  t: number,
  sign: number,
  scale: number,
  colors = ['', '#082450', '#ffa533', '#fffabf'],
) {
  ctx.save()
  ctx.translate(Math.floor(x), Math.floor(y))
  ctx.scale(sign * scale, scale)
  for (let i = 0; i < 5; i++) {
    ctx.save()
    ctx.translate(-i * 17, Math.sin(t * 2 + i) * 4 + [0, -14, 10, -3, -18][i])
    const size = i === 0 ? 1.65 : 1.2
    ctx.scale(size, size)
    for (const [row, pixels] of fish.entries()) {
      for (let col = 0; col < pixels.length; col++) {
        if (pixels[col] === ' ') continue
        ctx.fillStyle = colors[Number(pixels[col])]
        const tail = col < 3 && Math.sin(t * 10 + i) > 0
        ctx.fillRect(col + (tail ? 1 : 0), row, 1.15, 1.15)
      }
    }
    ctx.restore()
  }
  ctx.restore()
}

function jelly(p: Context, x: number, y: number, t: number, s: number, tint = '#fa76ff') {
  p.save()
  p.translate(Math.round(x), Math.round(y + Math.sin(t * 2) * 4))
  p.scale(s, s)
  const glow = p.createRadialGradient(0, 0, 1, 0, 0, 36)
  glow.addColorStop(0, tint + '8a')
  glow.addColorStop(1, tint + '00')
  p.fillStyle = glow
  p.fillRect(-36, -36, 72, 72)
  const w = 14 + Math.sin(t * 3) * 2
  for (let i = -12; i < 2; i++) {
    const r = Math.round(w * Math.sqrt(1 - (i / 13) ** 2))
    p.fillStyle = i < -9 ? '#ffe4ff' : i % 4 ? '#b17cf7ce' : '#ff9fef'
    p.fillRect(-r, i, 2 * r, 1)
  }
  p.fillStyle = '#ffd9ff'
  for (let a = -2; a <= 2; a++)
    for (let i = 0; i < 24 - Math.abs(a) * 3; i++)
      p.fillRect(Math.round(a * 5 + 3 * Math.sin(i * 0.29 + t * 2 + a)), i, 1.4, 1)
  p.restore()
}

function mantaRay(p: Context, x: number, y: number, t: number) {
  p.save()
  p.translate(Math.round(x), Math.round(y))
  p.fillStyle = '#06122d'
  for (let i = -48; i <= 48; i++) {
    const h = 1 + Math.floor(12 * (1 - Math.abs(i) / 48))
    p.fillRect(i, Math.floor(0.46 * Math.abs(i) * Math.sin(t * 2 + i * 0.01)), 1, h)
  }
  for (let i = 0; i < 43; i++) p.fillRect(-i, 9 + Math.floor(i * 0.34 + 2 * Math.sin(i * 0.12 + t)), 2, 2)
  p.fillStyle = '#99f7f9'
  p.fillRect(4, 4, 2, 2)
  p.restore()
}

function fillWater(p: Context, width: number, colors: readonly string[]) {
  const g = p.createLinearGradient(0, -8, 0, 215)
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  p.fillStyle = g
  p.fillRect(0, -8, width, 223)
}

/** Paint a single subsea biome using its Blender Cycles / painted WebP panorama + animated marine life */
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
    // Parallax scroll across the wide 16:9 Cycles panorama
    const w = Math.max(410, width * 1.18)
    ctx.drawImage(img, -(w - width) * progress, 0, w, 223)
  }

  const narrow = width < 320
  const size = narrow ? 0.75 : 1

  if (biomeId === 'coral') {
    if (!hasImg) fillWater(ctx, width, ['#36ddd9', '#0366be', '#153783', '#070d37'])
    shoal(ctx, width * (narrow ? 0.35 : 0.25) + Math.sin(t * 0.65) * 28, narrow ? 138 : 104, t, 1, size)
    shoal(ctx, width * (narrow ? 0.68 : 0.76) + Math.cos(t * 0.68) * 24, narrow ? 148 : 124, t + 3, -1, size)
  } else if (biomeId === 'kelp') {
    if (!hasImg) fillWater(ctx, width, ['#33cfb4', '#0b827d', '#063e54', '#071d34'])
    // Foreground swaying pixel kelp ribbons + gliding manta ray layered over the Cycles kelp canyon
    for (let i = 0; i < width / 22; i++) {
      const x = ((i * 113 + width * (2 - progress * 1.6)) % width + width) % width
      const h = 34 + 32 * (1 + Math.sin(i * 32))
      for (let j = 0; j < h; j += 2) {
        const a = Math.round(x + 5 * Math.sin(j / 14 + t * 1.1 + i))
        ctx.fillStyle = i % 3 ? '#0b4f4a' : '#18785b'
        ctx.fillRect(a, 205 - j, 3, 2)
        if (j % 12 === 0) {
          const side = j % 24 ? 1 : -1
          for (let b = 0; b < 7; b++) {
            ctx.fillStyle = b > 4 ? '#7ef08b' : '#329c68'
            ctx.fillRect(a + b * side, 205 - j - b, 3, 2)
          }
        }
      }
    }
    mantaRay(ctx, width * (0.76 - progress * 0.38), 84 + Math.sin(t) * 12, t)
  } else if (biomeId === 'wreck') {
    if (!hasImg) fillWater(ctx, width, ['#1b4d8c', '#0d2b5e', '#0a193d', '#070c24'])
    // Subtle expanding sonar ping ring + silver-blue schooling fish around the 3D sunken ship
    const sr = ((t * 0.5) % 1) * 62
    ctx.strokeStyle = `rgba(110, 222, 255, ${(1 - sr / 62) * 0.48})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(width * (0.38 - progress * 0.14), 124, 6 + sr, 0, Math.PI * 2)
    ctx.stroke()
    shoal(ctx, width * 0.7 + Math.sin(t * 0.75) * 24, 98, t, -1, size * 0.9, ['', '#0d2147', '#6ec3ff', '#e0f5ff'])
  } else if (biomeId === 'abyss') {
    if (!hasImg) fillWater(ctx, width, ['#120e36', '#0c0926', '#09061a', '#060410'])
    // Rising hydrothermal ember sparks + glowing bioluminescent pixel jellyfish over the 3D basalt trench
    for (let i = 0; i < 4; i++) {
      const vx = Math.round((((i * 0.27 + 0.15 - progress * 0.3) % 1) + 1) % 1 * width)
      for (let e = 0; e < 6; e++) {
        const age = (t * 0.52 + i * 0.21 + e * 0.16) % 1
        const ex = vx + Math.sin(age * 9 + e) * 6
        const ey = 186 - age * 78
        ctx.fillStyle = age < 0.4 ? '#ffca66' : '#ff5828'
        ctx.globalAlpha = alpha * (1 - age) * 0.85
        ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2)
      }
      ctx.globalAlpha = alpha
    }
    for (let i = 0; i < 6; i++) {
      const jx = ((((i * 0.27 + 1.4 - progress * 0.65) % 1) + 1) % 1) * width
      jelly(
        ctx,
        jx,
        72 + 38 * Math.cos(i * 1.9) + Math.sin(t + i) * 6,
        t + i,
        i % 3 === 0 ? 0.95 : 0.55,
        i % 2 === 0 ? '#fa76ff' : '#3ddcff',
      )
    }
  } else if (biomeId === 'arctic') {
    if (!hasImg) fillWater(ctx, width, ['#5ee4ff', '#1c78ad', '#0c3663', '#071c3b'])
    // Sparkling drifting ice-crystal motes layered over the Cycles glacier icebergs
    for (let i = 0; i < 24; i++) {
      const ix = (((i * 73 + t * 12) % width) + width) % width
      const iy = 30 + ((i * 47 + Math.round(Math.sin(t + i) * 6)) % 150)
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#a8f2ff'
      ctx.fillRect(Math.round(ix), Math.round(iy), 2, 2)
    }
  }

  ctx.restore()
}

/** Pre-build the seabed strata offscreen canvas BEFORE animation runs so entering the ocean never stalls! */
export function warmOcean(route: FiberRoute, plan: BiomePlan, width: number) {
  if (!route.ocean || width <= 0 || beds.has(route)) return
  const margin = width * 0.6
  const span = route.ocean.end + margin - (route.ocean.start - margin)
  beds.set(route, sediment(span, plan.sea))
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
  for (let x = left; x < left + width + 6; x += 4) {
    ctx.lineTo(x, waterline + Math.sin(x / 14 + t * 2) * 2 + Math.cos(x / 7 + t * 3))
  }
  ctx.lineTo(left + width + 6, top + 403)
  ctx.clip()

  // Scenic, generous smoothstep crossfade across subsea biomes so players savor each painted seabed!
  const progress = clamp((cameraX - route.ocean.start) / Math.max(1, route.ocean.end - route.ocean.start))
  const seaList = plan.sea.length ? plan.sea : []
  const scaled = seaList.length > 1 ? progress * (seaList.length - 1) : 0
  const idx = Math.min(Math.max(0, seaList.length - 1), Math.floor(scaled))
  const nextIdx = Math.min(Math.max(0, seaList.length - 1), idx + 1)
  const localFrac = scaled - idx
  const blend = idx === nextIdx ? 0 : smoothstep((localFrac - 0.34) / 0.44)

  drawSeaBiomeLayer(ctx, (seaList[idx]?.id ?? 'coral') as SeaBiomeId, art, left, top, width, progress, t, 1)
  if (blend > 0 && nextIdx !== idx) {
    drawSeaBiomeLayer(ctx, seaList[nextIdx].id as SeaBiomeId, art, left, top, width, progress, t, blend)
  }

  // Rising ocean bubbles
  for (let i = 0; i < 44; i++) {
    const x = start + ((i * 127) % span) + Math.sin(i + t * 1.8) * 3
    if (x < left - 5 || x > left + width + 5) continue
    const y = top + 191 - ((i * 59 + t * (11 + (i % 10))) % 181)
    const r = i % 5 === 0 ? 2.1 : 1.1
    ctx.strokeStyle = '#a2f8ff8f'
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#edffffd9'
    ctx.fillRect(x - 1, y - r, 1.5, 1)
  }

  // Multi-biome seabed strata matching each sea zone (2x HiDPI backing canvas)
  let bed = beds.get(route)
  if (!bed) {
    bed = sediment(span, plan.sea)
    beds.set(route, bed)
  }
  ctx.globalAlpha = smoothstep(submersion * 1.8)
  ctx.drawImage(bed, start, top, Math.max(2, Math.ceil(span)), 402)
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
    // Frustum-cull off-screen submarine armor segments for buttery 60fps during boosts!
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
