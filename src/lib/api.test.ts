import { afterEach, expect, it, vi } from 'vitest'
import { prependUnique, uploadBinary } from './api'
import type { Post } from './schemas'

afterEach(() => vi.unstubAllGlobals())
it('deduplicates API create-response and realtime delta regardless of arrival order', () => {
  const post: Post = { _id: 'db-post', author: 'Demo', caption: 'Context', createdAt: '2026-12-11T00:00:00Z', verification: 'unverified', isDemo: false }
  const first = prependUnique([], post)
  expect(prependUnique(first, { ...post })).toBe(first)
  expect(prependUnique(first, { ...post, _id: 'second' }).map((item) => item._id)).toEqual(['second', 'db-post'])
})
it('reports measured XHR progress and rejects HTTP failure without setting multipart headers', async () => {
  const instances: FakeXhr[] = []
  class FakeXhr {
    status = 500
    responseText = '{}'
    timeout = 0
    upload = { onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null }
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    onabort: (() => void) | null = null
    ontimeout: (() => void) | null = null
    open = vi.fn()
    send = vi.fn()
    setRequestHeader = vi.fn()
    abort() { this.onabort?.() }
    constructor() { instances.push(this) }
  }
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  const progress = vi.fn()
  const pending = uploadBinary('https://api.cloudinary.com/v1_1/demo/image/upload', { public_id: 'lab6/fixture' }, new File(['x'], 'demo.png', { type: 'image/png' }), progress, new AbortController().signal)
  const instance = instances[0]!
  instance.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 })
  expect(progress).toHaveBeenCalledWith(25)
  expect(instance.setRequestHeader).not.toHaveBeenCalled()
  expect(instance.send).toHaveBeenCalledWith(expect.any(FormData))
  instance.onload?.()
  await expect(pending).rejects.toThrow('Provider từ chối upload ảnh')
})
