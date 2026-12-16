import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import { greatCircle, llToVec3, R } from '@/lib/geo'
import { tiers } from '@/lib/tiers'
import type { SceneProps, Flight } from '@/lib/timeline/stage'
import { face, orbitalPoint } from './Markers'
import fragment from './shaders/arc.glsl'

export function pathFor({ from, result: { km, destination: to } }: Flight) {
  const origin = llToVec3(from, R * 1.008)
  if (to.kind === 'orbit') {
    const end = orbitalPoint(from)
    return new T.CubicBezierCurve3(
      origin,
      origin.clone().multiplyScalar(1.55),
      end.clone().multiplyScalar(1.08).lerp(origin.clone().multiplyScalar(1.6), 0.35),
      end,
    )
  }
  const end = to.kind === 'region' ? to : { lat: from.lat + 7, lon: from.lon + 12 }
  return new T.CatmullRomCurve3(greatCircle(from, end, 0.05 + km / 26000))
}
export const arcUniforms = (color: string) => ({
  head: { value: 0 },
  tail: { value: 0.5 },
  base: { value: 0 },
  glow: { value: 1 },
  time: { value: 0 },
  pulse: { value: 0 },
  cool: { value: 1 },
  opacity: { value: 1 },
  color: { value: new T.Color(color) },
})
export const materialProps = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader:
    'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: fragment,
} as const
type Route = { flight: Flight; curve: T.Curve<T.Vector3>; end: T.Vector3 }
export function makeRoute(flight: Flight): Route {
  const curve = pathFor(flight)
  const tier = flight.result.tier
  return { flight, curve, end: curve.getPointAt(tier === 0 ? 0.5 : tier === 1 ? 0 : 1) }
}
type Basic = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
function Shock({
  position,
  tier,
  stage,
  home = false,
}: {
  position: T.Vector3
  tier: number
  stage: SceneProps['stage']
  home?: boolean
}) {
  const rings = useRef<Basic[]>([]),
    beam = useRef<Basic>(null!)
  const color = useMemo(() => new T.Color(tiers[tier].color).multiplyScalar(2.6), [tier])
  useFrame(() => {
    const age = home ? stage.elapsed : stage.arrival
    rings.current.forEach((ring, i) => {
      const p = (age - i * 0.16) / (home ? 0.9 : 1.05)
      ring.visible = p >= 0 && p < 1
      if (!ring.visible) return
      ring.scale.setScalar((1 - (1 - p) ** 3) * (home ? (tier === 1 ? 6 : 9) : i ? 5 + tier : 7 + tier * 2))
      ring.material.opacity = 1 - p
    })
    if (beam.current) {
      beam.current.visible = age >= 0 && age < 1.9
      beam.current.scale.y =
        (home ? 0.3 : 0.3 + tier * 0.05) * (1 - (1 - T.MathUtils.clamp(age / 0.45, 0, 1)) ** 3)
      beam.current.material.opacity = 1 - T.MathUtils.smoothstep(age, 0.4, 1.9)
    }
  })
  return (
    <group position={position} quaternion={face(position)}>
      {(home || tier === 0 ? [0] : [0, 1]).map((i) => (
        <mesh
          key={i}
          ref={(r) => {
            if (r) rings.current[i] = r as Basic
          }}
        >
          <ringGeometry args={[0.026, 0.032, 64]} />
          <meshBasicMaterial
            transparent
            color={color}
            side={T.DoubleSide}
            blending={T.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
      {!!tier && (
        <mesh ref={beam} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.006, 0.016, 1, 12, 1, true]} />
          <meshBasicMaterial color={color} transparent depthWrite={false} blending={T.AdditiveBlending} />
        </mesh>
      )}
    </group>
  )
}
function glowMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')!,
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.12, 'rgba(255,255,255,.85)')
  g.addColorStop(0.4, 'rgba(255,255,255,.16)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  return c
}
export function Arc({ route, index, props }: { route: Route; index: number; props: SceneProps }) {
  const {
    curve,
    flight: { result },
    end,
  } = route
  const { tier, hops } = result,
    { active, highlight, stage, reduced, phase, onHighlight, onOpen } = props
  const selected = index === highlight,
    live = active === index && stage.flight
  const color = tiers[tier].color
  const material = useRef<T.ShaderMaterial>(null!)
  const uniforms = useMemo(() => arcUniforms(color), [color])
  const glow = useMemo(() => glowMap(), [])
  const head = useRef<T.Group>(null!),
    dots = useRef<Basic[]>([])
  const times = useRef<number[]>([])
  const origin = useMemo(() => curve.getPoint(0), [curve])
  const positions = useMemo(
    () => Array.from({ length: hops }, (_, i) => curve.getPointAt((i + 1) / (hops + 1))),
    [curve, hops],
  )
  useFrame(({ clock }) => {
    if (tier === 1) return
    const p = live && !reduced ? stage.progress : 1
    const age = live && !reduced ? stage.arrival : 5
    const u = material.current.uniforms
    u.head.value = tier ? p : p * 0.5
    u.tail.value = age < 0 ? 0.5 : tier ? 1 : Math.max(0.001, 0.5 - age)
    u.glow.value = 1 - T.MathUtils.smoothstep(age, 0, 0.8)
    u.base.value = selected ? 0.85 : 0.16 * T.MathUtils.smoothstep(age, 0, 1.2)
    u.pulse.value = T.MathUtils.smoothstep(age, 1, 1.8)
    u.time.value = reduced ? 0 : clock.elapsedTime
    u.opacity.value = tier ? (selected ? 1.6 : 1) : 1 - T.MathUtils.smoothstep(age, 0, 0.5)
    head.current.visible = p > 0 && p < 1
    if (head.current.visible) curve.getPointAt(u.head.value, head.current.position)
    dots.current.forEach((dot, i) => {
      dot.visible = p >= (i + 1) / (hops + 1)
      if (!dot.visible) {
        times.current[i] = 0
        return
      }
      if (!times.current[i]) times.current[i] = clock.elapsedTime
      const dt = reduced ? 1 : Math.min(1, (clock.elapsedTime - times.current[i]) / 0.25) - 1
      dot.scale.setScalar(reduced ? 1 : 1 + 4 * dt ** 3 + 3 * dt ** 2)
      dot.material.opacity = 1 - 0.65 * T.MathUtils.smoothstep(age, 0.6, 1.8)
    })
  })
  const width = tier === 6 ? 0.006 : tier === 5 ? 0.01 : 0.008
  return (
    <>
      {live && !reduced && (
        <>
          <Shock position={origin} tier={tier} stage={stage} home />
          {tier !== 1 && <Shock position={end} tier={tier} stage={stage} />}
        </>
      )}
      {tier !== 1 && (
        <>
          <mesh>
            <tubeGeometry args={[curve, 200, width, 8, false]} />
            <shaderMaterial ref={material} {...materialProps} uniforms={uniforms} />
          </mesh>
          <group ref={head}>
            <sprite scale={0.3}>
              <spriteMaterial color={color} transparent depthWrite={false} blending={T.AdditiveBlending}>
                <canvasTexture attach="map" args={[glow]} />
              </spriteMaterial>
            </sprite>
            <mesh>
              <sphereGeometry args={[0.023, 10, 10]} />
              <meshBasicMaterial color={[5, 5, 5]} />
            </mesh>
          </group>
          {positions.map((point, i) => (
            <mesh
              key={i}
              position={point}
              ref={(d) => {
                if (d) dots.current[i] = d as Basic
              }}
            >
              <sphereGeometry args={[0.009, 8, 8]} />
              <meshBasicMaterial transparent color={color} />
            </mesh>
          ))}
        </>
      )}
      {phase === 'summary' && (
        <mesh
          onPointerOver={(e) => {
            e.stopPropagation()
            onHighlight(index)
          }}
          onPointerOut={() => onHighlight(-1)}
          onClick={(e) => {
            e.stopPropagation()
            onOpen(index)
          }}
          position={tier < 2 ? end : undefined}
        >
          {tier < 2 ? (
            <sphereGeometry args={[0.07, 8, 8]} />
          ) : (
            <tubeGeometry args={[curve, 80, 0.038, 5, false]} />
          )}
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </>
  )
}
