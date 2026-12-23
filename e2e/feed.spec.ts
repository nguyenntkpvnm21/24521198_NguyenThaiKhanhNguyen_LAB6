import { demoTracker } from '../server/tracker-contracts.js'
import { mkdir } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG9kAAAAASUVORK5CYII=', 'base64')
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v2/tracker', route => route.fulfill({ json: { tracker: demoTracker(new Date('2026-12-23T00:00:00Z')) } }))
})

test('keyboard dialog, personal actions, native file preview and responsive feed', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) errors.push(message.text()) })
  // Deterministic UI fixture only; service tests below use real endpoints.
  await page.route('**/api/v2/posts?limit=20', (route) => route.fulfill({ json: { posts: [{ _id: 'demo-timeline', author: 'Nhóm nhật ký · Demo', createdAt: '2026-12-10T09:00:00+07:00', caption: 'Nội dung minh họa cho browser UI test, không phải bằng chứng thật.', imageUrl: '/demo-timeline.svg', verification: 'reviewing', isDemo: true }] } }))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Mỗi dữ kiện/)
  const register = page.getByRole('button', { name: 'Đăng ký', exact: true })
  await register.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page.getByLabel('Tên hiển thị')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByLabel('Email', { exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByLabel('Mật khẩu', { exact: true })).toBeFocused()
  // The browser keeps repeated Tab presses inside the modal.
  for (let index = 0; index < 7; index++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(register).toBeFocused()
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(dialog.getByLabel('Email', { exact: true })).toBeFocused()
  await dialog.getByRole('button', { name: 'Đóng hộp thoại' }).click()
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeFocused()

  const stories = page.getByRole('list', { name: 'Incident Stories minh họa' })
  await stories.focus()
  // Reproduce a delayed native dialog-close notification after focus moved on.
  await page.locator('dialog').dispatchEvent('close')
  await expect(stories).toBeFocused()
  await page.keyboard.press('End')
  await expect.poll(() => stories.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
  await page.keyboard.press('Home')
  await expect.poll(() => stories.evaluate((element) => element.scrollLeft)).toBe(0)
  await page.getByRole('button', { name: 'Stories tiếp' }).click()
  await expect.poll(() => stories.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stories trước' }).click()
  await expect.poll(() => stories.evaluate((element) => element.scrollLeft)).toBe(0)

  const first = page.getByRole('article', { name: 'Bài viết của Nhóm nhật ký · Demo', exact: true })
  const like = first.getByRole('button', { name: 'Like', exact: true })
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'true')
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'false')
  const verify = first.getByRole('button', { name: 'Verify', exact: true })
  await verify.click()
  await expect(verify).toHaveAttribute('aria-pressed', 'true')
  await expect(first.getByRole('status')).toHaveText(/Bạn đã đánh dấu tự đối chiếu/)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }))
  await first.getByRole('button', { name: /Chia sẻ bài viết/ }).click()
  await expect(first.getByText('Đã sao chép liên kết của bài trên trang hiện tại.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('#post-demo-timeline')

  const caption = page.getByLabel('Mô tả / ngữ cảnh')
  await caption.fill('Ảnh minh họa cho kiểm tra preview, không phải bằng chứng thật.')
  await page.getByLabel('Ảnh đính kèm').setInputFiles({ name: 'demo.png', mimeType: 'image/png', buffer: png })
  const preview = page.getByRole('img', { name: 'Xem trước ảnh demo.png' })
  await expect(preview).toBeVisible()
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1)
  await expect(page.getByRole('button', { name: 'Đăng bằng chứng', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Bỏ ảnh' }).click()
  await expect(preview).not.toBeVisible()
  await page.getByLabel('Ảnh đính kèm').setInputFiles({ name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') })
  await expect(page.getByText('Chỉ nhận JPEG, PNG hoặc WebP.')).toBeVisible()
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expect(page.getByRole('heading', { name: 'Dòng bằng chứng' })).toBeVisible()
    await expect(caption).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('real Firebase email/password registration, sign-out, sign-in and session after reload', async ({ page }) => {
  test.skip(process.env.LAB6_LIVE_SERVICES !== '1', 'Opt in to real service verification with LAB6_LIVE_SERVICES=1.')
  const email = `lab6-check-${randomUUID()}@example.com`
  const password = `Aa1!${randomUUID()}`
  let created = false
  await page.goto('/')
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tên hiển thị').fill('Lab 6 kiểm tra')
  await dialog.getByLabel('Email', { exact: true }).fill(email)
  await dialog.getByLabel('Mật khẩu', { exact: true }).fill(password)
  const submit = dialog.getByRole('button', { name: 'Tạo tài khoản', exact: true })
  test.skip(await dialog.getByText('Đăng nhập chưa được kết nối. Bạn vẫn có thể xem feed demo.').count() > 0, 'Firebase client configuration is unavailable.')
  await expect(submit).toBeEnabled()
  try {
    await submit.click()
    await expect.poll(async () => (await dialog.getByRole('alert').count()) > 0 || !(await dialog.isVisible()), { timeout: 20_000 }).toBe(true)
    const providerDisabled = await dialog.getByText('Email/Password chưa được bật trong Firebase Authentication.').count()
    test.skip(providerDisabled > 0, 'Enable Email/Password in Firebase Authentication before verifying real auth.')
    await expect(dialog).not.toBeVisible()
    created = true
    await expect(page.getByText('Lab 6 kiểm tra', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await dialog.getByLabel('Email', { exact: true }).fill(email)
    await dialog.getByLabel('Mật khẩu', { exact: true }).fill(password)
    await dialog.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.getByText('Lab 6 kiểm tra', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Lab 6 kiểm tra', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Đăng xuất', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toHaveCount(0)
    const signed = await page.evaluate(async () => {
      const moduleUrl = '/src/lib/firebase.ts'
      const { auth } = await import(moduleUrl)
      const token = await auth.currentUser.getIdToken(true)
      const response = await fetch('/api/v2/media/sign', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ mimeType: 'image/png', size: 32 }) })
      const body = await response.json()
      return { status: response.status, unavailableMessage: response.status === 503 ? body.error : null }
    })
    expect([201, 503]).toContain(signed.status)
    if (signed.status === 503) expect(signed.unavailableMessage).toBe('Dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.')
  } finally {
    // Remove only this test's disposable account. No credentials or tokens are logged.
    const deleted = await page.evaluate(async (credentials) => {
      const moduleUrl = '/src/lib/firebase.ts'
      const { auth } = await import(moduleUrl)
      if (!auth) return false
      const apiKey = auth.app.options.apiKey
      let idToken = auth.currentUser?.email === credentials.email ? await auth.currentUser.getIdToken() : null
      if (!idToken) {
        const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...credentials, returnSecureToken: true }) })
        if (!response.ok) return false
        idToken = (await response.json()).idToken
      }
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) })
      return response.ok
    }, { email, password })
    if (created) expect(deleted, 'Disposable Firebase account must be removed').toBe(true)
  }
})

