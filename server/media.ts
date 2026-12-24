import { v2 as cloudinary } from 'cloudinary'
import { z } from 'zod'
import { HttpError, MAX_BYTES, type Intent, type MediaProvider } from './contracts.js'

export function magicMime(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return 'image/png'
  if (Buffer.from(bytes.subarray(0, 4)).toString() === 'RIFF' && Buffer.from(bytes.subarray(8, 12)).toString() === 'WEBP') return 'image/webp'
  return null
}
export async function readMagicRange(url: string, expectedSize: number, mimeType: string, request: typeof fetch = fetch) {
  const response = await request(url, { headers: { Range: 'bytes=0-31' }, redirect: 'error', signal: AbortSignal.timeout(8000) })
  const contentRange = /^bytes 0-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '')
  if (response.status !== 206 || !response.body || !contentRange || Number(contentRange[2]) !== expectedSize || Number(contentRange[1]) !== Math.min(31, expectedSize - 1) || response.headers.get('content-type')?.split(';')[0] !== mimeType) {
    await response.body?.cancel()
    throw new HttpError(400, 'Không xác minh được dữ liệu ảnh từ provider.', 'MEDIA_INVALID')
  }
  const reader = response.body.getReader()
  const bytes: number[] = []
  try {
    while (true) {
      const result = await reader.read()
      if (result.done) break
      if (bytes.length + result.value.length > 32) throw new HttpError(400, 'Provider không tuân thủ giới hạn kiểm tra ảnh.', 'MEDIA_INVALID')
      bytes.push(...result.value)
    }
  } finally { await reader.cancel() }
  if (bytes.length !== Math.min(32, expectedSize) || magicMime(Uint8Array.from(bytes)) !== mimeType) throw new HttpError(400, 'Nội dung ảnh không khớp định dạng.', 'MEDIA_INVALID')
}
const assetSchema = z.object({
  public_id: z.string(), resource_type: z.literal('image'), type: z.literal('upload'),
  bytes: z.number().int().positive().max(MAX_BYTES), format: z.enum(['jpg', 'jpeg', 'png', 'webp']), version: z.number().int().positive(),
})
export function createCloudinaryProvider(config: { cloudName: string; apiKey: string; apiSecret: string }, bonus = false): MediaProvider {
  cloudinary.config({ cloud_name: config.cloudName, api_key: config.apiKey, api_secret: config.apiSecret, secure: true })
  return {
    sign(intent) {
      const params = { timestamp: Math.floor(Date.now() / 1000), public_id: intent.publicId, overwrite: false, allowed_formats: 'jpg,jpeg,png,webp', type: 'upload' }
      return {
        intentId: intent.id, intentExpiresAt: intent.expiresAt.toISOString(),
        uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
        fields: { ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])), api_key: config.apiKey, signature: cloudinary.utils.api_sign_request(params, config.apiSecret) },
      }
    },
    async verify(intent: Intent) {
      if (!(bonus ? /^lab6\/bonus\/[a-f0-9]{24}\/[a-f0-9-]{36}$/ : /^lab6\/[a-f0-9]{24}\/[a-f0-9-]{36}$/).test(intent.publicId)) throw new HttpError(400, 'Media nằm ngoài phạm vi Lab 6.', 'MEDIA_INVALID')
      let raw: unknown
      try { raw = await cloudinary.api.resource(intent.publicId, { resource_type: 'image', type: 'upload' }) }
      catch { throw new HttpError(400, 'Ảnh chưa tồn tại hoặc không xác minh được trên Cloudinary.', 'MEDIA_INVALID') }
      const parsed = assetSchema.safeParse(raw)
      if (!parsed.success || parsed.data.public_id !== intent.publicId || parsed.data.bytes !== intent.size) throw new HttpError(400, 'Kích thước hoặc thông tin ảnh không hợp lệ.', 'MEDIA_INVALID')
      const asset = parsed.data
      const mimeType = asset.format === 'jpg' || asset.format === 'jpeg' ? 'image/jpeg' : `image/${asset.format}`
      if (mimeType !== intent.mimeType) throw new HttpError(400, 'Định dạng ảnh không khớp yêu cầu upload.', 'MEDIA_INVALID')
      const url = cloudinary.url(intent.publicId, { secure: true, version: asset.version, format: asset.format, resource_type: 'image', type: 'upload' })
      const target = new URL(url)
      if (target.origin !== 'https://res.cloudinary.com' || !target.pathname.startsWith(`/${config.cloudName}/image/upload/`)) throw new HttpError(400, 'Provider URL không hợp lệ.', 'MEDIA_INVALID')
      await readMagicRange(url, asset.bytes, mimeType)
      return url
    },
  }
}
