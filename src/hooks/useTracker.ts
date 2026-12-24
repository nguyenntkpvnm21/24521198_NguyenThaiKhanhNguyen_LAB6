import { useCallback, useEffect, useRef, useState } from 'react'
import { reconcileTracker, trackerDeltaSchema, trackerSchema, type Tracker, type TrackerDelta } from '../../server/tracker-contracts'
export function useTracker() {
  const [tracker, setTracker] = useState<Tracker | null>(null)
  const [status, setStatus] = useState('Đang tải demo tracker…')
  const [generation,setGeneration] = useState(0)
  const reload = useCallback(() => setGeneration(value => value+1), [])
  const pending = useRef<TrackerDelta[] | null>([])
  const receiveDelta = useCallback((input: unknown) => {
    const parsed = trackerDeltaSchema.safeParse(input)
    if (!parsed.success) return
    if (pending.current) { pending.current.push(parsed.data); return }
    setTracker(current => current ? reconcileTracker(current, parsed.data) : null)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    pending.current = []
    let active = true
    const deadline = setTimeout(() => controller.abort(), 10_000)
    void (async () => {
      let baseline: Tracker | null = null
      try {
        const response = await fetch('/api/v2/tracker', { signal: controller.signal })
        if (!response.ok) throw new Error('Tracker unavailable')
        const body: unknown = await response.json()
        if (!body || typeof body !== 'object' || !('tracker' in body)) throw new Error('Invalid tracker response')
        baseline = body.tracker === null ? null : trackerSchema.parse(body.tracker)
        if (active) setStatus(baseline ? 'Dữ liệu demo từ API' : 'Demo chưa được seed trên server.')
      } catch { if (active) setStatus('Chưa tải được demo tracker. Các chức năng khác vẫn dùng được.') }
      finally {
        clearTimeout(deadline)
        if (active) {
          for (const delta of pending.current ?? []) { if (baseline) baseline = reconcileTracker(baseline, delta) }
          pending.current = null
          setTracker(baseline)
        }
      }
    })()
    return () => { active = false; controller.abort(); clearTimeout(deadline) }
  }, [generation])
  return { tracker, status, receiveDelta, reload }
}
