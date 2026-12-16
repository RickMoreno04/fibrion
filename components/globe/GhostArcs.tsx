import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { LineCurve3, TubeGeometry, Vector3, MathUtils, Mesh, ShaderMaterial } from 'three'
import cities from '@/content/cities.json'
import regions from '@/content/regions.json'
import { llToVec3, R, kmBetween } from '@/lib/geo'
import { tiers } from '@/lib/tiers'
import type { SceneProps } from '@/lib/timeline/stage'
import { arcUniforms, materialProps } from './Arc'
import vertexShader from './shaders/ghost.vert.glsl'

function Comet({
  slot,
  stage,
  ghosts,
  near,
  tube,
  phase,
}: Pick<SceneProps, 'stage' | 'ghosts' | 'phase'> & {
  slot: number
  near: typeof regions
  tube: TubeGeometry
}) {
  const mesh = useRef<Mesh>(null!),
    material = useRef<ShaderMaterial>(null!)
  const row = ghosts[slot] ?? null
  const { uniforms, duration } = useMemo(() => {
    const from = cities.find((c) => c.city === row?.cityName) ?? cities[(slot * 17 + 5) % cities.length]
    const to =
      regions.find((r) => r.code === row?.regionCode) ?? near[(slot * 7 + 3) % Math.min(18, near.length)]
    const km = kmBetween(from, to)
    const origin = llToVec3(from, 1),
      target = llToVec3(to, 1)
    const axis = new Vector3().crossVectors(origin, target)
    if (axis.lengthSq() < 1e-12) axis.crossVectors(origin, new Vector3(0, 1, 0))
    const forward = axis.normalize().cross(origin)
    return {
      uniforms: {
        ...arcUniforms(tiers[row?.tier ?? (slot % 5) + 1].color),
        startDir: { value: origin },
        forwardDir: { value: forward },
        angle: { value: origin.angleTo(target) },
        lift: { value: 0.04 + km / 45000 },
        radius: { value: R },
      },
      duration: 0.9 + km / 9000,
    }
  }, [row, slot, near])
  useFrame(() => {
    const uniforms = material.current.uniforms
    const t = stage.burst
    const age = t - slot * 0.05
    const intro = age < 5.5
    const loop = t - 5.5 - (slot - 3) * 0.65
    const progress = intro ? age : loop % (12 * 0.65)
    const d = intro ? 1.1 : duration
    mesh.current.visible =
      phase !== 'summary' && t >= 0 && progress >= 0 && (intro || (slot < 12 && progress < d + 0.6))
    if (!mesh.current.visible) return
    uniforms.head.value = MathUtils.smoothstep(progress, 0, d)
    uniforms.cool.value = intro ? MathUtils.smoothstep(progress, 0.5, 1.7) : 1
    uniforms.glow.value = 1 - MathUtils.smoothstep(progress, d, d + 0.4)
    uniforms.base.value = intro ? 0.24 : 0.05
    uniforms.tail.value = intro ? 0.9 : 0.55
    uniforms.opacity.value =
      0.6 * (1 - MathUtils.smoothstep(progress, intro ? 4 : d, intro ? 5.5 : d + 0.6))
  })
  return (
    <mesh ref={mesh} frustumCulled={false} geometry={tube}>
      <shaderMaterial ref={material} {...materialProps} vertexShader={vertexShader} uniforms={uniforms} />
    </mesh>
  )
}
export default function GhostArcs(props: SceneProps) {
  // Keep the topology constant as older pings roll out of the feed.
  const tube = useMemo(
    () => new TubeGeometry(new LineCurve3(new Vector3(), new Vector3(1, 0, 0)), 160, 0.0028 * R, 8, false),
    [],
  )
  useEffect(() => () => tube.dispose(), [tube])
  const near = useMemo(
    () => regions.slice().sort((a, b) => kmBetween(props.home, a) - kmBetween(props.home, b)),
    [props.home],
  )
  return (
    <>
      {Array.from({ length: 14 }, (_, slot) => (
        <Comet key={slot} {...props} slot={slot} tube={tube} near={near} />
      ))}
    </>
  )
}
