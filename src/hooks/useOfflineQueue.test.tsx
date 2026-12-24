import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useOfflineQueue } from './useOfflineQueue'
import { drainQueue } from '../lib/queue-worker'
import type { Post } from '../lib/schemas'
vi.mock('../lib/offline-queue', () => ({
  offlineQueue: {
    list: vi.fn(async () => []),
    put: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  },
}))
vi.mock('../lib/queue-worker', () => ({
  drainQueue: vi.fn(),
  publishQueued: vi.fn(),
}))
const post: Post = {
  _id: 'handoff-fixture',
  author: 'Demo',
  caption: 'Fixture',
  createdAt: '2026-12-24T00:00:00Z',
  verification: 'unverified',
  isDemo: true,
}
beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
function pendingDrain() {
  let release: () => void = () => {}
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  vi.mocked(drainQueue).mockImplementation(async (options) => {
    if (options.ownerUid === 'previous') {
      await pending
      return
    }
    options.onCreated(post)
  })
  return { release, pending }
}
it('replays a requested UID handoff after the cancelled previous drain settles', async () => {
  const blocked = pendingDrain(),
    created = vi.fn(),
    token = vi.fn(async () => 'fixture-only')
  const hook = renderHook(({ uid }) => useOfflineQueue(uid, token, created), {
    initialProps: { uid: 'previous' },
  })
  await waitFor(() => expect(drainQueue).toHaveBeenCalledTimes(1))
  hook.rerender({ uid: 'current' })
  await act(async () => {
    await Promise.resolve()
    window.dispatchEvent(new Event('online'))
  })
  expect(vi.mocked(drainQueue).mock.calls[0][0].signal.aborted).toBe(true)
  await act(async () => {
    blocked.release()
    await blocked.pending
  })
  await waitFor(() => expect(created).toHaveBeenCalledWith(post))
  expect(
    vi.mocked(drainQueue).mock.calls.filter(([o]) => o.ownerUid === 'current'),
  ).toHaveLength(1)
  expect(created).toHaveBeenCalledTimes(1)
})
it('does not resume a queued request after unmount', async () => {
  const blocked = pendingDrain(),
    created = vi.fn(),
    token = vi.fn(async () => 'fixture-only')
  const hook = renderHook(({ uid }) => useOfflineQueue(uid, token, created), {
    initialProps: { uid: 'previous' },
  })
  await waitFor(() => expect(drainQueue).toHaveBeenCalledTimes(1))
  hook.rerender({ uid: 'current' })
  await act(async () => {
    await Promise.resolve()
    window.dispatchEvent(new Event('online'))
  })
  hook.unmount()
  await act(async () => {
    blocked.release()
    await blocked.pending
  })
  expect(drainQueue).toHaveBeenCalledTimes(1)
  expect(created).not.toHaveBeenCalled()
})
