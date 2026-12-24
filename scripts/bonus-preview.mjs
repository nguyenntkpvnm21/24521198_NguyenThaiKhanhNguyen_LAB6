// Credential-free PR preview. Actual Express/Chromium/MCP; demo API adapters only.
import express from 'express'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { createApi } from '../dist-server/app.js'
import { HttpError } from '../dist-server/contracts.js'
import { listenReadonly, httpPort } from '../mcp/dist/http.js'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'),
  require = createRequire(new URL('../mcp/package.json', import.meta.url))
const { Client, StreamableHTTPClientTransport } = require('@modelcontextprotocol/client'),
  { chromium } = require('playwright')
let web, mcp, browser, client
const report = {
  scope:
    'credential-free local/container preview; Express/Chromium/MCP HTTP real; provider API adapters are fixtures; no model',
  result: 'BLOCKED',
  metrics: { LCP: null, INP: null, CLS: null },
  units: { LCP: 'ms', INP: 'ms', CLS: 'unitless' },
}
try {
  const buildDir = resolve(root, 'qa/.runtime/bonus-preview-dist')
  execFileSync(
    process.execPath,
    [resolve(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'ci', '--outDir', buildDir],
    {
      cwd: root,
      env: {
        ...process.env,
        VITE_FIREBASE_API_KEY: '',
        VITE_FIREBASE_PROJECT_ID: '',
        VITE_FIREBASE_APP_ID: '',
        VITE_FIREBASE_AUTH_DOMAIN: '',
        VITE_PUSHER_KEY: '',
        VITE_PUSHER_CLUSTER: '',
        VITE_SENTRY_DSN: '',
      },
      stdio: 'pipe',
      timeout: 60000,
    },
  )
  const wrapper = express()
  wrapper.use(express.json({ limit: '1kb' }))
  wrapper.post('/__qa/metrics', (req, res) => {
    const { name, value } = req.body
    if (
      ['LCP', 'INP', 'CLS'].includes(name) &&
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= 0
    )
      report.metrics[name] = value
    res.sendStatus(204)
  })
  wrapper.get('/__qa/vitals.js', (_req, res) =>
    res.sendFile(fileURLToPath(import.meta.resolve('web-vitals'))),
  )
  const unavailable = () => {
    throw new HttpError(401, 'Preview fixture has no authenticated mutations.', 'UNAUTHORIZED')
  }
  wrapper.use(
    createApi({
      repository: {
        saveIntent: unavailable,
        getIntent: unavailable,
        findPost: unavailable,
        savePost: unavailable,
        listPosts: async () => [],
        tracker: { read: async () => null, write: unavailable },
      },
      media: { sign: unavailable, verify: unavailable },
      verifyToken: unavailable,
      publish: unavailable,
      missing: [],
      production: true,
      clientOrigin: 'http://127.0.0.1:3096',
      staticDirectory: buildDir,
    }),
  )
  web = wrapper.listen(3096, '127.0.0.1')
  await new Promise((resolve, reject) => {
    web.once('listening', resolve)
    web.once('error', reject)
  })
  const origin = 'http://127.0.0.1:3096'
  process.env.LAB6_AUDIT_ORIGIN = origin
  const token = randomBytes(24).toString('hex')
  mcp = await listenReadonly({ root, origin, token, hostnames: ['127.0.0.1'] }, 0)
  client = new Client(
    { name: 'bonus-preview', version: '1' },
    { versionNegotiation: { mode: { pin: '2026-07-28' } } },
  )
  await client.connect(
    new StreamableHTTPClientTransport(
      new URL('http://127.0.0.1:' + httpPort(mcp.server) + '/mcp'),
      {
        requestInit: {
          headers: {
            Origin: origin,
            Authorization: 'Bearer ' + token,
            'MCP-Protocol-Version': '2026-07-28',
          },
        },
      },
    ),
    { timeout: 15000 },
  )
  const audit = await client.callTool(
    { name: 'audit_wcag_route', arguments: { url: origin + '/', timeoutMs: 20000 } },
    { timeout: 25000 },
  )
  report.accessibility = audit.structuredContent
  if (!report.accessibility?.ok) throw Error('PREVIEW_AUDIT_FAILED')
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const session = await page.context().newCDPSession(page)
  let cspErrors = 0
  page.on('console', (message) => {
    if (/Content Security Policy|Refused to (connect|load|execute)/i.test(message.text()))
      cspErrors++
  })
  await page.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', async () => {
      const module = await import('/__qa/vitals.js')
      const send = ({ name, value }) =>
        navigator.sendBeacon(
          '/__qa/metrics',
          new Blob([JSON.stringify({ name, value })], { type: 'application/json' }),
        )
      module.onLCP(send, { reportAllChanges: true })
      module.onINP(send, { reportAllChanges: true, durationThreshold: 16 })
      module.onCLS(send, { reportAllChanges: true })
    })
  })
  await session.send('Tracing.start', {
    categories: 'devtools.timeline,blink.user_timing,loading',
    transferMode: 'ReturnAsStream',
  })
  await page.goto(origin)
  await page.getByRole('heading', { level: 1 }).waitFor()
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  const completed = new Promise((resolve) => session.once('Tracing.tracingComplete', resolve))
  await session.send('Tracing.end')
  const { stream } = await completed
  let trace = ''
  while (true) {
    const part = await session.send('IO.read', { handle: stream, size: 65536 })
    trace += part.data
    if (trace.length > 20000000) throw Error('TRACE_LIMIT')
    if (part.eof) break
  }
  await session.send('IO.close', { handle: stream })
  const tracePath = resolve(root, 'qa/.runtime/bonus-preview-trace.json')
  await mkdir(dirname(tracePath), { recursive: true })
  await writeFile(tracePath, trace)
  report.trace = {
    actualCDP: true,
    bytes: Buffer.byteLength(trace),
    sha256: createHash('sha256').update(trace).digest('hex'),
    raw: 'qa/.runtime/bonus-preview-trace.json (ignored)',
  }
  await page.goto(origin + '/__qa/vitals.js')
  await new Promise((resolve) => setTimeout(resolve, 300))
  report.cspErrors = cspErrors
  if (cspErrors) throw Error('CSP_PREVIEW_FAILURE')
  const { default: lighthouse } = await import('lighthouse')
  const chromeLauncher = await import('chrome-launcher')
  const chrome = await chromeLauncher.launch({
    chromePath: chromium.executablePath(),
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage'],
  })
  try {
    const { lhr } = await lighthouse(origin, {
      port: chrome.port,
      onlyCategories: ['accessibility'],
      logLevel: 'error',
    })
    report.lighthouse = {
      accessibility: lhr.categories.accessibility.score * 100,
      scope: 'controlled local/container preview; not hosted production or full WCAG',
    }
    if (report.lighthouse.accessibility < 95) throw Error('ACCESSIBILITY_BELOW_TARGET')
  } finally {
    await chrome.kill()
  }
  report.sourceSha = process.env.BONUS_REVIEW_HEAD_SHA ?? null
  report.result = report.accessibility.violationCount === 0 ? 'PASS' : 'FAIL'
  report.metricScope =
    'one interacted local/container fixture session, not production RUM; unavailable INP remains null; no performance-improvement certification'
  if (report.result !== 'PASS') process.exitCode = 1
} catch {
  process.exitCode = 1
  console.error('BONUS_PREVIEW_FAILED; raw provider/trace details withheld.')
} finally {
  await client?.close()
  await browser?.close()
  await mcp?.close()
  if (web) await new Promise((resolve) => web.close(resolve))
  const output =
    process.env.BONUS_PREVIEW_EVIDENCE ?? resolve(root, 'qa/evidence/bonus/a3-preview.json')
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report))
}
