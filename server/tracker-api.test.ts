import request from 'supertest'
import { expect, it, vi } from 'vitest'
import { createApi } from './app.js'
import { demoTracker } from './tracker-contracts.js'
import type { Repository } from './contracts.js'
const state = demoTracker()
const store = { read: vi.fn(async () => state), seed: vi.fn(), replace: vi.fn() }
const repository: Repository = { tracker: store, saveIntent: vi.fn(), getIntent: vi.fn(), findPost: vi.fn(), savePost: vi.fn(), listPosts: vi.fn() }
const app = createApi({ repository, media: { sign: vi.fn(), verify: vi.fn() }, publish: vi.fn(), verifyToken: vi.fn(), clientOrigin: 'http://127.0.0.1:5176', missing: [] })
it('returns validated persisted tracker read-only without any storage mutation', async () => {
  const response = await request(app).get('/api/v2/tracker')
  expect(response.status).toBe(200); expect(response.body.tracker).toEqual(state)
  expect(response.headers['cache-control']).toBe('no-store')
  expect(store.seed).not.toHaveBeenCalled(); expect(store.replace).not.toHaveBeenCalled()
})
it('does not expose a tracker mutation route', async () => {
  expect((await request(app).post('/api/v2/tracker').send(state)).status).toBe(404)
  expect(store.replace).not.toHaveBeenCalled()
})
