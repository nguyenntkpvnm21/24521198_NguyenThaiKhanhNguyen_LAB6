import { z } from 'zod'

const email = z.email('Email chưa hợp lệ.').trim().max(254)
const password = z.string().min(6, 'Mật khẩu cần ít nhất 6 ký tự.').max(128, 'Mật khẩu quá dài.')
export const loginSchema = z.object({ email, password: z.string().min(1, 'Nhập mật khẩu.').max(128) })
export const registerSchema = z.object({
  displayName: z.string().trim().min(2, 'Tên cần ít nhất 2 ký tự.').max(60, 'Tên tối đa 60 ký tự.'),
  email,
  password,
})
export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>

const imageUrl = z.string().refine((value) => {
  if (/^\/demo-[a-z-]+\.svg$/.test(value)) return true
  try { return new URL(value).protocol === 'https:' } catch { return false }
}, 'Ảnh phải dùng HTTPS.')
export const postSchema = z.object({
  _id: z.string().trim().min(1).max(120),
  author: z.string().trim().min(1).max(80),
  authorUid: z.string().optional(),
  mediaIntentId: z.uuid().optional(),
  clientRequestId: z.uuid().optional(),
  username: z.string().max(80).optional(),
  mediaUrl: imageUrl.optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
  createdAt: z.iso.datetime({ offset: true }),
  caption: z.string().trim().min(1).max(2000),
  imageUrl: imageUrl.optional(),
  imageAlt: z.string().max(200).optional(),
  verification: z.enum(['unverified', 'reviewing', 'verified']),
  isDemo: z.boolean(),
})
export type Post = z.infer<typeof postSchema>
export interface StoryProps { id: string; title: string; date: string; summary: string }
// Client-only state; never accepted from API/Pusher payloads by postSchema.
export type FeedPost = Post & { pending?: true }
export interface PendingEvidence { clientRequestId?: string; intentId: string; caption: string; imageUrl: string; author: string }
export interface PostProps { post: FeedPost }

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const evidenceSchema = z.object({
  caption: z.string().trim().min(1, 'Nhập mô tả bằng chứng.').max(2000, 'Mô tả tối đa 2000 ký tự.'),
  image: z.instanceof(File, { error: 'Chọn một ảnh.' })
    .refine((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type), 'Chỉ nhận JPEG, PNG hoặc WebP.')
    .refine((file) => file.size > 0 && file.size <= MAX_IMAGE_BYTES, 'Ảnh cần có dữ liệu và không vượt quá 5 MB.'),
})
