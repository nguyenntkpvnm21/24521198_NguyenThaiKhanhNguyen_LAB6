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
      head: z.object({ sha: z.literal(sha), repo: z.object({ full_name: z.literal(repository) }) }),
    })
    .parse(await response.json())
  const files = await fetch(base + '/files?per_page=100', {
    headers,
    signal: AbortSignal.timeout(15000),
  })
  if (!files.ok || files.headers.get('link')?.includes('rel="next"'))
    throw Error('PR_SCOPE_TOO_LARGE')
  const list = z
    .array(
      z.object({
        filename: z
          .string()
          .max(180)
          .regex(/^(?!.*\.\.)[a-zA-Z0-9_./-]+$/),
      }),
    )
    .max(100)
    .parse(await files.json())
  return { headSha: meta.head.sha, changedPaths: list.map((f) => f.filename) }
}
