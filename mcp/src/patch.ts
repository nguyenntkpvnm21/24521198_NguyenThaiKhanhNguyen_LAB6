import { createHash } from 'node:crypto'
import { lstat, readFile, realpath, open } from 'node:fs/promises'
import { resolve, relative, isAbsolute, sep, extname } from 'node:path'
import { parsePatch, applyPatch } from 'diff'
import { z } from 'zod'
import { redacted } from './redaction.js'

export const proposalSchema = z.object({ path: z.string().min(1).max(240), baseSha256: z.string().regex(/^[a-f0-9]{64}$/), diff: z.string().min(1).max(64 * 1024) }).strict()
export type Proposal = z.infer<typeof proposalSchema>
export const sha256 = (text: string | Buffer) => createHash('sha256').update(text).digest('hex')
export const fingerprint = (proposal: Proposal) => sha256(JSON.stringify([proposal.path, proposal.baseSha256, proposal.diff]))
export class GateError extends Error { constructor(readonly code: string) { super(code) } }
const sensitiveLiteral = (text: string) => /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text) || /(?:mongodb(?:\+srv)?|cloudinary|https?):\/\/[^\s/'"<>:]+:[^\s/'"<>]+@/.test(text) || /(?<![\w-])(?:api[_-]?key|api[_-]?secret|client[_-]?secret|password|access[_-]?token|refresh[_-]?token|private[_-]?key|token|secret)\b["']?\s*[:=]\s*["'][^"'\r\n]{8,}["']/.test(text)
export async function sourceFile(root: string, path: string) {
  if (isAbsolute(path) || /[\\:]/.test(path) || [...path].some(char => char.charCodeAt(0) < 32) || path.split('/').some(part => !part || part === '..' || part.startsWith('.') || ['node_modules','dist','dist-server'].includes(part))) throw new GateError('PATH_BLOCKED')
  if (/secret|credential|service[-_]?account|package-lock|yarn\.lock|pnpm-lock/i.test(path) || !['.ts','.tsx','.js','.jsx','.json','.md','.css','.html','.txt'].includes(extname(path))) throw new GateError('PATH_BLOCKED')
  if (path.startsWith('qa/evidence/')) throw new GateError('PATH_BLOCKED')
  const canonicalRoot = await realpath(root)
  const target = resolve(canonicalRoot, path)
  const local = relative(canonicalRoot, target)
  if (!local || local.startsWith('..' + sep) || isAbsolute(local)) throw new GateError('PATH_BLOCKED')
  let current = canonicalRoot
  for (const part of local.split(sep)) { current = resolve(current, part); const info = await lstat(current); if (info.isSymbolicLink()) throw new GateError('SYMLINK_BLOCKED') }
  const info = await lstat(target)
  if (!info.isFile() || info.nlink !== 1 || info.size > 256 * 1024 || await realpath(target) !== target) throw new GateError('FILE_BLOCKED')
  const bytes = await readFile(target)
  if (bytes.includes(0)) throw new GateError('BINARY_BLOCKED')
  const content = bytes.toString('utf8')
  if (redacted(content) !== content || sensitiveLiteral(content)) throw new GateError('SENSITIVE_CONTENT')
  return { target, content, sha256: sha256(bytes) }
}
export async function reviewPatch(root: string, raw: Proposal) {
  const proposal = proposalSchema.parse(raw)
  if (redacted(proposal.diff) !== proposal.diff || sensitiveLiteral(proposal.diff)) throw new GateError('SENSITIVE_PATCH')
  const source = await sourceFile(root, proposal.path)
  if (source.sha256 !== proposal.baseSha256) throw new GateError('STALE_PATCH')
  const patches = parsePatch(proposal.diff)
  if (patches.length !== 1 || patches[0]!.oldFileName !== 'a/' + proposal.path || patches[0]!.newFileName !== 'b/' + proposal.path) throw new GateError('PATCH_PATH_MISMATCH')
  const output = applyPatch(source.content, patches[0]!, { fuzzFactor: 0 })
  if (output === false || output === source.content || Buffer.byteLength(output) > 256 * 1024) throw new GateError('PATCH_INVALID')
  return { ...source, proposal, output, digest: fingerprint(proposal) }
}
export async function applyReviewedPatch(root: string, proposal: Proposal, approvedDigest: string, signal?: AbortSignal) {
  if (fingerprint(proposal) !== approvedDigest) throw new GateError('APPROVAL_DIGEST_MISMATCH')
  const reviewed = await reviewPatch(root, proposal)
  const handle = await open(reviewed.target, 'r+')
  try {
    const current = await handle.readFile()
    const stat = await handle.stat()
    const pathStat = await lstat(reviewed.target)
    if (sha256(current) !== proposal.baseSha256 || pathStat.isSymbolicLink() || stat.ino !== pathStat.ino || stat.dev !== pathStat.dev) throw new GateError('STALE_PATCH')
    const bytes = Buffer.from(reviewed.output)
    signal?.throwIfAborted()
    let offset = 0
    while (offset < bytes.length) {
      const { bytesWritten } = await handle.write(bytes, offset, bytes.length - offset, offset)
      if (!bytesWritten) throw new GateError('PATCH_WRITE_FAILED')
      offset += bytesWritten
    }
    await handle.truncate(bytes.length)
  } finally { await handle.close() }
  return { ok: true, path: proposal.path, sha256: sha256(reviewed.output), reviewedDigest: reviewed.digest }
}
