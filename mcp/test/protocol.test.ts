import { writeFile, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { expect, it } from 'vitest'
import { outputSchema } from '../src/scanner.js'

it('calls both tools through a real stdio subprocess with validated output and recoverable errors', async () => {
  const transport = new StdioClientTransport({ command: process.execPath, args: [resolve('dist/main.js'), '--legacy'], stderr: 'pipe' })
  const client = new Client({ name: 'lab6-protocol-check', version: '0.1.0' })
  const protocolErrors: string[] = []
  client.onerror = (error) => protocolErrors.push(error.message)
  await client.connect(transport)
  try {
    const listing = await client.listTools()
    expect(listing.tools.map((tool) => tool.name)).toEqual(['check_env_leaks', 'audit_wcag_buttons'])
    for (const tool of listing.tools) {
      expect(tool.inputSchema).toBeDefined()
      expect(tool.outputSchema).toBeDefined()
      const response = await client.callTool({ name: tool.name, arguments: { maxFindings: 100 } })
      expect(outputSchema.safeParse(response.structuredContent).success).toBe(true)
      expect(response.isError).toBe(false)
    }
    const invalid = await client.callTool({ name: 'check_env_leaks', arguments: { maxFindings: 0, path: '..' } })
    expect(invalid.isError).toBe(true)
    expect(invalid.content.length).toBeGreaterThan(0)
    const temporary = resolve(`.audit-limit-${randomUUID()}.tsx`)
    try {
      await writeFile(temporary, ' '.repeat(256 * 1024 + 1))
      const response = await client.callTool({ name: 'audit_wcag_buttons', arguments: {} })
      expect(response.isError).toBe(true)
      expect(outputSchema.parse(response.structuredContent).error).toContain('SCAN_LIMIT')
    } finally { await unlink(temporary) }
    expect((await client.listTools()).tools).toHaveLength(2)
    expect(protocolErrors).toEqual([])
  } finally { await client.close() }
}, 25_000)
