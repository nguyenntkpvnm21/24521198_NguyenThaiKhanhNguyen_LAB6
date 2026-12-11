# Project rules — Lab 6

- Scope: Ex 0.1–2.1, Sprint 1–2 only; no Ex 2.2+, Sprint 3, Homework, Redis, queues, roles or moderation.
- Stack: React 19/createRoot, strict TypeScript, Vite, plain CSS; Express 5, Mongoose 8, Firebase Modular/Admin, Zod, Pusher; independent TypeScript MCP stdio package.
- Keep Lab 5 files, data and services untouched. Use lab6 database, lab6_posts/lab6_upload_intents collections, lab6-evidence channel and server-controlled lab6 media prefix.
- Secrets belong only in ignored server environment files. VITE_* is public. Never log tokens, credentials or raw provider errors. Track only placeholder .env.example.
- Validate boundary data with Zod. Verify Bearer ID tokens with Firebase Admin; derive authorUid and username from verified identity, never client claims.
- Direct upload: browser → signed Cloudinary endpoint → JSON metadata → server verification → MongoDB. Backend reads only a bounded magic-byte range, never buffers/proxies a whole image. Enforce owner, type, size, provider, namespace, intent expiry and one post per intent.
- Cloudinary timestamp signatures are valid for one hour per provider documentation; a shorter server intent lifetime only limits metadata acceptance. Do not claim a response TTL changes provider expiry.
- Realtime: one publishing path after MongoDB persistence, from the create route. No Change Stream claim. Failed publication must not turn a saved post into an apparent failed write; duplicates must stay idempotent. No event-driven feed refetch.
- MCP: official SDK/API only; stdout protocol, stderr diagnostics. Read-only tools, fixed repository root, no traversal/symlinks, bounded text files, redacted findings. Static accessibility checks are limited, not WCAG certification.
- Keep meaningful regression tests; reproduce observed failures before fixing where practical. Run typecheck/lint/test/build for web/API/MCP and real stdio client calls. Distinguish doubles, browser checks and real services in TASK_DECOMPOSITION.md.
- Commit coherent groups, update the task table and observed-failure audit; do not push. No duplicate reports or unsolicited evidence screenshots.
