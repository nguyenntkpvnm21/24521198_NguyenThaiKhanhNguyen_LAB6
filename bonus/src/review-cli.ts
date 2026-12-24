import { loadPrContext } from './pr-context.js'
import { writeFile } from 'node:fs/promises'
import { reviewWithGemini } from './reviewer.js'
async function main() {
  const names = [
    'GEMINI_API_KEY',
    'BONUS_GEMINI_MODEL',
    'BONUS_MCP_PUBLIC_URL',
    'BONUS_MCP_ORIGIN',
    'BONUS_MCP_TOKEN',
    'BONUS_REVIEW_HEAD_SHA',
    'BONUS_PR_NUMBER',
  ] as const
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) {
    console.error(JSON.stringify({ status: 'BLOCKED', missing }))
    process.exitCode = 1
    return
  }
  if (process.env.BONUS_ALLOW_GEMINI !== '1') throw Error('EXPLICIT_INFERENCE_OPT_IN_REQUIRED')
  const context = await loadPrContext(
    Number(process.env.BONUS_PR_NUMBER),
    process.env.BONUS_REVIEW_HEAD_SHA!,
    process.env.GITHUB_TOKEN,
  )
  const result = await reviewWithGemini({
    changedPaths: context.changedPaths,
    apiKey: process.env.GEMINI_API_KEY!,
    model: process.env.BONUS_GEMINI_MODEL!,
    mcpUrl: process.env.BONUS_MCP_PUBLIC_URL!,
    origin: process.env.BONUS_MCP_ORIGIN!,
    mcpToken: process.env.BONUS_MCP_TOKEN!,
    headSha: process.env.BONUS_REVIEW_HEAD_SHA!,
    signal: AbortSignal.timeout(65000),
  })
  await writeFile('review.md', result.markdown, { flag: 'wx' })
  console.log(JSON.stringify({ mode: result.mode, reviewWritten: true, published: false }))
}
void main().catch(() => {
  console.error('BONUS_REVIEW_BLOCKED; no raw SDK/provider details logged.')
  process.exitCode = 1
})
