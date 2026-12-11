import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { evidenceSchema } from '../lib/schemas'

export function EvidenceUploadForm() {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [errors, setErrors] = useState<{ caption?: string; image?: string }>({})
  const [notice, setNotice] = useState('')
  const [decodeError, setDecodeError] = useState(false)
  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])

  function chooseFile(next: File | undefined) {
    setNotice('')
    setDecodeError(false)
    if (!next) { setPreview(''); setFile(null); setErrors((current) => ({ ...current, image: undefined })); return }
    const result = evidenceSchema.shape.image.safeParse(next)
    setErrors((current) => ({ ...current, image: result.success ? undefined : result.error.issues[0]?.message }))
    setFile(result.success ? result.data : null)
    setPreview(result.success ? URL.createObjectURL(result.data) : '')
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const parsed = evidenceSchema.safeParse({ caption: data.get('caption'), image: data.get('image') })
    setErrors({})
    setNotice('')
    if (!parsed.success) {
      const next: typeof errors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof typeof errors
        next[key] ??= issue.message
      }
      setErrors(next)
      event.currentTarget.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${String(parsed.error.issues[0]?.path[0])}"]`)?.focus()
      return
    }
    if (decodeError) { setErrors({ image: 'Trình duyệt không đọc được ảnh. Hãy chọn ảnh khác.' }); return }
    setNotice('Bản nháp hợp lệ. Ảnh và nội dung chỉ ở trên thiết bị này; chưa upload hoặc đăng bài.')
  }

  return (
    <section className="upload-panel" aria-labelledby={`${id}-title`}>
      <div className="panel-kicker">ĐÓNG GÓP CÓ TRÁCH NHIỆM</div>
      <h2 id={`${id}-title`}>Chuẩn bị bằng chứng</h2>
      <p className="muted">Mỗi dữ kiện đều cần nguồn gốc và ngữ cảnh.</p>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={`${id}-caption`}>Mô tả / ngữ cảnh</label>
          <textarea id={`${id}-caption`} name="caption" rows={4} maxLength={2000} required placeholder="Bạn ghi nhận được điều gì? Nguồn ở đâu?" onChange={() => setNotice('')} aria-invalid={Boolean(errors.caption)} aria-describedby={errors.caption ? `${id}-caption-error` : undefined} />
          {errors.caption && <p className="field-error" id={`${id}-caption-error`}>{errors.caption}</p>}
        </div>
        <div className="field">
          <label htmlFor={`${id}-image`}>Ảnh đính kèm</label>
          <div className="file-area">
            <span className="file-symbol" aria-hidden="true">↑</span>
            <input ref={input} id={`${id}-image`} type="file" name="image" accept="image/jpeg,image/png,image/webp" required onChange={(event) => chooseFile(event.target.files?.[0])} aria-invalid={Boolean(errors.image)} aria-describedby={`${id}-image-hint${errors.image ? ` ${id}-image-error` : ''}`} />
            <small id={`${id}-image-hint`}>JPEG, PNG hoặc WebP · Tối đa 5 MB</small>
          </div>
          {errors.image && <p className="field-error" id={`${id}-image-error`}>{errors.image}</p>}
        </div>
        {preview && <figure className="preview">
          <img src={preview} alt={`Xem trước ảnh ${file?.name ?? ''}`} onError={() => { setDecodeError(true); setNotice(''); setErrors((current) => ({ ...current, image: 'Không đọc được ảnh. Hãy chọn ảnh khác.' })) }} />
          <figcaption>{file?.name}</figcaption>
          <button type="button" className="text-button" onClick={() => { if (input.current) input.current.value = ''; chooseFile(undefined) }}>Bỏ ảnh</button>
        </figure>}
        {Object.values(errors).some(Boolean) && <p role="alert" className="sr-only">Vui lòng kiểm tra các trường được đánh dấu.</p>}
        <p className="draft-note">Bản nháp trên thiết bị. Chưa gửi hoặc lưu lên server.</p>
        <button type="submit" className="button full-width">Kiểm tra bản nháp <span aria-hidden="true">↗</span></button>
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </form>
    </section>
  )
}
