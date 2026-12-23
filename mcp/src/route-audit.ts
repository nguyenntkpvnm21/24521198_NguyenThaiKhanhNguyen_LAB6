import { createHash } from 'node:crypto'
import { chromium, type Browser } from 'playwright'
import { z } from 'zod'

export const routeInputSchema = z.object({ url: z.url().max(2048).default('http://127.0.0.1:5176/'), timeoutMs: z.number().int().min(100).max(20000).default(10000) }).strict()
export const routeOutputSchema = z.object({ ok: z.boolean(), route: z.string(), violationCount: z.number().int().nonnegative(), violations: z.array(z.object({ code: z.string(), locator: z.string(), message: z.string() })).max(100), snapshot: z.object({ captured: z.boolean(), bytes: z.number().int().nonnegative(), sha256: z.string().nullable() }), cleanup: z.object({ pageClosed: z.boolean(), browserClosed: z.boolean() }), limitations: z.array(z.string()), error: z.string().nullable() })
export type RouteResult = z.infer<typeof routeOutputSchema>
export function allowedRoute(raw: string, origin = process.env.LAB6_AUDIT_ORIGIN || 'http://127.0.0.1:5176') {
  const url = new URL(raw); const target = new URL(origin)
  if (target.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(target.hostname) || target.username || target.password || target.search || target.hash || target.pathname !== '/') throw Error('AUDIT_ORIGIN_BLOCKED')
  if (url.origin !== target.origin || url.username || url.password || url.search || url.protocol !== 'http:') throw Error('AUDIT_URL_BLOCKED')
  return url
}
export async function auditRoute(raw: z.infer<typeof routeInputSchema>, origin?: string): Promise<RouteResult> {
  const result: RouteResult = { ok: true, route: '', violationCount: 0, violations: [], snapshot: { captured: false, bytes: 0, sha256: null }, cleanup: { pageClosed: false, browserClosed: false }, limitations: ['Partial visible button names, form labels and heading structure only; not full WCAG certification.', 'Isolated signed-out Chromium, no clicks/form submission; external navigation and cross-origin requests blocked.', 'Accessibility snapshot is collected in memory; no input values or page text are returned.'], error: null }
  let browser: Browser | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const input = routeInputSchema.parse(raw); const url = allowedRoute(input.url, origin)
    result.route = url.origin + url.pathname
    const deadline = Date.now() + input.timeoutMs
    const remaining = () => Math.max(1, deadline - Date.now())
    browser = await chromium.launch({ headless: true, executablePath: process.env.LAB6_BROWSER_PATH || undefined, timeout: remaining() })
    timer = setTimeout(() => { void browser?.close().catch(() => {}) }, remaining())
    timer.unref()
    const context = await browser.newContext({ serviceWorkers: 'block' })
    await context.route('**/*', async route => {
      const target = new URL(route.request().url())
      if (target.origin !== url.origin || !['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())) await route.abort('blockedbyclient')
      else await route.continue()
    })
    await context.routeWebSocket('**/*', socket => socket.close())
    const page = await context.newPage()
    page.setDefaultTimeout(remaining())
    const response = await page.goto(url.href, { waitUntil: 'load', timeout: remaining() })
    if (!response?.ok() || new URL(page.url()).origin !== url.origin) throw Error('AUDIT_NAVIGATION_FAILED')
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    const snapshot = await page.locator('body').ariaSnapshot({ timeout: remaining() })
    result.snapshot = { captured: true, bytes: Buffer.byteLength(snapshot), sha256: createHash('sha256').update(snapshot).digest('hex') }
    const location = (element: Element) => {
      const parts: string[] = []
      let current: Element | null = element
      while (current && parts.length < 8) {
        const tag = current.tagName.toLowerCase(); const parent: Element | null = current.parentElement
        const index = parent ? [...parent.children].filter(child => child.tagName === current!.tagName).indexOf(current) + 1 : 1
        parts.unshift(`${tag}:nth-of-type(${index})`); current = parent
      }
      return parts.join(' > ')
    }
    const add = (code: string, locator: string, message: string) => { if (result.violations.length >= 100) throw Error('AUDIT_FINDING_LIMIT'); result.violations.push({ code, locator, message }) }
    const unnamed = page.getByRole('button', { name: '', exact: true })
    for (const button of await unnamed.all()) add('BUTTON_WITHOUT_NAME', await button.evaluate(location), 'Visible button has no computed accessible name.')
    // Role locators use Playwright's computed accessible-name algorithm.
    for (const role of ['textbox', 'searchbox', 'combobox', 'spinbutton', 'checkbox', 'radio', 'slider', 'switch'] as const) {
      for (const control of await page.getByRole(role, { name: '', exact: true }).all()) add('INPUT_WITHOUT_LABEL', await control.evaluate(location), 'Visible form control has no computed accessible name.')
    }
    for (const control of await page.locator('input[type="password"]:visible').all()) {
      const labelled = await control.evaluate((element: HTMLInputElement) => Boolean(element.getAttribute('aria-label')?.trim() || (element.getAttribute('aria-labelledby') || '').split(/\s+/).some(id => document.getElementById(id)?.textContent?.trim()) || [...element.labels || []].some(label => label.textContent?.trim())))
      if (!labelled) add('INPUT_WITHOUT_LABEL', await control.evaluate(location), 'Visible password input has no label; value was not read.')
    }
    for (const heading of await page.getByRole('heading', { name: '', exact: true }).all()) add('EMPTY_HEADING', await heading.evaluate(location), 'Visible heading has no accessible name.')
    let previous = 0; let h1 = 0
    for (const heading of await page.getByRole('heading').all()) {
      const level = await heading.evaluate(element => Number(element.getAttribute('aria-level') || element.tagName.slice(1)))
      if (level === 1) h1++
      if (previous && level > previous + 1) add('HEADING_ORDER', await heading.evaluate(location), 'Heading level skips a level.')
      previous = level
    }
    if (h1 !== 1) add('H1_COUNT', 'body', 'This audit expects one visible level-one heading.')
    result.violationCount = result.violations.length
    await page.close(); result.cleanup.pageClosed = page.isClosed()
  } catch {
    result.ok = false; result.error = 'ROUTE_AUDIT_FAILED_OR_BLOCKED: URL, navigation, browser or deadline unavailable; raw details omitted.'
    result.violationCount = result.violations.length
  } finally {
    if (timer) clearTimeout(timer)
    if (browser) { try { await browser.close(); result.cleanup.browserClosed = !browser.isConnected(); result.cleanup.pageClosed = true } catch { result.ok = false; result.error = 'BROWSER_CLEANUP_FAILED' } }
  }
  return routeOutputSchema.parse(result)
}
