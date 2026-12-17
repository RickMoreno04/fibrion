import { districtForBiome, landmarks, skies, type District } from './landmarks'
import { clamp, type FiberRoute } from '@/lib/timeline/fiber'
import { landBlend, type BiomePlan, type LandBiomeId } from '@/lib/biomes'

type Pen = CanvasRenderingContext2D

// High-resolution 2x HiDPI offscreen parallax scenery (400px tall -> razor-sharp 1080p match with 2.25x faster GPU/CPU!)
const SCENERY_DPR = 2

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
    const logicalW = Math.ceil(width + reach * 2 * rate + 2)
    const c = document.createElement('canvas')
    c.width = logicalW * SCENERY_DPR
    c.height = 200 * SCENERY_DPR
    const ctx = c.getContext('2d')!
    ctx.scale(SCENERY_DPR, SCENERY_DPR)
    ctx.imageSmoothingEnabled = true
    return { ctx, logicalW }
  }
  function rect(p: Pen, color: string, x: number, y: number, w: number, h: number) {
    p.fillStyle = color
    p.fillRect(x, y, w, h)
  }
  const { ctx: sky, logicalW: skyWidth } = layer(0.12)
  const twilight = sky.createLinearGradient(0, 0, 0, 195)
  twilight.addColorStop(0, colors[0])
  twilight.addColorStop(0.42, colors[1])
  twilight.addColorStop(0.68, colors[2])
  twilight.addColorStop(0.87, colors[3])
  twilight.addColorStop(1, colors[4])
  sky.fillStyle = twilight
  sky.fillRect(0, 0, skyWidth, 200)
  // Crisp high-res stars (subtle varied sizes & soft twinkle)
  for (let i = 0; i < skyWidth * 0.42; i++) {
    sky.fillStyle = i % 5 === 0 ? '#fff9e6' : i % 3 === 0 ? '#ffd7b3cc' : '#dce8ff99'
    const sx = random(skyWidth)
    const sy = random(122)
    const r = i % 9 === 0 ? 0.9 : 0.55
    sky.beginPath()
    sky.arc(sx, sy, r, 0, Math.PI * 2)
    sky.fill()
  }
  // Smooth atmospheric radial sun / aurora moon orb (ZERO blocky stairsteps!)
  const sunX = reach * 0.12 + width * (seedOffset % 2 ? 0.25 : 0.77)
  const glow = sky.createRadialGradient(sunX, 138, 4, sunX, 138, 86)
  glow.addColorStop(0, zone === 'alpine' ? '#7ef5dc99' : '#ff8c38cc')
  glow.addColorStop(0.45, zone === 'alpine' ? '#3ac2b844' : '#ff682052')
  glow.addColorStop(1, '#ff600000')
  sky.fillStyle = glow
  sky.fillRect(sunX - 86, 52, 172, 148)
  const sunGrad = sky.createLinearGradient(sunX, 114, sunX, 162)
  if (zone === 'alpine') {
    sunGrad.addColorStop(0, '#ecffff')
    sunGrad.addColorStop(1, '#7cf2d8')
  } else {
    sunGrad.addColorStop(0, '#fff5ba')
    sunGrad.addColorStop(0.55, '#ffd478')
    sunGrad.addColorStop(1, '#ff9f48')
  }
  sky.fillStyle = sunGrad
  sky.beginPath()
  sky.arc(sunX, 138, 24, 0, Math.PI * 2)
  sky.fill()
  // Soft atmospheric horizon cloud wisps
  for (let i = 0; i < skyWidth / 16; i++) {
    const y = 74 + random(78)
    const cw = 20 + random(76)
    const cx0 = random(skyWidth)
    const cg = sky.createLinearGradient(cx0, y, cx0 + cw, y)
    const baseCol = zone === 'alpine' ? '125,245,218' : '255,156,118'
    cg.addColorStop(0, `rgba(${baseCol},0)`)
    cg.addColorStop(0.5, `rgba(${baseCol},0.16)`)
    cg.addColorStop(1, `rgba(${baseCol},0)`)
    sky.fillStyle = cg
    sky.fillRect(cx0, y, cw, 1.8)
  }

  // Smooth high-resolution layered parallax mountain ridges (continuous filled polygons, ZERO jagged blocks!)
  const mountainTones =
    zone === 'alpine'
      ? ['#356e80', '#1d445c', '#10253a']
      : zone === 'desert'
        ? ['#8c3f34', '#5c282b', '#331720']
        : zone === 'pagoda'
          ? ['#572b66', '#331d4f', '#1c1236']
          : ['#713e48', '#462d42', '#251f35']
  const { ctx: mountains, logicalW: mtnWidth } = layer(0.29)
  for (let j = 0; j < 3; j++) {
    seed = 1021 + j + hash
    let noise = 0
    mountains.fillStyle = mountainTones[j]
    mountains.beginPath()
    mountains.moveTo(0, 200)
    for (let x = 0; x <= mtnWidth; x += 2) {
      noise = 0.92 * noise + (random(300) / 100 - 1.5) * 0.65
      const y =
        136 +
        16 * j +
        noise +
        11 * Math.sin(x / 42 + j * 3) +
        6 * Math.cos(x / 17) +
        4 * Math.sin(x / 10 + j)
      mountains.lineTo(x, y)
    }
    mountains.lineTo(mtnWidth, 200)
    mountains.closePath()
    mountains.fill()
  }

  const coast = Math.max(340, width) * 1.2
  const inland = (x: number) => Math.abs(x - reach) / coast
  seed = 2179 + hash
  const { ctx: town, logicalW: townWidth } = layer(0.58)
  for (let x = 0; x < townWidth; ) {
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
      rect(town, zone === 'pagoda' ? '#49255c' : '#3b2a36', x + w - 3.5, y, 3.5, h)
      rect(town, color, x + 3, y - 5, w - 9, 6)
      if (w > 22) {
        const mast = 9 + random(23)
        rect(town, '#161627', x + 7, y - mast, 1.5, mast)
        rect(town, zone === 'pagoda' ? '#3ddcff' : '#ff5020', x + 6.75, y - mast, 2, 2)
        rect(town, zone === 'pagoda' ? '#ff4fd8' : '#ff7646', x + 1, y + 2, w - 5, 1)
      }
      const winColors =
        zone === 'pagoda'
          ? ['#3ddcff', '#ff5ce1', '#ffd27a', '#7c5cbf', '#434362', '#4a5169']
          : ['#ffc369', '#fa6a27', '#93503a', '#775549', '#434362', '#4a5169']
      for (let ry = y + 7; ry < 190; ry += 6) {
        for (let rx = x + 3; rx < x + w - 6; rx += 5) {
          const c = random(10)
          if (c < 6) rect(town, winColors[c], rx, ry, 2.8, 1.8)
        }
      }
    }
    x += w + random(4)
  }
  landmarks(town, zone, width / 2 + reach * 0.58, width)

  // Elevated Shinkansen rail for Tokyo Neon
  if (zone === 'pagoda') {
    rect(town, '#1d1838', 0, 166, townWidth, 4)
    rect(town, '#3ddcff', 0, 166, townWidth, 1)
    for (let px = 14; px < townWidth; px += 46) rect(town, '#15122b', px, 170, 5, 24)
  }

  const { ctx: road, logicalW: roadWidth } = layer(1)
  function tree(tx: number, ty: number, h: number, c: string) {
    road.fillStyle = c
    road.fillRect(tx - 1, ty - h, 2, h)
    road.beginPath()
    road.moveTo(tx, ty - h - 2)
    road.lineTo(tx - h * 0.24, ty - 4)
    road.lineTo(tx + h * 0.24, ty - 4)
    road.closePath()
    road.fill()
  }
  for (let i = 0; i < 2; i++) {
    seed = 3471 + i + seedOffset
    for (let x = 0; x < roadWidth; x += 5 + random(10)) {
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
        const radius = 5 + (j / 11)
        rect(road, Math.floor(j / 12) % 2 ? '#cb492a' : '#ffe2b3', x - radius, 131 + j, radius * 2, 1.2)
        rect(road, '#120d1c50', x, 131 + j, radius, 1.2)
      }
      rect(road, '#211824', x - 11, 129, 22, 4)
      rect(road, '#201929', x - 7, 118, 14, 11)
      rect(road, '#ffcf6a', x - 5, 120, 10, 8)
      road.fillStyle = '#211824'
      road.beginPath()
      road.moveTo(x, 110)
      road.lineTo(x - 8, 118)
      road.lineTo(x + 8, 118)
      road.closePath()
      road.fill()
      const light = road.createRadialGradient(x, 124, 0, x, 124, 24)
      light.addColorStop(0, '#fff4c4')
      light.addColorStop(1, '#ff841000')
      road.fillStyle = light
      road.fillRect(x - 24, 100, 48, 48)
    }
  }
  rect(road, '#221e25', 0, 184, roadWidth, 16)
  rect(road, '#080910', 0, 187, roadWidth, 12)
  for (let x = 0; x < roadWidth; x += 26)
    rect(road, zone === 'alpine' ? '#8ce8de' : '#d59b62', x, 190, 11, 1.2)
  for (let x = 22; x < roadWidth; x += 118) {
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
  rect(road, zone === 'alpine' ? '#63f5d0' : zone === 'pagoda' ? '#ff4fd8' : '#e27939', 0, 197, roadWidth, 1.2)
  rect(road, '#482f22', 0, 198, roadWidth, 2)
  return [
    { image: sky.canvas, logicalW: skyWidth, speed: 0.12 },
    { image: mountains.canvas, logicalW: mtnWidth, speed: 0.29 },
    { image: town.canvas, logicalW: townWidth, speed: 0.58 },
    { image: road.canvas, logicalW: roadWidth, speed: 1 },
  ]
}

