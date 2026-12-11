import { useCallback, useEffect, useState } from 'react'
import { initialFeed } from '../data/demo'
import { apiJson, feedResponseSchema, prependUnique } from '../lib/api'
import type { Post } from '../lib/schemas'

const seeds = initialFeed.success ? initialFeed.data : []
const seedIds = new Set(seeds.map((post) => post._id))
export function useFeed() {
  const [posts, setPosts] = useState<Post[]>(seeds)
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
  return { posts, setPosts, addPost, loading, error, reload }
}
