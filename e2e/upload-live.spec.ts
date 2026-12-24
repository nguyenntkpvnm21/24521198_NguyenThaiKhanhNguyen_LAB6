import { mkdir, writeFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { setServers } from 'node:dns'
import mongoose from 'mongoose'
import { v2 as cloudinary } from 'cloudinary'
import { createCloudinaryProvider } from '../server/media.js'

const bonus = process.env.LAB6_BONUS_LIVE === '1'
const postCollection = bonus ? 'lab6_bonus_posts' : 'lab6_posts'
const intentCollection = bonus ? 'lab6_bonus_upload_intents' : 'lab6_upload_intents'
const liveChannel = bonus ? 'lab6-bonus-evidence' : 'lab6-evidence'

interface LivePost { _id: string; authorUid: string; username: string; caption: string; mediaUrl: string; mediaIntentId?: string }
interface Signed { intentId: string; uploadUrl: string; fields: Record<string, string> }
interface Observation { feedGets: number; documents: number; directUploads: number; bearerSign: boolean; events: Map<string, number> }
const report = (step: string, details: Record<string, unknown> = {}) => console.info(JSON.stringify({ step, status: 'PASS', ...details }))
function observe(page: Page): Observation {
  const observation: Observation = { feedGets: 0, documents: 0, directUploads: 0, bearerSign: false, events: new Map() }
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname === '/api/v2/posts') observation.feedGets++
    if (request.resourceType() === 'document') observation.documents++
    if (request.method() === 'POST' && url.hostname === 'api.cloudinary.com') observation.directUploads++
    if (request.method() === 'POST' && url.pathname === '/api/v2/media/sign') observation.bearerSign ||= /^Bearer \S+$/.test(request.headers().authorization ?? '')
  })
  page.on('websocket', (socket) => socket.on('framereceived', ({ payload }) => {
    try {
      const envelope = JSON.parse(typeof payload === 'string' ? payload : payload.toString()) as { event?: string; channel?: string; data?: unknown }
      if (envelope.event !== 'post-created' || envelope.channel !== liveChannel) return
      const data = typeof envelope.data === 'string' ? JSON.parse(envelope.data) as { _id?: string } : envelope.data as { _id?: string }
      if (data?._id) observation.events.set(data._id, (observation.events.get(data._id) ?? 0) + 1)
    } catch { /* Non-post protocol frames are intentionally ignored. */ }
  }))
  return observation
}
async function api(page: Page, path: string, body: unknown, authorization: 'valid' | 'invalid' | 'missing' = 'valid') {
  return page.evaluate(async ({ path, body, authorization }) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (authorization === 'valid') {
      const moduleUrl = '/src/lib/firebase.ts'
      const { auth } = await import(moduleUrl)
      headers.Authorization = `Bearer ${await auth.currentUser.getIdToken(true)}`
    } else if (authorization === 'invalid') headers.Authorization = 'Bearer invalid-fixture-token'
    const response = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body) })
    return { status: response.status, body: await response.json() as Record<string, unknown> }
  }, { path, body, authorization })
}
async function direct(page: Page, signed: Signed, base64: string) {
  return page.evaluate(async ({ signed, base64 }) => {
    const data = new FormData()
    for (const [key, value] of Object.entries(signed.fields)) data.append(key, value)
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    data.append('file', new Blob([bytes], { type: 'image/png' }), 'safe-demo.png')
    const response = await fetch(signed.uploadUrl, { method: 'POST', body: data })
    return response.status
  }, { signed, base64 })
}