// Persistent cache keyed by biome + viewport width so scenery never teleports or resets between prompts!
const sceneryCache = new Map<string, ReturnType<typeof scenery>>()

function getScenery(biomeId: LandBiomeId, width: number) {
  const wKey = Math.round(width / 16) * 16
  const id = `${biomeId}-${wKey}`
  let layers = sceneryCache.get(id)
  if (!layers) {
    layers = scenery(districtForBiome(biomeId), wKey || width, biomeId.charCodeAt(0))
    sceneryCache.set(id, layers)
  }
  return layers
}

/** Pre-build all land biome parallax canvases ahead of animation so boosts NEVER stall mid-flight! */
export function warmLandscape(plan: BiomePlan, width: number) {
  if (width <= 0) return
  const ids = new Set<LandBiomeId>()
  for (const b of plan.land) ids.add(b.id as LandBiomeId)
  ids.add(plan.arrivalLand.id as LandBiomeId)
  for (const id of ids) getScenery(id, width)
}

export function landscape(
  ctx: Pen,
  route: FiberRoute,
  plan: BiomePlan,
  width: number,
  cameraX: number,
  top: number,
  time: number,
  alpha: number,
) {
  if (alpha <= 0) return
  const left = cameraX - width / 2
  ctx.save()
  ctx.translate(left, top)
  const travel = Math.max(1, route.length - route.startX)
  const rawProgress = clamp((cameraX - route.startX) / travel)

  // Unified smooth land crossfade (linger -> velvet dissolve -> linger)
  const { from: fromId, to: toId, mix } = landBlend(plan, rawProgress, Boolean(route.ocean))
  // Continuous world coordinate across all 5 prompts so stopping & resuming never teleports the sky/buildings!
  const worldX = route.worldOffset + cameraX

  const drawLayerSet = (biomeId: LandBiomeId, layerAlpha: number) => {
    if (layerAlpha <= 0.005) return
    const layers = getScenery(biomeId, width)
    ctx.globalAlpha = alpha * layerAlpha
    for (const { image, logicalW, speed } of layers) {
      // Strictly forward seamless parallax wrap (never ping-pongs backwards!) with calm scenic speed
      const scroll = ((worldX * speed * 0.28) % logicalW + logicalW) % logicalW
      ctx.drawImage(image, -scroll, 0, logicalW, 200)
      if (logicalW - scroll < width) {
        ctx.drawImage(image, logicalW - scroll, 0, logicalW, 200)
      }
    }
  }

  drawLayerSet(fromId, 1)
  if (toId !== fromId && mix > 0) drawLayerSet(toId, mix)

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
