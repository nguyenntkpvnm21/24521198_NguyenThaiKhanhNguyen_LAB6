# AI failure audit

Chỉ ghi lỗi thực tế đã quan sát trong các lượt triển khai, không tạo lịch sử giả. Output dưới đây đã bỏ giá trị nhạy cảm; không có token/credential thật trong fixture hoặc trích dẫn.

| Prompt / context | Output sai đã quan sát | Nguyên nhân → sửa | Test / commit xác minh |
| --- | --- | --- | --- |
| Sprint 1: preview revoke URL, lint sạch | `react(set-state-in-effect)` tại EvidenceUploadForm | Effect đầu tiên set state đồng bộ → tạo URL khi chọn file, effect chỉ revoke | Regression thay/bỏ file/unmount + lint PASS; 8305839 |
| Sprint 1: native dialog bằng bàn phím | Chrome: repeated Tab không giữ activeElement trong dialog | Ban đầu chỉ dựa native traversal → thêm Tab/Shift+Tab ở hai đầu danh sách focus | Chrome Tab/Escape/đóng trả focus PASS; 6afd19c, 9e7fca4 |
| Sprint 1: console sạch | `WebSocket closed before connection established`; favicon 404 | StrictMode cleanup socket trước handshake → defer tạo socket qua microtask; thêm inline favicon | StrictMode cleanup test + Chrome console PASS; 8305839, 9e7fca4 |
| Ex 2.1: static JSX scanner trên TS 7 | `TS2339: createSourceFile/ScriptTarget` không tồn tại | AI giả định compiler AST API cũ vẫn có trong typescript 7 → dùng API parser/types của Babel đã tra tài liệu | MCP typecheck/lint + JSX fixture + stdio PASS; 046c2d2 |
| Sprint 2: test upload lỗi/retry với file chọn từ input | API upload mock không được gọi; FormData ở jsdom trả file rỗng, validation MIME báo lỗi dù preview đúng | Test đầu tiên không thể đi tới nhánh upload → đưa File được chọn vào native FormData trước khi đọc/validate, vẫn dùng FormData và browser tự đặt multipart boundary | Test upload thất bại không success, giữ input, metadata retry giữ intent, chặn submit kép PASS; a95df17 |
| Ex 2.1: audit repo thật qua stdio | Hai HARDCODED_CREDENTIAL findings nhầm tại template password ngẫu nhiên và `new-password/current-password` trong autocomplete; chỉ path/vị trí được trả | Regex chưa phân biệt interpolation và biên từ có dấu `-` → viết regression tái hiện trước sửa, loại template động và siết boundary | Regression RED (2 false positives) → GREEN; 5 test MCP + audit stdio repo 0 findings; 046c2d2 |
| Regression setup của Sprint 2 | `TS2769` do option `exact` của Playwright dùng nhầm ở Testing Library; `TS6059` scripts ngoài rootDir | AI dùng sai kiểu query và kế thừa rootDir của server → bỏ option không tồn tại, đặt rootDir repo cho typecheck-only config | Full strict typecheck và 30 tests PASS; 807f197, a95df17 |
| Patch scanner qua PowerShell | ParserError `Missing ')' in method call`, script chưa thực thi | Backtick trong replacement làm hỏng chuỗi shell → chuyển sang literal/single-quoted here-string; không có file bị đổi bởi lệnh lỗi | Bounded read/parser source sau sửa build + protocol tests PASS; 046c2d2 |

## Corrections trong AI-authored live acceptance harness

| Context | Lỗi thực tế đã quan sát | Sửa / xác minh |
| --- | --- | --- |
| E2E mới, upload chưa thành công | Cleanup từng in `retainedSuccessfulDemoPost:true` do giá trị hardcoded; waiter POST chưa dùng phát sinh `Test ended` | Suy ra retained từ ID post thật, cleanup main intent khi chưa có post, bắt rejection của waiter. Lượt lỗi sau đó in false đúng; lượt E2E thành công in true đúng. d27eaed |
| Khởi động và typecheck E2E mới | Kiểm tra health ngay sau restart thất bại; TS18047 do biến document MongoDB che khuất DOM document trong callback browser | Đợi health ready bằng bounded poll, đổi tên persisted. Typecheck/lint/30 regression và live upload E2E PASS. d27eaed |

