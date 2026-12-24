# Lab 6 — Task decomposition


## Current: Bonus A1–A4

Current follow-up: the user has explicitly consented to Google's receipt of the QA-only temporary MCP token/redacted audit data; resume remote diagnosis without asking again. A hosted PR race in the offline UID handoff was reproduced RED and fixed with a coalesced pending flush plus unmount guard. Local122 regressions (37 web/37 API/14 MCP/27 QA/7 Bonus), full typecheck/lint/build, the original six browser fixtures and ten repetitions of the failing offline case PASS; see [handoff proof](qa/evidence/bonus/a1-queue-handoff.json). New exact-SHA hosted acceptance is required for this correction; prior120-test CI records remain historical.

Latest hosted evidence: [Actions51576633226](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51576633226) PASS on `5a1f133dc3ac36beaa7d13ea4be360e65be4d731`: all120 regressions, six browser fixtures, real ephemeral SQL, stdio/approval and Docker preview. [CI gate evidence](qa/evidence/bonus/a3-hosted-ci.json) / [actual container snapshot/trace](qa/evidence/bonus/a3-ci-preview.json): LCP28ms, INP16ms, CLS0, Lighthouse100. These are isolated Actions-container fixture measurements, not the hosted social app or model inference.

Gemini key/model discovery and fixed-prompt smoke succeeded. A first remote-MCP attempt returned400 without a completed review; cause remains undetermined. Further MCP-token/audit transfer to Google was explicitly blocked by automatic approval review and awaits the user's separate consent. The previously exposed QA-only temporary token was rotated and the owned preview/tunnel stopped; no production credential was involved. Keep A3 PARTIAL and do not infer model success from green CI. Under store:false, a server interaction ID may be absent; receipt now uses null rather than enabling storage/inventing an ID.


2026-12-24 publication update: user authorized Bonus branch pushes and configured Gemini key. Branch/draft PR1 are now published, main untouched. Initial hosted51575383010 failed cold typecheck; corrected optional E2E runtime import and local no-dist typecheck PASS. New hosted acceptance pending. Separate auto-review requires user confirmation before transferring the QA-only MCP bearer token/audit data to Google; basic fixed-prompt inference is not remote-MCP acceptance.

A3 follow-up: HTTP audit defaults now match configured preview and source provenance is revalidated per request (dirty/mismatched checkout fails closed). Added persistent read-only credential-free review preview (3097/3096), optional exact-SHA manual CI dispatch calling the reusable reviewer after all checks, and a sanitized real-inference receipt (not yet generated). All120 regressions, full typecheck/lint/build and actionlint PASS. Actual HTTP/Chromium + Git source-proof acceptance PASS on0232ad6: default3097 route0 violations, dirty503/409, recovery and listener cleanup; see qa/evidence/bonus/a3-source-bound-preview.json. Explicit branch-push confirmation and Gemini Free Tier key are pending after an automatic push rejection; do not mark hosted/model acceptance PASS.

Implementation commit: `d57c8bd497b8a585517f7ad57f3772f25eab3f29`; evidence and this status are recorded separately. No Bonus push/deploy.

Authorization: local implementation/verification and coherent commits on `bonus/advanced-a1-a4`; no new push/deploy or paid inference. Historical EX/HW closeout sections below remain evidence for those milestones, not a claim that Bonus ran on their hosted SHA.

| Requirement | Status | Implementation → verification / limitation |
| --- | --- | --- |
| A1 useOptimistic/replay | PASS local + services | `useFeed`, uploader, API unique UID/request index → 120-test suite, optimistic race/rollback doubles, genuine upload replay 200/conflict 409 |
| A1 offline queue | PASS browser fixture | IndexedDB Blob/caption, explicit consent, UID split, fresh auth, retry/expiry bounds → actual storage/reload/online event; auth/provider/API are doubles. No token persistence or service-worker claim |
| A2 SQL governance | PASS local real PostgreSQL | Prisma relations/FKs/index/immutable ledger and Firebase guard → real SQL triggers/role/revoke/replay; actual Firebase member403/moderator201 API. Development DB owner is not a production least-privilege role |
| A2 Mongo Change Streams | PASS real services | Bonus collections/channel/media only; tracker transactional outbox + native cursor, route publication disabled → genuine upload and two-tab tracker/replay/reload with 0 event-driven GETs |
| A3 transport/preview/review code | PASS local checks, PARTIAL acceptance | Real SDK HTTP guards/list/call/Chromium/cleanup, real local snapshot/CDP trace; Gemini and human-gated COMMENT adapter tested with doubles. CI Docker prepared and actionlint PASS; no hosted Bonus run/container result |
| A3 Gemini/remote PR review | PENDING configuration/authorization | No real inference, no public exact-SHA MCP preview or actual protected-environment review. Need private settings and explicit inference opt-in, no purchases/installations. Existing agreed QA remains mock-model/real-MCP |
| A4 hardening/RAF/a11y | PASS scoped local checks | CSP/HSTS/nosniff/CORS/magic bytes, synthetic token batching/cancel, keyboard/mobile regressions; local Lighthouse100/CSP0. No full WCAG/EAA, real-model stream performance or HSTS preload-registration claim |

Verification: typecheck/lint/build PASS; **120 regressions** (35 web, 37 API, 14 MCP, 27 QA, 7 Bonus), **6 browser fixture tests** PASS; real stdio scans and SDK mock approval PASS. Real-service upload post **6b2ccd8097ba6afcc7984b53**: Firebase → signed direct PNG → actual metadata/magic bytes → Mongo owner/media match → CDN/reload → one card/event each tab, event GETs0; exact replay200/conflict409; PostgreSQL moderator authorization also exercised. Tracker is demo content persisted/published through actual Mongo transaction/Change Streams/Pusher; replay two events each tab and still one match, GETs0, reload persists.

Evidence index: [acceptance](qa/evidence/bonus/acceptance.json), [offline](qa/evidence/bonus/a1-browser-fixture.json), [SQL](qa/evidence/bonus/a2-postgres.json), [tracker](qa/evidence/bonus/a2-tracker-live.json), [real upload](qa/evidence/bonus/live/live-summary.json), [protocol/roles](qa/evidence/bonus/live/bonus-protocol.json), [local preview](qa/evidence/bonus/a3-preview.json), [audit](qa/evidence/bonus/dependencies.json). Screenshots are in the same directory and `live/`; no new report created.

Preview metrics are one local fixture session: **LCP92ms, INP24ms, CLS0**, Lighthouse Accessibility100, captured ariaSnapshot/CDP trace; no hosted/RUM result. Raw trace stays ignored. Runtime audit remains 2 critical application entries; Bonus also has 4 high inherited CLI/optional-peer entries (Effect/mysql2), exact upstream pins prevent an ordinary compatible update. See README/advisory evidence; no audit-clean claim.

Run locally: web **http://127.0.0.1:5180/**, API **http://127.0.0.1:3010/api/v2/health**, native PostgreSQL **5546**. `npm run bonus:postgres` then `npm run bonus:dev`; stop only these owned processes. `.env.bonus.local` and local PG owner metadata are ignored. No Lab 5/capstone source/Git/deployment changed.

---

