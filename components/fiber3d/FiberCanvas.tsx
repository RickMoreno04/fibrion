'use client'
import { Component, useMemo, useRef, type MutableRefObject, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { activeBiome, planBiomes, type BiomePlan, type BiomeSpec } from '@/lib/biomes'
import { boostCount, clamp } from '@/lib/timeline/run'
import { tiers, type Outcome } from '@/lib/tiers'
import type { FiberRoute } from '@/lib/timeline/fiber'
import type { Stage } from '@/lib/timeline/stage'
import { BASE_FOV, CAM_Z, UNIT, toX, toY, type FrameSnapshot } from './coords'
import Pip3D from './Pip3D'
import CablePath from './CablePath'
import WorldBackdrop from './biomes/WorldBackdrop'
import LandBiomes from './biomes/LandBiomes'
import SeaBiomes from './biomes/SeaBiomes'

const projVec = new THREE.Vector3()
const dirLightTarget = new THREE.Color()
const ambLightTarget = new THREE.Color()

export type FiberCanvasProps = {
  route: FiberRoute
  stage: Stage
  tier: Outcome
  moving: boolean
  waiting: boolean
  reduced: boolean
  finish: boolean
  meters: number
  logicalWidth: number
  containerRef: RefObject<HTMLDivElement | null>
  surfaceRef: RefObject<HTMLDivElement | null>
  counterRef: RefObject<HTMLDivElement | null>
  onBiomeChange?: (biome: BiomeSpec) => void
}

class WebGLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function SceneRig({
  route,
  plan,
  stage,
  tier,
  moving,
  waiting,
  reduced,
  finish,
  meters,
  logicalWidth,
  containerRef,
  surfaceRef,
  counterRef,
  onBiomeChange,
  frameRef,
}: FiberCanvasProps & { plan: BiomePlan; frameRef: MutableRefObject<FrameSnapshot> }) {
  const dirLightRef = useRef<THREE.DirectionalLight>(null)
  const hemiLightRef = useRef<THREE.HemisphereLight>(null)
  const lastBoostRef = useRef(0)
  const impulseRef = useRef(0)
  const lastBiomeIdRef = useRef('')

  useFrame((state, delta) => {
    const { camera, size } = state
    const dt = Math.min(delta, 0.1)
    const p = waiting ? 1 : moving ? stage.progress : 0
    const view = route.frame(p)
    const arrival = waiting ? 3.5 : stage.arrival
    const t = reduced ? 0 : state.clock.elapsedTime

    // Trigger camera & Pip impulse whenever a boost ignites
    if (moving && view.boost > lastBoostRef.current) {
      impulseRef.current = 1
    }
    lastBoostRef.current = moving ? view.boost : 0
    impulseRef.current *= Math.exp(-dt * 4.5)

    // Compute sea progress & coastal submersion
    let seaProgress = 0
    let seaSubmersion = 0
    if (route.ocean) {
      const span = Math.max(1, route.ocean.end - route.ocean.start)
      seaProgress = clamp((view.cameraX - route.ocean.start) / span)
      const transition = Math.min(160, Math.max(logicalWidth, 340) * 0.28)
      const coastDist = Math.min(view.cameraX - route.ocean.start, route.ocean.end - view.cameraX)
      seaSubmersion = clamp(0.78 + coastDist / transition)
    }

    const nearEnd = Boolean(route.ocean && view.cameraX > route.ocean.end) || view.receiving
    const biome = activeBiome(plan, view.atSea, view.boost, seaProgress, nearEnd)
    const tone = view.boost ? tiers[Math.min(6, view.boost + 2)].color : '#ff7a1c'
    const reveal = moving ? clamp((view.cameraY - 22) / 135) : 0

    // Populate shared snapshot ref (zero allocations)
    const snap = frameRef.current
    snap.route = route
    snap.tier = tier
    snap.moving = moving
    snap.waiting = waiting
    snap.reduced = reduced
    snap.arrival = arrival
    snap.progress = p
    snap.time = t
    snap.cameraX = view.cameraX
    snap.cameraY = view.cameraY
    snap.packetX = view.packet.x
    snap.packetY = view.packet.y
    snap.d = view.d
    snap.meters = view.meters
    snap.boost = view.boost
    snap.paused = view.paused
    snap.atSea = view.atSea
    snap.crossing = view.crossing
    snap.receiving = view.receiving
    snap.reveal = reveal
    snap.seaSubmersion = seaSubmersion
    snap.tone = tone
    snap.biome = biome
    snap.boostImpulse = impulseRef.current

    // Dynamic 3D camera framing + boost FOV punch + micro-shake
    const leadX = moving && view.crossing && !view.paused && !reduced ? 0.55 + view.boost * 0.18 : 0
    const shakeX = !reduced && impulseRef.current > 0.04 ? Math.sin(t * 62) * 0.14 * impulseRef.current : 0
    const shakeY = !reduced && impulseRef.current > 0.04 ? Math.cos(t * 53) * 0.1 * impulseRef.current : 0
    const camX = toX(view.cameraX) + leadX + shakeX
    const camY = -(view.cameraY - 60) / UNIT + shakeY
    camera.position.set(camX, camY, CAM_Z)
    camera.lookAt(camX, camY, 0)

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov =
        reduced || !moving
          ? BASE_FOV
          : view.paused
            ? BASE_FOV - 2.0
            : view.crossing
              ? BASE_FOV + view.boost * 1.45 + impulseRef.current * 2.0
              : BASE_FOV
      const nextFov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6))
      if (Math.abs(nextFov - camera.fov) > 0.01) {
        camera.fov = nextFov
        camera.updateProjectionMatrix()
      }
    }

    // Smoothly tint scene lights to match active biome
    const lightLerp = reduced ? 1 : Math.min(1, dt * 4)
    if (dirLightRef.current) {
      dirLightTarget.set(biome.lightColor)
      dirLightRef.current.color.lerp(dirLightTarget, lightLerp)
      dirLightRef.current.position.set(camX + 8, camY + 12, 14)
    }
    if (hemiLightRef.current) {
      ambLightTarget.set(biome.ambientColor)
      hemiLightRef.current.color.lerp(ambLightTarget, lightLerp)
    }

    // Sync DOM server-hall backdrop (.surface)
    const scale = size.height / 400
    const surface = surfaceRef.current
    if (surface && scale > 0) {
      const offset = view.receiving ? route.length : 0
      surface.style.transform =
        'translate3d(' +
        Math.round((offset - view.cameraX) * scale) +
        'px,' +
        Math.round(-view.cameraY * scale) +
        'px,0)'
      surface.classList.toggle('receiving', view.receiving)
    }

    // Sync DOM data attributes for CSS & E2E verification
    const container = containerRef.current
    if (container) {
      const segment =
        view.paused || waiting
          ? 'paused'
          : !moving
            ? 'idle'
            : arrival >= 0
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
      if (container.dataset.medium !== medium) container.dataset.medium = medium
      if (container.dataset.segment !== segment) container.dataset.segment = segment
      if (container.dataset.biome !== biome.id) container.dataset.biome = biome.id
    }

    // Notify HUD only when biome actually changes (never per frame)
    if (biome.id !== lastBiomeIdRef.current) {
      lastBiomeIdRef.current = biome.id
      onBiomeChange?.(biome)
    }

    // Project 3D Pip position to screen pixels for .run-meter and arrival .anchor
    const onPad = !moving ? 1 : 1 - clamp(view.packet.y / 65)
    const hover = 1.65 * onPad
    projVec.set(toX(view.packet.x), toY(view.packet.y) + hover, 0.45)
    projVec.project(camera)
    const screenX = (projVec.x * 0.5 + 0.5) * size.width
    const screenY = (-projVec.y * 0.5 + 0.5) * size.height

    const label = counterRef.current
    if (label) {
      const visible =
        moving && (tier > 0 || meters > 0) && (view.crossing || (view.receiving && stage.arrival < 0))
      label.hidden = !visible
      if (visible) {
        const text = view.meters + ' m'
        if (label.textContent !== text) label.textContent = text
        label.style.left = Math.round(screenX) + 'px'
        label.style.top = Math.round(screenY - 32 * Math.max(0.85, scale)) + 'px'
      }
    }

    if (moving && stage.arrival >= 0) {
      const anchor = document.querySelector<HTMLElement>('.ui .anchor:has(.stem)')
      if (anchor) {
        anchor.style.transform = `translate(${Math.round(screenX)}px,${Math.round(screenY)}px)`
      }
    }
  })

  return (
    <>
      <hemisphereLight ref={hemiLightRef} args={['#8fb7e8', '#1d273b', 1.45]} />
      <directionalLight ref={dirLightRef} position={[8, 12, 14]} intensity={2.15} color="#ffd4a3" />
      <directionalLight position={[-10, 4, 10]} intensity={0.65} color="#5ce1ff" />
      <WorldBackdrop frame={frameRef} />
      <LandBiomes route={route} plan={plan} frame={frameRef} />
      <SeaBiomes route={route} plan={plan} frame={frameRef} />
      <CablePath route={route} tier={tier} frame={frameRef} />
      <Pip3D frame={frameRef} />
    </>
  )
}

