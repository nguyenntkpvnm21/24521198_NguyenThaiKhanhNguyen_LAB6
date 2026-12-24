import type { RequestHandler } from 'express'
import { HttpError } from './contracts.js'

export function allowedOrigins(value: string): Set<string> {
  return new Set(
    value.split(',').map((item) => {
      const text = item.trim(),
        url = new URL(text)
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.origin !== text ||
        url.username ||
        url.password
      )
        throw Error('INVALID_CLIENT_ORIGIN')
      return text
    }),
  )
}
export const contentSecurityPolicy = [
  "default-src 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https://res.cloudinary.com blob:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.pusher.com wss://*.pusher.com https://api.cloudinary.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io",
  'frame-src https://*.firebaseapp.com https://accounts.google.com',
  "manifest-src 'self'",
  "worker-src 'self' blob:",
].join('; ')
export function securityHeaders(production: boolean): RequestHandler {
  return (req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
    })
    if (production) {
      res.set('Content-Security-Policy', contentSecurityPolicy + '; upgrade-insecure-requests')
      if (req.secure)
        res.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
    }
    next()
  }
}
export function originGuard(origins: Set<string>): RequestHandler {
  return (req, _res, next) => {
    const origin = req.headers.origin
    if (origin !== undefined && !origins.has(origin))
      throw new HttpError(403, 'Origin is not allowed.', 'ORIGIN_FORBIDDEN')
    next()
  }
}
