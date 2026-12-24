import { z } from 'zod'
import { postSchema, type Post } from './schemas'

const signResponse = z.object({
  intentId: z.uuid(), intentExpiresAt: z.iso.datetime({ offset: true }),
  uploadUrl: z.url().refine((value) => /^https:\/\/api\.cloudinary\.com\/v1_1\/[a-zA-Z0-9_-]+\/image\/upload$/.test(value)),
  fields: z.record(z.string(), z.string()),
})
export class ApiError extends Error {
  code: string
  status: number
  constructor(message: string, code = 'REQUEST_FAILED', status = 0) { super(message); this.code = code; this.status = status }
}
export async function apiJson(path: string, options: RequestInit = {}): Promise<unknown> {
  let response: Response
  try { response = await fetch(path, { ...options, signal: AbortSignal.any([...(options.signal ? [options.signal] : []), AbortSignal.timeout(15_000)]) }) }
  catch (error) { if (error instanceof DOMException && error.name === 'AbortError') throw error; throw new ApiError('Không kết nối được API. Dữ liệu nhập vẫn được giữ để thử lại.', 'NETWORK_ERROR') }
  let body: unknown
  try { body = await response.json() } catch { throw new ApiError('API trả về dữ liệu không hợp lệ.') }
  if (!response.ok) {
    const parsed = z.object({ error: z.string(), code: z.string() }).safeParse(body)
    throw new ApiError(parsed.success ? parsed.data.error : 'API không hoàn tất được yêu cầu.', parsed.success ? parsed.data.code : 'REQUEST_FAILED', response.status)
  }
  return body
}
export function uploadBinary(url: string, fields: Record<string, string>, file: File, onProgress: (percent: number | null) => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const cleanup = () => { signal.removeEventListener('abort', abort); xhr.upload.onprogress = null; xhr.onload = null; xhr.onerror = null; xhr.onabort = null; xhr.ontimeout = null }
    const fail = (message: string, code = 'UPLOAD_REJECTED') => { cleanup(); reject(new ApiError(message, code)) }
    const abort = () => xhr.abort()
    xhr.open('POST', url)
    xhr.timeout = 120_000
    xhr.upload.onprogress = (event) => onProgress(event.lengthComputable && event.total ? Math.min(100, Math.floor(event.loaded / event.total * 100)) : null)
    xhr.onerror = () => fail('Mất mạng khi upload ảnh. Chưa tạo bài viết.', 'NETWORK_ERROR')
    xhr.ontimeout = () => fail('Upload ảnh quá thời gian chờ. Chưa tạo bài viết.', 'NETWORK_ERROR')
    xhr.onabort = () => { cleanup(); reject(new DOMException('Upload aborted', 'AbortError')) }
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) { fail('Provider từ chối upload ảnh. Chưa tạo bài viết.'); return }
      try {
        const result: unknown = JSON.parse(xhr.responseText)
        const parsed = z.object({ public_id: z.string() }).safeParse(result)
        if (!parsed.success || parsed.data.public_id !== fields.public_id) throw new Error('Invalid upload response')
        cleanup(); resolve()
      } catch { fail('Provider trả kết quả upload không hợp lệ. Chưa tạo bài viết.') }
    }
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) { cleanup(); reject(new DOMException('Upload aborted', 'AbortError')); return }
    const data = new FormData()
    for (const [key, value] of Object.entries(fields)) data.append(key, value)
    data.append('file', file)
    // Let the browser set the multipart boundary and Content-Type.
    xhr.send(data)
  })
}
export async function signAndUpload(file: File, token: string, onProgress: (percent: number | null) => void, onUploading: () => void, signal: AbortSignal) {
  const signed = signResponse.parse(await apiJson('/api/v2/media/sign', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ mimeType: file.type, size: file.size }), signal,
  }))
  onUploading()
  await uploadBinary(signed.uploadUrl, signed.fields, file, onProgress, signal)
  return signed.intentId
}
export async function createEvidence(caption: string, intentId: string, token: string, signal: AbortSignal, request?: { clientRequestId: string; clientContentHash: string }): Promise<{ post: Post; realtimePublished: boolean | null }> {
  return z.object({ post: postSchema, realtimePublished: z.boolean().nullable() }).parse(await apiJson('/api/v2/posts', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ caption, intentId, ...request }), signal,
  }))
}
export const feedResponseSchema = z.object({ posts: z.array(postSchema).max(50) })
export function prependUnique(posts: Post[], post: Post): Post[] { return posts.some((current) => current._id === post._id) ? posts : [post, ...posts] }
