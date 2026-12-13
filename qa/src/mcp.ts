import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { z } from 'zod'
import { ROOT } from './config.js'

export const auditSchema = z.object({ ok: z.boolean(), complete: z.boolean(), scannedFiles: z.number().int().nonnegative(), skippedFiles: z.number().int().nonnegative(), findings: z.array(z.object({ path: z.string(), line: z.number().int().positive(), column: z.number().int().positive(), code: z.string(), message: z.string() })), limitations: z.array(z.string()), error: z.string().nullable() })
export interface Bridge {
  call(name: string, input: Record<string, unknown>, signal?: AbortSignal): Promise<{ isError?: boolean; structuredContent?: unknown; content: unknown[] }>
  close(): Promise<void>
}
export async function connectMcp(script: string, args: string[] = [], cwd = ROOT, signal?: AbortSignal): Promise<Bridge & { client: Client }> {
  const transport = new StdioClientTransport({ command: process.execPath, args: [script, ...args], cwd, stderr: 'pipe' })
  transport.stderr?.on('data', () => { /* Never forward raw child diagnostics or credentials. */ })
  const client = new Client({ name: 'lab6-qa-client', version: '0.1.0' })
  try { await client.connect(transport, { timeout: 20_000, signal }); await client.listTools() }
  catch { await transport.close(); throw new Error('MCP_CONNECTION_FAILED') }
  return {
    client,
    async call(name, input, signal) { return await client.callTool({ name, arguments: input }, { timeout: 30_000, signal }) },
    async close() { try { await client.close() } finally { await transport.close() } },
  }
}
export const connectAudit = (signal?: AbortSignal) => connectMcp(ROOT + '/mcp/dist/main.js', [], ROOT, signal)
