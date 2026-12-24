import { z } from 'zod'
export async function publishAdvisory(options: {
  repository: string
  pr: number
  sha: string
  body: string
  token: string
  fetcher?: typeof fetch
}) {
  if (
    !/^[a-f0-9]{40}$/.test(options.sha) ||
    options.repository !== 'nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6' ||
    !Number.isSafeInteger(options.pr) ||
    options.pr < 1 ||
    !options.body.startsWith('## Lab 6 Bonus A3') ||
    options.body.length > 30000
  )
    throw Error('REVIEW_SCOPE_REJECTED')
  const fetcher = options.fetcher ?? fetch,
    base = 'https://api.github.com/repos/' + options.repository
  const headers = {
    Authorization: 'Bearer ' + options.token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  const environment = await fetcher(base + '/environments/bonus-pr-review', {
    headers,
    signal: AbortSignal.timeout(15000),
  })
  if (!environment.ok) throw Error('HUMAN_ENVIRONMENT_APPROVAL_REQUIRED')
  const gate = z
    .object({
      protection_rules: z.array(
        z.object({ type: z.string(), reviewers: z.array(z.unknown()).optional() }),
      ),
    })
    .parse(await environment.json())
  if (
    !gate.protection_rules.some(
      (rule) => rule.type === 'required_reviewers' && rule.reviewers?.length,
    )
  )
    throw Error('HUMAN_ENVIRONMENT_APPROVAL_REQUIRED')
  const response = await fetcher(base + '/pulls/' + options.pr, {
    headers,
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw Error('PR_READ_FAILED')
  const pr = z
    .object({
      state: z.literal('open'),
      head: z.object({ sha: z.string(), repo: z.object({ full_name: z.string() }).nullable() }),
      base: z.object({ repo: z.object({ full_name: z.string() }) }),
    })
    .parse(await response.json())
  if (
    pr.head.sha !== options.sha ||
    pr.base.repo.full_name !== options.repository ||
    pr.head.repo?.full_name !== options.repository
  )
    throw Error('STALE_OR_FORK_REVIEW_REJECTED')
  const posted = await fetcher(base + '/pulls/' + options.pr + '/reviews', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ commit_id: options.sha, event: 'COMMENT', body: options.body }),
    signal: AbortSignal.timeout(15000),
  })
  if (!posted.ok) throw Error('ADVISORY_POST_FAILED')
  return { published: true, event: 'COMMENT', merged: false }
}
