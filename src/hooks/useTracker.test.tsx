import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useTracker } from './useTracker'
import { demoTracker } from '../../server/tracker-contracts'
const base = demoTracker()
afterEach(() => vi.restoreAllMocks())
it('replays events arriving before initial GET and never refetches for deltas', async () => {
  let finish!: (response: Response) => void
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise(resolve => { finish = resolve }))
  const { result } = renderHook(useTracker)
  const delta = { ...base, version: 2, matches: [{ ...base.matches[4]!, id: 'delta-match' }] }
  act(() => { result.current.receiveDelta(delta); result.current.receiveDelta(delta); result.current.receiveDelta({ bad: true }) })
  await act(async () => finish(Response.json({ tracker: base })))
  await waitFor(() => expect(result.current.tracker?.version).toBe(2))
  expect(result.current.tracker?.matches.filter(m => m.id === 'delta-match')).toHaveLength(1)
  expect(fetcher).toHaveBeenCalledTimes(1)
})
it('aborts and ignores late GET after unmount', async () => {
  let signal: AbortSignal | null = null
  let finish!: (response: Response) => void
  vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => { signal = init?.signal ?? null; return new Promise(resolve => { finish = resolve }) })
  const view = renderHook(useTracker)
  view.unmount(); expect(signal!.aborted).toBe(true)
  await act(async () => finish(Response.json({ tracker: base })))
})
it('shows an honest unavailable state instead of invented stored demo data', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: 'Unavailable' }, { status: 503 }))
  const { result } = renderHook(useTracker)
  await waitFor(() => expect(result.current.status).toContain('Chưa tải'))
  act(() => result.current.receiveDelta({ ...base, version: 2, matches: [base.matches[0]!] }))
  expect(result.current.tracker).toBeNull()
})
it('times out a stalled tracker fetch and aborts it', async () => {
  vi.useFakeTimers()
  let signal: AbortSignal | null = null
  vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
    signal = init?.signal ?? null
    return new Promise((_resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('Aborted'))))
  })
  try {
    const { result, unmount } = renderHook(useTracker)
    await act(async () => vi.advanceTimersByTimeAsync(10_000))
    expect(signal!.aborted).toBe(true); expect(result.current.status).toContain('Chưa tải'); unmount()
  } finally { vi.useRealTimers() }
})