Historical accepted scope: HW3 closeout with authorized normal origin/main pushes, exact-SHA GitHub Actions, real production-preview Sentry verification and review of the existing Lab 6 Free Render deployment. Preserve EX/HW1/HW2/history/gates; no force-push, paid resources, report, Bonus/S3T Pulse or Lab 5 changes. Earlier no-push/local-only statements are historical. Canonical filename: **TASK_DECOMPOSITION.md**.

**Nghiệm thu chức năng Ex 1.1, Ex 1.2 và Sprint 2: PASS bằng browser/dịch vụ thật.** API đã restart qua `npm run api`, mọi biến bắt buộc có mặt; health `ready`, `missing: []`. Không còn blocker cấu hình/upload. Rủi ro dependency Mongoose 8 còn mở, không đánh dấu npm audit sạch.

| Mục | Yêu cầu / tiêu chí nghiệm thu | Code và test tự động | Dịch vụ thật / trạng thái | Commit liên quan |
| --- | --- | --- | --- | --- |
| Ex 0.1 | Firebase Modular đăng ký/login/logout; Zod; native dialog/useId/label; listener ổn định/cleanup | PASS. Typing không subscribe lại và StrictMode cleanup được đo bằng SDK double; Chrome kiểm tra bàn phím/focus | PASS: người dùng xác nhận bốn thao tác auth gồm reload. Agent đã kiểm tra lại auth thật/reload, Firebase Admin chấp nhận token; tài khoản thử được xóa | 6afd19c, 9e7fca4, a7d5425, d27eaed |
| Ex 0.2 | Native FormData; payload Zod; prepend/dedup; cleanup; không refetch vì event/input/Like/Verify | PASS: payload sai, replay, cleanup, response/event dedup và race initial GET/delta | PASS: script publisher thật đã kiểm tra delta demo; nay thêm tuyến post đã lưu MongoDB → event thật → hai tab, không refetch | 8305839, 807f197, a95df17, d27eaed |
| Sprint 1 | Stories/feed/card responsive; demo minh bạch; accessible actions; preview/validation/loading/empty/error | PASS; Chrome 320/390/1280px, keyboard, Like/Verify/Share, preview. UI regression có fixture feed xác định | PASS: card từ post thật đã lưu hiển thị CDN, giữ sau reload. Nội dung nghiệm thu ghi rõ DEMO/không phải bằng chứng thật | 8305839, 9e7fca4, a95df17, d27eaed |
| Ex 1.1 | Auth media/sign; server key/owner; binary trực tiếp; kiểm tra type/size/resource/magic bytes, không buffer toàn file | PASS: 401, MIME/size, signed namespace/fields, bounded Range và magic bytes. Các nhánh adapter độc lập vẫn có doubles | PASS: PNG an toàn 22,991 bytes; sign 201 có Bearer; browser → Cloudinary 200, một upload XHR, một progress event byte đo được. Provider resource và Range/magic thật được xác minh; không lộ chữ ký/secret | 807f197, a95df17, d27eaed |
| Ex 1.2 | Auth/Zod posts; media đúng owner/provider/phạm vi; uid/username từ token; Mongo timestamps/index; GET giới hạn/idempotency | PASS: foreign/expired intent và các nhánh DB/provider failure bằng doubles; save trước publish; query limit tối đa 50 | PASS: post thử bên dưới nằm trong lab6.lab6_posts; authorUid = Firebase user đã xác minh, username/URL/caption/timestamps khớp, một document/intent. Retry metadata 200 cùng ID. Reload GET thật trả lại post. Invalid URL/uid field, unknown/unuploaded/misdeclared media bị từ chối thật | 807f197, a95df17, d27eaed |
| Sprint 2 | Sign → XHR binary → verified metadata → Mongo post → realtime; progress thật; retry/double-submit/dedup | PASS: upload failure không success, giữ input, metadata retry reuse intent, chống submit kép và initial-load race | PASS: post 201 + realtimePublished=true; tab A và B mỗi tab một event/một card; tab B không reload, hai tab không GET lại feed vì event; ảnh CDN và reload persistence PASS | 807f197, a95df17, d27eaed |
| Ex 2.1 | Independent TS MCP stdio; official SDK/input/output schemas; read-only scoped/redacted audit tools; recoverable error | PASS: 5 MCP tests về fake fixtures/redaction, JSX, symlink/limits và false positives | PASS: SDK client spawn stdio subprocess, list/call hai tool, validate output, invalid input/scan-limit isError và gọi tiếp sau lỗi. Static audit có giới hạn, không chứng nhận WCAG/không còn mọi secret | 046c2d2 |

## Bằng chứng nghiệm thu dịch vụ thật

Post giữ lại để người dùng chụp: **`6b1bb9af6fdaa044d96b78c9`**, nội dung/username ghi rõ Demo. Không ghi token, mật khẩu, giá trị cấu hình hoặc URL media chứa tên cloud vào tài liệu/log.

| Bước | Kết quả thực tế |
| --- | --- |
| Restart API / cấu hình | npm run api; required names present; health ready |
| Auth / chọn ảnh | Firebase login thật; preview PNG 640×360, 22,991 bytes |
| Sign / binary / progress | 201 Bearer → Cloudinary 200 trực tiếp; measuredEvents=1, không timer giả |
| Media / Mongo | Provider metadata + magic bytes thật PASS; DB lab6, authorUid/mediaUrl match, timestamps Date, một document |
| Hai tab | Tab A: 1 card/1 event; tab B: 1 card/1 event, không reload; event-driven feed GETs = 0 |
| Retry / reload / CDN | Retry 200 cùng post; GET sau reload trả post; ảnh CDN naturalWidth > 0 |
| Từ chối auth/input | Missing/wrong token 401; quá 5 MiB/sai MIME/metadata URL hoặc uid giả/intent không có: 400 |
| Từ chối media thật | Chưa upload, size khai báo lệch, MIME khai báo JPEG nhưng binary PNG an toàn: metadata 400, 0 post. Không thử file nguy hiểm |
| Từ chối tại browser | File quá lớn/plain text bị chặn trước Cloudinary; không upload binary/ghi DB |
| Cleanup | Xóa tài khoản Firebase thử và media bị từ chối do chính lượt test tạo; giữ post/asset thành công cho ảnh minh họa. Intent chưa dùng tuân theo TTL của repository |

Lượt đầu Cloudinary trả 401 khi API còn dùng phiên bản env trước đó; file env được cập nhật sau lúc process khởi động. Probe cấu hình hiện tại upload 200 và cùng code ứng dụng PASS sau restart. Không suy diễn lỗi vận hành này thành lỗi AI hoặc lỗi adapter.

## Kiểm tra cuối

- `npm run typecheck`, `npm run lint`, `npm run build`: PASS web/API/MCP. Chunk 509.28 kB giữ nguyên, chưa tối ưu theo yêu cầu.
- `npm test`: **30 PASS** = 14 web + 11 API + 5 MCP. Phần provider/SDK doubles được phân biệt với test stdio thật.
- `e2e/feed.spec.ts` với LAB6_LIVE_SERVICES=1: **3 PASS** (UI fixture feed; Firebase thật/reload; Pusher subscription thật).
- `e2e/upload-live.spec.ts` với LAB6_LIVE_UPLOAD=1 và env server: **1 PASS**, không mock API/Firebase/Cloudinary/MongoDB/Pusher; đối chiếu DB thật. Commit d27eaed.
- `npm audit` và `npm audit --omit=dev`: vẫn **2 critical entries runtime**, mongoose 8.24.13 → mongodb 6.20.0. Mongoose entry kế thừa mức độ từ driver; chi tiết advisory/patch/range ở README.

