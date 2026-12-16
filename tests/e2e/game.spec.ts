import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { randomUUID } from 'node:crypto'
import { tiers, type Outcome } from '../../lib/tiers'
import { regionAt, singapore } from '../../lib/journey'
import { utcDay } from '../../lib/config'
const day = utcDay()
const set = [1, 3, 5, 6, 0] as const
const labels = ['S3', 'Amazon RDS', 'Snowball', 'Snowcone', 'bogus']
const target = (p: Page, phase: string) => p.locator('[data-phase=' + phase + ']')
async function mock(page: Page, outcomes: readonly Outcome[] = set) {
  let index = 0,
    total = 0
  await page.route('**/api/game?*', async (route) => {
    const req = route.request()
    const op = new URL(req.url()).searchParams.get('op')
    const respond = (json: unknown) => route.fulfill({ json })
    if (op === 'today')
      return respond({
        day,
        number: 14,
        prompts: set.map((_, i) => ({ id: day + '-' + (i + 1), text: 'Name an AWS database.' })),
      })
    if (op === 'profile')
      return respond({
        local: true,
        results: [],
        streak: 0,
        signedIn: false,
        history: [],
        cityId: null,
        rank: null,
      })
    if (op === 'recent')
      return respond({
        pings: [{ cityName: 'London', regionCode: 'us-east-1', tier: 3, ms: 64 }],
        count: 1274,
      })
    if (op === 'start') return respond({ token: 'clock', serverStart: Date.now() })
    if (op === 'submit') {
      const body = req.postDataJSON()
      expect(body).not.toHaveProperty('lat')
      expect(body).not.toHaveProperty('lon')
      const tier = outcomes[index++]
      const { rank, points, seedShare: sharePct } = tiers[tier]
      total += points
      return respond({
        tier,
        rank,
        points,
        sharePct,
        destination: tier ? regionAt(total * 10) : { kind: 'edge' },
        km: 1000,
        ms: 14,
        hops: 3,
        receipt: 'mock-' + index,
        accepted: body.answer,
        mostCommon: 'Amazon DynamoDB',
        rarerThanPct: [0, 19, 50, 70, 84, 93, 99][tier],
        curve: [1, 0.65, 0.41, 0.32, 0.2, 0.08],
      })
    }
    return respond([])
  })
  return () => index
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: 'test-results/frames/' + name + '.png' })
}
async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(
    violations
      .filter((v) => ['serious', 'critical'].includes(String(v.impact)))
      .map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
  ).toEqual([])
}
test('Singapore start, cumulative distance, full game, review, share and replay', async ({
  page,
  context,
}) => {
  const calls = await mock(page)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(target(page, 'intro')).toBeVisible()
  await page.waitForTimeout(335)
  await shot(page, '01-intro')
  await page.getByText('Skip intro').click()
  await expect(target(page, 'landing')).toBeVisible()
  await page.waitForTimeout(1100)
  await shot(page, '02-landing')
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.locator('.chip')).toContainText('Singapore')
  await expect(page.locator('.origin')).toHaveAttribute('data-center', 'SG')
  await expect(page.locator('.surface')).toHaveCSS('background-image', /canopy.webp/)
  await page.getByText('Start run').click()
  const input = page.getByPlaceholder('Type an AWS service')
  for (const [i, tier] of set.entries()) {
    await expect(input).toBeFocused()
    if (i === 1) {
      await expect(page.locator('.run-meter')).toHaveText('50 m')
      await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'paused')
      await page.waitForTimeout(430)
      await shot(page, 'next-prompt')
    }
    if (!i) {
      await page.waitForTimeout(480)
      await shot(page, '03-console')
    }
    await input.fill(labels[i])
    await page.keyboard.press('Enter')
    await expect(target(page, 'pinging')).toBeVisible()
    if (tier === 3) {
      await expect(page.locator('.run-heading')).toHaveText('150 m')
      await expect(page.locator('.run-meter')).toHaveText('150 m')
      await expect(page.locator('.points .sr-only')).toHaveText('5')
      await expect(page.locator('.run-answer')).toHaveText(labels[i])
      await expect(page.locator('.run-heading')).toContainText('Boost ×1')
      expect(calls()).toBe(2)
    }
    if (i === 4) {
      await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'ascending')
      await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'delivered')
      await expect(page.locator('.destination')).toHaveAttribute('data-center', 'ES')
      await shot(page, 'final-arrival')
    }
    if (tier === 5) {
      await expect(page.locator('.destination')).toHaveAttribute('data-center', 'AU')
      await expect(page.locator('.fiber')).toHaveAttribute('data-medium', 'submarine')
      await expect(page.locator('.sea-caption')).toHaveCSS('opacity', '1')
      await page.waitForTimeout(530)
      await shot(page, '04-hud')
    }
    await expect(target(page, 'verdict')).toBeVisible({ timeout: 17000 })
    if (i < 4) {
      await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'paused')
      await expect(page.locator('.run-meter')).toHaveText([50, 250, 800, 1600][i] + ' m')
    }
    await expect(page.locator('.verdict')).toContainText(tiers[tier].rank)
    await expect(page.locator('[aria-live=polite]').first()).toContainText(tiers[tier].rank)
    const speech = await page.locator('[aria-live=polite]').first().ariaSnapshot()
    expect(speech).toContain(tiers[tier].rank)
    if (tier === 1) {
      expect(speech).toContain('Pip moved 50 meters')
      await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'paused')
    }
    await expect(page.locator('.run-result')).toContainText(tiers[tier].points * 10 + ' m')
    if (tier >= 3) await expect(page.locator('.run-result')).toContainText(tier - 2 + ' boost')
    if (tier === 5) expect(speech).toContain('Via submarine cable')
    expect(speech).toContain(tier ? 'milliseconds' : 'Zero points')
    if (tier === 6) expect(speech).toContain('Plus 80 points.')
    await test.info().attach('Announcement ' + i, { body: speech, contentType: 'text/plain' })
    if (tier === 5) {
      await expect(page.locator('.verdict-destination')).toHaveCSS('opacity', '1')
      await expect(page.locator('.route-strip .pip')).toBeVisible()
      await expect(page.locator('.route-strip')).toContainText('Melbourne')
    }
    if (tier >= 5) {
      await page.waitForTimeout(1570)
      await shot(page, 'verdict-' + tier)
    }
    if (i > 0) await page.keyboard.press('Enter')
  }
  await expect(target(page, 'summary')).toBeVisible()
  await page.waitForTimeout(1700)
  await shot(page, '07-summary')
  await expect(page.locator('.pip')).toBeVisible()
  await expect(page.locator('.trip-finish')).toHaveAttribute('data-center', 'ES')
  await expect(page.locator('.bubble')).toContainText('1600 m')
  await page.locator('.results button').nth(2).hover()
  await expect(page.locator('.trip-finish')).toHaveAttribute('data-center', 'AU')
  await page.getByText('Copy my pings').click()
  const share = await page.evaluate(() => navigator.clipboard.readText())
  for (const value of labels) expect(share).not.toContain(value)
  expect(share).toContain('#014 from Singapore')
  expect(share).toContain('160 pts')
  await page.locator('.results button').nth(2).click()
  await expect(page.locator('.verdict')).toContainText('Other side of the world')
  await page.keyboard.press('Escape')
  await expect(page.locator('.verdict')).toHaveCount(0)
  await page.getByText('Replay').click()
  await expect(target(page, 'verdict')).toBeVisible()
  await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'paused')
  await page.keyboard.press('Enter')
  await expect(page.locator('.run-heading')).toHaveText('150 m')
  await expect(page.locator('.run-meter')).toHaveText('150 m')
  await expect(page.locator('.run-heading')).toContainText('Boost ×1')
  expect(calls()).toBe(5)
  expect(errors).toEqual([])
})
test('keyboard-only reduced motion, location privacy, axe and reload', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 51.50747, longitude: -0.1279 })
  await mock(page, [2, 4, 1, 3, 6])
  await page.goto('/')
  await expect(target(page, 'landing')).toBeVisible()
  await axe(page)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.locator('.chip')).toBeFocused()
  await expect(page.locator('.chip')).toContainText('Singapore')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Test ping' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  for (let i = 0; i < 5; i++) {
    await expect(page.getByPlaceholder('Type an AWS service')).toBeFocused()
    if (i === 0) {
      await expect(page.locator('.landing')).toHaveCount(0)
      await expect(page.locator('.progress i').last()).toHaveCSS('opacity', '1')
      await axe(page)
    }
    await page.keyboard.type('test')
    await page.keyboard.press('Enter')
    await expect(target(page, 'verdict')).toBeVisible()
    if (i === 0) {
      await expect(page.locator('.fiber')).toHaveAttribute('data-segment', 'paused')
      await expect(page.locator('.fiber')).toHaveAttribute('data-medium', 'land')
    }
    if (i === 1) {
      await page.waitForTimeout(350)
      await axe(page)
    }
    await page.keyboard.press('Enter')
  }
  await expect(target(page, 'summary')).toBeVisible()
  await page.waitForTimeout(300)
  await axe(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await expect(target(page, 'summary')).toBeVisible()
  await expect(page.locator('.results button')).toHaveCount(5)
})
test('real API hides the bank, merges guest results and blocks duplicates', async ({ request }) => {
  const get = (op: string) => request.get('/api/game?op=' + op)
  const anonId = randomUUID(),
    cityId = singapore.id
  const post = (op: string, data: object) =>
    request.post('/api/game?op=' + op, {
      headers: { 'x-forwarded-for': '192.0.2.18' },
      data: { anonId, ...data },
    })
  const today = await (await get('today')).json()
  expect(today.prompts).toHaveLength(5)
  expect(JSON.stringify(today)).not.toMatch(/aliases|seedTier|DynamoDB|Amazon RDS/i)
  const attempt = { id: randomUUID(), round: 0, receipt: undefined as string | undefined }
  for (const [i, p] of today.prompts.entries()) {
    const { token } = await (await post('start', { ...attempt, promptId: p.id })).json()
    const data = { token, answer: ['DataSync', 'RDS', 'Polly', 'AWS Lambda', 'Athena'][i], ...attempt }
    const r = await post('submit', data)
    expect(r.ok(), await r.text()).toBeTruthy()
    attempt.receipt = (await r.json()).receipt
    if (!i) expect((await post('submit', data)).status()).toBe(409)
  }
  expect((await (await post('profile', {})).json()).results).toEqual([])
  const auth = await post('auth', {
    email: anonId + '@example.com',
    password: randomUUID(),
    register: true,
    receipt: attempt.receipt,
  })
  expect(auth.ok(), await auth.text()).toBeTruthy()
  expect((await (await post('profile', {})).json()).signedIn).toBeTruthy()
  expect((await (await get('leaderboard&day=' + today.day)).json()).length).toBeGreaterThan(0)
  expect(await (await get('recent')).text()).not.toMatch(/Athena|DataSync|Polly/)
  const og = await request.get('/api/og?d=' + day + '&p=' + cityId + '.56120')
  expect(og.headers()['content-type']).toContain('image/png')
  const png = await og.body()
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  const fs = await import('node:fs/promises')
  await fs.mkdir('test-results/frames', { recursive: true })
  await fs.writeFile('test-results/frames/og.png', png)
  await test.info().attach('og', { body: png, contentType: 'image/png' })
})
test('responsive layout and timeout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mock(page, [0, 1, 2, 3, 4])
  await page.goto('/')
  await expect(target(page, 'landing')).toBeVisible()
  for (const [width, height] of [
    [1920, 1080],
    [768, 1024],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('canvas')).toBeVisible()
    await page.waitForTimeout(width === 1920 ? 1800 : 500)
    const backdrop = width / height <= 0.8 ? 'canopy-mobile.webp' : 'canopy.webp'
    await expect(page.locator('.surface')).toHaveCSS('background-image', new RegExp('/art/' + backdrop))
    await expect(page.locator('.facility.origin')).toHaveText('SG')
    await expect(page.locator('.test-ping')).toBeInViewport()
    await shot(page, 'landing-' + width)
    await expect(page.locator('.primary')).toBeInViewport()
  }
  await page.getByText('Start run').click()
  await expect(page.locator('input')).toBeFocused()
  await page.waitForTimeout(620)
  await shot(page, 'console-mobile')
  await expect(target(page, 'verdict')).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.verdict')).toContainText('Time ran out')
  await expect(page.locator('.route-strip')).toHaveCount(0)
})
test('real local game, registration, history and return visit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByText('Start run').click()
  for (const label of ['DataSync', 'RDS', 'Polly', 'AWS Lambda', 'Athena']) {
    const field = page.getByPlaceholder('Type an AWS service')
    await expect(field).toBeFocused()
    await field.fill(label)
    await field.press('Enter')
    await expect(target(page, 'verdict')).toBeVisible()
    await page.keyboard.press('Enter')
  }
  await page.getByText('Sign up for leaderboard').click()
  await page.getByLabel('Email').fill(randomUUID() + '@example.com')
  await page.getByLabel('Password').fill(randomUUID())
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByText(/Rank #/).click()
  await expect(page.locator('dialog')).toContainText('· You')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByText(/streak · History/).click()
  await expect(page.locator('dialog')).toContainText(day)
  await page.reload()
  await expect(target(page, 'summary')).toBeVisible()
  await expect(page.locator('.results button')).toHaveCount(5)
  await expect(page.locator('.results')).toContainText('Polly')
  await page.getByRole('button', { name: 'Title screen' }).click()
  await expect(target(page, 'landing')).toBeVisible()
  await page.getByText('Play again').click()
  await expect(page.getByPlaceholder('Type an AWS service')).toBeFocused()
})
test('performance over five games including a throttled tier 5 flight', async ({ page, context }) => {
  test.skip(!process.env.PERF_SAMPLE, 'Requires a NEXT_PUBLIC_PERF_SAMPLE=1 production build')
  test.setTimeout(240000)
  await page.addInitScript(() =>
    localStorage.setItem('ptp:introSeen', new Date().toISOString().slice(0, 10)),
  )
  await mock(page)
  const dev = await context.newCDPSession(page)
  await page.goto('/')
  const samples: string[] = []
  for (let round = 0; round < 5; round++) {
    await page.getByText(round ? 'Replay' : 'Start run').click()
    for (const [i, tier] of set.entries()) {
      if (!round) {
        const field = page.getByPlaceholder('Type an AWS service')
        await expect(field).toBeFocused()
        await field.fill(labels[i])
        if (tier === 5) await dev.send('Emulation.setCPUThrottlingRate', { rate: 4 })
        await field.press('Enter')
        if (tier === 5) {
          await expect(target(page, 'pinging')).toBeVisible()
          const fps = await page.evaluate(
            () =>
              new Promise<number>((resolve) => {
                const start = performance.now()
                let count = 0
                function frame(t: number) {
                  count++
                  if (t - start < 2000) requestAnimationFrame(frame)
                  else resolve((1000 * count) / (t - start))
                }
                requestAnimationFrame(frame)
              }),
          )
          console.log('Tier 5 at 4x CPU slowdown, frames/s:', fps.toFixed(1))
          await dev.send('Emulation.setCPUThrottlingRate', { rate: 1 })
        }
      }
      await expect(target(page, 'verdict')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(target(page, 'verdict')).toHaveCount(0)
    }
    await expect(target(page, 'summary')).toBeVisible()
    await page.waitForTimeout(2300)
    const sample = await page
      .locator('canvas')
      .evaluateAll((layers) =>
        layers.map((c) => [c.className, c.getAttribute('width'), c.getAttribute('height')]),
      )
    expect(sample).toEqual([['pip', '36', '36']])
    samples.push(JSON.stringify(sample))
    console.log('End of game', round + 1, 'active canvases', sample)
  }
  expect(new Set(samples).size).toBe(1)
})

test('arcade controls, mobile guide and game sounds', async ({ page }) => {
  await mock(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(target(page, 'landing')).toBeVisible()
  const sound = page.getByRole('button', { name: 'Game sounds' })
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await page.getByRole('button', { name: 'How to play' }).click()
  await expect(page.getByRole('dialog')).toContainText('Orbit')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('button', { name: 'Daily leaderboard' }).click()
  await expect(page.getByRole('dialog')).toContainText('No signed-in players yet.')
  await page.getByText('Back to game').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByText('Start run').click()
  await page.getByPlaceholder('Type an AWS service').fill('RDS')
  await page.keyboard.press('Enter')
  await expect(target(page, 'verdict')).toBeVisible()
  await expect(page.locator('.rounds')).toContainText('Prompt 1 / 5')
  await expect(page.locator('.points')).toContainText('5')
  await page.waitForTimeout(450)
  const card = await page.locator('.verdict').boundingBox()
  const meter = await page.locator('.run-meter').boundingBox()
  expect(card!.y + card!.height).toBeLessThan(meter!.y)
  await shot(page, 'mobile-verdict')
})

test('Test ping carries five answers from Singapore to California without saving', async ({ page }) => {
  let starts = 0
  page.on('request', (r) => {
    if (r.url().includes('op=start')) starts++
  })
  const calls = await mock(page)
  await page.goto('/?fiber=1#title')
  const launch = page.getByRole('button', { name: 'Test ping' })
  await expect(launch).toBeEnabled()
  const snapshot = () => page.evaluate(() => JSON.stringify(localStorage))
  const saved = await snapshot()
  await launch.click()
  const cable = page.locator('.fiber'),
    status = page.getByRole('status'),
    heading = page.locator('.run-heading')
  await expect(cable).toHaveAttribute('data-segment', 'descending')
  await expect(page.locator('.surface')).toHaveCSS('background-image', /canopy.webp/)
  const totals = [100, 300, 650, 1200, 2000]
  for (const [i, answer] of [
    'Amazon S3',
    'Amazon RDS',
    'AWS Fargate',
    'AWS Snowball',
    'AWS HealthScribe',
  ].entries()) {
    await expect(status).toContainText('Test ping · ' + (i + 1) + '/5')
    await expect(page.locator('.run-answer')).toHaveText(answer)
    await expect(cable).toHaveAttribute('data-segment', 'crossing')
    if (i === 0) await expect(cable).toHaveAttribute('data-medium', 'land')
    if (i === 3) {
      await expect(heading).toHaveText('750 m')
      await expect(cable).toHaveAttribute('data-segment', 'paused')
      await expect(page.getByText(/charging/i)).toHaveCount(0)
      await expect(heading).toHaveText('Boost ×1')
      await expect(cable).toHaveAttribute('data-medium', 'submarine')
      await shot(page, 'demo-sea')
      await expect(heading).toHaveText('Boost ×2')
      await expect(heading).toHaveText('Boost ×3')
    }
    if (i === 4) {
      await expect(heading).toHaveText('Boost ×4')
      await expect(cable).toHaveAttribute('data-segment', 'ascending')
    }
    await expect(page.locator('.demo-progress .complete')).toHaveCount(i + 1)
    await expect(heading).toHaveText(totals[i] + ' m')
    await expect(status.locator('b')).toHaveText(totals[i] / 10 + ' pts')
    if (i < 4) {
      await expect(cable).toHaveAttribute('data-segment', 'paused')
      await expect(page.locator('.run-meter')).toHaveText(totals[i] + ' m')
      await expect(page.locator('.destination')).toHaveCSS('opacity', '0')
      if (i === 0) await shot(page, 'demo-land')
    }
  }
  await expect(cable).toHaveAttribute('data-segment', 'delivered')
  await expect(status).toContainText('Delivered')
  await expect(page.locator('.route')).toContainText('Singapore → N. California')
  await expect(page.locator('.destination')).toHaveAttribute('data-region', 'us-west-1')
  await expect(page.locator('.surface')).toHaveCSS('background-image', /bridge.webp/)
  await expect(page.locator('.destination')).toHaveCSS('opacity', '1')
  await shot(page, 'delivered')
  await page.getByText('Replay test').click()
  await expect(status).toContainText('Test ping · 1/5')
  await expect(status.locator('b')).toHaveText('0 pts')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Start run')).toBeVisible()
  await expect(page.locator('.origin')).toHaveCSS('opacity', '1')
  expect(await snapshot()).toBe(saved)
  expect(calls()).toBe(0)
  expect(starts).toBe(0)
})
test('Test ping on mobile keeps all five reduced motion results readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 375, height: 812 })
  await mock(page)
  await page.goto('/')
  await page.getByText('Test ping').click()
  for (const total of [100, 300, 650, 1200, 2000]) {
    await expect(page.locator('.run-heading')).toHaveText(total + ' m')
    await expect(page.locator('.run-answer')).toBeInViewport()
  }
  await expect(page.locator('.destination')).toHaveAttribute('data-region', 'us-west-1')
  await expect(page.getByText('Replay test')).toBeInViewport()
  await shot(page, 'demo-mobile')
  await page.getByText('Back to title').click()
  await expect(page.getByText('Start run')).toBeVisible()
})

test('domestic scored route stays underground while the next international one uses the sea', async ({
  page,
}) => {
  let starts = 0
  page.on('request', (r) => {
    if (r.url().includes('op=start')) starts++
  })
  const calls = await mock(page, [2, 3])
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByText('Start run').click()
  const input = page.getByPlaceholder('Type an AWS service')
  const canvas = page.locator('.fiber')
  await input.fill('RDS')
  await input.press('Enter')
  await expect(canvas).toHaveAttribute('data-segment', 'crossing')
  await expect(page.locator('.destination')).toHaveAttribute('data-center', 'SG')
  await expect(canvas).toHaveAttribute('data-medium', 'land')
  await expect(page.locator('.sea-caption')).toHaveCount(0)
  await expect(target(page, 'verdict')).toBeVisible()
  await expect(canvas).toHaveAttribute('data-segment', 'paused')
  await page.waitForTimeout(400)
  await expect(page.locator('.verdict')).toContainText('Singapore')
  await shot(page, 'mobile-next-door')
  await page.keyboard.press('Enter')
  await input.fill('S3')
  await expect(canvas).toHaveAttribute('data-segment', 'paused')
  await expect(page.locator('.run-meter')).toHaveText('100 m')
  await input.press('Enter')
  await expect(canvas).toHaveAttribute('data-segment', 'crossing')
  await expect(canvas).toHaveAttribute('data-segment', 'paused')
  await expect(page.locator('.run-meter')).toHaveText('200 m')
  await expect(page.locator('.run-answer')).toHaveText('S3')
  await expect(input).toHaveCount(0)
  await shot(page, 'stop-mobile')
  await expect(canvas).toHaveAttribute('data-segment', 'crossing')
  await expect(canvas).toHaveAttribute('data-medium', 'submarine')
  expect(starts).toBe(2)
  expect(calls()).toBe(2)
  await expect(page.locator('.route')).toContainText('Jakarta')
  await expect(page.locator('.destination')).toHaveAttribute('data-center', 'ID')
  await expect(page.locator('.sea-caption')).toHaveCSS('opacity', '1')
  await page.waitForTimeout(100)
  await shot(page, 'submarine-mobile')
  await expect(canvas).toHaveAttribute('data-segment', 'paused')
  await expect(page.locator('.run-meter')).toHaveText('300 m')
  await expect(page.locator('.run-result')).toHaveText('200 m · 1 boost')
  await expect(page.locator('.points .sr-only')).toHaveText('30')
  expect(starts).toBe(2)
  expect(calls()).toBe(2)
})

test('guests can finish two different runs on mobile and restore the latest without an account', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByText('Start run').click()
  const prompts = []
  for (let round = 0; round < 2; round++) {
    const field = page.getByPlaceholder('Type an AWS service')
    await expect(field).toBeFocused()
    prompts.push(await page.locator('#prompt').textContent())
    for (let i = 0; i < 5; i++) {
      await expect(field).toBeFocused()
      await field.fill('miss-' + round)
      await field.press('Enter')
      await expect(target(page, 'verdict')).toBeVisible()
      await page.keyboard.press('Enter')
    }
    await expect(target(page, 'summary')).toBeVisible()
    await expect(page.locator('.trip-finish')).toHaveAttribute('data-center', 'SG')
    await expect(page.getByText('Sign up for leaderboard')).toBeInViewport()
    await expect(page.getByText('Play again')).toBeInViewport()
    if (!round) {
      await shot(page, 'guest-mobile')
      await page.getByText('Play again').click()
    }
  }
  expect(prompts[0]).not.toBe(prompts[1])
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ptp:history')!))).toHaveLength(2)
  await page.reload()
  await expect(page.locator('.results')).toContainText('miss-1')
  await expect(page.getByText('Guest scores stay in this browser.')).toBeVisible()
})

test('sign up before playing, sign out and sign back in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const email = randomUUID() + '@example.com',
    password = randomUUID()
  for (const register of [true, false]) {
    await page.locator('.chip').click()
    if (register) await page.getByText('Create an account').click()
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: register ? 'Create account' : 'Sign in', exact: true }).click()
    await expect(page.locator('.chip')).toContainText('Account')
    await expect(page.getByText('Start run')).toBeVisible()
    if (register) {
      await page.locator('.chip').click()
      await page.getByText('Sign out').click()
      await expect(page.locator('.chip')).toContainText('Sign in')
    }
  }
})
