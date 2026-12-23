import { astSecrets } from './secret-ast.js'
import { readdir, lstat, open, realpath } from 'node:fs/promises'
import { relative, resolve, extname, basename, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { parse } from '@babel/parser'
import * as t from '@babel/types'
import { z } from 'zod'

export const findingSchema = z.object({ path: z.string(), line: z.number().int().positive(), column: z.number().int().positive(), code: z.string(), message: z.string() })
export const outputSchema = z.object({ ok: z.boolean(), complete: z.boolean(), scannedFiles: z.number().int().nonnegative(), skippedFiles: z.number().int().nonnegative(), findings: z.array(findingSchema), limitations: z.array(z.string()), error: z.string().nullable(), analysis: z.object({ astFiles: z.number().int().nonnegative(), regexFiles: z.number().int().nonnegative() }) })
export type AuditResult = z.infer<typeof outputSchema>
type Finding = z.infer<typeof findingSchema>
const excluded = new Set(['.git', 'node_modules', 'dist', 'dist-server', '.cache', '.runtime', '.agents', '.codex'])
const textExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.html', '.css', '.yml', '.yaml', '.txt', '.toml'])
const isEnv = (path: string) => /^\.env(?:$|\.)/.test(basename(path)) && basename(path) !== '.env.example'
const safePath = (root: string, path: string) => { const name = relative(root, path); return name !== '..' && !name.startsWith(`..${sep}`) && !name.startsWith(sep) }
const normalize = (name: string) => name.split(sep).join('/')

function git(root: string, args: string[], input?: string) {
  const result = spawnSync('git', ['-c', `safe.directory=${root}`, '-C', root, ...args], { encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024, input, windowsHide: true })
  if (result.error || (result.status !== 0 && !(args[0] === 'check-ignore' && result.status === 1))) throw new Error('GIT_UNAVAILABLE')
  return result.stdout
}
async function collect(root: string) {
  const canonical = await realpath(root)
  const files: string[] = []
  let skipped = 0
  let visited = 0
  let complete = true
  async function walk(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (++visited > 5000 || files.length >= 1500) { complete = false; return }
      if (excluded.has(entry.name)) continue
      const target = resolve(directory, entry.name)
      if (!safePath(canonical, target) || entry.isSymbolicLink()) { skipped++; continue }
      const info = await lstat(target)
      if (info.isSymbolicLink()) { skipped++; continue }
      if (info.isDirectory()) await walk(target)
      else if (info.isFile()) files.push(target)
      if (!complete) return
    }
  }
  await walk(canonical)
  return { root: canonical, files, skipped, complete }
}
function location(text: string, offset: number) { const lines = text.slice(0, offset).split('\n'); return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 } }
const credentialPatterns = [
  { pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, code: 'PRIVATE_KEY' },
  { pattern: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, code: 'AWS_ACCESS_KEY' },
  { pattern: /(?:mongodb(?:\+srv)?|cloudinary|https?):\/\/[^\s/'"<>:]+:[^\s/'"<>]+@/g, code: 'CREDENTIAL_URL' },
  { pattern: /(?<![\w-])(?:api[_-]?secret|client[_-]?secret|pusher[_-]?secret|password|access[_-]?token|refresh[_-]?token|private[_-]?key|secret[_-]?access[_-]?key)\b["']?\s*[:=]\s*["'`]([^"'`\r\n]{8,})/gi, code: 'HARDCODED_CREDENTIAL' },
  { pattern: /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\b/g, code: 'JWT_LITERAL' },
  { pattern: /https?:\/\/[a-zA-Z0-9.-]+\.herokuapp\.com\b/g, code: 'LEGACY_HEROKU_URL' },
]
export async function scan(root: string, tool: 'check_env_leaks' | 'audit_wcag_buttons', maxFindings = 50): Promise<AuditResult> {
  const result: AuditResult = { ok: true, complete: true, scannedFiles: 0, skippedFiles: 0, findings: [], limitations: ['Static, bounded audit only; no guarantee of all secrets or full WCAG compliance. No source snippets or credential values are returned.'], error: null, analysis: { astFiles: 0, regexFiles: 0 } }
  try {
    if (tool === 'audit_wcag_buttons') result.limitations.push('Dynamic labels/expressions require browser review; CSS visibility, aria-labelledby references, focus order and full WCAG conformance are not established by this scan.')
    const collected = await collect(root)
    result.skippedFiles = collected.skipped
    result.complete = collected.complete
    const push = (finding: Finding) => { if (result.findings.length < maxFindings) result.findings.push(finding); else result.complete = false }
    if (tool === 'check_env_leaks') {
      const tracked = git(collected.root, ['ls-files', '-z']).split('\0').filter(Boolean)
      const envs = new Set([...tracked.filter(isEnv), ...collected.files.filter(isEnv).map((file) => normalize(relative(collected.root, file)))])
      if (envs.size > 100) throw new Error('ENV_LIMIT')
      const ignored = new Set(envs.size ? git(collected.root, ['check-ignore', '--no-index', '-z', '--stdin'], [...envs].join('\0') + '\0').split('\0').filter(Boolean).map(normalize) : [])
      for (const name of envs) {
        if (tracked.includes(name)) push({ path: name, line: 1, column: 1, code: 'TRACKED_ENV', message: 'Private environment file is tracked. Values were not read.' })
        else if (!ignored.has(name)) push({ path: name, line: 1, column: 1, code: 'UNIGNORED_ENV', message: 'Private environment file is not ignored. Values were not read.' })
      }
    }
    let totalBytes = 0
    for (const file of collected.files) {
      if (isEnv(file)) continue // Check Git status only; never read private env values.
      if (!textExtensions.has(extname(file)) && !['.gitignore', '.env.example'].includes(basename(file))) { result.skippedFiles++; continue }
      if (tool === 'audit_wcag_buttons' && !/\.[jt]sx$/.test(file)) continue
      // Dependency locks can grow with legitimate tooling; scan their full text
      // under a separate bound. Source limits and the 8 MiB total remain intact.
      const fileLimit = basename(file) === 'package-lock.json' ? 512 * 1024 : 256 * 1024
      const size = (await lstat(file)).size
      if (size > fileLimit) { result.skippedFiles++; result.complete = false; continue }
      totalBytes += size
      if (totalBytes > 8 * 1024 * 1024) { result.complete = false; break }
      // Recheck canonical path immediately before reading to reject symlink escapes.
      const canonical = await realpath(file)
      if (!safePath(collected.root, canonical) || (await lstat(file)).isSymbolicLink()) { result.skippedFiles++; continue }
      const handle = await open(file, 'r')
      const buffer = Buffer.alloc(fileLimit + 1)
      let length = 0
      try {
        while (length < buffer.length) {
          const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length)
          if (!bytesRead) break
          length += bytesRead
        }
      } finally { await handle.close() }
      if (length > fileLimit) { result.skippedFiles++; result.complete = false; continue }
      const bytes = buffer.subarray(0, length)
      if (bytes.includes(0)) { result.skippedFiles++; continue }
      const text = bytes.toString('utf8')
      const name = normalize(relative(collected.root, file))
      result.scannedFiles++
      if (tool === 'check_env_leaks') {
        if (/\.[cm]?[jt]sx?$/.test(file)) {
          for (const finding of astSecrets(name, text)) push({ path: name, ...finding })
          result.analysis.astFiles++
        }
        result.analysis.regexFiles++
        for (const { pattern, code } of credentialPatterns) {
          pattern.lastIndex = 0
          for (const match of text.matchAll(pattern)) {
            if (code === 'HARDCODED_CREDENTIAL' && ((match[1] ?? '').includes('${') || /^(?:your-|replace-|<|fixture-|fake-|dummy-|password123$|strong-password$)/.test(match[1] ?? ''))) continue
            push({ path: name, ...location(text, match.index), code, message: code === 'LEGACY_HEROKU_URL' ? 'Legacy Heroku URL literal found; value omitted.' : 'Potential credential literal found; value redacted.' })
          }
        }
      } else auditButtons(name, text, push)
    }
    if (!result.complete) { result.ok = false; result.error = 'SCAN_LIMIT: results are incomplete because a scan or finding limit was reached.' }
  } catch {
    result.ok = false; result.complete = false; result.error = 'SCAN_UNAVAILABLE: cannot safely inspect the project or Git status. No raw system errors are exposed.'
  }
  return outputSchema.parse(result)
}
function auditButtons(path: string, text: string, push: (finding: Finding) => void) {
  const source = parse(text, { sourceType: 'unambiguous', plugins: ['typescript', 'jsx'] })
  const attribute = (attributes: (t.JSXAttribute | t.JSXSpreadAttribute)[], name: string) => attributes.find((prop): prop is t.JSXAttribute => t.isJSXAttribute(prop) && t.isJSXIdentifier(prop.name) && prop.name.name === name)
  function hasName(element: t.JSXElement): boolean {
    for (const label of ['aria-label', 'aria-labelledby', 'title']) {
      const attr = attribute(element.openingElement.attributes, label)
      if (attr?.value && (!t.isStringLiteral(attr.value) || Boolean(attr.value.value.trim()))) return true
    }
    return element.children.some((child) => {
      if (t.isJSXText(child)) return Boolean(child.value.trim())
      if (t.isJSXExpressionContainer(child)) return !t.isJSXEmptyExpression(child.expression) && (!t.isStringLiteral(child.expression) || Boolean(child.expression.value.trim()))
      if (t.isJSXElement(child)) {
        const hidden = attribute(child.openingElement.attributes, 'aria-hidden')
        if (t.isStringLiteral(hidden?.value) && hidden.value.value === 'true') return false
        if (t.isJSXExpressionContainer(hidden?.value) && t.isBooleanLiteral(hidden.value.expression, { value: true })) return false
        return hasName(child)
      }
      return false
    })
  }
  function visit(node: t.Node) {
    if (t.isJSXElement(node)) {
      const opening = node.openingElement
      const tag = t.isJSXIdentifier(opening.name) ? opening.name.name : ''
      const add = (code: string, message: string) => push({ path, line: opening.loc?.start.line ?? 1, column: (opening.loc?.start.column ?? 0) + 1, code, message })
      if (tag === 'div' && attribute(opening.attributes, 'onClick')) add('CLICKABLE_DIV', 'Clickable div found; use a semantic button or review keyboard behavior.')
      if (tag === 'button' && !hasName(node)) add('BUTTON_WITHOUT_NAME', 'Button has no statically discoverable accessible name. Verify in a real browser.')
    }
    const record = node as unknown as Record<string, unknown>
    for (const key of t.VISITOR_KEYS[node.type] ?? []) {
      const value = record[key]
      const children = Array.isArray(value) ? value : [value]
      for (const child of children) if (child && typeof child === 'object' && 'type' in child) visit(child as t.Node)
    }
  }
  visit(source)
}
