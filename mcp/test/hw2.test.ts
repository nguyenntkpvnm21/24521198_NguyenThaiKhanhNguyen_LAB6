import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import {
  mkdir,
  mkdtemp,
  writeFile,
  readFile,
  rm,
  realpath,
} from 'node:fs/promises'
import { resolve, relative, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { createTwoFilesPatch } from 'diff'
import { expect, it } from 'vitest'
import { scan } from '../src/scanner.js'
import { reviewA11yPatch } from '../src/a11y-patch.js'
import { sha256 } from '../src/patch.js'
import { patchOutputSchema } from '../src/hw2.js'
import { routeOutputSchema } from '../src/route-audit.js'

async function cleanupAstFixture(base: string, directory: string) {
  const target = await realpath(directory)
  if (!/^lab6-ast-fixture-[a-zA-Z0-9-]+$/.test(relative(base, target)))
    throw Error('UNSAFE_CLEANUP')
  await rm(target, { recursive: true })
}
async function fixture() {
  const base = resolve('../qa/fixtures')
  await mkdir(base, { recursive: true })
  const directory = await mkdtemp(join(base, 'runtime-'))
  const path = relative(
    resolve('..'),
    resolve(directory, 'Button.tsx'),
  ).replaceAll('\\', '/')
  const before = 'export const Demo = () => <button />\n'
  const after =
    'export const Demo = () => <button aria-label="Open fixture" />\n'
  await writeFile(resolve('..', path), before)
  const proposal = {
    path,
    baseSha256: sha256(before),
    diff: createTwoFilesPatch('a/' + path, 'b/' + path, before, after),
  }
  return {
    directory,
    path,
    before,
    after,
    proposal,
    async cleanup() {
      const local = relative(await realpath(base), await realpath(directory))
      if (!/^runtime-[a-zA-Z0-9-]+$/.test(local)) throw Error('UNSAFE_CLEANUP')
      await rm(directory, { recursive: true })
    },
  }
}
it('limits a11y patches to the exact single button label and reuses safe path/stale guards', async () => {
  const f = await fixture()
  try {
    expect((await reviewA11yPatch(resolve('..'), f.proposal)).output).toBe(
      f.after,
    )
    for (const path of [
      '../outside.tsx',
      '.env.local',
      'qa/evidence/Proof.tsx',
    ])
      await expect(
        reviewA11yPatch(resolve('..'), { ...f.proposal, path }),
      ).rejects.toThrow()
    await expect(
      reviewA11yPatch(resolve('..'), {
        ...f.proposal,
        baseSha256: '0'.repeat(64),
      }),
    ).rejects.toThrow('STALE_PATCH')
    const unsafe = f.after + 'export const extra = true\n'
    await expect(
      reviewA11yPatch(resolve('..'), {
        ...f.proposal,
        diff: createTwoFilesPatch(
          'a/' + f.path,
          'b/' + f.path,
          f.before,
          unsafe,
        ),
      }),
    ).rejects.toThrow('A11Y_PATCH_SCOPE')
    expect(await readFile(resolve('..', f.path), 'utf8')).toBe(f.before)
  } finally {
    await f.cleanup()
  }
})
it('advertises exactly three typed tools and runs real stdio review/approval with zero writes on non-approval', async () => {
  const f = await fixture()
  let decision:
    'pending' | 'reject' | 'cancel' | 'approve' | 'mismatch' | 'stale' =
    'pending'
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve('dist/main.js')],
    stderr: 'pipe',
  })
  transport.stderr?.on('data', () => {})
  const client = new Client(
    { name: 'hw2-protocol-test', version: '1' },
    {
      capabilities: { elicitation: { form: {} } },
      versionNegotiation: { mode: { pin: '2026-07-28' } },
    },
  )
  const errors: string[] = []
  client.onerror = () => errors.push('protocol-error')
  client.setRequestHandler('elicitation/create', async (request) => {
    if (request.params.mode === 'url') return { action: 'cancel' }
    expect(request.params.message).toContain(f.proposal.diff)
    expect(await readFile(resolve('..', f.path), 'utf8')).toBe(f.before)
    const digest = request.params.message.match(
      /REVIEWED_DIGEST ([a-f0-9]{64})/,
    )![1]!
    if (decision === 'reject') return { action: 'decline' }
    if (decision === 'cancel') return { action: 'cancel' }
    if (decision === 'stale')
      await writeFile(
        resolve('..', f.path),
        f.before + '// independently edited fixture\n',
      )
    return {
      action: 'accept',
      content: {
        decision: decision === 'pending' ? 'pending' : 'approve',
        digest: decision === 'mismatch' ? '0'.repeat(64) : digest,
      },
    }
  })
  await client.connect(transport)
  try {
    const tools = (await client.listTools()).tools
    expect(tools.map((t) => t.name)).toEqual([
      'scan_env_secrets',
      'audit_wcag_route',
      'propose_a11y_patch',
    ])
    expect(tools.map((t) => t.annotations?.readOnlyHint)).toEqual([
      true,
      true,
      false,
    ])
    expect(tools.every((t) => t.inputSchema && t.outputSchema)).toBe(true)
    const blocked = await client.callTool({
      name: 'audit_wcag_route',
      arguments: { url: 'https://example.com/' },
    })
    expect(blocked.isError).toBe(true)
    expect(
      routeOutputSchema.parse(blocked.structuredContent).snapshot.captured,
    ).toBe(false)
    for (const next of [
      'pending',
      'reject',
      'cancel',
      'approve',
      'mismatch',
      'stale',
    ] as const) {
      decision = next
      await writeFile(resolve('..', f.path), f.before)
      const output = await client.callTool({
        name: 'propose_a11y_patch',
        arguments: f.proposal,
      })
      const data = patchOutputSchema.parse(output.structuredContent)
      expect(data.targetWrites).toBe(next === 'approve' ? 1 : 0)
      expect(output.isError).toBe(['mismatch', 'stale'].includes(next))
      expect(await readFile(resolve('..', f.path), 'utf8')).toBe(
        next === 'approve'
          ? f.after
          : next === 'stale'
            ? f.before + '// independently edited fixture\n'
            : f.before,
      )
    }
    expect((await client.listTools()).tools).toHaveLength(3)
    expect(errors).toEqual([])
  } finally {
    await client.close()
    await f.cleanup()
  }
}, 30000)
it('detects constant-folded JS/TS credential properties via AST without exposing values', async () => {
  const base = await realpath(tmpdir()),
    directory = await mkdtemp(join(base, 'lab6-ast-fixture-'))
  execFileSync('git', ['init', '--quiet'], { cwd: directory })
  await mkdir(resolve(directory, 'source'))
  try {
    const secret = 'synthetic-' + randomUUID()
    await writeFile(
      resolve(directory, 'source/Leak.ts'),
      `export const config = { ['api' + 'Secret']: '${secret.slice(0, 10)}' + '${secret.slice(10)}' }\n`,
    )
    const scanned = await scan(directory, 'check_env_leaks', 100)
    expect(scanned.ok).toBe(true)
    expect(scanned.analysis.astFiles).toBeGreaterThan(0)
    expect(
      scanned.findings.some(
        (row) =>
          row.path.endsWith('/Leak.ts') &&
          row.code === 'AST_HARDCODED_CREDENTIAL',
      ),
    ).toBe(true)
    expect(JSON.stringify(scanned)).not.toContain(secret)
  } finally {
    await cleanupAstFixture(base, directory)
  }
})
