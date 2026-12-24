import { allowedOrigins, originGuard, securityHeaders } from './security.js'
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
  governance?: import('./contracts.js').Governance
  requireGovernance?: boolean
  publicationMode?: 'route' | 'change-stream'
  streamState?: () => string
  bonusNamespace?: boolean
  production?: boolean
  staticDirectory?: string
}
export function createApi(deps: ApiDependencies) {
  const app = express()
  app.disable('x-powered-by')
  const production = deps.production ?? process.env.NODE_ENV === 'production'
  if (production) app.set('trust proxy', 1)
  const origins = allowedOrigins(deps.clientOrigin)
  app.use(securityHeaders(production))
  app.use(originGuard(origins))
  app.use(cors({ origin: [...origins], methods: ['GET', 'POST'], allowedHeaders: ['Content-Type', 'Authorization'] }))
  app.use(express.json({ limit: '16kb' }))
  const requireAuth: RequestHandler = async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/.exec(req.headers.authorization ?? '')
    if (!match) throw new HttpError(401, 'Cần đăng nhập bằng Firebase.', 'UNAUTHORIZED')
    try { res.locals.identity = await deps.verifyToken(match[1]!) }
    catch (error) {
      if (error instanceof HttpError && error.status === 503) throw error
      throw new HttpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', 'UNAUTHORIZED')
    }
    if (deps.requireGovernance && !deps.governance) throw new HttpError(503, 'Governance database unavailable.', 'SERVICE_UNAVAILABLE')
    if (deps.governance) { try { await deps.governance.syncUser(res.locals.identity as Identity) } catch { throw new HttpError(503, 'Governance database unavailable.', 'SERVICE_UNAVAILABLE') } }
    next()
  }
  app.get('/api/v2/health', async (_req, res) => {
    const missing=[...deps.missing]
    if(deps.governance)try{await deps.governance.ready()}catch{missing.push('Bonus PostgreSQL connectivity')}
    if(deps.streamState && deps.streamState()!=='live')missing.push('Bonus Change Streams readiness')
    res.status(missing.length?503:200).set('Cache-Control','no-store').json({status:missing.length?'degraded':'ready',missing})
  })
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
    const intent = { id, ownerUid: identity.uid, publicId: `lab6/${deps.bonusNamespace ? 'bonus/' : ''}${ownerPath}/${id}`, ...input, expiresAt: new Date(Date.now() + 10 * 60_000) }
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
    const assertSameRequest = (post: import('./contracts.js').StoredPost) => {
      if (input.clientRequestId && (post.clientRequestId !== input.clientRequestId || post.clientContentHash !== input.clientContentHash || post.caption !== input.caption)) throw new HttpError(409, 'Request ID already belongs to different content.', 'IDEMPOTENCY_CONFLICT')
    }
    if (input.clientRequestId) {
      if (!deps.repository.findRequest) throw new HttpError(503, 'Idempotency store unavailable.', 'SERVICE_UNAVAILABLE')
      const cached = await deps.repository.findRequest(identity.uid, input.clientRequestId)
      if (cached) { assertSameRequest(cached); res.json({ post: postDto(cached), realtimePublished: null }); return }
    }
    const intent = await deps.repository.getIntent(input.intentId)
    if (!intent || intent.ownerUid !== identity.uid) throw new HttpError(400, 'Media không thuộc phiên upload của bạn.', 'MEDIA_INVALID')
    const existing = await deps.repository.findPost(intent.id)
    if (existing) { assertSameRequest(existing); res.json({ post: postDto(existing), realtimePublished: null }); return }
    if (intent.expiresAt.getTime() <= Date.now()) throw new HttpError(400, 'Phiên upload đã hết hạn. Hãy chọn lại ảnh để upload mới.', 'INTENT_EXPIRED')
    const mediaUrl = await deps.media.verify(intent)
    const result = await deps.repository.savePost({ authorUid: identity.uid, username: identity.username, caption: input.caption, mediaUrl, mediaIntentId: intent.id, ...(input.clientRequestId ? { clientRequestId: input.clientRequestId, clientContentHash: input.clientContentHash } : {}) })
    assertSameRequest(result.post)
    const dto = postDto(result.post)
    let realtimePublished: boolean | null = null
    // Exactly one publishing path, after persistence. Duplicate requests never republish.
    if (result.isNew && deps.publicationMode !== 'change-stream') {
      try { realtimePublished = await deps.publish(dto) } catch { realtimePublished = false }
    }
    res.status(result.isNew ? 201 : 200).json({ post: dto, realtimePublished })
  })
  app.post('/api/v2/moderation/reviews', requireAuth, async (req,res) => {
    if(!deps.governance || !deps.repository.postById) throw new HttpError(503,'Governance unavailable.','SERVICE_UNAVAILABLE')
    const identity=res.locals.identity as Identity
    if(!await deps.governance.canReview(identity.uid))throw new HttpError(403,'Moderator role required.','FORBIDDEN')
    const input=z.object({targetId:z.string().regex(/^[a-f0-9]{24}$/),action:z.enum(['reviewed','request_context']),requestId:z.uuid()}).strict().parse(req.body)
    if(!await deps.repository.postById(input.targetId))throw new HttpError(404,'Post not found.','NOT_FOUND')
    try { const result=await deps.governance.recordReview(identity,input);res.status(result.isNew?201:200).json({review:result,postVerificationChanged:false}) }
    catch(error){
      if(error && typeof error==='object' && 'code'in error && error.code==='FORBIDDEN')throw new HttpError(403,'Moderator role required.','FORBIDDEN')
      if(error && typeof error==='object' && 'code'in error && error.code==='IDEMPOTENCY_CONFLICT')throw new HttpError(409,'Review request ID conflict.','IDEMPOTENCY_CONFLICT')
      throw error
    }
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
