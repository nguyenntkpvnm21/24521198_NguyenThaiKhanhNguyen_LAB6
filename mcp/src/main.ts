import { registerHomework } from './hw2.js'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'
import { outputSchema, scan } from './scanner.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const inputSchema = z.object({ maxFindings: z.number().int().min(1).max(100).default(50) }).strict()
serveStdio(() => {
  const server = new McpServer({ name: 'lab6-audit', version: '0.1.0' })
  if (!process.argv.includes('--legacy')) { registerHomework(server, root); return server }
  for (const name of ['check_env_leaks', 'audit_wcag_buttons'] as const) {
    server.registerTool(name, {
      description: name === 'check_env_leaks' ? 'Read-only bounded source/Git audit; reports redacted credential locations and legacy Heroku URLs. Ignored private env contents are never read.' : 'Read-only, limited static JSX audit for clickable divs and unnamed buttons; not WCAG certification.',
      inputSchema, outputSchema, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    }, async ({ maxFindings }) => {
      const result = await scan(root, name, maxFindings)
      return { structuredContent: result, isError: !result.ok, content: [{ type: 'text', text: JSON.stringify(result) }] }
    })
  }
  return server
}, { onerror: () => console.error('Lab 6 MCP transport error; details redacted.') })
