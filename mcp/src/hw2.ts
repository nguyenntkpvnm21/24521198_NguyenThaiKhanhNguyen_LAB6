import { acceptedContent, inputRequired, inputResponse, type McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { scan, outputSchema } from './scanner.js'
import { auditRoute, routeInputSchema, routeOutputSchema } from './route-audit.js'
import { applyReviewedPatch, GateError, proposalSchema } from './patch.js'
import { reviewA11yPatch } from './a11y-patch.js'

export const patchOutputSchema = z.object({ ok: z.boolean(), status: z.enum(['pending', 'rejected', 'cancelled', 'applied', 'error']), targetWrites: z.number().int().min(0).max(1), path: z.string().nullable(), reviewedDigest: z.string().nullable(), error: z.string().nullable() })
const confirmationSchema = z.object({ decision: z.enum(['approve', 'pending', 'reject', 'cancel']), digest: z.string().min(1).max(64) })
const result = <T extends object>(data: T, isError = false) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data) }], structuredContent: data, isError })
export function registerHomework(server: McpServer, root: string) {
  server.registerTool('scan_env_secrets', { description: 'Bounded read-only Git + regex + existing Babel AST scan of project JS/TS; redacted locations only, ignored private env values never read.', inputSchema: z.object({ maxFindings: z.number().int().min(1).max(100).default(50) }).strict(), outputSchema, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false } }, async ({ maxFindings }) => {
    const data = await scan(root, 'check_env_leaks', maxFindings)
    return result(data, !data.ok)
  })
  server.registerTool('audit_wcag_route', { description: 'Read-only isolated real Chromium snapshot/role audit of an allowed Lab 6 loopback route; button names, form labels and heading structure only, not full WCAG.', inputSchema: routeInputSchema, outputSchema: routeOutputSchema, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false } }, async input => {
    const data = await auditRoute(input)
    return result(data, !data.ok)
  })
  server.registerTool('propose_a11y_patch', { description: 'MUTATING: one exact aria-label insertion on an existing JSX button only. The host must display the diff and obtain explicit exact-digest approval; pending/reject/cancel never write. Safe paths and fresh base are rechecked.', inputSchema: proposalSchema, outputSchema: patchOutputSchema, annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false } }, async (proposal, ctx) => {
    const data: z.infer<typeof patchOutputSchema> = { ok: true, status: 'pending', targetWrites: 0, path: null, reviewedDigest: null, error: null }
    try {
      const reviewed = await reviewA11yPatch(root, proposal)
      data.path = proposal.path; data.reviewedDigest = reviewed.digest
      const view = inputResponse(ctx.mcpReq.inputResponses, 'review')
      if (view.kind === 'elicit' && view.action !== 'accept') { data.status = view.action === 'cancel' ? 'cancelled' : 'rejected'; return result(data) }
      const answer = acceptedContent(ctx.mcpReq.inputResponses, 'review', confirmationSchema)
      if (!answer) return inputRequired({ inputRequests: { review: inputRequired.elicit({ message: `Review this exact single-file patch before deciding. No answer never approves.\nREVIEWED_DIGEST ${reviewed.digest}\n${proposal.diff}`, requestedSchema: confirmationSchema }) } })
      if (answer.decision !== 'approve') { data.status = answer.decision === 'cancel' ? 'cancelled' : answer.decision === 'reject' ? 'rejected' : 'pending'; return result(data) }
      if (answer.digest !== reviewed.digest) throw new GateError('APPROVAL_DIGEST_MISMATCH')
      await applyReviewedPatch(root, proposal, answer.digest, ctx.mcpReq.signal)
      data.status = 'applied'; data.targetWrites = 1
      return result(data)
    } catch (error) {
      data.ok = false; data.status = 'error'; data.error = error instanceof GateError ? error.code : 'PATCH_BLOCKED_OR_UNAVAILABLE'
      return result(data, true)
    }
  })
}
