import { districtForBiome, landmarks, skies, type District } from './landmarks'
import { clamp, type FiberRoute } from '@/lib/timeline/fiber'
import type { BiomePlan, LandBiomeId } from '@/lib/biomes'

type Pen = CanvasRenderingContext2D

// Paint crisp pixel-art scenery once per biome. Horizon, mountains, skyline & road scroll at parallax speeds.
function scenery(zone: District, width: number, seedOffset: number) {
  const colors = skies[zone]
  const reach = Math.ceil(Math.max(340, width) * 1.55)
  const hash = zone.split('').reduce((n, c) => n + c.charCodeAt(0), seedOffset * 19)
  let seed = 511 + seedOffset * 13
  function random(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  function layer(rate: number) {
    const c = document.createElement('canvas')
    c.width = Math.ceil(width + reach * 2 * rate + 2)
    c.height = 200
    return c.getContext('2d')!
  }
  function rect(p: Pen, color: string, x: number, y: number, w: number, h: number) {
    p.fillStyle = color
    p.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const sky = layer(0.12)
  const skyWidth = sky.canvas.width
  const twilight = sky.createLinearGradient(0, 0, 0, 190)
  twilight.addColorStop(0, colors[0])
  twilight.addColorStop(0.42, colors[1])
  twilight.addColorStop(0.68, colors[2])
  twilight.addColorStop(0.87, colors[3])
  twilight.addColorStop(1, colors[4])
  sky.fillStyle = twilight
  sky.fillRect(0, 0, sky.canvas.width, 200)
  for (let i = 0; i < skyWidth * 0.34; i++) {
    rect(sky, i % 4 ? '#ffc99a91' : '#fff7db', random(skyWidth), random(120), 1, 1)
  }
  const sunX = reach * 0.12 + width * (seedOffset % 2 ? 0.25 : 0.77)
  const glow = sky.createRadialGradient(sunX, 138, 0, sunX, 138, 82)
  glow.addColorStop(0, zone === 'alpine' ? '#70f5d488' : '#ff782abc')
  glow.addColorStop(1, '#ff600000')
  sky.fillStyle = glow
  sky.fillRect(sunX - 82, 56, 164, 144)
  for (let y = -24; y < 24; y++) {
    const radius = Math.round(Math.sqrt(24 ** 2 - y * y))
    if (y < 1 || y % 4)
      rect(
        sky,
        zone === 'alpine' ? (y < 0 ? '#e3ffff' : '#8ef5de') : y < 0 ? '#fff2ad' : '#ffce72',
        sunX - radius,
        138 + y,
        2 * radius,
        1,
      )
  }
  for (let i = 0; i < skyWidth / 12; i++) {
    const y = 75 + random(75)
    rect(sky, zone === 'alpine' ? '#7df5da2b' : '#ff97752b', random(skyWidth), y, 15 + random(70), 1 + random(2))
  }

  // Layered parallax mountain silhouettes tinted to match each land biome
  const mountainTones =
    zone === 'alpine'
      ? ['#356e80', '#1d445c', '#10253a']
      : zone === 'desert'
        ? ['#8c3f34', '#5c282b', '#331720']
        : zone === 'pagoda'
          ? ['#572b66', '#331d4f', '#1c1236']
          : ['#713e48', '#462d42', '#251f35']
  const mountains = layer(0.29)
  for (let j = 0; j < 3; j++) {
    seed = 1021 + j + hash
    let noise = 0
    for (let x = 0; x < mountains.canvas.width; x += 2) {
      noise = 0.93 * noise + random(3) - 1
      const y =
        136 +
        16 * j +
        noise +
        11 * Math.sin(x / 42 + j * 3) +
        6 * Math.cos(x / 17) +
        4 * Math.sin(x / 10 + j)
      rect(mountains, mountainTones[j], x, y, 2, 200 - y)
    }
  }

  const coast = Math.max(340, width) * 1.2
  const inland = (x: number) => Math.abs(x - reach) / coast
  seed = 2179 + hash
  const town = layer(0.58)
  for (let x = 0; x < town.canvas.width; ) {
    const world = (x - width / 2) / 0.58
    const proximity = inland(world)
    const density =
      clamp(1.15 - 1.9 * proximity) *
      (zone === 'city' || zone === 'pagoda' ? 1 : zone === 'alpine' ? 0.14 : zone === 'desert' ? 0.36 : 0.52)
    const w = 12 + random(30)
    const h = 12 + Math.round((30 + random(85)) * density)
    const y = 192 - h
    if (density > 0) {
      const color = ['#16172a', '#111321', '#212038'][random(3)]
      rect(town, color, x, y, w, h)
      rect(town, zone === 'pagoda' ? '#49255c' : '#3b2a36', x + w - 4, y, 4, h)
      rect(town, color, x + 3, y - 5, w - 9, 6)
      if (w > 22) {
        const mast = 9 + random(23)
        rect(town, '#161627', x + 7, y - mast, 2, mast)
        rect(town, zone === 'pagoda' ? '#3ddcff' : '#ff5020', x + 7, y - mast, 2, 2)
        rect(town, zone === 'pagoda' ? '#ff4fd8' : '#ff7646', x + 1, y + 2, w - 5, 1)
      }
      const winColors =
        zone === 'pagoda'
          ? ['#3ddcff', '#ff5ce1', '#ffd27a', '#7c5cbf', '#434362', '#4a5169']
          : ['#ffc369', '#fa6a27', '#93503a', '#775549', '#434362', '#4a5169']
      for (let ry = y + 7; ry < 190; ry += 6) {
        for (let rx = x + 3; rx < x + w - 6; rx += 5) {
          const c = random(10)
          if (c < 6) rect(town, winColors[c], rx, ry, 3, 2)
        }
      }
    }
    x += w + random(4)
  }
  landmarks(town, zone, width / 2 + reach * 0.58, width)

  // Elevated Shinkansen rail for Tokyo Neon
  if (zone === 'pagoda') {
    rect(town, '#1d1838', 0, 166, town.canvas.width, 4)
    rect(town, '#3ddcff', 0, 166, town.canvas.width, 1)
    for (let px = 14; px < town.canvas.width; px += 46) rect(town, '#15122b', px, 170, 5, 24)
  }

  const road = layer(1)
  function tree(tx: number, ty: number, h: number, c: string) {
    rect(road, c, tx - 1, ty - h, 2, h)
    for (let j = 1; j < h - 4; j += 2) {
      const r = Math.floor(j * 0.19 + (j % 8) * 0.42)
      rect(road, c, tx - r, ty - h + j, 2 * r + 1, 2)
    }
  }
  for (let i = 0; i < 2; i++) {
    seed = 3471 + i + seedOffset
    for (let x = 0; x < road.canvas.width; x += 5 + random(10)) {
      const world = x - width / 2
      const f = inland(world)
      const forest = clamp((f - 0.22) * 2.7)
      const y = 187 + i * 7 + Math.round(5 * Math.sin(x / 61))
      const c = i ? '#0b0d15' : '#171528'
      const h = 8 + random(10) + Math.floor(forest * (12 + random(37)))
      if (zone === 'alpine' || (zone !== 'desert' && forest > 0.08))
        tree(x, y, h + (zone === 'alpine' ? 20 : 0), c)
      rect(road, c, x, y - 6, 20, 30)
    }
  }
  if (zone === 'bay' || zone === 'islands' || zone === 'bridge') {
    for (const cPos of [reach - 1.18 * Math.max(340, width), reach + 1.18 * Math.max(340, width)]) {
      const x = width / 2 + cPos
      for (let j = 0; j < 53; j++) {
        const radius = 5 + Math.floor(j / 11)
        rect(road, Math.floor(j / 12) % 2 ? '#cb492a' : '#ffe2b3', x - radius, 131 + j, radius * 2, 1)
        rect(road, '#120d1c50', x, 131 + j, radius, 1)
      }
      rect(road, '#211824', x - 11, 129, 22, 4)
      rect(road, '#201929', x - 7, 118, 14, 11)
      rect(road, '#ffcf6a', x - 5, 120, 10, 8)
      for (let i = 0; i < 8; i++) rect(road, '#211824', x - i, 110 + i, i * 2 + 1, 1)
      const light = road.createRadialGradient(x, 124, 0, x, 124, 23)
      light.addColorStop(0, '#fff4c4')
      light.addColorStop(1, '#ff841000')
      road.fillStyle = light
      road.fillRect(x - 23, 101, 46, 46)
    }
  }
  rect(road, '#221e25', 0, 184, road.canvas.width, 16)
  rect(road, '#080910', 0, 187, road.canvas.width, 12)
  for (let x = 0; x < road.canvas.width; x += 26)
    rect(road, zone === 'alpine' ? '#8ce8de' : '#d59b62', x, 190, 11, 1)
  for (let x = 22; x < road.canvas.width; x += 118) {
    rect(road, '#0e101b', x, 151, 2, 36)
    rect(road, '#0e101b', x, 150, 13, 2)
    rect(road, zone === 'pagoda' ? '#b8f4ff' : '#ffe3a8', x + 4, 152, 9, 2)
    const beam = road.createLinearGradient(x, 152, x, 189)
    beam.addColorStop(0, zone === 'pagoda' ? '#3ddcff66' : '#ffb54e80')
    beam.addColorStop(1, '#ffad4000')
    road.fillStyle = beam
    road.beginPath()
    road.moveTo(x + 4, 154)
    road.lineTo(x + 13, 154)
    road.lineTo(x + 26, 189)
    road.lineTo(x - 7, 189)
    road.fill()
  }
  rect(road, zone === 'alpine' ? '#63f5d0' : zone === 'pagoda' ? '#ff4fd8' : '#e27939', 0, 197, road.canvas.width, 1)
  rect(road, '#482f22', 0, 198, road.canvas.width, 2)
  return [sky, mountains, town, road].map((p, i) => ({ image: p.canvas, speed: [0.12, 0.29, 0.58, 1][i] }))
}

const panoramas = new WeakMap<FiberRoute, Map<string, ReturnType<typeof scenery>>>()

export function landscape(
  ctx: Pen,
  route: FiberRoute,
  plan: BiomePlan,
  width: number,
  cameraX: number,
  top: number,
  time: number,
  alpha: number,
  activeLand: LandBiomeId,
) {
  if (alpha <= 0) return
  let scenes = panoramas.get(route)
  if (!scenes) {
    scenes = new Map()
    panoramas.set(route, scenes)
  }
  const left = cameraX - width / 2
  ctx.save()
  ctx.translate(left, top)
  const reach = Math.ceil(Math.max(340, width) * 1.55)
  const travel = Math.max(1, route.length - route.startX)
  const rawProgress = clamp((cameraX - route.startX) / travel)

  // Overland runs transition smoothly through every distinct Land Biome in plan.land
  // as Pip crosses each boost leg; submarine runs show departure land then arrival land.
  let fromId: LandBiomeId = activeLand
  let toId: LandBiomeId = activeLand
  let mix = 0

  if (route.ocean) {
    fromId = plan.land[0].id as LandBiomeId
    toId = plan.arrivalLand.id as LandBiomeId
    const t = clamp((rawProgress - 0.30) / 0.40)
    mix = t * t * (3 - 2 * t)
  } else if (plan.land.length > 1) {
    const scaled = rawProgress * plan.land.length
    const idx = Math.min(plan.land.length - 1, Math.floor(scaled))
    const nextIdx = Math.min(plan.land.length - 1, idx + 1)
    fromId = plan.land[idx].id as LandBiomeId
    toId = plan.land[nextIdx].id as LandBiomeId
    const frac = scaled - idx
    const t = idx === nextIdx ? 0 : clamp((frac - 0.54) / 0.46)
    mix = t * t * (3 - 2 * t)
  }

  const drawLayerSet = (biomeId: LandBiomeId, layerAlpha: number, endAnchor: boolean) => {
    if (layerAlpha <= 0.005) return
    const zone = districtForBiome(biomeId)
    const id = `${biomeId}-${route.options.area}`
    let layers = scenes!.get(id)
    if (!layers) {
      layers = scenery(zone, width, route.options.area + biomeId.charCodeAt(0))
      scenes!.set(id, layers)
    }
    ctx.globalAlpha = alpha * layerAlpha
    const anchor = endAnchor ? route.length : route.startX
    const delta = cameraX - anchor
    const view = reach + Math.max(-reach, Math.min(reach, delta % (reach * 1.6)))
    for (const { image, speed } of layers) ctx.drawImage(image, -Math.round(view * speed), 0)
  }

  drawLayerSet(fromId, 1, false)
  if (toId !== fromId && mix > 0) drawLayerSet(toId, mix, Boolean(route.ocean))

  ctx.globalAlpha = alpha
  // Animated Shinkansen bullet train streaking across Tokyo Neon!
  if ((fromId === 'neon' && mix < 0.7) || (toId === 'neon' && mix > 0.3)) {
    const tx = Math.round(((time * 175 - cameraX * 0.58) % (width + 180) + (width + 180)) % (width + 180)) - 90
    ctx.fillStyle = '#e8f4ff'
    ctx.fillRect(tx, 160, 62, 6)
    ctx.fillStyle = '#3ddcff'
    ctx.fillRect(tx + 2, 162, 58, 2)
    ctx.fillStyle = '#ff4fd8'
    ctx.fillRect(tx + 56, 161, 6, 4)
  }

  // Small highway cars above the buried fibre conduit
  for (let i = 0; i < 4; i++) {
    const sign = i % 2 ? 1 : -1
    const x =
      Math.round((((i * 213 + time * sign * 41 - cameraX - route.worldOffset) % 810) + 810) % 810) - 20
    const y = sign > 0 ? 187 : 194
    ctx.fillStyle = '#3a3542'
    ctx.fillRect(x, y - 5, 17, 5)
    ctx.fillRect(x + 4, y - 8, 9, 3)
    ctx.fillStyle = '#f34016'
    ctx.fillRect(x + (sign > 0 ? 0 : 15), y - 4, 2, 2)
    ctx.fillStyle = '#ffdfa8'
    ctx.fillRect(x + (sign > 0 ? 15 : 0), y - 4, 2, 2)
  }
  ctx.restore()
}
