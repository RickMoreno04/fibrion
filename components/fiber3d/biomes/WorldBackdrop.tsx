'use client'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { toX, type FrameSnapshot } from '../coords'

const SKY_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uAccent;
uniform float uAlpha;
uniform float uTime;
uniform float uSea;
varying vec2 vUv;
void main() {
  float y = clamp(vUv.y, 0.0, 1.0);
  vec3 col = y < 0.45
    ? mix(uHorizon, uMid, smoothstep(0.0, 0.45, y))
    : mix(uMid, uTop, smoothstep(0.45, 1.0, y));
  // Subtle caustic shimmer when underwater, starlight / horizon glow on land
  if (uSea > 0.05) {
    float rays = sin(vUv.x * 26.0 + uTime * 1.2 + vUv.y * 5.0) * 0.5 + 0.5;
    float caustic = pow(rays, 4.0) * (1.0 - abs(vUv.y - 0.72)) * 0.16 * uSea;
    col += uAccent * caustic;
  } else {
    float band = exp(-pow((vUv.y - 0.14) * 5.5, 2.0)) * 0.14;
    col += uAccent * band * 0.35;
  }
  gl_FragColor = vec4(col, uAlpha);
}
`

const GROUND_FRAG = /* glsl */ `
uniform vec3 uGround;
uniform vec3 uHighlight;
uniform vec3 uAccent;
uniform float uAlpha;
uniform float uScroll;
uniform float uMagma;
uniform float uTime;
varying vec2 vUv;
void main() {
  float x = vUv.x * 26.0 + uScroll * 0.45;
  float y = vUv.y * 12.0;
  // Layered geological strata waves
  float wave = sin(x * 0.55) * 0.42 + cos(x * 1.3 + y * 0.8) * 0.2;
  float band = smoothstep(-0.2, 0.25, sin((y + wave) * 3.14159));
  vec3 col = mix(uGround, uHighlight, band * 0.48);
  // Subtle depth darkening toward bottom of cutaway
  col *= mix(0.62, 1.08, smoothstep(0.0, 0.92, vUv.y));
  // Top rim crust highlight right at the surface/seabed seam
  float crust = smoothstep(0.93, 1.0, vUv.y);
  col = mix(col, uAccent * 0.55 + uHighlight * 0.65, crust * 0.65);
  // Glowing volcanic magma fissures concentrated near deep crust in Abyssal Vents
  if (uMagma > 0.02) {
    float vein = pow(max(0.0, sin(x * 1.15 + sin(y * 1.6) * 0.9) * cos(x * 0.45 - y * 0.7)), 10.0);
    float depthMask = smoothstep(0.9, 0.15, vUv.y);
    float pulse = 0.65 + 0.35 * sin(uTime * 2.4 + x * 0.8);
    col += uAccent * vein * depthMask * pulse * uMagma * 0.95;
  }
  gl_FragColor = vec4(col, uAlpha);
}
`

const targetTop = new THREE.Color()
const targetMid = new THREE.Color()
const targetHor = new THREE.Color()
const targetGround = new THREE.Color()
const targetHi = new THREE.Color()
const targetAccent = new THREE.Color()

export default function WorldBackdrop({ frame }: { frame: MutableRefObject<FrameSnapshot> }) {
  const groupRef = useRef<THREE.Group>(null)
  const skyMeshRef = useRef<THREE.Mesh>(null)
  const groundMeshRef = useRef<THREE.Mesh>(null)
  const waterlineRef = useRef<THREE.Mesh>(null)
  const seamMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color('#061229') },
          uMid: { value: new THREE.Color('#183766') },
          uHorizon: { value: new THREE.Color('#f28b50') },
          uAccent: { value: new THREE.Color('#3ddcff') },
          uAlpha: { value: 0 },
          uTime: { value: 0 },
          uSea: { value: 0 },
        },
      }),
    [],
  )

  const groundMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: GROUND_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uGround: { value: new THREE.Color('#171c26') },
          uHighlight: { value: new THREE.Color('#2d3748') },
          uAccent: { value: new THREE.Color('#ff761c') },
          uAlpha: { value: 0 },
          uScroll: { value: 0 },
          uMagma: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [],
  )

  useEffect(() => {
    return () => {
      skyMat.dispose()
      groundMat.dispose()
    }
  }, [skyMat, groundMat])

  useFrame((_, delta) => {
    const f = frame.current
    const b = f.biome
    const lerpSpeed = f.reduced ? 1 : Math.min(1, delta * 4.5)

    // Smoothly interpolate biome sky & ground palettes across boosts and coast transitions
    targetTop.set(b.skyTop)
    targetMid.set(b.skyMid)
    targetHor.set(b.skyHorizon)
    targetGround.set(b.groundColor)
    targetHi.set(b.groundHighlight)
    targetAccent.set(b.accent)

    const skyShader = skyMeshRef.current?.material as THREE.ShaderMaterial | undefined
    if (skyShader) {
      skyShader.uniforms.uTop.value.lerp(targetTop, lerpSpeed)
      skyShader.uniforms.uMid.value.lerp(targetMid, lerpSpeed)
      skyShader.uniforms.uHorizon.value.lerp(targetHor, lerpSpeed)
      skyShader.uniforms.uAccent.value.lerp(targetAccent, lerpSpeed)
      skyShader.uniforms.uAlpha.value = f.reveal
      skyShader.uniforms.uTime.value = f.reduced ? 0 : f.time
      skyShader.uniforms.uSea.value = THREE.MathUtils.lerp(
        skyShader.uniforms.uSea.value,
        f.atSea ? 1 : 0,
        lerpSpeed,
      )
    }

    const groundShader = groundMeshRef.current?.material as THREE.ShaderMaterial | undefined
    if (groundShader) {
      groundShader.uniforms.uGround.value.lerp(targetGround, lerpSpeed)
      groundShader.uniforms.uHighlight.value.lerp(targetHi, lerpSpeed)
      groundShader.uniforms.uAccent.value.lerp(targetAccent, lerpSpeed)
      groundShader.uniforms.uAlpha.value = f.reveal
      groundShader.uniforms.uScroll.value = toX(f.cameraX + f.route.worldOffset)
      groundShader.uniforms.uMagma.value = THREE.MathUtils.lerp(
        groundShader.uniforms.uMagma.value,
        b.id === 'abyss' ? 1 : 0,
        lerpSpeed,
      )
      groundShader.uniforms.uTime.value = f.reduced ? 0 : f.time
    }

    if (groupRef.current) {
      groupRef.current.visible = f.reveal > 0.005
      groupRef.current.position.x = toX(f.cameraX)
    }

    if (seamMatRef.current) {
      seamMatRef.current.color.lerp(targetAccent, lerpSpeed)
      seamMatRef.current.opacity = f.reveal * 0.45
    }

    if (waterlineRef.current) {
      const seaVis = f.reveal > 0.05 && f.seaSubmersion > 0.02
      waterlineRef.current.visible = seaVis
      if (seaVis) {
        // Rise from the ground seam (-14.2) up to top of screen (-4.2) as camera submerges
        waterlineRef.current.position.y = -14.2 + f.seaSubmersion * 9.8 + Math.sin(f.time * 2.4) * 0.14
        const mat = waterlineRef.current.material as THREE.MeshBasicMaterial
        mat.opacity = f.reveal * Math.min(1, f.seaSubmersion * 2) * 0.72
      }
    }
  })

  // Ground seam sits at y_2d = 284 => y_3d = -14.2 (50% viewport height during underground crossing)
  return (
    <group ref={groupRef} visible={false}>
      {/* Upper Sky / Ocean Water Column Backdrop */}
      <mesh ref={skyMeshRef} position={[0, -5.2, -16]} material={skyMat}>
        <planeGeometry args={[120, 18.2]} />
      </mesh>

      {/* Lower Subterranean / Seabed Cutaway Backdrop */}
      <mesh ref={groundMeshRef} position={[0, -21.2, -3.2]} material={groundMat}>
        <planeGeometry args={[120, 14.2]} />
      </mesh>

      {/* Ground / Seabed horizon lip */}
      <mesh position={[0, -14.22, -1.6]}>
        <boxGeometry args={[120, 0.24, 3.2]} />
        <meshStandardMaterial color="#1a2233" roughness={0.75} metalness={0.25} />
      </mesh>

      {/* Subtle glowing edge highlight on the cutaway lip */}
      <mesh position={[0, -14.08, 0.05]}>
        <planeGeometry args={[120, 0.09]} />
        <meshBasicMaterial
          ref={seamMatRef}
          color="#3ddcff"
          transparent
          opacity={0.4}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Shimmering ocean waterline crest when crossing sea */}
      <mesh ref={waterlineRef} visible={false} position={[0, -4.4, -2.5]}>
        <planeGeometry args={[120, 0.38]} />
        <meshBasicMaterial
          color="#9ef7ff"
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
