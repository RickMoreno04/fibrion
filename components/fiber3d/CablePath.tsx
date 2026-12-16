'use client'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { boostCount, clamp } from '@/lib/timeline/run'
import { tiers, type Outcome } from '@/lib/tiers'
import type { FiberRoute } from '@/lib/timeline/fiber'
import { repeaterStops, toX, toY, type FrameSnapshot } from './coords'

const dummy = new THREE.Object3D()
const scratchColor = new THREE.Color()

function buildPathCurve(route: FiberRoute) {
  const pts = route.points.map((p) => new THREE.Vector3(toX(p.x), toY(p.y), 0))
  const curve = new THREE.CurvePath<THREE.Vector3>()
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].distanceToSquared(pts[i - 1]) > 0.0001) {
      curve.add(new THREE.LineCurve3(pts[i - 1], pts[i]))
    }
  }
  return curve
}

function RepeaterGate({
  x,
  y,
  dist,
  gateIndex,
  frame,
}: {
  x: number
  y: number
  dist: number
  gateIndex: number
  frame: MutableRefObject<FrameSnapshot>
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const coreMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const beaconMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const beamRef = useRef<THREE.Mesh>(null)

  const gateTone = tiers[Math.min(6, gateIndex + 3)].color

  useFrame(() => {
    const f = frame.current
    const passed = f.d >= dist - 8
    const charging = f.paused && Math.abs(f.d - dist) < 60
    const t = f.reduced ? 0 : f.time

    if (ringRef.current) {
      ringRef.current.rotation.z = t * (charging ? 6.5 : passed ? 2.4 : 0.9) + gateIndex
      const sc = charging ? 1.18 + Math.sin(t * 18) * 0.08 : passed ? 1.08 : 1
      ringRef.current.scale.set(sc, sc, 1)
    }
    if (coreMatRef.current) {
      coreMatRef.current.color.set(passed || charging ? gateTone : '#ffb355')
      coreMatRef.current.opacity = charging ? 0.95 : passed ? 0.85 : 0.5
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.color.set(passed || charging ? gateTone : '#ff9a3d')
    }
    if (beamRef.current) {
      beamRef.current.visible = charging || (passed && Math.abs(f.d - dist) < 120)
      if (beamRef.current.visible) {
        const mat = beamRef.current.material as THREE.MeshBasicMaterial
        mat.color.set(gateTone)
        mat.opacity = charging ? 0.42 + Math.sin(t * 16) * 0.14 : 0.22
      }
    }
  })

  return (
    <group position={[toX(x), toY(y), 0]}>
      {/* Hexagonal metallic archway housing angled at 3/4 view so the portal ring reads clearly */}
      <mesh rotation={[0, Math.PI * 0.32, 0]}>
        <torusGeometry args={[1.42, 0.17, 6, 6]} />
        <meshStandardMaterial color="#4b5c7a" metalness={0.75} roughness={0.25} />
      </mesh>
      {/* Top & bottom industrial clamps */}
      <mesh position={[0, 1.55, 0]}>
        <boxGeometry args={[0.92, 0.34, 1.15]} />
        <meshStandardMaterial color="#253047" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, -1.55, 0]}>
        <boxGeometry args={[0.92, 0.34, 1.15]} />
        <meshStandardMaterial color="#253047" metalness={0.65} roughness={0.35} />
      </mesh>
      {/* Beacon indicator strip */}
      <mesh position={[0, 1.76, 0.35]}>
        <boxGeometry args={[0.64, 0.14, 0.24]} />
        <meshBasicMaterial ref={beaconMatRef} color="#ff9a3d" />
      </mesh>
      {/* Rotating energy booster ring */}
      <mesh ref={ringRef} rotation={[0, Math.PI * 0.32, 0]}>
        <torusGeometry args={[1.08, 0.09, 8, 20]} />
        <meshBasicMaterial
          ref={coreMatRef}
          color="#ffb355"
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Vertical energy surge curtain when charging/firing */}
      <mesh ref={beamRef} visible={false} position={[0, 2.2, -0.1]}>
        <planeGeometry args={[0.42, 5.8]} />
        <meshBasicMaterial
          color={gateTone}
          transparent
          opacity={0.32}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

