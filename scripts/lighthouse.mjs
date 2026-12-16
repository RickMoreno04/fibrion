import { spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
const port = '3242'
const url = 'http://127.0.0.1:' + port + '/'
const fallback =
  homedir() +
  '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const chrome = process.env.CHROME_PATH || [chromium.executablePath(), fallback].find((p) => existsSync(p))
const out = '.local/lighthouse.json'
await mkdir('.local', { recursive: true })
const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', port],
  { stdio: 'inherit', env: { ...process.env, PTP_DATA_DIR: 'memory://' } },
)
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error('Production server did not start')
    if (
      await fetch(url).then(
        (r) => r.ok,
        () => false,
      )
    )
      break
    await sleep(250)
  }
  const audit = spawn(
    process.execPath,
    [
      'node_modules/lighthouse/cli/index.js',
      url,
      '--quiet',
      '--save-assets',
      '--chrome-flags=--headless --enable-unsafe-swiftshader',
      '--only-categories=performance,accessibility',
      '--output=json',
      '--output-path=' + out,
    ],
    { stdio: 'inherit', env: { ...process.env, CHROME_PATH: chrome } },
  )
  if ((await once(audit, 'exit'))[0]) throw Error('Lighthouse failed')
  const { categories, audits } = JSON.parse(await readFile(out, 'utf8'))
  console.log(
    'Performance',
    categories.performance.score * 100,
    'Accessibility',
    categories.accessibility.score * 100,
  )
  for (const metric of [
    'first-contentful-paint',
    'largest-contentful-paint',
    'total-blocking-time',
    'cumulative-layout-shift',
    'speed-index',
  ])
    console.log(metric, audits[metric].displayValue)
  console.log('Report', out)
  if (categories.performance.score < 0.85 || audits['largest-contentful-paint'].numericValue >= 2500)
    process.exitCode = 1
} finally {
  server.kill()
}
