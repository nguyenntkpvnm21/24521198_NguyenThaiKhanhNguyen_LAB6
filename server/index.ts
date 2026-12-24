import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setServers } from 'node:dns'
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import Pusher from 'pusher'
import { z } from 'zod'
import { createApi } from './app.js'
import { HttpError, type Governance, type MediaProvider, type Repository } from './contracts.js'
import { createCloudinaryProvider } from './media.js'
import { connectRepository } from './repository.js'

const configured = (name: string) => Boolean(process.env[name] && !/^(your-|replace-|<)/i.test(process.env[name]!))
const missing: string[] = []
const unavailable = () => { throw new HttpError(503, 'Dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.', 'SERVICE_UNAVAILABLE') }
let repository: Repository = { saveIntent: unavailable, getIntent: unavailable, findPost: unavailable, savePost: unavailable, listPosts: unavailable }
if (configured('DNS_SERVERS')) setServers(process.env.DNS_SERVERS!.split(',').map((value) => value.trim()))
if (configured('MONGODB_URI')) {
  try { repository = await connectRepository(process.env.MONGODB_URI!, process.env.BONUS_DATA_NAMESPACE === 'bonus') }
  catch (error) {
    missing.push('MongoDB connectivity/access to database lab6')
    const value = error && typeof error === 'object' ? error : {}
    const name = 'name' in value && typeof value.name === 'string' && ['TypeError','ReferenceError','MongoServerError','MongoServerSelectionError','MongooseServerSelectionError','MongoNetworkError'].includes(value.name) ? value.name : 'MONGO_UNAVAILABLE'
    const code = 'code' in value && typeof value.code === 'number' ? value.code : null
    console.error(JSON.stringify({component:'lab6-mongodb-startup',name,code,detailsWithheld:true}))
  }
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
  if (config.success) media = createCloudinaryProvider(config.data, process.env.BONUS_DATA_NAMESPACE === 'bonus')
  else missing.push('Cloudinary configuration format')
} else missing.push(...['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter((name) => !configured(name)))
let pusher: Pusher | null = null
if (['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'].every(configured)) pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true })
else missing.push(...['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'].filter((name) => !configured(name)))
let governance: Governance | undefined
const requireGovernance=process.env.BONUS_ENABLE_GOVERNANCE==='true'
if(requireGovernance){
 if(!configured('BONUS_DATABASE_URL'))missing.push('BONUS_DATABASE_URL')
 else try{ const modulePath='../bonus/dist/governance.js';const module: {createGovernance:(value:string)=>Governance}=await import(modulePath);governance=module.createGovernance(process.env.BONUS_DATABASE_URL!);await governance.ready() }catch{missing.push('Bonus PostgreSQL connectivity');console.error('Bonus governance unavailable; details withheld.')}
}
const bonusNamespace=process.env.BONUS_DATA_NAMESPACE==='bonus'
const streamEnabled=process.env.BONUS_ENABLE_CHANGE_STREAMS==='true'
if(streamEnabled&&!bonusNamespace)throw Error('BONUS_NAMESPACE_REQUIRED')
const channel=bonusNamespace?'lab6-bonus-evidence':'lab6-evidence'
const publisher=streamEnabled&&repository.startPublisher&&pusher?repository.startPublisher(post=>pusher!.trigger(channel,'post-created',post),()=>pusher!.trigger(channel,'feed-resync',{reason:'publisher-reconnected'}),delta=>pusher!.trigger(channel,'tracker-updated',delta)):undefined
if(streamEnabled&&!publisher)missing.push('Bonus Change Streams configuration')
const app = createApi({
  bonusNamespace, publicationMode:streamEnabled?'change-stream':'route', streamState:publisher?.state,
  governance, requireGovernance,
  repository, media, missing,
  clientOrigin: process.env.CLIENT_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://127.0.0.1:5176',
  staticDirectory: process.env.NODE_ENV === 'production' ? resolve(dirname(fileURLToPath(import.meta.url)), '../dist') : undefined,
  async verifyToken(token) {
    if (!adminAvailable) throw new HttpError(503, 'Xác thực server chưa được cấu hình.', 'SERVICE_UNAVAILABLE')
    const decoded = await getAuth().verifyIdToken(token, true)
    return { uid: decoded.uid, username: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim().slice(0, 80) : 'Thành viên' }
  },
  async publish(post) { if (!pusher) return false; await pusher.trigger(channel, 'post-created', post); return true },
})
const port = z.coerce.number().int().min(1024).max(65535).parse(process.env.PORT || process.env.API_PORT || 3006)
const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'
app.listen(port, host, () => console.error(`Lab 6 API listening on http://${host}:${port}; ${missing.length ? 'degraded configuration' : 'ready'}.`))

for(const event of ['SIGTERM','SIGINT'] as const)process.once(event,()=>{void Promise.allSettled([publisher?.close(),governance?.close(),repository.close?.()]).then(()=>process.exit(0))})
