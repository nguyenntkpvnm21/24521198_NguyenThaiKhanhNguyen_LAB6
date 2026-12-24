# Lab 6 · Justice Journal

## Bonus A1–A4 — local implementation (2026-12-24)

Current follow-up: the user has explicitly consented to Google's receipt of the QA-only temporary MCP token/redacted audit data; resume remote diagnosis without asking again. A hosted PR race in the offline UID handoff was reproduced RED and fixed with a coalesced pending flush plus unmount guard. Local122 regressions (37 web/37 API/14 MCP/27 QA/7 Bonus), full typecheck/lint/build, the original six browser fixtures and ten repetitions of the failing offline case PASS; see [handoff proof](qa/evidence/bonus/a1-queue-handoff.json). New exact-SHA hosted acceptance is required for this correction; prior120-test CI records remain historical.

Latest hosted evidence: [Actions51576633226](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51576633226) PASS on `5a1f133dc3ac36beaa7d13ea4be360e65be4d731`: all120 regressions, six browser fixtures, real ephemeral SQL, stdio/approval and Docker preview. [CI gate evidence](qa/evidence/bonus/a3-hosted-ci.json) / [actual container snapshot/trace](qa/evidence/bonus/a3-ci-preview.json): LCP28ms, INP16ms, CLS0, Lighthouse100. These are isolated Actions-container fixture measurements, not the hosted social app or model inference.

Gemini key/model discovery and fixed-prompt smoke succeeded. A first remote-MCP attempt returned400 without a completed review; cause remains undetermined. Further MCP-token/audit transfer to Google was explicitly blocked by automatic approval review and awaits the user's separate consent. The previously exposed QA-only temporary token was rotated and the owned preview/tunnel stopped; no production credential was involved. Keep A3 PARTIAL and do not infer model success from green CI. Under store:false, a server interaction ID may be absent; receipt now uses null rather than enabling storage/inventing an ID.


Implementation commit: `d57c8bd497b8a585517f7ad57f3772f25eab3f29`; evidence and this status are recorded separately. No Bonus push/deploy.

Work is isolated on `bonus/advanced-a1-a4`, based on accepted HW3 `a90a7e9`. No Bonus push/deployment or paid inference has been performed; the submitted EX/HW deployment is unchanged.

| Item | Implemented and checked | Evidence / remaining limits |
| --- | --- | --- |
| A1 — optimistic / offline | React 19 `useOptimistic` action, stable UUID/content fingerprint, unique `(authorUid, clientRequestId)` and replay 200/conflict 409. Consented IndexedDB file/caption outbox, UID isolation, online flush and bounded retries | [Browser fixture](qa/evidence/bonus/a1-browser-fixture.json), [offline screenshot](qa/evidence/bonus/01-offline-queue-fixture.png); actual browser storage/WebCrypto, provider/auth/API doubles. [Real upload](qa/evidence/bonus/live/live-summary.json) and [protocol checks](qa/evidence/bonus/live/bonus-protocol.json) use genuine services. Reordered/error branches remain doubles |
| A2 — dual persistence / realtime | Prisma/PostgreSQL users, roles, joins and append-only moderation ledger; Firebase-derived identity and DB moderator guard. Separate Mongo Bonus posts/intents/tracker; tracker CAS + delta outbox in one transaction; native Change Streams is the only Bonus Pusher publisher | [Real SQL](qa/evidence/bonus/a2-postgres.json), [real authenticated review/upload](qa/evidence/bonus/live/bonus-protocol.json), [two-tab tracker](qa/evidence/bonus/a2-tracker-live.json), [tracker image](qa/evidence/bonus/06-tracker-streams-real.png). No Redis. Local SQL runs as development DB owner; production needs a separate least-privilege application role. Audit triggers do not prevent DB-admin DDL |
| A3 — remote MCP / advisory PR | Real stateless SDK Streamable HTTP; strict Origin/Host/Bearer/protocol guards, two read-only tools only. Isolated preview workflow, actual browser snapshots/CDP trace locally. Gemini Interactions adapter, exact-PR-SHA checks, bounded output and human-gated COMMENT publisher | [Preview](qa/evidence/bonus/a3-preview.json). HTTP/browser tests are real; Gemini request/publisher tests are doubles. **Partial:** no real inference, public exact-SHA MCP preview, protected-environment review or hosted Bonus CI/container run. No PR comment/approval/merge was sent |
| A4 — hardening / rendering | Magic-byte checks retained; exact CORS, production CSP, nosniff and TLS-only HSTS preload directive. Bounded RAF/startTransition text batching/cancellation, real-browser synthetic-token test; existing keyboard/mobile and accessible controls retained | Security regressions + [local preview](qa/evidence/bonus/a3-preview.json): Accessibility 100, CSP errors 0; LCP 92 ms / INP 24 ms / CLS 0 in one interacted local fixture session. Synthetic tokens are not live model streaming; no before/after speedup, full WCAG/EAA or domain-preload-registration claim |

Local verification: **120 regression tests** (35 web + 37 API + 14 MCP + 27 QA + 7 Bonus), **6 browser fixture cases**, typecheck/lint/build, actionlint, real stdio scans and SDK/mock approval acceptance PASS. Separate genuine-service checks: upload/Firebase/PostgreSQL role/Mongo/CDN/Pusher/reload PASS; tracker Mongo transaction/Change Streams/Pusher two tabs PASS. No new hosted-CI result is claimed.

### Run the Bonus locally

Node 24.15; retain the existing ignored `.env.local` / `.env.server.local` service configuration. Install from root: `npm ci`, `npm --prefix mcp ci`, `npm --prefix qa ci`, `npm --prefix tooling/eslint ci`, `npm --prefix bonus ci`, then `npm run build`. No real private env is included in Git.

