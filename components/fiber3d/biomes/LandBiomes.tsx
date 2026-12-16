'use client'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { BiomePlan, LandBiomeId } from '@/lib/biomes'
import type { FiberRoute } from '@/lib/timeline/fiber'
import { seeded, toX, type FrameSnapshot } from '../coords'

const GROUND_Y = -14.2
const dummy = new THREE.Object3D()
const tmpColor = new THREE.Color()

type Chunk = {
  id: LandBiomeId
  startX: number // 3D world X
  endX: number // 3D world X
  seed: number
}

function buildLandChunks(route: FiberRoute, plan: BiomePlan): Chunk[] {
  const chunks: Chunk[] = []
  if (route.ocean) {
    // Opening overland stretch up to coast
    chunks.push({
      id: plan.land[0].id as LandBiomeId,
      startX: toX(route.startX - 420),
      endX: toX(route.ocean.start),
      seed: 101 + route.options.area * 31,
    })
    // Arrival overland stretch after emerging from sea
    chunks.push({
      id: plan.arrivalLand.id as LandBiomeId,
      startX: toX(route.ocean.end),
      endX: toX(route.length + 520),
      seed: 409 + route.options.area * 37,
    })
  } else {
    const start = toX(route.startX - 360)
    const end = toX(route.length + 520)
    const n = plan.land.length
    const seg = (end - start) / n
    for (let i = 0; i < n; i++) {
      chunks.push({
        id: plan.land[i].id as LandBiomeId,
        startX: start + seg * i,
        endX: start + seg * (i + 1),
        seed: 211 + i * 73 + route.options.area * 41,
      })
    }
  }
  return chunks
}

