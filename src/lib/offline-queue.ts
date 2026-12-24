export interface QueuedPost {
  id: string
  ownerUid: string
  caption: string
  file: Blob
  fileName: string
  clientContentHash: string
  intentId?: string
  createdAt: number
  attempts: number
  status: 'pending' | 'failed'
}
const database = 'lab6-evidence-outbox-v1'
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('jobs', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(Error('LOCAL_QUEUE_UNAVAILABLE'))
    request.onblocked = () => reject(Error('LOCAL_QUEUE_BLOCKED'))
  })
}
async function store<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, done: (value: T) => void) => void,
): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('jobs', mode)
      let result: T
      transaction.oncomplete = () => resolve(result)
      transaction.onerror = transaction.onabort = () =>
        reject(Error('LOCAL_QUEUE_TRANSACTION_FAILED'))
      try {
        run(transaction.objectStore('jobs'), (value) => {
          result = value
        })
      } catch {
        transaction.abort()
      }
    })
  } finally {
    db.close()
  }
}
export const offlineQueue = {
  list(ownerUid: string) {
    return store<QueuedPost[]>('readwrite', (object, done) => {
      const request = object.getAll()
      request.onsuccess = () => {
        const own = (request.result as QueuedPost[]).filter((job) => job.ownerUid === ownerUid)
        for (const job of own) if (Date.now() - job.createdAt > 7 * 86400_000) object.delete(job.id)
        done(
          own
            .filter((job) => Date.now() - job.createdAt <= 7 * 86400_000)
            .sort((a, b) => a.createdAt - b.createdAt),
        )
      }
    })
  },
  put(job: QueuedPost) {
    return store<void>('readwrite', (object, done) => {
      const request = object.getAll()
      request.onsuccess = () => {
        const others = (request.result as QueuedPost[]).filter((item) => item.id !== job.id)
        if (
          others.length >= 5 ||
          others.reduce((n, item) => n + item.file.size, job.file.size) > 25 * 1024 * 1024 ||
          job.file.size > 5 * 1024 * 1024 ||
          Date.now() - job.createdAt > 7 * 86400_000
        ) {
          object.transaction.abort()
          return
        }
        object.put(job)
        done(undefined)
      }
    })
  },
  remove(id: string) {
    return store<void>('readwrite', (object, done) => {
      object.delete(id)
      done(undefined)
    })
  },
}
export async function contentHash(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