test('live direct upload, MongoDB verification, two-tab Pusher and safe rejections', async ({ page, context }) => {
  test.skip(process.env.LAB6_LIVE_UPLOAD !== '1', 'Requires explicit real upload acceptance and server env configuration.')
  test.setTimeout(180_000)
  const hw1 = process.env.LAB6_HW1_EVIDENCE === '1'
  const evidenceDirectory = bonus ? 'qa/evidence/bonus/live' : 'qa/evidence/hw1'
  const consoleErrors: string[] = []
  page.on('pageerror', () => consoleErrors.push('application pageerror'))
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push('browser console error') })
  if (hw1) { await mkdir(evidenceDirectory, { recursive: true }); await page.setViewportSize({ width: 1280, height: 1000 }) }
  const required = ['MONGODB_URI', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
  expect(required.every((name) => Boolean(process.env[name]?.trim()))).toBe(true)
  const email = `lab6-upload-${randomUUID()}@example.com`
  const password = `Aa1!${randomUUID()}`
  const username = 'Lab 6 nghiệm thu · Demo'
  const caption = `DEMO NGHIỆM THU LAB 6 — ảnh minh họa an toàn, không phải bằng chứng thật. ${randomUUID()}`
  let stage = 'configuration'
  let accountCreated = false
  let retainedPostId: string | null = null
  let connection: mongoose.Connection | undefined
  const temporaryIntents = new Set<string>()
  const mainIntents = new Set<string>()
  const a = observe(page)
  await page.addInitScript(() => {
    const observed = window as Window & { lab6Progress?: { loaded: number; total: number; measurable: boolean }[] }
    observed.lab6Progress = []
    const send = XMLHttpRequest.prototype.send
    XMLHttpRequest.prototype.send = function (body) {
      this.upload.addEventListener('progress', (event) => observed.lab6Progress?.push({ loaded: event.loaded, total: event.total, measurable: event.lengthComputable }))
      send.call(this, body)
    }
  })
  try {
    await page.goto('/')
    await expect.poll(async () => {
      try { const health = await page.request.get('/api/v2/health'); return (await health.json()).status as string }
      catch { return 'initializing' }
    }, { timeout: 30_000, message: 'API must finish startup and report ready.' }).toBe('ready')
    report('api_ready_required_variables_present')
    if (hw1) await page.locator('.stories-section').screenshot({ path: `${evidenceDirectory}/01-stories-carousel-real.png` })
    stage = 'firebase_registration_and_login'
    await page.getByRole('button', { name: 'Đăng ký', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Tên hiển thị').fill(username)
    await dialog.getByLabel('Email', { exact: true }).fill(email)
    await dialog.getByLabel('Mật khẩu', { exact: true }).fill(password)
    await dialog.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click()
    await expect(dialog).not.toBeVisible({ timeout: 20_000 })
    accountCreated = true
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await dialog.getByLabel('Email', { exact: true }).fill(email)
    await dialog.getByLabel('Mật khẩu', { exact: true }).fill(password)
    await dialog.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await expect(dialog).not.toBeVisible({ timeout: 20_000 })
    const uid = await page.evaluate(async () => { const moduleUrl = '/src/lib/firebase.ts'; const { auth } = await import(moduleUrl); return auth.currentUser.uid as string })
    report('firebase_real_login')
    stage = 'mongo_and_two_tabs'
    if (process.env.DNS_SERVERS) setServers(process.env.DNS_SERVERS.split(',').map((value) => value.trim()))
    connection = await mongoose.createConnection(process.env.MONGODB_URI!, { dbName: 'lab6', serverSelectionTimeoutMS: 10_000 }).asPromise()
    const db = connection.db!
    expect(db.databaseName === 'lab6').toBe(true)
    const before = await db.collection(postCollection).countDocuments({ authorUid: uid })
    const tabB = await context.newPage()
    const b = observe(tabB)
    await tabB.goto('/')
    await Promise.all([page.getByText('Đã kết nối · Nhận bài mới trực tiếp').waitFor(), tabB.getByText('Đã kết nối · Nhận bài mới trực tiếp').waitFor()])
    await Promise.all([page.getByText('Đang tải bài viết…').waitFor({ state: 'hidden' }), tabB.getByText('Đang tải bài viết…').waitFor({ state: 'hidden' })])
    const getsA = a.feedGets
    const getsB = b.feedGets
    const documentsB = b.documents
    const base64 = await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360
      const drawing = canvas.getContext('2d')!
      drawing.fillStyle = '#edf0e6'; drawing.fillRect(0, 0, 640, 360)
      drawing.fillStyle = '#235446'; drawing.fillRect(32, 32, 576, 296)
      drawing.fillStyle = '#ffffff'; drawing.font = 'bold 36px sans-serif'; drawing.fillText('LAB 6 / DEMO', 62, 130)
      drawing.font = '22px sans-serif'; drawing.fillText('Direct upload acceptance', 62, 185); drawing.fillText('Safe illustration - not real evidence', 62, 235)
      return canvas.toDataURL('image/png').split(',')[1]!
    })
    const image = Buffer.from(base64, 'base64')
    expect(image.length > 0 && image.length <= 5 * 1024 * 1024).toBe(true)
    stage = 'valid_png_preview'
    await page.getByLabel('Mô tả / ngữ cảnh').fill(caption)
    await page.getByLabel('Ảnh đính kèm').setInputFiles({ name: 'lab6-demo-acceptance.png', mimeType: 'image/png', buffer: image })
    const preview = page.getByRole('img', { name: 'Xem trước ảnh lab6-demo-acceptance.png' })
    await expect.poll(() => preview.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(640)
    report('safe_png_selected_preview', { bytes: image.length })
    stage = 'signed_direct_upload_and_verified_post'
    // Delay only the real metadata request to make the transient UI observable.
    // Cloudinary upload remains direct browser XHR; no response or service is mocked.
    let releaseCreate: () => void = () => {}
    const createGate = new Promise<void>((resolve) => { releaseCreate = resolve })
    if (hw1) await page.route('**/api/v2/posts', async (route) => {
      if (route.request().method() === 'POST') await createGate
      await route.continue()
    })
    const signing = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/v2/media/sign' && response.request().method() === 'POST')
    const uploading = page.waitForResponse((response) => new URL(response.url()).hostname === 'api.cloudinary.com' && response.request().method() === 'POST')
    const creating = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/v2/posts' && response.request().method() === 'POST', { timeout: 60_000 }).catch(() => null)
    await page.getByRole('button', { name: 'Đăng bằng chứng', exact: true }).click()
    const signedResponse = await signing
    expect(signedResponse.status()).toBe(201)
    const signed = await signedResponse.json() as Signed
    mainIntents.add(signed.intentId)
    expect(a.bearerSign).toBe(true)
    const { signature, api_key: publicKey, ...wireFields } = signed.fields
    cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET })
    report('sign_api_201_with_bearer', { wireSignatureMatches: cloudinary.utils.api_sign_request(wireFields, process.env.CLOUDINARY_API_SECRET!) === signature, publicKeyMatchesConfigured: publicKey === process.env.CLOUDINARY_API_KEY })
    stage = 'cloudinary_upload_http'
    const uploadResponse = await uploading
    if (!uploadResponse.ok()) {
      const body = await uploadResponse.json() as { error?: { message?: string } }
      const message = body.error?.message ?? ''
      const category = /invalid signature/i.test(message) ? 'INVALID_SIGNATURE' : /api.?key/i.test(message) ? 'API_KEY_ERROR' : /cloud name/i.test(message) ? 'CLOUD_NAME_ERROR' : /not allowed|disabled|denied/i.test(message) ? 'PROVIDER_ACCESS_POLICY' : /image|file/i.test(message) ? 'FILE_VALIDATION' : 'OTHER_PROVIDER_ERROR'
      console.info(JSON.stringify({ step: stage, status: 'FAIL', http: uploadResponse.status(), category }))
      throw new Error('Provider upload rejected; details omitted.')
    }
    report('browser_binary_direct_to_cloudinary', { binaryRequests: a.directUploads })
    const progress = await page.evaluate(() => (window as Window & { lab6Progress?: { loaded: number; total: number; measurable: boolean }[] }).lab6Progress ?? [])
    expect(progress.some((event) => event.measurable && event.loaded > 0 && event.total > 0)).toBe(true)
    report('xhr_progress_measured', { measuredEvents: progress.length })
    if (hw1) {
      try {
        await expect(page.locator('[data-pending="true"]')).toHaveCount(1)
        await expect(page.getByText('Đang gửi bài… Chưa được lưu trên server.')).toBeVisible()
        await expect(page.getByRole('button', { name: /Đang xử lý/ })).toBeDisabled()
        await page.locator('[data-pending="true"]').scrollIntoViewIfNeeded()
        await page.screenshot({ path: `${evidenceDirectory}/02-optimistic-before-real-post.png` })
        report('hw1_optimistic_before_real_metadata_request', { pendingCards: 1, realServiceResponsesMocked: false, metadataRequestHeldForScreenshot: true })
      } finally { releaseCreate() }
    }
    stage = 'verified_metadata_create'
    const created = await creating
    if (!created) throw new Error('No metadata create response.')
    expect(created.status()).toBe(201)
    const saved = await created.json() as { post: LivePost; realtimePublished: boolean }
    expect(saved.realtimePublished).toBe(bonus ? null : true)
    if (hw1) expect(saved.post.mediaIntentId).toBe(signed.intentId)
    const postId = saved.post._id; retainedPostId = postId
    report('verified_metadata_post_201', { postId })
    stage = 'mongodb_owner_url_and_actual_media'
    if (bonus) { const input=created.request().postDataJSON();expect(input.clientRequestId).toMatch(/^[a-f0-9-]{36}$/);expect(input.clientContentHash).toMatch(/^[a-f0-9]{64}$/) }
    const persisted = await db.collection(postCollection).findOne({ _id: new mongoose.Types.ObjectId(postId) })
    expect(persisted?.authorUid === uid && saved.post.authorUid === uid).toBe(true)
    expect(persisted?.username === username).toBe(true)
    expect(persisted?.mediaUrl === saved.post.mediaUrl).toBe(true)
    expect(persisted?.caption === caption).toBe(true)
    expect(persisted?.createdAt instanceof Date && persisted?.updatedAt instanceof Date).toBe(true)
    expect(await db.collection(postCollection).countDocuments({ authorUid: uid })).toBe(before + 1)
    const intent = await db.collection(intentCollection).findOne({ id: signed.intentId })
    expect(intent?.ownerUid === uid && intent?.publicId?.startsWith('lab6/')).toBe(true)
    const provider = createCloudinaryProvider({ cloudName: process.env.CLOUDINARY_CLOUD_NAME!, apiKey: process.env.CLOUDINARY_API_KEY!, apiSecret: process.env.CLOUDINARY_API_SECRET! }, bonus)
    const media = await provider.verify({ id: signed.intentId, ownerUid: uid, publicId: intent!.publicId as string, mimeType: 'image/png', size: image.length, expiresAt: intent!.expiresAt as Date })
    expect(media === persisted?.mediaUrl).toBe(true)
    report('mongodb_document_owner_url_timestamps_match', { postId, database: 'lab6', mediaVerifiedByRealProviderAndMagic: true })
    stage = 'two_tab_realtime_and_cdn'
    const cardA = page.locator(`[id="post-${postId}"]`)
    const cardB = tabB.locator(`[id="post-${postId}"]`)
    await expect(cardA).toHaveCount(1)
    await expect(cardB).toHaveCount(1)
    await expect.poll(() => a.events.get(postId) ?? 0).toBe(1)
    await expect.poll(() => b.events.get(postId) ?? 0).toBe(1)
    await expect.poll(() => cardA.locator('img').evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true)
    expect(a.feedGets === getsA && b.feedGets === getsB).toBe(true)
    expect(b.documents === documentsB).toBe(true)
    report('two_tab_pusher_no_refetch_no_duplicate', { postId, tabACards: 1, tabBCards: 1, tabAEvents: a.events.get(postId), tabBEvents: b.events.get(postId), eventDrivenFeedGets: 0, cdnImageVisible: true })
    if (hw1) {
      await expect(page.locator('[data-pending="true"]')).toHaveCount(0)
      expect(await page.locator('article').filter({ hasText: caption }).count()).toBe(1)
      expect(consoleErrors).toEqual([])
      await cardA.screenshot({ path: `${evidenceDirectory}/03-confirmed-tab-a-real.png` })
      await cardB.screenshot({ path: `${evidenceDirectory}/04-realtime-tab-b-real.png` })
      const indexes = await db.collection(postCollection).indexes()
      expect(indexes.some((index) => index.key.createdAt === -1)).toBe(true)
      report('hw1_optimistic_replaced_index_and_console', { pendingCards: 0, confirmedCards: 1, consoleErrors: 0, createdAtIndex: true })
    }
    stage = 'metadata_retry_idempotency'
    const retried = await api(page, '/api/v2/posts', bonus ? created.request().postDataJSON() : { intentId: signed.intentId, caption })
    expect(retried.status).toBe(200)
    expect((retried.body.post as LivePost)._id === postId).toBe(true)
    expect(await db.collection(postCollection).countDocuments({ mediaIntentId: signed.intentId })).toBe(1)
    report('create_retry_same_post_no_duplicate', { postId })
    stage = 'reload_real_get_persistence'
    const reloadResponse = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/v2/posts' && response.request().method() === 'GET')
    await page.reload()
    const restored = await reloadResponse
    expect(restored.status()).toBe(200)
    expect((await restored.json() as { posts: LivePost[] }).posts.some((post) => post._id === postId)).toBe(true)
    await expect(page.locator(`[id="post-${postId}"]`)).toHaveCount(1)
    await expect.poll(() => page.locator(`[id="post-${postId}"] img`).evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true)
    report('reload_restores_post_from_real_get', { postId })
    if (hw1) {
      await expect(page.locator('[data-pending="true"]')).toHaveCount(0)
      await page.locator(`[id="post-${postId}"]`).screenshot({ path: `${evidenceDirectory}/05-persisted-after-reload-real.png` })
      expect(consoleErrors).toEqual([])
    }
    stage = 'reject_missing_wrong_token_and_invalid_metadata'
    const countBeforeRejection = await db.collection(postCollection).countDocuments({ authorUid: uid })
    for (const path of ['/api/v2/media/sign', '/api/v2/posts']) {
      expect((await api(page, path, {}, 'missing')).status).toBe(401)
      expect((await api(page, path, {}, 'invalid')).status).toBe(401)
    }
    if (bonus) {
      const replay=await api(page,'/api/v2/posts',{...created.request().postDataJSON(),caption:caption+' changed'});expect(replay.status).toBe(409)
      const wrong=await api(page,'/api/v2/moderation/reviews',{targetId:postId,requestId:randomUUID(),action:'reviewed'});expect(wrong.status).toBe(403)
      const governanceModule = '../bonus/dist/governance.js'; const {createGovernance}: {createGovernance: (url: string) => {assignModerator(uid: string, grant: boolean): Promise<void>; close(): Promise<void>}} = await import(governanceModule);const store=createGovernance(process.env.BONUS_DATABASE_URL!);try{await store.assignModerator(uid,true);const input={targetId:postId,requestId:randomUUID(),action:'reviewed'};const review=await api(page,'/api/v2/moderation/reviews',input);expect(review.status).toBe(201);expect((await api(page,'/api/v2/moderation/reviews',input)).status).toBe(200);report('real_firebase_postgres_role_audit',{memberDenied:403,moderatorCreated:201,replay:200})}finally{await store.assignModerator(uid,false);await store.close()}
      const input=created.request().postDataJSON();expect(persisted?.clientRequestId===input.clientRequestId&&persisted?.clientContentHash===input.clientContentHash).toBe(true)
      const unique=await db.collection(postCollection).indexes();expect(unique.some(index=>index.unique&&index.key.authorUid===1&&index.key.clientRequestId===1)).toBe(true)
      await writeFile(`${evidenceDirectory}/bonus-protocol.json`,JSON.stringify({namespace:'lab6_bonus_posts',channel:liveChannel,requestIdPersisted:true,uniqueIndex:true,replayStatus:retried.status,conflictStatus:409,postgresMemberDenied:true,postgresModeratorAuditCreated:true,publisher:'MongoDB Change Streams only; route publication disabled',postId},null,2)+'\n')
    }
    if (hw1) {
      expect(await db.collection(postCollection).countDocuments({ authorUid: uid })).toBe(countBeforeRejection)
      expect(await db.collection(postCollection).countDocuments({ mediaIntentId: signed.intentId })).toBe(1)
      await writeFile(`${evidenceDirectory}/live-summary.json`, JSON.stringify({
        date: new Date().toISOString(), kind: 'real browser + Firebase/Cloudinary/MongoDB/Pusher; ordinary Playwright API, not MCP',
        postId, fileBytes: image.length, signStatus: 201, directUploadStatus: 200, postStatus: 201,
        measuredProgressEvents: progress.length, metadataRequestHeldForScreenshot: true, mockedServiceResponses: false,
        optimisticBeforeRealPost: true, pendingAfterCompletion: 0, tabACards: 1, tabBCards: 1,
        tabAEvents: a.events.get(postId), tabBEvents: b.events.get(postId), eventDrivenFeedGets: 0, tabBReloaded: false,
        mongoAuthorMediaMatch: true, mongoTimestamps: true, createdAtIndex: true, documentsPerIntent: 1,
        reloadGetStatus: 200, cdnDecoded: true, consoleErrorsDuringSuccessfulFlow: 0,
        missingTokenStatus: 401, invalidTokenStatus: 401, unauthorizedPostWrites: 0,
        limits: ['UI timing is held before the genuine metadata request for screenshot capture.', 'Reversed response/event orders and rollback use explicit test doubles, not this live happy path.']
      }, null, 2) + '\n')
      report(bonus ? 'bonus_real_acceptance_complete' : 'hw1_real_acceptance_complete', { postId, unauthorizedPostWrites: 0 })
      return
    }
    expect((await api(page, '/api/v2/media/sign', { mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 })).status).toBe(400)
    expect((await api(page, '/api/v2/media/sign', { mimeType: 'text/plain', size: 20 })).status).toBe(400)
    expect((await api(page, '/api/v2/posts', { intentId: randomUUID(), caption })).status).toBe(400)
    expect((await api(page, '/api/v2/posts', { intentId: signed.intentId, caption, mediaUrl: 'https://example.invalid/not-owned.png' })).status).toBe(400)
    expect((await api(page, '/api/v2/posts', { intentId: signed.intentId, caption, authorUid: 'forged-owner' })).status).toBe(400)
    report('real_api_rejects_token_mime_size_metadata', { missingToken: 401, invalidToken: 401, invalidMime: 400, oversize: 400, invalidMetadata: 400 })
    stage = 'reject_unuploaded_or_misdeclared_safe_media'
    for (const variant of ['not-uploaded', 'wrong-size', 'wrong-mime'] as const) {
      const signedResult = await api(page, '/api/v2/media/sign', { mimeType: variant === 'wrong-mime' ? 'image/jpeg' : 'image/png', size: variant === 'wrong-size' ? image.length + 1 : image.length })
      expect(signedResult.status).toBe(201)
      const temporary = signedResult.body as unknown as Signed
      temporaryIntents.add(temporary.intentId)
      if (variant !== 'not-uploaded') expect(await direct(page, temporary, base64)).toBe(200)
      expect((await api(page, '/api/v2/posts', { intentId: temporary.intentId, caption })).status).toBe(400)
      expect(await db.collection(postCollection).countDocuments({ mediaIntentId: temporary.intentId })).toBe(0)
      report(`real_provider_reject_${variant}`, { metadataStatus: 400, documentsWritten: 0, uploadedOnlySafePng: variant !== 'not-uploaded' })
    }
    stage = 'local_file_rejection_no_binary_upload'
    const directBefore = a.directUploads
    await page.getByLabel('Ảnh đính kèm').setInputFiles({ name: 'safe-oversized.png', mimeType: 'image/png', buffer: Buffer.concat([image, Buffer.alloc(5 * 1024 * 1024 + 1 - image.length)]) })
    await expect(page.getByText('Ảnh cần có dữ liệu và không vượt quá 5 MB.')).toBeVisible()
    await page.getByLabel('Ảnh đính kèm').setInputFiles({ name: 'safe-text.txt', mimeType: 'text/plain', buffer: Buffer.from('Harmless validation fixture; never uploaded.') })
    await expect(page.getByText('Chỉ nhận JPEG, PNG hoặc WebP.')).toBeVisible()
    expect(a.directUploads).toBe(directBefore)
    expect(await db.collection(postCollection).countDocuments({ authorUid: uid })).toBe(countBeforeRejection)
    report('local_rejections_no_cloud_upload_no_db_write')
    report('acceptance_complete_retained_demo_post_for_capture', { postId, demo: true, tabAUrl: bonus ? 'http://127.0.0.1:5180/' : 'http://127.0.0.1:5176/', cardAnchor: `#post-${postId}` })
  } catch {
    console.info(JSON.stringify({ step: stage, status: 'FAIL', diagnostics: 'Sensitive request/response and provider details intentionally omitted.' }))
    throw new Error(`Live upload acceptance failed at ${stage}; credentials and raw diagnostics omitted.`)
  } finally {
    let cleanupOk = true
    if (connection?.db) {
      const cleanupIds = new Set([...temporaryIntents, ...(!retainedPostId ? mainIntents : [])])
      for (const intentId of cleanupIds) {
        if (retainedPostId && mainIntents.has(intentId)) continue
        const temporary = await connection.db.collection(intentCollection).findOne({ id: intentId })
        if (temporary?.publicId && String(temporary.publicId).startsWith('lab6/')) {
          try { await cloudinary.uploader.destroy(String(temporary.publicId), { resource_type: 'image', type: 'upload' }) }
          catch { cleanupOk = false }
          await connection.db.collection(intentCollection).deleteOne({ id: intentId })
        }
      }
    }
    if (accountCreated) {
      try {
        const removed = await page.evaluate(async () => {
          const moduleUrl = '/src/lib/firebase.ts'; const { auth } = await import(moduleUrl)
          if (!auth?.currentUser) return false
          const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${auth.app.options.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: await auth.currentUser.getIdToken() }) })
          return response.ok
        })
        cleanupOk &&= removed
      } catch { cleanupOk = false }
    }
    await connection?.close()
    expect(cleanupOk, 'Disposable account and temporary negative-case media must be cleaned without logging credentials').toBe(true)
    if (hw1 && retainedPostId) {
      // Only sanitized booleans are published; account IDs/tokens remain private.
      await writeFile(`${evidenceDirectory}/cleanup.json`, JSON.stringify({ disposableAccountDeleted: cleanupOk, retainedDemoPost: retainedPostId }, null, 2) + '\n')
    }
    report('cleanup_disposable_account_and_rejected_media', { retainedSuccessfulDemoPost: Boolean(retainedPostId) })
  }
})
