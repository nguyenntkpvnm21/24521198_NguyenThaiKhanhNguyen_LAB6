import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setServers } from 'node:dns'
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import Pusher from 'pusher'
import { z } from 'zod'
import { createApi } from './app.js'
import { HttpError, type MediaProvider, type Repository } from './contracts.js'
import { createCloudinaryProvider } from './media.js'
import { connectRepository } from './repository.js'

const configured = (name: string) => Boolean(process.env[name] && !/^(your-|replace-|<)/i.test(process.env[name]!))
const missing: string[] = []
const unavailable = () => { throw new HttpError(503, 'Dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.', 'SERVICE_UNAVAILABLE') }
let repository: Repository = { saveIntent: unavailable, getIntent: unavailable, findPost: unavailable, savePost: unavailable, listPosts: unavailable }
if (configured('DNS_SERVERS')) setServers(process.env.DNS_SERVERS!.split(',').map((value) => value.trim()))
if (configured('MONGODB_URI')) {
  try { repository = await connectRepository(process.env.MONGODB_URI!) }
  catch { missing.push('MongoDB connectivity/access to database lab6'); console.error('Lab 6 MongoDB connection unavailable; API starts degraded.') }
} else missing.push('MONGODB_URI')
let adminAvailable = false
if (configured('GOOGLE_APPLICATION_CREDENTIALS')) {
  try { if (!getApps().length) initializeApp({ credential: applicationDefault() }); adminAvailable = true }
  catch { missing.push('Firebase Admin credentials access') }
} else missing.push('GOOGLE_APPLICATION_CREDENTIALS')
const cloudinarySchema = z.object({ cloudName: z.string().regex(/^[a-zA-Z0-9_-]+$/), apiKey: z.string().min(1), apiSecret: z.string().min(1) })
let media: MediaProvider = { sign: unavailable, verify: unavailable }
if (['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].every(configured)) {
  const config = cloudinarySchema.safeParse({ cloudName: process.env.CLOUDINARY_CLOUD_NAME, apiKey: process.env.CLOUDINARY_API_KEY, apiSecret: process.env.CLOUDINARY_API_SECRET })
  if (config.success) media = createCloudinaryProvider(config.data)
  else missing.push('Cloudinary configuration format')
} else missing.push(...['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter((name) => !configured(name)))
let pusher: Pusher | null = null
if (['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'].every(configured)) pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true })
else missing.push(...['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'].filter((name) => !configured(name)))
const app = createApi({
  repository, media, missing,
  clientOrigin: process.env.CLIENT_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://127.0.0.1:5176',
  staticDirectory: process.env.NODE_ENV === 'production' ? resolve(dirname(fileURLToPath(import.meta.url)), '../dist') : undefined,
  async verifyToken(token) {
    if (!adminAvailable) throw new HttpError(503, 'Xác thực server chưa được cấu hình.', 'SERVICE_UNAVAILABLE')
    const decoded = await getAuth().verifyIdToken(token, true)
    return { uid: decoded.uid, username: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim().slice(0, 80) : 'Thành viên' }
  },
  async publish(post) { if (!pusher) return false; await pusher.trigger('lab6-evidence', 'post-created', post); return true },
})
const port = z.coerce.number().int().min(1024).max(65535).parse(process.env.PORT || process.env.API_PORT || 3006)
const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'
app.listen(port, host, () => console.error(`Lab 6 API listening on http://${host}:${port}; ${missing.length ? 'degraded configuration' : 'ready'}.`))
