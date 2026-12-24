import { expect, it, vi } from 'vitest'
import { drainQueue } from './queue-worker'
import { ApiError } from './api'
import type { QueuedPost } from './offline-queue'
import type { Post } from './schemas'
const post: Post = {
  _id: 'fixture-saved',
  author: 'Fixture',
  caption: 'Demo',
  createdAt: '2026-12-24T00:00:00Z',
  verification: 'unverified',
  isDemo: true,
}
function setup() {
  const job: QueuedPost = {
    id: 'fixture-logical-request',
    ownerUid: 'one',
    caption: 'Demo',
    file: new Blob(['safe']),
    fileName: 'demo.png',
    clientContentHash: 'a'.repeat(64),
    createdAt: Date.now(),
    attempts: 0,
    status: 'pending',
  }
  const store = {
      list: vi.fn(async () => [job]),
      put: vi.fn(async () => {}),
      remove: vi.fn(async () => {}),
    },
    onCreated = vi.fn(),
    signal = new AbortController().signal
  return { job, store, onCreated, signal, ownerUid: 'one' }
}
it('replays the same logical request and only removes after confirmed persistence', async () => {
  const t = setup(),
    publish = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('offline', 'NETWORK_ERROR'))
      .mockResolvedValueOnce(post)
  await drainQueue({ ...t, publish })
  expect(t.store.remove).not.toHaveBeenCalled()
  expect(t.onCreated).not.toHaveBeenCalled()
  expect(t.job.status).toBe('pending')
  await drainQueue({ ...t, publish })
  expect(publish.mock.calls[0][0].id).toBe(publish.mock.calls[1][0].id)
  expect(t.onCreated).toHaveBeenCalledWith(post)
  expect(t.store.remove).toHaveBeenCalledWith(t.job.id)
})
it('does not publish another UID, a rejected job, or a cancelled lifetime', async () => {
  const t = setup(),
    publish = vi.fn()
  await drainQueue({ ...t, ownerUid: 'two', publish })
  expect(publish).not.toHaveBeenCalled()
  t.job.status = 'failed'
  await drainQueue({ ...t, publish })
  expect(publish).not.toHaveBeenCalled()
  t.job.status = 'pending'
  const aborted = new AbortController()
  aborted.abort()
  await drainQueue({ ...t, publish, signal: aborted.signal })
  expect(publish).not.toHaveBeenCalled()
})
it('retains validation/auth errors for manual action and caps retries', async () => {
  const t = setup(),
    publish = vi.fn().mockRejectedValue(new ApiError('invalid', 'VALIDATION_ERROR', 400))
  await drainQueue({ ...t, publish })
  expect(t.job.status).toBe('failed')
  expect(t.store.remove).not.toHaveBeenCalled()
  t.job.status = 'pending'
  t.job.attempts = 5
  publish.mockClear()
  await drainQueue({ ...t, publish })
  expect(publish).not.toHaveBeenCalled()
  expect(t.job.status).toBe('failed')
})
