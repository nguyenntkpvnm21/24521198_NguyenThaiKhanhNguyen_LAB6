import { expect, it, vi } from 'vitest'
import { publishAdvisory } from './publish-review.js'
const repository = 'nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6',
  sha = 'a'.repeat(40)
const options = {
  repository,
  pr: 1,
  sha,
  body: '## Lab 6 Bonus A3 — fixture advisory',
  token: 'fixture-only',
}
const environment = () =>
  new Response(
    JSON.stringify({
      protection_rules: [{ type: 'required_reviewers', reviewers: [{ type: 'User' }] }],
    }),
  )
it('blocks missing human gates and stale/fork heads before any COMMENT', async () => {
  const missing = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(JSON.stringify({ protection_rules: [] })))
  await expect(publishAdvisory({ ...options, fetcher: missing })).rejects.toThrow(
    'HUMAN_ENVIRONMENT_APPROVAL_REQUIRED',
  )
  expect(missing).toHaveBeenCalledTimes(1)
  const stale = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(environment())
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          state: 'open',
          head: { sha: 'b'.repeat(40), repo: { full_name: repository } },
          base: { repo: { full_name: repository } },
        }),
      ),
    )
  await expect(publishAdvisory({ ...options, fetcher: stale })).rejects.toThrow(
    'STALE_OR_FORK_REVIEW_REJECTED',
  )
  expect(stale).toHaveBeenCalledTimes(2)
})
it('posts COMMENT only, never APPROVE or merge, after protected gate and exact SHA checks', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(environment())
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          state: 'open',
          head: { sha, repo: { full_name: repository } },
          base: { repo: { full_name: repository } },
        }),
      ),
    )
    .mockResolvedValueOnce(new Response('{}', { status: 201 }))
  expect(await publishAdvisory({ ...options, fetcher })).toEqual({
    published: true,
    event: 'COMMENT',
    merged: false,
  })
  expect(JSON.parse(String(fetcher.mock.calls[2][1]?.body))).toMatchObject({
    event: 'COMMENT',
    commit_id: sha,
  })
  expect(fetcher.mock.calls.some(([url]) => String(url).includes('/merge'))).toBe(false)
})
