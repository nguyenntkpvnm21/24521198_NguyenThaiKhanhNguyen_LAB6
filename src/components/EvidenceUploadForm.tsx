import { useOfflineQueue } from '../hooks/useOfflineQueue'
import { contentHash } from '../lib/offline-queue'
import { retryable } from '../lib/queue-worker'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError, createEvidence, signAndUpload } from '../lib/api'
import { evidenceSchema, type PendingEvidence, type Post } from '../lib/schemas'

interface UploadProps {
  authenticated?: boolean; ownerUid?: string; author?: string; getToken?: (uid?: string) => Promise<string>
  onPublish?: (draft: PendingEvidence, operation: () => Promise<{ post: Post; realtimePublished: boolean | null }>) => Promise<{ post: Post; realtimePublished: boolean | null }>
  onCreated?: (post: Post) => void
  onPending?: (draft: PendingEvidence) => void
  onSettled?: (intentId: string) => void
}
export function EvidenceUploadForm({ authenticated = false, ownerUid, author = 'Bạn', getToken, onPublish, onCreated, onPending, onSettled }: UploadProps) {
  const queue = useOfflineQueue(ownerUid, getToken, onCreated)
  const [allowOffline,setAllowOffline] = useState(false)
  const logicalRequest = useRef<{ file: File; caption: string; clientRequestId: string; clientContentHash: string } | null>(null)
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
  useEffect(() => { if (!authenticated) controller.current?.abort(); return () => controller.current?.abort() }, [authenticated, ownerUid])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function chooseFile(next: File | undefined) {
    setNotice(''); setFailure(''); setDecodeError(false); uploaded.current = null; logicalRequest.current = null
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
    let logical: { clientRequestId: string; clientContentHash: string } | undefined
    const saveOffline = async () => {
      if (!ownerUid || !logical) throw Error('OFFLINE_IDENTITY_REQUIRED')
      await queue.enqueue({ id: logical.clientRequestId, ownerUid, caption: parsed.data.caption, file: parsed.data.image, fileName: parsed.data.image.name, clientContentHash: logical.clientContentHash, intentId: uploaded.current?.intentId, createdAt: Date.now(), attempts: 0, status: 'pending' })
      setNotice('Pending Sync — đã lưu trên thiết bị này, chưa xác nhận đăng thành công. Sẽ thử đồng bộ khi có mạng và đúng tài khoản.')
    }
    try {
      if (ownerUid) {
        if (!logicalRequest.current || logicalRequest.current.file !== parsed.data.image || logicalRequest.current.caption !== parsed.data.caption) logicalRequest.current = { file: parsed.data.image, caption: parsed.data.caption, clientRequestId: crypto.randomUUID(), clientContentHash: await contentHash(parsed.data.image) }
        logical = { clientRequestId: logicalRequest.current.clientRequestId, clientContentHash: logicalRequest.current.clientContentHash }
      }
      request.signal.throwIfAborted()
      if (allowOffline && ownerUid && !navigator.onLine) { await saveOffline(); return }
      const token = await getToken(ownerUid)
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
      const draft = { intentId: pendingIntent, caption: parsed.data.caption, imageUrl: preview, author, clientRequestId: logical?.clientRequestId }
      onPending?.(draft)
      const save = () => createEvidence(parsed.data.caption, pendingIntent!, token, request.signal, logical)
      const result = onPublish ? await onPublish(draft,save) : await save()
      if (!mounted.current) return
      onCreated?.(result.post)
      if (logical) await queue.remove(logical.clientRequestId)
      form.reset(); chooseFile(undefined)
      setNotice(result.realtimePublished === false ? 'Bài đã được lưu. Chưa phát được cập nhật realtime; bài đã xuất hiện trên feed của bạn.' : 'Bài đã được xác minh media và lưu trên server.')
    } catch (error) {
      if (!mounted.current) return
      if (allowOffline && ownerUid && logical && retryable(error) && !request.signal.aborted) {
        try { await saveOffline(); return } catch { setFailure('Không lưu được hàng đợi (tối đa 5 bài / 25 MB). Nội dung form vẫn còn.'); return }
      }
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
        {ownerUid && <label className="offline-consent"><input type="checkbox" checked={allowOffline} disabled={pending} onChange={event=>setAllowOffline(event.target.checked)} /> Cho phép lưu ảnh và mô tả trên thiết bị này khi mất mạng (tối đa 7 ngày). Không lưu token.</label>}
        <button type="submit" className="button full-width" disabled={pending || !authenticated}>{pending ? 'Đang xử lý…' : 'Đăng bằng chứng'} <span aria-hidden="true">↗</span></button>
        {failure && <p className="field-error" role="alert">{failure}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </form>
      {queue.error && <p role="alert">{queue.error}</p>}
      {queue.jobs.length>0 && <section aria-label="Hàng đợi cục bộ"><h3>Pending Sync · Bản lưu trên thiết bị</h3>{queue.jobs.map(job=><article key={job.id} className="state-card"><p>{job.caption}</p><p role="status">{job.status==='failed'?'Cần kiểm tra và thử lại thủ công':'Pending Sync — chưa xác nhận lưu server'}</p><button type="button" className="button secondary" onClick={()=>void queue.retry(job.id)}>Thử đồng bộ</button> <button type="button" className="button secondary" onClick={()=>void queue.remove(job.id)}>Xóa bản lưu</button></article>)}</section>}
    </section>
  )
}
