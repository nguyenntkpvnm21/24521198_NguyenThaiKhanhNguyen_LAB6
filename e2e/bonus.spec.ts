import { mkdir, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { demoTracker } from '../server/tracker-contracts.js'
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG9kAAAAASUVORK5CYII=',
  'base64',
)
test('Bonus A1: real IndexedDB survives reload, UID isolation and online replay with explicit provider doubles', async ({
  page,
  context,
}) => {
  await page.route('**/src/lib/config.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'export const firebaseSettings={success:false};export const pusherSettings=null;',
    }),
  )
  await page.route('**/src/hooks/useAuth.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `import React from'/node_modules/.vite/deps/react.js';const{useEffect,useState}=React;export function useAuth(){const[user,setUser]=useState(localStorage.getItem('fixtureUid')||'fixture-a');useEffect(()=>{const change=()=>setUser(localStorage.getItem('fixtureUid')||'signed-out');window.addEventListener('fixture-auth',change);return()=>window.removeEventListener('fixture-auth',change)},[]);return{user:user==='signed-out'?null:{uid:user,displayName:'Bonus provider fixture',email:null},initializing:false,error:null,available:true,getToken:async expected=>{if(expected!==user)throw Error('Wrong fixture UID');return'fixture-only'},login:async()=>{},register:async()=>null,logout:async()=>{}}}`,
    }),
  )
  await page.route('**/api/v2/tracker', (route) =>
    route.fulfill({ json: { tracker: demoTracker(new Date('2026-12-24T00:00:00Z')) } }),
  )
  let posts = 0,
    uploads = 0
  const ids: string[] = []
  const intentId = 'f045557f-8304-44a8-89f6-9581c0306460'
  await page.route('**/api/v2/media/sign', (route) =>
    route.fulfill({
      status: 201,
      json: {
        intentId,
        intentExpiresAt: new Date(Date.now() + 600000).toISOString(),
        uploadUrl: 'https://api.cloudinary.com/v1_1/fixture/image/upload',
        fields: { public_id: 'lab6/bonus/fixture' },
      },
    }),
  )
  await page.route('https://api.cloudinary.com/v1_1/fixture/image/upload', (route) => {
    uploads++
    return route.fulfill({ json: { public_id: 'lab6/bonus/fixture' } })
  })
  await page.route('**/api/v2/posts*', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { posts: [] } })
    posts++
    const input = route.request().postDataJSON()
    ids.push(input.clientRequestId)
    return route.fulfill({
      status: 201,
      json: {
        realtimePublished: true,
        post: {
          _id: 'bonus-fixture-saved',
          clientRequestId: input.clientRequestId,
          mediaIntentId: intentId,
          author: 'Bonus provider fixture',
          caption: input.caption,
          imageUrl: '/demo-timeline.svg',
          createdAt: new Date().toISOString(),
          verification: 'unverified',
          isDemo: true,
        },
      },
    })
  })
  await page.goto('/')
  await page.getByLabel('Mô tả / ngữ cảnh').fill('BONUS FIXTURE — real IndexedDB, mocked providers')
  await page
    .getByLabel('Ảnh đính kèm')
    .setInputFiles({ name: 'bonus-fixture.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('checkbox', { name: /Cho phép lưu ảnh/ }).check()
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Đăng bằng chứng', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Hàng đợi cục bộ' })).toBeVisible()
  expect(posts).toBe(0)
  expect(uploads).toBe(0)
  if (process.env.LAB6_BONUS_EVIDENCE === '1') {
    await mkdir('qa/evidence/bonus', { recursive: true })
    await page
      .locator('.upload-panel')
      .screenshot({ path: 'qa/evidence/bonus/01-offline-queue-fixture.png' })
  }
  await page.evaluate(() => {
    localStorage.setItem('fixtureUid', 'fixture-b')
    window.dispatchEvent(new Event('fixture-auth'))
  })
  await expect(page.getByRole('region', { name: 'Hàng đợi cục bộ' })).toHaveCount(0)
  await context.setOffline(false)
  await page.reload()
  expect(posts).toBe(0)
  const before = await page.evaluate(async () => {
    const name = '/src/lib/offline-queue.ts'
    const { offlineQueue } = await import(name)
    const jobs = await offlineQueue.list('fixture-a')
    return jobs.map((job: { id: string; file: Blob }) => ({ id: job.id, bytes: job.file.size }))
  })
  expect(before).toHaveLength(1)
  expect(before[0].bytes).toBe(png.length)
  await page.evaluate(() => {
    localStorage.setItem('fixtureUid', 'fixture-a')
    window.dispatchEvent(new Event('fixture-auth'))
  })
  await expect(page.locator('#post-bonus-fixture-saved')).toHaveCount(1)
  await expect(page.getByRole('region', { name: 'Hàng đợi cục bộ' })).toHaveCount(0)
  expect(posts).toBe(1)
  expect(uploads).toBe(1)
  expect(ids).toEqual([before[0].id])
  if (process.env.LAB6_BONUS_EVIDENCE === '1')
    await writeFile(
      'qa/evidence/bonus/a1-browser-fixture.json',
      JSON.stringify(
        {
          date: new Date().toISOString(),
          kind: 'real browser IndexedDB/WebCrypto/online event; Firebase/Cloudinary/API are explicit doubles',
          queuedWithoutNetworkMutations: true,
          survivesReload: true,
          otherUidCannotSeeQueuedJobs: true,
          originalUidAutoSync: true,
          uploadRequests: uploads,
          postRequests: posts,
          sameClientRequestId: true,
          queuedRowsAfterSuccess: 0,
        },
        null,
        2,
      ) + '\n',
    )
})
test('Bonus A4: real animation frames batch synthetic tokens, preserve order and cancel late writes', async ({
  page,
}) => {
  await page.route('**/api/v2/posts*', (route) => route.fulfill({ json: { posts: [] } }))
  await page.route('**/api/v2/tracker', (route) => route.fulfill({ json: { tracker: null } }))
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const name = '/src/lib/batched-text.ts'
    const { createBatchedText } = await import(name)
    let writes = 0,
      text = ''
    const sink = createBatchedText((value: string) => {
      writes++
      text = value
    })
    for (let i = 0; i < 1000; i++) sink.append('x')
    await new Promise(requestAnimationFrame)
    const burstWrites = writes
    sink.append('late')
    sink.cancel()
    await new Promise(requestAnimationFrame)
    return { writes, burstWrites, length: text.length }
  })
  expect(result).toEqual({ writes: 1, burstWrites: 1, length: 1000 })
})
