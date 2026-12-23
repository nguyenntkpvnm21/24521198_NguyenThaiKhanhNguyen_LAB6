import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, rm, realpath } from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import { createServer } from 'node:http'
import { createTwoFilesPatch } from 'diff'
import { ROOT } from './config.js'
import { sha256 } from './patch.js'

export async function makeHomeworkFixture() {
  const base = resolve(ROOT, 'qa/fixtures')
  const directory = resolve(base, 'runtime-' + randomUUID())
  await mkdir(directory, { recursive: true })
  const path = relative(ROOT, resolve(directory, 'Button.tsx')).replaceAll('\\', '/')
  const before = 'export const Demo = () => <button />\n'
  const after = 'export const Demo = () => <button aria-label="Open fixture" />\n'
  await writeFile(resolve(ROOT, path), before)
  const synthetic = 'synthetic-' + randomUUID()
  await writeFile(resolve(directory, 'Leak.ts'), `export const config = { ['api' + 'Secret']: '${synthetic}' };\nexport const token = '${synthetic}';\n`)
  const server = createServer((request, response) => {
    if (request.url === '/hang') return
    if (request.url === '/redirect') { response.writeHead(302, { Location: 'https://example.com/' }); response.end(); return }
    response.setHeader('Content-Type', 'text/html; charset=utf-8')
    const body = request.url === '/good' ? '<h1>HW2 valid fixture</h1><h2>Actions</h2><button aria-label="Open fixture"></button><label for="context">Context</label><input id="context">' : '<h1>HW2 invalid fixture</h1><h3>Skipped level</h3><button><span aria-hidden="true">x</span></button><input>'
    response.end('<!doctype html><html lang="en"><title>HW2 browser fixture</title><main>' + body + '</main></html>')
  })
  await new Promise<void>((yes, no) => { server.once('error', no); server.listen(0, '127.0.0.1', yes) })
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('FIXTURE_SERVER_FAILED')
  const origin = `http://127.0.0.1:${address.port}`
  return { directory, path, before, after, synthetic, origin,
    proposal: { path, baseSha256: sha256(before), diff: createTwoFilesPatch('a/' + path, 'b/' + path, before, after) },
    async cleanup() {
      server.closeAllConnections()
      await new Promise<void>((yes, no) => server.close(error => error ? no(error) : yes()))
      const local = relative(await realpath(base), await realpath(directory))
      if (!/^runtime-[a-f0-9-]+$/.test(local)) throw Error('UNSAFE_FIXTURE_CLEANUP')
      await rm(directory, { recursive: true, force: false })
    },
  }
}
