import type { FiberRoute } from '@/lib/timeline/fiber'
import { clamp } from '@/lib/timeline/fiber'
import type { BiomePlan, SeaBiomeId } from '@/lib/biomes'
import { sediment } from './seabed'

const beds = new WeakMap<FiberRoute, HTMLCanvasElement>()
type Context = CanvasRenderingContext2D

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

function sunbeams(p: Context, width: number, t: number, color: string) {
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.18) * width) / 5 + Math.sin(i + t * 0.45) * 9
    p.fillStyle = color
    p.beginPath()
    p.moveTo(x, -8)
    p.lineTo(x + 17, -8)
    p.lineTo(x - 62, 165)
    p.lineTo(x - 112, 168)
    p.fill()
  }
}

function silhouettes(p: Context, width: number, scroll: number, back: string, front: string) {
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < width; x += 3) {
      const z = x + Math.round(scroll * (i + 1) * width * 0.73)
      const h = 28 + Math.sin(z / 27) * 12 + Math.sin(z / 15) * 10 + Math.sin(z / 9) * 4
      p.fillStyle = i ? front : back
      p.fillRect(x, Math.round(169 + 25 * i - h * 0.8), 3, 90)
    }
  }
}

/** Paint a single subsea biome backdrop + animated marine life into [left, top, width, 215] */
function drawSeaBiomeLayer(
  ctx: Context,
  biomeId: SeaBiomeId,
  reef: HTMLImageElement | null,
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

  if (biomeId === 'coral') {
    if (reef?.complete && reef.naturalWidth) {
      const w = Math.max(404, width * 1.15)
      ctx.drawImage(reef, -(w - width) * progress, 0, w, 223)
    } else {
      fillWater(ctx, width, ['#36ddd9', '#0366be', '#153783', '#070d37'])
      sunbeams(ctx, width, t, '#9ff9ff24')
      silhouettes(ctx, width, progress, '#104987', '#082052')
    }
    const narrow = width < 320
    const size = narrow ? 0.75 : 1
    shoal(ctx, width * (narrow ? 0.35 : 0.25) + Math.sin(t * 0.65) * 28, narrow ? 138 : 104, t, 1, size)
    shoal(ctx, width * (narrow ? 0.68 : 0.76) + Math.cos(t * 0.68) * 24, narrow ? 148 : 124, t + 3, -1, size)
  } else if (biomeId === 'kelp') {
    fillWater(ctx, width, ['#33cfb4', '#0b827d', '#063e54', '#071d34'])
    sunbeams(ctx, width, t, '#9effe820')
    silhouettes(ctx, width, progress, '#0c4f57', '#062633')
    // Multi-layered lush swaying pixel kelp stalks + glowing fronds
    for (let i = 0; i < width / 11; i++) {
      const x = ((i * 113 + width * (2 - progress * 1.7)) % width + width) % width
      const h = 44 + 42 * (1 + Math.sin(i * 32))
      for (let j = 0; j < h; j += 2) {
        const a = Math.round(x + 6 * Math.sin(j / 14 + t * 1.1 + i))
        ctx.fillStyle = i % 3 ? '#0a514b' : '#16765a'
        ctx.fillRect(a, 205 - j, 3, 2)
        if (j % 10 === 0) {
          const side = j % 20 ? 1 : -1
          for (let b = 0; b < 9; b++) {
            ctx.fillStyle = b > 5 ? '#7ef08b' : '#329c68'
            ctx.fillRect(a + b * side, 205 - j - b, 3, 3)
          }
        }
      }
    }
    mantaRay(ctx, width * (0.76 - progress * 0.38), 84 + Math.sin(t) * 12, t)
  } else if (biomeId === 'wreck') {
    fillWater(ctx, width, ['#1b4d8c', '#0d2b5e', '#0a193d', '#070c24'])
    sunbeams(ctx, width, t, '#9cd9ff16')
    silhouettes(ctx, width, progress, '#112c59', '#091836')
    // Sunken pixel cargo vessel hull + broken mast + anchor chain + eerie porthole glow
    const shipX = Math.round(width * (0.64 - progress * 0.35))
    ctx.save()
    ctx.translate(shipX, 154)
    ctx.rotate(-0.14)
    // Main hull plates
    ctx.fillStyle = '#1b263b'
    ctx.fillRect(-72, -16, 144, 42)
    ctx.fillStyle = '#2d3b54'
    ctx.fillRect(-68, -14, 136, 10)
    ctx.fillStyle = '#6e453b'
    ctx.fillRect(-66, 10, 132, 12)
    // Superstructure bridge
    ctx.fillStyle = '#162033'
    ctx.fillRect(14, -42, 42, 26)
    ctx.fillStyle = '#2a3952'
    ctx.fillRect(18, -38, 34, 8)
    // Glowing eerie cyan portholes
    for (let px = -52; px <= 44; px += 16) {
      ctx.fillStyle = '#4be3ff'
      ctx.fillRect(px, -8, 5, 4)
      ctx.fillStyle = '#d9fcff'
      ctx.fillRect(px + 1, -7, 2, 2)
    }
    // Broken crane mast & dangling pixel chain
    ctx.fillStyle = '#253147'
    ctx.fillRect(-34, -68, 4, 52)
    ctx.fillRect(-34, -56, 28, 3)
    for (let cy = -52; cy < 18; cy += 6) {
      ctx.fillStyle = '#4b5c78'
      ctx.fillRect(-10 + Math.round(Math.sin(t * 2 + cy * 0.1) * 2), cy, 2, 4)
    }
    // Expanding subtle sonar ring from the wreck
    const sr = ((t * 0.55) % 1) * 58
    ctx.strokeStyle = `rgba(99, 212, 255, ${(1 - sr / 58) * 0.45})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(28, -28, 6 + sr, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    // Silver-blue schooling fish around the wreck
    shoal(ctx, width * 0.24 + Math.sin(t * 0.8) * 24, 96, t, 1, 0.9, ['', '#0d2147', '#6ec3ff', '#e0f5ff'])
  } else if (biomeId === 'abyss') {
    fillWater(ctx, width, ['#120e36', '#0c0926', '#09061a', '#060410'])
    silhouettes(ctx, width, progress, '#1a1138', '#0d081f')
    // Jagged volcanic hydrothermal chimneys + glowing ember plumes
    for (let i = 0; i < 4; i++) {
      const vx = Math.round(((i * 0.28 + 0.14 - progress * 0.35 + 2) % 1) * width)
      const vh = 38 + (i % 2) * 18
      for (let j = 0; j < vh; j += 2) {
        const half = 4 + Math.floor((j * 11) / vh)
        ctx.fillStyle = j < 6 ? '#3a1a2b' : '#180f24'
        ctx.fillRect(vx - half, 202 - vh + j, half * 2, 2)
        if (j < 10) {
          ctx.fillStyle = '#ff6a33'
          ctx.fillRect(vx - 3, 202 - vh + j, 6, 2)
        }
      }
      // Rising glowing ember wisps from each chimney
      for (let e = 0; e < 7; e++) {
        const age = (t * 0.55 + i * 0.21 + e * 0.14) % 1
        const ex = vx + Math.sin(age * 9 + e) * 6
        const ey = 200 - vh - age * 76
        ctx.fillStyle = age < 0.4 ? '#ffca66' : '#ff5828'
        ctx.globalAlpha = alpha * (1 - age) * 0.85
        ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2)
      }
      ctx.globalAlpha = alpha
    }
    // Glowing bioluminescent purple & cyan jellyfish drifting in the deep trench
    for (let i = 0; i < 7; i++) {
      const jx = (((i * 0.27 + 1.4 - progress * 0.65) % 1) + 1) % 1 * width
      jelly(
        ctx,
        jx,
        74 + 42 * Math.cos(i * 1.9) + Math.sin(t + i) * 6,
        t + i,
        i % 3 === 0 ? 1 : 0.58,
        i % 2 === 0 ? '#fa76ff' : '#3ddcff',
      )
    }
  } else if (biomeId === 'arctic') {
    fillWater(ctx, width, ['#5ee4ff', '#1c78ad', '#0c3663', '#071c3b'])
    sunbeams(ctx, width, t, '#d6fbff28')
    silhouettes(ctx, width, progress, '#164d7d', '#0b2b4d')
    // Hanging translucent pixel-art submerged icebergs along the frozen ceiling
    for (let i = 0; i < 5; i++) {
      const bx = Math.round((((i * 0.24 + 0.08 - progress * 0.42) % 1) + 1) % 1 * width)
      const bh = 42 + (i % 3) * 18
      const bw = 34 + (i % 2) * 18
      for (let j = 0; j < bh; j += 2) {
        const half = Math.max(2, Math.round(((bh - j) * bw) / (2 * bh)))
        ctx.fillStyle = j < 12 ? '#e8fdff' : '#7ae3ff'
        ctx.fillRect(bx - half, j, half * 2, 2)
        ctx.fillStyle = '#38a1d4'
        ctx.fillRect(bx + 2, j, Math.max(1, half - 2), 2)
      }
    }
    // Drifting shimmering ice-crystal motes
    for (let i = 0; i < 24; i++) {
      const ix = (((i * 73 + t * 12) % width) + width) % width
      const iy = 32 + ((i * 47 + Math.round(Math.sin(t + i) * 6)) % 150)
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#a8f2ff'
      ctx.fillRect(Math.round(ix), Math.round(iy), 2, 2)
    }
  }

  ctx.restore()
}

export function drawOcean(
  ctx: Context,
  reef: HTMLImageElement | null,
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
  const transition = Math.min(160, Math.max(width, 340) * 0.28)
  const coastDistance = Math.min(cameraX - route.ocean.start, route.ocean.end - cameraX)
  const submersion = clamp(0.78 + coastDistance / transition)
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

  // Smoothly step through every unique Sea Biome in plan.sea as Pip crosses the ocean!
  const progress = clamp((cameraX - route.ocean.start) / Math.max(1, route.ocean.end - route.ocean.start))
  const seaList = plan.sea.length ? plan.sea : []
  const scaled = progress * seaList.length
  const idx = Math.min(seaList.length - 1, Math.floor(scaled))
  const nextIdx = Math.min(seaList.length - 1, idx + 1)
  const localFrac = scaled - idx
  const blend = idx === nextIdx ? 0 : clamp((localFrac - 0.72) / 0.28)

  drawSeaBiomeLayer(ctx, (seaList[idx]?.id ?? 'coral') as SeaBiomeId, reef, left, top, width, progress, t, 1)
  if (blend > 0 && nextIdx !== idx) {
    drawSeaBiomeLayer(
      ctx,
      seaList[nextIdx].id as SeaBiomeId,
      reef,
      left,
      top,
      width,
      progress,
      t,
      blend,
    )
  }

  // Rising ocean bubbles
  for (let i = 0; i < 48; i++) {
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

  // Multi-biome seabed strata matching each sea zone
  let bed = beds.get(route)
  if (!bed) {
    bed = sediment(span, plan.sea)
    beds.set(route, bed)
  }
  ctx.globalAlpha = clamp(submersion * 2)
  ctx.drawImage(bed, start, top)
  ctx.fillStyle = '#99f2ff'
  ctx.fillRect(left, waterline - 4, width, 8)
  ctx.restore()
}

export function cableArmor(ctx: Context, route: FiberRoute, d: number, color: string) {
  if (!route.ocean) return
  const a = route.distances[3],
    b = route.distances[route.points.length - (route.staysBelow ? 2 : 4)]
  for (let i = 0; i <= b - a; i += 24) {
    const at = a + i,
      p = route.sample(at),
      ahead = route.sample(at + 2)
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
