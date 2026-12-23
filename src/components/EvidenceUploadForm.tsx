import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError, createEvidence, signAndUpload } from '../lib/api'
import { evidenceSchema, type PendingEvidence, type Post } from '../lib/schemas'

interface UploadProps {
  authenticated?: boolean; author?: string; getToken?: () => Promise<string>
  onCreated?: (post: Post) => void
  onPending?: (draft: PendingEvidence) => void
  onSettled?: (intentId: string) => void
}
export function EvidenceUploadForm({ authenticated = false, author = 'Bạn', getToken, onCreated, onPending, onSettled }: UploadProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const mounted = useRef(false)
  const busy = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const uploaded = useRef<{ file: File; intentId: string } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [errors, setErrors] = useState<{ caption?: string; image?: string }>({})
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const [decodeError, setDecodeError] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'signing' | 'uploading' | 'saving'>('idle')
  const [progress, setProgress] = useState<number | null>(null)
  const pending = phase !== 'idle'
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort() } }, [])
  useEffect(() => { if (!authenticated) controller.current?.abort() }, [authenticated])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function chooseFile(next: File | undefined) {
    setNotice(''); setFailure(''); setDecodeError(false); uploaded.current = null
    if (!next) { setPreview(''); setFile(null); setErrors((current) => ({ ...current, image: undefined })); return }
    const result = evidenceSchema.shape.image.safeParse(next)
    setErrors((current) => ({ ...current, image: result.success ? undefined : result.error.issues[0]?.message }))
    setFile(result.success ? result.data : null)
    setPreview(result.success ? URL.createObjectURL(result.data) : '')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    if (file) data.set('image', file, file.name)
    const parsed = evidenceSchema.safeParse({ caption: data.get('caption'), image: data.get('image') })
    setErrors({}); setNotice(''); setFailure('')
    if (!parsed.success) {
      const next: typeof errors = {}
      for (const issue of parsed.error.issues) { const key = issue.path[0] as keyof typeof errors; next[key] ??= issue.message }
      setErrors(next)
      form.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${String(parsed.error.issues[0]?.path[0])}"]`)?.focus()
      return
    }
    if (decodeError) { setErrors({ image: 'Trình duyệt không đọc được ảnh. Hãy chọn ảnh khác.' }); return }
    if (!authenticated || !getToken) { setFailure('Đăng nhập trước khi đăng bằng chứng.'); return }
    busy.current = true
    const request = new AbortController()
    controller.current = request
    setPhase('signing'); setProgress(null)
    let pendingIntent: string | undefined
    try {
      const token = await getToken()
      if (request.signal.aborted) throw new DOMException('Aborted', 'AbortError')
      if (!uploaded.current || uploaded.current.file !== file) {
        const intentId = await signAndUpload(parsed.data.image, token,
          (percent) => { if (mounted.current) setProgress(percent) },
          () => { if (mounted.current) setPhase('uploading') }, request.signal)
        uploaded.current = { file: file!, intentId }
      }
      if (request.signal.aborted || !mounted.current) throw new DOMException('Aborted', 'AbortError')
      setPhase('saving')
      pendingIntent = uploaded.current.intentId
      onPending?.({ intentId: pendingIntent, caption: parsed.data.caption, imageUrl: preview, author })
      const result = await createEvidence(parsed.data.caption, pendingIntent, token, request.signal)
      if (!mounted.current) return
      onCreated?.(result.post)
      form.reset(); chooseFile(undefined)
      setNotice(result.realtimePublished === false ? 'Bài đã được lưu. Chưa phát được cập nhật realtime; bài đã xuất hiện trên feed của bạn.' : 'Bài đã được xác minh media và lưu trên server.')
    } catch (error) {
      if (!mounted.current) return
      if (error instanceof ApiError && ['INTENT_EXPIRED', 'MEDIA_INVALID'].includes(error.code)) uploaded.current = null
      setFailure(error instanceof DOMException && error.name === 'AbortError' ? 'Yêu cầu đã dừng. Bạn có thể đăng nhập và thử lại.' : error instanceof ApiError ? error.message : 'Chưa hoàn tất đăng bài. Dữ liệu được giữ lại để thử lại.')
    } finally {
      if (pendingIntent) onSettled?.(pendingIntent)
      busy.current = false
      if (mounted.current) setPhase('idle')
    }
  }
  return (
    <section className="upload-panel" aria-labelledby={`${id}-title`}>
      <div className="panel-kicker">ĐÓNG GÓP CÓ TRÁCH NHIỆM</div><h2 id={`${id}-title`}>Đăng bằng chứng</h2>
      <p className="muted">Ảnh gửi trực tiếp đến dịch vụ media; bài chỉ được lưu sau khi server kiểm tra.</p>
      <form onSubmit={submit} noValidate aria-busy={pending}>
        <fieldset disabled={pending}>
          <div className="field"><label htmlFor={`${id}-caption`}>Mô tả / ngữ cảnh</label>
            <textarea id={`${id}-caption`} name="caption" rows={4} maxLength={2000} required placeholder="Bạn ghi nhận được điều gì? Nguồn ở đâu?" onChange={() => setNotice('')} aria-invalid={Boolean(errors.caption)} aria-describedby={errors.caption ? `${id}-caption-error` : undefined} />
            {errors.caption && <p className="field-error" id={`${id}-caption-error`}>{errors.caption}</p>}
          </div>
          <div className="field"><label htmlFor={`${id}-image`}>Ảnh đính kèm</label>
            <div className="file-area"><span className="file-symbol" aria-hidden="true">↑</span>
              <input ref={input} id={`${id}-image`} type="file" name="image" accept="image/jpeg,image/png,image/webp" required onChange={(event) => chooseFile(event.target.files?.[0])} aria-invalid={Boolean(errors.image)} aria-describedby={`${id}-image-hint${errors.image ? ` ${id}-image-error` : ''}`} />
              <small id={`${id}-image-hint`}>JPEG, PNG hoặc WebP · Tối đa 5 MB</small>
            </div>
            {errors.image && <p className="field-error" id={`${id}-image-error`}>{errors.image}</p>}
          </div>
          {preview && <figure className="preview"><img src={preview} alt={`Xem trước ảnh ${file?.name ?? ''}`} onError={() => { setDecodeError(true); setNotice(''); setErrors((current) => ({ ...current, image: 'Không đọc được ảnh. Hãy chọn ảnh khác.' })) }} /><figcaption>{file?.name}</figcaption><button type="button" className="text-button" onClick={() => { if (input.current) input.current.value = ''; chooseFile(undefined) }}>Bỏ ảnh</button></figure>}
        </fieldset>
        {Object.values(errors).some(Boolean) && <p role="alert" className="sr-only">Vui lòng kiểm tra các trường được đánh dấu.</p>}
        {!authenticated && <p className="draft-note">Đăng nhập để upload và lưu bài. Bạn vẫn có thể chọn ảnh xem trước.</p>}
        {pending && <div role="status" className="upload-progress"><p>{phase === 'signing' ? 'Đang xin chữ ký…' : phase === 'uploading' ? `Đang upload ảnh${progress === null ? '…' : `: ${progress}%`}` : 'Đang xác minh ảnh và lưu bài…'}</p>{phase === 'uploading' && <progress max={100} value={progress ?? undefined} aria-label="Tiến độ upload ảnh" />}</div>}
        <button type="submit" className="button full-width" disabled={pending || !authenticated}>{pending ? 'Đang xử lý…' : 'Đăng bằng chứng'} <span aria-hidden="true">↗</span></button>
        {failure && <p className="field-error" role="alert">{failure}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </form>
    </section>
  )
}
