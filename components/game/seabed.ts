import { seabedLevel } from '@/lib/timeline/fiber'

// Draw once per crossing. The transparent upper edge follows the sand line,
// and all the grains and rocks move in world space with the buried cable.
export function sediment(span: number) {
  const tile = document.createElement('canvas')
  tile.width = Math.ceil(span)
  tile.height = 402
  const ctx = tile.getContext('2d')!
  let seed = 403
  const rand = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed * n) / 4294967296)
  }
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }

  for (let x = 0; x < tile.width; x += 2) {
    const y = seabedLevel(x)
    const sand = y + Math.round(17 + 3 * Math.sin(x / 13) + 2 * Math.cos(x / 31)) + rand(3)
    const clay = sand + Math.round(16 + 4 * Math.sin(x / 27)) + rand(3)
    const shale = clay + Math.round(19 + 4 * Math.cos(x / 23)) + rand(4)
    const ledge = 341 + Math.round(6 * Math.cos(x / 14) + 5 * Math.sin(x / 25)) + rand(4)
    rect('#14142f', x, y, 2, 402 - y)
    rect('#242044', x, shale, 2, ledge - shale)
    rect('#3d3057', x, clay, 2, shale - clay)
    rect('#5a3955', x, clay, 2, 6 + rand(3))
    rect('#975455', x, sand, 2, clay - sand)
    rect('#c57356', x, sand, 2, 5 + rand(4))
    rect('#e89e64', x, y, 2, sand - y)
    rect('#f6c67c', x, y, 2, 7 + rand(5))
    rect('#fff1b0', x, y, 2, 2 + rand(3))
    rect('#4b3455', x, ledge, 2, 4 + rand(3))
    rect('#211e40', x, ledge + 8, 2, 10 + rand(6))
  }
  // Broken beds of stone and silt with lit upper faces.
  for (let i = 0; i < span * 1.3; i++) {
    const x = rand(tile.width),
      y = seabedLevel(x) + 9 + rand(192)
    if (y < 235) {
      rect(y < 218 ? '#cb7952' : '#754450', x, y, 1 + rand(4), 1 + rand(2))
      if (rand(3) === 0) rect('#ffdda0', x - 1, y - 1, 2, 1)
      continue
    }
    const w = 3 + rand(13),
      h = 2 + rand(5)
    const [top, body, shadow] =
      y < 252
        ? ['#86556a', '#5a425d', '#352844']
        : y < 337
          ? ['#49365f', '#352b54', '#191731']
          : ['#30264b', '#211d3c', '#0e122b']
    rect(shadow, x, y + 1, w, h + 1)
    rect(body, x, y, w, h)
    rect(top, x + 2, y - 1, w - 2, 1)
    rect(body, x - 2, y + 1, 2, h - 1)
  }
  // Sparse shell fragments along the top of the sand.
  for (let x = 15; x < span; x += 25 + rand(41)) {
    const y = seabedLevel(x) - 1
    rect('#935764', x - 1, y, 9, 2)
    rect('#ffe1ac', x, y - 2, 7, 3)
    rect('#fff6cf', x + 2, y - 3, 3, 2)
    rect('#f99781', x + 3, y - 2, 1, 3)
  }
  return tile
}
