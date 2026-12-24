import { test, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { runDemo } from '../server/tracker-demo.js'
test('Bonus A2 tracker: real transaction and Change Streams update two tabs without refetch', async ({
  page,
  context,
}) => {
  test.skip(
    process.env.LAB6_BONUS_LIVE !== '1',
    'Explicit real MongoDB/Pusher opt-in required.',
  )
  test.setTimeout(90000)
  let stage = 'seed'
  const report: Record<string, unknown> = {
    kind: 'actual MongoDB transaction/outbox/Change Streams/Pusher and real Chromium; demo football, no model',
    result: 'FAIL',
  }
  try {
    await runDemo(['seed'], true)
    const b = await context.newPage()
    const pages = [page, b],
      gets = [0, 0],
      events = [0, 0]
    for (const [index, item] of pages.entries()) {
      item.on('websocket', (socket) =>
        socket.on('framereceived', ({ payload }) => {
          try {
            const frame = JSON.parse(
              typeof payload === 'string' ? payload : payload.toString(),
            )
            if (
              frame.channel === 'lab6-bonus-evidence' &&
              frame.event === 'tracker-updated'
            )
              events[index]++
          } catch {
            /* Never log raw frames. */
          }
        }),
      )
      await item.goto('/')
      await expect(item.locator('.tracker-status')).toContainText(
        'Đã kết nối',
        { timeout: 20000 },
      )
      await expect(item.getByTestId('losing-streak')).toBeVisible()
    }
    for (const [index, item] of pages.entries())
      item.on('request', (request) => {
        if (
          request.method() === 'GET' &&
          /\/api\/v2\/(posts|tracker)/.test(request.url())
        )
          gets[index]++
      })
    stage = 'update'
    const updated = await runDemo(['update', 'loss', '9'], true)
    const matchId = updated.latestMatchId
    expect(matchId).toBeTruthy()
    for (const item of pages)
      await expect(item.locator(`[data-match-id="${matchId}"]`)).toHaveCount(
        1,
        { timeout: 20000 },
      )
    expect(gets).toEqual([0, 0])
    stage = 'replay'
    await runDemo(['replay'], true)
    await expect.poll(() => events, { timeout: 15000 }).toEqual([2, 2])
    for (const item of pages)
      await expect(item.locator(`[data-match-id="${matchId}"]`)).toHaveCount(1)
    expect(gets).toEqual([0, 0])
    stage = 'reload'
    await page.reload()
    await expect(page.locator(`[data-match-id="${matchId}"]`)).toHaveCount(1)
    await mkdir('qa/evidence/bonus', { recursive: true })
    await page
      .locator('#man-dan-fc')
      .screenshot({ path: 'qa/evidence/bonus/06-tracker-streams-real.png' })
    Object.assign(report, {
      result: 'PASS',
      version: updated.version,
      matchId,
      tabs: 2,
      cardsPerTab: [1, 1],
      eventWindowGets: [0, 0],
      replayDeduplicated: true,
      reloadPersists: true,
      cliPublishesDirectly: false,
      writer: 'Mongo transaction: state plus insert-only bounded delta outbox',
      publisher: 'native Mongo Change Streams -> lab6-bonus-evidence',
      eventsPerTabIncludingReplay: events,
      eventCountersReliable: true,
    })
  } catch {
    console.error('BONUS_TRACKER_LIVE_FAILED; provider details withheld.')
    throw Error('Bonus tracker verification failed at ' + stage)
  } finally {
    await mkdir('qa/evidence/bonus', { recursive: true })
    await writeFile(
      'qa/evidence/bonus/a2-tracker-live.json',
      JSON.stringify(report, null, 2) + '\n',
    )
  }
})
