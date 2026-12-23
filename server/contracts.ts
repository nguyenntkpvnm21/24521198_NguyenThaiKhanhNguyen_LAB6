import { z } from 'zod'
import type { TrackerStore } from './tracker-repository.js'

export const MAX_BYTES = 5 * 1024 * 1024
export const mimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp'])
export const signSchema = z.object({ mimeType: mimeSchema, size: z.number().int().positive().max(MAX_BYTES) }).strict()
export const createPostSchema = z.object({ intentId: z.uuid(), caption: z.string().trim().min(1).max(2000) }).strict()
export interface Identity { uid: string; username: string }
export interface Intent { id: string; ownerUid: string; publicId: string; mimeType: z.infer<typeof mimeSchema>; size: number; expiresAt: Date }
export interface StoredPost { _id: string; authorUid: string; username: string; caption: string; mediaUrl: string; mediaIntentId: string; createdAt: Date; updatedAt: Date }
export interface Repository {
  tracker?: TrackerStore
  saveIntent(intent: Intent): Promise<void>
  getIntent(id: string): Promise<Intent | null>
  findPost(intentId: string): Promise<StoredPost | null>
  savePost(post: Omit<StoredPost, '_id' | 'createdAt' | 'updatedAt'>): Promise<{ post: StoredPost; isNew: boolean }>
  listPosts(limit: number): Promise<StoredPost[]>
}
export interface SignedUpload { intentId: string; uploadUrl: string; fields: Record<string, string>; intentExpiresAt: string }
export interface MediaProvider { sign(intent: Intent): SignedUpload; verify(intent: Intent): Promise<string> }
export class HttpError extends Error {
  status: number
  code: string
  constructor(status: number, message: string, code = 'REQUEST_FAILED') { super(message); this.status = status; this.code = code }
}
export function postDto(post: StoredPost) {
  return {
    _id: String(post._id), authorUid: post.authorUid, username: post.username, mediaIntentId: post.mediaIntentId,
    author: post.username, caption: post.caption, mediaUrl: post.mediaUrl, imageUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(), updatedAt: post.updatedAt.toISOString(),
    verification: 'unverified' as const, isDemo: false,
  }
}
