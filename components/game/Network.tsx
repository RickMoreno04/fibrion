'use client'
import { hallStyle, type Place } from '@/lib/journey'
import { useEffect, useRef, type CSSProperties } from 'react'
import { fiberRoute } from '@/lib/timeline/fiber'
import { boostCount } from '@/lib/timeline/run'
import type { Stage } from '@/lib/timeline/stage'
import { type Outcome } from '@/lib/tiers'
import { BIOMES, planBiomes, type BiomeSpec, type LandBiomeId, type SeaBiomeId } from '@/lib/biomes'
import { bedrockPatterns, drawNetwork } from './fiberArt'
import { warmLandscape } from './landscape'
import { getSeaArtMap, warmOcean, type SeaArtMap } from './oceanArt'
import { createHd2dCompositor, type Hd2dCompositor } from './Hd2dCompositor'

type Props = {
  origin: Place
  destination: Place
  first: boolean
  last: boolean
  meters: number
  offset: number
  area: number
  waiting: boolean
  submarine: boolean
  stage: Stage
  tier: Outcome
  reduced: boolean
  moving: boolean
  dropped?: boolean
  ready: () => void
  onBiomeChange?: (biome: BiomeSpec) => void
}

export default function Network({
  origin,
  destination,
  first,
  last: finish,
  meters,
  offset: distance,
  area,
  waiting,
  submarine,
  stage,
  tier,
  reduced,
  moving,
  dropped = false,
  ready,
  onBiomeChange,
}: Props) {
  const counter = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const site = useRef<HTMLDivElement>(null)
  const offscreenRef = useRef<HTMLCanvasElement | null>(null)
  const compositorRef = useRef<Hd2dCompositor | null>(null)
  const lastLandRef = useRef<LandBiomeId>('canopy')
  const lastSeaRef = useRef<SeaBiomeId | undefined>(undefined)
  const biomeCallbackRef = useRef(onBiomeChange)
  useEffect(() => {
    biomeCallbackRef.current = onBiomeChange
  }, [onBiomeChange])

  // Initialize one persistent Three.js HD-2D WebGL compositor per Network mount
  useEffect(() => {
    const display = canvas.current
    if (!display) return
    const offscreen = document.createElement('canvas')
    const comp = createHd2dCompositor(display, offscreen)
    offscreenRef.current = comp ? offscreen : null
    compositorRef.current = comp
    return () => {
      comp?.dispose()
      compositorRef.current = null
      offscreenRef.current = null
    }
  }, [])

  useEffect(() => {
    const image = new Image()
    const portrait = window.matchMedia('(max-aspect-ratio: 4/5)')
    image.onload = image.onerror = ready
    image.src = '/art/' + origin.hall + (portrait.matches ? '-mobile' : '') + '.webp'
    return () => {
      image.onload = image.onerror = null
    }
  }, [ready, origin.hall])

  useEffect(() => {
    const layer = canvas.current!,
      surface = site.current!,
      label = counter.current!
    const drawTarget = offscreenRef.current ?? layer
    const ctx = drawTarget.getContext('2d')
    if (!ctx) return
    const seaArt: SeaArtMap = submarine && !reduced ? getSeaArtMap() : {}
    const patterns = bedrockPatterns(ctx)
    // Only reset back to Singapore Canopy when genuinely back on the starting pad before Prompt 1!
    // Never wipe lastLandRef during underground waiting pauses between prompts 1 -> 2 -> 3 -> 4 -> 5.
    if (first && !waiting && !moving && !dropped) {
      lastLandRef.current = 'canopy'
      lastSeaRef.current = undefined
    }
    // Always preserve exact biome continuity across pauses (waiting), wrong answers (tier 0),
    // and resumes (startLand = lastLandRef) so the background never snaps when stopping or starting!
    const plan =
      waiting || (tier === 0 && moving)
        ? {
            land: [BIOMES[lastLandRef.current]],
            sea: [],
            arrivalLand: BIOMES[lastLandRef.current],
          }
        : planBiomes({
            origin: origin.code,
            destination: destination.code,
            submarine,
            area,
            boosts: boostCount(tier),
            meters,
            startLand: first ? undefined : lastLandRef.current,
            startSea: first ? undefined : lastSeaRef.current,
          })

    let width = 0,
      port = 0,
      ground = 0,
      scale = 0,
      route: ReturnType<typeof fiberRoute>
    let frame = 0,
      last = -Infinity,
      prevTime = performance.now(),
      lastBoost = 0,
      impulse = 0,
      lastBiomeId = ''

    const draw = (now: number) => {
      if (!reduced || (moving && !waiting && stage.arrival < 0)) frame = requestAnimationFrame(draw)
      if (!moving && now - last < 60) return
      const dt = Math.min(0.1, Math.max(0.001, (now - prevTime) / 1000))
      prevTime = now
      last = now

      const p = waiting ? 1 : moving ? stage.progress : 0
      ctx.clearRect(0, 0, width, 400)
      const view = drawNetwork(
        ctx,
        patterns,
        seaArt,
        route,
        plan,
        tier,
        p,
        waiting ? 3.5 : stage.arrival,
        reduced ? 0 : now / 1000,
        width,
        port,
        ground,
        moving,
        reduced,
        dropped,
      )
      if (moving && view.biome.medium === 'land') {
        lastLandRef.current = view.biome.id as LandBiomeId
      } else if (moving && view.biome.medium === 'submarine') {
        lastSeaRef.current = view.biome.id as SeaBiomeId
      }

      // Kinetic boost impulse for Three.js HD-2D camera zoom & light flare
      if (moving && view.boost > lastBoost && !reduced) impulse = 1
      lastBoost = moving ? view.boost : 0
      impulse *= Math.exp(-dt * 4.2)

      // Composite through Three.js HD-2D WebGL shader (dynamic Pip light + selective neon bloom + caustics)
      const comp = compositorRef.current
      if (comp && width > 0) {
        comp.render({
          pipU: Math.max(0, Math.min(1, view.packetX / width)),
          pipV: Math.max(0, Math.min(1, 1 - view.packetY / 400)),
          tone: view.tone,
          time: reduced ? 0 : now / 1000,
          atSea: view.atSea,
          moving,
          boost: view.boost,
          impulse: reduced ? 0 : impulse,
        })
      }

      const offset = view.receiving ? route.length : 0
      surface.style.transform =
        'translate3d(' +
        Math.round((offset - view.cameraX) * scale) +
        'px,' +
        Math.round(-view.cameraY * scale) +
        'px,0)'
      surface.classList.toggle('receiving', view.receiving)
      const segment =
        view.paused || waiting
          ? 'paused'
          : !moving
            ? 'idle'
            : stage.arrival >= 0
              ? finish
                ? 'delivered'
                : tier
                  ? 'paused'
                  : 'dropped'
              : view.crossing
                ? 'crossing'
                : view.receiving
                  ? 'ascending'
                  : 'descending'
      const medium = view.atSea ? 'submarine' : 'land'
      if (layer.dataset.medium !== medium) layer.dataset.medium = medium
      if (layer.dataset.segment !== segment) layer.dataset.segment = segment
      if (layer.dataset.biome !== view.biome.id) layer.dataset.biome = view.biome.id
      if (view.biome.id !== lastBiomeId) {
        lastBiomeId = view.biome.id
        biomeCallbackRef.current?.(view.biome)
      }

      // The counter follows Pip, including across the underground pause.
      const visible =
        moving && (tier > 0 || meters > 0) && (view.crossing || (view.receiving && stage.arrival < 0))
      label.hidden = !visible
      if (visible) {
        const text = view.meters + ' m'
        if (label.textContent !== text) label.textContent = text
        label.style.left = Math.round(view.packetX * scale) + 'px'
        label.style.top = Math.round((view.packetY - 29) * scale) + 'px'
      }
      if (moving && stage.arrival >= 0) {
        const anchor = document.querySelector<HTMLElement>('.ui .anchor:has(.stem)')
        if (anchor)
          anchor.style.transform =
            'translate(' + view.packetX * scale + 'px,' + view.packetY * scale + 'px)'
      }
    }

    function resize() {
      cancelAnimationFrame(frame)
      const w = layer.clientWidth,
        h = layer.clientHeight
      if (!w || !h) return
      scale = h / 400
      width = w / scale
      ground = 400
      port = 260
      route = fiberRoute(width, tier, submarine, {
        first,
        last: finish,
        offset: distance,
        meters,
        origin: origin.code,
        destination: destination.code,
        area,
      })
      // Render at crisp Full-HD (up to ~1920x1040) so skies, landmarks & subsea stay razor-sharp while keeping WebGL texImage2D silky 60fps!
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const renderScale = Math.max(2, Math.min(2.6, (h * dpr) / 400))
      const pxW = Math.round(width * renderScale)
      const pxH = Math.round(400 * renderScale)
      drawTarget.width = pxW
      drawTarget.height = pxH
      compositorRef.current?.resize(pxW, pxH)
      ctx!.setTransform(renderScale, 0, 0, renderScale, 0, 0)
      ctx!.imageSmoothingEnabled = true
      ctx!.imageSmoothingQuality = 'high'
      // Pre-warm all overland parallax layers & crisp 2x seabed tiles BEFORE animation starts (zero mid-boost stutter!)
      warmLandscape(plan, width)
      if (submarine && !reduced) warmOcean(route, plan)
      last = -Infinity
      draw(performance.now())
    }
    const observer = new ResizeObserver(resize)
    observer.observe(layer)
    resize()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [
    stage,
    reduced,
    tier,
    moving,
    submarine,
    first,
    finish,
    distance,
    meters,
    origin.code,
    destination.code,
    area,
    waiting,
    dropped,
  ])

  return (
    <div className="network" aria-hidden style={hallStyle(origin, destination) as CSSProperties}>
      <div className="surface" ref={site}>
        <div className="facility origin" data-center={origin.cc} data-region={origin.code}>
          {origin.cc}
        </div>
        {moving && destination && (
          <div className="facility destination" data-center={destination.cc} data-region={destination.code}>
            {destination.code}
          </div>
        )}
      </div>
      <canvas ref={canvas} className="fiber" />
      <div hidden ref={counter} className="run-meter" />
    </div>
  )
}
