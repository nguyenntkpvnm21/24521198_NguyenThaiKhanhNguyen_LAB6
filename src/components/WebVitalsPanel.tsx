import { useSyncExternalStore } from 'react'
import { formatVital, vitalsStore, type VitalName } from '../lib/vitals'
export function WebVitalsPanel() {
  const values = useSyncExternalStore(vitalsStore.subscribe, vitalsStore.getSnapshot)
  return <details className="vitals-panel"><summary>Chỉ số trải nghiệm · phiên trình duyệt hiện tại</summary>
    <p>Số đo của lần mở trang này; không phải thống kê người dùng production. INP cần tương tác. CLS không có đơn vị thời gian.</p>
    <dl className="vitals-values">{(['LCP', 'INP', 'CLS'] as VitalName[]).map(name => <div key={name}><dt>{name}</dt><dd data-vital={name} data-value={values[name] ?? ''}>{formatVital(name, values[name])}</dd></div>)}</dl>
  </details>
}
