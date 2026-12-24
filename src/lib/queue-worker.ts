import { ApiError, createEvidence, signAndUpload } from './api'
import type { Post } from './schemas'
import { offlineQueue, type QueuedPost } from './offline-queue'
export const retryable = (error: unknown) =>
  error instanceof ApiError && (error.code === 'NETWORK_ERROR' || error.status >= 500)
export async function publishQueued(
  job: QueuedPost,
  getToken: (uid?: string) => Promise<string>,
  signal: AbortSignal,
): Promise<Post> {
  const token = await getToken(job.ownerUid)
  signal.throwIfAborted()
  const request = { clientRequestId: job.id, clientContentHash: job.clientContentHash }
  if (job.intentId) {
    try {
      return (await createEvidence(job.caption, job.intentId, token, signal, request)).post
    } catch (error) {
      if (!(error instanceof ApiError) || !['INTENT_EXPIRED', 'MEDIA_INVALID'].includes(error.code))
        throw error
    }
  }
  // Never persist expired signatures/tokens. Re-sign and upload the stored Blob.
  const file = new File([job.file], job.fileName, { type: job.file.type })
  job.intentId = await signAndUpload(
    file,
    token,
    () => {},
    () => {},
    signal,
  )
  await offlineQueue.put(job)
  signal.throwIfAborted()
  return (await createEvidence(job.caption, job.intentId, token, signal, request)).post
}
export async function drainQueue(options: {
  ownerUid: string
  signal: AbortSignal
  onCreated: (post: Post) => void
  store?: Pick<typeof offlineQueue, 'list' | 'put' | 'remove'>
  publish: (job: QueuedPost, signal: AbortSignal) => Promise<Post>
}) {
  const queue = options.store ?? offlineQueue
  for (const job of await queue.list(options.ownerUid)) {
    if (options.signal.aborted) break
    if (job.ownerUid !== options.ownerUid || job.status !== 'pending') continue
    if (job.attempts >= 5 || Date.now() - job.createdAt > 7 * 86400_000) {
      job.status = 'failed'
      await queue.put(job)
      continue
    }
    job.attempts++
    await queue.put(job)
    try {
      const post = await options.publish(job, options.signal)
      if (options.signal.aborted) break
      options.onCreated(post)
      await queue.remove(job.id)
    } catch (error) {
      if (options.signal.aborted) break
      if (!retryable(error)) job.status = 'failed'
      await queue.put(job)
      if (retryable(error)) break
    }
  }
}
