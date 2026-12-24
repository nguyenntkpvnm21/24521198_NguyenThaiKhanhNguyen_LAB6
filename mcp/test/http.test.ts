import { afterEach, expect, it } from 'vitest'
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { mkdtemp, writeFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, relative } from 'node:path'
import { execFileSync } from 'node:child_process'
import { listenReadonly, httpPort } from '../src/http.js'
import { routeOutputSchema } from '../src/route-audit.js'
async function safeCleanup(base: string, root: string) {
  const target = await realpath(root)
  if (!/^lab6-http-fixture-[a-zA-Z0-9]+$/.test(relative(base, target)))
    throw Error('UNSAFE_CLEANUP')
  await rm(target, { recursive: true })
}
afterEach(() => {
  delete process.env.LAB6_AUDIT_ORIGIN
})
it('serves real stateless HTTP MCP with Origin/auth/version guards, read-only tools and browser cleanup', async () => {
  const base = await realpath(tmpdir()),
    root = await mkdtemp(resolve(base, 'lab6-http-fixture-'))
  const preview = createServer((_req, res) => {
    res.setHeader('content-type', 'text/html')
    res.end(
      '<main><h1>Fixture</h1><button></button><input><h3>Skipped</h3></main>',
    )
  })
  await new Promise<void>((resolve) => preview.listen(0, '127.0.0.1', resolve))
  const address = preview.address()
  if (!address || typeof address === 'string') throw Error('FIXTURE_PORT')
  const origin = 'http://127.0.0.1:' + address.port
  process.env.LAB6_AUDIT_ORIGIN = origin
  const token = randomBytes(24).toString('hex')
  let sourceValid = true
  const service = await listenReadonly(
    {
      root,
      origin,
      token,
      auditOrigin: origin,
      sourceSha: 'a'.repeat(40),
      verifySource: () => sourceValid,
      hostnames: ['127.0.0.1'],
    },
    0,
  )
  const url = new URL('http://127.0.0.1:' + httpPort(service.server) + '/mcp'),
    headers = {
      Origin: origin,
      Authorization: 'Bearer ' + token,
      'MCP-Protocol-Version': '2026-07-28',
    }
  const client = new Client(
      { name: 'bonus-http-fixture', version: '1' },
      { versionNegotiation: { mode: { pin: '2026-07-28' } } },
    ),
    transport = new StreamableHTTPClientTransport(url, {
      requestInit: { headers },
    })
  try {
    execFileSync('git', ['init', '--quiet'], { cwd: root })
    await writeFile(resolve(root, 'fixture.ts'), 'export const safe = true')
    for (const [changed, status] of [
      [{ Origin: '' }, 403],
      [{ Authorization: '' }, 401],
      [{ 'MCP-Protocol-Version': 'invalid' }, 400],
    ] as const) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { ...headers, ...changed },
        body: '{}',
      })
      expect(response.status).toBe(status)
    }
    expect((await fetch(url, { headers })).status).toBe(405)
    await client.connect(transport, { timeout: 15000 })
    const listed = await client.listTools()
    expect(listed.tools.map((t) => t.name).sort()).toEqual([
      'audit_wcag_route',
      'scan_env_secrets',
    ])
    expect(listed.tools.every((t) => t.annotations?.readOnlyHint)).toBe(true)
    const scan = await client.callTool(
      { name: 'scan_env_secrets', arguments: { maxFindings: 50 } },
      { timeout: 15000 },
    )
    expect(scan.isError).not.toBe(true)
    expect(scan.structuredContent).toMatchObject({ ok: true })
    const audited = await client.callTool(
      {
        name: 'audit_wcag_route',
        arguments: { url: origin + '/', timeoutMs: 20000 },
      },
      { timeout: 25000 },
    )
    const data = routeOutputSchema.parse(audited.structuredContent)
    expect(data.ok).toBe(true)
    expect(data.violationCount).toBe(3)
    expect(data.cleanup).toEqual({ pageClosed: true, browserClosed: true })
    const defaultAudit = await client.callTool(
      { name: 'audit_wcag_route', arguments: { timeoutMs: 20000 } },
      { timeout: 25000 },
    )
    expect(
      routeOutputSchema.parse(defaultAudit.structuredContent),
    ).toMatchObject({ ok: true, route: origin + '/', violationCount: 3 })
    sourceValid = false
    const health = await fetch(new URL('/health', url))
    expect(health.status).toBe(503)
    expect(await health.json()).toMatchObject({
      sourceVerified: false,
      sourceSha: null,
    })
    expect(
      (await fetch(url, { method: 'POST', headers, body: '{}' })).status,
    ).toBe(409)
    sourceValid = true
    expect((await client.listTools()).tools).toHaveLength(2)
    const initialize = {
      jsonrpc: '2.0',
      id: 71,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        clientInfo: { name: 'legacy-json-fixture', version: '1' },
        capabilities: {},
      },
    }
    const requestHeaders = {
      ...headers,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    }
    // A 2026 declaration without the required method header still fails.
    expect(
      (
        await fetch(url, {
          method: 'POST',
          headers: requestHeaders,
          body: JSON.stringify({
            ...initialize,
            params: { ...initialize.params, protocolVersion: '2026-07-28' },
          }),
        })
      ).status,
    ).toBe(400)
    const legacyHeaders = {
      ...requestHeaders,
      'MCP-Protocol-Version': '2025-11-25',
    }
    const init = await fetch(url, {
      method: 'POST',
      headers: legacyHeaders,
      body: JSON.stringify(initialize),
    })
    expect(init.status).toBe(200)
    expect(init.headers.get('content-type')).toContain('application/json')
    expect((await init.json()).result.protocolVersion).toBe('2025-11-25')
    const legacyList = await fetch(url, {
      method: 'POST',
      headers: legacyHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 72,
        method: 'tools/list',
        params: {},
      }),
    })
    expect(legacyList.status).toBe(200)
    expect(legacyList.headers.get('content-type')).toContain('application/json')
    expect(
      (await legacyList.json()).result.tools
        .map((x: { name: string }) => x.name)
        .sort(),
    ).toEqual(['audit_wcag_route', 'scan_env_secrets'])
  } finally {
    await client.close()
    await transport.close()
    await service.close()
    await new Promise<void>((resolve) => preview.close(() => resolve()))
    await safeCleanup(base, root)
  }
  expect(service.server.listening).toBe(false)
}, 45000)