Cloudinary 401/INVALID_SIGNATURE trước lần restart cuối **không ghi thành lỗi AI/adapter**: env file có mtime sau process startup; probe với cấu hình hiện tại upload 200; cùng code ứng dụng PASS sau restart. Không đủ căn cứ quy lỗi code hoặc người nhập cấu hình. Advisory dependency cũng không mặc định là lỗi AI. Kết quả live và post ID nằm ở TASK_DECOMPOSITION.md; không có giá trị credential/token trong audit này.

## Ex 2.2 / Sprint 3 observed corrections

| Context | Observed AI-authored mistake | Correction and evidence |
| --- | --- | --- |
| Model setup | Initial question presented OPENAI_API_KEY as a prerequisite although the task did not mandate a paid provider | Default provider changed to local Ollama with configurable model; paid key is optional only for explicit openai configuration. No paid call made; actual local model remains unverified. Config regression covers default and loopback URL guard |
| Installed API integration | Typecheck rejected `parsePatch(diff, { strict: true })` and the compound approval filter did not narrow ContentPart | Checked installed diff 8 / AI SDK 7 declarations; removed nonexistent parse option and split discriminated-union filters. Source and test typecheck PASS; exact-path/base/digest and SDK approval tests validate behavior |
| DevTools package discovery | Assumed old build/src/index.js path produced MODULE_NOT_FOUND during helper discovery | Read actual package bin metadata; use out/Default/gen/src/bin/chrome-devtools-mcp.js and actual listTools schemas. Real browser trace/console/network capture succeeded |
| Recovery acceptance helper | First helper used maxFindings=1 for recovery while its fixture intentionally contains two findings; it printed subsequentCallSucceeded=false without failing the harness | Separate deliberate limit-error call from recovery with maxFindings=100; assert both isError and successful recovery. Updated sprint3-acceptance.json records both true |

No model/service failure is invented as an AI error. DevTools' image-dimension issue is recorded as a browser observation without assigning authorship. No secret values or private tokens are included.

Implementation corrections above are covered by code commit `de2c8c5` and final strict typecheck/lint, 57 regression tests, real MCP fixture/approval acceptance and real browser MCP evidence. Scripted SDK output is explicitly labelled and does not assert that live model inference was performed. The agreed verification scope now uses the mock model and does not require live inference.

## Ex 3.1 observed tooling corrections

| Context | Observed error | Correction / verification |
| --- | --- | --- |
| Adding ESLint alongside TS 7 | Scoped npm override did not isolate a direct typescript-eslint peer; npm rejected installation with ERESOLVE | Removed the attempted override; installed a separate locked ESLint toolchain using its supported TS 6.0.3 peer. App/MCP/QA remain on TS 7. No force/legacy-peer-deps. Actual ESLint PASS |
| CI Playwright selection | Initial filename glob and start-anchored grep selected no tests; runner failed with No tests found | Match full file path with a regex and match the test title suffix without a start anchor. The reused fixture UI test ran and passed; no pass-with-no-tests flag |

The changed acceptance plan is a user-approved scope decision, not a new AI failure. No real model inference or hosted Actions result is invented.

## Observed deployment-preparation corrections

| Context | Observed AI-authored issue | Correction / evidence |
| --- | --- | --- |
| New hosting regression fixture | Direct throw in finally failed ESLint no-unsafe-finally | Moved the bounded cleanup guard into an async helper; kept all HTTP private-file/traversal assertions. ESLint and 58 regressions PASS |
| Blueprint schema check | Guessed SchemaStore endpoint returned no schema; the existing AJV 6 rejected Render's draft2020 schema | Read the official schema URL from Render docs/catalog and used the already installed Python Draft202012Validator. Blueprint PASS; no project dependency change or validation suppression |

Render HTTP 401 is recorded as an authentication blocker, not an AI error. A transient native Windows worker exit is not assigned to AI without evidence; the unchanged affected/full suites passed on rerun.


## Homework 1 observed correction (2026-12-23)

