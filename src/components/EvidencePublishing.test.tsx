import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { useFeed } from '../hooks/useFeed'
import { prependUnique } from '../lib/api'
import type { Post } from '../lib/schemas'
import { EvidenceUploadForm } from './EvidenceUploadForm'
import { PostStream } from './PostStream'

const api = vi.hoisted(() => ({ upload: vi.fn(), create: vi.fn() }))
vi.mock('../lib/api', async (original) => ({ ...await original<typeof import('../lib/api')>(), signAndUpload: api.upload, createEvidence: api.create }))
const intentId = 'd89a715c-4998-4b87-b234-b27a899529a8'
const post: Post = { _id: 'saved-hw1', mediaIntentId: intentId, author: 'Fixture author', caption: 'HW1 fixture context', imageUrl: 'https://example.test/demo.png', createdAt: '2026-12-23T00:00:00Z', verification: 'unverified', isDemo: false }
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (error: Error) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
function Harness() {
  const feed = useFeed()
  return <><EvidenceUploadForm authenticated author="Fixture author" getToken={async () => 'fixture-token'} onPublish={feed.publishOptimistically} onPending={feed.beginPost} onCreated={feed.addPost} onSettled={feed.settlePost} />
    <PostStream posts={feed.posts} status="live" error={feed.error} loading={feed.loading} />
    <button onClick={() => feed.setPosts((current) => prependUnique(current, post))}>Fixture Pusher delta</button></>
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.resetAllMocks() })
async function prepare() {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ posts: [] })))
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:hw1-preview'); static revokeObjectURL = vi.fn() })
  api.upload.mockResolvedValue(intentId)
  const view = render(<Harness />)
  const user = userEvent.setup()
  await waitFor(() => expect(screen.queryByText('Đang tải bài viết…')).not.toBeInTheDocument())
  await user.type(screen.getByLabelText('Mô tả / ngữ cảnh'), post.caption)
  await user.upload(screen.getByLabelText('Ảnh đính kèm'), new File(['fixture'], 'hw1.png', { type: 'image/png' }))
  return { view, user }
}
const cards = () => screen.queryAllByRole('article')
const pending = () => document.querySelectorAll('[data-pending="true"]')
it('shows the pending card before POST resolves, blocks duplicate submit and replaces it on success', async () => {
  const request = deferred<{ post: Post; realtimePublished: boolean }>()
  api.create.mockReturnValue(request.promise)
  const { user } = await prepare()
  await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }))
  expect(await screen.findByText('Đang gửi bài… Chưa được lưu trên server.')).toBeVisible()
  expect(cards()).toHaveLength(1); expect(pending()).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Like' })).toBeDisabled()
  expect(screen.queryByText('Bài đã được xác minh media và lưu trên server.')).not.toBeInTheDocument()
  fireEvent.submit(screen.getByLabelText('Mô tả / ngữ cảnh').closest('form')!)
  fireEvent.submit(screen.getByLabelText('Mô tả / ngữ cảnh').closest('form')!)
  expect(api.create).toHaveBeenCalledTimes(1); expect(api.upload).toHaveBeenCalledTimes(1)
  await act(async () => request.resolve({ post, realtimePublished: true }))
  await screen.findByText('Bài đã được xác minh media và lưu trên server.')
  expect(pending()).toHaveLength(0); expect(cards()).toHaveLength(1)
  expect(document.getElementById('post-saved-hw1')).toBeInTheDocument()
  expect(screen.getByLabelText('Mô tả / ngữ cảnh')).toHaveValue('')
})
it('rolls back a failed create, retains form/preview and retries metadata without a second upload', async () => {
  const request = deferred<{ post: Post; realtimePublished: boolean }>()
  api.create.mockReturnValueOnce(request.promise)
  const { user } = await prepare()
  await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }))
  await screen.findByText('Đang gửi bài… Chưa được lưu trên server.')
  await act(async () => request.reject(new Error('fixture failure')))
  await screen.findByRole('alert')
  expect(cards()).toHaveLength(0); expect(pending()).toHaveLength(0)
  expect(screen.getByLabelText('Mô tả / ngữ cảnh')).toHaveValue(post.caption)
  expect(screen.getByLabelText('Ảnh đính kèm')).toHaveProperty('files', expect.objectContaining({ length: 1 }))
  expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:hw1-preview')
  expect(screen.queryByText('Bài đã được xác minh media và lưu trên server.')).not.toBeInTheDocument()
  api.create.mockResolvedValueOnce({ post, realtimePublished: true })
  await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }))
  await screen.findByText('Bài đã được xác minh media và lưu trên server.')
  expect(api.upload).toHaveBeenCalledTimes(1); expect(api.create).toHaveBeenCalledTimes(2)
  expect(cards()).toHaveLength(1)
})
it.each(['event-first', 'response-first'])('reconciles %s without duplicate pending/confirmed cards or feed refetch', async (order) => {
  const request = deferred<{ post: Post; realtimePublished: boolean }>()
  api.create.mockReturnValue(request.promise)
  const { user } = await prepare()
  await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }))
  await screen.findByText('Đang gửi bài… Chưa được lưu trên server.')
  if (order === 'event-first') await user.click(screen.getByRole('button', { name: 'Fixture Pusher delta' }))
  else await act(async () => request.resolve({ post, realtimePublished: true }))
  expect(cards()).toHaveLength(1); expect(pending()).toHaveLength(0)
  if (order === 'event-first') await act(async () => request.resolve({ post, realtimePublished: true }))
  else await user.click(screen.getByRole('button', { name: 'Fixture Pusher delta' }))
  await user.click(screen.getByRole('button', { name: 'Fixture Pusher delta' }))
  expect(cards()).toHaveLength(1); expect(pending()).toHaveLength(0)
  expect(globalThis.fetch).toHaveBeenCalledTimes(1)
})
it('retains a confirmed realtime post when its POST response fails, removing only the draft', async () => {
  const request = deferred<{ post: Post; realtimePublished: boolean }>()
  api.create.mockReturnValue(request.promise)
  const { user } = await prepare()
  await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }))
  await screen.findByText('Đang gửi bài… Chưa được lưu trên server.')
  await user.click(screen.getByRole('button', { name: 'Fixture Pusher delta' }))
  await act(async () => request.reject(new Error('response lost')))
  await screen.findByRole('alert')
  expect(cards()).toHaveLength(1); expect(pending()).toHaveLength(0)
  expect(document.getElementById('post-saved-hw1')).toBeInTheDocument()
  expect(screen.getByLabelText('Mô tả / ngữ cảnh')).toHaveValue(post.caption)
})