test('real Pusher public channel subscription', async ({ page }) => {
  test.skip(process.env.LAB6_LIVE_SERVICES !== '1', 'Opt in to real service verification with LAB6_LIVE_SERVICES=1.')
  await page.goto('/')
  test.skip(await page.getByText('Realtime chưa được kết nối · Đang hiển thị demo').count() > 0, 'Pusher client configuration is unavailable.')
  await expect(page.getByText('Đã kết nối · Nhận bài mới trực tiếp')).toBeVisible({ timeout: 20_000 })
})


// Explicit browser doubles for a deterministic error/retry UI, not service evidence.
test('HW1 optimistic rollback and retry with explicit auth and API fixtures', async ({ page }) => {
  const intentId = 'd89a715c-4998-4b87-b234-b27a899529a8'
  let uploads = 0; let creates = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  // Keep this fixture isolated even when run with the regular, configured dev server.
  await page.route('**/src/lib/config.ts*', (route) => route.fulfill({ contentType: 'application/javascript', body: 'export const firebaseSettings = { success: false }; export const pusherSettings = null;' }))
  await page.route('**/src/hooks/useAuth.ts*', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `export function useAuth() { return { user: {uid:'fixture-user',displayName:'HW1 Fixture · mocked',email:null}, initializing:false,error:null,available:true,getToken:async()=>'fixture-token',login:async()=>{},register:async()=>null,logout:async()=>{} } }`,
  }))
  await page.route('**/api/v2/media/sign', (route) => route.fulfill({ status: 201, json: {
    intentId, intentExpiresAt: new Date(Date.now() + 600_000).toISOString(),
    uploadUrl: 'https://api.cloudinary.com/v1_1/hw1-fixture/image/upload', fields: { public_id: 'lab6/hw1-fixture' },
  } }))
  await page.route('https://api.cloudinary.com/v1_1/hw1-fixture/image/upload', (route) => {
    uploads++; return route.fulfill({ json: { public_id: 'lab6/hw1-fixture' } })
  })
  await page.route('**/api/v2/posts*', async (route) => {
    if (route.request().method() === 'GET') { await route.fulfill({ json: { posts: [] } }); return }
    creates++
    if (creates === 1) {
      await gate
      await route.fulfill({ status: 503, json: { code: 'FIXTURE_UNAVAILABLE', error: 'HW1 fixture: create failed; form retained for retry.' } })
    } else await route.fulfill({ status: 201, json: {
      realtimePublished: true,
      post: { _id: 'hw1-fixture-saved', mediaIntentId: intentId, author: 'HW1 Fixture · mocked', caption: 'HW1 FIXTURE — rollback and retry; not real service evidence.', imageUrl: '/demo-timeline.svg', createdAt: new Date().toISOString(), verification: 'unverified', isDemo: true },
    } })
  })
  await page.goto('/')
  await page.setViewportSize({ width: 1280, height: 1000 })
  await page.getByLabel('Mô tả / ngữ cảnh').fill('HW1 FIXTURE — rollback and retry; not real service evidence.')
  await page.getByLabel('Ảnh đính kèm').setInputFiles({ name: 'hw1-fixture.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('button', { name: 'Đăng bằng chứng', exact: true }).click()
  await expect(page.locator('[data-pending="true"]')).toHaveCount(1)
  await expect(page.getByText('Đang gửi bài… Chưa được lưu trên server.')).toBeVisible()
  await page.locator('.upload-panel form').evaluate((form: HTMLFormElement) => form.requestSubmit())
  expect(creates).toBe(1)
  release()
  await expect(page.getByRole('alert')).toHaveText('HW1 fixture: create failed; form retained for retry.')
  await expect(page.locator('article')).toHaveCount(0)
  await expect(page.getByLabel('Mô tả / ngữ cảnh')).toHaveValue('HW1 FIXTURE — rollback and retry; not real service evidence.')
  await expect(page.getByRole('img', { name: 'Xem trước ảnh hw1-fixture.png' })).toBeVisible()
  if (process.env.LAB6_HW1_EVIDENCE === '1') {
    await mkdir('qa/evidence/hw1', { recursive: true })
    await page.evaluate(() => {
      const badge = document.createElement('p'); badge.id = 'hw1-fixture-badge'
      badge.textContent = 'HW1 BROWSER FIXTURE — mocked auth/upload/API; no live services'
      badge.style.cssText = 'position:fixed;top:0;left:0;right:0;padding:12px;background:#fff1c9;border-bottom:2px solid #8a5d13;color:#503908;text-align:center;z-index:100;font:bold 15px sans-serif'
      document.body.append(badge)
    })
    await page.locator('.upload-panel').scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'qa/evidence/hw1/06-rollback-explicit-fixture.png' })
    await page.locator('#hw1-fixture-badge').evaluate((element) => element.remove())
  }
  await page.getByRole('button', { name: 'Đăng bằng chứng', exact: true }).click()
  await expect(page.locator('#post-hw1-fixture-saved')).toHaveCount(1)
  await expect(page.locator('[data-pending="true"]')).toHaveCount(0)
  await expect(page.getByText('Bài đã được xác minh media và lưu trên server.')).toBeVisible()
  expect(creates).toBe(2); expect(uploads).toBe(1)
})