| Context | Observed AI-authored issue | Correction / evidence |
| --- | --- | --- |
| New Stories keyboard/browser regression | Home requested scrollLeft 0 but Chrome CSS snapping settled at 5 px, failing the real browser assertion | Match scroll-padding-inline to the list padding so the first snap position is the start; retain exact Home/previous assertions and rerun the browser regression |
| Adding the HW1 browser fixture to CI selection | A start-anchored title alternative selected only the original UI test because Playwright matches the full title/path | Remove the start anchor; verify that the browser command discovers and runs both tests (no pass-with-no-tests or skipped gate) |

Both corrections above passed the final 2-test real-Chrome browser fixture run; all 66 regressions, typecheck/lint/build and real MCP scans passed. Fixtures are explicit doubles; real upload acceptance is separate under qa/evidence/hw1.


## Homework 1 hosted-CI correction (2026-12-23)

The first real hosted run for ed3bc97, [51363206596](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51363206596), passed typecheck/lint, all 66 regressions, build, real MCP scans and mock approval, but the existing UI test failed: End then Home left Stories scrollLeft at 222 instead of 0. The rollback/retry browser fixture passed. The AI initially suspected CSS snap and removed it in 248a4ad; [run 51364728108](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51364728108) failed identically. That diagnosis was not sufficient; original snap CSS is restored.

