import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { MockLanguageModelV4 } from 'ai/test'
import { ROOT } from './config.js'
import { connectAudit, auditSchema } from './mcp.js'
import { makeFixture } from './fixture.js'
import { runQa } from './agent.js'
import type { Proposal } from './patch.js'

// Scripted model is used only to exercise the actual SDK approval state machine.
function model(proposal: Proposal) {
  let step = 0
  return new MockLanguageModelV4({ doGenerate: async () => {
    const name = ['check_env_leaks', 'audit_wcag_buttons', 'apply_reviewed_patch'][step++]
    return {
      content: name ? [{ type: 'tool-call' as const, toolCallId: crypto.randomUUID(), toolName: name, input: JSON.stringify(name === 'apply_reviewed_patch' ? proposal : {}) }] : [{ type: 'text' as const, text: 'Scripted acceptance only; not live model reasoning.' }],
      finishReason: { unified: name ? 'tool-calls' as const : 'stop' as const, raw: undefined },
      usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } }, warnings: [],
    }
  } })
}
const fixture = await makeFixture()
const evidence: Record<string, unknown> = { date: '2026-12-13', transport: 'official MCP client -> stdio child process -> existing Lab 6 MCP server', model: 'AI SDK MockLanguageModelV4, scripted test double', liveModelVerified: false }
try {
  const bridge = await connectAudit()
  try {
    const tools = await bridge.client.listTools()
    evidence.advertisedOutputSchemas = tools.tools.every(t => Boolean(t.outputSchema))
    const leakResult = await bridge.call('check_env_leaks', { maxFindings: 100 })
    const wcagResult = await bridge.call('audit_wcag_buttons', { maxFindings: 100 })
    const leaks = auditSchema.parse(leakResult.structuredContent)
    const wcag = auditSchema.parse(wcagResult.structuredContent)
    const leakDetected = leaks.findings.some(f => f.path.endsWith('/Leak.ts') && f.path.includes('/runtime-'))
    const codes = wcag.findings.filter(f => f.path === fixture.path).map(f => f.code)
    if (!leakDetected || !codes.includes('CLICKABLE_DIV') || !codes.includes('BUTTON_WITHOUT_NAME')) throw new Error('FIXTURE_NOT_DETECTED')
    let recoverableInputError = false
    try { const invalid = await bridge.call('audit_wcag_buttons', { maxFindings: 0 }); recoverableInputError = invalid.isError === true }
    catch { recoverableInputError = true }
    const limited = await bridge.call('audit_wcag_buttons', { maxFindings: 1 })
    const limitedData = auditSchema.parse(limited.structuredContent)
    if (!limited.isError || limitedData.ok) throw new Error('LIMIT_ERROR_NOT_EXPOSED')
    const recovered = auditSchema.parse((await bridge.call('audit_wcag_buttons', { maxFindings: 100 })).structuredContent)
    if (!recovered.ok) throw new Error('RECOVERY_FAILED')
    evidence.scanners = { syntheticCredentialDetected: leakDetected, componentCodes: codes, structuredContentMatchesSchema: true, invalidInputRejected: recoverableInputError, recoverableLimitIsError: limited.isError, subsequentCallSucceeded: recovered.ok }
  } finally { await bridge.close() }
  const approvals = []
  for (const decision of ['pending', 'reject', 'cancel', 'approve'] as const) {
    const before = await readFile(resolve(ROOT, fixture.path), 'utf8')
    const result = await runQa({ model: model(fixture.proposal), connect: connectAudit, prompt: 'Audit this temporary fixture and propose its scripted patch.', decide: async review => decision === 'approve' ? { decision, digest: review.digest } : { decision } })
    const after = await readFile(resolve(ROOT, fixture.path), 'utf8')
    const exact = decision === 'approve' ? after === fixture.after && result.targetWrites === 1 : after === before && result.targetWrites === 0
    if (!result.cleanup.closed || !exact || result.mcpToolsCalled.length !== 2 || ['failed','step-limit','timeout-or-cancelled'].includes(result.status)) throw new Error('APPROVAL_ACCEPTANCE_FAILED')
    approvals.push({ decision, status: result.status, targetWrites: result.targetWrites, expectedBytes: exact, steps: result.steps, realMcpTools: result.mcpToolsCalled, connectionClosed: result.cleanup.closed })
  }
  evidence.approval = approvals
  evidence.fixtureCleanup = true
  await mkdir(resolve(ROOT, 'qa/evidence'), { recursive: true })
  await writeFile(resolve(ROOT, 'qa/evidence/sprint3-acceptance.json'), JSON.stringify(evidence, null, 2) + '\n')
  console.log(JSON.stringify(evidence, null, 2))
} finally { await fixture.cleanup() }