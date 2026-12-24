import { z } from 'zod'
const repository = 'nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6'
export async function loadPrContext(pr: number, sha: string, token?: string) {
  if (!Number.isSafeInteger(pr) || pr < 1 || !/^[a-f0-9]{40}$/.test(sha))
    throw Error('INVALID_PR_SCOPE')
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
  if (token) headers.Authorization = 'Bearer ' + token
  const base = 'https://api.github.com/repos/' + repository + '/pulls/' + pr
  const response = await fetch(base, { headers, signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw Error('PR_READ_FAILED')
  const meta = z
    .object({
      state: z.literal('open'),
      changed_files: z.number().int().min(0).max(300),
      head: z.object({ sha: z.literal(sha), repo: z.object({ full_name: z.literal(repository) }) }),
    })
    .parse(await response.json())
  const pathSchema = z.object({
    filename: z.string().max(180).regex(/^(?!.*\.\.)[a-zA-Z0-9_./-]+$/),
  })
  const changedPaths: string[] = []
  for (let page = 1; page <= 3; page++) {
    const files = await fetch(base + '/files?per_page=100&page=' + page, {
      headers,
      signal: AbortSignal.timeout(15000),
    })
    if (!files.ok) throw Error('PR_READ_FAILED')
    const list = z.array(pathSchema).max(100).parse(await files.json())
    changedPaths.push(...list.map((f) => f.filename))
    if (!files.headers.get('link')?.includes('rel="next"')) break
    if (page === 3) throw Error('PR_SCOPE_TOO_LARGE')
  }
  if (
    changedPaths.length !== meta.changed_files ||
    new Set(changedPaths).size !== changedPaths.length
  ) throw Error('PR_SCOPE_INCOMPLETE')
  return { headSha: meta.head.sha, changedPaths }
}
