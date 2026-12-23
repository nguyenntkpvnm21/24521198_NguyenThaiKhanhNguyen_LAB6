import { expect, it } from 'vitest'
import { monitoringOptions, sanitizeError, sanitizeSpan } from './monitoring'
import { formatVital, recordVital, vitalsStore } from './vitals'
it('disables delivery without a valid DSN; tracing does not propagate to auth/API requests', () => {
  expect(monitoringOptions(undefined)).toBeNull(); expect(monitoringOptions('invalid')).toBeNull()
  const options = monitoringOptions('https://public@example.invalid/1')!
  expect(options.tracePropagationTargets).toEqual([]); expect(options.dataCollection?.httpHeaders).toBe(false)
  expect(options.dataCollection?.httpBodies).toEqual([]); expect(options.defaultIntegrations).toBe(false)
})
it('redacts synthetic sensitive content from error events and streamed spans', () => {
  const marker = 'SYNTHETIC_PRIVATE_VALUE'
  const event = sanitizeError({ type: undefined, request: { headers: { Authorization: marker }, data: marker, url: `https://example.invalid/?password=${marker}` },
    user: { email: marker }, extra: { password: marker }, breadcrumbs: [{ message: marker }],
    exception: { values: [{ type: marker, value: marker, stacktrace: { frames: [{ filename: `https://example.invalid/assets/app.js?token=${marker}`, vars: { password: marker }, lineno: 5 }] } }] } })
  expect(JSON.stringify(event)).not.toContain(marker)
  expect(event.exception?.values?.[0]?.stacktrace?.frames?.[0]?.lineno).toBe(5)
  const span = sanitizeSpan({ trace_id: 'a'.repeat(32), span_id: 'b'.repeat(16), name: marker, status: 'ok', is_segment: true,
    start_timestamp: 1, end_timestamp: 2, attributes: { 'http.request.header.authorization': marker, 'browser.web_vital.lcp.value': 123, 'browser.web_vital.cls.value': 0.01, 'sentry.op': 'ui.webvital.lcp' }, links: [] })
  expect(JSON.stringify(span)).not.toContain(marker); expect(span.attributes['browser.web_vital.lcp.value']).toBe(123)
  expect(span.attributes['browser.web_vital.cls.value']).toBe(0.01)
  expect(span.attributes['sentry.op']).toBe('ui.webvital.lcp')
  const verification = sanitizeError({ type: undefined, exception: { values: [{ value: 'HW3 Sentry production verification' }] } })
  expect(verification.exception?.values?.[0]?.value).toBe('HW3 Sentry production verification')
  expect(verification.tags).toEqual({ qa_scope: 'HW3', synthetic: 'true' })
  const lookalike = sanitizeError({ type: undefined, tags: { unsafe: marker }, exception: { values: [{ value: `HW3 Sentry production verification ${marker}` }] } })
  expect(lookalike.tags).toBeUndefined()
  expect(JSON.stringify(lookalike)).not.toContain(marker)

})
it('keeps missing INP unknown and distinguishes CLS from milliseconds', () => {
  expect(vitalsStore.getSnapshot().INP).toBeNull(); expect(formatVital('INP', null)).toContain('Chưa có')
  recordVital({ name: 'CLS', value: 0.0123 }); recordVital({ name: 'LCP', value: 123.4 })
  expect(formatVital('CLS', vitalsStore.getSnapshot().CLS)).toBe('0.0123')
  expect(formatVital('LCP', vitalsStore.getSnapshot().LCP)).toBe('123.4 ms')
  recordVital({ name: 'INP', value: Number.NaN }); expect(vitalsStore.getSnapshot().INP).toBeNull()
})
