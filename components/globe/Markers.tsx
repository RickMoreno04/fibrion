import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as T from 'three'
import regions from '@/content/regions.json'
import { llToVec3, R, type LL, DEG } from '@/lib/geo'
import type { Stage } from '@/lib/timeline/stage'

export function face(v: T.Vector3) {
  return new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), v.clone().normalize())
}
export function RegionMarkers({ reduced }: { reduced: boolean }) {
  const rings = useRef<T.InstancedMesh>(null!),
    dots = useRef<T.InstancedMesh>(null!)
  const data = useMemo(
    () =>
      regions.map((r) => {
        const p = llToVec3(r, R * 1.003)
        return new T.Matrix4().compose(p, face(p), new T.Vector3(1, 1, 1))
      }),
    [],
  )
  const initialized = useRef(false)
  const color = useMemo(() => new T.Color(), [])
  useFrame(({ clock }) => {
    data.forEach((m, i) => {
      if (!initialized.current) {
        rings.current.setMatrixAt(i, m)
        dots.current.setMatrixAt(i, m)
      }
      rings.current.setColorAt(
        i,
        color.setScalar(reduced ? 0.6 : 0.625 + 0.175 * Math.sin(clock.elapsedTime * 1.6 + i)),
      )
    })
    initialized.current = true
    if (rings.current.instanceColor) rings.current.instanceColor.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={rings} args={[undefined, undefined, data.length]} frustumCulled={false}>
        <ringGeometry args={[0.016, 0.022, 16]} />
        <meshBasicMaterial color="#cedbff" transparent blending={T.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={dots} args={[undefined, undefined, data.length]} frustumCulled={false}>
        <circleGeometry args={[0.008, 10]} />
        <meshBasicMaterial color={[0.78, 0.9, 1.1]} />
      </instancedMesh>
    </>
  )
}
export function HomePin({ home, reduced }: { home: LL; reduced: boolean }) {
  const rings = useRef<T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[]>([])
  const p = useMemo(() => llToVec3(home, R * 1.009), [home])
  const age = useRef(0)
  useFrame((_, dt) => {
    age.current += dt
    rings.current.forEach((ring, i) => {
      if (!ring) return
      const t = reduced ? i / 4 : (age.current / 1.8 + i / 3) % 1
      ring.scale.setScalar(1 + t * 3.5)
      ring.material.opacity = (1 - t) * 0.94
    })
  })
  return (
    <group position={p} quaternion={face(p)}>
      <mesh>
        <sphereGeometry args={[0.022, 18, 18]} />
        <meshBasicMaterial color={[0.24, 2.7, 4]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            if (m) rings.current[i] = m as T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
          }}
        >
          <ringGeometry args={[0.028, 0.033, 48]} />
          <meshBasicMaterial
            color={[0.06, 0.92, 1.6]}
            transparent
            blending={T.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}
export function orbitalPoint(home: LL) {
  return llToVec3({ lat: Math.min(63, home.lat + 18), lon: home.lon + 34 }, 1.5 * R)
}
export function Satellite({
  stage,
  home,
  orbit,
  reduced,
}: {
  stage: Stage
  home: LL
  orbit: boolean
  reduced: boolean
}) {
  const ref = useRef<T.Group>(null!),
    blink = useRef<T.Mesh>(null!)
  const point = useMemo(() => orbitalPoint(home), [home])
  const axis = useMemo(() => new T.Vector3(0.15, 0.86, -0.4).normalize(), [])
  const time = useRef(0)
  useFrame((_, dt) => {
    const sat = ref.current
    if (!reduced) time.current += dt
    const v = point.clone().applyAxisAngle(axis, orbit ? 0 : time.current * 0.18)
    sat.position.lerp(v, orbit ? Math.min(1, dt * 9) : 1)
    sat.lookAt(0, 0, 0)
    sat.rotateZ(8 * DEG)
    blink.current.visible = reduced || time.current % 1.2 < 0.15
    sat.scale.setScalar(
      orbit && !reduced && stage.arrival >= 0 && stage.arrival < 0.4
        ? 1 + Math.sin((stage.arrival / 0.4) * Math.PI)
        : 1,
    )
  })
  return (
    <group ref={ref}>
      <mesh>
        <boxGeometry args={[0.115, 0.105, 0.12]} />
        <meshStandardMaterial color="#b9c4da" metalness={0.45} />
      </mesh>
      <mesh ref={blink} position={[0, 0.06, 0]}>
        <sphereGeometry args={[0.012, 10, 10]} />
        <meshBasicMaterial color={[5, 0.03, 0.01]} />
      </mesh>
      {[-1, 1].map((d) => (
        <group key={d} position={[d * 0.18, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.245, 0.077, 0.009]} />
            <meshStandardMaterial color="#2c66eb" emissive="#132981" metalness={0.25} />
          </mesh>
          {[-1, 0, 1].map((x) => (
            <mesh position={[x * 0.062, 0, 0]} key={x}>
              <boxGeometry args={[0.004, 0.078, 0.012]} />
              <meshBasicMaterial color="#7292da" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}
