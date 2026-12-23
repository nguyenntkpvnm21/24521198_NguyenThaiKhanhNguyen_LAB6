import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { z } from 'zod'
import { ROOT } from './config.js'

export const auditSchema = z.object({ ok: z.boolean(), complete: z.boolean(), scannedFiles: z.number().int().nonnegative(), skippedFiles: z.number().int().nonnegative(), findings: z.array(z.object({ path: z.string(), line: z.number().int().positive(), column: z.number().int().positive(), code: z.string(), message: z.string() })), limitations: z.array(z.string()), error: z.string().nullable() })
export interface Bridge {
  call(name: string, input: Record<string, unknown>, signal?: AbortSignal): Promise<{ isError?: boolean; structuredContent?: unknown; content: unknown[] }>
  approve?(digest: string): void
  close(): Promise<void>
}
export async function connectMcp(script: string, args: string[] = [], cwd = ROOT, signal?: AbortSignal, homework = false, origin?: string, decide?: (message: string, digest: string) => Promise<'approve' | 'pending' | 'reject' | 'cancel'>): Promise<Bridge & { client: Client }> {
  const transport = new StdioClientTransport({ command: process.execPath, args: [script, ...args], cwd, stderr: 'pipe', ...(homework ? { env: { ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string')), ...(origin ? { LAB6_AUDIT_ORIGIN: origin } : {}) } } : {}) })
  transport.stderr?.on('data', () => { /* Never forward raw child diagnostics or credentials. */ })
  const grants = new Set<string>()
  const client = new Client({ name: 'lab6-qa-client', version: '0.1.0' }, homework ? { capabilities: { elicitation: { form: {} } }, versionNegotiation: { mode: { pin: '2026-07-28' } } } : {})
  if (homework) client.setRequestHandler('elicitation/create', async request => {
    if (request.params.mode === 'url') return { action: 'cancel' }
    const digest = request.params.message.match(/REVIEWED_DIGEST ([a-f0-9]{64})/)?.[1] || ''
    const decision = decide ? await decide(request.params.message, digest) : grants.delete(digest) ? 'approve' : 'pending'
    if (decision === 'reject') return { action: 'decline' }
    if (decision === 'cancel') return { action: 'cancel' }
    return { action: 'accept', content: { decision, digest } }
  })
  try { await client.connect(transport, { timeout: 20_000, signal }); await client.listTools() }
  catch { await transport.close(); throw new Error('MCP_CONNECTION_FAILED') }
  return {
    client,
    approve(digest) { grants.add(digest) },
    async call(name, input, signal) { return await client.callTool({ name, arguments: input }, { timeout: 30_000, signal }) },
    async close() { try { await client.close() } finally { await transport.close() } },
  }
}
export const connectAudit = (signal?: AbortSignal) => connectMcp(ROOT + '/mcp/dist/main.js', ['--legacy'], ROOT, signal)

export const connectHomework = (signal?: AbortSignal, origin?: string, decide?: (message: string, digest: string) => Promise<'approve' | 'pending' | 'reject' | 'cancel'>) => connectMcp(ROOT + '/mcp/dist/main.js', [], ROOT, signal, true, origin, decide)
