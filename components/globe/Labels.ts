import { Camera, Group, Vector3 } from 'three'
const pos = new Vector3(),
  normal = new Vector3(),
  view = new Vector3()
export function projectLabel(
  id: string,
  point: Vector3,
  globe: Group,
  camera: Camera,
  width: number,
  height: number,
  orbit = false,
  clamp = false,
) {
  const el = document.getElementById(id)
  if (!el) return
  pos.copy(point).applyMatrix4(globe.matrixWorld)
  normal.copy(point).normalize().applyQuaternion(globe.quaternion)
  const visible = orbit || view.subVectors(camera.position, pos).normalize().dot(normal) >= 0.15
  pos.project(camera)
  let x = ((pos.x + 1) * width) / 2,
    y = ((1 - pos.y) * height) / 2
  if (clamp) {
    x = Math.max(104, Math.min(width - 104, x))
    y = Math.max(140, Math.min(height - 30, y))
  }
  el.style.visibility = visible || clamp ? 'visible' : 'hidden'
  el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'
}
