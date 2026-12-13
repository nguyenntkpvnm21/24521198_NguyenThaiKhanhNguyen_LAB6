import { MockLanguageModelV4 } from 'ai/test'
type LanguageModelV4GenerateResult = Awaited<ReturnType<MockLanguageModelV4['doGenerate']>>
import type { Proposal } from '../src/patch.js'
const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } }
export function reply(name?: string, input: unknown = {}): LanguageModelV4GenerateResult {
  return { content: name ? [{ type: 'tool-call', toolCallId: crypto.randomUUID(), toolName: name, input: JSON.stringify(input) }] : [{ type: 'text', text: 'Scripted test result; not a live model analysis.' }], finishReason: { unified: name ? 'tool-calls' : 'stop', raw: undefined }, usage, warnings: [] }
}
export function scripted(proposal?: Proposal) {
  return new MockLanguageModelV4({ doGenerate: [reply('check_env_leaks'), reply('audit_wcag_buttons'), ...(proposal ? [reply('apply_reviewed_patch', proposal)] : []), reply()] })
}