## Blocker / rủi ro còn lại

Không còn blocker nghiệm thu chức năng trong phạm vi Ex 0.1–2.1. Rủi ro security dependency chưa sửa trong ràng buộc giữ Mongoose 8: latest 8.24.13 yêu cầu mongodb ~6.20.0, registry chỉ có 6.20.0 trong range đó. Driver 6.22.0 vá riêng advisory timeout nhưng nằm ngoài range và không vá các advisory yêu cầu 7.8/7.9; không override. npm đề xuất Mongoose 9.13.4 → driver ~7.9, chưa được phép nâng major. Không chạy audit fix --force.

## Giao diện sẵn sàng chụp

- Web: http://127.0.0.1:5176/ → Dòng bằng chứng → card **Lab 6 nghiệm thu · Demo**; anchor `#post-6b1bb9af6fdaa044d96b78c9`.
- Ảnh CDN, caption Demo và card persisted sau reload; tab thứ hai nhận card không reload khi tạo bài mới.
- Dialog auth/user đăng nhập, chọn ảnh/preview, validation lỗi MIME/size. Progress hiển thị lúc upload thật, không giữ giả sau hoàn tất; ảnh nhỏ có thể hoàn tất rất nhanh.
- API: http://127.0.0.1:3006/api/v2/health — ready. Không tạo screenshot/report dư thừa; Lab 5 không thay đổi.

Quy tắc: project_rules.md. Lỗi AI thực sự: AI_FAILURE_AUDIT.md. Setup, live-test command và audit nguồn chính thức: README.md.

## GitHub submission through Ex 2.1 (historical)

Người dùng đã yêu cầu push toàn bộ lịch sử từ khởi tạo đến hết Ex 2.1 lên nhánh main của https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6. Không có Ex 2.2/Sprint 3/Homework. Chỉ .env.example placeholder được theo dõi; các env riêng tư, node_modules và build outputs bị ignore. Kiểm tra trước push: 93 blobs trong lịch sử, 0 private env path và 0 match với secret đang cấu hình; không in giá trị. Kết quả chức năng và rủi ro npm audit giữ nguyên như các phần trên.

## Ex 2.2 and Sprint 3 - agreed minimal verification scope (2026-12-13)

> Agent đã triển khai; kiểm thử điều phối/approval bằng mock model; MCP/browser đã gọi thật; chưa thực hiện inference model thật.

Baseline was checked at `main` / `c30d79b`, clean and synchronized with origin before this batch. The supplied older summary was stale: committed evidence already closes real Cloudinary/MongoDB/two-tab upload, so it is not treated as a current blocker. No report work continues. Lab 5 is untouched. This records the pre-publication state; the later authorized push and hosted CI are recorded below.

| Requirement | Implemented / evidence | Acceptance status |
| --- | --- | --- |
| Ex 2.2 agent SDK/tool loop | AI SDK 7.1.5 ToolLoopAgent, current v7 approval policy, 15 cumulative steps, deadline, redacted recoverable MCP errors, finally cleanup; CLI only | PASS implementation and orchestration/approval tests using the existing mock model. Real inference not performed and not required by the agreed minimal verification scope; no real-model PASS claim |
| Existing audit tools through real transport | Official MCP client 2.5.0, child stdio, actual list/call, output schema validation; no new MCP tools | PASS real MCP, independently of model availability |
| Approval gate | SDK approval request/response, exact reviewed diff digest, target bounds and base SHA-256, second check before write | PASS SDK + real MCP with scripted model: pending/reject/cancel 0 writes; approve 1 exact fixture write. No deliberate faults/patches in app source |
| Scanner negative fixtures | Synthetic random credential and bad temporary JSX; generated under ignored runtime fixture directory then removed | PASS real stdio: credential detected; CLICKABLE_DIV and BUTTON_WITHOUT_NAME; structuredContent matches schema; finding-limit isError true, later valid call succeeds |
| Playwright MCP | Actual 0.0.87 stdio server + owned Chrome CDP; snapshot and DOM evaluation | PASS signed-out running feed. Visible buttons named, two upload controls labelled, h1/h2/h3 structure. Not a complete WCAG audit |
| Chrome DevTools MCP | Actual 1.16.0 stdio + same isolated Chrome, console/network/performance trace | PASS. LCP 1221 ms; CLS 0.00; INP unavailable. No console errors/failed requests in capture; API 304 and persisted CDN images 200. Non-blocking issue: lazy images need explicit dimensions (3) |
| Sprint 3 complete acceptance | MCP, scanner fixtures, schema/isError/recovery, SDK approval and browser evidence are real where labelled; setup/tool/PR rules updated | PASS the agreed mock-orchestration/approval and real MCP/browser verification scope. Real inference not performed; no extra model-inference acceptance prerequisite is added |

Evidence files: `qa/evidence/sprint3-acceptance.json`, `model-status.json`, `playwright-accessibility.txt`, `playwright-dom-audit.txt`, `devtools-console.txt`, `devtools-network.txt`, `devtools-performance.txt`, `browser-summary.json`. Raw trace: `qa/.runtime/performance-trace.json.gz` (ignored, not committed). Fixtures, browser profile, node_modules, build outputs and all private env files are not committed.

Current browser scope is the running signed-out feed at http://127.0.0.1:5176/ (Dòng bằng chứng / Đăng bằng chứng). No auth or cloud writes were repeated because application/auth/media code is unaffected. Original live service acceptance above remains historical evidence. The npm runtime advisory risk above remains open; QA package install reported 0 vulnerabilities.

### Final verification and local commits

