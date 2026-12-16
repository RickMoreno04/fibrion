import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { DEG, llToVec3, sunPosition, vec3ToLL, wrapAngle } from '@/lib/geo'
import type { SceneProps } from '@/lib/timeline/stage'
import { RegionMarkers, HomePin, Satellite } from './Markers'
import { projectLabel } from './Labels'
import Borders from './Borders'
import Earth from './Earth'
import { Arc, makeRoute } from './Arc'
import GhostArcs from './GhostArcs'

function Effects() {
  const { gl, scene, camera, size, viewport } = useThree()
  const effect = useMemo(() => {
    const composer = new EffectComposer(gl)
    const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.75, 0.55, 0.7)
    const output = new OutputPass()
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(bloom)
    composer.addPass(output)
    return { composer, bloom, output }
  }, [gl, scene, camera])
  useEffect(() => {
    effect.composer.setPixelRatio(viewport.dpr)
    effect.composer.setSize(size.width, size.height)
  }, [effect, viewport.dpr, size])
  useEffect(
    () => () => {
      effect.composer.dispose()
      effect.bloom.dispose()
      effect.output.dispose()
    },
    [effect],
  )
  useFrame((_, dt) => {
    effect.composer.render(dt)
    if (process.env.NEXT_PUBLIC_PERF_SAMPLE === '1') {
      const { geometries, textures } = gl.info.memory
      gl.domElement.setAttribute('data-memory', geometries + ',' + textures)
    }
  }, 1)
  return null
}
function Planet(props: SceneProps) {
  const { home, stage: s, flights, phase, active, highlight, reduced, onReady } = props
  // Stage scene construction across paints so WebGL setup, geometry and bloom
  // do not all compete with the first interactive frame.
  const [layer, mount] = useState(0)
  useEffect(() => {
    if (layer === 3) return
    const frame = requestAnimationFrame(() => mount(layer + 1))
    return () => cancelAnimationFrame(frame)
  }, [layer])
  const globeRef = useRef<T.Group>(null!),
    light = useRef<T.DirectionalLight>(null!)
  const [sun] = useState(() => new T.Vector3())
  const [aim] = useState(() => new T.Vector3())
  const local = useRef({ time: -1, dir: new T.Vector3() })
  const origin = useMemo(() => llToVec3(home), [home])
  const onTitle = phase === 'boot' || phase === 'landing' || phase === 'intro'
  const routes = useMemo(() => (onTitle ? [] : flights.map(makeRoute)), [flights, onTitle])
  const route = routes[active]
  const orbital = routes.find((r) => r.flight.result.tier === 6)
  const angle = useRef(0)
  const previous = useRef(home)
  const night = useMemo(() => {
    const p = sunPosition()
    return llToVec3({ lat: -p.lat + 42, lon: p.lon + 180 })
  }, [])
  useFrame(({ camera, size: { width, height }, clock }, delta) => {
    const globe = globeRef.current,
      aspect = width / height
    const dt = Math.min(0.08, delta),
      intro = phase === 'intro' || phase === 'boot'
    if (clock.elapsedTime - local.current.time > 30 || local.current.time < 0) {
      local.current = { time: clock.elapsedTime, dir: llToVec3(sunPosition(), 1) }
    }
    if (previous.current !== home) {
      angle.current = 0
      previous.current = home
    }
    if (s.burst >= 0) Object.assign(s, { burst: s.burst + dt })
    if ((phase === 'landing' || (phase === 'summary' && highlight < 0)) && !reduced)
      angle.current += dt * 0.07
    if (phase === 'starting' || phase === 'prompt') angle.current = 0
    const landing = aspect > 1.15 && width >= 900
    // Fit the planet between the wordmark and the radio horizon, even on portrait displays.
    const diameter = Math.min(0.414, aspect * 0.68)
    const orbitalDistance = 2 * Math.hypot(1, 1 / (diameter * Math.tan(17 * DEG)))
    globe.position.set(
      landing ? 1.5 * s.summary : 0,
      -0.35 * (1 - s.shift) * (intro ? 1 : 0) +
        (landing ? 0 : 1.18 * s.summary) -
        (aspect < 0.68 ? 0 : 0.023 * orbitalDistance) * s.shift,
      0,
    )
    const base = 8.4 * Math.max(1, 1.2 / aspect) * (aspect < 0.62 ? 1 - 0.14 * s.shift : 1)
    camera.position.z = T.MathUtils.lerp(base * s.distance, orbitalDistance, s.shift)
    camera.updateMatrixWorld()
    let tilt = 0.75,
      yawOffset = 0
    aim.copy(origin)
    if (!s.reveal) {
      aim.copy(night)
      tilt = 0.9
    } else if (intro || phase === 'landing') {
      yawOffset = -0.35 + Math.sin(angle.current) * 0.72
      tilt = 0.6
    } else if (phase === 'summary') {
      if (routes[highlight] && !reduced) aim.copy(routes[highlight].end)
      else yawOffset = angle.current - 0.38
    } else if (s.flight && route && !reduced) {
      if (s.arrival >= 0) {
        aim.copy(route.end)
        tilt = 0.82
      } else if (route.flight.result.tier > 1) route.curve.getPointAt(s.progress, aim).lerp(origin, 0.25)
    }
    const yaw = Math.atan2(-aim.x, aim.z) + yawOffset
    const pitch = vec3ToLL(aim).lat * DEG * tilt
    const follow =
      !s.reveal || reduced
        ? 1
        : 1 - Math.pow(1 - (intro ? 0.028 : s.flight && s.arrival >= 0 ? 0.09 : 0.06), dt * 60)
    globe.rotation.set(
      globe.rotation.x + wrapAngle(pitch - globe.rotation.x) * follow,
      globe.rotation.y + wrapAngle(yaw - globe.rotation.y) * follow,
      0,
      'XYZ',
    )
    globe.updateMatrixWorld()
    sun.copy(local.current.dir).applyQuaternion(globe.quaternion)
    light.current.position.copy(sun).multiplyScalar(10)
    projectLabel('home-label', origin, globe, camera, width, height)
    routes.forEach(({ flight, end }, i) => {
      projectLabel('label-' + i, end, globe, camera, width, height, flight.result.tier === 6)
      if (i === active || i === highlight)
        projectLabel('anchor-' + i, end, globe, camera, width, height, flight.result.tier === 6, true)
    })
  }, -2)
  return (
    <>
      <Stars
        radius={90}
        depth={45}
        count={3000}
        factor={1.6}
        saturation={0.12}
        fade
        speed={reduced ? 0 : 0.16}
      />
      <ambientLight intensity={1.25} />
      <directionalLight intensity={2.3} ref={light} />
      <group ref={globeRef}>
        <Earth sun={sun} stage={s} reduced={reduced} ready={onReady} />
        {layer >= 1 && (
          <>
            <Borders stage={s} />
            <RegionMarkers reduced={reduced} />
            {phase !== 'boot' && <HomePin home={home} key={home.id + home.lat} reduced={reduced} />}
            <Satellite stage={s} home={orbital?.flight.from ?? home} orbit={!!orbital} reduced={reduced} />
          </>
        )}
        {layer >= 3 && !reduced && <GhostArcs {...props} />}
        {routes.map((route, index) => (
          <Arc key={index} route={route} index={index} props={props} />
        ))}
      </group>
      {layer >= 2 && <Effects />}
    </>
  )
}
class SceneBoundary extends Component<{ children: ReactNode; ready: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.ready()
  }
  render() {
    return this.state.failed ? <div className="fallback" /> : this.props.children
  }
}
export default function GlobeScene(props: SceneProps) {
  return (
    <div aria-hidden="true" className="scene">
      <SceneBoundary ready={props.onReady}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ fov: 34, near: 0.1, far: 400, position: [0, 0, 8.4] }}
          gl={{
            antialias: false,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: T.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <Planet {...props} />
        </Canvas>
      </SceneBoundary>
    </div>
  )
}
