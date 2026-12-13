import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'
import { ROOT, redacted } from './config.js'
import { connectMcp, type Bridge } from './mcp.js'

const url = 'http://127.0.0.1:5176/'
const runtime = resolve(ROOT, 'qa/.runtime')
const evidenceDir = resolve(ROOT, 'qa/evidence')
const profile = resolve(runtime, 'chrome-' + randomUUID())
await mkdir(profile, { recursive: true })
await mkdir(evidenceDir, { recursive: true })
const chrome = process.env.LAB6_BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', 'about:blank'], { windowsHide: true, stdio: 'ignore' })
let childFailed = false
child.on('error', () => { childFailed = true })
let pw: Bridge | undefined
let dev: Bridge | undefined
const textOf = (result: Awaited<ReturnType<Bridge['call']>>) => result.content.map(part => typeof part === 'object' && part && 'type' in part && part.type === 'text' && 'text' in part ? String(part.text) : '').join('\n')
async function invoke(bridge: Bridge, name: string, args: Record<string, unknown>) {
  const result = await bridge.call(name, args)
  if (result.isError) throw new Error('BROWSER_TOOL_ERROR_' + name)
  return redacted(textOf(result))
}
try {
  const health = await fetch('http://127.0.0.1:3006/api/v2/health', { signal: AbortSignal.timeout(5000) })
  if (!health.ok || !(await fetch(url, { signal: AbortSignal.timeout(5000) })).ok) throw new Error('LAB6_NOT_RUNNING')
  let port = ''
  for (let i = 0; i < 100; i++) {
    if (childFailed) throw new Error('CHROME_LAUNCH_FAILED')
    try { port = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]!.trim(); if (/^\d+$/.test(port)) break } catch { /* Wait for this owned profile only. */ }
    await pause(100)
  }
  if (!port) throw new Error('OWNED_CHROME_TIMEOUT')
  const endpoint = 'http://127.0.0.1:' + port
  pw = await connectMcp(resolve(ROOT, 'qa/node_modules/@playwright/mcp/cli.js'), ['--cdp-endpoint', endpoint, '--ignore-roots', '--output-dir', runtime, '--image-responses', 'omit'])
  dev = await connectMcp(resolve(ROOT, 'qa/node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'), ['--browserUrl', endpoint, '--workspace', runtime, '--no-usage-statistics', '--no-performance-crux', '--redactNetworkHeaders', '--backgroundNewPages'])
  await invoke(pw, 'browser_navigate', { url })
  await pause(2000)
  const snapshot = await invoke(pw, 'browser_snapshot', {})
  await writeFile(resolve(evidenceDir, 'playwright-accessibility.txt'), snapshot + '\n')
  const dom = await invoke(pw, 'browser_evaluate', { format: 'json', function: `() => {
    const visible = e => !!(e.getClientRects().length);
    const name = e => e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(/\\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim() || e.textContent?.trim() || e.getAttribute('title') || '';
    return { headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible).map(e => ({level:Number(e.tagName[1]),text:e.textContent?.trim()})), buttons:[...document.querySelectorAll('button')].filter(visible).map(e => ({name:name(e),disabled:e.disabled})), inputs:[...document.querySelectorAll('input,textarea,select')].filter(visible).map(e => ({type:e.type || e.tagName,name:e.getAttribute('aria-label') || [...(e.labels || [])].map(l => l.textContent?.trim()).join(' ') || '',required:e.required})), unnamedVisibleButtons:[...document.querySelectorAll('button')].filter(e => visible(e) && !name(e)).length, unlabeledVisibleInputs:[...document.querySelectorAll('input,textarea,select')].filter(e => visible(e) && !e.getAttribute('aria-label') && !(e.labels?.length) && !e.getAttribute('aria-labelledby')).length };
  }` })
  await writeFile(resolve(evidenceDir, 'playwright-dom-audit.txt'), dom + '\n')
  const pages = await invoke(dev, 'list_pages', {})
  const pageLine = pages.split('\n').find(line => line.includes(url))
  const pageId = Number(pageLine?.match(/^(?:\s*[-*]?\s*)(\d+)[:.\s]/)?.[1])
  if (!Number.isFinite(pageId)) throw new Error('DEVTOOLS_PAGE_ID_NOT_FOUND')
  const tracePath = resolve(runtime, 'performance-trace.json.gz')
  const trace = (await invoke(dev, 'performance_start_trace', { pageId, reload: true, autoStop: true, ignoreCache: true, filePath: tracePath })).split('## Details on call tree')[0]!.trim()
  await writeFile(resolve(evidenceDir, 'devtools-performance.txt'), trace + '\n')
  const consoleResult = await invoke(dev, 'list_console_messages', { pageId, pageSize: 100, includeStackTraces: false })
  const network = await invoke(dev, 'list_network_requests', { pageId, pageSize: 150 })
  await writeFile(resolve(evidenceDir, 'devtools-console.txt'), consoleResult + '\n')
  await writeFile(resolve(evidenceDir, 'devtools-network.txt'), network + '\n')
  const metrics: Record<string, number | null> = { LCP_ms: null, CLS: null, INP_ms: null }
  const lcp = trace.match(/\bLCP:\s*([\d.]+)\s*ms/i)
  const cls = trace.match(/\bCLS:\s*([\d.]+)/i)
  const inp = trace.match(/\bINP:\s*([\d.]+)\s*ms/i)
  if (lcp) metrics.LCP_ms = Number(lcp[1]); if (cls) metrics.CLS = Number(cls[1]); if (inp) metrics.INP_ms = Number(inp[1])
  const summary = { date: '2026-12-13', url, browser: 'owned headless Chrome; isolated throwaway user-data-dir; never attached to user Chrome/profile', transports: ['Playwright MCP 0.0.87 via stdio + CDP', 'Chrome DevTools MCP 1.16.0 via stdio + same CDP'], accessibilitySnapshotCaptured: snapshot.includes('heading') && snapshot.includes('button'), domAuditFile: 'qa/evidence/playwright-dom-audit.txt', traceCaptured: (await stat(tracePath)).size > 0, traceFile: 'qa/.runtime/performance-trace.json.gz (ignored, private raw trace)', metrics, INP_note: metrics.INP_ms === null ? 'Not measured: navigation trace has no qualifying user interaction; no synthetic value supplied.' : 'Measured in this trace.', limitations: 'Development build on this machine, single navigation, signed-out feed only. Snapshot/DOM checks are not full WCAG certification. Raw trace stays ignored; published evidence is redacted.' }
  await writeFile(resolve(evidenceDir, 'browser-summary.json'), JSON.stringify(summary, null, 2) + '\n')
  console.log(JSON.stringify(summary, null, 2))
} catch (error) { console.error(error instanceof Error && /^[A-Z0-9_]+$/.test(error.message) ? error.message : 'BROWSER_MCP_FAILED_DETAILS_REDACTED'); process.exitCode = 1 }
finally {
  try { await dev?.close() } finally { try { await pw?.close() } finally { child.kill() } }
}