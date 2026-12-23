import { parse } from '@babel/parser'
import * as t from '@babel/types'
import { GateError, reviewPatch, type Proposal } from './patch.js'

// Deliberately narrow: one aria-label string on one existing JSX button, no other edit.
export async function reviewA11yPatch(root: string, proposal: Proposal) {
  if (!/\.[jt]sx$/.test(proposal.path)) throw new GateError('A11Y_PATCH_SCOPE')
  const reviewed = await reviewPatch(root, proposal)
  const before = parse(reviewed.content, { sourceType: 'unambiguous', plugins: ['typescript', 'jsx'] })
  const after = parse(reviewed.output, { sourceType: 'unambiguous', plugins: ['typescript', 'jsx'] })
  const openings = (tree: t.Node) => {
    const found: t.JSXOpeningElement[] = []
    function visit(node: t.Node) {
      if (t.isJSXOpeningElement(node) && t.isJSXIdentifier(node.name, { name: 'button' })) found.push(node)
      const record = node as unknown as Record<string, unknown>
      for (const key of t.VISITOR_KEYS[node.type] ?? []) for (const child of [record[key]].flat()) if (child && typeof child === 'object' && 'type' in child) visit(child as t.Node)
    }
    visit(tree); return found
  }
  const originals = openings(before); const changed = openings(after)
  if (originals.length !== changed.length) throw new GateError('A11Y_PATCH_SCOPE')
  let valid = false
  originals.forEach((button, index) => {
    if (button.attributes.some(attr => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && ['aria-label', 'aria-labelledby'].includes(attr.name.name))) return
    const attr = changed[index]!.attributes.find(attr => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name, { name: 'aria-label' }))
    if (!t.isJSXAttribute(attr) || !t.isStringLiteral(attr.value) || !/^[\p{L}\p{N} .,!?:()-]{1,120}$/u.test(attr.value.value) || !attr.value.value.trim()) return
    const position = (button.start ?? -100) + '<button'.length
    const expected = reviewed.content.slice(0, position) + ' aria-label=' + JSON.stringify(attr.value.value) + reviewed.content.slice(position)
    if (reviewed.output === expected) valid = true
  })
  if (!valid) throw new GateError('A11Y_PATCH_SCOPE')
  return reviewed
}
