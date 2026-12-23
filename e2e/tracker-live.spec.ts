import { mkdir, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { trackerSchema, summarizeTracker } from '../server/tracker-contracts.js'

test.use({ baseURL: process.env.LAB6_TRACKER_URL || 'http://127.0.0.1:5176' })
test('HW3 real MongoDB + Pusher demo delta, two tabs and reload', async ({ context, request }) => {
  test.skip(process.env.LAB6_TRACKER_LIVE !== '1', 'Explicit opt-in: creates/updates only lab6_tracker demo data.')
  test.setTimeout(120_000)
  function demo(args: string[]) {
    const result = spawnSync(process.execPath, ['--env-file=.env.server.local', '--import', 'tsx', 'scripts/tracker-demo.ts', ...args], { encoding: 'utf8', timeout: 30_000, windowsHide: true })
    expect(result.status, 'Demo CLI succeeds (provider details intentionally omitted)').toBe(0)
    return JSON.parse(result.stdout.trim()) as { version: number; latestMatchId: string; persisted: boolean; realtimePublished: boolean }
  }
  const seed = demo(['seed'])
  const response = await request.get('/api/v2/tracker')
  expect(response.status()).toBe(200)
  const initial = trackerSchema.parse((await response.json()).tracker)
  expect(initial.version).toBe(seed.version)
  const a = await context.newPage(); const b = await context.newPage()
  const errors: string[] = []
  const reads = [0, 0]; const events = [0, 0]; const navigations = [0, 0]
  for (const [index, page] of [a, b].entries()) {
    page.on('console', msg => { if (msg.type() === 'error') errors.push('application console error') })
    page.on('pageerror', () => errors.push('application exception'))
    page.on('request', req => { if (/\/api\/v2\/(tracker|posts)(\?|$)/.test(req.url())) reads[index]++ })
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations[index]++ })
    page.on('websocket', ws => ws.on('framereceived', frame => {
      try { if (JSON.parse(String(frame.payload)).event === 'tracker-updated') events[index]++ } catch { /* ignore control frames */ }
    }))
    await page.goto('/')
    await expect(page.locator('.tracker-status')).toContainText('Đã kết nối', { timeout: 30_000 })
    await expect(page.getByTestId('losing-streak')).toContainText(String(summarizeTracker(initial).losingStreak))
  }
  const beforeReads = [...reads]; const beforeNavigations = [...navigations]
  const updated = demo(['update', 'loss', String(initial.standing.position)])
  expect(updated.persisted).toBe(true); expect(updated.realtimePublished).toBe(true)
  for (const page of [a, b]) {
    await expect(page.locator('.tracker-status')).toContainText(`Phiên bản ${updated.version}`, { timeout: 20_000 })
    await expect(page.locator(`[data-match-id="${updated.latestMatchId}"]`)).toHaveCount(1)
    await expect(page.getByTestId('losing-streak')).toContainText(String(summarizeTracker(initial).losingStreak + 1))
  }
  demo(['replay'])
  await expect.poll(() => events.every(n => n === 2)).toBe(true)
  expect(reads).toEqual(beforeReads); expect(navigations).toEqual(beforeNavigations)
  for (const page of [a, b]) await expect(page.locator(`[data-match-id="${updated.latestMatchId}"]`)).toHaveCount(1)
  const eventDrivenGetCount = reads.map((count, i) => count - beforeReads[i])
  const stored = trackerSchema.parse((await (await request.get('/api/v2/tracker')).json()).tracker)
  expect(stored.version).toBe(updated.version)
  expect(stored.matches.filter(m => m.id === updated.latestMatchId)).toHaveLength(1)
  for (const page of [a, b]) {
    await page.bringToFront()
    await page.getByRole('list', { name: 'Stories Man Dan FC demo' }).focus()
    await page.keyboard.press('Home')
    await page.getByRole('button', { name: 'Man Dan FC trước' }).click()
  }
  const evidence = process.env.LAB6_HW3_EVIDENCE === '1'
  const dir = 'qa/evidence/hw3'
  if (evidence) {
    await mkdir(dir, { recursive: true })
    await a.locator('#man-dan-fc').screenshot({ path: `${dir}/01-tracker-tab-a-real.png` })
    await b.locator('#man-dan-fc').screenshot({ path: `${dir}/02-tracker-tab-b-real.png` })
  }
  await a.bringToFront()
  await a.reload()
  await expect(a.locator(`[data-match-id="${updated.latestMatchId}"]`)).toHaveCount(1)
  await a.getByRole('button', { name: 'Man Dan FC tiếp' }).click()
  await a.getByRole('list', { name: 'Stories Man Dan FC demo' }).focus()
  await a.keyboard.press('End'); await a.keyboard.press('Home')
  await a.locator('.vitals-panel summary').click()
  // Real interaction, no injected blocking task or fabricated metric.
  await expect.poll(() => a.locator('[data-vital="LCP"]').getAttribute('data-value')).not.toBe('')
  await a.waitForTimeout(1200)
  const vitals = await a.locator('[data-vital]').evaluateAll(elements => Object.fromEntries(elements.map(el => [el.getAttribute('data-vital'), el.getAttribute('data-value') === '' ? null : Number(el.getAttribute('data-value'))])))
  if (evidence) await a.locator('.vitals-panel').screenshot({ path: `${dir}/03-web-vitals-local-production.png` })
  await a.setViewportSize({ width: 390, height: 844 })
  expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (evidence) await a.locator('#man-dan-fc').screenshot({ path: `${dir}/04-tracker-mobile-real.png` })
  expect(errors).toEqual([])
  if (evidence) await writeFile(`${dir}/live-acceptance.json`, JSON.stringify({
    capturedAt: new Date().toISOString(), environment: process.env.LAB6_TRACKER_URL || 'local Vite development',
    services: 'real MongoDB lab6/lab6_tracker + Pusher; demo football data; ordinary Playwright (not MCP)',
    versionBefore: initial.version, versionAfter: updated.version, matchId: updated.latestMatchId,
    databaseViaReadOnlyApi: { versionMatches: stored.version === updated.version, uniqueMatch: true },
    losingStreak: summarizeTracker(stored).losingStreak, eventsPerTabIncludingReplay: events,
    cardsPerTab: [1, 1], eventDrivenGetCount,
    noEventRefetchAssertedBeforeReload: true, noTabBNavigation: navigations[1] === beforeNavigations[1],
    persistedAfterReload: true, keyboard: 'PASS', mobile390: 'PASS', applicationConsoleErrors: errors.length,
    vitals, units: { LCP: 'ms', INP: 'ms', CLS: 'unitless' }, sentryDelivery: 'NOT VERIFIED: VITE_SENTRY_DSN missing',
  }, null, 2) + '\n')
})
