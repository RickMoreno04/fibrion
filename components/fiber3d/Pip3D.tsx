'use client'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { clamp } from '@/lib/timeline/run'
import { toX, toY, type FrameSnapshot } from './coords'

const TRAIL_COUNT = 18
const SPARK_COUNT = 16
const STREAK_COUNT = 22
const BURST_COUNT = 18

const dummy = new THREE.Object3D()
const scratchColor = new THREE.Color()
const whiteColor = new THREE.Color('#ffffff')

export default function Pip3D({ frame }: { frame: MutableRefObject<FrameSnapshot> }) {
  const rootRef = useRef<THREE.Group>(null)
  const bodyRef = useRef<THREE.Group>(null)
  const padRef = useRef<THREE.Group>(null)
  const haloRef = useRef<THREE.Mesh>(null)
  const leftEyeRef = useRef<THREE.Mesh>(null)
  const rightEyeRef = useRef<THREE.Mesh>(null)
  const mouthRef = useRef<THREE.Mesh>(null)
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const visorMatRef = useRef<THREE.MeshStandardMaterial>(null)

  const trailRef = useRef<THREE.InstancedMesh>(null)
  const sparksRef = useRef<THREE.InstancedMesh>(null)
  const streaksRef = useRef<THREE.InstancedMesh>(null)
  const burstRef = useRef<THREE.InstancedMesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)

  // Soft radial glow texture created once on client
  const glowTex = useMemo(() => {
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.38, 'rgba(255,255,255,0.45)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  useEffect(() => {
    return () => {
      glowTex?.dispose()
    }
  }, [glowTex])

  useFrame(() => {
    const f = frame.current
    const t = f.reduced ? 0 : f.time
    const px = toX(f.packetX)
    const py = toY(f.packetY)
    const settled = f.arrival >= 0 || f.paused
    const onPad = !f.moving ? 1 : 1 - clamp(f.packetY / 65)
    const hover = (1.65 + Math.sin(t * 3.1) * 0.14) * onPad
    const hop =
      f.moving && !f.route.staysBelow && !f.paused && settled && !f.reduced && f.tier
        ? Math.abs(Math.sin(f.arrival * 5.2)) * 0.42
        : 0

    // Position 3D Pip
    if (rootRef.current) {
      rootRef.current.position.set(px, py + hover + hop, 0.45)
      const baseScale = 0.85 * onPad + 0.68 * (1 - onPad)
      // Squash & stretch on boost
      const stretchX = f.moving && !settled && f.crossing ? 1 + f.boost * 0.08 + f.boostImpulse * 0.18 : 1
      const stretchY = 1 / Math.sqrt(stretchX)
      rootRef.current.scale.set(baseScale * stretchX, baseScale * stretchY, baseScale)
    }

    if (bodyRef.current) {
      if (!f.moving) {
        bodyRef.current.rotation.set(0.08, Math.sin(t * 1.4) * 0.24, Math.sin(t * 2.1) * 0.04)
      } else if (settled) {
        bodyRef.current.rotation.set(0.05, Math.sin(t * 2.2) * 0.18, f.tier ? Math.sin(t * 6) * 0.06 : 0.14)
      } else if (f.crossing) {
        bodyRef.current.rotation.set(0.06, 0.32, -0.22 - f.boost * 0.04)
      } else if (f.receiving) {
        bodyRef.current.rotation.set(-0.22, 0.15, 0)
      } else {
        bodyRef.current.rotation.set(0.28, 0.15, 0)
      }
    }

    // Core & halo color tracks tier/boost tone
    scratchColor.set(f.moving ? f.tone : '#ff761c')
    if (coreMatRef.current) {
      coreMatRef.current.emissive.copy(scratchColor)
      coreMatRef.current.emissiveIntensity = f.moving && !settled ? 1.5 + f.boost * 0.25 : 1.15
    }
    if (haloMatRef.current) {
      haloMatRef.current.color.copy(scratchColor)
      haloMatRef.current.opacity = f.moving ? 0.58 + f.boost * 0.08 : 0.48
    }
    if (haloRef.current) {
      const hs = 2.6 + (f.moving ? f.boost * 0.35 + f.boostImpulse * 0.9 : Math.sin(t * 3) * 0.15)
      haloRef.current.scale.set(hs, hs, 1)
    }

    // Expressive eyes & mouth
    const blink = !f.reduced && Math.sin(t * 0.9) > 0.97 ? 0.15 : 1
    const happy = f.moving && settled && f.tier > 0
    const sad = f.moving && settled && f.tier === 0
    if (leftEyeRef.current && rightEyeRef.current) {
      const eyeY = happy ? 0.16 : sad ? 0.06 : 0.12
      const eyeSy = sad ? 0.55 : blink
      leftEyeRef.current.position.y = eyeY
      rightEyeRef.current.position.y = eyeY
      leftEyeRef.current.scale.set(1, eyeSy, 1)
      rightEyeRef.current.scale.set(1, eyeSy, 1)
    }
    if (mouthRef.current) {
      mouthRef.current.position.y = happy ? -0.14 : sad ? -0.2 : -0.16
      mouthRef.current.scale.set(happy ? 1.35 : 0.9, happy ? 1.1 : 0.65, 1)
    }
    if (visorMatRef.current) {
      visorMatRef.current.emissive.set(sad ? '#ff4a2e' : f.moving ? f.tone : '#3ddcff')
    }

    // Launch pad hologram ring & sparks (visible when idle on launch pad)
    if (padRef.current) {
      padRef.current.visible = onPad > 0.05
      padRef.current.position.set(f.receiving ? toX(f.route.length) : 0, -0.05, 0)
      const s = onPad
      padRef.current.scale.set(s, s, s)
      const spinner = padRef.current.children[0]
      if (spinner) spinner.rotation.z = t * 0.65
    }

    if (sparksRef.current) {
      sparksRef.current.visible = !f.moving && !f.reduced
      if (sparksRef.current.visible) {
        const padX = 0
        for (let i = 0; i < SPARK_COUNT; i++) {
          const age = (i * 0.37 + t * 0.42) % 1
          const angle = i * 2.399 + t * 0.4
          const rad = 1.1 + (i % 4) * 0.48
          dummy.position.set(padX + Math.cos(angle) * rad, age * 2.8, Math.sin(angle) * rad * 0.45)
          const sc = Math.sin(age * Math.PI) * (0.09 + (i % 3) * 0.03)
          dummy.scale.set(sc, sc * 2.8, sc)
          dummy.rotation.set(0, 0, 0)
          dummy.updateMatrix()
          sparksRef.current.setMatrixAt(i, dummy.matrix)
        }
        sparksRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // Glowing optical trail behind Pip during transit
    if (trailRef.current) {
      const showTrail = f.moving && f.arrival < 0 && !f.paused
      trailRef.current.visible = showTrail
      if (showTrail) {
        const activeCount = Math.min(TRAIL_COUNT, 10 + f.boost * 2)
        for (let i = 0; i < TRAIL_COUNT; i++) {
          if (i >= activeCount) {
            dummy.scale.set(0, 0, 0)
            dummy.updateMatrix()
            trailRef.current.setMatrixAt(i, dummy.matrix)
            continue
          }
          const b = f.route.sample(f.d - (i + 1) * (6 + f.boost * 1.4))
          const frac = 1 - i / activeCount
          const sc = 0.36 * frac * (1 + f.boost * 0.1)
          dummy.position.set(toX(b.x), toY(b.y), 0.25)
          dummy.scale.set(sc * 1.35, sc * 0.75, sc)
          dummy.rotation.set(0, 0, 0)
          dummy.updateMatrix()
          trailRef.current.setMatrixAt(i, dummy.matrix)
          trailRef.current.setColorAt(i, i < 3 ? whiteColor : scratchColor)
        }
        trailRef.current.instanceMatrix.needsUpdate = true
        if (trailRef.current.instanceColor) trailRef.current.instanceColor.needsUpdate = true
      }
    }

    // High-velocity speed streaks during Boost x1..x4
    if (streaksRef.current) {
      const showStreaks = f.moving && f.boost > 0 && f.crossing && !f.paused && f.arrival < 0 && !f.reduced
      streaksRef.current.visible = showStreaks
      if (showStreaks) {
        const count = Math.min(STREAK_COUNT, 8 + f.boost * 4)
        for (let i = 0; i < STREAK_COUNT; i++) {
          if (i >= count) {
            dummy.scale.set(0, 0, 0)
            dummy.updateMatrix()
            streaksRef.current.setMatrixAt(i, dummy.matrix)
            continue
          }
          const age = (t * (2.6 + f.boost * 0.9) + i * 0.173) % 1
          const sx = px - 1.2 - age * (4.8 + f.boost * 1.5)
          const sy = py + (((i * 29) % 41) - 20) * 0.085
          const sz = ((i % 5) - 2) * 0.65
          dummy.position.set(sx, sy, sz)
          dummy.scale.set((0.45 + f.boost * 0.22) * (1 - age * 0.5), 0.04, 0.04)
          dummy.rotation.set(0, 0, 0)
          dummy.updateMatrix()
          streaksRef.current.setMatrixAt(i, dummy.matrix)
          streaksRef.current.setColorAt(i, i % 3 === 0 ? whiteColor : scratchColor)
        }
        streaksRef.current.instanceMatrix.needsUpdate = true
        if (streaksRef.current.instanceColor) streaksRef.current.instanceColor.needsUpdate = true
      }
    }

    // Arrival celebration burst
    const showBurst = f.moving && f.arrival >= 0 && !f.reduced && !f.route.staysBelow && f.arrival < 0.85
    if (ringRef.current) {
      ringRef.current.visible = showBurst
      if (showBurst) {
        const r = clamp(f.arrival / 0.72)
        ringRef.current.position.set(px, py + hover, 0.2)
        const s = 0.6 + r * 3.6
        ringRef.current.scale.set(s, s, 1)
        const mat = ringRef.current.material as THREE.MeshBasicMaterial
        mat.opacity = (1 - r) * 0.85
        mat.color.copy(scratchColor)
      }
    }
    if (burstRef.current) {
      burstRef.current.visible = showBurst
      if (showBurst) {
        const r = clamp(f.arrival / 0.72)
        for (let i = 0; i < BURST_COUNT; i++) {
          const angle = i * ((Math.PI * 2) / BURST_COUNT)
          const dist = r * (1.8 + (i % 4) * 0.65)
          dummy.position.set(
            px + Math.cos(angle) * dist,
            py + hover + Math.sin(angle) * dist,
            0.3 + Math.sin(i) * 0.3,
          )
          const sc = (1 - r) * 0.22
          dummy.scale.set(sc, sc, sc)
          dummy.rotation.set(r * 4 + i, r * 3, angle)
          dummy.updateMatrix()
          burstRef.current.setMatrixAt(i, dummy.matrix)
          burstRef.current.setColorAt(i, i % 2 === 0 ? scratchColor : whiteColor)
        }
        burstRef.current.instanceMatrix.needsUpdate = true
        if (burstRef.current.instanceColor) burstRef.current.instanceColor.needsUpdate = true
      }
    }
  })

  return (
    <group>
      {/* 3D Pip Packet-Bot */}
      <group ref={rootRef}>
        <group ref={bodyRef}>
          {/* Outer bevelled shell */}
          <mesh>
            <boxGeometry args={[1.08, 0.92, 0.84]} />
            <meshStandardMaterial color="#f5f7fb" roughness={0.25} metalness={0.2} />
          </mesh>
          {/* Glowing chassis rim */}
          <mesh>
            <boxGeometry args={[1.14, 0.78, 0.7]} />
            <meshStandardMaterial
              ref={coreMatRef}
              color="#ff761c"
              emissive="#ff761c"
              emissiveIntensity={1.2}
              roughness={0.3}
              metalness={0.5}
            />
          </mesh>
          {/* Dark face visor */}
          <mesh position={[0, 0.02, 0.43]}>
            <boxGeometry args={[0.84, 0.62, 0.06]} />
            <meshStandardMaterial
              ref={visorMatRef}
              color="#0a0f1d"
              emissive="#3ddcff"
              emissiveIntensity={0.18}
              roughness={0.12}
              metalness={0.8}
            />
          </mesh>
          {/* Expressive glowing eyes */}
          <mesh ref={leftEyeRef} position={[-0.2, 0.12, 0.47]}>
            <boxGeometry args={[0.14, 0.2, 0.04]} />
            <meshBasicMaterial color="#e8fcff" />
          </mesh>
          <mesh ref={rightEyeRef} position={[0.2, 0.12, 0.47]}>
            <boxGeometry args={[0.14, 0.2, 0.04]} />
            <meshBasicMaterial color="#e8fcff" />
          </mesh>
          {/* Mouth pixel */}
          <mesh ref={mouthRef} position={[0, -0.16, 0.47]}>
            <boxGeometry args={[0.2, 0.08, 0.04]} />
            <meshBasicMaterial color="#ffd99a" />
          </mesh>
          {/* Top optical antenna */}
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 0.34, 8]} />
            <meshStandardMaterial color="#8fa4c4" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.82, 0]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* Side micro-fins */}
          <mesh position={[-0.62, -0.05, 0]}>
            <boxGeometry args={[0.14, 0.36, 0.42]} />
            <meshStandardMaterial color="#3ddcff" emissive="#3ddcff" emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[0.62, -0.05, 0]}>
            <boxGeometry args={[0.14, 0.36, 0.42]} />
            <meshStandardMaterial color="#3ddcff" emissive="#3ddcff" emissiveIntensity={0.6} />
          </mesh>
        </group>

        {/* Soft additive halo */}
        {glowTex && (
          <mesh ref={haloRef} position={[0, 0, -0.35]}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              ref={haloMatRef}
              map={glowTex}
              color="#ff761c"
              transparent
              opacity={0.5}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>

      {/* Launch Pad Holographic Ring (flat on floor plane, spinning cleanly around Z) */}
      <group ref={padRef} rotation={[Math.PI / 2.2, 0, 0]}>
        <group>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
              <ringGeometry args={[2.15, 2.32, 24, 1, 0, 1.18]} />
              <meshBasicMaterial
                color="#ffb35d"
                side={THREE.DoubleSide}
                transparent
                opacity={0.75}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
        <mesh>
          <circleGeometry args={[2.05, 32]} />
          <meshBasicMaterial
            color="#ff761c"
            side={THREE.DoubleSide}
            transparent
            opacity={0.14}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Rising launch-pad sparks */}
      <instancedMesh ref={sparksRef} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#ffb35d"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Glowing optical trail */}
      <instancedMesh ref={trailRef} args={[undefined, undefined, TRAIL_COUNT]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Boost speed streaks */}
      <instancedMesh ref={streaksRef} args={[undefined, undefined, STREAK_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.75}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Arrival burst ring & crystal shards */}
      <mesh ref={ringRef} visible={false}>
        <ringGeometry args={[0.92, 1, 36]} />
        <meshBasicMaterial
          color="#3ddcff"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <instancedMesh ref={burstRef} args={[undefined, undefined, BURST_COUNT]} frustumCulled={false} visible={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}
