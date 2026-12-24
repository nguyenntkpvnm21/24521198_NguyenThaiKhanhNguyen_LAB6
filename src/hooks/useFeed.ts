import { startTransition, useCallback, useEffect, useOptimistic, useState } from 'react'
import { initialFeed } from '../data/demo'
import { apiJson, feedResponseSchema, prependUnique } from '../lib/api'
import type { FeedPost, PendingEvidence, Post } from '../lib/schemas'

const seeds = initialFeed.success ? initialFeed.data : []
const seedIds = new Set(seeds.map((post) => post._id))
export function useFeed() {
  const [posts, setPosts] = useState<Post[]>(seeds)
  const [pendingPosts, setPendingPosts] = useState<FeedPost[]>([])
  const [optimisticDrafts, addOptimistic] = useOptimistic(pendingPosts, (current: FeedPost[], post: FeedPost) => [post, ...current.filter(item => item._id !== post._id)])
  const publishOptimistically = useCallback((draft: PendingEvidence, operation: () => Promise<{ post: Post; realtimePublished: boolean | null }>) => new Promise<{ post: Post; realtimePublished: boolean | null }>((resolve,reject) => {
    startTransition(async () => {
      addOptimistic({ _id: `pending:${draft.clientRequestId ?? draft.intentId}`, mediaIntentId: draft.intentId, clientRequestId: draft.clientRequestId, author: draft.author, caption: draft.caption, imageUrl: draft.imageUrl, createdAt: new Date().toISOString(), verification: 'unverified', isDemo: false, pending: true })
      try { const result=await operation();setPosts(current=>prependUnique(current,result.post));resolve(result) } catch(error) { reject(error) }
    })
  }), [addOptimistic])
  const beginPost = useCallback((draft: PendingEvidence) => {
    const post: FeedPost = { _id: `pending:${draft.intentId}`, mediaIntentId: draft.intentId,
      author: draft.author, caption: draft.caption, imageUrl: draft.imageUrl,
      createdAt: new Date().toISOString(), verification: 'unverified', isDemo: false, pending: true }
    setPendingPosts((current) => [post, ...current.filter((item) => item._id !== post._id)])
  }, [])
  const settlePost = useCallback((intentId: string) => {
    setPendingPosts((current) => current.filter((post) => post.mediaIntentId !== intentId))
  }, [])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [generation, setGeneration] = useState(0)
  const reload = useCallback(() => { setLoading(true); setError(null); setGeneration((current) => current + 1) }, [])
  const addPost = useCallback((post: Post) => setPosts((current) => prependUnique(current, post)), [])
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    queueMicrotask(async () => {
      if (!active) return
      try {
        const data = feedResponseSchema.parse(await apiJson('/api/v2/posts?limit=20', { signal: controller.signal }))
        if (!active) return
        setPosts((current) => {
          const live = current.filter((post) => !seedIds.has(post._id))
          const ids = new Set(live.map((post) => post._id))
          return [...live, ...data.posts.filter((post) => !ids.has(post._id))]
        })
        setError(null)
      } catch {
        if (active) setError('Không tải được feed từ server. Các bài đang có được giữ lại; bài Demo luôn có nhãn riêng.')
      } finally { if (active) setLoading(false) }
    })
    return () => { active = false; controller.abort() }
  }, [generation])
  // A real event may beat the POST response. Hide its matching draft immediately;
  // a later failure removes only the draft, never a server-confirmed post.
  const confirmedRequests = new Set(posts.map(post => post.clientRequestId).filter(Boolean))
  const confirmedIntents = new Set(posts.map((post) => post.mediaIntentId).filter(Boolean))
  const visible: FeedPost[] = [...optimisticDrafts.filter((post) => !confirmedIntents.has(post.mediaIntentId) && !(post.clientRequestId && confirmedRequests.has(post.clientRequestId))), ...posts]
  return { posts: visible, setPosts, addPost, beginPost, settlePost, publishOptimistically, loading, error, reload }
}
