import { afterEach, expect, it, vi } from 'vitest'
import { GoogleGenAI } from '@google/genai'
import { reviewWithGemini, requireSuccessfulToolResult } from './reviewer.js'
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const sha = 'a'.repeat(40)
function setup(steps: object[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            readOnly: true,
            sourceVerified: true,
            sourceSha: sha,
          }),
        ),
    ),
  )
  const create = vi.fn().mockResolvedValue({
    id: 'fixture-interaction',
    status: 'completed',
    steps,
    output_text: JSON.stringify({
      findings: [
        { path: 'src/changed.tsx', line: 2, code: 'BUTTON_NAME' },
        { path: 'src/old.tsx', line: 1, code: 'HEADING_ORDER' },
      ],
    }),
  })
  vi.spyOn(GoogleGenAI.prototype, 'interactions', 'get').mockReturnValue({
    create,
  } as unknown as GoogleGenAI['interactions'])
  const options = {
    apiKey: 'fixture-only',
    model: 'fixture-model',
    mcpUrl: 'https://preview.example.test/mcp',
    origin: 'https://preview.example.test',
    mcpToken: 'fixture-only',
    headSha: sha,
    changedPaths: ['src/changed.tsx'],
    signal: new AbortController().signal,
  }
  return { create, options }
}
it('SDK request construction is checked with doubles; requires both real-tool-shaped call/result pairs', async () => {
  const steps = ['scan_env_secrets', 'audit_wcag_route'].flatMap(
    (name, index) => [
      {
        type: 'mcp_server_tool_call',
        id: String(index),
        name,
        server_name: 'lab6_qa',
        arguments: {},
      },
      {
        type: 'mcp_server_tool_result',
        call_id: String(index),
        name,
        server_name: 'lab6_qa',
        result:
          name === 'scan_env_secrets'
            ? { ok: true, complete: true, findings: [], error: null }
            : {
                ok: true,
                violationCount: 0,
                violations: [],
                snapshot: {
                  captured: true,
                  bytes: 100,
                  sha256: 'a'.repeat(64),
                },
                cleanup: { pageClosed: true, browserClosed: true },
                error: null,
              },
      },
    ],
  )
  const t = setup(steps),
    result = await reviewWithGemini(t.options)
  expect(result.toolEvidence).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ name: 'scan_env_secrets', complete: true }),
      expect.objectContaining({ name: 'audit_wcag_route', violationCount: 0 }),
    ]),
  )
  expect(result.markdown).toContain('src/changed.tsx:2')
  expect(result.markdown).not.toContain('src/old.tsx')
  expect(result.markdown.split('\n').length).toBeGreaterThan(4)
  expect(t.create).toHaveBeenCalledWith(
    expect.objectContaining({
      model: 'fixture-model',
      store: false,
      tools: [
        expect.objectContaining({
          type: 'mcp_server',
          headers: expect.objectContaining({
            'MCP-Protocol-Version': '2025-11-25',
          }),
          allowed_tools: [{ tools: ['scan_env_secrets', 'audit_wcag_route'] }],
        }),
      ],
    }),
    expect.objectContaining({
      signal: t.options.signal,
      timeout_ms: 60000,
      retries: { strategy: 'none' },
    }),
  )
  const completed = await t.create.mock.results[0].value
  t.create.mockResolvedValue({
    ...completed,
    steps: steps.map((step) =>
      step.type === 'mcp_server_tool_result'
        ? { type: step.type, call_id: step.call_id, result: step.result }
        : step,
    ),
  })
  await expect(reviewWithGemini(t.options)).resolves.toMatchObject({
    interactionId: 'fixture-interaction',
  })
  t.create.mockResolvedValue({ ...completed, id: undefined })
  await expect(reviewWithGemini(t.options)).resolves.toMatchObject({
    interactionId: null,
    storage: 'store:false; no retrievable interaction ID is promised',
  })
  t.create.mockResolvedValue({
    ...completed,
    steps: steps.map((step) => ({
      ...step,
      name: `lab6_qa:${step.name}`,
      ...(step.type === 'mcp_server_tool_result'
        ? {
            result: {
              call_tool_result_json: JSON.stringify({
                structuredContent: step.result,
                isError: false,
              }),
              structured_content: step.result,
            },
          }
        : {}),
    })),
  })
  await expect(reviewWithGemini(t.options)).resolves.toMatchObject({
    toolEvidence: result.toolEvidence,
  })
  for (const invalidName of ['another:scan_env_secrets', 'evil:lab6_qa:scan_env_secrets']) {
    t.create.mockResolvedValue({
      ...completed,
      steps: steps.map((step) =>
        step.name === 'scan_env_secrets' ? { ...step, name: invalidName } : step,
      ),
    })
    await expect(reviewWithGemini(t.options)).rejects.toThrow(
      'REMOTE_TOOL_EVIDENCE_REQUIRED',
    )
  }
  t.create.mockResolvedValue({
    ...completed,
    steps: steps.map((step) =>
      step.type === 'mcp_server_tool_result'
        ? { ...step, name: 'unexpected_tool' }
        : step,
    ),
  })
  await expect(reviewWithGemini(t.options)).rejects.toThrow(
    'REMOTE_TOOL_EVIDENCE_REQUIRED',
  )
})
it('never marks inference without MCP results or a mismatched remote source SHA successful', async () => {
  const t = setup([])
  await expect(reviewWithGemini(t.options)).rejects.toThrow(
    'REMOTE_TOOL_EVIDENCE_REQUIRED',
  )
  t.create.mockClear()
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          readOnly: true,
          sourceVerified: true,
          sourceSha: 'b'.repeat(40),
        }),
      ),
    ),
  )
  await expect(reviewWithGemini(t.options)).rejects.toThrow()
  expect(t.create).not.toHaveBeenCalled()
})

it('rejects tool errors/incomplete reports and accepts SDK text-wrapped structured results', () => {
  const valid = { ok: true, complete: true, findings: [], error: null }
  expect(() =>
    requireSuccessfulToolResult(
      { content: [{ type: 'text', text: JSON.stringify(valid) }] },
      'scan_env_secrets',
    ),
  ).not.toThrow()
  for (const value of [
    { isError: true, structuredContent: valid },
    { is_error: true, structured_content: valid },
    { call_tool_result_json: JSON.stringify({ isError: true }), structured_content: valid },
    { call_tool_result_json: 'not-json', structured_content: valid },
    { ...valid, complete: false },
    {},
    'not-json',
  ])
    expect(() =>
      requireSuccessfulToolResult(value, 'scan_env_secrets'),
    ).toThrow()
  expect(() =>
    requireSuccessfulToolResult(
      {
        ok: true,
        violationCount: 0,
        violations: [],
        snapshot: { captured: true, bytes: 1, sha256: 'a'.repeat(64) },
        cleanup: { pageClosed: true, browserClosed: false },
        error: null,
      },
      'audit_wcag_route',
    ),
  ).toThrow()
})
