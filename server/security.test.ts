import express from 'express'
import request from 'supertest'
import { expect, it } from 'vitest'
import { allowedOrigins, contentSecurityPolicy, originGuard, securityHeaders } from './security.js'
it('enforces strict production CSP and TLS-only preload headers without unsafe script directives', async () => {
  const app = express()
  app.set('trust proxy', 1)
  app.use(securityHeaders(true))
  app.get('/', (_req, res) => res.send('safe'))
  const secure = await request(app).get('/').set('X-Forwarded-Proto', 'https')
  expect(secure.headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(contentSecurityPolicy).not.toMatch(/unsafe-inline|unsafe-eval/)
  expect(secure.headers['strict-transport-security']).toContain('includeSubDomains; preload')
  expect(secure.headers['x-content-type-options']).toBe('nosniff')
  expect((await request(app).get('/')).headers['strict-transport-security']).toBeUndefined()
  const dev = express()
  dev.use(securityHeaders(false))
  dev.get('/', (_req, res) => res.send('dev'))
  expect((await request(dev).get('/')).headers['content-security-policy']).toBeUndefined()
})
it('compares exact origins, rejects null/lookalikes before mutations, permits CLI without Origin', async () => {
  const app = express()
  let writes = 0
  app.use(originGuard(allowedOrigins('https://lab.test,http://127.0.0.1:5176')))
  app.post('/', (_req, res) => {
    writes++
    res.sendStatus(204)
  })
  for (const origin of [
    'null',
    'https://lab.test.evil.test',
    'https://lab.test/',
    'http://lab.test',
  ])
    expect((await request(app).post('/').set('Origin', origin)).status).toBe(403)
  expect(writes).toBe(0)
  expect((await request(app).post('/').set('Origin', 'https://lab.test')).status).toBe(204)
  expect((await request(app).post('/')).status).toBe(204)
  expect(() => allowedOrigins('https://lab.test/path')).toThrow('INVALID_CLIENT_ORIGIN')
})
