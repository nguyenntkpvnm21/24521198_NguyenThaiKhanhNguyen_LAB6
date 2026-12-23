import { StrictMode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useFeed } from './useFeed'
import type { Post } from '../lib/schemas'

afterEach(() => vi.restoreAllMocks())
it('does not overwrite a live/create delta when the initial feed arrives later', async () => {
  let complete!: (response: Response) => void
  const request = vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((resolve) => { complete = resolve }))
  const { result } = renderHook(useFeed, { wrapper: StrictMode })
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  const post: Post = { _id: 'db-new', author: 'Demo', caption: 'Fresh context', createdAt: '2026-12-11T00:00:00Z', verification: 'unverified', isDemo: false }
  act(() => { result.current.addPost(post); result.current.addPost(post) })
  await act(async () => complete(new Response(JSON.stringify({ posts: [post, { ...post, _id: 'db-older' }] }), { status: 200 })))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.posts.map((item) => item._id)).toEqual(['db-new', 'db-older'])
  expect(request).toHaveBeenCalledTimes(1)
})

it('preserves a pending create while a delayed initial GET settles', async () => {
  let complete!: (response: Response) => void
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((resolve) => { complete = resolve }))
  const { result } = renderHook(useFeed)
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledOnce())
  const intentId = 'd89a715c-4998-4b87-b234-b27a899529a8'
  act(() => result.current.beginPost({ intentId, author: 'Demo', caption: 'Pending context', imageUrl: 'blob:fixture' }))
  await act(async () => complete(new Response(JSON.stringify({ posts: [] }))))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.posts).toHaveLength(1)
  expect(result.current.posts[0]?.pending).toBe(true)
  act(() => result.current.settlePost(intentId))
  expect(result.current.posts).toHaveLength(0)
})
