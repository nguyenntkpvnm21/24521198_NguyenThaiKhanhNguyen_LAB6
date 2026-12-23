import { afterEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ launch: vi.fn() }))
vi.mock('playwright', () => ({ chromium: { launch: mocks.launch } }))
import { allowedRoute, auditRoute } from '../src/route-audit.js'
afterEach(() => vi.resetAllMocks())
it('restricts routes to the configured loopback origin before starting a browser', async () => {
  const userInfo = new URL('http://127.0.0.1:5176/'); userInfo.username = 'fixture-user'; userInfo.password = 'fixture-pass'
  for (const url of ['https://example.com/', 'http://127.0.0.1:9999/', userInfo.href, 'file:///tmp/page.html', 'http://127.0.0.1:5176/?token=fixture']) expect(() => allowedRoute(url)).toThrow()
  expect(() => allowedRoute('http://127.0.0.1:5176/', 'https://example.com')).toThrow()
  const result = await auditRoute({ url: 'https://example.com/', timeoutMs: 100 })
  expect(result.ok).toBe(false); expect(mocks.launch).not.toHaveBeenCalled()
})
it('closes a launched browser after navigation failure and redacts errors (browser double)', async () => {
  const close = vi.fn(async () => {})
  const page = { setDefaultTimeout: vi.fn(), goto: vi.fn(async () => { throw Error('private fixture diagnostic') }) }
  const context = { route: vi.fn(), routeWebSocket: vi.fn(), newPage: vi.fn(async () => page) }
  mocks.launch.mockResolvedValue({ newContext: async () => context, close, isConnected: () => false })
  const result = await auditRoute({ url: 'http://127.0.0.1:5176/', timeoutMs: 1000 })
  expect(close).toHaveBeenCalledOnce(); expect(result.cleanup.browserClosed).toBe(true)
  expect(result.ok).toBe(false); expect(JSON.stringify(result)).not.toContain('private fixture diagnostic')
})
it('uses a bounded deadline to close and interrupt stuck navigation (browser double)', async () => {
  let reject!: (error: Error) => void
  const close = vi.fn(async () => { reject?.(new Error('fixture browser closed')) })
  const page = { setDefaultTimeout: vi.fn(), goto: vi.fn(() => new Promise((_yes, no) => { reject = no })) }
  const context = { route: vi.fn(), routeWebSocket: vi.fn(), newPage: vi.fn(async () => page) }
  mocks.launch.mockResolvedValue({ newContext: async () => context, close, isConnected: () => false })
  const result = await auditRoute({ url: 'http://127.0.0.1:5176/', timeoutMs: 100 })
  expect(close).toHaveBeenCalled(); expect(result.ok).toBe(false); expect(result.cleanup.browserClosed).toBe(true)
})
