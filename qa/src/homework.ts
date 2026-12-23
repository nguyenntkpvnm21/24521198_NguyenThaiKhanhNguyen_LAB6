import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir, access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { MockLanguageModelV4 } from 'ai/test'
import { ROOT } from './config.js'
import { connectHomework, auditSchema } from './mcp.js'
import { routeOutputSchema } from '../../mcp/dist/route-audit.js'
import { patchOutputSchema } from '../../mcp/dist/hw2.js'
import { makeHomeworkFixture } from './hw2-fixture.js'
import { runQa, type Decision } from './agent.js'
import type { Proposal } from './patch.js'

function model(proposal: Proposal, url: string, loop = false) {
  let step = 0
  return new MockLanguageModelV4({ doGenerate: async () => {
    const index = step++
    const name = index === 0 ? 'scan_env_secrets' : index === 1 ? 'audit_wcag_route' : loop ? 'scan_env_secrets' : index === 2 ? 'propose_a11y_patch' : undefined
    return { content: name ? [{ type: 'tool-call' as const, toolCallId: crypto.randomUUID(), toolName: name, input: JSON.stringify(name === 'propose_a11y_patch' ? proposal : name === 'audit_wcag_route' ? { url } : { maxFindings: 100 }) }] : [{ type: 'text' as const, text: 'Scripted orchestration only; not model inference or autonomous repair.' }], finishReason: { unified: name ? 'tool-calls' as const : 'stop' as const, raw: undefined }, usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } }, warnings: [] }
  } })
}
const fixture = await makeHomeworkFixture()
const evidence: Record<string, unknown> = { date: new Date().toISOString(), model: 'AI SDK 7.1.5 MockLanguageModelV4; scripted test double, no real inference', transport: 'Official MCP 2.5.0 stdio, pinned 2026-07-28 input_required approval; real Playwright Chromium', sourceBaseline: '08d97985b10e3412f0aef2e3778a3631550863fe' }
let succeeded = false
try {
  if (!process.argv.includes('--acceptance')) {
    console.log('HW2 DEMO: model is a scripted mock; MCP stdio and Chromium are real. Only an isolated fixture can be patched.')
    const result = await runQa({ model: model(fixture.proposal, fixture.origin + '/bad'), connect: signal => connectHomework(signal, fixture.origin), homework: { url: fixture.origin + '/bad' }, prompt: 'Audit this temporary fixture and propose its one allowed button-label patch.', decide: async (review, signal): Promise<Decision> => {
      console.log(`REVIEW ${review.proposal.path}\n${review.proposal.diff}\nREVIEWED_DIGEST ${review.digest}`)
      if (!stdin.isTTY) return { decision: 'pending' }
      const terminal = createInterface({ input: stdin, output: stdout })
      try {
        const answer = (await terminal.question('Type approve <digest>, reject, cancel, or pending; no answer never approves: ', { signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) })).trim()
        return answer === 'approve ' + review.digest ? { decision: 'approve', digest: review.digest } : { decision: answer === 'reject' ? 'reject' : answer === 'cancel' ? 'cancel' : 'pending' }
      } catch { return { decision: 'pending' } } finally { terminal.close() }
    } })
    console.log(JSON.stringify(result)); assert(result.cleanup.closed)
  } else {
    const bridge = await connectHomework(undefined, fixture.origin)
    try {
      const listing = await bridge.client.listTools()
      assert.deepEqual(listing.tools.map(t => t.name), ['scan_env_secrets', 'audit_wcag_route', 'propose_a11y_patch'])
      assert(listing.tools.every(t => t.inputSchema && t.outputSchema))
      evidence.tools = listing.tools.map(t => ({ name: t.name, readOnlyHint: t.annotations?.readOnlyHint, schemas: true }))
      const scan = auditSchema.parse((await bridge.call('scan_env_secrets', { maxFindings: 100 })).structuredContent)
      assert(scan.ok && scan.findings.some(f => f.path.endsWith('/Leak.ts') && f.code === 'AST_HARDCODED_CREDENTIAL'))
      assert(!JSON.stringify(scan).includes(fixture.synthetic)); evidence.scanner = { syntheticDetected: true, astDetected: true, valuesRedacted: true }
      const invalid = routeOutputSchema.parse((await bridge.call('audit_wcag_route', { url: fixture.origin + '/bad' })).structuredContent)
      const valid = routeOutputSchema.parse((await bridge.call('audit_wcag_route', { url: fixture.origin + '/good' })).structuredContent)
      assert(invalid.ok && invalid.violationCount === 3 && valid.ok && valid.violationCount === 0)
      assert(invalid.snapshot.captured && valid.snapshot.captured && invalid.cleanup.browserClosed && valid.cleanup.browserClosed)
      const redirect = await bridge.call('audit_wcag_route', { url: fixture.origin + '/redirect' })
      const timeout = await bridge.call('audit_wcag_route', { url: fixture.origin + '/hang', timeoutMs: 1500 })
      assert(redirect.isError && timeout.isError)
      assert(routeOutputSchema.parse(timeout.structuredContent).cleanup.browserClosed)
      const recovered = await bridge.call('audit_wcag_route', { url: fixture.origin + '/good' }); assert(!recovered.isError)
      evidence.browser = { invalidFixture: invalid, validFixture: valid, externalRedirectBlocked: true, timeoutCleaned: true, recovered: true }
    } finally { await bridge.close() }
    const direct = []
    for (const decision of ['pending', 'reject', 'cancel', 'approve'] as const) {
      await writeFile(resolve(ROOT, fixture.path), fixture.before)
      let displayed = false
      const client = await connectHomework(undefined, fixture.origin, async (message, digest) => { displayed = message.includes(fixture.proposal.diff) && message.includes(digest); assert.equal(await readFile(resolve(ROOT, fixture.path), 'utf8'), fixture.before); return decision })
      try {
        const output = patchOutputSchema.parse((await client.call('propose_a11y_patch', fixture.proposal)).structuredContent)
        assert(displayed && output.ok && output.targetWrites === (decision === 'approve' ? 1 : 0))
        assert.equal(await readFile(resolve(ROOT, fixture.path), 'utf8'), decision === 'approve' ? fixture.after : fixture.before)
        direct.push({ decision, ...output, exactExpectedBytes: true, reviewedBeforeWrite: displayed })
      } finally { await client.close() }
    }
    evidence.mcpApproval = direct
    const agent = []
    for (const decision of ['pending', 'reject', 'cancel', 'approve'] as const) {
      await writeFile(resolve(ROOT, fixture.path), fixture.before)
      const result = await runQa({ model: model(fixture.proposal, fixture.origin + '/bad'), connect: signal => connectHomework(signal, fixture.origin), homework: { url: fixture.origin + '/bad' }, prompt: 'Run the three HW2 tools against this generated fixture only.', decide: async review => { assert.equal(await readFile(resolve(ROOT, fixture.path), 'utf8'), fixture.before); assert.equal(review.proposal.diff, fixture.proposal.diff); return decision === 'approve' ? { decision, digest: review.digest } : { decision } } })
      assert.equal(result.targetWrites, decision === 'approve' ? 1 : 0)
      assert.equal(await readFile(resolve(ROOT, fixture.path), 'utf8'), decision === 'approve' ? fixture.after : fixture.before)
      assert(result.cleanup.closed && result.toolErrors === 0 && result.steps <= 15)
      assert.equal(result.mcpToolsCalled.length, decision === 'approve' ? 3 : 2)
      agent.push({ decision, status: result.status, steps: result.steps, targetWrites: result.targetWrites, toolsCalled: result.mcpToolsCalled, exactExpectedBytes: true, cleanup: result.cleanup })
    }
    evidence.agentApproval = agent
    const limited = await runQa({ model: model(fixture.proposal, fixture.origin + '/good', true), connect: signal => connectHomework(signal, fixture.origin), homework: { url: fixture.origin + '/good' }, prompt: 'Scripted loop-limit fixture only.', decide: async () => ({ decision: 'pending' }) })
    assert(limited.status === 'step-limit' && limited.steps === 15 && limited.targetWrites === 0 && limited.cleanup.closed)
    evidence.agentLimit = { status: limited.status, steps: limited.steps, targetWrites: limited.targetWrites, cleanup: limited.cleanup }
    if (process.argv.includes('--ci')) evidence.runningLab6 = { status: 'not-run', reason: 'CI is fixture-only and does not require a configured dev API/web.' }
    else {
      const live = await connectHomework()
      try { const actual = await live.call('audit_wcag_route', { url: 'http://127.0.0.1:5176/' }); evidence.runningLab6 = routeOutputSchema.parse(actual.structuredContent) } finally { await live.close() }
    }
    succeeded = true
  }
} finally {
  await fixture.cleanup()
  if (succeeded) {
    let removed = false; try { await access(fixture.directory) } catch { removed = true }
    assert(removed); evidence.fixtureCleanup = true
    if (!process.argv.includes('--ci')) {
      await mkdir(resolve(ROOT, 'qa/evidence/hw2'), { recursive: true })
      await writeFile(resolve(ROOT, 'qa/evidence/hw2/acceptance.json'), JSON.stringify(evidence, null, 2) + '\n')
    }
    console.log(JSON.stringify(evidence, null, 2))
  }
}
