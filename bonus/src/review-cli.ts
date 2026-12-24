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
  if (process.env.BONUS_ALLOW_GEMINI !== '1')
    throw Error('EXPLICIT_INFERENCE_OPT_IN_REQUIRED')
  const context = await loadPrContext(
    Number(process.env.BONUS_PR_NUMBER),
    process.env.BONUS_REVIEW_HEAD_SHA!,
    process.env.GITHUB_TOKEN,
  )
  const result = await reviewWithGemini({
    changedPaths: context.changedPaths,
    mcpProtocolVersion: process.env.BONUS_MCP_PROTOCOL_VERSION,
    apiKey: process.env.GEMINI_API_KEY!,
    model: process.env.BONUS_GEMINI_MODEL!,
    mcpUrl: process.env.BONUS_MCP_PUBLIC_URL!,
    origin: process.env.BONUS_MCP_ORIGIN!,
    mcpToken: process.env.BONUS_MCP_TOKEN!,
    headSha: process.env.BONUS_REVIEW_HEAD_SHA!,
    signal: AbortSignal.timeout(65000),
  })
  await writeFile('review.md', result.markdown, { flag: 'wx' })
  const receipt = {
    provider: 'Gemini Interactions / @google/genai 3.12.0',
    model: process.env.BONUS_GEMINI_MODEL,
    headSha: process.env.BONUS_REVIEW_HEAD_SHA,
    interactionId: result.interactionId,
    storage: result.storage,
    mcpProtocolVersion: result.mcpProtocolVersion,
    realInference: true,
    tools: result.toolEvidence,
    recordedAt: new Date().toISOString(),
    published: false,
  }
  await writeFile(
    'review-receipt.json',
    JSON.stringify(receipt, null, 2) + '\n',
    { flag: 'wx' },
  )
  console.log(
    JSON.stringify({
      mode: result.mode,
      reviewWritten: true,
      receiptWritten: true,
      published: false,
    }),
  )
}
void main().catch((error: unknown) => {
  const value = error && typeof error === 'object' ? error : {}
  const httpStatus =
    'status' in value &&
    typeof value.status === 'number' &&
    value.status >= 100 &&
    value.status <= 599
      ? value.status
      : null
  const allowed = [
    'EXPLICIT_INFERENCE_OPT_IN_REQUIRED',
    'PUBLIC_HTTPS_MCP_REQUIRED',
    'REMOTE_PREVIEW_UNAVAILABLE',
    'INFERENCE_NOT_COMPLETED',
    'REMOTE_TOOL_EVIDENCE_REQUIRED',
    'REVIEW_OUTPUT_REQUIRED',
    'REMOTE_TOOL_FAILED',
    'REMOTE_TOOL_RESULT_INVALID',
  ]
  const reason =
    error instanceof Error && allowed.includes(error.message)
      ? error.message
      : 'PROVIDER_OR_CONFIGURATION_UNAVAILABLE'
  console.error(
    JSON.stringify({
      status: 'BONUS_REVIEW_BLOCKED',
      reason,
      httpStatus,
      detailsWithheld: true,
    }),
  )
  process.exitCode = 1
})
