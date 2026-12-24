import { z } from 'zod'
import type { TrackerStore } from './tracker-repository.js'

export const MAX_BYTES = 5 * 1024 * 1024
export const mimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp'])
export const signSchema = z.object({ mimeType: mimeSchema, size: z.number().int().positive().max(MAX_BYTES) }).strict()
export const createPostSchema = z.object({ intentId: z.uuid(), caption: z.string().trim().min(1).max(2000), clientRequestId: z.uuid().optional(), clientContentHash: z.string().regex(/^[a-f0-9]{64}$/).optional() }).strict().refine(value => Boolean(value.clientRequestId) === Boolean(value.clientContentHash), 'Both request ID and content hash are required together')
export interface Identity { uid: string; username: string }
export interface Intent { id: string; ownerUid: string; publicId: string; mimeType: z.infer<typeof mimeSchema>; size: number; expiresAt: Date }
export interface StoredPost { clientRequestId?: string; clientContentHash?: string; _id: string; authorUid: string; username: string; caption: string; mediaUrl: string; mediaIntentId: string; createdAt: Date; updatedAt: Date }
export interface Governance {
 syncUser(identity: Identity): Promise<void>
 canReview(uid: string): Promise<boolean>
 recordReview(identity: Identity, input: { targetId: string; action: 'reviewed'|'request_context'; requestId: string }): Promise<{id:string;isNew:boolean}>
 ready(): Promise<void>
 close(): Promise<void>
}
export interface Repository {
  startPublisher?(publish: (post: ReturnType<typeof postDto>) => Promise<unknown>, resync?: () => Promise<unknown>, tracker?: (delta: import('./tracker-contracts.js').TrackerDelta) => Promise<unknown>): { state(): string; close(): Promise<void> }
  close?(): Promise<void>
  postById?(id: string): Promise<StoredPost | null>
  findRequest?(uid: string, clientRequestId: string): Promise<StoredPost | null>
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
    ...(post.clientRequestId ? { clientRequestId: post.clientRequestId } : {}),
    _id: String(post._id), authorUid: post.authorUid, username: post.username, mediaIntentId: post.mediaIntentId,
    author: post.username, caption: post.caption, mediaUrl: post.mediaUrl, imageUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(), updatedAt: post.updatedAt.toISOString(),
    verification: 'unverified' as const, isDemo: false,
  }
}
