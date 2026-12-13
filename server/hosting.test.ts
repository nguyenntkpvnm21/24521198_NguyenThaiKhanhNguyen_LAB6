import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import request from 'supertest'
import { expect, it } from 'vitest'
import { createApi, type ApiDependencies } from './app.js'

async function cleanupFixture(base: string, fixture: string) {
  const canonicalBase = await realpath(base)
  const canonicalFixture = await realpath(fixture)
  if (!/^lab6-hosting-[a-zA-Z0-9]+$/.test(relative(canonicalBase, canonicalFixture))) throw new Error('UNSAFE_FIXTURE_CLEANUP')
  await rm(canonicalFixture, { recursive: true })
}

it('serves the production frontend and API from one origin without exposing private files', async () => {
  const base = resolve('node_modules/.cache')
  await mkdir(base, { recursive: true })
  const fixture = await mkdtemp(resolve(base, 'lab6-hosting-'))
  try {
    const publicDir = resolve(fixture, 'dist')
    await mkdir(resolve(publicDir, 'assets'), { recursive: true })
    await writeFile(resolve(publicDir, 'index.html'), '<!doctype html><title>Lab 6 production fixture</title>')
    await writeFile(resolve(publicDir, 'assets', 'app.css'), 'body { color: green }')
    await writeFile(resolve(publicDir, '.env'), 'PRIVATE=fixture-hidden-value')
    await writeFile(resolve(fixture, 'private.txt'), 'fixture-outside-public-directory')
    const unavailable = () => { throw new Error('Fixture adapter must not be called') }
    const deps: ApiDependencies = {
      repository: { saveIntent: unavailable, getIntent: unavailable, findPost: unavailable, savePost: unavailable, listPosts: async () => [] },
      media: { sign: unavailable, verify: unavailable }, verifyToken: unavailable, publish: unavailable,
      clientOrigin: 'https://example.test', missing: [], staticDirectory: publicDir,
    }
    const app = createApi(deps)
    expect((await request(app).get('/')).text).toContain('Lab 6 production fixture')
    expect((await request(app).get('/assets/app.css')).text).toBe('body { color: green }')
    expect((await request(app).get('/api/v2/posts')).body).toEqual({ posts: [] })
    expect((await request(app).get('/api/v2/health')).body).toEqual({ status: 'ready', missing: [] })
    for (const path of ['/.env', '/.env.server.local', '/%2e%2e/private.txt', '/server/index.ts', '/api/v2/unknown']) {
      const response = await request(app).get(path)
      expect(response.status).toBe(404)
      expect(response.text).not.toContain('fixture-hidden-value')
      expect(response.text).not.toContain('fixture-outside-public-directory')
      expect(response.headers['content-type']).toContain('application/json')
    }
  } finally {
    await cleanupFixture(base, fixture)
  }
})