/** 1. Singapore Canopy — glass skyline, glowing Supertree Grove, tropical palms, concrete utility vault */
function CanopyChunk({ startX, endX, seed }: Chunk) {
  const towersRef = useRef<THREE.InstancedMesh>(null)
  const pillarsRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(12, endX - startX)
  const centerX = (startX + endX) / 2

  const { towers, supertrees, pillars } = useMemo(() => {
    const rand = seeded(seed)
    const count = Math.min(28, Math.max(8, Math.floor(span / 2.2)))
    const tList = Array.from({ length: count }, (_, i) => {
      const x = startX + ((i + 0.3 + rand() * 0.4) / count) * span
      const w = 1.1 + rand() * 1.4
      const h = 2.4 + rand() * 5.2
      const z = -6.5 - rand() * 5.2
      return { x, w, h, z, tint: rand() > 0.5 ? '#1b2c4a' : '#142038' }
    })
    const treeCount = Math.min(5, Math.max(2, Math.floor(span / 11)))
    const sList = Array.from({ length: treeCount }, (_, i) => ({
      x: startX + ((i + 0.5) / treeCount) * span,
      h: 4.2 + (i % 2) * 1.1,
      z: -3.8 - (i % 2) * 1.4,
    }))
    const pCount = Math.min(18, Math.max(4, Math.floor(span / 5.5)))
    const pList = Array.from({ length: pCount }, (_, i) => ({
      x: startX + ((i + 0.5) / pCount) * span,
    }))
    return { towers: tList, supertrees: sList, pillars: pList }
  }, [startX, span, seed])

  useEffect(() => {
    if (towersRef.current) {
      towers.forEach((b, i) => {
        dummy.position.set(b.x, GROUND_Y + b.h / 2, b.z)
        dummy.scale.set(b.w, b.h, b.w * 0.8)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        towersRef.current!.setMatrixAt(i, dummy.matrix)
        towersRef.current!.setColorAt(i, tmpColor.set(b.tint))
      })
      towersRef.current.instanceMatrix.needsUpdate = true
      if (towersRef.current.instanceColor) towersRef.current.instanceColor.needsUpdate = true
    }
    if (pillarsRef.current) {
      pillars.forEach((p, i) => {
        dummy.position.set(p.x, GROUND_Y - 4.2, -1.6)
        dummy.scale.set(0.6, 8.2, 0.8)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        pillarsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      pillarsRef.current.instanceMatrix.needsUpdate = true
    }
  }, [towers, pillars])

  return (
    <group>
      {/* Distant skyline towers */}
      <instancedMesh ref={towersRef} args={[undefined, undefined, towers.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" emissive="#1b3052" emissiveIntensity={0.4} roughness={0.35} metalness={0.5} />
      </instancedMesh>

      {/* Iconic illuminated Supertrees */}
      {supertrees.map((st, i) => (
        <group key={i} position={[st.x, GROUND_Y, st.z]}>
          <mesh position={[0, st.h * 0.48, 0]}>
            <cylinderGeometry args={[0.38, 0.72, st.h, 7]} />
            <meshStandardMaterial color="#1f2740" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, st.h + 0.1, 0]}>
            <cylinderGeometry args={[1.65, 0.45, 0.65, 8]} />
            <meshStandardMaterial
              color="#30244d"
              emissive={i % 2 ? '#3ddcff' : '#ff6fb5'}
              emissiveIntensity={0.85}
              roughness={0.35}
            />
          </mesh>
        </group>
      ))}

      {/* Glowing skyline strip along horizon */}
      <mesh position={[centerX, GROUND_Y + 0.14, -2.5]}>
        <boxGeometry args={[span, 0.18, 0.4]} />
        <meshBasicMaterial color="#3ddcff" transparent opacity={0.4} />
      </mesh>

      {/* Underground concrete utility vault pillars & orange conduit */}
      <instancedMesh ref={pillarsRef} args={[undefined, undefined, pillars.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#252c3b" roughness={0.7} metalness={0.3} />
      </instancedMesh>
      <mesh position={[centerX, GROUND_Y - 1.4, -1.3]}>
        <boxGeometry args={[span, 0.16, 0.16]} />
        <meshBasicMaterial color="#ff761c" />
      </mesh>
    </group>
  )
}

/** 2. Neon Megacity — tall cyberpunk towers, glowing vertical signs, moving monorail, metro subway ducts */
function NeonChunk({ startX, endX, seed, frame }: Chunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const towersRef = useRef<THREE.InstancedMesh>(null)
  const signsRef = useRef<THREE.InstancedMesh>(null)
  const archesRef = useRef<THREE.InstancedMesh>(null)
  const trainRef = useRef<THREE.Mesh>(null)
  const span = Math.max(12, endX - startX)
  const centerX = (startX + endX) / 2

  const { towers, arches } = useMemo(() => {
    const rand = seeded(seed)
    const count = Math.min(32, Math.max(10, Math.floor(span / 1.9)))
    const tList = Array.from({ length: count }, (_, i) => ({
      x: startX + ((i + 0.4) / count) * span,
      w: 0.9 + rand() * 1.4,
      h: 3.2 + rand() * 6.4,
      z: -4.2 - rand() * 6.8,
      signColor: rand() > 0.5 ? '#ff4fd8' : '#3ddcff',
    }))
    const aCount = Math.min(18, Math.max(4, Math.floor(span / 5.2)))
    const aList = Array.from({ length: aCount }, (_, i) => ({
      x: startX + ((i + 0.5) / aCount) * span,
    }))
    return { towers: tList, arches: aList }
  }, [startX, span, seed])

  useEffect(() => {
    if (towersRef.current && signsRef.current) {
      towers.forEach((b, i) => {
        dummy.position.set(b.x, GROUND_Y + b.h / 2, b.z)
        dummy.scale.set(b.w, b.h, b.w)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        towersRef.current!.setMatrixAt(i, dummy.matrix)

        dummy.position.set(b.x + b.w * 0.3, GROUND_Y + b.h * 0.65, b.z + b.w * 0.52)
        dummy.scale.set(0.16, b.h * 0.45, 0.08)
        dummy.updateMatrix()
        signsRef.current!.setMatrixAt(i, dummy.matrix)
        signsRef.current!.setColorAt(i, tmpColor.set(b.signColor))
      })
      towersRef.current.instanceMatrix.needsUpdate = true
      signsRef.current.instanceMatrix.needsUpdate = true
      if (signsRef.current.instanceColor) signsRef.current.instanceColor.needsUpdate = true
    }
    if (archesRef.current) {
      arches.forEach((a, i) => {
        dummy.position.set(a.x, GROUND_Y - 4.4, -1.6)
        dummy.scale.set(0.45, 8.2, 1.1)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        archesRef.current!.setMatrixAt(i, dummy.matrix)
      })
      archesRef.current.instanceMatrix.needsUpdate = true
    }
  }, [towers, arches])

  useFrame(() => {
    const f = frame.current
    if (trainRef.current) {
      const t = f.reduced ? 0.4 : (f.time * 0.22) % 1
      trainRef.current.position.x = startX + t * span
    }
  })

  return (
    <group>
      <instancedMesh ref={towersRef} args={[undefined, undefined, towers.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#131126" roughness={0.3} metalness={0.65} />
      </instancedMesh>
      <instancedMesh ref={signsRef} args={[undefined, undefined, towers.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      {/* Elevated monorail beam & glowing streak train */}
      <mesh position={[centerX, GROUND_Y + 1.9, -3.2]}>
        <boxGeometry args={[span, 0.16, 0.3]} />
        <meshStandardMaterial color="#272245" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh ref={trainRef} position={[centerX, GROUND_Y + 2.15, -3.0]}>
        <boxGeometry args={[3.4, 0.32, 0.36]} />
        <meshBasicMaterial color="#3ddcff" />
      </mesh>
      {/* Underground metro steel girders & dual cyan/magenta fiber ducts */}
      <instancedMesh ref={archesRef} args={[undefined, undefined, arches.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#201d3b" metalness={0.65} roughness={0.35} />
      </instancedMesh>
      <mesh position={[centerX, GROUND_Y - 1.5, -1.2]}>
        <boxGeometry args={[span, 0.14, 0.14]} />
        <meshBasicMaterial color="#ff4fd8" />
      </mesh>
      <mesh position={[centerX, GROUND_Y - 7.8, -1.2]}>
        <boxGeometry args={[span, 0.14, 0.14]} />
        <meshBasicMaterial color="#3ddcff" />
      </mesh>
    </group>
  )
}

/** 3. Alpine Bore — snow-capped low-poly peaks, pine forest, aurora ribbon, granite steel-ribbed tunnel */
function AlpineChunk({ startX, endX, seed }: Chunk) {
  const peaksRef = useRef<THREE.InstancedMesh>(null)
  const capsRef = useRef<THREE.InstancedMesh>(null)
  const pinesRef = useRef<THREE.InstancedMesh>(null)
  const ribsRef = useRef<THREE.InstancedMesh>(null)
  const crystalsRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(12, endX - startX)
  const centerX = (startX + endX) / 2

  const { peaks, pines, ribs } = useMemo(() => {
    const rand = seeded(seed)
    const pkCount = Math.min(14, Math.max(4, Math.floor(span / 4.2)))
    const pkList = Array.from({ length: pkCount }, (_, i) => ({
      x: startX + ((i + 0.5) / pkCount) * span,
      r: 2.8 + rand() * 2.4,
      h: 4.5 + rand() * 4.4,
      z: -8 - rand() * 4.5,
    }))
    const trCount = Math.min(36, Math.max(10, Math.floor(span / 1.4)))
    const trList = Array.from({ length: trCount }, (_, i) => ({
      x: startX + ((i + rand() * 0.7) / trCount) * span,
      h: 1.2 + rand() * 1.4,
      z: -2.4 - rand() * 3.2,
    }))
    const rbCount = Math.min(18, Math.max(4, Math.floor(span / 4.6)))
    const rbList = Array.from({ length: rbCount }, (_, i) => ({
      x: startX + ((i + 0.5) / rbCount) * span,
    }))
    return { peaks: pkList, pines: trList, ribs: rbList }
  }, [startX, span, seed])

  useEffect(() => {
    if (peaksRef.current && capsRef.current) {
      peaks.forEach((p, i) => {
        dummy.position.set(p.x, GROUND_Y + p.h / 2 - 0.2, p.z)
        dummy.scale.set(p.r, p.h, p.r)
        dummy.rotation.set(0, i * 0.9, 0)
        dummy.updateMatrix()
        peaksRef.current!.setMatrixAt(i, dummy.matrix)

        dummy.position.set(p.x, GROUND_Y + p.h * 0.82 - 0.2, p.z)
        dummy.scale.set(p.r * 0.36, p.h * 0.34, p.r * 0.36)
        dummy.updateMatrix()
        capsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      peaksRef.current.instanceMatrix.needsUpdate = true
      capsRef.current.instanceMatrix.needsUpdate = true
    }
    if (pinesRef.current) {
      pines.forEach((t, i) => {
        dummy.position.set(t.x, GROUND_Y + t.h / 2, t.z)
        dummy.scale.set(0.55, t.h, 0.55)
        dummy.rotation.set(0, i, 0)
        dummy.updateMatrix()
        pinesRef.current!.setMatrixAt(i, dummy.matrix)
      })
      pinesRef.current.instanceMatrix.needsUpdate = true
    }
    if (ribsRef.current && crystalsRef.current) {
      ribs.forEach((r, i) => {
        dummy.position.set(r.x, GROUND_Y - 5.0, -1.5)
        dummy.scale.set(1, 1, 1)
        dummy.rotation.set(0, Math.PI / 2, 0)
        dummy.updateMatrix()
        ribsRef.current!.setMatrixAt(i, dummy.matrix)

        dummy.position.set(r.x + 1.4, GROUND_Y - (i % 2 ? 2.4 : 7.2), -1.8)
        dummy.scale.set(0.32, 0.72, 0.32)
        dummy.rotation.set(0.2, i, 0.4)
        dummy.updateMatrix()
        crystalsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      ribsRef.current.instanceMatrix.needsUpdate = true
      crystalsRef.current.instanceMatrix.needsUpdate = true
    }
  }, [peaks, pines, ribs])

  return (
    <group>
      {/* Faceted low-poly snow-capped peaks */}
      <instancedMesh ref={peaksRef} args={[undefined, undefined, peaks.length]}>
        <coneGeometry args={[1, 1, 5]} />
        <meshStandardMaterial color="#1f3b54" flatShading roughness={0.75} />
      </instancedMesh>
      <instancedMesh ref={capsRef} args={[undefined, undefined, peaks.length]}>
        <coneGeometry args={[1, 1, 5]} />
        <meshStandardMaterial color="#e3f7ff" flatShading roughness={0.4} />
      </instancedMesh>
      {/* Pine forest foreground */}
      <instancedMesh ref={pinesRef} args={[undefined, undefined, pines.length]}>
        <coneGeometry args={[1, 1, 6]} />
        <meshStandardMaterial color="#0f2c33" flatShading roughness={0.8} />
      </instancedMesh>
      {/* Shimmering emerald aurora ribbon */}
      <mesh position={[centerX, GROUND_Y + 7.2, -13]}>
        <planeGeometry args={[span * 0.9, 1.9]} />
        <meshBasicMaterial
          color="#63f5d0"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Underground bore tunnel steel ribs & glowing glacier crystal veins */}
      <instancedMesh ref={ribsRef} args={[undefined, undefined, ribs.length]}>
        <torusGeometry args={[2.3, 0.16, 6, 12, Math.PI]} />
        <meshStandardMaterial color="#3c5266" metalness={0.7} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={crystalsRef} args={[undefined, undefined, ribs.length]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#63f5d0" emissive="#63f5d0" emissiveIntensity={0.9} flatShading />
      </instancedMesh>
    </group>
  )
}

/** 4. Solar Canyon — red sandstone mesas, solar arrays, spinning wind turbines, terracotta strata */
function CanyonChunk({ startX, endX, seed, frame }: Chunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const mesasRef = useRef<THREE.InstancedMesh>(null)
  const panelsRef = useRef<THREE.InstancedMesh>(null)
  const strutsRef = useRef<THREE.InstancedMesh>(null)
  const bladeRefs = useRef<(THREE.Group | null)[]>([])
  const span = Math.max(12, endX - startX)
  const centerX = (startX + endX) / 2

  const { mesas, panels, turbines } = useMemo(() => {
    const rand = seeded(seed)
    const mCount = Math.min(12, Math.max(4, Math.floor(span / 4.8)))
    const mList = Array.from({ length: mCount }, (_, i) => ({
      x: startX + ((i + 0.5) / mCount) * span,
      r: 2.2 + rand() * 2.2,
      h: 2.8 + rand() * 3.8,
      z: -7.5 - rand() * 4.5,
    }))
    const pCount = Math.min(22, Math.max(6, Math.floor(span / 2.2)))
    const pList = Array.from({ length: pCount }, (_, i) => ({
      x: startX + ((i + 0.5) / pCount) * span,
      z: -2.4 - (i % 2) * 1.1,
    }))
    const tCount = Math.min(4, Math.max(2, Math.floor(span / 12)))
    const tList = Array.from({ length: tCount }, (_, i) => ({
      x: startX + ((i + 0.5) / tCount) * span,
      z: -4.8,
    }))
    return { mesas: mList, panels: pList, turbines: tList }
  }, [startX, span, seed])

  useEffect(() => {
    if (mesasRef.current) {
      mesas.forEach((m, i) => {
        dummy.position.set(m.x, GROUND_Y + m.h / 2 - 0.1, m.z)
        dummy.scale.set(m.r, m.h, m.r * 0.8)
        dummy.rotation.set(0, i * 0.6, 0)
        dummy.updateMatrix()
        mesasRef.current!.setMatrixAt(i, dummy.matrix)
      })
      mesasRef.current.instanceMatrix.needsUpdate = true
    }
    if (panelsRef.current) {
      panels.forEach((p, i) => {
        dummy.position.set(p.x, GROUND_Y + 0.55, p.z)
        dummy.scale.set(1.1, 0.08, 0.7)
        dummy.rotation.set(0.45, 0, 0)
        dummy.updateMatrix()
        panelsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      panelsRef.current.instanceMatrix.needsUpdate = true
    }
    if (strutsRef.current) {
      panels.forEach((p, i) => {
        dummy.position.set(p.x, GROUND_Y - 3.6, -1.7)
        dummy.scale.set(0.5, 6.8, 0.5)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        strutsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      strutsRef.current.instanceMatrix.needsUpdate = true
    }
  }, [mesas, panels])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    bladeRefs.current.forEach((g, i) => {
      if (g) g.rotation.z = -t * 2.2 - i * 1.1
    })
  })

  return (
    <group>
      {/* Flat-topped red sandstone mesas */}
      <instancedMesh ref={mesasRef} args={[undefined, undefined, mesas.length]}>
        <cylinderGeometry args={[0.62, 1, 1, 6]} />
        <meshStandardMaterial color="#8c3b2b" flatShading roughness={0.85} />
      </instancedMesh>
      {/* Tilted reflective solar arrays */}
      <instancedMesh ref={panelsRef} args={[undefined, undefined, panels.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1f497d" emissive="#ffb547" emissiveIntensity={0.22} metalness={0.8} roughness={0.18} />
      </instancedMesh>
      {/* Low-poly wind turbines */}
      {turbines.map((tb, i) => (
        <group key={i} position={[tb.x, GROUND_Y, tb.z]}>
          <mesh position={[0, 2.3, 0]}>
            <cylinderGeometry args={[0.08, 0.16, 4.6, 8]} />
            <meshStandardMaterial color="#e8ded0" roughness={0.4} />
          </mesh>
          <group
            position={[0, 4.55, 0.14]}
            ref={(el) => {
              bladeRefs.current[i] = el
            }}
          >
            {[0, 1, 2].map((b) => (
              <mesh key={b} rotation={[0, 0, (b * Math.PI * 2) / 3]} position={[0, 0, 0]}>
                <boxGeometry args={[0.1, 1.5, 0.04]} />
                <meshStandardMaterial color="#fff3de" />
              </mesh>
            ))}
          </group>
        </group>
      ))}
      {/* Underground terracotta heat-shielded conduits */}
      <instancedMesh ref={strutsRef} args={[undefined, undefined, panels.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4a261e" roughness={0.8} />
      </instancedMesh>
      <mesh position={[centerX, GROUND_Y - 1.6, -1.2]}>
        <boxGeometry args={[span, 0.18, 0.18]} />
        <meshBasicMaterial color="#ffb547" />
      </mesh>
    </group>
  )
}

/** 5. Coastal Landing — suspension bridge, striped lighthouse with beam, brick coastal cable vault */
function CoastChunk({ startX, endX, seed, frame }: Chunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const beamRef = useRef<THREE.Mesh>(null)
  const piersRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(12, endX - startX)
  const centerX = (startX + endX) / 2

  const piers = useMemo(() => {
    const rand = seeded(seed)
    const count = Math.min(18, Math.max(4, Math.floor(span / 4.8)))
    return Array.from({ length: count }, (_, i) => ({
      x: startX + ((i + 0.5) / count) * span,
      h: 7.4 + rand() * 0.8,
    }))
  }, [startX, span, seed])

  useEffect(() => {
    if (piersRef.current) {
      piers.forEach((p, i) => {
        dummy.position.set(p.x, GROUND_Y - 4.0, -1.6)
        dummy.scale.set(0.75, p.h, 0.9)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        piersRef.current!.setMatrixAt(i, dummy.matrix)
      })
      piersRef.current.instanceMatrix.needsUpdate = true
    }
  }, [piers])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    if (beamRef.current) {
      beamRef.current.rotation.z = -0.25 + Math.sin(t * 1.4) * 0.18
    }
  })

  const bridgeHalf = Math.min(6.5, span * 0.28)
  const lighthouseX = endX - Math.min(4.2, span * 0.18)

  return (
    <group>
      {/* Stylized Suspension Bridge */}
      <group position={[centerX - span * 0.08, GROUND_Y, -5.5]}>
        {[-bridgeHalf, bridgeHalf].map((tx, i) => (
          <group key={i} position={[tx, 0, 0]}>
            <mesh position={[-0.4, 3.1, 0]}>
              <boxGeometry args={[0.32, 6.2, 0.32]} />
              <meshStandardMaterial color="#c94028" roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[0.4, 3.1, 0]}>
              <boxGeometry args={[0.32, 6.2, 0.32]} />
              <meshStandardMaterial color="#c94028" roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[0, 4.8, 0]}>
              <boxGeometry args={[1.1, 0.24, 0.36]} />
              <meshStandardMaterial color="#ff8451" />
            </mesh>
            <mesh position={[0, 2.8, 0]}>
              <boxGeometry args={[1.1, 0.24, 0.36]} />
              <meshStandardMaterial color="#ff8451" />
            </mesh>
          </group>
        ))}
        {/* Bridge deck */}
        <mesh position={[0, 1.45, 0]}>
          <boxGeometry args={[bridgeHalf * 3.1, 0.28, 0.7]} />
          <meshStandardMaterial color="#b83a24" roughness={0.5} />
        </mesh>
        {/* Deck lights */}
        <mesh position={[0, 1.66, 0.36]}>
          <boxGeometry args={[bridgeHalf * 3.0, 0.08, 0.08]} />
          <meshBasicMaterial color="#ffd991" />
        </mesh>
      </group>

      {/* Striped Coastal Lighthouse with sweeping beam */}
      <group position={[lighthouseX, GROUND_Y, -3.2]}>
        <mesh position={[0, 1.8, 0]}>
          <cylinderGeometry args={[0.36, 0.62, 3.6, 10]} />
          <meshStandardMaterial color="#f5e6cc" roughness={0.6} />
        </mesh>
        <mesh position={[0, 2.3, 0]}>
          <cylinderGeometry args={[0.44, 0.5, 0.72, 10]} />
          <meshStandardMaterial color="#d4452c" roughness={0.55} />
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.55, 10]} />
          <meshBasicMaterial color="#ffe599" />
        </mesh>
        <mesh position={[0, 4.35, 0]}>
          <coneGeometry args={[0.45, 0.45, 10]} />
          <meshStandardMaterial color="#1f2536" />
        </mesh>
        <mesh ref={beamRef} position={[2.8, 3.9, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[1.1, 5.6, 12, 1, true]} />
          <meshBasicMaterial
            color="#ffe599"
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Underground coastal heritage piers + landing station conduit */}
      <instancedMesh ref={piersRef} args={[undefined, undefined, piers.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3d3242" roughness={0.8} />
      </instancedMesh>
      <mesh position={[centerX, GROUND_Y - 1.5, -1.2]}>
        <boxGeometry args={[span, 0.16, 0.16]} />
        <meshBasicMaterial color="#ff8a47" />
      </mesh>
    </group>
  )
}

export default function LandBiomes({
  route,
  plan,
  frame,
}: {
  route: FiberRoute
  plan: BiomePlan
  frame: MutableRefObject<FrameSnapshot>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const chunks = useMemo(() => buildLandChunks(route, plan), [route, plan])

  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.visible = frame.current.reveal > 0.02
    }
  })

  return (
    <group ref={groupRef} visible={false}>
      {chunks.map((chunk, idx) => {
        const key = `${chunk.id}-${idx}`
        switch (chunk.id) {
          case 'canopy':
            return <CanopyChunk key={key} {...chunk} />
          case 'neon':
            return <NeonChunk key={key} {...chunk} frame={frame} />
          case 'alpine':
            return <AlpineChunk key={key} {...chunk} />
          case 'canyon':
            return <CanyonChunk key={key} {...chunk} frame={frame} />
          case 'coast':
            return <CoastChunk key={key} {...chunk} frame={frame} />
        }
      })}
    </group>
  )
}
