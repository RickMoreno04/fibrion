import { mesh } from 'topojson-client'
import countries from 'world-atlas/countries-110m.json'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { LineBasicMaterial, MathUtils } from 'three'
import { R, llToVec3 } from '@/lib/geo'
import type { Stage } from '@/lib/timeline/stage'

export default function Borders({ stage }: { stage: Stage }) {
  const mat = useRef<LineBasicMaterial>(null!)
  const positions = useMemo(() => {
    type Topology = Parameters<typeof mesh>[0]
    const topo = countries as unknown as Topology
    const lines = mesh(topo, topo.objects.countries as Parameters<typeof mesh>[1], (a, b) => a !== b)
    const points: number[] = []
    for (const path of lines.coordinates) {
      for (let i = 1; i < path.length; i++) {
        for (const [lon, lat] of [path[i - 1], path[i]])
          points.push(...llToVec3({ lat, lon }, R * 1.0015).toArray())
      }
    }
    return new Float32Array(points)
  }, [])
  useFrame(() => {
    mat.current.opacity = 0.04 + 0.4 * MathUtils.smoothstep(0.75 - stage.distance, 0, 0.22)
  })
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial ref={mat} color="#9fb6e6" transparent depthWrite={false} />
    </lineSegments>
  )
}
