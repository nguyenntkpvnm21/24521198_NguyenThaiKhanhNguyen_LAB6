import { expect, test, type WebSocketRoute } from '@playwright/test'
import { demoTracker, type TrackerDelta } from '../server/tracker-contracts.js'

test('HW3 tracker fixture: two tabs, reordered deltas, keyboard and mobile', async ({ context }) => {
  const base = demoTracker(new Date('2026-12-23T00:00:00Z'))
  const sockets: WebSocketRoute[] = []
  const errors: string[] = []
  let reads = 0
  await context.route('**/src/lib/config.ts*', route => route.fulfill({ contentType: 'application/javascript', body:
    `export const firebaseSettings={success:false};export const pusherSettings={key:'explicit-browser-fixture',cluster:'ap1',channel:'lab6-evidence',event:'post-created'};` }))
  await context.route('**/api/v2/posts?limit=20', route => { reads++; return route.fulfill({ json: { posts: [] } }) })
  await context.route('**/api/v2/tracker', route => { reads++; return route.fulfill({ json: { tracker: base } }) })
  await context.routeWebSocket('**/*', socket => {
    socket.send(JSON.stringify({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: 'fixture.1', activity_timeout: 120 }) }))
    socket.onMessage(message => {
      const data = JSON.parse(String(message)) as { event: string }
      if (data.event === 'pusher:subscribe') {
        sockets.push(socket)
        socket.send(JSON.stringify({ event: 'pusher_internal:subscription_succeeded', channel: 'lab6-evidence', data: '{}' }))
      }
    })
  })
  const a = await context.newPage(); const b = await context.newPage()
  for (const page of [a, b]) {
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.goto('/')
    await expect(page.getByTestId('losing-streak')).toContainText('3')
    await expect(page.locator('.tracker-status')).toContainText('Đã kết nối')
  }
  await expect.poll(() => sockets.length).toBe(2)
  const baselineReads = reads
  const first = { ...base.matches[4]!, id: 'fixture-new-a', playedAt: '2026-12-23T01:00:00Z', updatedAt: '2026-12-23T01:00:00Z' }
  const second = { ...first, id: 'fixture-new-b', playedAt: '2026-12-23T02:00:00Z', updatedAt: '2026-12-23T02:00:00Z' }
  const emit = (delta: TrackerDelta) => sockets.forEach(socket => socket.send(JSON.stringify({ event: 'tracker-updated', channel: 'lab6-evidence', data: JSON.stringify(delta) })))
  const newest = { ...base, version: 3, matches: [second], standing: { ...base.standing, previousPosition: 9, position: 8 } }
  emit(newest); emit({ ...base, version: 2, matches: [first] }); emit(newest)
  for (const page of [a, b]) {
    await expect(page.getByTestId('losing-streak')).toContainText('5')
    await expect(page.getByTestId('standing')).toContainText('8 / 10')
    await expect(page.getByTestId('rank-change')).toContainText('↑ 1')
    await expect(page.locator('[data-match-id="fixture-new-b"]')).toHaveCount(1)
    await expect(page.locator('[data-match-id="fixture-new-a"]')).toHaveCount(1)
  }
  expect(reads).toBe(baselineReads)
  const stories = a.getByRole('list', { name: 'Stories Man Dan FC demo' })
  await stories.focus(); await a.keyboard.press('End')
  await expect.poll(() => stories.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
  await a.keyboard.press('Home'); await expect.poll(() => stories.evaluate(el => el.scrollLeft)).toBe(0)
  await a.getByRole('button', { name: 'Man Dan FC tiếp' }).focus(); await a.keyboard.press('Enter')
  await expect.poll(() => stories.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
  for (const width of [390, 320]) {
    await a.setViewportSize({ width, height: 900 })
    expect(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await expect(a.getByTestId('standing')).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('HW3 tracker fixture: empty results and optional Sentry', async ({ page }) => {
  const base = { ...demoTracker(), matches: [] }
  await page.route('**/api/v2/tracker', route => route.fulfill({ json: { tracker: base } }))
  await page.route('**/api/v2/posts?limit=20', route => route.fulfill({ json: { posts: [] } }))
  const sentryRequests: string[] = []
  page.on('request', request => { if (/sentry.*envelope/.test(request.url())) sentryRequests.push('unexpected') })
  await page.goto('/')
  await expect(page.getByTestId('losing-streak')).toContainText('0')
  await expect(page.getByText('Chưa có trận đã kết thúc.')).toBeVisible()
  await page.getByText('Chỉ số trải nghiệm · phiên trình duyệt hiện tại', { exact: true }).click()
  await expect(page.locator('[data-vital="CLS"]')).toBeVisible()
  expect(sentryRequests).toEqual([])
})
