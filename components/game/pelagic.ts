import { clamp } from '@/lib/timeline/run'

type Pen = CanvasRenderingContext2D
function jelly(p: Pen, x: number, y: number, t: number, s: number) {
  p.save()
  p.translate(Math.round(x), Math.round(y + Math.sin(t * 2) * 4))
  p.scale(s, s)
  const glow = p.createRadialGradient(0, 0, 1, 0, 0, 37)
  glow.addColorStop(0, '#fa76ff8a')
  glow.addColorStop(1, '#cf54ff00')
  p.fillStyle = glow
  p.fillRect(-37, -37, 74, 74)
  const w = 14 + Math.sin(t * 3) * 2
  for (let i = -12; i < 2; i++) {
    const r = Math.round(w * Math.sqrt(1 - (i / 13) ** 2))
    p.fillStyle = i < -9 ? '#ffe4ff' : i % 4 ? '#b17cf7ce' : '#ff9fef'
    p.fillRect(-r, i, 2 * r, 1)
  }
  p.fillStyle = '#ffd9ff'
  for (let a = -2; a <= 2; a++)
    for (let i = 0; i < 24 - Math.abs(a) * 3; i++)
      p.fillRect(Math.round(a * 5 + 3 * Math.sin(i * 0.29 + t * 2 + a)), i, 1.4, 1)
  p.restore()
}
function ray(p: Pen, x: number, y: number, t: number) {
  p.save()
  p.translate(x, y)
  p.fillStyle = '#06122d'
  for (let i = -48; i <= 48; i++) {
    const h = 1 + Math.floor(12 * (1 - Math.abs(i) / 48))
    p.fillRect(i, Math.floor(0.46 * Math.abs(i) * Math.sin(t * 2 + i * 0.01)), 1, h)
  }
  for (let i = 0; i < 43; i++) p.fillRect(-i, 9 + Math.floor(i * 0.34 + 2 * Math.sin(i * 0.12 + t)), 2, 2)
  p.fillStyle = '#99f7f9'
  p.fillRect(4, 4, 2, 2)
  p.restore()
}
// Traverse the reef shelf, deep ocean and a kelp forest, varying their order on return crossings.
export function pelagic(
  p: Pen,
  left: number,
  top: number,
  width: number,
  progress: number,
  area: number,
  t: number,
) {
  const u = area % 2 ? 1 - progress : progress
  const deep = clamp((u - 0.14) * 9)
  if (!deep) return
  const kelp = clamp((u - 0.59) * 8)
  p.save()
  p.translate(left, top)
  p.globalAlpha = deep
  function water(colors: string[]) {
    const gradient = p.createLinearGradient(0, 0, 0, 215)
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
    p.fillStyle = gradient
    p.fillRect(0, -8, width, 223)
  }
  water(['#2160a0', '#0d265b', '#140e40', '#09072a'])
  if (kelp) {
    p.globalAlpha = kelp
    water(['#33cfb4', '#0b827d', '#063e54', '#071d34'])
  }
  p.globalAlpha = deep
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.18) * width) / 5 + Math.sin(i + t * 0.45) * 9
    p.fillStyle = '#73eff918'
    p.beginPath()
    p.moveTo(x, -8)
    p.lineTo(x + 15, -8)
    p.lineTo(x - 60, 150)
    p.lineTo(x - 108, 155)
    p.fill()
  }
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < width; x += 3) {
      const z = x + Math.round(progress * (i + 1) * width * 0.73)
      const h = 28 + Math.sin(z / 27) * 12 + Math.sin(z / 15) * 10 + Math.sin(z / 9) * 4
      p.fillStyle = i ? '#080e2d' : '#12365f'
      p.fillRect(x, Math.round(169 + 25 * i - h * 0.8), 3, 90)
    }
  }
  if (kelp < 1) {
    p.globalAlpha = deep * (1 - kelp)
    for (let i = 0; i < 10; i++) {
      const x = ((i * 0.316 + 2.1 - u * 0.79) % 1) * width
      jelly(p, x, 95 + 44 * Math.cos(i * 1.7) + Math.sin(t + i) * 6, t + i, i % 3 === 0 ? 1 : 0.5)
    }
  }
  if (kelp) {
    p.globalAlpha = kelp
    for (let i = 0; i < width / 13; i++) {
      const x = (i * 113 + width * (2 - progress * 1.7)) % width
      const h = 36 + 35 * (1 + Math.sin(i * 32))
      for (let j = 0; j < h; j += 2) {
        const a = Math.round(x + 6 * Math.sin(j / 14 + t + i))
        p.fillStyle = i % 3 ? '#0a514b' : '#16765a'
        p.fillRect(a, 205 - j, 3, 2)
        if (j % 10 === 0) {
          const side = j % 20 ? 1 : -1
          for (let b = 0; b < 8; b++) {
            p.fillStyle = b > 5 ? '#74ca71' : '#3a9c65'
            p.fillRect(a + b * side, 205 - j - b, 3, 3)
          }
        }
      }
    }
    ray(p, width * (0.73 + (u - 0.75) * 0.43), 91 + Math.sin(t) * 13, t)
  }
  p.restore()
}
