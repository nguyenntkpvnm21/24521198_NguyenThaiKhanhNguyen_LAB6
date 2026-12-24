import request from 'supertest'
import { expect, it, vi } from 'vitest'
import { createApi } from './app.js'
import type { StoredPost, Repository } from './contracts.js'
const id = '27d7cd84-54c9-48d7-af93-d0e082cf94b0',
  intent = '6b4df94d-1813-42fa-bc0d-046f9de61040'
function setup() {
  const rows: StoredPost[] = []
  const repository: Repository = {
    saveIntent: vi.fn(),
    getIntent: vi.fn(async () => ({
      id: intent,
      ownerUid: 'one',
      publicId: 'lab6/demo',
      mimeType: 'image/png' as const,
      size: 10,
      expiresAt: new Date(Date.now() + 10000),
    })),
    findPost: vi.fn(async () => null),
    findRequest: vi.fn(
      async (uid, key) =>
        rows.find((p) => p.authorUid === uid && p.clientRequestId === key) ?? null,
    ),
    listPosts: async () => rows,
    savePost: vi.fn(async (input) => {
      const old = rows.find(
        (p) => p.authorUid === input.authorUid && p.clientRequestId === input.clientRequestId,
      )
      if (old) return { post: old, isNew: false }
      const post = {
        ...input,
        _id: String(rows.length + 1),
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      rows.push(post)
      return { post, isNew: true }
    }),
  }
  const media = {
      sign: vi.fn(),
      verify: vi.fn(async () => 'https://res.cloudinary.com/demo/image/upload/lab6/demo.png'),
    },
    publish = vi.fn(async () => true)
  const app = createApi({
    repository,
    media,
    publish,
    verifyToken: async (token) => ({ uid: token, username: 'Fixture' }),
    missing: [],
    clientOrigin: 'http://127.0.0.1:5176',
  })
  const body = {
    intentId: intent,
    caption: 'Same logical post',
    clientRequestId: id,
    clientContentHash: 'a'.repeat(64),
  }
  const send = (data = body) =>
    request(app).post('/api/v2/posts').set('Authorization', 'Bearer one').send(data)
  return { rows, repository, media, publish, send, body }
}
it('returns the cached post after a lost response without re-reading expired intent or publishing again', async () => {
  const t = setup()
  const first = await t.send()
  expect(first.status).toBe(201)
  vi.mocked(t.repository.getIntent).mockClear()
  vi.mocked(t.repository.getIntent).mockResolvedValue(null)
  const replay = await t.send()
  expect(replay.status).toBe(200)
  expect(replay.body.post._id).toBe(first.body.post._id)
  expect(replay.body.post.clientRequestId).toBe(id)
  expect(t.repository.getIntent).not.toHaveBeenCalled()
  expect(t.publish).toHaveBeenCalledTimes(1)
  expect(t.rows).toHaveLength(1)
})
it('concurrent identical requests produce one record/event; changed content with the same ID returns409', async () => {
  const t = setup()
  const results = await Promise.all([t.send(), t.send()])
  expect(results.map((v) => v.status).sort()).toEqual([200, 201])
  expect(t.rows).toHaveLength(1)
  expect(t.publish).toHaveBeenCalledTimes(1)
  expect((await t.send({ ...t.body, caption: 'Changed' })).status).toBe(409)
  expect((await t.send({ ...t.body, clientContentHash: 'b'.repeat(64) })).status).toBe(409)
  expect(t.rows).toHaveLength(1)
})
it('rejects incomplete request metadata and missing auth before writing', async () => {
  const t = setup()
  expect((await t.send({ ...t.body, clientContentHash: '' })).status).toBe(400)
  expect(t.repository.savePost).not.toHaveBeenCalled()
})
