import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { offlineQueue, type QueuedPost } from '../lib/offline-queue'
import { drainQueue, publishQueued } from '../lib/queue-worker'
import type { Post } from '../lib/schemas'
export function useOfflineQueue(
  ownerUid?: string,
  getToken?: (uid?: string) => Promise<string>,
  onCreated?: (post: Post) => void,
) {
  const [jobs, setJobs] = useState<QueuedPost[]>([]),
    [error, setError] = useState('')
  const current = useRef({ ownerUid, getToken, onCreated })
  useLayoutEffect(() => {
    current.current = { ownerUid, getToken, onCreated }
  }, [ownerUid, getToken, onCreated])
  const busy = useRef(false),
    lifetime = useRef<AbortController | null>(null)
  const refresh = useCallback(async () => {
    const uid = current.current.ownerUid
    if (!uid) return
    try {
      const next = await offlineQueue.list(uid)
      if (current.current.ownerUid === uid) setJobs(next)
    } catch {
      setError('Không đọc được hàng đợi trên thiết bị này.')
    }
  }, [])
  const flush = useCallback(async () => {
    const { ownerUid: uid, getToken: token, onCreated: created } = current.current
    if (!uid || !token || busy.current || !navigator.onLine) return
    busy.current = true
    const request = new AbortController()
    lifetime.current = request
    const run = async () => {
      await drainQueue({
        ownerUid: uid,
        signal: request.signal,
        onCreated: (post) => {
          if (current.current.ownerUid === uid) created?.(post)
        },
        publish: (job, signal) =>
          publishQueued(
            job,
            async (expected) => {
              if (current.current.ownerUid !== expected)
                throw new DOMException('Session changed', 'AbortError')
              const value = await token(expected)
              signal.throwIfAborted()
              return value
            },
            signal,
          ),
      })
    }
    try {
      if (navigator.locks)
        await navigator.locks.request('lab6-outbox:' + uid, { ifAvailable: true }, async (lock) => {
          if (lock && !request.signal.aborted) await run()
        })
      else await run()
    } catch {
      if (!request.signal.aborted) setError('Chưa đồng bộ được hàng đợi. Bạn có thể thử lại.')
    } finally {
      busy.current = false
      await refresh()
    }
  }, [refresh])
  useEffect(() => {
    if (!ownerUid) return
    let active = true
    queueMicrotask(() => {
      if (active) {
        void refresh()
        void flush()
      }
    })
    const online = () => {
      void flush()
    }
    window.addEventListener('online', online)
    return () => {
      active = false
      lifetime.current?.abort()
      window.removeEventListener('online', online)
    }
  }, [ownerUid, refresh, flush])
  const enqueue = async (job: QueuedPost) => {
    await offlineQueue.put(job)
    await refresh()
  }
  const remove = async (id: string) => {
    try {
      await offlineQueue.remove(id)
      await refresh()
    } catch {
      setError('Không xóa được bản lưu trên thiết bị.')
    }
  }
  const retry = async (id: string) => {
    try {
      const job = (await offlineQueue.list(current.current.ownerUid ?? '')).find(
        (item) => item.id === id,
      )
      if (job) {
        await offlineQueue.put({ ...job, status: 'pending', attempts: 0 })
        await flush()
      }
    } catch {
      setError('Chưa thử lại được bản lưu.')
    }
  }
  return { jobs: jobs.filter((job) => job.ownerUid === ownerUid), error, enqueue, remove, retry }
}
