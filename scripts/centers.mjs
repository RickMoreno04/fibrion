// Pack the source sprite sheets into individual assets for lazy loading.
import { readFile, mkdir } from 'node:fs/promises'
import sharp from 'sharp'
const centers = JSON.parse(await readFile('content/centers.json', 'utf8'))
await mkdir('public/art/centers', { recursive: true })
const selected = process.argv.length > 2 ? process.argv.slice(2).map(Number) : centers.map((_, i) => i)
for (const index of selected) {
  const sheet = sharp('docs/art/centers/' + index + '.png')
  const { width, height } = await sheet.metadata()
  for (const [slot, code] of centers[index].entries()) {
    const col = slot % 3,
      row = Math.floor(slot / 3)
    const left = Math.round((col * width) / 3) + 3,
      top = Math.round((row * height) / 3) + 3
    await sheet
      .clone()
      .extract({ left, top, width: Math.floor(width / 3) - 6, height: Math.floor(height / 3) - 6 })
      .webp({ quality: 93, effort: 6, smartSubsample: true })
      .toFile('public/art/centers/' + code + '.webp')
  }
  console.log(index, centers[index].join(' '))
}