The existing dialog onClose unconditionally focused its opener. The [HTML dialog closing algorithm](https://html.spec.whatwg.org/multipage/interactive-elements.html#close-the-dialog) restores native focus and then queues the close event, allowing a late handler to reclaim focus after the user moves to Stories. A deterministic delayed-close fixture added to the existing UI test reproduced RED locally: Stories became inactive immediately after the close notification. Fix: ignore stale close notifications while the dialog is reopened, and only apply fallback focus restoration while focus is still inside the closed dialog/on body; preserve a user's already selected outside control. The browser test retains all End/Home/button assertions and additionally verifies Stories keeps focus after the delayed notification. No gate/test is removed or converted to continue-on-error. Hosted verification is required before acceptance; live provider writes are not repeated for this UI-only correction.

Corrected application source `afbaa97e5775cef428f62c82d9ef2ace708568ac` passed [actual hosted run 51365997069](https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6/actions/runs/51365997069): all original gates, 66 regressions and both browser fixture tests, including the stronger delayed-close focus assertion. Local RED→GREEN and hosted success are distinct from the preserved real-service upload evidence.


## Homework 2 observed corrections (2026-12-23)

| Context | Observed AI-authored issue | Correction / verification |
| --- | --- | --- |
| Native MCP input_required form | The initial strict Zod confirmation object converted to additionalProperties, which the restricted elicitation schema rejects; the tool correctly returned an error and wrote zero files | Checked the installed builder directly; use a supported flat confirmation schema, retain strict tool input/base/digest guards, and add a builder/round-trip regression |
| Final ESLint pass | The added safe-label character class escaped a trailing hyphen unnecessarily; no-useless-escape rejected it | Remove only the unnecessary escape, preserving the allowed label set and all lint gates |
| Repository scanner regression | A new route-rejection test embedded a literal fake userinfo URL; the scanner correctly reported CREDENTIAL_URL in the test source | Construct the same harmless URL at runtime from explicitly labelled fixture values; retain userinfo rejection and credential detection rules unchanged |
| Reusing the diff dependency | Initial new MCP install selected 8.0.2; npm audit identified the known low-severity parse/apply advisory | Pin compatible 8.0.4 before acceptance/commit; keep the existing QA parser at that patched version and preserve the unrelated two critical runtime entries |

HW2 corrections above passed 73 regressions, strict typecheck/lint/build, existing browser regressions and real modern MCP/Chromium + mock SDK acceptance. Scripted approval is distinguished from genuine transport/browser calls; no real model or provider failure is invented.


## HW3 local implementation corrections

- An edit using PowerShell Get-Content without explicit UTF-8 corrupted Vietnamese literals in the existing browser fixture. ESLint detected irregular whitespace before acceptance. Restored that file from the clean HW2 Git version and reapplied only the tracker fixture additions using explicit UTF-8; no accepted baseline test/assertion was removed. No service or user data changed.
- Initial Sentry integration assumed an exported span type and a data-collection option name that SDK 11.29.0 does not expose. Strict typecheck rejected them. Corrected against installed official declarations: derive the span type from BrowserOptions.beforeSendSpan, use stackFrameVariables/frameContextLines, and supply ErrorEvent.type. No real Sentry delivery was claimed.

- Initial full regression exposed the root lockfile growing from 261,165 to 306,496 bytes beyond the scanner's 256 KiB source bound after legitimate HW3 tooling installation. Added a separate 512 KiB dependency-lock bound while still scanning every byte, retaining the 256 KiB source/8 MiB total limits and all old rejection assertions. New regression proves detection/redaction inside a 300 KiB lock and rejection beyond both bounds. No file was excluded and no gate was disabled.
- Reusing Stories introduced a control name containing the old carousel name, making an existing partial-name browser locator ambiguous. Gave tracker controls distinct Man Dan FC names; kept the existing browser assertions intact and re-ran all four browser fixture tests.


## HW3 production-preview evidence interpretation correction

The first trace-readback helper recursively treated Sentry's aggregate `browser_web_vital` default-zero fields as individual measurements, overwriting a real LCP value. This was caught during review before committing the new evidence. The final readback accepts only explicitly present `span.data` metric keys with their actual span IDs: LCP 388 ms, INP 128 ms and CLS 0.0006384965578715007. No aggregate placeholder zero is presented as a measured metric. Application tracing/sampling was not changed to manufacture data.


## Bonus A1–A4 observed corrections (2026-12-24)

| Observed AI-authored error | Correction / evidence |
| --- | --- |
| Initially assumed the MCP Node adapter shared server version2.5.0 and logger exposed info/error. Registry/types rejected both assumptions | Verified official published adapter2.1.2 peer compatibility with server/client2.5.0; use supported debug/warn. Strict typecheck/real HTTP SDK regression PASS; no forced peer install |
| New Vite8 browser auth fixture initially used incompatible CJS/named React exports | Corrected the explicit test double module export shape; retained all existing browser assertions. Six real-Chromium fixture cases PASS |
| Mongoose Connection.watch was treated as a native cursor exposing tryNext although its runtime wrapper did not | Switch Bonus publisher to native connection.db.watch; regression proves first tryNext event is delivered (not discarded), transient publish retries and cursor cleanup. Genuine upload and tracker stream acceptance PASS |
| New Bonus live assertions were originally below the reused HW1 evidence early return, so that run did not execute those assertions | Move Bonus assertions before that return. Fresh complete real-service run verifies request-ID unique/replay/conflict and Firebase member403/moderator201 audit path. Earlier upload success alone is not used to claim those checks |
| Reconnect handler captured the tracker object while listing only its method as hook dependency | Destructure stable reload callback and list it directly; full lint/typecheck/regression PASS |
| First optional reviewer validation checked only MCP call/result presence, allowing incomplete/error tool payloads to look reviewed | Decode bounded SDK result wrappers and require successful complete scan plus captured snapshot/browser cleanup. Add regression for errors/incomplete/malformed payloads; no real Gemini inference claimed |

An earlier genuine-service readback attempt failed without a proven cause. A fresh full run passed all original checks; this is not attributed to AI, network or provider behavior without evidence. The package advisories are dependency findings, not invented AI incidents. No raw tokens/provider errors were added to this audit.


## A3 remote-readiness correction

The initial remote HTTP tool advertised the inherited 5176 URL default even when auditing a differently configured preview. The completed HTTP schema now defaults to that configured allowlisted origin; actual SDK/Chromium regression calls the tool without a URL and gets the intended fixture. Cached startup provenance was also replaced with per-request Git HEAD/clean verification; the existing HTTP regression proves failure/recovery without relaxing Origin/auth/version/cleanup assertions. No model/hosted success is inferred from these tests.


## Bonus first hosted-CI correction (2026-12-24)

Actual Actions run51575383010 on d82df8a failed the existing TypeScript gate: upload-live.spec.ts statically resolved ../bonus/dist/governance.js before Bonus build had produced that file. A warm local generated directory hid this dependency. The optional real-service test now loads the same built module through an explicit runtime path with a narrow typed operator contract, like the existing server adapter. No gate/assertion is removed and the runtime module is still required for opted-in live tests. A local cold check physically moved the owned generated directory aside, passed TypeScript with it absent, and restored it. The first cold-check helper used a nonexistent tsc.js filename; corrected to TypeScript's actual bin/tsc before recording PASS. Linux rerun remains required.


## Stateless Gemini receipt correction

The initial receipt shape assumed the Interactions SDK id was always present. A real fixed-prompt store:false call completed without an id. Keep store:false and represent a missing server id as null, rather than inventing an ID or enabling storage. Add a scripted SDK-result regression for that real response shape. This smoke call contained no MCP credential or repository/audit data and is not counted as A3 remote-tool acceptance.


## Offline UID handoff regression from hosted PR CI

PR run51577941702 failed the original offline browser assertion (expected one saved card, got zero), although the push run's browser cases passed. The hook returned immediately when a flush was busy, losing a new UID/online request while the prior aborted drain still awaited storage. A deterministic React hook double reproduced RED: the current UID never received a drain after the previous one settled. Keep one coalesced flush request, resume it using the latest session after release, and suppress resume after unmount. Both lifecycle tests now GREEN; the full original six browser assertions and ten repetitions of the failing case PASS locally. No timeout/assertion or CI gate was relaxed; hosted rerun still required.


## Gemini protocol interoperability and fixture isolation

The initial Gemini binding forced MCP-Protocol-Version2026-07-28 in static remote headers although the actual Google client sent no Mcp-Method. Safe inbound metadata showed the initialize POST rejected400. Keep strict modern header validation; bind this client explicitly to supported2025-11-25 and serve that compatibility leg with the SDK's stateless enableJsonResponse transport. The built-in legacy fallback used SSE regardless of the modern JSON option, so it could not be relied on for a temporary JSON-only HTTPS path. Real local tests now retain modern missing-header400 and verify legacy initialize/list responses are JSON200, with the same Origin/auth/body/source/cleanup guards.

A push runner also returned scanner ok:false in the AST unit while the same-SHA PR passed. That unit scanned the entire mutable project while other tests create/remove fixture files. Isolate its positive source/Leak.ts in an owned temporary Git root, preserving all AST/redaction assertions; production scanner fail-closed and full-project stdio gates are unchanged. The precise transient scan exception was not captured, so no production scanner failure cause is invented.


## Actual Gemini response shape correction

A completed real Gemini call returned namespace-qualified names (lab6_qa:scan_env_secrets and lab6_qa:audit_wcag_route) and call_tool_result_json/structured_content wrappers. The original decoder accepted only bare names/camelCase and correctly failed closed, so completed inference was not counted as accepted review. Accept only the exact configured namespace, preserve full-envelope error checks, and add observed-shape and hostile-namespace/error regressions. Use canonical SDK timeout_ms/retries:none options. No raw model thoughts, output or secrets are retained.


## PR scope pagination correction

The real Bonus PR contained104 files; the original single-page100-file bound correctly blocked review but could not review the intended branch. Add bounded pagination (maximum3 pages/300 paths), verify the exact metadata count and uniqueness, ignore untrusted pagination destinations, and reject oversized/incomplete/foreign-head input. No files are silently omitted or review guards removed. Two regressions cover full pagination and rejection cases.


## Legacy stdio fixture isolation from concurrent root scans

Push run51583196283 failed the unchanged protocol assertion isError:false while its positive phase scanned the shared project. The protocol test also injected an oversized negative fixture into that shared root, and other tests create/remove source fixtures concurrently. Move this protocol subprocess and all its negative files into an owned temporary Git root using the same compiled server/SDK, preserve every schema/guard/error/recovery assertion, and validate cleanup paths. Full-project qa:scan remains a separate unchanged CI gate. The failed response did not preserve the exact scanner exception, so no more specific transient cause is asserted.

The first protocol-isolation cleanup placed an explicit guard throw inside finally; ESLint no-unsafe-finally rejected it. Move canonical-path validation/removal into the shared cleanup function and keep await cleanup in finally; no lint suppression or weaker path guard.
