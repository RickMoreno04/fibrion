'use client'
import { hallStyle, type Place } from '@/lib/journey'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { fiberRoute } from '@/lib/timeline/fiber'
import type { Stage } from '@/lib/timeline/stage'
import { type Outcome } from '@/lib/tiers'
import type { BiomeSpec } from '@/lib/biomes'
import FiberCanvas from '@/components/fiber3d/FiberCanvas'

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
  ready,
  onBiomeChange,
}: Props) {
  const counter = useRef<HTMLDivElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const site = useRef<HTMLDivElement>(null)
  const [logicalWidth, setLogicalWidth] = useState(640)

  // Preload departure server hall WebP and signal ready
  useEffect(() => {
    const image = new Image()
    const portrait = window.matchMedia('(max-aspect-ratio: 4/5)')
    image.onload = image.onerror = ready
    image.src = '/art/' + origin.hall + (portrait.matches ? '-mobile' : '') + '.webp'
    return () => {
      image.onload = image.onerror = null
    }
  }, [ready, origin.hall])

  // Track responsive logical width (relative to 400-unit vertical height)
  useEffect(() => {
    const el = container.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      const next = Math.max(180, Math.round((w / h) * 400))
      setLogicalWidth((prev) => (Math.abs(prev - next) >= 4 ? next : prev))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    measure()
    return () => observer.disconnect()
  }, [])

  const route = useMemo(
    () =>
      fiberRoute(logicalWidth, tier, submarine, {
        first,
        last: finish,
        offset: distance,
        meters,
        origin: origin.code,
        destination: destination.code,
        area,
      }),
    [logicalWidth, tier, submarine, first, finish, distance, meters, origin.code, destination.code, area],
  )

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
      <div ref={container} className="fiber" data-segment="idle" data-medium="land">
        <FiberCanvas
          route={route}
          stage={stage}
          tier={tier}
          moving={moving}
          waiting={waiting}
          reduced={reduced}
          finish={finish}
          meters={meters}
          logicalWidth={logicalWidth}
          containerRef={container}
          surfaceRef={site}
          counterRef={counter}
          onBiomeChange={onBiomeChange}
        />
      </div>
      <div hidden ref={counter} className="run-meter" />
    </div>
  )
}
