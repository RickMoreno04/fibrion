import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { R } from '@/lib/geo'
import type { Stage } from '@/lib/timeline/stage'
import vertex from './shaders/planet.vert.glsl'
import surface from './shaders/surface.glsl'
import atmosphere from './shaders/atmosphere.glsl'
import clouds from './shaders/clouds.glsl'

function Clouds({ map, sun, reduced }: { map: T.Texture; sun: T.Vector3; reduced: boolean }) {
  const ref = useRef<T.Mesh>(null!),
    shader = useRef<T.ShaderMaterial>(null!)
  const uniforms = useMemo(
    () => ({ cloudMap: { value: map }, sunDir: { value: sun }, fade: { value: 0 } }),
    [map, sun],
  )
  useFrame((_, dt) => {
    if (!reduced) ref.current.rotation.y += dt * 0.006
    shader.current.uniforms.fade.value = reduced
      ? 1
      : Math.min(1, shader.current.uniforms.fade.value + dt * 1.25)
  })
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[R * 1.007, 96, 96]} />
      <shaderMaterial
        ref={shader}
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={clouds}
      />
    </mesh>
  )
}
function Atmosphere({ sun }: { sun: T.Vector3 }) {
  const uniforms = useMemo(() => ({ sunDir: { value: sun } }), [sun])
  return (
    <mesh>
      <sphereGeometry args={[R * 1.075, 96, 96]} />
      <shaderMaterial
        transparent
        side={T.BackSide}
        depthWrite={false}
        blending={T.AdditiveBlending}
        uniforms={uniforms}
        fragmentShader={atmosphere}
        vertexShader={`varying vec3 vN; varying vec3 vNw; varying vec3 vW;
 void main(){
 vN=normalize(normalMatrix*normal);
 vNw=normalize(mat3(modelMatrix)*normal);
 vec4 w=modelMatrix*vec4(position,1.);
 vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
 }`}
      />
    </mesh>
  )
}
export default function Earth({
  stage,
  sun,
  reduced,
  ready,
}: {
  stage: Stage
  sun: T.Vector3
  reduced: boolean
  ready: () => void
}) {
  const gl = useThree((s) => s.gl)
  const [maps, setMaps] = useState<T.Texture[]>([])
  const [cloud, setCloud] = useState<T.Texture>()
  useEffect(() => {
    const k = window.devicePixelRatio * window.screen.width < 1600 ? 2 : 4
    const loader = new KTX2Loader().setTranscoderPath('/basis/').setWorkerLimit(2).detectSupport(gl)
    const web = new T.TextureLoader(),
      textures: T.Texture[] = []
    let live = true,
      frame = 0
    async function load(name: string) {
      const base = '/textures/' + name + '-' + k + 'k'
      const tex = await loader.loadAsync(base + '.ktx2').catch(() => web.loadAsync(base + '.webp'))
      tex.flipY = false
      tex.colorSpace = name === 'day' || name === 'night' ? T.SRGBColorSpace : T.NoColorSpace
      tex.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 4)
      if (live) textures.push(tex)
      else tex.dispose()
      return tex
    }
    frame = requestAnimationFrame(() => {
      Promise.all(['day', 'night', 'water', 'elevation'].map(load))
        .then((data) => {
          if (!live) return
          setMaps(data)
          frame = requestAnimationFrame(() => {
            if (live)
              load('cloud')
                .then((tex) => {
                  if (live) setCloud(tex)
                })
                .catch(() => {})
          })
        })
        .catch(() => {
          if (live) ready()
        })
    })
    return () => {
      live = false
      cancelAnimationFrame(frame)
      loader.dispose()
      textures.forEach((t) => t.dispose())
    }
  }, [gl, ready])
  const uniforms = useMemo(
    () => ({
      dayMap: { value: maps[0] },
      nightMap: { value: maps[1] },
      waterMap: { value: maps[2] },
      bumpMap: { value: maps[3] },
      sunDir: { value: sun },
      lights: { value: 0 },
    }),
    [maps, sun],
  )
  const rendered = useRef(false),
    shader = useRef<T.ShaderMaterial>(null!)
  useFrame(() => {
    if (shader.current) shader.current.uniforms.lights.value = stage.lights
    if (maps.length && !rendered.current) {
      rendered.current = true
      requestAnimationFrame(ready)
    }
  })
  return (
    <>
      <mesh>
        <sphereGeometry args={[R, 128, 128]} />
        {maps.length ? (
          <shaderMaterial ref={shader} uniforms={uniforms} vertexShader={vertex} fragmentShader={surface} />
        ) : (
          <meshBasicMaterial color="#081427" />
        )}
      </mesh>
      <Atmosphere sun={sun} />
      {cloud && <Clouds sun={sun} map={cloud} reduced={reduced} />}
    </>
  )
}