export default function FiberCanvas(props: FiberCanvasProps) {
  const plan = useMemo(
    () =>
      planBiomes({
        origin: props.route.options.origin,
        destination: props.route.options.destination,
        submarine: Boolean(props.route.ocean),
        area: props.route.options.area,
        boosts: boostCount(props.tier),
      }),
    [props.route, props.tier],
  )

  const frameRef = useRef<FrameSnapshot>({
    route: props.route,
    tier: props.tier,
    moving: props.moving,
    waiting: props.waiting,
    reduced: props.reduced,
    arrival: props.stage.arrival,
    progress: 0,
    time: 0,
    cameraX: 0,
    cameraY: 0,
    packetX: 0,
    packetY: 0,
    d: 0,
    meters: props.meters,
    boost: 0,
    paused: false,
    atSea: false,
    crossing: false,
    receiving: false,
    reveal: 0,
    seaSubmersion: 0,
    tone: '#ff7a1c',
    biome: plan.land[0],
    boostImpulse: 0,
  })

  return (
    <WebGLBoundary fallback={<div className="webgl-fallback" />}>
      <Canvas
        dpr={props.reduced ? 1 : [1, 2]}
        camera={{ position: [0, 3, CAM_Z], fov: BASE_FOV, near: 0.5, far: 160 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
      >
        <SceneRig {...props} plan={plan} frameRef={frameRef} />
      </Canvas>
    </WebGLBoundary>
  )
}
