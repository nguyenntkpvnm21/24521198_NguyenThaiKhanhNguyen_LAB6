# Lab 6

Read project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and README.md before changes. Current authorization covers Ex 0.1 through Ex 2.2 and Sprint 1-3. No Homework. Work only in this independent repository; never modify Lab 5. Commit coherent changes; do not push this batch.

Stack: React 19/createRoot, strict TypeScript, Vite/plain CSS; Express 5, Mongoose 8, Firebase, Cloudinary and Pusher. Development QA CLI uses AI SDK 7 and the existing official MCP stdio server. No agent administration UI in the feed.

Setup: Node 24+, npm ci, npm --prefix mcp ci, npm --prefix qa ci. Preserve existing private env files; copy only missing placeholder names from .env.example. npm run api starts port 3006, npm run dev starts port 5176. See README for optional local Ollama setup; paid OpenAI credentials are not required.

Required checks: npm run typecheck, npm run lint, npm test, npm run build (all four packages). npm run qa:scan and npm run qa:acceptance exercise real MCP stdio. npm run qa:browser connects real Playwright MCP and Chrome DevTools MCP to an owned isolated Chrome profile. Ordinary npm run test:browser is separate. Do not repeat auth/provider writes unless affected or explicitly needed.

MCP exposes only check_env_leaks and audit_wcag_buttons, read-only with a fixed root, schemas and bounds. stdout is protocol only; diagnostics go to stderr without values. QA adds only safe file read and SDK-gated patch application locally, never a shell tool. At most 15 cumulative model steps; timeout and close transports in finally.

Patch approval must use native SDK user-approval. Display the exact unified diff and digest before asking. Pending/reject/cancel/no response never write targets. Allow one existing non-secret project text file; block traversal, symlinks, private env/credential files, stale base hashes and changed approval digests. Use temporary generated fixtures for approval demos, not deliberate app defects. Never default to approve.

Secrets stay in ignored server env files. No credentials, tokens, private keys or raw provider errors in source, frontend, logs, fixtures or evidence. Do not send sensitive file content to a model. Default QA provider is local Ollama; optional remote provider requires explicit configuration. Never invent live model results; label SDK/model doubles separately from real MCP/browser/services.

PR rules: describe the concrete behavior and validation, list remaining blockers and dependency risks, keep the task table accurate, and record only observed AI mistakes. Review git diff/status for unrelated changes, ignored env/build/runtime files and secret leaks before committing. No force audit fix, unsupported driver overrides or automatic major upgrades. Publish only on a fresh explicit request for this scope.
