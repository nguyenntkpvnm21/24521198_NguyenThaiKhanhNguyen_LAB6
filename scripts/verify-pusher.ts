import { randomUUID } from 'node:crypto'
import { chromium } from '@playwright/test'
import Pusher from 'pusher'

const names = ['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'] as const
if (names.some((name) => !process.env[name])) { console.error('Live Pusher check blocked: missing server configuration.'); process.exit(1) }
const browser = await chromium.launch({ headless: true, executablePath: process.env.LAB6_BROWSER_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' })
try {
  const page = await browser.newPage()
  let feedGets = 0
  page.on('request', (request) => { if (request.method() === 'GET' && new URL(request.url()).pathname === '/api/v2/posts') feedGets++ })
  await page.goto('http://127.0.0.1:5176')
  await page.getByText('Đã kết nối · Nhận bài mới trực tiếp').waitFor({ timeout: 20_000 })
  await page.getByText('Đang tải bài viết…').waitFor({ state: 'hidden', timeout: 20_000 })
  const originalGets = feedGets
  const pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true })
  const id = `lab6-live-${randomUUID()}`
  const post = { _id: id, author: 'Pusher live check · Demo', createdAt: new Date().toISOString(), caption: 'DEMO: kiểm tra event thật, không phải bằng chứng và không lưu DB.', verification: 'unverified', isDemo: true }
  await pusher.trigger('lab6-evidence', 'post-created', post)
  const card = page.locator(`[id="post-${id}"]`)
  await card.waitFor({ timeout: 15_000 })
  if (await page.locator('.post-card').first().getAttribute('id') !== `post-${id}`) throw new Error('Prepend check failed')
  await pusher.trigger('lab6-evidence', 'post-created', post)
  await page.getByLabel('Mô tả / ngữ cảnh').fill('Kiểm tra nhập liệu không refetch.')
  await card.getByRole('button', { name: 'Like', exact: true }).click()
  await card.getByRole('button', { name: 'Verify', exact: true }).click()
  // Pusher REST success precedes delivery; a second sentinel proves replay has passed through the stream.
  await pusher.trigger('lab6-evidence', 'post-created', { ...post, _id: `${id}-sentinel` })
  await page.locator(`[id="post-${id}-sentinel"]`).waitFor({ timeout: 15_000 })
  if (await card.count() !== 1 || feedGets !== originalGets) throw new Error('Dedup/refetch check failed')
  console.info('LIVE PUSHER PASS: real event received; prepend, duplicate _id and no feed refetch verified. Payload explicitly demo; no DB persistence claimed.')
} catch { console.error('Live Pusher verification failed; provider details redacted.'); process.exitCode = 1 }
finally { await browser.close() }