export default function CablePath({
  route,
  tier,
  frame,
}: {
  route: FiberRoute
  tier: Outcome
  frame: MutableRefObject<FrameSnapshot>
}) {
  const cableGroupRef = useRef<THREE.Group>(null)
  const riserRef = useRef<THREE.Mesh>(null)
  const pulseRef = useRef<THREE.Mesh>(null)
  const satRef = useRef<THREE.Group>(null)
  const orbitBeamRef = useRef<THREE.Mesh>(null)
  const coreMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const clampsRef = useRef<THREE.InstancedMesh>(null)

  const { outerGeo, coreGeo, clampData, gates } = useMemo(() => {
    const curve = buildPathCurve(route)
    const segs = Math.min(240, Math.max(48, Math.round(route.total / 26)))
    const outer = new THREE.TubeGeometry(curve, segs, 0.34, 8, false)
    const core = new THREE.TubeGeometry(curve, segs, 0.13, 6, false)

    // Precompute armored cable clamp collars along the route
    const step = route.ocean ? 32 : 58
    const clamps: { x: number; y: number; angle: number; armored: boolean }[] = []
    for (let dist = route.distances[2] + 24; dist < route.total - 24; dist += step) {
      const p = route.sample(dist)
      const q = route.sample(dist + 4)
      const inOcean = Boolean(route.ocean && p.x >= route.ocean.start && p.x <= route.ocean.end)
      clamps.push({
        x: toX(p.x),
        y: toY(p.y),
        angle: Math.atan2(toY(q.y) - toY(p.y), toX(q.x) - toX(p.x)),
        armored: inOcean,
      })
    }
    return {
      outerGeo: outer,
      coreGeo: core,
      clampData: clamps,
      gates: repeaterStops(route, boostCount(tier)),
    }
  }, [route, tier])

  useEffect(() => {
    return () => {
      outerGeo.dispose()
      coreGeo.dispose()
    }
  }, [outerGeo, coreGeo])

  // Populate instanced clamp matrices once per route rebuild
  useEffect(() => {
    const mesh = clampsRef.current
    if (!mesh) return
    const armorColor = new THREE.Color('#f58a31')
    const steelColor = new THREE.Color('#6f81a8')
    clampData.forEach((c, i) => {
      dummy.position.set(c.x, c.y, 0)
      dummy.rotation.set(0, 0, c.angle)
      dummy.scale.set(c.armored ? 1.55 : 0.75, c.armored ? 1.25 : 1.05, c.armored ? 1.25 : 1.05)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, c.armored && i % 4 === 0 ? armorColor : steelColor)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [clampData])

  useFrame(() => {
    const f = frame.current
    const t = f.reduced ? 0 : f.time
    const showUnderground = f.reveal > 0.02

    if (cableGroupRef.current) {
      cableGroupRef.current.visible = showUnderground
    }

    if (coreMatRef.current) {
      scratchColor.set(f.moving ? f.tone : '#ff761c')
      coreMatRef.current.color.copy(scratchColor)
    }

    // Glowing vertical riser shaft connecting server hall pad to subterranean trunk
    if (riserRef.current) {
      const revealBeam = f.moving ? clamp(f.cameraY / 70) * clamp(1 - f.cameraY / 260) : 0
      riserRef.current.visible = revealBeam > 0.01
      if (riserRef.current.visible) {
        const rx = f.receiving ? toX(route.length) : 0
        riserRef.current.position.set(rx, -6.5, 0.2)
        const mat = riserRef.current.material as THREE.MeshBasicMaterial
        mat.opacity = revealBeam * 0.85
        mat.color.set(f.tone)
      }
    }

    // Traveling optical energy pulse along the cable right at Pip
    if (pulseRef.current) {
      pulseRef.current.visible = f.moving && showUnderground && f.arrival < 0
      if (pulseRef.current.visible) {
        pulseRef.current.position.set(toX(f.packetX) - 1.4, toY(f.packetY), 0.12)
        const mat = pulseRef.current.material as THREE.MeshBasicMaterial
        mat.color.set(f.tone)
      }
    }

    // Tier 6 Orbit Uplink Beam + 3D Satellite
    const showOrbit = f.moving && f.tier === 6 && f.boost >= 3 && f.crossing
    if (orbitBeamRef.current) {
      orbitBeamRef.current.visible = showOrbit
      if (showOrbit) {
        orbitBeamRef.current.position.set(toX(f.cameraX) + 5.5, -6.2, -3.5)
        const mat = orbitBeamRef.current.material as THREE.MeshBasicMaterial
        mat.opacity = 0.24 + Math.sin(t * 7) * 0.08
      }
    }
    if (satRef.current) {
      satRef.current.visible = showOrbit
      if (showOrbit) {
        satRef.current.position.set(toX(f.cameraX) + 5.5 + Math.sin(t * 1.1) * 0.6, -7.2 + Math.cos(t * 1.3) * 0.35, -3.5)
        satRef.current.rotation.set(0.25, t * 0.6, -0.28)
      }
    }
  })

  return (
    <group>
      {/* Vertical riser energy beam during descent / ascent */}
      <mesh ref={riserRef} visible={false}>
        <planeGeometry args={[0.22, 13.5]} />
        <meshBasicMaterial
          color="#ff7a1c"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Underground / subsea cable assembly */}
      <group ref={cableGroupRef} visible={false}>
        {/* Outer armored conduit sheath */}
        <mesh geometry={outerGeo}>
          <meshStandardMaterial
            color={route.ocean ? '#1c2b4d' : '#252936'}
            roughness={0.45}
            metalness={0.68}
            transparent
            opacity={0.86}
          />
        </mesh>

        {/* Inner glowing fiber-optic light core */}
        <mesh geometry={coreGeo} position={[0, 0, 0.14]}>
          <meshBasicMaterial ref={coreMatRef} color="#ff7a1c" />
        </mesh>

        {/* Instanced cable clamps / subsea armor housings */}
        {clampData.length > 0 && (
          <instancedMesh ref={clampsRef} args={[undefined, undefined, clampData.length]}>
            <boxGeometry args={[0.38, 0.92, 0.92]} />
            <meshStandardMaterial color="#ffffff" metalness={0.72} roughness={0.32} />
          </instancedMesh>
        )}

        {/* Active light surge capsule aligned horizontally along the cable */}
        <mesh ref={pulseRef} visible={false} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.2, 2.1, 6, 10]} />
          <meshBasicMaterial
            color="#3ddcff"
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* 3D Optical Repeater Boost Gates */}
        {gates.map((g) => (
          <RepeaterGate key={g.index} x={g.x} y={g.y} dist={g.dist} gateIndex={g.index} frame={frame} />
        ))}
      </group>

      {/* Tier 6 Orbital Uplink Beam & 3D Low-Poly Satellite */}
      <mesh ref={orbitBeamRef} visible={false}>
        <cylinderGeometry args={[0.28, 1.35, 22, 16, 1, true]} />
        <meshBasicMaterial
          color="#b8f4ff"
          transparent
          opacity={0.25}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <group ref={satRef} visible={false}>
        {/* Gold satellite core */}
        <mesh>
          <boxGeometry args={[0.9, 1.0, 0.85]} />
          <meshStandardMaterial color="#ffba48" metalness={0.8} roughness={0.22} />
        </mesh>
        {/* Dish */}
        <mesh position={[0, -0.68, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.52, 0.32, 12]} />
          <meshStandardMaterial color="#e6eefc" metalness={0.5} roughness={0.3} />
        </mesh>
        {/* Left & Right solar wings */}
        <mesh position={[-1.65, 0, 0]}>
          <boxGeometry args={[1.9, 0.82, 0.08]} />
          <meshStandardMaterial color="#2a57c9" emissive="#2a57c9" emissiveIntensity={0.45} metalness={0.6} roughness={0.2} />
        </mesh>
        <mesh position={[1.65, 0, 0]}>
          <boxGeometry args={[1.9, 0.82, 0.08]} />
          <meshStandardMaterial color="#2a57c9" emissive="#2a57c9" emissiveIntensity={0.45} metalness={0.6} roughness={0.2} />
        </mesh>
      </group>
    </group>
  )
}
