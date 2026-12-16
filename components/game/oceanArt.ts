import { pelagic } from './pelagic'
import type { FiberRoute } from '@/lib/timeline/fiber'
import { clamp } from '@/lib/timeline/fiber'
import { sediment } from './seabed'

const beds = new WeakMap<FiberRoute, HTMLCanvasElement>()
type Context = CanvasRenderingContext2D
// Little reef fish. Each row is one pixel high, from dorsal fin to belly.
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
function shoal(ctx: Context, x: number, y: number, t: number, sign: number, scale: number) {
  const colors = ['', '#082450', '#ffa533', '#fffabf']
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

export function drawOcean(
  ctx: Context,
  reef: HTMLImageElement | null,
  route: FiberRoute,
  cameraX: number,
  width: number,
  port: number,
  t: number,
) {
  if (!route.ocean) return
  // As the camera reaches the coast the sea rises over the skyline. Keep the
  // seabed at the same height as the land, with no vertical seam at the shore.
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
  if (reef?.complete && reef.naturalWidth) {
    // The distant reef moves slower than the foreground cable.
    const w = Math.max(404, width * 1.12)
    const fraction = (cameraX - start + width / 2) / (span + width)
    ctx.drawImage(reef, left - (w - width) * fraction, top, w, 223)
  } else {
    const sea = ctx.createLinearGradient(0, top, 0, top + 210)
    sea.addColorStop(0, '#36ddd9')
    sea.addColorStop(0.45, '#0366be')
    sea.addColorStop(0.8, '#153783')
    sea.addColorStop(1, '#070d37')
    ctx.fillStyle = sea
    ctx.fillRect(start, top, span, 402)
  }
  const progress = clamp((cameraX - route.ocean.start) / (route.ocean.end - route.ocean.start))
  pelagic(ctx, left, top, width, progress, route.options.area, t)
  // Bubble plumes from vents in the reef.
  for (let i = 0; i < 55; i++) {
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
  const narrow = width < 320
  const size = narrow ? 0.75 : 1
  shoal(
    ctx,
    start + span * (narrow ? 0.42 : 0.3) + Math.sin(t * 0.65) * 30,
    top + (narrow ? 148 : 112),
    t,
    1,
    size,
  )
  shoal(
    ctx,
    start + span * (narrow ? 0.6 : 0.7) + Math.cos(t * 0.68) * 25,
    top + (narrow ? 154 : 132),
    t + 3,
    -1,
    size,
  )
  let bed = beds.get(route)
  if (!bed) {
    bed = sediment(span)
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
