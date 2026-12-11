import { describe, expect, it, vi } from 'vitest'
import { magicMime, readMagicRange } from './media.js'

const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...Array<number>(24).fill(0)])
describe('provider binary verification', () => {
  it('checks actual JPEG, PNG and WebP signatures, not declared MIME', () => {
    expect(magicMime(png)).toBe('image/png')
    expect(magicMime(Uint8Array.from([255, 216, 255, 0]))).toBe('image/jpeg')
    expect(magicMime(Buffer.from('RIFF0000WEBP'))).toBe('image/webp')
    expect(magicMime(Buffer.from('<html>not an image</html>'))).toBeNull()
  })
  it('requests a bounded range and rejects an ignored Range without reading the body', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(png, { status: 206, headers: { 'Content-Range': 'bytes 0-31/100', 'Content-Type': 'image/png' } }))
    await expect(readMagicRange('https://res.cloudinary.com/demo/image/upload/lab6/asset.png', 100, 'image/png', request)).resolves.toBeUndefined()
    expect(request).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ headers: { Range: 'bytes=0-31' }, redirect: 'error' }))
    request.mockResolvedValue(new Response(png, { status: 200, headers: { 'Content-Type': 'image/png' } }))
    await expect(readMagicRange('https://res.cloudinary.com/demo/image/upload/lab6/asset.png', 100, 'image/png', request)).rejects.toMatchObject({ status: 400 })
  })
  it('rejects mismatched size, actual magic bytes and excess returned bytes', async () => {
    for (const [body, range] of [[png, 'bytes 0-31/101'], [new Uint8Array(32), 'bytes 0-31/100'], [new Uint8Array(64), 'bytes 0-31/100']] as const) {
      const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(body, { status: 206, headers: { 'Content-Range': range, 'Content-Type': 'image/png' } }))
      await expect(readMagicRange('https://res.cloudinary.com/demo/image/upload/lab6/asset.png', 100, 'image/png', request)).rejects.toMatchObject({ status: 400 })
    }
  })
})

it('binds signed upload fields to the server intent and checks actual provider metadata before range bytes', async () => {
  const { v2: cloudinary } = await import('cloudinary')
  const { createCloudinaryProvider } = await import('./media.js')
  const intent = { id: 'd89a715c-4998-4b87-b234-b27a899529a8', ownerUid: 'verified-user', publicId: 'lab6/aaaaaaaaaaaaaaaaaaaaaaaa/d89a715c-4998-4b87-b234-b27a899529a8', mimeType: 'image/png' as const, size: 100, expiresAt: new Date(Date.now() + 600000) }
  const provider = createCloudinaryProvider({ cloudName: 'fixture-cloud', apiKey: 'fixture-key', apiSecret: 'fixture-secret' })
  const signed = provider.sign(intent)
  expect(signed.fields.public_id).toBe(intent.publicId)
  expect(signed.fields.overwrite).toBe('false')
  expect(signed.fields.allowed_formats).toBe('jpg,jpeg,png,webp')
  const metadata = vi.spyOn(cloudinary.api, 'resource').mockResolvedValue({ public_id: intent.publicId, resource_type: 'image', type: 'upload', bytes: 100, format: 'png', version: 1, secure_url: 'https://evil.invalid/not-used' })
  const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(png, { status: 206, headers: { 'Content-Range': 'bytes 0-31/100', 'Content-Type': 'image/png' } }))
  try {
    await expect(provider.verify(intent)).resolves.toMatch(/^https:\/\/res\.cloudinary\.com\/fixture-cloud\/image\/upload\//)
    expect(request).not.toHaveBeenCalledWith(expect.stringContaining('evil.invalid'), expect.anything())
    request.mockClear()
    metadata.mockResolvedValue({ public_id: intent.publicId, resource_type: 'image', type: 'upload', bytes: 101, format: 'png', version: 1 })
    await expect(provider.verify(intent)).rejects.toMatchObject({ status: 400 })
    expect(request).not.toHaveBeenCalled()
    await expect(provider.verify({ ...intent, publicId: 'lab5/not-owned' })).rejects.toMatchObject({ status: 400 })
  } finally { metadata.mockRestore(); request.mockRestore() }
})
