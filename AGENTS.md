# Lab 6

Read project_rules.md, TASK_DECOMPOSITION.md, AI_FAILURE_AUDIT.md and README.md before changes. Scope: Ex 0.1 through Ex 3.1 and Sprint 1-3; no Ex 3.2 or Homework. Work only in this independent repository; never modify Lab 5. Preserve existing changes. Commit coherent changes; do not push this batch.

Stack: React 19/createRoot, strict TypeScript 7, Vite/plain CSS; Express 5, Mongoose 8, Firebase, Cloudinary and Pusher. Dev-only QA CLI uses AI SDK 7 and the existing official MCP stdio server. No agent administration UI in the feed.

Setup on Node 24.15.0: npm ci; npm --prefix mcp ci; npm --prefix qa ci; npm --prefix tooling/eslint ci. The isolated ESLint package uses its supported TypeScript 6 parser peer; app/MCP/QA typechecks stay on TypeScript 7. No force/legacy-peer-deps workaround. Preserve private env files; placeholders are in .env.example. npm run api starts port 3006; npm run dev starts port 5176.

Accepted QA verification: agent implemented; orchestration/approval tested with the existing mock model; MCP/browser called for real; real model inference not performed. Do not install Ollama, download models or buy API credit. Keep working provider adapters and architecture. Model inference/configuration is optional and is not an extra acceptance or CI prerequisite. Never mark real model PASS from a scripted model.

Required checks: npm run typecheck; npm run lint (actual ESLint recommended JS/TS rules, then existing Oxlint); npm test (existing Vitest suites); npm run build. npm run qa:scan and npm run qa:acceptance use real MCP stdio, with a scripted SDK model only in acceptance. Preserve historical Playwright MCP and DevTools MCP evidence under qa/evidence; ordinary Playwright tests do not prove MCP usage.

CI: .github/workflows/ci.yml runs on push, pull_request and workflow_dispatch, with read-only contents permission and a 15-minute job deadline. It installs the locked packages, runs the above checks plus scanner/approval acceptance, installs Chromium and runs npm run test:browser:ci. No model/provider secrets or running API are required. The browser suite reuses the existing feed UI regression with API fixture at isolated port 5177, blanks public Firebase/Pusher configuration, and never reuses the live dev server. Local Windows can set LAB6_BROWSER_PATH to installed Chrome; hosted CI uses Playwright Chromium. Auth/upload live tests remain explicit opt-in and are not part of CI. Do not repeat unaffected live service writes.

MCP exposes only check_env_leaks and audit_wcag_buttons: read-only, fixed root, validated input/output schemas, bounded scans. stdout is protocol only; sanitized diagnostics go to stderr. QA adds only bounded safe file read and SDK-gated patch application locally; never shell execution. Maximum 15 cumulative model steps, timeout and finally cleanup.

Native SDK user-approval must display the exact diff and digest first. Pending/reject/cancel/no response never write targets. Allow one existing non-secret project text file; block outside paths, traversal, symlinks, private/credential files, stale base hashes and changed digests. Demonstrate on generated temporary fixtures; never introduce app defects just for approval evidence.

Secrets stay in ignored server env files. No credentials, tokens, private keys or raw provider errors in source, frontend, logs, fixtures, workflow or evidence. Do not send sensitive content to a model. Clearly distinguish mocks/fixtures from real MCP, browser and service calls. Do not claim full WCAG certification from static/partial checks.

PR rules: describe final behavior and validation; state mock/live boundaries, unexecuted hosted CI and known dependency risks; keep task status accurate and record only observed AI mistakes. Check git diff/status for unrelated files and secret leaks. Keep Mongoose 8; no forced audit fixes, unsupported driver overrides or automatic major upgrades. No extra reports/screenshots. Publish only on a fresh explicit request for this scope.
