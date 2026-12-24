import { startPostStream } from './post-stream.js'
import mongoose from 'mongoose'
import { createTrackerStore } from './tracker-repository.js'
import type { Intent, Repository, StoredPost } from './contracts.js'

export async function connectRepository(uri: string, bonus = false): Promise<Repository> {
  const connection = await mongoose.createConnection(uri, { dbName: 'lab6', serverSelectionTimeoutMS: 8000, bufferCommands: false }).asPromise()
  const intentSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true }, ownerUid: { type: String, required: true },
    publicId: { type: String, required: true }, mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
    size: { type: Number, min: 1, max: 5 * 1024 * 1024, required: true }, expiresAt: { type: Date, required: true },
  }, { collection: bonus ? 'lab6_bonus_upload_intents' : 'lab6_upload_intents', bufferCommands: false })
  // Keep expired intents for a day to preserve create-post retry idempotency.
  intentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 })
  const postSchema = new mongoose.Schema({
    clientRequestId: { type: String }, clientContentHash: { type: String },
    authorUid: { type: String, required: true }, username: { type: String, required: true }, caption: { type: String, required: true, maxlength: 2000 },
    mediaUrl: { type: String, required: true }, mediaIntentId: { type: String, required: true, unique: true },
  }, { timestamps: true, collection: bonus ? 'lab6_bonus_posts' : 'lab6_posts', bufferCommands: false })
  postSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } })
  postSchema.index({ createdAt: -1, _id: -1 })
  const IntentModel = connection.model('UploadIntent', intentSchema)
  const PostModel = connection.model('Post', postSchema)
  await Promise.all([IntentModel.init(), PostModel.init()])
  const toPost = (doc: { _id: unknown; authorUid: string; username: string; caption: string; mediaUrl: string; mediaIntentId: string; createdAt: Date; updatedAt: Date }): StoredPost => ({ ...doc, _id: String(doc._id) })
  return {
    close: () => connection.close(),
    ...(bonus ? { startPublisher: (publish: Parameters<typeof startPostStream>[2], resync?: () => Promise<unknown>, tracker?: Parameters<typeof startPostStream>[4]) => startPostStream(connection, 'lab6_bonus_posts', publish, resync, tracker) } : {}),
    tracker: createTrackerStore(connection, bonus),
    async postById(id) { if (!mongoose.isValidObjectId(id)) return null; const doc = await PostModel.findById(id).lean(); return doc ? toPost(doc) : null },
    async findRequest(authorUid, clientRequestId) { const doc = await PostModel.findOne({ authorUid, clientRequestId }).lean(); return doc ? toPost(doc) : null },
    async saveIntent(intent) { await IntentModel.create(intent) },
    async getIntent(id) { return await IntentModel.findOne({ id }).lean() as Intent | null },
    async findPost(intentId) { const doc = await PostModel.findOne({ mediaIntentId: intentId }).lean(); return doc ? toPost(doc) : null },
    async savePost(input) {
      try { const doc = await PostModel.create(input); return { post: toPost(doc.toObject()), isNew: true } }
      catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
          const existing = await PostModel.findOne(input.clientRequestId ? { authorUid: input.authorUid, $or: [{ clientRequestId: input.clientRequestId }, { mediaIntentId: input.mediaIntentId }] } : { mediaIntentId: input.mediaIntentId }).lean()
          if (existing) return { post: toPost(existing), isNew: false }
        }
        throw error
      }
    },
    async listPosts(limit) { return (await PostModel.find().sort({ createdAt: -1, _id: -1 }).limit(limit).lean()).map(toPost) },
  }
}
