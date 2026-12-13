import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { modelConfiguration, redacted } from './config.js'
import { connectAudit, auditSchema } from './mcp.js'
import { runQa } from './agent.js'

try {
  if (process.argv[2] === 'scan') {
    const bridge = await connectAudit()
    try { for (const name of ['check_env_leaks', 'audit_wcag_buttons']) { const result = await bridge.call(name, { maxFindings: 100 }); console.log(JSON.stringify({ tool: name, isError: result.isError, ...auditSchema.parse(result.structuredContent) })) } }
    finally { await bridge.close() }
  } else {
    const config = modelConfiguration()
    if (!config.model) { console.log(JSON.stringify({ status: 'blocked', provider: config.provider, missing: config.missing, targetWrites: 0, liveModelVerified: false })); process.exitCode = 2 }
    else {
      const result = await runQa({
        model: config.model, connect: connectAudit, prompt: process.argv.slice(2).join(' ') || 'Audit this project and explain actionable findings. Propose fixes only when warranted.',
        async decide(review, signal) {
          console.log(`REVIEW ${review.proposal.path}\n${review.proposal.diff}\nREVIEWED_DIGEST ${review.digest}`)
          if (!stdin.isTTY) return { decision: 'pending' }
          const terminal = createInterface({ input: stdin, output: stdout })
          try {
            const answer = await terminal.question('Type approve <digest>, reject, or cancel. No response never approves: ', { signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) })
            if (answer.trim() === 'approve ' + review.digest) return { decision: 'approve', digest: review.digest }
            return { decision: answer.trim() === 'reject' ? 'reject' : 'cancel' }
          } catch { return { decision: 'pending' } }
          finally { terminal.close() }
        },
      })
      console.log(redacted(JSON.stringify({ provider: config.provider, model: config.modelId, liveModelVerified: result.status === 'completed' && result.cleanup.closed, ...result })))
      if (result.status === 'failed' || result.status === 'timeout-or-cancelled' || result.cleanup.error) process.exitCode = 1
    }
  }
} catch { console.error('QA CLI failed; sensitive diagnostics omitted.'); process.exitCode = 1 }
