// Generate the two camera views used in the game. No external assets or build server required.
import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
const chrome =
  homedir() +
  '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  page.on('console', (m) => console.log(m.text()))
  await page.route('http://hall.local/**', async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1)
    if (!name)
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Ping the planet</title><script type="importmap">{"imports":{"three":"./three.module.js"}}</script>',
      })
    const path =
      name === 'hall.mjs'
        ? 'scripts/hall.mjs'
        : ['three.core.js', 'three.module.js'].includes(name)
          ? 'node_modules/three/build/' + name
          : null
    if (!path) return route.abort()
    await route.fulfill({ contentType: 'application/javascript', body: await readFile(path) })
  })
  await page.goto('http://hall.local/')
  const regions = ['canopy', 'bridge', 'grid', 'vault', 'polar', 'dunes']
  const views = regions.flatMap((key) => [
    [key, 2080, 1040, key],
    [key + '-mobile', 900, 1500, key],
  ])
  for (const [name, width, height, style] of process.argv.includes('--regions')
    ? views
    : [
        ['hall', 2880, 1440],
        ['hall-mobile', 1080, 1800],
      ]) {
    const url = await page.evaluate(
      async ([w, h, style]) => {
        const { render } = await import('./hall.mjs')
        return render(w, h, style)
      },
      [width, height, style],
    )
    const png = Buffer.from(url.split(',')[1], 'base64')
    await writeFile(
      'public/art/' + name + '.webp',
      await sharp(png).webp({ quality: 93, smartSubsample: true, effort: 6 }).toBuffer(),
    )
    console.log(name, width, height)
  }
} finally {
  await browser.close()
}
