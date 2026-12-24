import request from 'supertest'
import { expect, it, vi } from 'vitest'
import { createApi } from './app.js'
import type { Governance, Repository, StoredPost } from './contracts.js'
function setup() {
  const post: StoredPost = {
    _id: 'a'.repeat(24),
    authorUid: 'owner',
    username: 'Demo',
    caption: 'Fixture',
    mediaUrl: 'https://example.test/demo.png',
    mediaIntentId: 'fixture',
    createdAt: new Date(),
    updatedAt: new Date(),
  }
  const governance: Governance = {
    syncUser: vi.fn(async () => {}),
    canReview: vi.fn(async () => false),
    recordReview: vi.fn(async () => ({ id: 'fixture-review', isNew: true })),
    ready: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  }
  const repository: Repository = {
    postById: vi.fn(async () => post),
    saveIntent: vi.fn(),
    getIntent: vi.fn(),
    findPost: vi.fn(),
    savePost: vi.fn(),
    listPosts: async () => [],
  }
  const deps = {
    governance,
    repository,
    media: { sign: vi.fn(), verify: vi.fn() },
    publish: vi.fn(),
    verifyToken: vi.fn(async (token: string) => {
      if (token !== 'fixture-only') throw Error('invalid')
      return { uid: 'verified-member', username: 'Demo' }
    }),
    clientOrigin: 'http://127.0.0.1:5180',
    missing: [],
  }
  return {
    governance,
    repository,
    deps,
    body: {
      targetId: post._id,
      action: 'reviewed',
      requestId: '9e6b1287-5112-4e89-81e7-ce9fb9076349',
    },
  }
}
it('protects the new mutation before governance access and rejects client role/identity claims', async () => {
  const t = setup(),
    app = createApi(t.deps)
  for (const token of [undefined, 'Bearer invalid']) {
    const call = request(app).post('/api/v2/moderation/reviews')
    if (token) call.set('Authorization', token)
    expect((await call.send(t.body)).status).toBe(401)
  }
  expect(t.governance.syncUser).not.toHaveBeenCalled()
  expect(t.governance.recordReview).not.toHaveBeenCalled()
  const member = await request(app)
    .post('/api/v2/moderation/reviews')
    .set('Authorization', 'Bearer fixture-only')
    .send({ ...t.body, role: 'moderator', uid: 'forged' })
  expect(member.status).toBe(403)
  expect(t.governance.canReview).toHaveBeenCalledWith('verified-member')
  expect(t.governance.recordReview).not.toHaveBeenCalled()
})
it('checks persisted role/target and fails closed when required governance is unavailable', async () => {
  const t = setup()
  vi.mocked(t.governance.canReview).mockResolvedValue(true)
  const app = createApi(t.deps)
  expect(
    (
      await request(app)
        .post('/api/v2/moderation/reviews')
        .set('Authorization', 'Bearer fixture-only')
        .send(t.body)
    ).status,
  ).toBe(201)
  expect(t.governance.recordReview).toHaveBeenCalledWith(
    { uid: 'verified-member', username: 'Demo' },
    t.body,
  )
  vi.mocked(t.governance.recordReview).mockRejectedValueOnce({ code: 'FORBIDDEN' })
  expect(
    (
      await request(app)
        .post('/api/v2/moderation/reviews')
        .set('Authorization', 'Bearer fixture-only')
        .send(t.body)
    ).status,
  ).toBe(403)
  const closed = createApi({ ...t.deps, governance: undefined, requireGovernance: true })
  expect(
    (
      await request(closed)
        .post('/api/v2/media/sign')
        .set('Authorization', 'Bearer fixture-only')
        .send({ mimeType: 'image/png', size: 100 })
    ).status,
  ).toBe(503)
  expect(t.repository.saveIntent).not.toHaveBeenCalled()
})
