import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { MockLanguageModelV4 } from 'ai/test'
import { expect, it, vi } from 'vitest'
import { ROOT } from '../src/config.js'
import { runQa } from '../src/agent.js'
import { makeHomeworkFixture } from '../src/hw2-fixture.js'
import { applyReviewedPatch, fingerprint } from '../src/patch.js'
import { reply } from './model.js'

it('keeps native SDK approval ahead of the mutating MCP call in HW2 (MCP/model doubles)', async () => {
  const f = await makeHomeworkFixture()
  try {
    for (const decision of ['pending', 'reject', 'cancel', 'approve'] as const) {
      await writeFile(resolve(ROOT, f.path), f.before)
      const call = vi.fn(async (name: string) => {
        const data = name === 'scan_env_secrets' ? { ok: true, complete: true, scannedFiles: 1, skippedFiles: 0, findings: [], limitations: ['MCP double'], error: null } : name === 'audit_wcag_route' ? { ok: true, route: f.origin, violationCount: 0, violations: [], snapshot: { captured: true, bytes: 1, sha256: null }, cleanup: { pageClosed: true, browserClosed: true }, limitations: ['Browser double'], error: null } : { ok: true, status: 'applied', targetWrites: 1, path: f.path, reviewedDigest: fingerprint(f.proposal), error: null }
        if (name === 'propose_a11y_patch') await applyReviewedPatch(ROOT, f.proposal, fingerprint(f.proposal))
        return { content: [], isError: false, structuredContent: data }
      })
      const close = vi.fn(async () => {})
      const result = await runQa({ model: new MockLanguageModelV4({ doGenerate: [reply('scan_env_secrets'), reply('audit_wcag_route', { url: f.origin + '/bad' }), reply('propose_a11y_patch', f.proposal), reply()] }), connect: async () => ({ call, close, approve: vi.fn() }), homework: { url: f.origin + '/bad' }, prompt: 'Explicit HW2 doubles.', decide: async review => {
        expect(call.mock.calls.map(row => row[0])).toEqual(['scan_env_secrets', 'audit_wcag_route'])
        expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(f.before)
        return decision === 'approve' ? { decision, digest: review.digest } : { decision }
      } })
      expect(result.targetWrites).toBe(decision === 'approve' ? 1 : 0)
      expect(call.mock.calls.map(row => row[0])).toEqual(decision === 'approve' ? ['scan_env_secrets', 'audit_wcag_route', 'propose_a11y_patch'] : ['scan_env_secrets', 'audit_wcag_route'])
      expect(close).toHaveBeenCalledOnce(); expect(result.cleanup.closed).toBe(true)
    }
  } finally { await f.cleanup() }
})
