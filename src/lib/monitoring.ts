import * as Sentry from '@sentry/react'
import type { ErrorEvent } from '@sentry/react'
type StreamedSpanJSON = Parameters<NonNullable<Sentry.BrowserOptions['beforeSendSpan']>>[0]

const HW3_VERIFICATION = 'HW3 Sentry production verification'

// Construct an allowlisted event rather than trying to enumerate every secret key.
export function sanitizeError(event: ErrorEvent): ErrorEvent {
  return {
    type: undefined, event_id: event.event_id, timestamp: event.timestamp, platform: 'javascript', level: 'error',
    environment: import.meta.env.DEV ? 'local-development' : 'production-build',
    ...(event.exception?.values?.some(value => value.value === HW3_VERIFICATION) ? { tags: { qa_scope: 'HW3', synthetic: 'true' } } : {}),
    exception: { values: (event.exception?.values ?? [{ type: 'Error' }]).slice(0, 3).map(value => ({
      type: 'Error', value: value.value === HW3_VERIFICATION ? HW3_VERIFICATION : 'Lab 6 application error (details redacted)',
      stacktrace: { frames: value.stacktrace?.frames?.slice(-20).map(frame => ({
        filename: frame.filename?.match(/\/assets\/[a-zA-Z0-9_.-]+\.js/)?.[0] ?? '[redacted]',
        lineno: frame.lineno, colno: frame.colno,
      })) },
    })) },
  }
}
export function sanitizeSpan(span: StreamedSpanJSON): StreamedSpanJSON {
  const attributes: StreamedSpanJSON['attributes'] = {}
  // Preserve numeric performance measurements only; never URLs, DOM text, headers,
  // user identity, requests, breadcrumbs or post/auth form contents.
  for (const [key, value] of Object.entries(span.attributes)) {
    if (/^browser\.web_vital\.(lcp|inp|cls)\.value$/.test(key) && typeof value === 'number' && Number.isFinite(value)) attributes[key] = value
  }
  // SDK 11.29 emits browser.web_vital.{name}.value; classification is
  // allowlisted, never a URL, selector or dynamic span description.
  const op = span.attributes['sentry.op']
  if (typeof op === 'string' && ['pageload', 'navigation', 'ui.webvital.lcp', 'ui.webvital.cls', 'ui.interaction.click', 'ui.interaction.press', 'ui.interaction.drag', 'ui.interaction.hover'].includes(op)) attributes['sentry.op'] = op
  return { trace_id: span.trace_id, span_id: span.span_id, parent_span_id: span.parent_span_id,
    name: 'Lab 6 browser operation', start_timestamp: span.start_timestamp, end_timestamp: span.end_timestamp,
    status: span.status, is_segment: span.is_segment, attributes }
}
export function monitoringOptions(dsn: string | undefined): Sentry.BrowserOptions | null {
  if (!dsn) return null
  try { const url = new URL(dsn); if (url.protocol !== 'https:' || !url.username || url.password || !/^\/\d+$/.test(url.pathname)) return null } catch { return null }
  return {
    dsn, environment: import.meta.env.DEV ? 'local-development' : 'production-build',
    defaultIntegrations: false,
    integrations: [Sentry.browserTracingIntegration(), Sentry.globalHandlersIntegration(), Sentry.browserApiErrorsIntegration()],
    tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1, tracePropagationTargets: [],
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
      graphQL: { document: false, variables: false }, genAI: { inputs: false, outputs: false }, mcp: { inputs: false, outputs: false },
      databaseQueryData: false, queues: false, stackFrameVariables: false, frameContextLines: 0 },
    beforeSend: sanitizeError, beforeSendSpan: sanitizeSpan,
    beforeBreadcrumb: () => null,
  }
}
const options = monitoringOptions(import.meta.env.VITE_SENTRY_DSN)
if (options) Sentry.init(options)
export const reactErrorHandler = Sentry.reactErrorHandler
export const AppErrorBoundary = Sentry.ErrorBoundary
