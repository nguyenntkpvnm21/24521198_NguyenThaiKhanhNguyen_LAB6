import { readFile } from 'node:fs/promises'
import { publishAdvisory } from './publish-review.js'
async function main() {
  if (
    process.env.BONUS_PUBLISH_APPROVED !== '1' ||
    !process.env.GITHUB_TOKEN ||
    !process.env.BONUS_REVIEW_HEAD_SHA
  )
    throw Error('EXPLICIT_APPROVAL_REQUIRED')
  const body = await readFile('review.md', 'utf8')
  const result = await publishAdvisory({
    repository: process.env.GITHUB_REPOSITORY ?? '',
    pr: Number(process.env.BONUS_PR_NUMBER),
    sha: process.env.BONUS_REVIEW_HEAD_SHA,
    body,
    token: process.env.GITHUB_TOKEN,
  })
  console.log(JSON.stringify(result))
}
void main().catch(() => {
  console.error('ADVISORY_PUBLISH_BLOCKED; no raw provider response logged.')
  process.exitCode = 1
})
