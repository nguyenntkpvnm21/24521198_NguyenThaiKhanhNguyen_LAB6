import { describe, expect, it } from 'vitest'
import { evidenceSchema, loginSchema, MAX_IMAGE_BYTES, postSchema, registerSchema } from './schemas'

describe('input boundaries', () => {
  it('rejects invalid registration fields and empty login credentials', () => {
    const registration = registerSchema.safeParse({ displayName: ' ', email: 'broken', password: '123' })
    expect(registration.success).toBe(false)
    if (!registration.success) expect(registration.error.issues.map((issue) => issue.path[0])).toEqual(['displayName', 'email', 'password'])
    expect(loginSchema.safeParse({ email: 'person@example.com', password: '' }).success).toBe(false)
    expect(registerSchema.parse({ displayName: '  Demo Name  ', email: 'person@example.com', password: 'strong-password' }).displayName).toBe('Demo Name')
  })
  it('rejects wrong MIME types, empty files and files over 5 MB', () => {
    const validate = (image: File) => evidenceSchema.safeParse({ caption: 'Nguồn minh họa', image }).success
    expect(validate(new File(['x'], 'payload.svg', { type: 'image/svg+xml' }))).toBe(false)
    expect(validate(new File([], 'empty.png', { type: 'image/png' }))).toBe(false)
    expect(validate(new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'large.png', { type: 'image/png' }))).toBe(false)
    expect(validate(new File([new Uint8Array(MAX_IMAGE_BYTES)], 'limit.webp', { type: 'image/webp' }))).toBe(true)
    expect(evidenceSchema.safeParse({ caption: ' ', image: new File(['x'], 'ok.png', { type: 'image/png' }) }).success).toBe(false)
  })
  it('requires complete post metadata and rejects unsafe image URLs', () => {
    const post = { _id: 'post-1', author: 'Demo', caption: 'Context', createdAt: '2026-12-11T00:00:00Z', verification: 'unverified', isDemo: true }
    expect(postSchema.safeParse(post).success).toBe(true)
    expect(postSchema.safeParse({ ...post, imageUrl: 'javascript:alert(1)' }).success).toBe(false)
    expect(postSchema.safeParse({ ...post, createdAt: 'yesterday' }).success).toBe(false)
    expect(postSchema.safeParse({ ...post, isDemo: undefined }).success).toBe(false)
  })
})

it('keeps pending UI state out of untrusted post payloads and validates optional intent correlation', () => {
  const post = { _id: 'server-post', author: 'Demo', caption: 'Context', createdAt: '2026-12-23T00:00:00Z', verification: 'unverified', isDemo: false }
  const mediaIntentId = 'd89a715c-4998-4b87-b234-b27a899529a8'
  expect(postSchema.parse({ ...post, mediaIntentId, pending: true })).not.toHaveProperty('pending')
  expect(postSchema.parse({ ...post, mediaIntentId }).mediaIntentId).toBe(mediaIntentId)
  expect(postSchema.safeParse({ ...post, mediaIntentId: '../../private' }).success).toBe(false)
})