1. Terminal A: `npm run bonus:postgres` starts the portable native PostgreSQL 17.12 engine on **127.0.0.1:5546**, applies migrations and stores its generated local credential only in ignored `.env.bonus.local` / `qa/.runtime`. It preserves an existing different DB configuration instead of overwriting it.
2. Terminal B: `npm run bonus:dev` starts **API http://127.0.0.1:3010** and **web http://127.0.0.1:5180/** after health is ready. `GET /api/v2/health` includes PostgreSQL/stream readiness. Use Ctrl+C for cleanup. Other labs' ports/services are preserved.
3. Demo tracker: `npm run bonus:tracker -- seed`, `npm run bonus:tracker -- update loss 9`, `npm run bonus:tracker -- replay`. These write only the Bonus state/outbox; the CLI never publishes directly. Moderator role operations are server/operator-only: `npm run bonus:roles -- grant <verified-test-uid>` / `revoke <verified-test-uid>`; never publish UIDs/credentials in evidence.
4. Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:browser:ci`, `npm run qa:scan`, `npm run qa:acceptance`, `npm run hw2:acceptance -- --ci`. `npm run bonus:preview` runs isolated fixture Express + real HTTP MCP/Chromium/CDP/Lighthouse; it does not deploy or call a model.

Bonus namespaces: MongoDB `lab6` collections `lab6_bonus_posts`, `lab6_bonus_upload_intents`, `lab6_bonus_tracker`, `lab6_bonus_events`; channel `lab6-bonus-evidence`; Cloudinary `lab6/bonus/…`; PostgreSQL database **lab6_bonus**. Default EX/HW namespaces and route publication remain available when Bonus flags are off. Stream retry is at-least-once; UI dedup handles replay. On publisher reconnect only, an explicit resync refreshes the baseline; individual data events never refetch the whole feed/tracker. Tracker outbox entries expire after seven days, so long outages require baseline resync.

Offline storage is opt-in, max 5 entries / 25 MiB total / 5 MiB each, per-UID visibility, up to 5 automatic attempts, manual retry/delete. Expiry is enforced on the owner's next queue access after seven days; closing the browser does not schedule automatic erasure. No tokens/signatures are persisted. The SHA-256 is a client retry fingerprint, not a server assertion of full-file integrity; media owner/metadata/magic-byte checks remain authoritative. Encrypted device storage and offline service-worker app caching are not implemented.

### A3 completion follow-up

Publication is now authorized: the Bonus branch and draft [acceptance PR1](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/pull/1) are published; main/deployment are unchanged. The first real [CI run51575383010](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51575383010) exposed a cold-checkout generated-module import and failed typecheck. The correction passes [cold local typecheck](qa/evidence/bonus/a3-cold-typecheck.json); a new hosted run is required. Gemini key/model discovery and a fixed-prompt Interactions smoke completed, but remote-tool inference is not accepted. Exporting the QA-only temporary MCP token/audit data to Google is separately pending explicit user confirmation after automatic approval review blocked the diagnostic call.


Remote review readiness now includes `npm run bonus:review:preview`: a persistent signed-out fixture web on loopback3097 and the existing read-only HTTP MCP on3096, for a separately authorized HTTPS endpoint. It builds its own static bundle with Firebase/Pusher/Sentry disabled and with no model/DB/signing credentials passed to Vite. No service mutation or production-data access is available in this fixture. HTTP tools use the configured loopback preview as their actual default URL. Source SHA and clean Git status are rechecked before every HTTP tool request; a changed checkout fails closed rather than presenting stale provenance.

The existing CI now accepts an optional explicit manual A3 dispatch (`bonus_pr_number`, exact `bonus_head_sha`, `bonus_publish_review`). Its ordinary push/PR runs do not call Gemini. After every existing check passes, the reusable review workflow can analyze the explicitly dispatched reviewed Bonus SHA without first merging application code into main. The head must match the dispatch SHA; fork events cannot enter this secret-bearing path. The protected human environment remains required before COMMENT. Generated `bonus/review-receipt.json` records only the real interaction ID/model/exact SHA and validated MCP result metadata, and is ignored by Git; it will not exist as real evidence until an actual inference succeeds.

Actual local [source-bound preview acceptance](qa/evidence/bonus/a3-source-bound-preview.json) PASS on `0232ad6`: real HTTP MCP and Chromium audited the configured default3097 route (0 findings/violations), an owned temporary untracked fixture made health503 and tool requests409, removal restored service, and both listeners closed. No application source fault, production mutation, public endpoint or model call was used. All120 regressions, full typecheck/lint/build and actionlint passed again for this follow-up.

A new Bonus publication request was rejected by automatic approval review because the earlier scope was local-only; explicit branch-push confirmation is pending. GitHub/Render stored access is available; Gemini account/key setup and actual hosted/model review remain pending. The latest PDF is a partial-status snapshot, not full Bonus acceptance.

### Optional A3 configuration — not required for existing QA/CI

SDKs: MCP server/client **2.5.0**, Node adapter **2.1.2**; `@google/genai` **3.12.0**, Prisma/client/pg adapter **7.10.1**. [Gemini Interactions](https://aistudio.google.com/docs/interactions-overview) is configured server-side with `store:false`, snake_case MCP tool fields and no hardcoded model. Existing QA continues to use the agreed mock model and real stdio/browser calls, max 15 steps, native SDK approval; pending/reject/cancel produce zero writes and approve applies one exact fixture patch.

For a separately authorized real A3 run, configure only private server/GitHub settings: `GEMINI_API_KEY`, `BONUS_GEMINI_MODEL`, `BONUS_MCP_PUBLIC_URL`, `BONUS_MCP_ORIGIN`, `BONUS_MCP_TOKEN`, `BONUS_REVIEW_HEAD_SHA`, `BONUS_PR_NUMBER`; set `BONUS_ALLOW_GEMINI=1` only to opt in. The public HTTPS endpoint must expose `/mcp` from a clean checkout matching the exact SHA, audit its own loopback preview (`LAB6_AUDIT_ORIGIN`), and allow only the two read-only tools. Start with `npm run bonus:mcp`, run review with `npm run bonus:review`. No key, hosting/tunnel or inference was purchased/configured in this round. `GITHUB_TOKEN` is the workflow-generated token, not a frontend value.

The prepared `bonus-review.yml` is disabled for automatic runs unless repository variable `BONUS_REVIEW_ENABLED=true`. It validates same-repository open PR/current head, runs trusted-main code in the credential-bearing job, and publishes only an advisory COMMENT after the `bonus-pr-review` environment has actual required reviewers. Fork PRs never enter the credential-bearing review job; provider credentials are absent from container/browser fixture CI. No auto-merge. The isolated preview Dockerfile is CI-only, not the Render deployment; Docker execution remains unverified locally/hosted in this round. Existing CI gates/assertions are preserved.

### Dependency disposition for the Bonus

[Fresh audit evidence](qa/evidence/bonus/dependencies.json): application still has **2 critical runtime entries**: `mongoose@8.24.13 -> mongodb@6.20.0`; the detailed advisory table below remains applicable. npm now proposes Mongoose 9.13.6, outside the approved major. No compatible declared-range fix, override or force-fix was applied.

The isolated Bonus audit also reports **4 high package entries**: `prisma@7.10.1 -> @prisma/config@7.10.1 -> effect@3.20.0`, and `prisma@7.10.1 -> mysql2@3.24.4` (parent severities inherit). The CLI packages are `devOptional` in the lockfile and are still present in `npm audit --omit=dev` through the client's optional Prisma peer. They are used for generate/migrate, not the HTTP runtime path (`@prisma/client` + pg adapter); do not call the installed production tree clean.

- [Effect GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw): ReDoS when an affected multi-string TemplateLiteral schema decodes adversarial input; fixed in 3.22.1. Prisma 7.10.1 pins effect 3.20.0; no application TemplateLiteral decoding is used.
- [mysql2 GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9): client escaping under MySQL NO_BACKSLASH_ESCAPES; fixed in 3.25.0. Prisma pins 3.24.4. This application uses PostgreSQL, not a MySQL connection.

Latest published Prisma 7 was checked as 7.10.1; audit proposes Prisma 8.0.1. No forced major upgrade, exact-pin override or advisory suppression. These exposure limits are not package remediation. Full audit evidence retains all entries.


React 19/createRoot + strict TypeScript + Vite/CSS, Firebase Modular/Admin, Express 5, Mongoose 8, Cloudinary signed direct upload, Pusher Channels. Current scope: completed Ex 0.1-3.1/Sprint 1-3, Ex 3.2 defense preparation, and Homework 1; Homework 2 publication/hosted acceptance is recorded below. EX/HW1 commits and hosted CI acceptance are published evidence below; HW2 hosted verification is recorded in its acceptance section. No HW3/Bonus or unrelated features; HW2 is published with hosted CI; no new hosted application/browser acceptance is implied.

## Setup và chạy

Node.js 24, npm, Chrome (hoặc đặt `LAB6_BROWSER_PATH`):

```powershell
npm ci
npm --prefix mcp ci
npm --prefix qa ci
npm --prefix tooling/eslint ci
```

Tạo `.env.local` cho các biến `VITE_*`, `.env.server.local` cho phần server; xem tên biến/placeholder ở `.env.example`. Không ghi đè file cấu hình đang có. Chạy hai terminal:

```powershell
npm run api   # http://127.0.0.1:3006
npm run dev   # http://127.0.0.1:5176; proxy /api -> 3006, strict port
```

`GET /api/v2/health` cho biết tên cấu hình còn thiếu, không trả giá trị. Khởi động lại tiến trình liên quan khi đổi env. DB bắt buộc `lab6` dù URI có tên DB khác; collections `lab6_posts`, `lab6_upload_intents`; channel/event `lab6-evidence`/`post-created`; media prefix `lab6/`. Không sửa Lab 5.

| Client `.env.local` (công khai) | Server `.env.server.local` (không commit) |
| --- | --- |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` | `GOOGLE_APPLICATION_CREDENTIALS`: đường dẫn service account JSON tương ứng dự án Firebase |
| `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | `MONGODB_URI`, tùy chọn `DNS_SERVERS` |
| `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER` | `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` |
| `VITE_PUSHER_CHANNEL=lab6-evidence`, `VITE_PUSHER_EVENT=post-created` | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Không có admin/storage secret trong `VITE_*` | `API_PORT=3006`, `CLIENT_ORIGIN=http://127.0.0.1:5176` |

Firebase Console → Authentication → Sign-in method: bật Email/Password; Authorized domains cho phép localhost/127.0.0.1 khi cần. SDK client và Admin phải cùng project. Không đưa credentials vào source, log hoặc chat. Cloudinary API secret chỉ ở server; client nhận chữ ký, API key công khai và các trường upload được ký.

## Kiểm chứng

```powershell
npm run typecheck   # web + API/scripts + MCP + QA
npm run lint        # ESLint + existing Oxlint checks for web/API/MCP/QA
npm test            # web + API + MCP + QA; MCP test gọi subprocess stdio thật
npm run build       # dist/, dist-server/, mcp/dist/, qa/dist/
npm run test:browser
```

Browser test UI dùng fixture feed xác định; không phải bằng chứng DB/provider thật. Để kiểm tra Firebase thật và Pusher subscription thật:

```powershell
$env:LAB6_LIVE_SERVICES = '1'
npm run test:browser
Remove-Item Env:LAB6_LIVE_SERVICES
node --env-file=.env.server.local --import tsx scripts/verify-pusher.ts
```

Firebase test tạo tài khoản thử ngẫu nhiên, đăng ký/đăng xuất/đăng nhập, rồi xóa chính tài khoản đó trong cleanup. Script Pusher dùng credentials server, phát payload demo vào channel Lab 6 và kiểm tra Chrome: prepend, replay `_id` không trùng, không GET lại feed. Nó không ghi DB và không chứng minh tuyến DB → event.

Có thể phát thủ công từ Pusher Dashboard → Debug Console/Event Creator, channel `lab6-evidence`, event `post-created`, JSON trực tiếp:

```json
{"_id":"demo-console-001","author":"Người kiểm tra · Demo","createdAt":"2026-12-11T10:00:00+07:00","caption":"DEMO: không phải bằng chứng thật.","verification":"unverified","isDemo":true}
```

`verification`: `unverified|reviewing|verified`; `imageUrl` HTTPS và `imageAlt` tùy chọn. Không gửi dữ liệu riêng tư lên public channel. Like/Verify chỉ là lựa chọn cục bộ; Share không đảm bảo lưu permalink của event không được DB lưu.

## Direct upload

Đăng nhập → chọn ảnh JPEG/PNG/WebP ≤5 MiB → nhập caption → Đăng bằng chứng. Browser xin `POST /api/v2/media/sign` có Bearer ID token, upload binary bằng XHR/FormData thẳng đến Cloudinary (progress từ byte thực), rồi gửi `{intentId,caption}` tới `POST /api/v2/posts`. Không tự đặt multipart Content-Type; API chỉ nhận JSON, không proxy toàn bộ ảnh và không dùng Multer.

