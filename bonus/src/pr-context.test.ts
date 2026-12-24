import { afterEach, expect, it, vi } from 'vitest'
import { loadPrContext } from './pr-context.js'
afterEach(() => vi.unstubAllGlobals())
const sha = 'a'.repeat(40)
const meta = (count: number) => ({
  state: 'open', changed_files: count,
  head: { sha, repo: { full_name: 'nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6' } },
})
const paths = (count: number, offset = 0) => Array.from({ length: count }, (_, i) => ({ filename: `src/file${i + offset}.ts` }))
it('paginates a real-sized PR without skipping paths, using only fixed same-repo URLs', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json(meta(104)))
    .mockResolvedValueOnce(Response.json(paths(100), { headers: { link: '<https://untrusted.test/>; rel="next"' } }))
    .mockResolvedValueOnce(Response.json(paths(4, 100)))
  vi.stubGlobal('fetch', request)
  const result = await loadPrContext(1, sha)
  expect(result.changedPaths).toHaveLength(104)
  expect(result.changedPaths[103]).toBe('src/file103.ts')
  expect(request.mock.calls[2][0]).toBe('https://api.github.com/repos/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/pulls/1/files?per_page=100&page=2')
})
it('rejects incomplete, duplicate, oversized and foreign-head PR scopes', async () => {
  for (const list of [paths(1), [paths(1)[0], paths(1)[0]]]) {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(meta(2))).mockResolvedValueOnce(Response.json(list)))
    await expect(loadPrContext(1, sha)).rejects.toThrow('PR_SCOPE_INCOMPLETE')
  }
  for (const metadata of [meta(301), { ...meta(0), head: { ...meta(0).head, sha: 'b'.repeat(40) } }]) {
    const request = vi.fn().mockResolvedValueOnce(Response.json(metadata))
    vi.stubGlobal('fetch', request)
    await expect(loadPrContext(1, sha)).rejects.toThrow()
    expect(request).toHaveBeenCalledTimes(1)
  }
})
