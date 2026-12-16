// One unit is one metre. The centre of the emitter projects to 65% of the viewport height.
import * as T from 'three'

export function render(w, h, style = 'hall') {
  const palette = {
    canopy: [0x24f7c1, 0xb1fff4, 0x09c4b2],
    bridge: [0xff531a, 0xffbe74, 0x57baff],
    vault: [0x509eff, 0xe7fcff, 0x907aff],
    grid: [0xff3467, 0xffbb99, 0xff8844],
    polar: [0x83c9ff, 0xdbfbff, 0x34fbe9],
    dunes: [0xfc9c2b, 0xffefd3, 0xff7052],
  }[style]
  const portrait = w < h
  const aisle = (portrait ? 1.43 : 2.18) * (style === 'vault' ? 1.16 : style === 'grid' ? 0.94 : 1)
  const scene = new T.Scene()
  scene.background = new T.Color(0x0d0f12)
  scene.fog = new T.FogExp2(0x191719, 0.045)
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(w, h)
  const camera = new T.PerspectiveCamera(62, w / h, 0.08, 70)
  camera.position.y = 1.34
  camera.setViewOffset(w, h, 0, 0.046 * h, w, h)
  const cube = new T.BoxGeometry(1, 1, 1)
  const solid = (color) => new T.MeshStandardMaterial({ color, roughness: 0.46, metalness: 0.46 })
  const lit = (color) => new T.MeshBasicMaterial({ color })
  const iron = solid(0x242931),
    black = solid(0x0d0f13),
    steel = solid(0x485057)
  const ember = lit(palette?.[0] ?? 0xff5b0a),
    hot = lit(palette?.[1] ?? 0xffb45b),
    strip = lit(palette?.[2] ?? 0xff8328),
    white = lit(0xffedcb)
  const object = (geo, m, x, y, z) => {
    const mesh = new T.Mesh(geo, m)
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }
  const box = (x, y, z, a, b, c, m) => {
    const mesh = object(cube, m, x, y, z)
    mesh.scale.set(a, b, c)
    return mesh
  }
  const canvas = (width, height) => {
    const layer = document.createElement('canvas')
    layer.width = width
    layer.height = height
    return layer.getContext('2d')
  }
  let seed = 193
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Each cabinet face has its own vents, drive bays, bolts, LCD and link lights.
  function panel(number) {
    const ctx = canvas(512, 1536)
    const rect = (x, y, width, height, color) => {
      ctx.fillStyle = color
      ctx.fillRect(x, y, width, height)
    }
    rect(0, 0, 512, 1536, '#060708')
    const metal = ctx.createLinearGradient(0, 0, 512, 0)
    ;['#101215', '#303336', '#17191c', '#232628', '#0f1012'].forEach((c, i) => metal.addColorStop(i / 4, c))
    rect(0, 0, 512, 94, metal)
    ctx.fillStyle = '#b5b7b8'
    ctx.font = 'bold 40px monospace'
    ctx.fillText('R ' + String(number + 1).padStart(2, '0'), 27, 62)
    for (let k = 0; k < 20; k++) rect(325 + k * 8, 37, 2 + (k % 4), 27, '#74777b')
    for (let i = 0; i < 18; i++) {
      const y = 104 + i * 79
      rect(3, y, 506, 73, metal)
      rect(4, y, 505, 2, '#373a3c')
      rect(20, y + 7, 467, 59, '#090a0b')
      for (const x of [8, 496]) rect(x, y + 34, 6, 6, '#838588')
      if (i % 6 === 0) {
        rect(33, y + 14, 80, 45, '#392111')
        rect(40, y + 22, 42, 4, '#ff9b41')
        for (let j = 0; j < 9; j++) rect(39 + j * 7, y + 37, 4, 12 * random() + 3, '#ed650f')
        for (let j = 0; j < 15; j++) {
          const x = 124 + 23 * j
          rect(x, y + 19, 19, 28, '#242429')
          rect(x + 3, y + 22, 13, 19, '#050607')
          rect(x + 3, y + 16, 7, 4, random() < 0.36 ? '#ff8e22' : '#533c2b')
        }
      } else {
        for (let k = 0; k < 5; k++) {
          const x = 30 + 80 * k
          rect(x, y + 10, 75, 51, '#191b1d')
          for (let j = 0; j < 6; j++) rect(x + 6, y + 16 + j * 7, 60, 4, '#08090a')
          if (random() < 0.21) rect(x + 53, y + 48, 13, 4, random() > 0.25 ? '#ff8022' : '#ffead6')
        }
        for (let k = 0; k < 3; k++)
          rect(442 + 15 * k, y + 31, 8, 9, random() < 0.47 ? '#ff7716' : '#4f3826')
      }
    }
    const texture = new T.CanvasTexture(ctx.canvas)
    texture.anisotropy = 8
    texture.colorSpace = T.SRGBColorSpace
    return new T.MeshBasicMaterial({ map: texture })
  }
  const panels = Array.from({ length: 18 }, (_, i) => panel(i))
  scene.add(new T.HemisphereLight(0xf8faff, 0xc8ad8c, 1.25))
  const sun = new T.DirectionalLight(0xfff7ec, 1.45)
  sun.position.set(3, 7, -6)
  scene.add(sun)
  function lamp(x, y, z, power, distance, c = palette?.[2] ?? 0xff611c) {
    const light = new T.PointLight(c, power, distance, 2)
    light.position.set(x, y, z)
    scene.add(light)
  }
  lamp(0, 2.8, -3, 47, 8, 0xe1e7f4)
  lamp(0, 1.4, -7, 42, 7)
  lamp(0, 2, -13, 90, 10)
  const pitch = 1.22
  for (const side of [-1, 1]) {
    const x = side * aisle
    for (let i = 0; i < 18; i++) {
      const z = -1.2 - i * pitch
      box(x + side * 0.62, 1.86, z, 1.24, 3.58, 1.205, black)
      const door = object(new T.PlaneGeometry(1.083, 3.05), panels[i], x - side * 0.01, 1.84, z)
      door.rotation.y = (-side * Math.PI) / 2
      for (const s of [-1, 1]) {
        box(x - side * 0.035, 1.86, z + s * 0.582, 0.074, 3.46, 0.068, iron)
        box(x - side * 0.072, 1.86, z + s * 0.572, 0.012, 3.36, 0.009, steel)
      }
      for (const y of [0.23, 3.47]) {
        box(x - side * 0.045, y, z, 0.1, 0.145, 1.08, iron)
        for (let n = 0; n < 3; n++) box(x - side * 0.098, y + 0.035 * (n - 1), z, 0.01, 0.017, 1, black)
      }
      box(x - side * 0.065, 1.73, z + 0.515, 0.095, 0.39, 0.036, steel)
      box(x - side * 0.12, 1.73, z + 0.514, 0.05, 0.27, 0.05, black)
      if (i % 3 === 1) {
        const post = z + 0.59
        box(x - side * 0.115, 1.85, post, 0.23, 3.7, 0.157, iron)
        box(x - side * 0.239, 1.87, post, 0.024, 3.44, 0.099, black)
        for (const sign of [-1, 1]) {
          const y = 1.87 + sign * 1.17
          box(x - side * 0.259, y, post, 0.019, 0.92, 0.04, ember)
          box(x - side * 0.269, y, post, 0.005, 0.89, 0.016, hot)
        }
        for (let j = 0; j < 3; j++) box(x - side * 0.255, 1.78 + j * 0.088, post, 0.02, 0.025, 0.081, strip)
      }
      box(x - side * 0.09, 0.07, z, 0.22, 0.14, 1.205, iron)
      box(x - side * 0.205, 0.085, z, 0.012, 0.022, 1.154, ember)
      box(x - side * 0.03, 3.74, z, 0.55, 0.19, 1.205, iron)
      box(x - side * 0.306, 3.74, z, 0.014, 0.028, 1.14, strip)
    }
    // Cable trays, ceiling rails and recessed bars run the length of the room.
    for (let i = 0; i < 6; i++) box(side * (aisle - 0.45 - i * 0.094), 3.98, -11, 0.065, 0.11, 24, steel)
    for (const dx of [0.33, 0.98]) box(side * (aisle - dx), 3.86, -11, 0.063, 0.1, 24, iron)
    for (let j = 0; j < 16; j++) {
      const z = -j * 1.52
      box(0, 3.98, z, aisle * 2, 0.24, 0.13, iron)
      box(side * aisle * 0.53, 3.805, z, 0.105, 0.065, 1.51, black)
      box(side * aisle * 0.53, 3.77, z, 0.038, 0.014, 1.32, j % 3 === 0 ? white : strip)
    }
  }
  box(0, 4.3, -11, 2 * aisle, 0.12, 24, black)
  box(0, 1.97, -22.8, 2 * aisle, 4, 0.1, iron)
  for (const side of [-1, 1]) {
    box(side * 0.55, 1.32, -22.65, 1.08, 2.62, 0.12, black)
    box(side * 1.14, 1.3, -22.44, 0.063, 2.6, 0.07, strip)
  }
  box(0, 2.62, -22.44, 2.34, 0.055, 0.065, strip)
  // Regional structural frames, reflected along with the racks and ceiling.
  if (palette) {
    function beam(x, y, b, c, z, r, d, m) {
      const rail = box((x + b) / 2, (y + c) / 2, z, Math.hypot(b - x, c - y), r, d, m)
      rail.rotation.z = Math.atan2(c - y, b - x)
    }
    for (let i = 0; i < 6; i++) {
      const z = -3.7 - i * 3.15
      const a = aisle - 0.28
      if (style === 'vault' || style === 'canopy') {
        const arc = new T.TorusGeometry(a, 0.1, 8, 48, Math.PI)
        const height = style === 'canopy' ? 1.48 : 1.25
        for (const [geo, m, offset] of [
          [arc, steel, 0],
          [new T.TorusGeometry(a, 0.022, 8, 48, Math.PI), ember, 0.105],
        ]) {
          const arch = object(geo, m, 0, height, z + offset)
          arch.scale.y = (3.56 - height) / a
        }
      }
      for (const side of [-1, 1]) {
        const x = side * a
        function bar(x0, y0, x1, y1, m = ember) {
          beam(x0, y0, x1, y1, z, 0.15, 0.19, iron)
          beam(x0, y0, x1, y1, z + 0.1, 0.027, 0.016, m)
        }
        if (style === 'bridge') {
          bar(x, 0, x, 3.62)
          bar(x, 2.26, x * 0.48, 3.49, strip)
          bar(x, 3.5, 0, 3.5, hot)
          for (let n = 0; n < 3; n++) box(x, 1.3 + n * 0.14, z + 0.125, 0.24, 0.048, 0.07, strip)
        } else if (style === 'canopy') {
          bar(x, 0, x, 1.48)
          for (let n = 0; n < 4; n++) {
            const fork = new T.CatmullRomCurve3([
              new T.Vector3(x, 0.35, z),
              new T.Vector3(x * 0.88, 1.67, z),
              new T.Vector3(x * 0.6, 2.88, z + (n - 1.5) * 0.45),
              new T.Vector3(x * 0.22, 3.6, z + (n - 1.5) * 0.96),
            ])
            object(new T.TubeGeometry(fork, 26, 0.024, 6, false), n === 1 ? hot : strip, 0, 0, 0)
          }
        } else if (style === 'vault') {
          bar(x, 0, x, 1.26)
          bar(x, 0.21, x * 0.8, 0.01, white)
        } else if (style === 'grid') {
          bar(x, 0, x, 3.7)
          bar(x, 3.22, 0, 3.22)
          bar(x, 3.55, 0, 3.55, white)
          for (let j = 0; j < 4; j++) box(x, 0.56 + j * 0.23, z + 0.12, 0.12, 0.145, 0.07, hot)
        } else if (style === 'polar') {
          bar(x * 0.79, 0, x, 1.34, white)
          bar(x, 1.34, x * 0.65, 3.36)
          bar(x * 0.65, 3.36, 0, 3.36, strip)
        } else {
          bar(x, 0, x, 1.6)
          bar(x, 1.6, x * 0.71, 2.76)
          bar(x * 0.71, 2.76, 0, 3.74, hot)
        }
      }
    }
  }
  // Mirror pass. The wet sheen is rougher toward the camera.
  const reflection = canvas(w, h)
  camera.position.y = -1.34
  camera.rotation.z = Math.PI
  renderer.render(scene, camera)
  reflection.translate(w, 0)
  reflection.scale(-1, 1)
  reflection.drawImage(renderer.domElement, 0, 0)
  camera.rotation.z = 0
  camera.position.y = 1.34
  const mirror = new T.CanvasTexture(reflection.canvas)
  // Floor shader uses the mirrored view with seams, roughness and inlaid luminaires.
  const floor = new T.ShaderMaterial({
    uniforms: { mirror: { value: mirror }, size: { value: new T.Vector2(w, h) }, aisle: { value: aisle } },
    vertexShader: `varying vec3 pos;
    void main(){ pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.); }`,
    fragmentShader: `uniform sampler2D mirror;uniform vec2 size;uniform float aisle; varying vec3 pos;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec2 tile=pos.xz/0.78;
        vec2 grid=abs(fract(tile+0.5)-0.5);
        float seam=min(grid.x,grid.y);
        float noise=hash(gl_FragCoord.xy);
        vec2 uv=gl_FragCoord.xy/size;
        vec3 refl=vec3(0.);
        for(int i=0;i<18;i++){
          float a=float(i)*2.4;float r=sqrt(float(i)+.1)*.0018;
          vec2 delta=vec2(cos(a)*.33,sin(a))*r*(1.+noise);
          refl+=texture2D(mirror,uv+delta).rgb;
        }
        vec3 col=refl/18.*vec3(.62,.52,.48)+vec3(.024,.026,.03)+noise*.018;
        col+=vec3(.018)*hash(floor(tile+.5));
        col*=.24+.76*smoothstep(.002,.007,seam);
        float rail=abs(abs(pos.x)-(aisle-.41));
        col=mix(col,vec3(.03),1.-smoothstep(.05,.065,rail));
        col+=vec3(1.,.24,.012)*(.22*exp(-rail*7.)+1.5*exp(-rail*78.))*(.3+.7*smoothstep(.006,.025,grid.y));
        float ring=length(pos.xz-vec2(0.,-5.3));
        col+=vec3(.66,.17,.018)*exp(-abs(ring-1.)*3.5);
        gl_FragColor=vec4(col,1.);
      }`,
  })
  const plane = object(new T.PlaneGeometry(20, 30), floor, 0, 0, -12)
  plane.rotation.x = -Math.PI / 2
  function disk(radius, y, height, m) {
    object(new T.CylinderGeometry(radius, radius, height, 128), m, 0, y, -5.3)
  }
  const radius = portrait ? 0.85 : 1.04
  disk(radius, 0.034, 0.068, black)
  disk(radius * 0.993, 0.07, 0.009, ember)
  disk(radius * 0.986, 0.09, 0.032, iron)
  disk(radius * 0.92, 0.109, 0.013, black)
  for (const [r, thickness, material] of [
    [0.92, 0.012, strip],
    [0.77, 0.006, ember],
    [0.58, 0.007, hot],
  ]) {
    const ring = object(
      new T.RingGeometry(radius * (r - thickness), radius * r, 180),
      material,
      0,
      0.118,
      -5.3,
    )
    ring.rotation.x = -Math.PI / 2
  }
  for (let i = 0; i < 100; i++) {
    const a = (i * Math.PI) / 50
    box(
      Math.sin(a) * radius * 0.867,
      0.119,
      -5.3 + Math.cos(a) * radius * 0.867,
      0.008,
      0.002,
      i % 5 ? 0.024 : 0.066,
      i % 5 ? ember : hot,
    ).rotation.y = -a
  }
  renderer.render(scene, camera)
  // Camera response: warm atmospheric scattering, highlight bloom and lens falloff.
  const ctx = canvas(w, h)
  ctx.drawImage(renderer.domElement, 0, 0)
  const bright = canvas(w, h)
  bright.filter = 'brightness(0.92) contrast(185%)'
  bright.drawImage(ctx.canvas, 0, 0)
  ctx.globalCompositeOperation = 'screen'
  for (const [sigma, strength] of [
    [0.003, 0.72],
    [0.012, 0.47],
    [0.042, 0.38],
  ]) {
    ctx.filter = 'blur(' + Math.round(sigma * h) + 'px)'
    ctx.globalAlpha = strength
    ctx.drawImage(bright.canvas, 0, 0)
  }
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  function halo(y, rx, ry, c) {
    ctx.save()
    ctx.translate(w / 2, y * h)
    ctx.scale(rx * h, ry * h)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, c)
    g.addColorStop(1, 'transparent')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  halo(0.47, 0.34, 0.27, '#ff680034')
  halo(0.64, 0.24, 0.054, '#ff550068')
  ctx.globalCompositeOperation = 'source-over'
  const falloff = ctx.createLinearGradient(0, 0, 0, h)
  for (const [p, opacity] of [
    [0, 0.8],
    [0.18, 0.62],
    [0.4, 0.05],
    [0.65, 0],
    [0.82, 0.65],
    [1, 0.94],
  ])
    falloff.addColorStop(p, 'rgba(3,4,6,' + opacity + ')')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, w, h)
  renderer.dispose()
  renderer.forceContextLoss()
  return ctx.canvas.toDataURL()
}
