import { mkdtemp, writeFile, mkdir, rm, symlink } from 'node:fs/promises'
import { resolve, join, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { afterEach, expect, it } from 'vitest'
import { outputSchema, scan } from '../src/scanner.js'

const base = resolve('../node_modules/.cache')
const roots: string[] = []
async function fixture() {
  await mkdir(base, { recursive: true })
  const root = await mkdtemp(join(base, 'lab6-mcp-'))
  roots.push(root)
  const git = spawnSync('git', ['-C', root, 'init', '-q'], { windowsHide: true })
  if (git.status !== 0) throw new Error('Fixture Git initialization failed')
  return root
}
afterEach(async () => { for (const root of roots.splice(0)) { if (!resolve(root).startsWith(base + sep)) throw new Error('Unsafe fixture cleanup'); await rm(root, { recursive: true, force: true }) } })
it('redacts fake secrets, detects unsafe env Git status and ignores valid private envs', async () => {
  const root = await fixture()
  const legacyUrl = 'https://' + ['old-app', 'herokuapp', 'com'].join('.')
  const fakeSecret = `synthetic-${randomUUID()}`
  await writeFile(join(root, '.gitignore'), '.env.local\n')
  await writeFile(join(root, '.env.local'), `SERVER_SECRET=${fakeSecret}`)
  await writeFile(join(root, '.env.forgotten'), `SERVER_SECRET=${fakeSecret}`)
  await writeFile(join(root, '.env.tracked'), `SERVER_SECRET=${fakeSecret}`)
  spawnSync('git', ['-C', root, 'add', '.env.tracked'], { windowsHide: true })
  await writeFile(join(root, 'source.ts'), `const api_secret = '${fakeSecret}'; const legacy = '${legacyUrl}';`)
  const result = outputSchema.parse(await scan(root, 'check_env_leaks'))
  expect(result.ok).toBe(true)
  expect(result.findings.map((finding) => finding.code)).toEqual(expect.arrayContaining(['HARDCODED_CREDENTIAL', 'LEGACY_HEROKU_URL', 'TRACKED_ENV', 'UNIGNORED_ENV']))
  expect(result.findings.some((finding) => finding.path === '.env.local')).toBe(false)
  expect(JSON.stringify(result)).not.toContain(fakeSecret)
  expect(JSON.stringify(result)).not.toContain('old-app.herokuapp.com')
})
it('uses JSX structure for clickable div and unnamed button, ignoring hidden icon text', async () => {
  const root = await fixture()
  await writeFile(join(root, 'Component.tsx'), '<><div onClick={() => {}}>Click</div><button><span aria-hidden="true">×</span></button><button aria-label="Close"><svg /></button><button>Save</button></>')
  const result = await scan(root, 'audit_wcag_buttons')
  expect(result.findings.map((finding) => finding.code)).toEqual(['CLICKABLE_DIV', 'BUTTON_WITHOUT_NAME'])
  expect(result.limitations[0]).toContain('no guarantee')
})
it('does not follow symlinks or scan excluded directories and returns safe bounded errors', async () => {
  const root = await fixture()
  const outside = await fixture()
  await writeFile(join(outside, 'Outside.tsx'), '<button />')
  await symlink(outside, join(root, 'escape'), 'junction')
  await mkdir(join(root, 'node_modules'))
  await writeFile(join(root, 'node_modules', 'Ignored.tsx'), '<button />')
  expect((await scan(root, 'audit_wcag_buttons')).findings).toHaveLength(0)
  await writeFile(join(root, 'Large.tsx'), ' '.repeat(256 * 1024 + 1))
  const limited = await scan(root, 'audit_wcag_buttons')
  expect(limited.ok).toBe(false)
  expect(limited.complete).toBe(false)
  expect(limited.error).toContain('SCAN_LIMIT')
  expect((await scan(join(root, 'missing'), 'check_env_leaks')).error).toContain('SCAN_UNAVAILABLE')
})

it('does not misclassify generated password templates or autocomplete values as literal credentials', async () => {
  const root = await fixture()
  await writeFile(join(root, 'Dynamic.tsx'), "const password = `Aa1!${randomUUID()}`; const input = <input autoComplete={registering ? 'new-password' : 'current-password'} />;")
  const result = await scan(root, 'check_env_leaks')
  expect(result.ok).toBe(true)
  expect(result.findings).toEqual([])
})

it('excludes QA browser runtime profiles without hiding source fixtures', async () => {
  const root = await fixture()
  await mkdir(join(root, '.runtime'))
  await writeFile(join(root, '.runtime', 'Profile.tsx'), '<button />')
  await mkdir(join(root, 'fixtures'))
  await writeFile(join(root, 'fixtures', 'Demo.tsx'), '<button />')
  const result = await scan(root, 'audit_wcag_buttons')
  expect(result.ok).toBe(true)
  expect(result.findings.map(f => f.path)).toEqual(['fixtures/Demo.tsx'])
})

it('scans growing dependency locks completely, redacts findings and keeps separate source/lock bounds', async () => {
  const root = await fixture()
  const fakeSecret = `synthetic-${randomUUID()}`
  await writeFile(join(root, 'package-lock.json'), ' '.repeat(300 * 1024) + `{"api_secret":"${fakeSecret}"}`)
  const scanned = await scan(root, 'check_env_leaks')
  expect(scanned.ok).toBe(true); expect(scanned.complete).toBe(true)
  expect(scanned.findings.some(f => f.path === 'package-lock.json' && f.code === 'HARDCODED_CREDENTIAL')).toBe(true)
  expect(JSON.stringify(scanned)).not.toContain(fakeSecret)
  await writeFile(join(root, 'package-lock.json'), ' '.repeat(512 * 1024 + 1))
  expect((await scan(root, 'check_env_leaks')).error).toContain('SCAN_LIMIT')
  await writeFile(join(root, 'package-lock.json'), '{}')
  await writeFile(join(root, 'source.ts'), ' '.repeat(256 * 1024 + 1))
  expect((await scan(root, 'check_env_leaks')).error).toContain('SCAN_LIMIT')
})
