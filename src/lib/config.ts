import { z } from 'zod'

const value = z.string().trim().min(1).refine((input) => !/^(your-|replace-|<)/i.test(input))
const firebaseSchema = z.object({ apiKey: value, authDomain: value, projectId: value, appId: value })
const pusherSchema = z.object({
  key: value,
  cluster: value.regex(/^[a-z]{2}\d+$/),
  channel: value.regex(/^[a-zA-Z0-9_-]+$/).refine((name) => !/^(private-|presence-)/.test(name)),
  event: value,
})
export const firebaseSettings = firebaseSchema.safeParse({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
})
const parsedPusher = pusherSchema.safeParse({
  key: import.meta.env.VITE_PUSHER_KEY,
  cluster: import.meta.env.VITE_PUSHER_CLUSTER,
  channel: import.meta.env.VITE_PUSHER_CHANNEL,
  event: import.meta.env.VITE_PUSHER_EVENT,
})
export const pusherSettings = parsedPusher.success ? parsedPusher.data : null
