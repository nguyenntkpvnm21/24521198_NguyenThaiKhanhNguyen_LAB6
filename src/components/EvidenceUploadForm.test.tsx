import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { EvidenceUploadForm } from './EvidenceUploadForm'

afterEach(() => vi.unstubAllGlobals())
it('revokes every preview on replacement, removal and unmount', async () => {
  const create = vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second').mockReturnValueOnce('blob:third')
  const revoke = vi.fn()
  vi.stubGlobal('URL', class extends URL { static createObjectURL = create; static revokeObjectURL = revoke })
  const view = render(<EvidenceUploadForm />)
  const user = userEvent.setup()
  const image = screen.getByLabelText('Ảnh đính kèm')
  await user.upload(image, new File(['first'], 'first.png', { type: 'image/png' }))
  expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:first')
  await user.upload(image, new File(['second'], 'second.jpg', { type: 'image/jpeg' }))
  expect(revoke).toHaveBeenCalledWith('blob:first')
  expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:second')
  await user.click(screen.getByRole('button', { name: 'Bỏ ảnh' }))
  expect(revoke).toHaveBeenCalledWith('blob:second')
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  await user.upload(image, new File(['third'], 'third.webp', { type: 'image/webp' }))
  view.unmount()
  expect(revoke).toHaveBeenCalledWith('blob:third')
  expect(revoke).toHaveBeenCalledTimes(3)
})
it('reports a rejected file beside the labeled input and creates no preview', async () => {
  const create = vi.fn()
  vi.stubGlobal('URL', class extends URL { static createObjectURL = create; static revokeObjectURL = vi.fn() })
  const view = render(<EvidenceUploadForm />)
  const user = userEvent.setup({ applyAccept: false })
  const image = screen.getByLabelText('Ảnh đính kèm')
  await user.upload(image, new File(['payload'], 'bad.svg', { type: 'image/svg+xml' }))
  expect(image).toHaveAttribute('aria-invalid', 'true')
  expect(image).toHaveAccessibleDescription(/Chỉ nhận JPEG, PNG hoặc WebP/)
  expect(create).not.toHaveBeenCalled()
  view.unmount()
})
