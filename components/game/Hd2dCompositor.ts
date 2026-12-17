import * as THREE from 'three'

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

// Three.js HD-2D Pixel-Art Compositor Shader:
// Preserves 100% razor-sharp nearest-neighbor pixel art while layering:
// - Dynamic point light radiating from Pip onto surrounding bedrock, coral, and cable
// - Selective bright-pass emissive bloom around neon fiber cores, LEDs, jellyfish & streetlights
// - Subtle animated underwater caustic light shimmer on subsea crossings
// - Kinetic camera boost zoom & damped micro-shake when Pip bursts through a Repeater
const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uResolution;
uniform vec2 uPipUv;
uniform vec3 uTone;
uniform float uTime;
uniform float uAtSea;
uniform float uMoving;
uniform float uBoost;
uniform float uImpulse;
uniform float uAspect;
varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

void main() {
  // Subtle kinetic camera zoom + ultra-smooth damped micro-shake on boost breakthroughs
  float zoom = 1.0 + uImpulse * 0.028 + uBoost * 0.004 * uMoving;
  vec2 shake = vec2(sin(uTime * 42.0), cos(uTime * 35.0)) * 0.0012 * uImpulse;
  vec2 uv = (vUv - uPipUv) / zoom + uPipUv + shake;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec4 base = texture2D(uMap, uv);
  if (base.a <= 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Fast 4-tap diagonal selective bloom around bright emissive pixels (2x faster than 8-tap!)
  vec2 px = vec2(2.6) / max(uResolution, vec2(1.0));
  vec3 glow = vec3(0.0);
  vec4 s0 = texture2D(uMap, clamp(uv + vec2( px.x,  px.y), vec2(0.0), vec2(1.0)));
  vec4 s1 = texture2D(uMap, clamp(uv + vec2(-px.x,  px.y), vec2(0.0), vec2(1.0)));
  vec4 s2 = texture2D(uMap, clamp(uv + vec2( px.x, -px.y), vec2(0.0), vec2(1.0)));
  vec4 s3 = texture2D(uMap, clamp(uv + vec2(-px.x, -px.y), vec2(0.0), vec2(1.0)));
  glow += s0.rgb * (smoothstep(0.66, 1.0, max(max(s0.r, s0.g), s0.b)) * s0.a);
  glow += s1.rgb * (smoothstep(0.66, 1.0, max(max(s1.r, s1.g), s1.b)) * s1.a);
  glow += s2.rgb * (smoothstep(0.66, 1.0, max(max(s2.r, s2.g), s2.b)) * s2.a);
  glow += s3.rgb * (smoothstep(0.66, 1.0, max(max(s3.r, s3.g), s3.b)) * s3.a);
  glow *= 0.25;

  vec3 col = base.rgb + glow * (0.36 + uImpulse * 0.22);

  // Dynamic HD-2D point light centered on Pip illuminating surrounding terrain/bedrock
  vec2 d = (uv - uPipUv) * vec2(uAspect, 1.0);
  float dist = length(d);
  float pipLight = exp(-dist * dist * 16.0) * (0.2 + uBoost * 0.04 + uImpulse * 0.14);
  col += uTone * pipLight * base.a * (0.35 + 0.65 * luma(base.rgb) + 0.22);

  // Subtle animated underwater caustic light shimmer in upper ocean water
  if (uAtSea > 0.05 && uv.y > 0.5) {
    float wave = sin(uv.x * 34.0 + uTime * 2.1 + uv.y * 8.0) * cos(uv.x * 19.0 - uTime * 1.4);
    float caustic = smoothstep(0.45, 1.0, wave) * smoothstep(0.5, 0.96, uv.y) * 0.08 * uAtSea;
    col += vec3(0.48, 0.96, 1.0) * caustic;
  }

  // Subtle cinematic edge vignette only when fully underground/crossing (never dimming the server hall)
  float vig = mix(1.0, 1.0 - smoothstep(0.55, 1.18, length(vUv - 0.5)) * 0.18, uMoving * smoothstep(0.95, 1.0, base.a));
  col *= vig;

  gl_FragColor = vec4(col, base.a);
}
`

export type Hd2dParams = {
  pipU: number
  pipV: number
  tone: string
  time: number
  atSea: boolean
  moving: boolean
  boost: number
  impulse: number
}

export type Hd2dCompositor = {
  resize: (width: number, height: number) => void
  render: (params: Hd2dParams) => void
  dispose: () => void
}

export function createHd2dCompositor(
  displayCanvas: HTMLCanvasElement,
  sourceCanvas: HTMLCanvasElement,
): Hd2dCompositor | null {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: displayCanvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    })
  } catch {
    return null
  }
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(1)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  const makeTexture = () => {
    const tex = new THREE.CanvasTexture(sourceCanvas)
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }
  let texture = makeTexture()

  const toneColor = new THREE.Color('#ff7a1c')
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uMap: { value: texture },
      uResolution: { value: new THREE.Vector2(sourceCanvas.width || 1, sourceCanvas.height || 1) },
      uPipUv: { value: new THREE.Vector2(0.5, 0.5) },
      uTone: { value: toneColor },
      uTime: { value: 0 },
      uAtSea: { value: 0 },
      uMoving: { value: 0 },
      uBoost: { value: 0 },
      uImpulse: { value: 0 },
      uAspect: { value: 1.6 },
    },
  })

  const geometry = new THREE.PlaneGeometry(2, 2)
  const quad = new THREE.Mesh(geometry, material)
  scene.add(quad)

  return {
    resize(width: number, height: number) {
      renderer.setSize(width, height, false)
      // Recreate CanvasTexture whenever source canvas dimensions change so WebGL reallocates clean storage
      texture.dispose()
      texture = makeTexture()
      material.uniforms.uMap.value = texture
      material.uniforms.uResolution.value.set(width, height)
      material.uniforms.uAspect.value = width / Math.max(1, height)
    },
    render(params: Hd2dParams) {
      texture.needsUpdate = true
      material.uniforms.uPipUv.value.set(params.pipU, params.pipV)
      toneColor.set(params.tone)
      material.uniforms.uTime.value = params.time
      material.uniforms.uAtSea.value = params.atSea ? 1 : 0
      material.uniforms.uMoving.value = params.moving ? 1 : 0
      material.uniforms.uBoost.value = params.boost
      material.uniforms.uImpulse.value = params.impulse
      renderer.render(scene, camera)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      texture.dispose()
      renderer.dispose()
    },
  }
}