- Code/tooling commit: `de2c8c5` (`feat(qa): add SDK agent with scoped approvals and real MCP tooling`). Documentation/evidence was committed separately; this is the historical local-verification stage before the authorized publication recorded below.
- Final sequential checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`: **PASS**. **57 tests** = 14 web + 11 API + 6 MCP + 26 QA. QA tests cover cumulative 15-step limit, pending/reject/cancel/approve, stale and substituted patches, secret/outside/link boundaries, recoverable tool/schema errors, deadline/cancellation, late connection cleanup and redacted close failures. Model and MCP doubles in unit tests are explicit; real stdio acceptance is separate.
- `npm run qa:acceptance`: PASS with real MCP transports and scripted SDK model. Each approval run closed its MCP connection. Temporary synthetic fixtures were removed. `npm run qa:scan`: both real tools complete, 0 findings on the actual project after fixture cleanup.
- Optional live-inference CLI `npm run qa` previously reported no configured model, 0 writes and liveModelVerified false. This is a recorded verification boundary, **not a blocker** for the agreed mock-based acceptance or CI. No Ollama installation, model download or API credit is needed. The existing provider adapter is retained.
- Current audits: root **2 critical** (unchanged Mongoose/driver runtime path above); independent QA package **0 vulnerabilities**. Build retains unchanged 509.28 kB web chunk. No automatic dependency major upgrade.
- Pre-commit review: 0 tracked/unignored private env paths, 0 files matching configured private values; values were compared only in memory, never printed. Owned QA Chrome processes remaining: 0. User browser/profile, application auth/media code and Lab 5 were not modified.

## Ex 3.1 - CI and agent instructions (2026-12-13)

Start state: `main` / `d1c188a`, clean, two local commits ahead of origin. Scope now includes Ex 3.1 only beyond the earlier exercises; no Ex 3.2/Homework. No user changes were discarded. Provider adapters, ToolLoopAgent, 15-step budget, timeout/cleanup and SDK approval architecture are retained.

| Requirement | Implementation / boundary | Status |
| --- | --- | --- |
| AGENTS.md | Setup for locked installs; stack/scope; required checks; tools and native approval rules; secrets; mock/live distinction; CI commands and PR rules | Updated |
| Actual ESLint | Root lint runs ESLint 10.17.0 recommended JS/TS rules plus existing Oxlint. Isolated tooling uses typescript-eslint 8.75.0 with supported TS 6.0.3; application TS 7.0.2 is unchanged | Local lint PASS |
| GitHub Actions | `.github/workflows/ci.yml`; official actions pinned to verified v7 SHAs; Ubuntu 24.04, Node 24.15.0, locked installs, read-only contents, deadline; push/PR/manual triggers | Hosted GitHub Actions PASS for `2241dfe6acedbb914733e2c61fff351305b57a57`; see run 49089956359 below |
| Vitest and QA | Existing suites and mock-model approval fixture; real MCP stdio; no live inference or paid dependency | Existing scripts reused; explicit mock/real boundaries retained |
| Playwright | `test:browser:ci` selects the existing feed UI test; independent port 5177 and no live service config; API fixture; local installed Chrome vs hosted Playwright Chromium | Local CI-mode browser run: 1 PASS, no live auth/upload writes |
| Workflow check | Official actionlint 1.7.12 release binary; download checksum verified before execution; checks YAML, workflow fields, expressions and action inputs. ShellCheck/pyflakes unavailable and explicitly disabled locally; steps are direct npm commands | actionlint PASS (exit 0); not a hosted GitHub Actions run |

Previous real MCP/browser evidence files remain available under `qa/evidence`. Ordinary CI Playwright fixture coverage is not substituted for those MCP calls. Real model inference is unperformed, not marked PASS and not a blocker for the accepted mock-based scope. No Ollama/model installation or API-credit purchase occurred. Known Mongoose runtime advisories and the existing 509.28 kB chunk remain outside this CI change.

Remote verified: `origin` points to https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6. After explicit user authorization, fetched remote main, confirmed it was an ancestor, and ran `git push origin main` successfully. No force, remote overwrite, new remote or model secret setup was needed. The actual push-triggered hosted CI result is recorded below.

Final local verification for Ex 3.1: isolated ESLint `npm ci` PASS; `npm run typecheck` PASS; `npm run lint` PASS (ESLint plus Oxlint); `npm test` **57 PASS** (14 web + 11 API + 6 MCP + 26 QA); `npm run build` PASS; `npm run qa:scan` real stdio complete with 0 findings; `npm run qa:acceptance` PASS with mock model + real MCP (pending/reject/cancel 0 target writes, approve 1 exact fixture write, all connections closed); `npm run test:browser:ci` **1 PASS** in CI mode with installed local Chrome; actionlint **PASS**. These are local results; hosted Linux/Chromium subsequently passed separately for the exact SHA/run below. Historical `qa/evidence/model-status.json` remains an optional live-CLI diagnostic, not a current acceptance blocker.

## Published Ex 3.1 acceptance and Ex 3.2 preparation (2026-12-13)

- Starting state: main at `2241dfe6acedbb914733e2c61fff351305b57a57`, working tree clean, correct fetch/push origin, three local commits ahead. Fetched origin/main and checked ancestry before normal `git push origin main`; remote advanced from c30d79b to 2241dfe. No remote changes overwritten.
- **Actual hosted run:** [Lab 6 CI / 49089956359](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49089956359), exact head SHA `2241dfe6acedbb914733e2c61fff351305b57a57`, push event, main branch, workflow `.github/workflows/ci.yml`, job `checks`, conclusion **success**. GitHub REST runs/jobs responses were used; gh was not installed.

| GitHub-hosted gate | Observed conclusion |
| --- | --- |
| Checkout and Node setup | success |
| Application, MCP, QA and isolated ESLint locked installs | success (all four) |
| Typecheck | success |
| ESLint + Oxlint | success |
| Vitest | success |
| Build | success |
| Real MCP stdio scans | success |
| SDK mock-model approval fixture + real MCP stdio | success |
| Install Playwright Chromium | success |
| Playwright fixture UI regression | success |
| Post-job cleanup / complete job | success |

All conclusions above are from completed hosted job steps, not local results. No failure occurred in the implementation acceptance run, so no CI workaround/fix was introduced. The preserved unit/approval tests use the existing mock model; no live model inference is claimed. Hosted fixture Playwright does not repeat real auth/upload or establish new MCP-browser evidence. Existing actual MCP/browser evidence remains under qa/evidence.

README now maps the six groups from Lab 6 Web.pptx slide 16 to existing code, gives the requested 60s architecture/upload/security + 60s AI debugging/verification + 60s code/commit script, and includes dedup/cleanup/Zod/stdio/agent limits/approval/mock-limit questions. Ex 3.2 is **preparation documented**, not a claim that an oral defense occurred. No Homework, framework, database or new feature was added.

Remaining boundaries/risks: real model inference remains unperformed by agreement; prior browser trace has no INP; lazy-image dimension issue and 509.28 kB chunk remain unchanged; the previously documented two critical runtime Mongoose/driver audit entries remain open. Functional CI success does not clear these advisories. Documentation commits after the implementation SHA trigger separate CI; the implementation run remains pinned above and the latest published run is checked before reporting completion.

## Final EX closure review (2026-12-13)

- Confirmed the actual live-service evidence independently of CI: exported the existing capture to [qa/evidence/live-services/evidence.json](qa/evidence/live-services/evidence.json) with its original 11 December 2026 date, c30d79b baseline, source JSON SHA-256 and unchanged PNG hashes. The original capture ran before report creation was cancelled; this review only reuses its assets and does not resume report generation.
- Concrete captured chain for post `6b1bc0396fdaa044d96b78e8`: Bearer sign 201 -> direct Cloudinary binary 200 -> post 201; MongoDB lab6/lab6_posts authorUid/media URL comparisons true, one document per intent, real provider/magic checks true; tab A/B each one card and one event, 0 event-driven GETs and no tab-B reload; reload GET 200, post present and CDN decoded. Firebase registration/logout/login/reload assertions true and disposable account cleanup true. This is real service evidence, not an implication of passing CI.
- Kept the earlier independent live E2E post `6b1bb9af6fdaa044d96b78c9` and committed harness d27eaed as historical acceptance. Today's read-only DB/CDN check found both posts, one document per media intent, Date timestamps, an author UID and Cloudinary media, CDN HEAD 200; actual UID/URL values were not printed. No new auth/upload/post/realtime run was performed and no production data was changed.
- Reused eleven original images in qa/evidence/live-services; 09/10/11 are rendered views of actual logs, not raw service-console screenshots. A/B card crops are pixel-identical; independent tabs are established by the capture's real event/navigation/GET assertions, not by visual differences. README's compact index maps every EX/Sprint to its result, image/log and limits.
- Rechecked `npm audit`, `npm audit --omit=dev`, `npm ls mongoose mongodb --all` and registry metadata. Still **2 critical runtime package entries**: lab6 -> mongoose 8.24.13 -> mongodb 6.20.0. Mongoose inherits driver severity. Official advisories and all affected/patched ranges are in README; SRV GHSA-qmhq-mh7j-xr7c fixes at 7.8; timeout GHSA-77w5-j825-v4qm fixes at 6.22/7.8; OIDC GHSA-c5cf-gf4q-92vj fixes at 7.9.
- Exposure assessment, names/booleans only: URI uses SRV; attacker-controlled DNS responses are the critical issue's prerequisite and TLS does not prevent it. URI has no timeoutMS; code only sets serverSelectionTimeoutMS, which is different. No OIDC callback in connection code or OIDC URI mechanism/environment. No exploit attempt. Conditions are documented, not used to suppress installed advisories.
- **No compatible package fix is available within the approved Mongoose 8 contract**: latest 8 is 8.24.13, its declared mongodb range is ~6.20.0, and 6.20.0 is the only registry version in that range. Driver 6.22 is outside that range and is only a partial advisory fix; npm's Mongoose 9.13.4 / ~7.9 is an unapproved major migration. No code/dependency/lock change, force fix, unsupported override or advisory suppression was applied. **Dependency remediation OPEN: 2 critical entries.**
- Preserved: mock-model orchestration/SDK approval, real MCP/browser calls, no real inference; INP unmeasured, live defense not conducted. Ex 3.2 remains preparation only. 509.28 kB chunk and the lazy-image dimension observation remain unchanged. No features/Homework or duplicate report documents.

## EX deployment request (2026-12-13)

- Latest user request authorizes deploying the current EX web/API while preserving Mongoose 8, no Homework/new app features. Checked the actual Lab 6 slide deck: slides 3/11/15/33 contain security/CI criteria but no mandatory zero-critical npm-audit condition. The two known runtime entries remain explicitly open; no automatic major upgrade or false clean-audit claim.
- Added production-only static serving from dist, PORT support and 0.0.0.0 binding, plus build:deploy/start scripts. API authentication, media validation, database namespace, realtime path and mock-model verification remain the existing implementation.
- Added render.yaml: one Node Free service, existing external MongoDB/Cloudinary/Firebase/Pusher, private env/secret-file delivery and checksPass auto-deploy. Validated against Render's official JSON Schema with an installed Draft202012Validator; no extra project dependencies required.
- Meaningful production boundary test verifies frontend/assets and API coexist while private env, traversal/source and unknown API paths stay unavailable. Strict typecheck, ESLint/Oxlint, **58 regression tests** (14 web + 12 API + 6 MCP + 26 QA), full build and deployment-specific build PASS. One earlier local run had a native Windows worker exit without an assertion failure; unchanged affected-suite and full-suite reruns passed. No test/gate was removed or bypassed, and this native exit is not assigned to AI without evidence.
- Production process on a separate local port: health ready/missing [], frontend and hashed assets 200, real MongoDB feed 200 with two retained posts, private env/source paths 404; no new auth/upload/post writes. This is a local production smoke, not a hosted-deployment PASS.
- Sites was inspected but its HTTP-only Worker runtime cannot run this existing MongoDB TCP architecture. No replacement framework/database/site was created. Render connection/key is needed for the actual Node hosting publication. User was given step-by-step Account Settings/API key instructions; .env.deploy.local is ignored and values are never printed. The initially supplied key returned HTTP 401; a replacement subsequently returned 200 and resolved authentication. The actual Free service and successful hosted acceptance are recorded below.

### Hosted EX deployment completed

Render accepted the replacement key, then created only `lab6-24521198` / `srv-dcf9rb0473hc739ukpcg`, Node Free, Singapore, repo LAB6/main, autoDeployTrigger checksPass. Existing Lab 5 and other Render services were listed read-only and were not changed. Secrets were read locally and transferred directly over authenticated HTTPS into private Render environment/secret-file storage; no values were written to source or logs.

Actual URL: **https://lab6-24521198.onrender.com**. Deployment `dep-dcf9rbo473hc739ukqog` became live at `de6fea83d79682365bfed6660d70852d36438e65`; [GitHub Actions 49115209694](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49115209694) passed for the same SHA. Public health ready/missing [], frontend/assets/feed worked and private env/source paths returned 404. Initial immediate public smoke was unavailable; the next HTTP check and full real-browser acceptance succeeded without code changes. No hosted app defect was inferred from that transient observation.

[qa/evidence/deployment-summary.json](qa/evidence/deployment-summary.json) records the actual public-origin browser test: Firebase register/logout/login/reload; PNG 18,893 bytes; sign 201, direct Cloudinary 200, post 201; actual progress; DB lab6 owner/media/timestamp comparison and one document; tab A/B each one event/card, zero event-driven GETs, no tab-B reload, CDN decoded; reload GET 200 with persisted post. Retained public Demo post `6b1e9ef00aae96f1b709bcfe`; disposable Firebase account deletion confirmed. This was a newly affected production-origin/credential-delivery acceptance, kept separate from historical local E2E and fixture CI. No raw secrets or user UID/media URL values were logged.

No real model inference, no new MCP-browser claim, INP unmeasured, defense not performed, two audit entries still open. No new feature/Homework or paid resource. Documentation/evidence commits after the implementation SHA trigger regular CI and auto-deploy; the latest published/deployed SHA is checked before final handoff.


## Homework 1 - completed gap review and acceptance (2026-12-23)

Start: main / 73e888a, clean. EX acceptance 43e4eb8 is historical; later hosting commits are preserved. The implementation stage was local commits/necessary screenshots only. The later user-authorized HW1 push/hosted-CI closeout is recorded below; no HW2/HW3/Bonus or Lab 5 edits.

| HW1 requirement | Reused / added | Verification result |
| --- | --- | --- |
| React 19/createRoot, strict TS, input Zod, native auth dialog/form | Reused existing implementation | PASS typecheck, input/auth regressions and genuine Firebase login in the affected live flow |
| Incident Stories carousel | Added named previous/next, focusable horizontal list, ArrowLeft/Right and Home/End; no library | PASS component test and browser keyboard/buttons, responsive viewport checks (1280/390/320 px) |
| Accessible cards/actions/stable keys/console | Reused Like/Verify aria-pressed, Share, _id keys; pending card has status/aria-busy and disabled actions | PASS existing browser personal actions, pending integration tests, clean successful live-flow console |
| Native FormData/direct Cloudinary/measured progress | Reused signature -> browser XHR/FormData -> real media verification -> save | PASS real 22,991-byte PNG, 1 measurable progress event, sign 201 / binary 200 / post 201 |
| Optimistic creation/reconcile/rollback | Added separate client-only pending cards before POST; server-controlled mediaIntentId added to DTO/schema; no queue/new idempotency system | PASS deferred success, rollback/retained input/preview, metadata-only retry, double-submit, both response/event orders, initial-GET race, event-confirmed post retained after response loss; fixtures/doubles clearly labelled |
| Pusher delta/dedup/cleanup/no refetch | Reused existing subscription/cleanup/_id dedup; pending suppressed as soon as matching real intent arrives | PASS both race orders with doubles; genuine two-tab Pusher: 1 card/event per tab, tab B no reload, 0 event-driven GETs |
| Express 5/Mongoose 8/timestamps/createdAt index | Reused repository/models/guards; no major upgrade | PASS API regressions and genuine MongoDB author/media/timestamps/createdAt index; 1 document per intent |
| Every existing mutation protected | Reused Bearer guards on POST /api/v2/media/sign and POST /api/v2/posts | PASS missing/invalid/Basic/malformed token matrix before provider/repository/publish side effects; real missing/invalid tokens return 401 with no new post |
| No GridFS/dead Heroku/server secret exposure | Retained existing provider and private-env boundaries | No GridFS/Heroku source matches; private env ignored; real MCP scans complete with 0 findings; in-memory configured-secret check before commit (values never printed) |

Final local gates: typecheck PASS; ESLint/Oxlint PASS; **66 Vitest tests PASS** (22 web + 12 API + 6 MCP + 26 QA); build PASS; **2 browser fixture regressions PASS** via test:browser:ci, including new rollback/retry UI. MCP qa:scan uses real official SDK stdio: both tools complete, 0 findings. These local results are distinct from hosted Actions acceptance below. Build has the existing >500 kB warning (511.56 kB after the focus correction); no chunk work or dependency upgrade.

### New genuine browser/service acceptance

One affected opt-in HW1 flow passed at http://127.0.0.1:5176/. Retained Demo post **6b2bde5ae36a74223ed0d8e9** in lab6.lab6_posts; real Firebase login, direct Cloudinary upload and media magic verification, MongoDB owner/media/timestamps/index comparison, Pusher two-tab delivery, CDN decoding and reload GET 200 all PASS. Tab A/B each have 1 event/card, 0 event-driven feed GETs; tab B never reloads. Application page/console errors during the successful flow: 0. Disposable account deleted; successful Demo post/asset retained. New real-service responses are not mocked.

To capture the transient card, the browser test holds only the real metadata request before forwarding it unchanged. Cloudinary binary upload stays direct browser XHR; the saved response/DB/event are genuine. The reversed race and failure/rollback cases use explicit doubles and are not presented as live service failure experiments. The temporary browser fixture overrides auth/config/API only in Playwright routes, never app source; no Firebase/Pusher configuration leaks into its CI session. This is ordinary Playwright API, not a new Playwright MCP/DevTools MCP claim.

Evidence under qa/evidence/hw1: live-summary.json, cleanup.json, 01-stories-carousel-real.png, 02-optimistic-before-real-post.png, 03-confirmed-tab-a-real.png, 04-realtime-tab-b-real.png, 05-persisted-after-reload-real.png; 06-rollback-explicit-fixture.png is labelled mock auth/upload/API on the image. Screenshots are ready for the later HW1 report; no separate survey/report was created. The existing two critical runtime dependency entries remain OPEN (historical review in README); functional PASS is not a clean-audit claim. No functional/service blocker remains for HW1; the later authorized push and hosted-CI closeout are recorded below.


### HW1 publication and real hosted-CI closeout (2026-12-23)

- Checked `main`, clean working tree and exact remote `nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6`. Fetched before normal pushes; remote was an ancestor. Published requested `ed3bc97` and necessary fixes without force or remote-history overwrite.
- First run [51363206596](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51363206596) failed the existing Home/Stories browser assertion. CSS-only hypothesis `248a4ad` failed identically in [51364728108](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51364728108); original snap CSS was restored. Deterministic delayed-close fixture reproduced the real focus-restoration bug locally (RED), then guarded dialog-close handling fixed it (GREEN). Browser assertions were strengthened; no gate/test was removed, skipped or changed to continue-on-error.
- **Accepted application SHA: `afbaa97e5775cef428f62c82d9ef2ace708568ac`. Real GitHub Actions [51365997069](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51365997069) SUCCESS**. Actual run/job logs: typecheck PASS; ESLint/Oxlint PASS; **66 regressions PASS** (22 web + 12 API + 6 MCP + 26 QA); build PASS; actual MCP stdio scans PASS; SDK mock-model approval fixture PASS; **2 Chromium browser fixture tests PASS**. Hosted Ubuntu/Node 24.15, independent from earlier Windows/local results.
- Response/event order, rollback, retry and delayed-close scheduling use explicit doubles/fixtures; genuine Firebase–Cloudinary–MongoDB–Pusher evidence remains `qa/evidence/hw1/live-summary.json` and `cleanup.json`, real post `6b2bde5ae36a74223ed0d8e9`: one document/card/event per tab, zero event-driven refetches, CDN/reload PASS. No repeated provider writes for CI or the focus fix.
- **HW1 functional/CI acceptance COMPLETE. Two critical runtime dependency entries remain OPEN**, with no forced fix/major upgrade or clean-audit claim. No new report, screenshots, HW2/HW3/Bonus or Lab 5 change in this closeout. A documentation-only follow-up is pushed after recording this accepted application SHA; its own exact final-SHA run is independently checked before handoff, rather than assuming this run covers later commits.


## Homework 2 - implementation and local acceptance (2026-12-23)

Baseline checked: main / 08d97985b10e3412f0aef2e3778a3631550863fe, clean and synchronized with origin. The initial implementation stage authorized a separate HW1 PDF and local HW2 commit only; the later authorized publication/hosted-CI closeout and requested HW2 PDF are recorded below. No HW3/Bonus, app feature or Lab 5 edit.

| Requirement | Reused / added | Result |
| --- | --- | --- |
| scan_env_secrets, readOnlyHint:true | Existing bounded Git/regex scan + existing Babel AST for JS/TS assignments/properties, including constant-folded strings; ignored env values never read | PASS real stdio synthetic AST credential/redaction; tracked/unignored/ignored env and symlink/size regressions; no new parser (TS 7 has no createSourceFile) |
| audit_wcag_route, readOnlyHint:true | Existing Playwright family; isolated Chromium, real ariaSnapshot and computed role/name/label/heading checks, allowed-loopback origin and deadline | PASS real invalid fixture 3 findings, valid 0, running signed-out Lab 6 0 in limited scope; external redirect/URL blocked; timeout cleanup and subsequent recovery |
| propose_a11y_patch, readOnlyHint:false | Same guarded diff/path/base/digest code extracted once into MCP and re-exported by QA; one existing JSX button aria-label insertion only | PASS real stdio pending/reject/cancel 0 writes, approve 1 exact write; preview precedes decision; unsafe/stale/substituted/extra-change patches rejected |
| Native SDK approval / bounded agent | Optional HW2 profile in existing AI SDK 7.1.5 ToolLoopAgent; model and decisions scripted for acceptance, not real inference | PASS actual SDK + real stdio 0/0/0/1 writes, approve calls all 3 tools; exactly 15-step stop, zero writes and closed transport; non-TTY demo pending/0 writes |
| Typed protocol / EX compatibility | Exactly 3 default HW2 tools, input/output schemas, matching structuredContent; EX 2 tools preserved with --legacy; stdout protocol only | PASS actual modern stdio schema/error/recovery tests and unchanged EX behaviors; no HTTP transport or extra MCP tools |
| Tests / CI / evidence | Reused all old gates; new fixture acceptance runs after existing Chromium install | PASS local typecheck/lint, 73 regressions (22 web + 12 API + 12 MCP + 27 QA), build, 2 existing browser tests; CI-mode HW2 acceptance PASS with no live dev/provider/model config and no evidence overwrite |

Evidence: qa/evidence/hw2/acceptance.json (real stdio + browser, typed tool metadata, redacted synthetic findings, snapshot bytes/hashes, CSS locations, deadline/recovery, MCP/SDK approval decisions, step limit and cleanup). One compact JSON; the subsequently requested HW2 submission PDF reuses it. Actual page text/input values, secret values and raw browser/provider errors are not published. Demo via npm run hw2:demo displays exact diff/digest and only changes an isolated generated fixture; npm run hw2:acceptance verifies real browser/stdio; -- --ci skips the configured Lab 6 route and retains real evidence. Browser checks are the Lab 6 MCP tool using Playwright library, not additional separate Playwright MCP/DevTools MCP claims. Real model inference and provider writes are not performed/required.

Workflow parsed and compared against the HW1 version: every old gate, permission and setting preserved; only HW2 fixture acceptance added. Commands passed locally; hosted Actions was initially unrun; the later authorized result is recorded below. Legacy EX scanner/SDK approval was rerun with true stdio and historical evidence restored byte-for-byte; all fixtures cleaned. Build keeps 511.56 kB warning. The new MCP diff dependency was patched compatibly from its initial 8.0.2 selection to 8.0.4 for GHSA-73rr-hh4g-fpgx; independent MCP/QA installs report 0 vulnerabilities, while **the two known critical app-runtime Mongoose/driver entries remain OPEN**. No major dependency upgrade or clean-app-audit claim.

HW2 local acceptance COMPLETE, no functional blocker. HW1 PDF completed separately: 24521198_NguyenThaiKhanhNguyen_HW_1.pdf, two English pages with supplied prompt/repo links and three existing key screenshots; saved outside the repository. Implementation was committed locally as 42ce964; subsequent publication/CI is recorded below. No Homework 3.


### HW2 publication and hosted acceptance (2026-12-23)

- Verified clean `main` at requested `42ce964` and exact origin `nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6`. Fetched and verified remote ancestry before normal push; no force or remote changes overwritten.
- **Application SHA `42ce9647f32ca9cec027eb8a824cfc57f8551dc5`: GitHub Actions [51378920870](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51378920870) SUCCESS**. Run/job logs confirm typecheck, ESLint/Oxlint, **73 regressions (22 web + 12 API + 12 MCP + 27 QA)**, build, real EX stdio scans, existing mock approval, new HW2 MCP/Chromium acceptance and **2 browser fixture tests** all PASS. No failure repair, gate suppression or assertion removal was needed in this closeout.
- Actual hosted HW2 gate lists all 3 typed tools (readOnlyHint true/true/false). Real stdio/Chromium: invalid fixture 3 findings, valid 0; snapshot capture, timeout/redirect block, recovery and cleanup PASS. Direct MCP + native SDK branches prove **pending/reject/cancel 0 writes, approve exactly 1 reviewed patch**, with correct bytes and closed connections. The mock agent stops at 15 steps with 0 writes; no real inference is claimed.
- [qa/evidence/hw2/acceptance.json](qa/evidence/hw2/acceptance.json) remains the separate local real MCP/browser record, including the signed-out running Lab 6 route. CI intentionally uses temporary fixtures and does not repeat live auth/upload or require the dev server. Model/orchestration/acceptance decisions are mock/scripted; transport, browser and guarded filesystem operations are real.
- **HW2 functional/CI acceptance COMPLETE; two critical runtime dependency entries remain OPEN.** No HW3/Bonus/app feature. The requested English HW2 PDF is being prepared outside source using the existing evidence; the user will supply its prompt link later. Do not invent/reuse a previous prompt URL. A documentation-only follow-up is pushed and its exact final-SHA Actions run independently verified before handoff; the implementation run above is pinned to its own SHA.


## Homework 3 — local acceptance (2026-12-23–24)

| Requirement | Reuse / addition | Verification / status |
| --- | --- | --- |
| Losing streak, standings, recent results | Added shared server/tracker-contracts.ts Zod schemas/derived rules and TrackerPanel; reused CSS/StoriesStrip | PASS: empty/one/many losses, win/draw reset, unfinished ignored, chronological sorting, duplicate/revised IDs, rank movement and exact penultimate; Vitest fixtures |
| MongoDB + Pusher delta | Reused database lab6 and existing single Pusher connection; added lab6_tracker, GET /api/v2/tracker and operator-only tracker:demo CLI | PASS real DB/Pusher: version 2 -> 3, match demo-ce1c2cb0-0102-4bab-a25b-a1e15742cb6a; direct Mongo document/version/unique-entry/timestamps compared in mongo-verification.json |
| Two tabs / reload / no duplicate or refetch | Incremental match upserts, newer-version standing, initial-GET buffering; replay/cleanup | PASS real service: both tabs 2 events including replay, 1 matching entry each, 0 event-driven GETs, no tab-B navigation, reload persisted. Out-of-order/malformed/error/timeout cases use explicit doubles/fixtures |
| Postmatch reaction Stories / keyboard / mobile | Reused accessible carousel with unique IDs/names and demo reactions | PASS keyboard and 390 px real browser; 390/320 px fixture checks. No real league data/API |
| Sentry React tracing/error handling/privacy | @sentry/react 11.29.0, browserTracingIntegration, React boundary/root handlers, outgoing allowlists; no request/form/identity collection | Code + privacy tests PASS; **real local app event/automatic trace PASS**, [LAB6-FRONTEND-1](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170447971/); DSN configured privately. Production delivery/source maps pending |
| LCP / INP / CLS | web-vitals 6.2.3, browser-session details view, real interaction | Local production build: LCP 92 ms, INP 24 ms, CLS 0.0006384965578715007. Earlier background-tab sample had no INP; foreground repeat yielded the recorded sample. Not production-user percentiles |
| Production preparation / accessibility | Existing build:deploy/start/render.yaml, optional DSN example; targeted contrast/brand-name fixes | Local Lighthouse 13.9.1 Accessibility **100/100**, no failed automated audits. No HW3 deployment or deployed Lighthouse claim; Render publication awaits later authorized push/config |
| Existing CI / compatibility | Existing workflow, all old gates, new tracker cases in Vitest + same browser suite | Local typecheck/lint/**98 regressions** (30 web + 28 API + 13 MCP + 27 QA)/build and **4 browser fixture tests PASS**; **1 real tracker E2E PASS**. Hosted HW3 Actions pending because no push authorized |

Evidence root: [qa/evidence/hw3/](qa/evidence/hw3/). Reuse 01/02 tracker tabs, 03 measured Web Vitals, 04 mobile and 05 actual Lighthouse report screenshot. live-acceptance.json is ordinary Playwright against actual MongoDB/Pusher with labelled demo football data, not MCP or mock services. mongo-verification.json independently reads the stored demo document. accessibility.json records local scope/tool/report hash. compatibility.json records real stdio and existing SDK/mock/browser gate reruns without overwriting historical evidence.

Boundaries: auth/Cloudinary uploads were unaffected and not repeated; prior real HW1 evidence remains valid. MCP/browser calls are real, agent orchestration/approval still uses the agreed mock model, real inference unperformed. Local Sentry receipt was subsequently verified in the follow-up below; HW3 hosted CI/deployment/deployed Lighthouse, production stack readability and oral defense remain open. **Two known critical runtime Mongoose 8/driver dependency entries remain OPEN**; no forced/major fix or advisory suppression. Current web chunk ~696 kB warning retained. No Bonus, S3T Pulse, new report or push.


### HW3 Sentry handoff acceptance (2026-12-24)

- User explicitly approved creating React/Vite project `lab6-frontend`. Official CLI sign-in/project creation and active DSN retrieval succeeded. Only `VITE_SENTRY_DSN` was added to ignored `.env.local`; existing values retained, no token/DSN printed or committed.
- Real app startup via `npm run api` and `npm run dev`; existing SDK/privacy filters loaded. One temporary DOM-handler exception produced event `5f7348983ef049e69e38768d1a264b84`, independently read back as issue [LAB6-FRONTEND-1](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170447971/). Title/message are intentionally generic/redacted. Outgoing event contains no user, request, extra or breadcrumbs. Fixture removed/browser closed.
- Automatic browser tracing also read back from Sentry after allowing a normal navigation span to end. Development sampling 1.0, production 0.1; errors/tracing only, no Replay/log capture additions. Evidence: [sentry-verification.json](qa/evidence/hw3/sentry-verification.json). Historical JSON that says DSN missing retains its original capture-time meaning.
- Follow-up local typecheck/lint/98 regressions/full build PASS. No dependency change, auth/upload rerun, push, hosted CI or deployment. Two known critical runtime entries stay OPEN.
- **Local Sentry transport/receipt closed. Production remains pending**: Render build DSN/release, approved source-map upload and fresh hosted event/readable frames. Current privacy-restricted event has one frame but no source context; no readable-production-stack claim. Test issue left open; no silent resolve.


### HW3 publication / production-preview / existing hosting acceptance (2026-12-24)

| Criterion | Actual result / evidence |
| --- | --- |
| Normal publication | Correct `main` and origin checked; fetched remote ancestry, no force or overwrite. Published code SHA **8806136f0c073943f252cf8a9ff79ea948334af3**, including 8da7b59/3238ffe |
| Hosted CI | [51398945376](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51398945376) **PASS on that exact code SHA**; 98 regressions + 4 browser fixtures, all original gates retained. [hosted-ci.json](qa/evidence/hw3/hosted-ci.json). No real-service/model secrets required; HW3 edge/fixture tests are in the existing pipeline |
| Production-preview Sentry receipt | Rebuild + production start on local 3016. Exact fixed HW3 label accepted by privacy filter, real DOM-handler exception sent through normal SDK init. Authenticated CLI confirms event c5dd8e54b4a4412480d38ac201ec7295/project/tags and [LAB6-FRONTEND-2](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170450499/); not merely local ID/HTTP 200. [sentry-production-verification.json](qa/evidence/hw3/sentry-production-verification.json) |
| Tracing / Web Vitals receiver | Naturally sampled production trace 3191e75f7ab64aaf8f921d76a15ef77a read back from Sentry, unchanged sampling 0.1. Explicit metric-span attributes confirm **LCP 388 ms, INP 128 ms, CLS 0.0006384965578715007**. Local preview session only, not hosted-user RUM; placeholder/aggregate zeros not counted |
| Existing hosting | Render Free lab6-24521198 auto-deployed code SHA 8806136 after checksPass; API health 200/ready/missing [], tracker 200/version 3. Correct repo/build/start/PORT/private env/secret-file names reviewed read-only; no paid resource, Lab 5 or hosting-env mutation. [deployment-review.json](qa/evidence/hw3/deployment-review.json) |
| Accessibility | **Hosted URL Lighthouse 100/100**, [accessibility-hosted.json](qa/evidence/hw3/accessibility-hosted.json); separate from local accessibility.json and browser-session Web Vitals. Automated partial audit, not certification |
| Subsequent hosted closure | DSN/configuration and real hosted receipt are now verified in the HW3-hosted milestone below. Two critical runtime entries remain open; source-map/release/readable-stack additions are outside this checkpoint |

UI: https://lab6-24521198.onrender.com/#man-dan-fc ; same-origin API /api/v2. Source/docs follow-up triggers separate CI; final-SHA verification is returned in the handoff. Existing fixture/mock vs real-service boundaries and earlier one real tracker E2E are preserved; auth/upload not repeated. **Two critical runtime entries remain OPEN**, no audit-clean claim. No new report/feature/Bonus or forced push.


### HW3-hosted Sentry final milestone (2026-12-24)

| Check | Actual hosted result |
| --- | --- |
| Deployment / health | Existing Free Lab 6 service; same code SHA `37b8861511fcca38b26071e578b77cd47b8e956e`, deploy `dep-dcm0t7uq1p3s73cmco90`. Reconciled only the missing DSN and rebuilt. Health 200/ready/missing [], tracker 200/version 3 |
| Source | https://lab6-24521198.onrender.com/#man-dan-fc ; actual hosted browser/SDK, no local app server or local receipt substitution |
| Real receipt | Event **e6c9ff1c5dde4008914e878f524cbb20**, Sentry received **2026-12-23T18:12:24.989875Z** = **2026-12-24 01:12:24 UTC+07:00**. [Exact receipt API](https://sentry.io/api/0/projects/nguyen-thai-khanh-nguyen/lab6-frontend/events/e6c9ff1c5dde4008914e878f524cbb20/), [LAB6-FRONTEND-2](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170450499/) |
| HW3-hosted label | Remote frame filename contains the unique HW3-hosted trigger marker. Existing safe message/qa_scope remain HW3 as enforced by the unchanged data filter. Exact new event/project/time/marker verified via authenticated CLI, not merely an ID or HTTP 200. Source URL is browser-observed; request URL stays redacted |
| Hosted tracing / Web Vitals | Remote trace **7cb14e63be2f4f139d4313387e56bc09**; actual explicit metric-span values **LCP 668 ms, INP 32 ms, CLS 0.0005107972462972006**, equal to the hosted browser-session view. Normal 10% sampling preserved; one hosted session, not local values or production percentiles |
| Cleanup / privacy | Only the temporary owned trigger script was supplied to the isolated test context; app/API/deployed SDK/Pusher/Sentry traffic real. Trigger removed/browser closed; no user/request/extra/breadcrumb/DSN/token content recorded |
| Evidence / scope | [sentry-hosted-verification.json](qa/evidence/hw3/sentry-hosted-verification.json), screenshots 06-tracker-hosted.png / 07-web-vitals-hosted.png. No source/dependency/workflow changes, source-map pipeline, full test rerun, new feature or report |

**Conclusion: HW3 functional acceptance, including hosted Sentry reception and hosted LCP/INP/CLS, PASS. Two known critical runtime dependency entries remain OPEN.** Previous 98-regression/4-fixture CI on the unchanged deployed code remains applicable; this checkpoint verifies hosted services separately. Historical local-only/missing-DSN records retain their capture-time meaning. Source maps/readable stack source context remain unconfigured and outside the requested scope.


A3 protocol interoperability: modern SDK clients remain2026-07-28 with mandatory Mcp-Method validation. The observed Gemini remote client omitted that header, so its binding defaults to explicitly supported2025-11-25 (BONUS_MCP_PROTOCOL_VERSION can select either supported version). Its compatibility leg uses the official stateless WebStandardStreamableHTTPServerTransport with enableJsonResponse:true, identical read-only tools and all existing guards/cleanup; it is not SSE and is not claimed as a native2026 Gemini client. Local14 MCP and7 Bonus tests, full typing/lint PASS; real Gemini retry is pending on the corrected source SHA.