Server sở hữu public ID, owner và username; từ chối URL/uid tùy ý. Cloudinary Admin resource metadata phải khớp public ID, image/upload, size, format; server đọc tối đa 32 magic bytes qua Range 206 và kiểm tra MIME/Content-Range. Không lưu DB nếu ảnh chưa hợp lệ. Chữ ký provider có hiệu lực **1 giờ** theo [Cloudinary docs](https://cloudinary.com/documentation/upload_images#authenticated_requests); intent Lab 6 chỉ được dùng để tạo bài mới trong **10 phút**, không rút ngắn hiệu lực chữ ký provider. `overwrite=false` và allowed formats được ký. Upload thành công nhưng chưa lưu bài có thể để lại asset mồ côi; hiện chưa có tác vụ dọn cloud tự động.

MongoDB lưu timestamps/index createdAt giảm dần, unique mediaIntentId để retry không tạo trùng. Sau DB commit, route phát đúng một event Pusher; không có Change Stream. Nếu broadcast lỗi, API vẫn xác nhận post đã lưu và UI thêm delta, không báo lưu thất bại. UI giữ input khi lỗi, giữ intent đã upload để retry metadata, chặn submit kép và revoke preview. Initial GET có limit tối đa 50; event không refetch và không bị initial-response ghi đè.

Kiểm tra upload thật khi đã có Cloudinary: xem Network xác nhận binary chỉ đến `api.cloudinary.com`, POST metadata thành công, một card mới xuất hiện; reload còn bài; tab thứ hai nhận đúng một card. Thử sai MIME/size, mất mạng khi upload và metadata lỗi: không có thông báo thành công giả. Luồng này đã PASS qua browser/dịch vụ thật. Chạy lại có chủ đích (tạo một post Demo để chụp, xóa tài khoản thử và media âm tính, giữ asset/post thành công):

```powershell
$env:LAB6_LIVE_UPLOAD = '1'
node --env-file=.env.server.local node_modules/@playwright/test/cli.js test e2e/upload-live.spec.ts
Remove-Item Env:LAB6_LIVE_UPLOAD
```

Test đợi API ready, đăng nhập Firebase thật, đo progress XHR, đối chiếu document lab6, kiểm tra CDN/reload và hai tab Pusher không refetch/trùng card. Các ca 401/400 dùng request thật và chỉ upload PNG minh họa an toàn; file quá lớn/sai loại ở browser không được upload. Không dump request/response, headers, chữ ký hay env values. Mỗi lượt chạy thành công giữ một post Demo mới; ID và kết quả hiện tại nằm trong TASK_DECOMPOSITION.md.

## MCP stdio (Ex 2.1)

Package độc lập `mcp/`, dùng [`@modelcontextprotocol/server` 2.5.0](https://ts.sdk.modelcontextprotocol.io/v2/), `registerTool`, Zod input/output schemas và structuredContent. Sau build, cấu hình MCP host dùng executable `node`, arguments là đường dẫn tuyệt đối tới `mcp/dist/main.js` và `--legacy` cho EX; mặc định không flag là ba tool HW2 bên dưới. Không chạy qua npm banner vào stdout; server chỉ ghi protocol ra stdout, diagnostics đã che chi tiết ra stderr.

Tools: `check_env_leaks`, `audit_wcag_buttons`. Input `{ "maxFindings": 50 }`, không nhận đường dẫn. Root cố định theo vị trí package; bỏ .git/node_modules/dist/dist-server/binary/symlink. Giới hạn 1500 files, 5000 entries, 256 KiB/file, 8 MiB tổng, tối đa 100 findings. Private env chỉ kiểm tra tracked/ignored, không đọc giá trị; env ignore hợp lệ không bị coi là leak. Finding chỉ có path/line/column/code/mô tả che giá trị. Vượt giới hạn trả isError và structuredContent an toàn, process vẫn sống.

Accessibility audit dùng Babel JSX AST; dynamic labels, aria-labelledby targets, CSS/focus và toàn bộ WCAG cần kiểm tra browser, không có chứng nhận WCAG từ static scan. Test stdio thật: `npm --prefix mcp test` (list/call hai tool, invalid input, lỗi scan và phục hồi).

## Trạng thái và giới hạn

Xem [TASK_DECOMPOSITION.md](TASK_DECOMPOSITION.md), [project_rules.md](project_rules.md), [AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md). Auth/Admin, direct upload Cloudinary, provider metadata/magic bytes, MongoDB persisted post/reload và DB → Pusher → hai tab đều đã xác minh thật. Test doubles của các nhánh độc lập vẫn được ghi riêng; không suy diễn chúng thành kết quả dịch vụ. Không còn blocker cấu hình/upload.

### npm audit: final dependency disposition (2026-12-13)

Fresh `npm audit --json` and `npm audit --omit=dev --json` both report **2 critical package entries**. The dependency path is **lab6 -> mongoose@8.24.13 -> mongodb@6.20.0**, entirely production/runtime. The Mongoose entry inherits the driver's severity; it is not a separate Mongoose-code advisory.

| Package / installed version | Runtime path | Advisory / disposition |
| --- | --- | --- |
| mongoose 8.24.13 | `node_modules/mongoose` (direct) | Critical through mongodb; the same driver advisories below. Latest Mongoose 8 remains 8.24.13 and declares mongodb `~6.20.0` |
| mongodb 6.20.0 | `node_modules/mongoose/node_modules/mongodb` (transitive) | Critical SRV issue plus high timeout and moderate OIDC issues below; remains affected in the installed dependency tree |

| Official advisory | Affected versions / impact conditions | Fixed driver / compatibility |
| --- | --- | --- |
| [GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c), Critical, CVE-2026-126837 | >=3.3.3 <7.8.0. A crafted DNS SRV target can redirect `mongodb+srv://` traffic outside the expected domain; attacker must control DNS responses. TLS does not prevent this redirect | 7.8.0; outside the Mongoose 8 driver range. Official workaround: explicit trusted hosts with `mongodb://`, not applied here and not a package fix |
| [GHSA-77w5-j825-v4qm](https://github.com/advisories/GHSA-77w5-j825-v4qm), High, CVE-2026-119179 | >=6.11 <6.22 or >=7 <7.8. Explicit experimental `timeoutMS` plus a nearly exhausted write deadline can return a connection with an unread reply to the pool, exposing a previous operation's response | 6.22.0 / 7.8.0. 6.22 is outside declared `~6.20.0` and does not fix the critical SRV or OIDC issues |
| [GHSA-c5cf-gf4q-92vj](https://github.com/advisories/GHSA-c5cf-gf4q-92vj), Moderate, CVE-2026-126835 | >=6.7 <7.9. OIDC callback/human-callback combined with ENVIRONMENT can send callback tokens to a domain despite ALLOWED_HOSTS; less-trusted connection strings are a relevant input risk | 7.9.0; outside the Mongoose 8 driver range |

Current exposure was checked without printing configuration values: the configured URI **uses SRV**, so the critical attack's transport prerequisite exists; no malicious DNS test was attempted. The URI does **not** set `timeoutMS`; application code sets `serverSelectionTimeoutMS` (a different option). No OIDC callbacks are configured in the connection code, and no OIDC mechanism/environment is set in the URI. The connection URI is server configuration, not request input. These observations explain present conditions; they do not remove the installed advisories or establish zero risk.

Registry recheck: **6.20.0 is the only published driver in the declared ~6.20.0 range**, and there is no newer Mongoose 8 patch. Therefore **no compatible package patch is available within the approved Mongoose 8 contract**. npm proposes Mongoose 9.13.4 (driver `~7.9`), a major migration outside this closure scope. No dependency/lock change, unsupported override, forced audit fix, advisory suppression or false clean-audit claim was made. **Security remediation remains OPEN: 2 critical entries.**

Build web vẫn có cảnh báo chunk 509.28 kB; build PASS và chunk chưa được tối ưu theo yêu cầu. Bằng chứng chức năng PASS không thay thế việc xử lý security dependency.

## QA agent and Sprint 3 (Ex 2.2)

The dev CLI lives in `qa/`; it adds no feed/admin screens. Versions verified against installed declarations and official docs: `ai` **7.1.5**, `@ai-sdk/openai` **4.0.134**, MCP client **2.5.0**, Playwright MCP **0.0.87**, Chrome DevTools MCP **1.16.0**. The OpenAI-named adapter implements the compatible chat protocol for **local Ollama**; its name does not imply a paid OpenAI request. The default endpoint is loopback and remote Ollama URLs are blocked. No model ID is hardcoded.

```powershell
npm --prefix qa ci
npm run build
npm run qa:scan        # real existing MCP server; no model needed
npm run qa:acceptance  # real MCP + scripted SDK model/approval decisions, temporary fixture only
npm run qa:browser    # actual Playwright MCP + Chrome DevTools MCP; API/web must be running
npm run qa            # optional live-inference entry point; excluded from acceptance and CI
```

> Agent đã triển khai; kiểm thử điều phối/approval bằng mock model; MCP/browser đã gọi thật; chưa thực hiện inference model thật.

The agreed minimal approach uses the existing scripted MockLanguageModelV4 to test orchestration and pending/reject/cancel/approve on temporary fixtures. No Ollama installation, model download or paid API credit is requested. **No real model inference has been performed or marked PASS.** Lack of a configured model is not an acceptance or CI blocker. The existing provider adapter and ToolLoopAgent architecture are preserved; server-side model/provider environment configuration remains available only for optional future live inference. `QA_MODEL` and provider credentials are not required to run the approved checks.

The agent uses `ToolLoopAgent`, `isStepCount`, native `toolApproval: { apply_reviewed_patch: 'user-approval' }`, `tool-approval-request`, and `tool-approval-response` from SDK 7. It calls the two existing audit tools over real stdio, validates structured content, and can read a bounded safe text file to obtain its base hash before proposing a unified diff. This SDK's per-tool `needsApproval` is deprecated and is not used. The cumulative budget is 15 model steps across approval resumes, no retries, a default 60-second run deadline (hard cap 120 seconds), bounded MCP requests, and cleanup in finally.

A patch pauses in the SDK before execution. The CLI prints the exact diff and SHA-256 review digest; approval requires typing `approve <digest>` in the interactive terminal. `reject`, `cancel`, non-interactive stdin or no answer never grants permission. Pending is cancelled safely when the CLI exits; there is no silent background application or persisted approval. Only one existing safe project text file is supported per proposal. Traversal, outside paths, symlinks/hard links, private/credential files, oversized/binary content, changed base bytes and digest substitutions are blocked. A resumed approved call rechecks the target immediately before writing. No creates/deletes/renames or shell execution are exposed. Demo fixture creation/cleanup is separate from measured target-file writes.

Evidence under [`qa/evidence/`](qa/evidence/): real scanner fixture detections/schema/error recovery and SDK pending/reject/cancel **0 target writes**, approve **1 exact target write**; a genuine Playwright MCP accessibility snapshot plus limited DOM inspection; genuine DevTools MCP console/network output and trace summary. Scripted `MockLanguageModelV4` is labelled explicitly throughout and is not a live model result. Browser runners launch an owned headless Chrome profile under ignored `qa/.runtime`, attach both MCP servers only to that browser, then close clients and that owned browser. They do not attach to the user's Chrome/session. Raw performance trace stays in ignored `qa/.runtime/performance-trace.json.gz`; published summaries redact sensitive URL fields. Chrome usage statistics/CrUX requests are disabled.

Measured development navigation: **LCP 1221 ms, CLS 0.00; INP not measured** (no qualifying interaction in this trace). Snapshot/DOM review found named visible buttons, labels on the two visible upload inputs and one h1 with structured h2/h3 headings. No console error or failed network request in that capture; `/api/v2/posts` returned 304 on trace reload and two persisted CDN images returned 200. DevTools reported a non-blocking issue: lazy-loaded images lack explicit dimensions (count 3). This is a signed-out feed check, not full WCAG certification or a production benchmark; it does not repeat auth/upload regression. The known 509 kB chunk and runtime Mongoose advisory risk remain separate.

Official API references: [AI SDK agents](https://ai-sdk.dev/docs/agents/building-agents), [SDK approvals](https://ai-sdk.dev/docs/agents/tool-approvals), [approval policy](https://ai-sdk.dev/docs/agents/policy-tool-approvals), [Ollama compatible API](https://docs.ollama.com/api/openai-compatibility), [Playwright MCP](https://github.com/microsoft/playwright-mcp), [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp). Commands were also checked against each installed MCP server's `--help` and `listTools` schema. Ordinary Playwright E2E tests remain distinct from these MCP calls.

Latest verification (2026-12-13): typecheck/lint/build PASS; **57 tests PASS** (14 web, 11 API, 6 MCP, 26 QA). Code commit `de2c8c5`; real MCP/browser results and the explicit mock/live verification boundaries are listed in TASK_DECOMPOSITION.md. Current root audit remains 2 critical; independent QA audit is 0. The implementation commits are now published; see hosted acceptance below.

## Ex 3.1 - GitHub Actions

The workflow `.github/workflows/ci.yml` uses the existing scripts for typecheck, Vitest (57 regressions), build, real MCP stdio scans and SDK approval fixtures with the existing mock model. `npm run lint` now runs **actual ESLint 10.17.0** with the recommended JS/TypeScript rules, followed by the existing Oxlint checks. ESLint tooling is isolated under `tooling/eslint`: typescript-eslint 8.75.0 supports TypeScript <6.1, so its parser uses 6.0.3 while the application's existing TypeScript 7.0.2 remains unchanged. No force install, legacy peer bypass or runtime dependency upgrade is used.

CI has no model credentials, Ollama, live API, Firebase, Cloudinary, MongoDB or Pusher prerequisites. The GitHub job runs on Ubuntu 24.04 / Node 24.15.0 with `contents: read`, pinned official checkout/setup-node actions, locked installs, caching and a 15-minute timeout. Triggers: push, pull_request and workflow_dispatch. It does not run `npm run qa` or any live inference. Existing real Playwright MCP and Chrome DevTools MCP evidence under `qa/evidence` is preserved; the CI browser test is ordinary Playwright with a fixture and is not represented as a fresh MCP run.

After the setup commands above, run the same checks locally:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run qa:scan
npm run qa:acceptance
# CI installs Chromium with: npx playwright install --with-deps chromium
# Windows local verification can reuse installed Chrome instead of downloading a browser:
$env:LAB6_BROWSER_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:browser:ci
Remove-Item Env:LAB6_BROWSER_PATH
```

`playwright.ci.config.ts` reuses the existing feed UI regression. It starts its own Vite at port 5177, does not reuse the live dev server, blanks Firebase/Pusher client configuration even if local env files exist, and uses an intercepted API feed fixture. Real auth/upload/Pusher tests are excluded. GitHub uses Playwright Chromium installed by the workflow; the local run uses the Chrome path shown above. No screenshot/video/trace artifacts or extra report documents are generated by this fixture test.

The remote is [24521198_NguyenThaiKhanhNguyen_LAB6](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6). The user authorized publication and hosted verification; the implementation was pushed to `origin/main` with a normal fast-forward. Real GitHub Actions **SUCCESS** for commit `2241dfe6acedbb914733e2c61fff351305b57a57`: [Lab 6 CI run 49089956359](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49089956359). This is an observed hosted Ubuntu/Chromium result, distinct from local Windows/Chrome tests. No gh installation, forced push, skipped gate or continue-on-error was used.

Compatibility references: [typescript-eslint supported versions](https://typescript-eslint.io/users/dependency-versions/), [Playwright CI](https://playwright.dev/docs/ci-intro), [GitHub workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax). Local validation and the actual hosted-CI result are recorded in TASK_DECOMPOSITION.md.

Ex 3.1 local verification: typecheck, ESLint/Oxlint, 57 Vitest tests, build, real MCP scan/mock-model approval acceptance, and 1 Playwright CI fixture test all PASS. Workflow validation with actionlint 1.7.12 PASS. Those results are local Windows/Chrome validation. Hosted Ubuntu/Chromium acceptance subsequently passed for the exact SHA/run above. Existing real MCP/browser evidence is unchanged.


### Hosted Ex 3.1 acceptance (2026-12-13)

Verified implementation SHA: `2241dfe6acedbb914733e2c61fff351305b57a57`. Workflow: [run 49089956359](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49089956359), `.github/workflows/ci.yml`, push on main, job `checks`, conclusion **success**. Results below were read from the actual GitHub Actions jobs API after completion, not inferred from local runs.

| Hosted gate | Result |
| --- | --- |
| Checkout, Node and all four locked dependency installs | PASS |
| Typecheck | PASS |
| ESLint and existing Oxlint checks | PASS |
| Vitest regression suites | PASS |
| Web/API/MCP/QA build | PASS |
| Real MCP stdio scans | PASS |
| SDK approval fixture: mock model + real MCP stdio | PASS |
| Playwright Chromium installation | PASS |
| Playwright UI regression with API fixture | PASS |
| Post-job cleanup | PASS |

Agent implemented; orchestration/approval tested with a mock model; MCP/browser calls are real where recorded; no real model inference was performed. The hosted Playwright gate uses an API fixture and is an ordinary Playwright test, not a new Playwright MCP or live Firebase/Cloudinary acceptance. No CI repair was needed for this run. Documentation updates are published afterward and get their own normal CI run; the pinned run above remains the implementation acceptance evidence.

## Ex 3.2 preparation and three-minute live defense

Source: `Lab 6 Web.pptx`, slide 16 (six competency groups), slides 18/28 (defense). This maps the slide categories to this repository; it does not add Homework features or claim unimplemented technologies.

| Slide competency group | Concrete code / evidence to explain |
| --- | --- |
| Strict Typing & Runtime Schemas | Strict tsconfigs; `src/lib/schemas.ts` and `server/contracts.ts` validate untrusted client/API data with Zod |
| Modern Component Architectures | React 19/createRoot in `src/main.tsx`; components and `useAuth`/`useFeed`/`usePusherDelta` hooks. This app uses Vite; it does not implement Next.js server components |
| Robust Backend & Security | `server/app.ts`, `server/media.ts`, `server/repository.ts`: verified Firebase identity, bounded JSON, signed direct Cloudinary upload, owner/intent/type/size/magic-byte checks and MongoDB persistence |
| Automated CI/CD & Observability | `.github/workflows/ci.yml`, Vitest, fixture Playwright; health endpoint and recorded DevTools console/network/trace. No production Sentry/OpenTelemetry or deployment pipeline claim |
| AI Verification Discipline | `AI_FAILURE_AUDIT.md`, regression tests, actual SDK declarations and linked hosted CI. Agent orchestration/approval uses a labelled mock; live inference is unperformed |
| MCP Tooling & Accessibility | `mcp/src/main.ts`, `mcp/src/scanner.ts`, `qa/src/browser.ts` and preserved real MCP snapshots. Semantic buttons/labels are checked; this is not full WCAG certification |

**0:00-1:00 — Architecture, upload and security.** Show `src/lib/api.ts` and `server/app.ts`. Explain: React gets a Firebase ID token, requests an authenticated upload signature, and sends the image directly to Cloudinary. Express receives only bounded JSON metadata, derives the author from verified identity, verifies owner/intent and the real media, then saves MongoDB before publishing Pusher. Explain why browser file checks need matching server checks and why a shorter intent lifetime does not change Cloudinary's signature validity. Point to the historical real upload evidence and distinguish it from CI fixtures; do not display tokens or private env values.

**1:00-2:00 — Debugging with AI and verification.** Show the observed `No tests found` correction in `AI_FAILURE_AUDIT.md`: the AI-authored local CI selector matched the wrong path/title form. Inspect the real Playwright matching behavior, fix the selector without removing tests, rerun the existing UI regression, then show the hosted CI gates. Explain the same reproduce-check-fix-verify discipline for SDK/API assumptions. Show `qa:acceptance`: native SDK orchestration and approval run with a mock model, while MCP stdio is real. State explicitly that this proves control flow and write protection, not a real model's reasoning or inference.

**2:00-3:00 — Code and commit comprehension.** Open `prependUnique` in `src/lib/api.ts`, Pusher's functional state updater, and the initial GET merge in `useFeed`: identical `_id` values produce one card even when response and event race. Explain unsubscription, abort and resource cleanup. Open `qa/src/agent.ts` and `qa/src/patch.ts`: a cumulative 15-step budget and deadline bound the loop; SDK approval pauses before any patch write; exact diff digest, safe path and unchanged base hash are rechecked. Walk through commits `807f197` (API), `a95df17` (frontend), `de2c8c5` (agent) and `2241dfe` (CI), then identify the SHA shown in the successful workflow run.

Questions to rehearse:

- **Dedup?** Functional state updates compare `_id`; initial GET merges rather than overwrites newer deltas. MongoDB's unique media-intent index makes post creation retries idempotent; duplicate responses do not republish.
- **Cleanup?** Abort fetch/XHR, clear upload listeners, revoke preview URLs, unsubscribe Firebase/Pusher, and close MCP transports in finally; show the corresponding tests.
- **Why Zod with TypeScript?** TypeScript checks code at build time; Zod validates network/provider/request payloads at runtime before use or persistence.
- **Why MCP stdio?** A real client spawns the server and exchanges JSON-RPC. stdout contains protocol only, stderr sanitized diagnostics; outputSchema/structuredContent must match, with recoverable tool errors reported appropriately.
- **Agent limits?** Fifteen cumulative model steps across approval resumes, no model retries, a run deadline and bounded MCP requests; a step is not necessarily one tool call.
- **Approval?** Pending/reject/cancel/no answer yields zero target writes. Approve must match the displayed patch digest; unsafe paths and stale bases remain rejected.
- **Mock limitation?** It verifies the SDK/tool-loop and approval branches deterministically. It does not establish real model reasoning quality, provider compatibility or autonomous repair success. Real MCP/browser evidence is recorded separately.


## EX submission evidence index (final review: 2026-12-13)

[L: historical live-service capture](qa/evidence/live-services/evidence.json) is the preserved **11 December 2026** run at code baseline `c30d79b`, post **6b1bc0396fdaa044d96b78e8**. It independently records Firebase -> Cloudinary -> MongoDB -> reload -> two-tab Pusher; this PASS is not inferred from CI. The earlier retained post **6b1bb9af6fdaa044d96b78c9** remains documented in TASK_DECOMPOSITION.md with live E2E harness `e2e/upload-live.spec.ts` at `d27eaed`. Today's read-only review found both documents in lab6, one document per intent, valid timestamps and CDN HEAD 200; no new account/upload/post was created.

| EX / Sprint | Result | Existing image / log to use | Limit |
| --- | --- | --- | --- |
| Ex 0.1 | PASS real auth and reload session | [01 validation](qa/evidence/live-services/01-auth-validation.png), [02 session](qa/evidence/live-services/02-auth-session.png); L `checks.auth` | Historical disposable account, deleted after capture; not a new CI auth run |
| Ex 0.2 | PASS real delta/dedup without refetch | [05 tab A](qa/evidence/live-services/05-tab-a-post.png), [06 tab B](qa/evidence/live-services/06-tab-b-post.png); L `checks.realtime` | Card crops can be pixel-identical; independent-tab proof is the event/navigation/GET assertions in L |
| Sprint 1 | PASS desktop/mobile UI | [07 desktop](qa/evidence/live-services/07-desktop-feed.png), [08 mobile](qa/evidence/live-services/08-mobile-post.png); L `checks.mobile` | Demo content; current CI UI regression uses an API fixture |
| Ex 1.1 | PASS real signed direct upload and provider/magic verification | [03 MIME rejection](qa/evidence/live-services/03-media-validation.png), [04 preview](qa/evidence/live-services/04-upload-preview.png), [09 network summary](qa/evidence/live-services/09-live-network.png); L `network/checks.upload` | PNG 22,991 bytes; no dangerous upload tests; signatures/tokens omitted |
| Ex 1.2 | PASS real MongoDB owner/media/timestamps and reload | [10 persistence summary](qa/evidence/live-services/10-persistence-realtime.png); L `checks.mongo/checks.reload` | Historical identity/media comparisons are boolean assertions, not current Firebase account reauthentication |
| Sprint 2 | PASS entire real upload -> persistence -> reload -> two-tab chain | L `checks.upload/mongo/realtime/reload`; images 05/06/09/10 | One card/event per tab, no tab-B reload, 0 event-driven GETs; kept separate from fixture CI |
| Ex 2.1 | PASS real MCP stdio/schema calls | [11 stdio summary](qa/evidence/live-services/11-mcp-stdio.png), [scanner/approval log](qa/evidence/sprint3-acceptance.json) | Bounded static scan; no full-secret or WCAG guarantee |
| Ex 2.2 | PASS implementation and mock orchestration/approval | [sprint3-acceptance.json](qa/evidence/sprint3-acceptance.json), [model-status.json](qa/evidence/model-status.json) | Mock model only; no real inference or autonomous-repair claim |
| Sprint 3 | PASS real MCP/browser checks and mock approval fixture | [accessibility snapshot](qa/evidence/playwright-accessibility.txt), [DOM audit](qa/evidence/playwright-dom-audit.txt), [console](qa/evidence/devtools-console.txt), [network](qa/evidence/devtools-network.txt), [trace summary](qa/evidence/browser-summary.json) | LCP 1221 ms, CLS 0; INP unmeasured; partial signed-out a11y audit |
| Ex 3.1 | PASS hosted GitHub Actions | [implementation run](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49089956359), [published-documentation run](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49090427114) | Real Ubuntu/Chromium CI; provider/model doubles and API fixture remain explicit; no live upload in CI |
| Ex 3.2 / defense | Preparation documented; live defense PENDING | README's six-group mapping, 60s/60s/60s script and question bank above | No oral defense has occurred; no Homework added |

All eleven PNGs were reused from the existing capture, copied byte-for-byte into `qa/evidence/live-services`; provenance and SHA-256 hashes are in L. **09/10/11 are rendered summaries of real logged observations, not raw DevTools/MongoDB-console/protocol screenshots.** Images illustrate the app/recorded checks; the JSON assertions are the quantitative proof. Existing MCP/browser evidence was retained unchanged; [devtools-performance.txt](qa/evidence/devtools-performance.txt) contains the actual trace output, while raw trace remains ignored at `qa/.runtime/performance-trace.json.gz`.

Submission boundaries: orchestration/approval uses the mock model; MCP/browser calls are real where labelled; real model inference is unperformed. INP is unmeasured and live defense has not occurred. The dependency review is complete but security remediation remains open (2 critical runtime entries above); passing functional CI does not clear that risk. No new feature, Homework, report document or new screenshot was generated in this review.

## Deploy the existing EX app (Render Free)

The user authorized deployment of the existing EX frontend/API. The Lab 6 slide deck (slides 3, 11, 15 and 33) requires protected uploads, modern Mongoose usage, secret hygiene and verified CI; it does **not** specify a zero-critical `npm audit` gate or require a Mongoose 9 migration. The two documented driver audit entries remain open and are not described as fixed or clean. Deployment preparation does not add Homework features or real model inference.

`npm run build:deploy` builds the Vite frontend and Express API. `NODE_ENV=production npm start` serves `dist/` and `/api/v2/*` from one Node process/origin; `PORT` takes precedence on the host, production binds `0.0.0.0`, and the API uses `RENDER_EXTERNAL_URL` for CORS unless `CLIENT_ORIGIN` is explicitly set. Development still uses the existing ports/scripts. Only the built `dist` directory is static; source/private env paths are not served.

`render.yaml` is the reviewed Blueprint: one **Free** Node web service, no Render database/disk/paid resource, build `npm ci --include=dev && npm run build:deploy`, start `npm start`, health `/api/v2/health`, auto-deploy after CI checks pass. Host private values are supplied as environment variables; Firebase Admin JSON is a Render secret file `firebase-admin.json` referenced by `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase-admin.json`. Reuse the existing Firebase/MongoDB/Cloudinary/Pusher configuration privately. Do not copy the local Windows credential path or localhost `CLIENT_ORIGIN` into the host. Keep private values out of render.yaml, source, CI logs and frontend variables.

Deployment is now live. For future redeployment/account setup without sharing secrets in chat:

1. Sign in at https://dashboard.render.com using your GitHub account.
2. Open **Account Settings > API Keys > Create API key**, name it `Lab6-deploy`, and select your workspace.
3. Grant **Services: Read & write**, **Environment variables and secret files: Write**, **Deploys: Run**, **Monitoring: Read**, then select **Generate API key**.
4. Put the key in ignored `D:\web-lab-6\lab6\.env.deploy.local` as `RENDER_API_KEY=<your key>` and save. Do not send it in chat or commit it. This is a hosting-management key, not a paid AI-model key.
5. Report that configuration is ready. No service is created until Render accepts the key. HTTP 401 means the key must be replaced/activated; HTTP 403 requires checking its workspace/permissions.

Manual Dashboard alternative: connect this repository's main branch, use the build/start/health settings above, select **Free**, fill the named env variables privately and upload the Firebase Admin secret file. Add the eventual hostname to Firebase authorized domains if required by the selected sign-in flow. If Atlas restricts inbound connections, allow the service's documented outbound addresses; do not publish credentials or silently broaden network access.

Local production smoke: frontend/hashed assets 200, health ready with no missing names, real feed GET 200 (2 existing posts), private env/source/unknown API paths 404, zero new writes. The production HTTP boundary fixture passed alongside 58 regression tests; no fixture is deployed as a real service result. Blueprint validation passed against Render's official draft2020 JSON schema. The initial Render key returned 401; the replacement was accepted and that blocker is resolved.

References: [Render Express deployment](https://render.com/docs/deploy-node-express-app), [Blueprint schema](https://render.com/docs/blueprint-spec), [API keys and permissions](https://render.com/docs/api-keys), [secret files](https://render.com/docs/configure-environment-variables#secret-files), [Free service limits](https://render.com/docs/free). Free services can sleep after 15 idle minutes and have usage limits; this plan is for the lab demo.

### Actual hosted deployment acceptance

- Public URL: **https://lab6-24521198.onrender.com**; service `srv-dcf9rb0473hc739ukpcg`, Free plan, Singapore; initial deploy `dep-dcf9rbo473hc739ukqog`, live at implementation SHA `de6fea83d79682365bfed6660d70852d36438e65`. [CI for that SHA passed](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/49115209694). Auto-deploy waits for CI checks; no paid service was created.
- [Real production browser/service evidence](qa/evidence/deployment-summary.json): Firebase registration/logout/login/reload PASS on the public domain; safe PNG 18,893 bytes, Bearer sign 201 -> one direct Cloudinary upload 200 -> post 201; measured progress event; actual MongoDB author/media/timestamp comparison and one document per intent; two tabs each one card/event, zero event-driven feed GETs and no tab-B reload; CDN decoded in both tabs; reload GET 200 retained the post.
- Retained clearly labelled deployment Demo post: `6b1e9ef00aae96f1b709bcfe`. The disposable Firebase account was deleted; only this demo post/asset was retained. No token/password/signature/cloud-name value is included in evidence. Read-only cloud smoke also confirmed health ready/missing [], frontend/assets/feed success and private env/source paths 404.
- This is a real isolated Chrome session via Playwright API and real Firebase/Cloudinary/MongoDB/Pusher, not a fixture or a claim of an additional Playwright MCP/model-inference run. Existing MCP evidence and mock-agent boundaries remain unchanged. INP remains unmeasured; live defense has not occurred; the two known audit entries remain open.
- Authentication is configured; no further user hosting setup is currently required. Do not rotate the working key just because the historical 401 is recorded. Publishing these evidence/docs updates triggers normal CI and a later auto-deploy; implementation behavior is unchanged.


## Homework 1 (2026-12-23)

HW1 reuses the EX Firebase auth/native forms, React 19/strict TypeScript/Zod, FormData/XHR progress, signed direct Cloudinary upload/media verification, Express 5/Mongoose 8 and Pusher delta/cleanup. Added only accessible Stories previous/next + keyboard scrolling, and a pending post before the metadata POST completes. Existing local Like/Verify/Share behavior is retained; no new mutation API, queue, framework or provider.

Pending cards live separately from validated server posts. The existing server-owned upload intent is exposed as mediaIntentId in post DTOs/events; a confirmed post with that intent suppresses its temporary card immediately. POST response and Pusher event deduplicate by _id in either order. Failure removes only the temporary card, retains caption/file/preview and permits metadata-only retry; it cannot remove a post already confirmed by realtime. Pending cards say they are unsaved, disable personal/share actions, and never enter API payloads. Double-submit is blocked synchronously by the existing busy guard.

Local verification: **typecheck/lint/66 Vitest tests/build PASS**, plus **2 Playwright browser fixture tests PASS** and real stdio MCP scans with 0 findings. CI selects both browser tests with test:browser:ci; the new failure test explicitly mocks auth/config/sign/upload/posts and requires no private provider/model setup. Unit doubles cover both response/event orders and initial-GET races. These preserved local results are separate from hosted GitHub Actions acceptance below; CI keeps the fixture/double boundaries explicit.

One new **real** Firebase -> Cloudinary -> MongoDB -> Pusher/reload flow passed, post **6b2bde5ae36a74223ed0d8e9**: PNG 22,991 bytes, measured progress, sign 201/binary 200/post 201, author/media/timestamps/index verified, one document per intent, one event/card per tab, no event-driven GET/no tab-B reload, CDN decoded and reload GET 200. No successful-flow console errors; missing/invalid token calls returned 401. The disposable account was deleted, Demo post/asset retained. For the pending screenshot only, forwarding the genuine metadata request is briefly held; upload and responses are real. Failure/race doubles remain separate. This uses ordinary Playwright, not an additional MCP browser run.

Repeat the targeted live flow only intentionally (creates one retained Demo post):

```powershell
$env:LAB6_LIVE_UPLOAD = '1'
$env:LAB6_HW1_EVIDENCE = '1'
node --env-file=.env.server.local node_modules/@playwright/test/cli.js test e2e/upload-live.spec.ts
Remove-Item Env:LAB6_LIVE_UPLOAD, Env:LAB6_HW1_EVIDENCE
```

Use `npm run test:browser:ci` for isolated fixture UI checks; on Windows set LAB6_BROWSER_PATH to installed Chrome as documented above. LAB6_HW1_EVIDENCE=1 additionally captures the explicitly labelled rollback screenshot. Default runs create no submission screenshots.

| HW1 report image / log | Meaning |
| --- | --- |
| [01 Stories](qa/evidence/hw1/01-stories-carousel-real.png) | Actual running carousel with named controls and demo labels |
| [02 pending](qa/evidence/hw1/02-optimistic-before-real-post.png) | Actual optimistic card before forwarding real metadata POST; unsaved state and disabled submit |
| [03 tab A](qa/evidence/hw1/03-confirmed-tab-a-real.png), [04 tab B](qa/evidence/hw1/04-realtime-tab-b-real.png) | Real persisted card and second-tab realtime delivery; quantities come from JSON assertions |
| [05 reload](qa/evidence/hw1/05-persisted-after-reload-real.png) | Same real card restored by GET after reload |
| [06 rollback fixture](qa/evidence/hw1/06-rollback-explicit-fixture.png) | Mocked failure: no pending card, form retained; explicitly labelled on screenshot |
| [live assertions](qa/evidence/hw1/live-summary.json), [cleanup](qa/evidence/hw1/cleanup.json) | Sanitized real-service status/count/DB comparisons and disposable-account deletion |

HW1 is ready locally at **http://127.0.0.1:5176/#post-6b2bde5ae36a74223ed0d8e9** (API port 3006). Hosted CI verification is separate from the preserved browser/service evidence; no new hosted browser acceptance is claimed in this closeout. The two previously documented critical runtime dependency entries remain open; no forced/major upgrade or clean-audit claim. Build warning after the focus correction: current web chunk 511.56 kB. Agent mock-model boundaries, unmeasured INP and pending live defense remain unchanged; no HW2/HW3/Bonus work.


### HW1 hosted GitHub Actions acceptance

Published implementation: **`afbaa97e5775cef428f62c82d9ef2ace708568ac`** on `origin/main`; [actual successful run 51365997069](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51365997069). This is hosted Ubuntu/Chromium evidence, separate from the local checks above. The completed run/job logs verify every gate:

| Hosted gate | Result |
| --- | --- |
| Locked installs, strict typecheck, ESLint/Oxlint | PASS |
| Vitest regressions | **66 PASS**: 22 web + 12 API + 6 MCP + 26 QA |
| Build | PASS; >500 kB warning retained |
| Official MCP stdio scans / native SDK approval | PASS; approval orchestration uses the labelled mock model |
| Playwright fixture UI | **2 PASS**; includes delayed dialog-close focus regression and optimistic rollback/retry |

The first hosted runs exposed delayed dialog-close focus restoration stealing focus from Stories. The corrected handler preserves a user's outside focus; the existing browser test now reproduces the delayed notification deterministically while retaining End/Home assertions. All gates remain enabled. Details and the unsuccessful CSS-snap hypothesis are in [AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md).

Response/event reordering and rollback use doubles/fixtures. The separate [real-service evidence](qa/evidence/hw1/live-summary.json) proves Firebase–Cloudinary–MongoDB–Pusher upload, reload and two-tab delivery for post `6b2bde5ae36a74223ed0d8e9`; these services are not rerun by hosted CI. **Two known critical runtime dependency entries remain OPEN.** HW1 functional/CI acceptance is complete; no HW2/Bonus or new report. A documentation-only follow-up is pushed and its own final-SHA CI is verified in the handoff; the pinned run above identifies the accepted application source, not a claim that future commits inherit success.


## Homework 2 (implementation and acceptance, 2026-12-23)

Baseline: published HW1 `08d97985b10e3412f0aef2e3778a3631550863fe`. HW2 reuses the existing MCP server, Git/regex scanner, Babel parser, Playwright, guarded diff code and AI SDK ToolLoopAgent. Added only the three required typed MCP tools and an optional HW2 tool profile in the existing agent. Shared patch guards live in mcp/src/patch.ts; qa/src/patch.ts re-exports the same API. QA prebuild/pretypecheck generates those shared declarations, so clean installs work without checked-in dist. No app feature/auth/upload behavior, provider, transport or agent architecture is replaced.

| Default HW2 tool | Permission and scope |
| --- | --- |
| scan_env_secrets | **readOnlyHint:true**. Existing Git/regex audit plus JS/TS AST variable/assignment/object inspection and static string concatenation. Tracked/unignored env paths are flagged; valid ignored .env.local is not a default failure and its contents are never read. Fixed project root, bounded reads, symlink/binary/build/cache exclusions; redacted path/line/column/code only |
| audit_wcag_route | **readOnlyHint:true**. Actual isolated Chromium + locator.ariaSnapshot and computed role/name checks; visible button/input names and heading structure. Returns violationCount, violations with CSS locations, snapshot bytes/hash and cleanup flags. Defaults to Lab 6 http://127.0.0.1:5176; optional LAB6_AUDIT_ORIGIN must be an explicitly configured loopback HTTP origin. Other origins, URL userinfo/query, external redirects, cross-origin/mutating requests are blocked. No signed-in profile, form submit or external crawl |
| propose_a11y_patch | **readOnlyHint:false**. Only one safe double-quoted aria-label insertion immediately after an existing JSX button tag. Exact unified diff/base SHA/digest shown before approval; SDK gate then MCP host confirmation via input_required. Pending/reject/cancel/no answer: 0 target writes. Approve: one exact reviewed write. Existing path/secret/link/stale guards rechecked; not a general code-repair engine |

The default server command is `node mcp/dist/main.js`; exactly three HW2 tools are listed. `node mcp/dist/main.js --legacy` preserves check_env_leaks/audit_wcag_buttons for EX; qa:scan/old agent acceptance keep using this mode. Only stdio is implemented. Input/output schemas and structuredContent agree; operation errors use isError:true. The supplied HW2 bridge pins SDK-supported MCP 2026-07-28 and handles native input_required form round-trips. Model tools cannot approve themselves: the bridge grants only the digest accepted by the native AI SDK approval callback.

```powershell
npm run build
npx playwright install chromium  # or set LAB6_BROWSER_PATH to existing Chrome
npm run hw2:demo                 # mock model + real stdio/browser, temporary fixture
# Review the printed diff, then type approve <digest>, reject, cancel or pending.
# Non-interactive/no answer: pending, zero target writes; cleanup still runs.
npm run hw2:acceptance           # real fixture checks + read-only audit of running Lab 6
npm run hw2:acceptance -- --ci    # fixtures only; no private API/model/dev server
```

Local gates **PASS**: typecheck, ESLint/Oxlint, **73 Vitest regressions** (22 web + 12 API + 12 MCP + 27 QA), build and the existing **2 browser fixture tests**. Both EX stdio tools/SDK approval acceptance still PASS, with historical evidence preserved byte-for-byte. Workflow YAML was parsed and compared with HW1: every original step/permission is unchanged, with one added HW2 acceptance step after installing Chromium. Its exact command passed locally; the later **real hosted acceptance is recorded below** and keeps fixture/live distinctions explicit.

[Real HW2 acceptance evidence](qa/evidence/hw2/acceptance.json): synthetic source credential detected by AST without returning its value; invalid browser fixture has **3 findings** (unnamed button, unlabelled input, heading skip), valid fixture **0**, and running signed-out Lab 6 route **0 within this partial scope**. Actual snapshots were collected; only bytes/hash are shared. External redirect blocked, navigation timeout returned a recoverable error with browser closed, and the next valid call succeeded. Direct real MCP pending/reject/cancel/approve returned 0/0/0/1 writes with exact bytes. The real SDK loop with scripted mock model also returned 0/0/0/1; approve called all three actual MCP tools. The loop stopped at exactly **15 steps**, zero writes, closed transport. All generated fixture files and HTTP servers were cleaned; no app source defect was introduced. Demo without TTY stayed pending with zero writes and cleanup.

Verification boundaries: the model and approval decisions in acceptance are scripted doubles; MCP JSON-RPC transport, filesystem guards, Chromium and accessibility queries are real. This is the Lab 6 MCP tool using Playwright library, not a claim of a new run of the separate Playwright MCP/DevTools MCP servers. Live provider/auth/upload was not repeated. Accessibility coverage is partial, signed-out and read-only; no full WCAG certification or real model inference. Snapshot digests do not certify accessibility.

API references checked: [SDK input_required](https://ts.sdk.modelcontextprotocol.io/v2/servers/input-required.html), [client request handlers](https://ts.sdk.modelcontextprotocol.io/v2/clients/server-requests.html), [Playwright ariaSnapshot](https://playwright.dev/docs/api/class-locator#locator-aria-snapshot). Installed TypeScript 7.0.2 has no createSourceFile/compiler AST export; the already-installed Babel parser is reused, with no extra parser. Playwright 1.66.0 and diff 8.0.4 match the existing tool families. The shared diff parser was patched within major 8 for [GHSA-73rr-hh4g-fpgx](https://github.com/advisories/GHSA-73rr-hh4g-fpgx); independent MCP/QA installs report no vulnerabilities after that patch. **The separately documented two critical Mongoose/driver runtime entries remain OPEN; the app audit is not clean.** No forced fix, major migration or HW3/Bonus. User-requested HW1/HW2 PDFs are external submission artifacts, not committed app source.


### HW2 hosted GitHub Actions acceptance

Published implementation SHA: **`42ce9647f32ca9cec027eb8a824cfc57f8551dc5`**; [actual successful run 51378920870](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51378920870). Public run/job logs confirm every gate on that exact application source:

| Hosted gate | Actual result |
| --- | --- |
| Locked installs, strict typecheck, ESLint/Oxlint | PASS |
| Vitest | **73 PASS**: 22 web + 12 API + 12 MCP + 27 QA |
| Build, real EX MCP scans and existing mock SDK approval fixture | PASS |
| HW2 typed MCP / real Chromium / mock approval fixture | PASS; the pipeline runs `npm run hw2:acceptance -- --ci` after installing Chromium |
| Existing Playwright UI fixture regressions | **2 PASS**, no assertion or gate removed |

The hosted HW2 gate listed the three typed tools with readOnlyHint true/true/false and matching schemas. Real Chromium found 3 issues in the invalid fixture and 0 in the valid fixture; timeout/redirect blocking and recovery passed. Direct MCP and native SDK approval branches each proved **pending/reject/cancel = 0 target writes; approve = 1 exact reviewed patch**. The scripted mock-model agent called the actual MCP tools, stopped at 15 steps, and closed its transport; all fixtures were cleaned. MCP transport/browser/filesystem calls are real; orchestration/model and acceptance decisions are scripted doubles, not real model inference.

[Preserved local real MCP/browser evidence](qa/evidence/hw2/acceptance.json) additionally records the running signed-out Lab 6 route (0 findings in the limited audit scope). Hosted CI uses its own temporary browser fixture, does not require that dev server and does not overwrite this local evidence. **Two critical runtime dependency entries remain OPEN**; successful CI does not make the app audit clean. HW2 functional/CI acceptance is complete; no HW3/Bonus or new app feature. A documentation-only follow-up is checked independently on its own final SHA before handoff; this pinned implementation run does not claim coverage of later commits.


## Homework 3 — Man Dan FC demo tracker

**Current closure:** HW3 code, hosted CI/deployment and independent hosted Sentry receipt/tracing/Web Vitals are verified; see the production-preview/hosted acceptance below. Earlier local-only/no-push statements are historical capture context, superseded by the current authorized closeout.

Reuses accepted EX/HW1/HW2 (baseline `80a7b6a6ba57cc860996f989c3a0dcd45afef885`), StoriesStrip, MongoDB and the existing Pusher connection. Adds a compact **labelled demo** dashboard at `/#man-dan-fc`, recent results/reaction Stories, Zod-validated tracker rules, read-only GET `/api/v2/tracker`, versioned match deltas and a server-only demo CLI. No public tracker mutation, new admin UI, football provider, Bonus or S3T Pulse.

```powershell
npm run api
npm run dev
# In another terminal, using existing ignored .env.server.local:
npm run tracker:demo -- seed            # inserts demo only if absent; never resets it
npm run tracker:demo -- update loss 9   # persist demo match/rank, then publish delta
npm run tracker:demo -- update draw 8   # illustrative streak reset and rank rise
npm run tracker:demo -- replay          # repeat current version; no additional DB match
```

Open two tabs at **http://127.0.0.1:5176/#man-dan-fc**. CLI writes only `lab6/lab6_tracker`, fixed `man-dan-fc-demo`; it requires the existing `MONGODB_URI`, `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`. Keep their values private. Seed/update publishes only after persistence; optimistic compare-and-set rejects concurrent updates. Streak counts finished matches only; wins/draws reset it, IDs/revisions deduplicate and times normalize. Rank/penultimate labels are derived. The demo retains at most 200 matches and rejects overflow rather than silently truncating history. A delta has at most 10 match upserts; per-match timestamps and standing version handle reordering without full-feed/tracker refetch. Missing initial API data stays unavailable, not an invented partial baseline.

| Local acceptance | Evidence | Limits |
| --- | --- | --- |
| Tracker + real MongoDB/Pusher, two tabs/replay/reload PASS | [live-acceptance.json](qa/evidence/hw3/live-acceptance.json), [direct Mongo comparison](qa/evidence/hw3/mongo-verification.json), [tab A](qa/evidence/hw3/01-tracker-tab-a-real.png), [tab B](qa/evidence/hw3/02-tracker-tab-b-real.png) | Football data is demo. Version 2 -> 3; each tab 1 matching entry, 2 events including replay, 0 event-driven GETs. A/B images intentionally show the same state; JSON assertions prove independent tabs |
| Keyboard/mobile PASS | [mobile](qa/evidence/hw3/04-tracker-mobile-real.png), e2e/tracker.spec.ts | Ordinary Playwright; CI uses API/WebSocket fixtures, live E2E uses real providers |
| Web Vitals collected after real foreground interaction | [values](qa/evidence/hw3/live-acceptance.json), [screenshot](qa/evidence/hw3/03-web-vitals-local-production.png) | Local production build on port 3016: LCP **92 ms**, INP **24 ms**, CLS **0.0006385** (unitless); one browser-session sample, not production-user percentiles. Missing samples remain unknown |
| Sentry integration/privacy tests PASS | src/lib/monitoring.ts and monitoring.test.ts | **Local real event + browser trace verified**: [LAB6-FRONTEND-1](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170447971/); [sanitized evidence](qa/evidence/hw3/sentry-verification.json). Production deployment/source maps remain pending |
| Lighthouse Accessibility **100/100** | [result](qa/evidence/hw3/accessibility.json), [actual report screenshot](qa/evidence/hw3/05-lighthouse-local-production.png) | Lighthouse 13.9.1, local production only, partial automated audit; no deployed URL/full-WCAG claim |
| typecheck/lint/98 Vitest/build; 4 browser fixture tests; 1 live tracker E2E PASS | Existing npm scripts, [MCP/approval compatibility](qa/evidence/hw3/compatibility.json) | 30 web + 28 API + 13 MCP + 27 QA; hosted code SHA `8806136` subsequently PASS: 98 regressions + 4 fixture browser tests; see closure below |

Sentry **11.29.0** is compatible with React 19 and uses [official React setup/error hooks](https://docs.sentry.io/platforms/javascript/guides/react/) plus [data collection/before-send options](https://docs.sentry.io/platforms/javascript/guides/react/configuration/options/). This SDK version uses `dataCollection` and streamed `beforeSendSpan`; no copied deprecated `sendDefaultPii`/transaction API. Browser tracing and React errors are configured with allowlisted output; no Replay, breadcrumbs, user identity, form text, request headers/body or URL queries. Add optional **`VITE_SENTRY_DSN`** to ignored client env and Render's build environment, then rebuild/restart. This is the public ingestion DSN, **never** a Sentry auth token/API key. Empty/invalid DSN disables delivery while the app and local metrics work. Local real SDK delivery is now verified as described below; production delivery/readable stacks are not claimed. [web-vitals 6.2.3](https://github.com/GoogleChrome/web-vitals) supplies actual LCP/INP/CLS callbacks; values are shown under the footer's browser-session details.

Local production check uses existing scripts, without changing Render/Lab 5:

```powershell
npm run build:deploy
$env:NODE_ENV='production'; $env:PORT='3016'; npm start
# Separate terminal, explicit opt-in (adds ONE labelled demo match):
$env:LAB6_TRACKER_LIVE='1'; $env:LAB6_HW3_EVIDENCE='1'
$env:LAB6_TRACKER_URL='http://127.0.0.1:3016'
node node_modules/@playwright/test/cli.js test e2e/tracker-live.spec.ts
# Remove these task env overrides after the checks in each relevant terminal.
```

Run the unchanged local gates: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:browser:ci`. Existing CI includes all tracker boundary tests and four fixture browser tests, blanks Firebase/Pusher/Sentry and needs no paid providers/model/Ollama. Lockfile growth required a separate **512 KiB fully scanned package-lock.json bound**; the scanner retains its **256 KiB source / 8 MiB total** limits and old rejection tests, with a new large-lock detection/redaction/overflow regression. No gate/file was skipped. Real stdio/SDK/mock/browser compatibility reruns preserve historical HW2/EX evidence byte-for-byte.

To repeat the installed Lighthouse tool, run `node node_modules/lighthouse/cli/index.js http://127.0.0.1:3016 --only-categories=accessibility --chrome-flags="--headless=new" --output=json --output-path=qa/.runtime/hw3-lighthouse-repeat.json` (select an existing Chrome with `--chrome-path` if needed). Raw full reports stay ignored; submission evidence is compact.

Historical pre-publication status (superseded by the closure below): deployment was **prepared, not published for HW3**: retain the existing Render Free Node service and build/start/private server environment/Firebase authorized-domain setup; optional DSN is a build-time variable. A later authorized push + successful exact-SHA Actions/Render deployment, health/tracker smoke and Lighthouse on the actual hosted URL are still required. Existing EX deployment does not prove HW3 is live. **Two known critical runtime Mongoose 8/driver entries remain OPEN**; no major upgrade/forced audit fix. Current ~696 kB web chunk warning retained. Agent orchestration/approval remains mock-model testing with real MCP/browser calls; no real inference or oral defense claimed. This task creates screenshots/evidence and a local commit only, no report or push.


### Sentry handoff follow-up (2026-12-24)

Created the explicitly approved React project **lab6-frontend** in the existing organization/team through official Sentry CLI 4.9.0. `VITE_SENTRY_DSN` is present in ignored `.env.local`, with all other variables preserved; no value or CLI token is committed/logged. Restarted the real `api` and `dev` scripts. Development trace sampling is **1.0** for verification; production remains **0.1**. Existing data restrictions/allowlists, no Replay and no request/form/identity collection are unchanged.

A genuine DOM click handler in a unique temporary JS fixture threw through the running application's normal `@sentry/react` initialization. It was not a standalone capture script or a mocked service. The fixture/button was removed and the owned browser closed. Ingestion returned 200; authenticated CLI independently read back the exact event and issue **[LAB6-FRONTEND-1](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170447971/)**, title **Error: Lab 6 application error (details redacted)**, message **Lab 6 application error (details redacted)**. The generic message is intentional privacy redaction. A separate ordinary page load/Stories interaction confirmed an automatic browser trace in the same project after allowing the navigation span to finish. [sentry-verification.json](qa/evidence/hw3/sentry-verification.json) records IDs, delivery/privacy checks and trace confirmation without DSN, tokens or raw event payloads.

Typecheck, ESLint/Oxlint, all **98 regression tests** and full build PASS for this follow-up. Prior four browser fixture tests and real tracker evidence are preserved, not claimed as newly rerun; auth/upload were unaffected. No dependency changes, push or deployment.

**Still pending for production:** privately configure the DSN in Render's build environment, set a release matching the eventual deployed commit, prepare/upload JavaScript source maps using private build credentials if approved, then verify a fresh hosted event and readable stack. The current event has a safe filename/line but no source context; production stack readability is **not accepted**. Existing no-push/no-deploy instruction remains in force. The two known critical runtime entries remain OPEN. The intentionally generated test issue is left open; resolving it is optional and was not performed silently.


### HW3 hosted CI and production-preview closure (2026-12-24)

Published code **`8806136f0c073943f252cf8a9ff79ea948334af3`**, including the earlier `8da7b59` tracker and `3238ffe` Sentry follow-up, passed [real GitHub Actions run 51398945376](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51398945376). Every existing gate remains: strict typecheck, ESLint/Oxlint, **98 regressions (30 web + 28 API + 13 MCP + 27 QA)**, build, actual MCP stdio scans, SDK/mock approval, HW2 MCP/Chromium and **4 browser fixture tests**. Tracker edge tests are discovered by existing Vitest scripts; the same browser workflow selects tracker fixtures and explicitly blanks Firebase/Pusher/Sentry. It needs no live-service/model credentials. [Hosted gate record](qa/evidence/hw3/hosted-ci.json). Response/reordering/error cases remain fixtures/doubles; the prior one real MongoDB/Pusher tracker E2E remains [separate evidence](qa/evidence/hw3/live-acceptance.json). This documentation/evidence follow-up triggers its own Actions run; its exact final SHA/run is independently checked in the handoff rather than claiming the code run covers later commits.

Rebuilt and served the **production bundle locally at http://127.0.0.1:3016**, using the real `build`/`start` path and the ignored DSN. A temporary DOM handler sent the fixed non-sensitive message **HW3 Sentry production verification** through the existing SDK; only that exact message gets `qa_scope=HW3`, while arbitrary/lookalike errors remain redacted. Authenticated CLI independently read back exact event `c5dd8e54b4a4412480d38ac201ec7295` in project `lab6-frontend`, issue **[LAB6-FRONTEND-2](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170450499/)**. HTTP success/local event IDs were not used as the receipt criterion. Trigger removed, isolated browser closed; no user/request/body/breadcrumb/extra data sent.

The same production implementation's **unmodified 10% sampling** produced trace `3191e75f7ab64aaf8f921d76a15ef77a`. Sentry readback confirmed explicit per-span attributes: **LCP 388 ms**, **INP 128 ms**, **CLS 0.0006384965578715007 (unitless)**. These are a **local production-preview session**, distinct from the older 92/24 ms sample and not production-user percentiles. Aggregate/default zero fields were ignored; actual metric-span IDs/values are recorded. [Production-preview Sentry proof](qa/evidence/hw3/sentry-production-verification.json). Source maps/readable production stack context remain unconfigured. That preview record is separate from the subsequent hosted receipt below.

The existing dedicated **Render Free** service automatically deployed code SHA `8806136` after CI passed; no service/resource/plan was created or changed. Frontend: **https://lab6-24521198.onrender.com/#man-dan-fc**; API shares that origin under `/api/v2`. Read-only hosted smoke: health **200 / ready / missing []**, tracker **200 / persisted version 3**. A cold-start 502 resolved on repeat; no workaround or weakened health gate. **Lighthouse Accessibility on this actual hosted URL: 100/100**, separate from the preserved local 100/100 audit; neither is full WCAG certification or production-user Web Vitals. [Hosting review](qa/evidence/hw3/deployment-review.json), [hosted accessibility](qa/evidence/hw3/accessibility-hosted.json).

| Deployment setting | Verified configuration / next action |
| --- | --- |
| Repository / branch / plan | Dedicated Lab 6 repo, `main`, existing Free service; auto-deploy `checksPass` |
| Build / start | `npm ci --include=dev && npm run build:deploy` / `npm start` |
| Runtime / port | Node 24.15, NODE_ENV=production; honor Render's PORT, bind 0.0.0.0. No hardcoded public port |
| Frontend / API / CORS | Same HTTPS origin above; browser uses relative `/api`; absent CLIENT_ORIGIN correctly falls back to RENDER_EXTERNAL_URL. If adding a custom domain, set its exact origin |
| Existing private services | Firebase Admin secret file and MongoDB/Cloudinary/Pusher env present; values never logged/committed. Keep Firebase and MongoDB in the existing Lab 6 project/database |
| Sentry hosted | **VITE_SENTRY_DSN present; rebuilt same code and independently confirmed hosted receipt.** See the hosted Sentry milestone below |
| Domains | Verify Firebase Console -> Authentication -> Settings -> Authorized domains contains `lab6-24521198.onrender.com`; add a custom hostname there if used. Keep VITE_FIREBASE_AUTH_DOMAIN as the Firebase project's auth domain. Existing hosted auth is not rerun in this closeout |

Original configuration steps (now completed for this service): to enable hosted Sentry, open [the existing Lab 6 Render service](https://dashboard.render.com/web/srv-dcf9rb0473hc739ukpcg), choose **Environment -> Add variable**, set key **VITE_SENTRY_DSN** and privately copy its value from local `.env.local`, then choose **Save, rebuild, and deploy** ([Render's save options](https://render.com/docs/configure-environment-variables)). Rebuild is needed because Vite embeds public client variables at build time; a runtime-only restart is insufficient. Never paste the DSN/token into chat or docs. Afterwards verify a fresh event on the hosted URL; release/source-map setup is a separate remaining production-debugging step. No hosting env was silently changed during this read-only review.

**Two critical runtime Mongoose 8/MongoDB-driver entries remain OPEN.** No forced fix/major upgrade/advisory suppression, Bonus, new feature or report. Agent orchestration/approval remains mock-model testing with real MCP/browser calls; no real inference. Final docs publication also uses a normal push and exact-SHA CI verification.


### Sentry hosted milestone — HW3 closed (2026-12-24)

**Hosted source:** https://lab6-24521198.onrender.com/#man-dan-fc . Existing Free Render deployment `dep-dcm0t7uq1p3s73cmco90` serves unchanged code `37b8861511fcca38b26071e578b77cd47b8e956e`. The first independent check still found no initialized SDK; reconciled only `VITE_SENTRY_DSN` on the correct service and rebuilt that same commit. Other variables/plan/services were preserved. Final health **200 / ready / missing []**, tracker **200 / persisted version 3**. No source/dependency/workflow or source-map pipeline changes.

**New hosted event:** `e6c9ff1c5dde4008914e878f524cbb20`, received **2026-12-24 01:12:24 UTC+07:00** (`2026-12-23T18:12:24.989875Z`). [Exact event receipt API](https://sentry.io/api/0/projects/nguyen-thai-khanh-nguyen/lab6-frontend/events/e6c9ff1c5dde4008914e878f524cbb20/) and [issue LAB6-FRONTEND-2](https://nguyen-thai-khanh-nguyen.sentry.io/issues/170450499/) require the user's Sentry access. Authenticated CLI independently checked exact event/project/time and the remote **HW3-hosted** filename marker, rather than trusting a locally generated ID/ingestion status. The existing safe message remains `HW3 Sentry production verification` and `qa_scope=HW3`; **HW3-hosted** identifies the temporary trigger filename and this receipt, without relaxing privacy filters. This is a distinct new event even though Sentry groups it into the existing issue.

The temporary DOM click handler ran in an isolated browser on the real hosted page through its deployed SDK. Only the owned trigger script was supplied to that test page; hosted app assets/API/SDK, Pusher and Sentry were not mocked. Trigger removed/browser closed. The source URL was observed from the browser; remote request URL remains deliberately omitted by the data filter. No user/request/body/extra/breadcrumb content, tokens or DSN values are in the evidence.

**Hosted** trace `7cb14e63be2f4f139d4313387e56bc09` was read back from Sentry. Explicit per-span fields, matching the browser's own session readings: **LCP 668 ms, INP 32 ms, CLS 0.0005107972462972006 (unitless)**. Normal 10% sampling was unchanged. These are measurements from one actual hosted browser session, separate from the earlier local 388/128 ms preview and local 92/24 ms sample; they are not production-user percentiles or a new Lighthouse audit. No placeholder zeros or local receipt were substituted.

Evidence: [sentry-hosted-verification.json](qa/evidence/hw3/sentry-hosted-verification.json), [hosted tracker screenshot](qa/evidence/hw3/06-tracker-hosted.png), [hosted Web Vitals screenshot](qa/evidence/hw3/07-web-vitals-hosted.png). Historical evidence retains its original capture-time state. **HW3 functional acceptance, including hosted Sentry, is complete. Two critical runtime dependency entries remain OPEN.** Source maps/readable source context remain outside this checkpoint and were not added. Existing same-code CI (98 regressions + 4 browser fixtures) is preserved; no full suite was rerun for this configuration/docs-only milestone. No new feature or report.


A3 protocol interoperability: modern SDK clients remain2026-07-28 with mandatory Mcp-Method validation. The observed Gemini remote client omitted that header, so its binding defaults to explicitly supported2025-11-25 (BONUS_MCP_PROTOCOL_VERSION can select either supported version). Its compatibility leg uses the official stateless WebStandardStreamableHTTPServerTransport with enableJsonResponse:true, identical read-only tools and all existing guards/cleanup; it is not SSE and is not claimed as a native2026 Gemini client. Local14 MCP and7 Bonus tests, full typing/lint PASS; real Gemini retry is pending on the corrected source SHA.
