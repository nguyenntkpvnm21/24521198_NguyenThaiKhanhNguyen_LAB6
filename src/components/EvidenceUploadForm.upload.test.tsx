import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { EvidenceUploadForm } from './EvidenceUploadForm'
import { ApiError } from '../lib/api'

const api = vi.hoisted(() => ({ upload: vi.fn(), create: vi.fn() }))
vi.mock('../lib/api', async (original) => ({ ...await original<typeof import('../lib/api')>(), signAndUpload: api.upload, createEvidence: api.create }))
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks() })
async function prepare() {
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:fixture'); static revokeObjectURL = vi.fn() })
  const onCreated = vi.fn()
  const view = render(<EvidenceUploadForm authenticated getToken={async () => 'fixture-token'} onCreated={onCreated} />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Mô tả / ngữ cảnh'), 'Demo upload context')
  await user.upload(screen.getByLabelText('Ảnh đính kèm'), new File(['png'], 'demo.png', { type: 'image/png' }))
  return { view, user, onCreated }
}
it('never creates a post or shows success after upload failure and keeps input for retry', async () => {
  api.upload.mockRejectedValueOnce(new ApiError('Provider từ chối upload ảnh. Chưa tạo bài viết.'))
  const { user, onCreated, view } = await prepare()
  await user.click(screen.getByRole('button', { name: 'Đăng bằng chứng' }))
  await waitFor(() => expect(api.upload).toHaveBeenCalledTimes(1))
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tạo bài viết')
  expect(api.create).not.toHaveBeenCalled()
  expect(onCreated).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Mô tả / ngữ cảnh')).toHaveValue('Demo upload context')
  expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:fixture')
  expect(screen.queryByText(/đã được xác minh media/)).not.toBeInTheDocument()
  view.unmount()
})
it('reuses the uploaded intent after metadata failure and blocks a second in-flight submit', async () => {
  api.upload.mockResolvedValue('intent-fixture')
  api.create.mockRejectedValueOnce(new ApiError('Server temporarily unavailable'))
  const { user, onCreated, view } = await prepare()
  const submit = screen.getByRole('button', { name: 'Đăng bằng chứng' })
  await user.click(submit)
  await screen.findByRole('alert')
  expect(api.create).toHaveBeenCalledTimes(1)
  let resolveCreate!: (value: unknown) => void
  api.create.mockImplementationOnce(() => new Promise((resolve) => { resolveCreate = resolve }))
  await user.click(submit)
  await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2))
  expect(screen.getByRole('button', { name: /Đang xử lý/ })).toBeDisabled()
  expect(api.upload).toHaveBeenCalledTimes(1)
  const post = { _id: 'new-db-post', author: 'Demo', caption: 'Context', createdAt: '2026-12-11T00:00:00Z', verification: 'unverified', isDemo: false }
  resolveCreate({ post, realtimePublished: true })
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(post))
  expect(screen.getByLabelText('Mô tả / ngữ cảnh')).toHaveValue('')
  expect(screen.getByText('Bài đã được xác minh media và lưu trên server.')).toBeInTheDocument()
  view.unmount()
})
