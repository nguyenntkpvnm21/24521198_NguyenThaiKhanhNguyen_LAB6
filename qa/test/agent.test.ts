import { describe, it, expect, vi } from 'vitest'
import { readFile, writeFile, symlink, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { MockLanguageModelV4 } from 'ai/test'
import { runQa } from '../src/agent.js'
import { ROOT, modelConfiguration } from '../src/config.js'
import { makeFixture } from '../src/fixture.js'
import { reviewPatch, applyReviewedPatch, fingerprint, sourceFile } from '../src/patch.js'
import { reply, scripted } from './model.js'
import type { Bridge } from '../src/mcp.js'
const data = { ok: true, complete: true, scannedFiles: 1, skippedFiles: 0, findings: [], limitations: [], error: null }
function bridge() { return { call: vi.fn<Bridge["call"]>(async () => ({ content: [], structuredContent: data })), close: vi.fn(async () => {}) } }

describe('real SDK loop with explicitly scripted model and MCP doubles', () => {
  it.each(['pending','reject','cancel'] as const)('%s never writes the target; closes MCP', async decision => {
    const f = await makeFixture(); const b = bridge()
    try {
      const result = await runQa({ model: scripted(f.proposal), connect: async () => b, prompt: 'QA fixture', decide: async () => ({ decision }) })
      expect(result.status).toBe(decision === 'cancel' ? 'cancelled' : decision === 'pending' ? 'pending' : 'completed')
      expect(result.targetWrites).toBe(0)
      expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(f.before)
      expect(b.close).toHaveBeenCalledOnce()
    } finally { await f.cleanup() }
  })
  it('SDK resumes approved call, applying exactly the reviewed diff once', async () => {
    const f = await makeFixture(); const b = bridge()
    try {
      const result = await runQa({ model: scripted(f.proposal), connect: async () => b, prompt: 'QA fixture', decide: async review => {
        expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(f.before)
        return { decision: 'approve', digest: review.digest }
      } })
      expect(result.status).toBe('completed'); expect(result.targetWrites).toBe(1)
      expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(f.after)
    } finally { await f.cleanup() }
  })
  it('wrong approval digest does not write', async () => {
    const f = await makeFixture()
    try {
      const result = await runQa({ model: scripted(f.proposal), connect: async () => bridge(), prompt: 'QA', decide: async () => ({ decision: 'approve', digest: 'wrong' }) })
      expect(result.targetWrites).toBe(0)
      expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(f.before)
    } finally { await f.cleanup() }
  })
  it('cumulative limit is 15 model steps across approval resumes', async () => {
    const f = await makeFixture(); let calls = 0; const b = bridge()
    try {
      const model = new MockLanguageModelV4({ doGenerate: async () => ++calls < 3 ? reply(calls === 1 ? 'check_env_leaks' : 'audit_wcag_buttons') : reply('apply_reviewed_patch', f.proposal) })
      const result = await runQa({ model, connect: async () => b, prompt: 'QA', decide: async () => ({ decision: 'reject' }) })
      expect(result.status).toBe('step-limit'); expect(result.steps).toBe(15); expect(calls).toBe(15); expect(result.targetWrites).toBe(0); expect(b.close).toHaveBeenCalledOnce()
    } finally { await f.cleanup() }
  })
  it.each(['isError', 'invalid-schema', 'throw'])('recovers from %s tool result and cleans up', async mode => {
    const b = bridge()
    b.call.mockImplementation(async () => {
      if (mode === 'throw') throw new Error('secret diagnostics must not escape')
      return { content: [], structuredContent: mode === 'invalid-schema' ? {} : { ...data, ok: false, error: 'SCAN_LIMIT' }, isError: true }
    })
    const result = await runQa({ model: scripted(), connect: async () => b, prompt: 'QA', decide: async () => ({ decision: 'pending' }) })
    expect(result.toolErrors).toBe(2); expect(b.close).toHaveBeenCalledOnce(); expect(JSON.stringify(result)).not.toContain('secret diagnostics')
  })
  it('times out a never-decided approval and closes the connection', async () => {
    const f = await makeFixture(); const b = bridge()
    try {
      const result = await runQa({ model: scripted(f.proposal), connect: async () => b, prompt: 'QA', timeoutMs: 150, decide: async () => new Promise(() => {}) })
      expect(result.status).toBe('timeout-or-cancelled'); expect(result.targetWrites).toBe(0); expect(b.close).toHaveBeenCalledOnce()
    } finally { await f.cleanup() }
  })
  it('model failure cleans up with a redacted error', async () => {
    const b = bridge(); const model = new MockLanguageModelV4({ doGenerate: async () => { throw new Error('sensitive') } })
    const result = await runQa({ model, connect: async () => b, prompt: 'QA', decide: async () => ({ decision: 'pending' }) })
    expect(result.status).toBe('failed'); expect(b.close).toHaveBeenCalledOnce(); expect(JSON.stringify(result)).not.toContain('sensitive')
  })
})
describe('patch scope and stale protection', () => {
  it.each(['../outside.ts','D:/outside.ts','.env.server.local','server/credentials.json','qa/evidence/proof.md','src/../main.ts'])('blocks %s', async path => {
    await expect(sourceFile(ROOT, path)).rejects.toThrow()
  })
  it('rejects stale bytes, filename substitution and a different approved digest', async () => {
    const f = await makeFixture()
    try {
      await expect(reviewPatch(ROOT, { ...f.proposal, diff: f.proposal.diff.replace('a/' + f.path, 'a/README.md') })).rejects.toThrow('PATCH_PATH_MISMATCH')
      await expect(applyReviewedPatch(ROOT, f.proposal, 'wrong')).rejects.toThrow('APPROVAL_DIGEST_MISMATCH')
      await writeFile(resolve(ROOT, f.path), f.before + '// changed\n')
      await expect(applyReviewedPatch(ROOT, f.proposal, fingerprint(f.proposal))).rejects.toThrow('STALE_PATCH')
    } finally { await f.cleanup() }
  })
  it('defaults to local Ollama and does not require a paid API key', () => {
    expect(modelConfiguration({}).missing).toEqual(['QA_MODEL'])
    expect(modelConfiguration({ QA_MODEL: 'local-test' }).provider).toBe('ollama')
    expect(() => modelConfiguration({ QA_MODEL: 'local-test', QA_OLLAMA_URL: 'https://remote.example/v1' })).toThrow('OLLAMA_REQUIRES_LOOPBACK_URL')
  })
})
it('blocks a directory junction outside the repository', async () => {
  const f = await makeFixture()
  const link = resolve(f.directory, 'escape')
  try {
    await symlink(resolve(ROOT, '..'), link, 'junction')
    const prefix = f.path.slice(0, f.path.lastIndexOf('/'))
    await expect(sourceFile(ROOT, prefix + '/escape/outside.ts')).rejects.toThrow('SYMLINK_BLOCKED')
  } finally { await unlink(link).catch(() => {}); await f.cleanup() }
})
it('late connection after cancellation is closed without running tools', async () => {
  const b = bridge()
  let connected!: (value: ReturnType<typeof bridge>) => void
  const result = await runQa({ model: scripted(), connect: async () => new Promise(resolve => { connected = resolve }), prompt: 'QA', timeoutMs: 50, decide: async () => ({ decision: 'pending' }) })
  expect(result.status).toBe('timeout-or-cancelled')
  connected(b)
  await new Promise(resolve => setTimeout(resolve, 10))
  expect(b.close).toHaveBeenCalledOnce(); expect(b.call).not.toHaveBeenCalled()
})
it('model ignoring abort still cannot keep the CLI waiting indefinitely', async () => {
  const b = bridge()
  const model = new MockLanguageModelV4({ doGenerate: async () => new Promise(() => {}) })
  const result = await runQa({ model, connect: async () => b, prompt: 'QA', timeoutMs: 50, decide: async () => ({ decision: 'pending' }) })
  expect(result.status).toBe('timeout-or-cancelled'); expect(b.close).toHaveBeenCalledOnce()
})
it('rejects a secret literal in source and in the proposed replacement', async () => {
  const f = await makeFixture()
  try {
    const synthetic = 'synthetic-' + crypto.randomUUID()
    await writeFile(resolve(f.directory, 'Sensitive.ts'), `const password = '${synthetic}'\n`)
    const prefix = f.path.slice(0, f.path.lastIndexOf('/'))
    await expect(sourceFile(ROOT, prefix + '/Sensitive.ts')).rejects.toThrow('SENSITIVE_CONTENT')
    const poisoned = f.proposal.diff.replace('+export const Demo', `+const password = '${synthetic}'; export const Demo`)
    await expect(reviewPatch(ROOT, { ...f.proposal, diff: poisoned })).rejects.toThrow('SENSITIVE_PATCH')
  } finally { await f.cleanup() }
})
it('rechecks a patch changed while the user was reviewing it', async () => {
  const f = await makeFixture()
  try {
    const changed = f.before + '// external edit during review\n'
    const result = await runQa({ model: scripted(f.proposal), connect: async () => bridge(), prompt: 'QA', decide: async review => {
      await writeFile(resolve(ROOT, f.path), changed)
      return { decision: 'approve', digest: review.digest }
    } })
    expect(result.targetWrites).toBe(0); expect(result.toolErrors).toBe(1)
    expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(changed)
  } finally { await f.cleanup() }
})
it('an already aborted approval cannot write even with a matching digest', async () => {
  const f = await makeFixture()
  try {
    await expect(applyReviewedPatch(ROOT, f.proposal, fingerprint(f.proposal), AbortSignal.abort())).rejects.toThrow()
    expect(await readFile(resolve(ROOT, f.path), 'utf8')).toBe(f.before)
  } finally { await f.cleanup() }
})
it('cleanup failure is reported without leaking transport diagnostics', async () => {
  const b = bridge()
  b.close.mockImplementation(async () => { throw new Error('sensitive child diagnostics') })
  const result = await runQa({ model: scripted(), connect: async () => b, prompt: 'QA', decide: async () => ({ decision: 'pending' }) })
  expect(result.cleanup).toEqual({ attempted: true, closed: false, error: 'MCP_CLOSE_FAILED' })
  expect(JSON.stringify(result)).not.toContain('sensitive child diagnostics')
})