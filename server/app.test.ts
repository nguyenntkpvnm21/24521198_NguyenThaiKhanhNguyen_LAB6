import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApi } from './app.js'
import { HttpError, type Intent, type Repository, type StoredPost } from './contracts.js'

const intent: Intent = { id: 'd89a715c-4998-4b87-b234-b27a899529a8', ownerUid: 'verified-user', publicId: 'lab6/owner/object', mimeType: 'image/png', size: 20, expiresAt: new Date(Date.now() + 600_000) }
const stored: StoredPost = { _id: 'post-db', authorUid: 'verified-user', username: 'Verified name', caption: 'Context', mediaUrl: 'https://res.cloudinary.com/demo/image/upload/lab6/asset.png', mediaIntentId: intent.id, createdAt: new Date(), updatedAt: new Date() }
const repository: Repository = { saveIntent: vi.fn(), getIntent: vi.fn(), findPost: vi.fn(), savePost: vi.fn(), listPosts: vi.fn() }
const media = { sign: vi.fn(() => ({ intentId: intent.id, uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields: {}, intentExpiresAt: intent.expiresAt.toISOString() })), verify: vi.fn() }
const publish = vi.fn()
const verifyToken = vi.fn()
const app = createApi({ repository, media, publish, verifyToken, clientOrigin: 'http://127.0.0.1:5176', missing: [] })
beforeEach(() => {
  vi.resetAllMocks()
  verifyToken.mockImplementation(async (token: string) => { if (token !== 'fixture-token') throw new Error('invalid'); return { uid: 'verified-user', username: 'Verified name' } })
  vi.mocked(repository.getIntent).mockResolvedValue(intent)
  vi.mocked(repository.findPost).mockResolvedValue(null)
  vi.mocked(repository.savePost).mockResolvedValue({ post: stored, isNew: true })
  vi.mocked(repository.listPosts).mockResolvedValue([stored])
  media.verify.mockResolvedValue(stored.mediaUrl)
  publish.mockResolvedValue(true)
  media.sign.mockReturnValue({ intentId: intent.id, uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields: {}, intentExpiresAt: intent.expiresAt.toISOString() })
})
describe('authenticated media boundary', () => {
  it('returns 401 for missing and invalid Bearer tokens before signing/writing', async () => {
    for (const path of ['/api/v2/media/sign', '/api/v2/posts']) {
      for (const authorization of [undefined, 'Bearer invalid', 'Basic invalid', 'Bearer', 'Bearer two tokens']) {
        const call = request(app).post(path)
        if (authorization) call.set('Authorization', authorization)
        expect((await call.send({ intentId: intent.id, caption: 'Do not save', mimeType: 'image/png', size: 20 })).status).toBe(401)
      }
    }
    expect(media.sign).not.toHaveBeenCalled()
    expect(media.verify).not.toHaveBeenCalled()
    expect(repository.saveIntent).not.toHaveBeenCalled()
    expect(repository.getIntent).not.toHaveBeenCalled()
    expect(repository.savePost).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })
  it('rejects wrong MIME, zero/oversized size and forged identity at sign boundary', async () => {
    for (const data of [{ mimeType: 'image/svg+xml', size: 10 }, { mimeType: 'image/png', size: 0 }, { mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 }, { mimeType: 'image/png', size: 10, authorUid: 'attacker' }]) {
      expect((await request(app).post('/api/v2/media/sign').set('Authorization', 'Bearer fixture-token').send(data)).status).toBe(400)
    }
    expect(repository.saveIntent).not.toHaveBeenCalled()
  })
  it('owns the object namespace and owner from verified token', async () => {
    const response = await request(app).post('/api/v2/media/sign').set('Authorization', 'Bearer fixture-token').send({ mimeType: 'image/png', size: 20 })
    expect(response.status).toBe(201)
    expect(repository.saveIntent).toHaveBeenCalledWith(expect.objectContaining({ ownerUid: 'verified-user', publicId: expect.stringMatching(/^lab6\/[a-f0-9]{24}\/[a-f0-9-]{36}$/) }))
    expect(repository.savePost).not.toHaveBeenCalled()
  })
  it('never writes DB for foreign, expired or unverified media, or arbitrary URL', async () => {
    vi.mocked(repository.getIntent).mockResolvedValueOnce({ ...intent, ownerUid: 'another-user' }).mockResolvedValueOnce({ ...intent, expiresAt: new Date(0) }).mockResolvedValueOnce(intent)
    media.verify.mockRejectedValueOnce(new HttpError(400, 'Invalid bytes', 'MEDIA_INVALID'))
    for (let index = 0; index < 3; index++) expect((await request(app).post('/api/v2/posts').set('Authorization', 'Bearer fixture-token').send({ intentId: intent.id, caption: 'Context' })).status).toBe(400)
    expect((await request(app).post('/api/v2/posts').set('Authorization', 'Bearer fixture-token').send({ intentId: intent.id, caption: 'Context', mediaUrl: 'https://evil.invalid/asset' })).status).toBe(400)
    expect(repository.savePost).not.toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })
  it('persists before publishing once; response retry is idempotent', async () => {
    const response = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer fixture-token').send({ intentId: intent.id, caption: 'Context' })
    expect(response.status).toBe(201)
    expect(response.body.post.mediaIntentId).toBe(intent.id)
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({ mediaIntentId: intent.id }))
    expect(repository.savePost).toHaveBeenCalledWith(expect.objectContaining({ authorUid: 'verified-user', username: 'Verified name', mediaUrl: stored.mediaUrl }))
    expect(vi.mocked(repository.savePost).mock.invocationCallOrder[0]).toBeLessThan(publish.mock.invocationCallOrder[0]!)
    vi.mocked(repository.findPost).mockResolvedValue(stored)
    expect((await request(app).post('/api/v2/posts').set('Authorization', 'Bearer fixture-token').send({ intentId: intent.id, caption: 'Retry' })).status).toBe(200)
    expect(repository.savePost).toHaveBeenCalledTimes(1)
    expect(publish).toHaveBeenCalledTimes(1)
  })
  it('reports saved post truthfully when Pusher is unavailable; sanitizes unexpected errors', async () => {
    publish.mockRejectedValueOnce(new Error('provider credentials must not escape'))
    const saved = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer fixture-token').send({ intentId: intent.id, caption: 'Context' })
    expect(saved.status).toBe(201)
    expect(saved.body.realtimePublished).toBe(false)
    vi.mocked(repository.listPosts).mockRejectedValueOnce(new Error('private connection details'))
    const failed = await request(app).get('/api/v2/posts')
    expect(failed.status).toBe(500)
    expect(JSON.stringify(failed.body)).not.toContain('private connection details')
  })
  it('bounds the initial feed query and serializes persisted timestamps', async () => {
    expect((await request(app).get('/api/v2/posts?limit=51')).status).toBe(400)
    const response = await request(app).get('/api/v2/posts?limit=10')
    expect(repository.listPosts).toHaveBeenCalledWith(10)
    expect(response.body.posts[0]._id).toBe(stored._id)
    expect(response.body.posts[0].createdAt).toBe(stored.createdAt.toISOString())
  })
})
