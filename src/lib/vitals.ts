import { onCLS, onINP, onLCP, type Metric } from 'web-vitals'
export type VitalName = 'LCP' | 'INP' | 'CLS'
export type VitalValues = Record<VitalName, number | null>
let snapshot: VitalValues = { LCP: null, INP: null, CLS: null }
let started = false
const listeners = new Set<() => void>()
export function recordVital(metric: Pick<Metric, 'name' | 'value'>) {
  if (!['LCP', 'INP', 'CLS'].includes(metric.name) || !Number.isFinite(metric.value) || metric.value < 0) return
  snapshot = { ...snapshot, [metric.name]: metric.value }
  listeners.forEach(notify => notify())
}
export const vitalsStore = {
  getSnapshot: () => snapshot,
  subscribe(notify: () => void) { listeners.add(notify); return () => { listeners.delete(notify) } },
}
export function startVitals() {
  if (started || !('PerformanceObserver' in globalThis)) return
  started = true
  // reportAllChanges is intentional for this local diagnostic view, not a claim
  // about production percentile/RUM data. INP remains absent until observed.
  onLCP(recordVital, { reportAllChanges: true })
  onCLS(recordVital, { reportAllChanges: true })
  onINP(recordVital, { reportAllChanges: true, durationThreshold: 16 })
}
export function formatVital(name: VitalName, value: number | null) {
  if (value === null) return 'Chưa có dữ liệu'
  return name === 'CLS' ? value.toFixed(4) : `${value.toFixed(1)} ms`
}
