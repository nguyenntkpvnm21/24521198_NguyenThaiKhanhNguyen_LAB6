import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, rm, realpath } from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import { createTwoFilesPatch } from 'diff'
import { ROOT } from './config.js'
import { sha256 } from './patch.js'

export async function makeFixture() {
  const base = resolve(ROOT, 'qa/fixtures')
  const directory = resolve(base, 'runtime-' + randomUUID())
  await mkdir(directory, { recursive: true })
  const path = relative(ROOT, resolve(directory, 'Demo.tsx')).replaceAll('\\', '/')
  const before = 'export const Demo = () => <div onClick={() => {}}><button /></div>\n'
  const after = 'export const Demo = () => <div><button aria-label="Open demo" /></div>\n'
  await writeFile(resolve(directory, 'Demo.tsx'), before)
  // Generated synthetic text only. This is not a provider credential.
  await writeFile(resolve(directory, 'Leak.ts'), `const api_secret = 'synthetic-${randomUUID()}'\nexport { api_secret }\n`)
  const proposal = { path, baseSha256: sha256(before), diff: createTwoFilesPatch('a/' + path, 'b/' + path, before, after) }
  return {
    directory, path, before, after, proposal,
    async cleanup() {
      const canonicalBase = await realpath(base)
      const canonical = await realpath(directory)
      const local = relative(canonicalBase, canonical)
      if (!/^runtime-[a-f0-9-]+$/.test(local)) throw new Error('CLEANUP_SCOPE_BLOCKED')
      await rm(canonical, { recursive: true, force: false })
    },
  }
}