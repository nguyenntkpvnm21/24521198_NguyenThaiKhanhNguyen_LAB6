import { createHash, randomUUID } from 'node:crypto'
import express, { type ErrorRequestHandler, type RequestHandler } from 'express'
import cors from 'cors'
import { z, ZodError } from 'zod'
import { trackerSchema } from './tracker-contracts.js'
import { createPostSchema, HttpError, postDto, signSchema, type Identity, type MediaProvider, type Repository } from './contracts.js'

export interface ApiDependencies {
  repository: Repository
  media: MediaProvider
  verifyToken(token: string): Promise<Identity>
  publish(post: ReturnType<typeof postDto>): Promise<boolean>
  clientOrigin: string
  missing: string[]
  staticDirectory?: string
}
export function createApi(deps: ApiDependencies) {
  const app = express()
  app.disable('x-powered-by')
  app.use(cors({ origin: deps.clientOrigin, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type', 'Authorization'] }))
  app.use(express.json({ limit: '16kb' }))
  const requireAuth: RequestHandler = async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/.exec(req.headers.authorization ?? '')
    if (!match) throw new HttpError(401, 'Cần đăng nhập bằng Firebase.', 'UNAUTHORIZED')
    try { res.locals.identity = await deps.verifyToken(match[1]!) }
    catch (error) {
      if (error instanceof HttpError && error.status === 503) throw error
      throw new HttpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 'UNAUTHORIZED')
    }
    next()
  }
  app.get('/api/v2/health', (_req, res) => res.json({ status: deps.missing.length ? 'degraded' : 'ready', missing: deps.missing }))
  app.get('/api/v2/tracker', async (_req, res) => {
    if (!deps.repository.tracker) throw new HttpError(503, 'Demo tracker unavailable', 'SERVICE_UNAVAILABLE')
    const state = await deps.repository.tracker.read()
    res.set('Cache-Control', 'no-store').json({ tracker: state ? trackerSchema.parse(state) : null })
  })
  app.post('/api/v2/media/sign', requireAuth, async (req, res) => {
    const input = signSchema.parse(req.body)
    const identity = res.locals.identity as Identity
    const id = randomUUID()
    const ownerPath = createHash('sha256').update(identity.uid).digest('hex').slice(0, 24)
    const intent = { id, ownerUid: identity.uid, publicId: `lab6/${ownerPath}/${id}`, ...input, expiresAt: new Date(Date.now() + 10 * 60_000) }
    const signed = deps.media.sign(intent)
    await deps.repository.saveIntent(intent)
    res.status(201).json(signed)
  })
  app.get('/api/v2/posts', async (req, res) => {
    const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }).strict().parse(req.query)
    const posts = await deps.repository.listPosts(limit)
    res.json({ posts: posts.map(postDto) })
  })
  app.post('/api/v2/posts', requireAuth, async (req, res) => {
    const input = createPostSchema.parse(req.body)
    const identity = res.locals.identity as Identity
    const intent = await deps.repository.getIntent(input.intentId)
    if (!intent || intent.ownerUid !== identity.uid) throw new HttpError(400, 'Media không thuộc phiên upload của bạn.', 'MEDIA_INVALID')
    const existing = await deps.repository.findPost(intent.id)
    if (existing) { res.json({ post: postDto(existing), realtimePublished: null }); return }
    if (intent.expiresAt.getTime() <= Date.now()) throw new HttpError(400, 'Phiên upload đã hết hạn. Hãy chọn lại ảnh để upload mới.', 'INTENT_EXPIRED')
    const mediaUrl = await deps.media.verify(intent)
    const result = await deps.repository.savePost({ authorUid: identity.uid, username: identity.username, caption: input.caption, mediaUrl, mediaIntentId: intent.id })
    const dto = postDto(result.post)
    let realtimePublished: boolean | null = null
    // Exactly one publishing path, after persistence. Duplicate requests never republish.
    if (result.isNew) {
      try { realtimePublished = await deps.publish(dto) } catch { realtimePublished = false }
    }
    res.status(result.isNew ? 201 : 200).json({ post: dto, realtimePublished })
  })
  if (deps.staticDirectory) app.use(express.static(deps.staticDirectory, { dotfiles: 'deny', redirect: false }))
  app.use((_req, _res) => { throw new HttpError(404, 'Không tìm thấy endpoint.') })
  const errors: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    if (error instanceof ZodError) { res.status(400).json({ error: 'Dữ liệu yêu cầu chưa hợp lệ.', code: 'VALIDATION_ERROR' }); return }
    if (error instanceof HttpError) { res.status(error.status).json({ error: error.message, code: error.code }); return }
    if (error && typeof error === 'object' && 'type' in error && ['entity.parse.failed', 'entity.too.large'].includes(String(error.type))) {
      res.status(400).json({ error: 'JSON không hợp lệ hoặc vượt giới hạn.', code: 'VALIDATION_ERROR' }); return
    }
    res.status(500).json({ error: 'Không hoàn tất được yêu cầu. Vui lòng thử lại.', code: 'SERVER_ERROR' })
  }
  app.use(errors)
  return app
}
