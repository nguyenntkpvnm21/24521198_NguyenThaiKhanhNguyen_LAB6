import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createOpenAI } from '@ai-sdk/openai'
import type { LanguageModel } from 'ai'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const MAX_STEPS = 15
export function modelConfiguration(env = process.env): { model?: LanguageModel; provider: string; modelId: string | null; missing: string[] } {
  const provider = env.QA_PROVIDER || 'ollama'
  const modelId = env.QA_MODEL?.trim() || null
  const missing = modelId && !modelId.startsWith('your-') ? [] : ['QA_MODEL']
  if (!['ollama', 'openai'].includes(provider)) throw new Error('UNSUPPORTED_QA_PROVIDER')
  if (provider === 'openai' && !env.OPENAI_API_KEY?.trim()) missing.push('OPENAI_API_KEY')
  if (missing.length) return { provider, modelId, missing }
  if (provider === 'ollama') {
    const baseURL = new URL(env.QA_OLLAMA_URL || 'http://127.0.0.1:11434/v1')
    if (!['localhost', '127.0.0.1', '[::1]'].includes(baseURL.hostname) || !['http:', 'https:'].includes(baseURL.protocol) || baseURL.username || baseURL.password) throw new Error('OLLAMA_REQUIRES_LOOPBACK_URL')
    return { provider, modelId, missing, model: createOpenAI({ baseURL: baseURL.href.replace(/\/$/, ''), apiKey: 'ollama' }).chat(modelId!) }
  }
  return { provider, modelId, missing, model: createOpenAI({ apiKey: env.OPENAI_API_KEY }).chat(modelId!) }
}
export function redacted(text: string): string {
  let result = text
  for (const [name, value] of Object.entries(process.env)) if (/KEY|SECRET|TOKEN|PASSWORD/.test(name) && value && value.length >= 8) result = result.split(value).join('[REDACTED]')
  return result.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_TOKEN]').replace(/([?&](?:key|token|access_token|signature)=)[^\s&"']+/gi, '$1[REDACTED]').replace(/https:\/\/res\.cloudinary\.com\/[^/\s]+/g, 'https://res.cloudinary.com/[cloud-redacted]').replace(/\/app\/[a-z0-9]{12,}/gi, '/app/[public-key-redacted]')
}
