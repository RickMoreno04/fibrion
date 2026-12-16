'use client'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { BiomePlan, SeaBiomeId } from '@/lib/biomes'
import type { FiberRoute } from '@/lib/timeline/fiber'
import { seeded, toX, type FrameSnapshot } from '../coords'

const SEABED_Y = -14.2
const dummy = new THREE.Object3D()
const tmpColor = new THREE.Color()

type SeaChunk = {
  id: SeaBiomeId
  startX: number
  endX: number
  seed: number
}

function buildSeaChunks(route: FiberRoute, plan: BiomePlan): SeaChunk[] {
  if (!route.ocean || !plan.sea.length) return []
  const start = toX(route.ocean.start)
  const end = toX(route.ocean.end)
  const seg = (end - start) / plan.sea.length
  return plan.sea.map((b, i) => ({
    id: b.id as SeaBiomeId,
    startX: start + seg * i,
    endX: start + seg * (i + 1),
    seed: 701 + i * 89 + route.options.area * 53,
  }))
}

/** 1. Coral Shelf — sunlit god-rays, colorful 3D coral formations, schooling tropical fish, sandy ripples */
function CoralChunk({ startX, endX, seed, frame }: SeaChunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const coralsRef = useRef<THREE.InstancedMesh>(null)
  const fishRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(10, endX - startX)
  const centerX = (startX + endX) / 2

  const { corals, fishData } = useMemo(() => {
    const rand = seeded(seed)
    const cCount = Math.min(24, Math.max(8, Math.floor(span / 1.4)))
    const palette = ['#ff7c5c', '#ffba52', '#f26bb8', '#48e5c2', '#ff9b70']
    const cList = Array.from({ length: cCount }, (_, i) => ({
      x: startX + ((i + rand() * 0.6) / cCount) * span,
      r: 0.45 + rand() * 0.75,
      h: 0.9 + rand() * 1.9,
      z: -2.2 - rand() * 4.2,
      color: palette[Math.floor(rand() * palette.length)],
    }))
    const fList = Array.from({ length: 18 }, (_, i) => ({
      offsetX: rand() * span,
      baseY: SEABED_Y + 2.2 + rand() * 5.2,
      z: -2.5 - rand() * 3.5,
      speed: 0.9 + rand() * 0.9,
      dir: i % 2 === 0 ? 1 : -1,
      phase: rand() * Math.PI * 2,
      color: i % 3 === 0 ? '#ffe875' : '#ff9838',
    }))
    return { corals: cList, fishData: fList }
  }, [startX, span, seed])

  useEffect(() => {
    if (coralsRef.current) {
      corals.forEach((c, i) => {
        dummy.position.set(c.x, SEABED_Y + c.h * 0.42, c.z)
        dummy.scale.set(c.r, c.h, c.r)
        dummy.rotation.set(0, i * 0.7, (i % 3 - 1) * 0.14)
        dummy.updateMatrix()
        coralsRef.current!.setMatrixAt(i, dummy.matrix)
        coralsRef.current!.setColorAt(i, tmpColor.set(c.color))
      })
      coralsRef.current.instanceMatrix.needsUpdate = true
      if (coralsRef.current.instanceColor) coralsRef.current.instanceColor.needsUpdate = true
    }
    if (fishRef.current) {
      fishData.forEach((f, i) => fishRef.current!.setColorAt(i, tmpColor.set(f.color)))
      if (fishRef.current.instanceColor) fishRef.current.instanceColor.needsUpdate = true
    }
  }, [corals, fishData])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    if (fishRef.current) {
      fishData.forEach((fd, i) => {
        const localX = (((fd.offsetX + t * fd.speed * fd.dir) % span) + span) % span
        dummy.position.set(startX + localX, fd.baseY + Math.sin(t * 2.4 + fd.phase) * 0.35, fd.z)
        dummy.scale.set(0.45, 0.22, 0.16)
        dummy.rotation.set(0, fd.dir > 0 ? 0 : Math.PI, Math.sin(t * 7 + fd.phase) * 0.08)
        dummy.updateMatrix()
        fishRef.current!.setMatrixAt(i, dummy.matrix)
      })
      fishRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Angled volumetric sunbeams */}
      {[-0.32, 0, 0.32].map((frac, i) => (
        <mesh key={i} position={[centerX + span * frac, SEABED_Y + 5.2, -7.5]} rotation={[0, 0, -0.22]}>
          <planeGeometry args={[2.1, 12.5]} />
          <meshBasicMaterial
            color="#a6fff9"
            transparent
            opacity={0.14}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
      {/* Sculpted 3D coral formations */}
      <instancedMesh ref={coralsRef} args={[undefined, undefined, corals.length]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#ffffff" flatShading roughness={0.6} />
      </instancedMesh>
      {/* Swimming tropical fish school */}
      <instancedMesh ref={fishRef} args={[undefined, undefined, fishData.length]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffb84d" emissiveIntensity={0.35} flatShading />
      </instancedMesh>
    </group>
  )
}

/** 2. Kelp Cathedral — swaying instanced kelp stalks, drifting sea snow, gliding 3D manta ray, basalt rocks */
function KelpChunk({ startX, endX, seed, frame }: SeaChunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const kelpRef = useRef<THREE.InstancedMesh>(null)
  const rocksRef = useRef<THREE.InstancedMesh>(null)
  const mantaRef = useRef<THREE.Group>(null)
  const span = Math.max(10, endX - startX)

  const { stalks, rocks } = useMemo(() => {
    const rand = seeded(seed)
    const kCount = Math.min(34, Math.max(12, Math.floor(span / 0.9)))
    const kList = Array.from({ length: kCount }, (_, i) => ({
      x: startX + ((i + rand() * 0.5) / kCount) * span,
      h: 3.2 + rand() * 4.4,
      z: -2.0 - rand() * 5.2,
      phase: rand() * Math.PI * 2,
      color: i % 3 === 0 ? '#4be08a' : '#187a63',
    }))
    const rCount = Math.min(14, Math.max(4, Math.floor(span / 3.2)))
    const rList = Array.from({ length: rCount }, (_, i) => ({
      x: startX + ((i + 0.5) / rCount) * span,
      s: 0.7 + rand() * 1.1,
      z: -2.4 - rand() * 3.0,
    }))
    return { stalks: kList, rocks: rList }
  }, [startX, span, seed])

  useEffect(() => {
    if (kelpRef.current) {
      stalks.forEach((s, i) => kelpRef.current!.setColorAt(i, tmpColor.set(s.color)))
      if (kelpRef.current.instanceColor) kelpRef.current.instanceColor.needsUpdate = true
    }
    if (rocksRef.current) {
      rocks.forEach((r, i) => {
        dummy.position.set(r.x, SEABED_Y + r.s * 0.32, r.z)
        dummy.scale.set(r.s * 1.4, r.s * 0.75, r.s)
        dummy.rotation.set(0, i * 1.1, 0)
        dummy.updateMatrix()
        rocksRef.current!.setMatrixAt(i, dummy.matrix)
      })
      rocksRef.current.instanceMatrix.needsUpdate = true
    }
  }, [stalks, rocks])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    if (kelpRef.current) {
      stalks.forEach((s, i) => {
        const sway = Math.sin(t * 1.6 + s.phase) * 0.16
        dummy.position.set(s.x + sway * s.h * 0.3, SEABED_Y + s.h * 0.5, s.z)
        dummy.scale.set(0.24, s.h, 0.14)
        dummy.rotation.set(0, 0, sway)
        dummy.updateMatrix()
        kelpRef.current!.setMatrixAt(i, dummy.matrix)
      })
      kelpRef.current.instanceMatrix.needsUpdate = true
    }
    if (mantaRef.current) {
      const u = (t * 0.14) % 1
      mantaRef.current.position.set(startX + span * (1 - u), SEABED_Y + 5.8 + Math.sin(t * 1.5) * 0.7, -4.4)
      mantaRef.current.rotation.z = Math.sin(t * 2.2) * 0.12
    }
  })

  return (
    <group>
      {/* Swaying kelp forest */}
      <instancedMesh ref={kelpRef} args={[undefined, undefined, stalks.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </instancedMesh>
      {/* Mossy basalt seabed boulders */}
      <instancedMesh ref={rocksRef} args={[undefined, undefined, rocks.length]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#18383b" flatShading roughness={0.85} />
      </instancedMesh>
      {/* Gliding 3D Manta Ray */}
      <group ref={mantaRef} position={[startX + span * 0.5, SEABED_Y + 5.8, -4.4]}>
        <mesh scale={[2.1, 0.18, 1.3]}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#0b243b" emissive="#57f2a5" emissiveIntensity={0.22} flatShading />
        </mesh>
        <mesh position={[2.2, -0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.1, 1.6, 5]} />
          <meshStandardMaterial color="#0b243b" />
        </mesh>
      </group>
    </group>
  )
}

/** 3. Twilight Drop-Off — deep underwater canyon cliffs, glowing translucent jellyfish, seabed survey beacons */
function DropoffChunk({ startX, endX, seed, frame }: SeaChunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const cliffsRef = useRef<THREE.InstancedMesh>(null)
  const jelliesRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(10, endX - startX)

  const { cliffs, jellies } = useMemo(() => {
    const rand = seeded(seed)
    const cCount = Math.min(14, Math.max(5, Math.floor(span / 3.4)))
    const cList = Array.from({ length: cCount }, (_, i) => ({
      x: startX + ((i + 0.5) / cCount) * span,
      w: 2.2 + rand() * 2.4,
      h: 2.4 + rand() * 4.8,
      z: -6.8 - rand() * 4.6,
    }))
    const jCount = Math.min(14, Math.max(6, Math.floor(span / 2.2)))
    const jList = Array.from({ length: jCount }, (_, i) => ({
      x: startX + ((i + 0.4 + rand() * 0.3) / jCount) * span,
      y: SEABED_Y + 2.4 + rand() * 5.4,
      z: -2.4 - rand() * 4.0,
      scale: 0.45 + rand() * 0.4,
      phase: rand() * Math.PI * 2,
      color: i % 2 === 0 ? '#d882ff' : '#58dcff',
    }))
    return { cliffs: cList, jellies: jList }
  }, [startX, span, seed])

  useEffect(() => {
    if (cliffsRef.current) {
      cliffs.forEach((c, i) => {
        dummy.position.set(c.x, SEABED_Y + c.h * 0.45, c.z)
        dummy.scale.set(c.w, c.h, c.w * 0.8)
        dummy.rotation.set(0, i * 0.5, 0)
        dummy.updateMatrix()
        cliffsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      cliffsRef.current.instanceMatrix.needsUpdate = true
    }
    if (jelliesRef.current) {
      jellies.forEach((j, i) => jelliesRef.current!.setColorAt(i, tmpColor.set(j.color)))
      if (jelliesRef.current.instanceColor) jelliesRef.current.instanceColor.needsUpdate = true
    }
  }, [cliffs, jellies])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    if (jelliesRef.current) {
      jellies.forEach((j, i) => {
        const pulse = 1 + Math.sin(t * 2.6 + j.phase) * 0.16
        dummy.position.set(j.x + Math.sin(t * 0.7 + j.phase) * 0.35, j.y + Math.sin(t * 1.4 + j.phase) * 0.5, j.z)
        dummy.scale.set(j.scale * pulse, j.scale * 0.72 / pulse, j.scale * pulse)
        dummy.rotation.set(0, 0, Math.sin(t + j.phase) * 0.12)
        dummy.updateMatrix()
        jelliesRef.current!.setMatrixAt(i, dummy.matrix)
      })
      jelliesRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Stepped underwater continental canyon cliffs */}
      <instancedMesh ref={cliffsRef} args={[undefined, undefined, cliffs.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#12214f" flatShading roughness={0.85} />
      </instancedMesh>
      {/* Glowing pulsing bioluminescent jellyfish */}
      <instancedMesh ref={jelliesRef} args={[undefined, undefined, jellies.length]}>
        <sphereGeometry args={[1, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#c07bff"
          emissiveIntensity={0.85}
          transparent
          opacity={0.78}
        />
      </instancedMesh>
    </group>
  )
}

/** 4. Abyssal Thermal Vents — jagged volcanic chimneys, glowing magma plumes, bioluminescent deep-sea sparks */
function AbyssChunk({ startX, endX, seed, frame }: SeaChunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const ventsRef = useRef<THREE.InstancedMesh>(null)
  const plumesRef = useRef<THREE.InstancedMesh>(null)
  const bioRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(10, endX - startX)

  const { vents, plumes, bio } = useMemo(() => {
    const rand = seeded(seed)
    const vCount = Math.min(12, Math.max(4, Math.floor(span / 3.4)))
    const vList = Array.from({ length: vCount }, (_, i) => ({
      x: startX + ((i + 0.5) / vCount) * span,
      h: 1.8 + rand() * 2.4,
      r: 0.65 + rand() * 0.6,
      z: -2.6 - rand() * 3.8,
    }))
    const pList = Array.from({ length: 26 }, (_, i) => ({
      ventIdx: i % vList.length,
      phase: rand(),
      drift: (rand() - 0.5) * 0.7,
    }))
    const bList = Array.from({ length: 24 }, (_, i) => ({
      x: startX + rand() * span,
      y: SEABED_Y + 1.5 + rand() * 7.2,
      z: -2.0 - rand() * 5.0,
      phase: rand() * Math.PI * 2,
      color: i % 2 === 0 ? '#3ddcff' : '#ff6fb5',
    }))
    return { vents: vList, plumes: pList, bio: bList }
  }, [startX, span, seed])

  useEffect(() => {
    if (ventsRef.current) {
      vents.forEach((v, i) => {
        dummy.position.set(v.x, SEABED_Y + v.h * 0.45, v.z)
        dummy.scale.set(v.r, v.h, v.r)
        dummy.rotation.set(0, i * 0.8, 0)
        dummy.updateMatrix()
        ventsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      ventsRef.current.instanceMatrix.needsUpdate = true
    }
    if (bioRef.current) {
      bio.forEach((b, i) => bioRef.current!.setColorAt(i, tmpColor.set(b.color)))
      if (bioRef.current.instanceColor) bioRef.current.instanceColor.needsUpdate = true
    }
  }, [vents, bio])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    if (plumesRef.current) {
      plumes.forEach((p, i) => {
        const v = vents[p.ventIdx]
        const age = (p.phase + t * 0.45) % 1
        dummy.position.set(
          v.x + Math.sin(age * 6 + i) * 0.25 + p.drift * age,
          SEABED_Y + v.h * 0.85 + age * 5.2,
          v.z,
        )
        const sc = Math.sin(age * Math.PI) * 0.34
        dummy.scale.set(sc, sc * 1.4, sc)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        plumesRef.current!.setMatrixAt(i, dummy.matrix)
      })
      plumesRef.current.instanceMatrix.needsUpdate = true
    }
    if (bioRef.current) {
      bio.forEach((b, i) => {
        const sc = 0.08 + Math.max(0, Math.sin(t * 2.5 + b.phase)) * 0.1
        dummy.position.set(b.x, b.y + Math.sin(t + b.phase) * 0.3, b.z)
        dummy.scale.set(sc, sc, sc)
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        bioRef.current!.setMatrixAt(i, dummy.matrix)
      })
      bioRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Jagged hydrothermal chimneys */}
      <instancedMesh ref={ventsRef} args={[undefined, undefined, vents.length]}>
        <cylinderGeometry args={[0.35, 1, 1, 6]} />
        <meshStandardMaterial color="#18121f" emissive="#ff4a2e" emissiveIntensity={0.25} flatShading roughness={0.9} />
      </instancedMesh>
      {/* Rising glowing thermal vent plumes */}
      <instancedMesh ref={plumesRef} args={[undefined, undefined, plumes.length]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#ff6a33"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
      {/* Bioluminescent abyssal plankton sparks */}
      <instancedMesh ref={bioRef} args={[undefined, undefined, bio.length]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}

/** 5. Arctic Under-Ice Shelf — hanging translucent icebergs, refracted cyan shafts, crystalline floor spires */
function ArcticChunk({ startX, endX, seed, frame }: SeaChunk & { frame: MutableRefObject<FrameSnapshot> }) {
  const bergsRef = useRef<THREE.InstancedMesh>(null)
  const spiresRef = useRef<THREE.InstancedMesh>(null)
  const span = Math.max(10, endX - startX)
  const centerX = (startX + endX) / 2

  const { bergs, spires } = useMemo(() => {
    const rand = seeded(seed)
    const bCount = Math.min(12, Math.max(4, Math.floor(span / 3.8)))
    const bList = Array.from({ length: bCount }, (_, i) => ({
      x: startX + ((i + 0.5) / bCount) * span,
      r: 1.6 + rand() * 1.9,
      h: 2.6 + rand() * 3.2,
      z: -3.2 - rand() * 5.2,
      phase: rand() * Math.PI * 2,
    }))
    const sCount = Math.min(16, Math.max(5, Math.floor(span / 2.6)))
    const sList = Array.from({ length: sCount }, (_, i) => ({
      x: startX + ((i + 0.5) / sCount) * span,
      h: 1.0 + rand() * 1.8,
      z: -2.0 - rand() * 3.2,
    }))
    return { bergs: bList, spires: sList }
  }, [startX, span, seed])

  useEffect(() => {
    if (spiresRef.current) {
      spires.forEach((s, i) => {
        dummy.position.set(s.x, SEABED_Y + s.h * 0.45, s.z)
        dummy.scale.set(0.55, s.h, 0.55)
        dummy.rotation.set(0, i * 0.7, (i % 3 - 1) * 0.12)
        dummy.updateMatrix()
        spiresRef.current!.setMatrixAt(i, dummy.matrix)
      })
      spiresRef.current.instanceMatrix.needsUpdate = true
    }
  }, [spires])

  useFrame(() => {
    const t = frame.current.reduced ? 0 : frame.current.time
    if (bergsRef.current) {
      bergs.forEach((b, i) => {
        // Inverted faceted icebergs bobbing gently beneath the frozen ocean lid
        dummy.position.set(b.x, SEABED_Y + 9.2 - b.h * 0.4 + Math.sin(t * 0.9 + b.phase) * 0.16, b.z)
        dummy.scale.set(b.r, b.h, b.r * 0.85)
        dummy.rotation.set(Math.PI, i * 0.8, Math.sin(t * 0.6 + b.phase) * 0.04)
        dummy.updateMatrix()
        bergsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      bergsRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Hanging faceted translucent icebergs */}
      <instancedMesh ref={bergsRef} args={[undefined, undefined, bergs.length]}>
        <coneGeometry args={[1, 1, 5]} />
        <meshStandardMaterial
          color="#a8f0ff"
          emissive="#4ad5ff"
          emissiveIntensity={0.25}
          flatShading
          transparent
          opacity={0.76}
          roughness={0.2}
        />
      </instancedMesh>
      {/* Refracted cyan light curtains */}
      {[-0.25, 0.25].map((frac, i) => (
        <mesh key={i} position={[centerX + span * frac, SEABED_Y + 4.8, -6.5]} rotation={[0, 0, 0.14]}>
          <planeGeometry args={[2.6, 11]} />
          <meshBasicMaterial
            color="#c2f7ff"
            transparent
            opacity={0.14}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
      {/* Crystalline seabed ice spires */}
      <instancedMesh ref={spiresRef} args={[undefined, undefined, spires.length]}>
        <coneGeometry args={[1, 1, 5]} />
        <meshStandardMaterial color="#60b8d9" emissive="#8cefff" emissiveIntensity={0.35} flatShading roughness={0.25} />
      </instancedMesh>
    </group>
  )
}

export default function SeaBiomes({
  route,
  plan,
  frame,
}: {
  route: FiberRoute
  plan: BiomePlan
  frame: MutableRefObject<FrameSnapshot>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const chunks = useMemo(() => buildSeaChunks(route, plan), [route, plan])

  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.visible = frame.current.reveal > 0.02 && Boolean(route.ocean)
    }
  })

  if (!chunks.length) return null

  return (
    <group ref={groupRef} visible={false}>
      {chunks.map((chunk, idx) => {
        const key = `${chunk.id}-${idx}`
        switch (chunk.id) {
          case 'coral':
            return <CoralChunk key={key} {...chunk} frame={frame} />
          case 'kelp':
            return <KelpChunk key={key} {...chunk} frame={frame} />
          case 'dropoff':
            return <DropoffChunk key={key} {...chunk} frame={frame} />
          case 'abyss':
            return <AbyssChunk key={key} {...chunk} frame={frame} />
          case 'arctic':
            return <ArcticChunk key={key} {...chunk} frame={frame} />
        }
      })}
    </group>
  )
}
