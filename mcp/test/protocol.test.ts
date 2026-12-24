import { cp, mkdir, mkdtemp, writeFile, unlink, realpath, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { resolve, join, relative } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { expect, it } from 'vitest'
import { outputSchema } from '../src/scanner.js'

async function cleanupFixture(base: string, root: string) {
  const target = await realpath(root)
  if (!/^lab6-protocol-[a-zA-Z0-9-]+$/.test(relative(await realpath(base), target)))
    throw Error('UNSAFE_CLEANUP')
  await rm(target, { recursive: true })
}

it('calls both tools through a real stdio subprocess with validated output and recoverable errors', async () => {
  // Negative scanner fixtures must not appear in another concurrent test's root.
  // Copy only our compiled server into an owned Git root; dependency resolution
  // still uses this package's installed SDK. Production full-root gates remain.
  const base = resolve('node_modules/.cache')
  await mkdir(base, { recursive: true })
  const root = await mkdtemp(join(base, 'lab6-protocol-'))
  const transport = new StdioClientTransport({ command: process.execPath, args: [join(root, 'mcp/dist/main.js'), '--legacy'], stderr: 'pipe' })
  const client = new Client({ name: 'lab6-protocol-check', version: '0.1.0' })
  const protocolErrors: string[] = []
  client.onerror = (error) => protocolErrors.push(error.message)
  try {
    await cp(resolve('dist'), join(root, 'mcp/dist'), { recursive: true })
    execFileSync('git', ['init', '--quiet'], { cwd: root, windowsHide: true })
    await writeFile(join(root, 'Component.tsx'), '<button aria-label="Fixture action" />')
    await client.connect(transport)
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
    const temporary = join(root, `.audit-limit-${randomUUID()}.tsx`)
    try {
      await writeFile(temporary, ' '.repeat(256 * 1024 + 1))
      const response = await client.callTool({ name: 'audit_wcag_buttons', arguments: {} })
      expect(response.isError).toBe(true)
      expect(outputSchema.parse(response.structuredContent).error).toContain('SCAN_LIMIT')
    } finally { await unlink(temporary) }
    expect((await client.listTools()).tools).toHaveLength(2)
    expect(protocolErrors).toEqual([])
  } finally {
    await client.close()
    await cleanupFixture(base, root)
  }
}, 25_000)
