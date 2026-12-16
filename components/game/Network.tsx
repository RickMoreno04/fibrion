import { hallStyle, type Place } from '@/lib/journey'
import { useEffect, useRef, type CSSProperties } from 'react'
import { fiberRoute } from '@/lib/timeline/fiber'
import type { Stage } from '@/lib/timeline/stage'
import { type Outcome } from '@/lib/tiers'
import { bedrock, drawNetwork } from './fiberArt'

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
  ready: () => void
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
  ready,
}: Props) {
  const counter = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const site = useRef<HTMLDivElement>(null)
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
    const ctx = layer.getContext('2d')
    if (!ctx) return
    const reef = submarine && !reduced ? new Image() : null
    if (reef) reef.src = '/art/reef.webp'
    const pattern = ctx.createPattern(bedrock(), 'repeat')!
    let width = 0,
      port = 0,
      ground = 0,
      scale = 0,
      route: ReturnType<typeof fiberRoute>
    let frame = 0,
      last = -Infinity
    const draw = (now: number) => {
      if (!reduced || (moving && !waiting && stage.arrival < 0)) frame = requestAnimationFrame(draw)
      if (!moving && now - last < 60) return
      last = now
      const p = waiting ? 1 : moving ? stage.progress : 0
      ctx.clearRect(0, 0, width, 400)
      const view = drawNetwork(
        ctx,
        pattern,
        reef,
        route,
        tier,
        p,
        waiting ? 3.5 : stage.arrival,
        reduced ? 0 : now / 1000,
        width,
        port,
        ground,
        moving,
        reduced,
      )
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
      // The projector is part of the rendered floor, 65% down both camera views.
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
      layer.width = Math.round(width * 2)
      layer.height = 800
      ctx!.setTransform(2, 0, 0, 2, 0, 0)
      ctx!.imageSmoothingEnabled = false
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
