import { parse } from '@babel/parser'
import * as t from '@babel/types'

export interface AstSecret { line: number; column: number; code: string; message: string }
const sensitive = /^(?:api[_-]?key|api[_-]?secret|client[_-]?secret|pusher[_-]?secret|password|access[_-]?token|refresh[_-]?token|private[_-]?key|secret[_-]?access[_-]?key|token|secret)$/i
function literal(node: t.Node | null | undefined): string | undefined {
  if (t.isStringLiteral(node)) return node.value
  if (t.isTemplateLiteral(node) && node.expressions.length === 0) return node.quasis.map(part => part.value.cooked ?? '').join('')
  if (t.isBinaryExpression(node, { operator: '+' })) { const left = literal(node.left); const right = literal(node.right); if (left !== undefined && right !== undefined) return left + right }
  if (t.isTSAsExpression(node) || t.isTSSatisfiesExpression(node) || t.isTSNonNullExpression(node)) return literal(node.expression)
  return undefined
}
function name(node: t.Node | null | undefined): string | undefined {
  if (t.isIdentifier(node) || t.isJSXIdentifier(node)) return node.name
  if (t.isMemberExpression(node)) return node.computed ? literal(node.property) : name(node.property)
  return literal(node)
}
export function astSecrets(path: string, text: string): AstSecret[] {
  const tree = parse(text, { sourceType: 'unambiguous', plugins: [['typescript', { dts: /\.d\.[cm]?ts$/.test(path) }], 'jsx'] })
  const findings: AstSecret[] = []
  function check(key: t.Node, value: t.Node | null | undefined) {
    const label = name(key); const candidate = literal(value)
    if (!label || !sensitive.test(label) || !candidate || candidate.length < 8 || /^(?:your-|replace-|<|fixture-|fake-|dummy-|password123$|strong-password$)/.test(candidate)) return
    findings.push({ line: key.loc?.start.line ?? 1, column: (key.loc?.start.column ?? 0) + 1, code: 'AST_HARDCODED_CREDENTIAL', message: 'Statically evaluated credential assignment/property; value redacted.' })
  }
  function visit(node: t.Node) {
    if (t.isVariableDeclarator(node)) check(node.id, node.init)
    if (t.isObjectProperty(node) && !t.isPattern(node.value)) check(node.key, node.value)
    if (t.isAssignmentExpression(node)) check(node.left, node.right)
    if (t.isJSXAttribute(node) && t.isJSXIdentifier(node.name)) check(node.name, t.isStringLiteral(node.value) ? node.value : null)
    const record = node as unknown as Record<string, unknown>
    for (const key of t.VISITOR_KEYS[node.type] ?? []) for (const child of [record[key]].flat()) if (child && typeof child === 'object' && 'type' in child) visit(child as t.Node)
  }
  visit(tree)
  return findings
}
