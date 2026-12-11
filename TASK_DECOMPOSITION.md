# Lab 6 — Task decomposition

Phạm vi đã cho phép: Ex 0.1 → Ex 2.1, gồm Sprint 1–2. Không Ex 2.2+, Sprint 3, Homework. Tên chuẩn: **TASK_DECOMPOSITION.md**.

Trạng thái tổng: đã hoàn tất code và kiểm tra độc lập; **chưa nghiệm thu toàn bộ luồng direct upload thật**, vì thiếu Cloudinary. Người dùng đã chọn ghi blocker và hoàn tất phần độc lập.

| Mục | Yêu cầu / tiêu chí nghiệm thu | Code và test tự động | Dịch vụ thật / blocker | Commit liên quan |
| --- | --- | --- | --- | --- |
| Ex 0.1 | Firebase Modular đăng ký/login/logout; Zod; native dialog/useId/label; listener ổn định, loading/error và cleanup | Đã code. Unit test xác nhận typing không subscribe lại và StrictMode cleanup; Chrome kiểm tra Tab/Escape/focus | PASS: người dùng xác nhận Email/Password đã bật đúng project; đăng ký, đăng xuất, đăng nhập lại và reload giữ phiên đều PASS trên web thật. Agent đã kiểm tra lại bằng Chrome thật: đăng ký/tên hiển thị/logout/login/reload giữ phiên đều PASS và xóa tài khoản thử trong cleanup. ID token thật được Admin chấp nhận trước provider-unavailable 503. Số lần subscribe khi typing được xác minh bằng test double, không tuyên bố đo listener SDK thật | 6afd19c, 9e7fca4, 807f197, a95df17, a7d5425 |
| Ex 0.2 | Native FormData; Zod payload; prepend/dedup `_id`; functional updater, cleanup; không refetch hoặc reconnect vì input/Like/Verify | Đã code/test: payload sai, replay, cleanup, setter ổn định; API-create/event chống trùng | PASS: script publisher dùng Pusher server thật + Chrome nhận event, prepend, replay không trùng, không GET lại feed. Payload demo; không lưu DB và không chứng minh DB→event | 8305839, 807f197, a95df17 |
| Sprint 1 | Stories/PostStream/PostCard responsive; demo minh bạch; Like/Verify aria-pressed, Share; preview/validation và loading/empty/error | Đã code. Giữ regression cũ; Chrome 320/390/1280px, bàn phím/thao tác/preview/console PASS | UI browser test có fixture feed xác định, không phải dữ liệu DB thật; Firebase và Pusher riêng như trên. Không có blocker riêng của Sprint 1 | 8305839, 9e7fca4, a95df17 |
| Ex 1.1 | Auth POST media/sign; MIME/size 400; server key/owner; signed binary trực tiếp; provider metadata + magic bytes thật, không buffer toàn file | Đã code/test. 401, MIME/size, namespace, ký overwrite=false/allowed formats, kiểm tra resource + Range tối đa 32 bytes | Admin xác minh ID token thật PASS; Cloudinary public sample Range 206/32 bytes PASS chỉ chứng minh cơ chế transport. **Thiếu CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET**; chưa ký/upload/xác minh asset Lab 6 thật | 807f197, a95df17 |
| Ex 1.2 | Auth/Zod POST posts; chỉ media đúng provider/owner/phạm vi; username/uid từ token; GET giới hạn; Mongo timestamps/index/idempotency | Đã code/test: foreign/expired/unverified media không ghi DB, tùy ý URL/uid bị từ chối, save trước publish, retry không tạo trùng; GET limit tối đa 50 | PASS: kết nối DB lab6, tạo index riêng và GET feed thật (0 bài), HTTP 401 thật. **Chưa có post từ verified media thật vì Cloudinary thiếu**. Giữ Mongoose 8 theo yêu cầu; npm audit còn hai critical entries trong chuỗi driver | 807f197 |
| Sprint 2 | Sign→XHR binary→JSON metadata→persisted feed; progress byte thật; retry, chặn submit kép, giữ input; response/event delta không trùng; một đường phát sau save | Đã tích hợp và test failure/progress/retry/idempotency + race giữa initial GET/delta. Route là đường publish duy nhất trong ứng dụng; không có Change Stream | **Blocked E2E**: chưa đo upload/progress, tạo post/media thật và DB→Pusher→tab thứ hai trong cùng luồng do thiếu Cloudinary. Không đánh dấu doubles là dịch vụ thật | 807f197, a95df17 |
| Ex 2.1 | Package TS stdio độc lập; official registerTool/Zod input-output; check_env_leaks/audit_wcag_buttons read-only, root/bounds/redaction; error không chết process | Đã code; 5 test MCP gồm fixtures giả, redaction, symlink/limits và false-positive regression | PASS: SDK client thực sự spawn subprocess, list/call cả hai tool, schema output, invalid input, isError scan-limit và gọi tiếp sau lỗi. Audit repo thật qua stdio: complete=true, 0 findings cho mỗi tool; static audit không chứng nhận WCAG hoặc không còn mọi secret | 046c2d2 |

## Xác minh thủ công do người dùng cung cấp

- Firebase Email/Password đã được bật trong đúng project.
- Web thật: đăng ký PASS, đăng xuất PASS, đăng nhập lại PASS, reload giữ phiên PASS.
- Đây là kết quả người dùng xác nhận, không phải test double và không tự suy diễn thành kết quả của agent. Không lưu email tài khoản thật, mật khẩu hoặc token.
- Kết quả agent kiểm tra bổ sung và blocker direct upload được ghi riêng bên dưới.

## Kiểm tra cuối

- `npm run typecheck`: PASS cho web, API/scripts và MCP strict TypeScript.
- `npm run lint`: PASS cho web/API và MCP.
- `npm test`: **30 PASS** = 14 web + 11 API + 5 MCP. Các SDK/provider doubles chỉ xác minh nhánh độc lập; stdio protocol là process thật.
- `npm run build`: PASS cho dist/, dist-server/, mcp/dist/. Web có cảnh báo chunk 509.28 kB; không che cảnh báo bằng tăng limit.
- Chrome với `LAB6_LIVE_SERVICES=1`: chạy lại **3/3 PASS** (UI có fixture feed; Firebase thật; Pusher subscription thật). Test Firebase nay xác minh thêm reload giữ phiên, trạng thái đã đăng nhập sau reload và token được Admin chấp nhận trước khi provider báo thiếu cấu hình; cleanup tài khoản thử PASS. Commit kiểm chứng: a7d5425.
- `scripts/verify-pusher.ts`: PASS với publisher/server credential thật, prepend/replay/no-refetch; không log credential và không ghi DB.
- API hiện chạy cổng 3006, web cổng 5176. Health degraded chỉ bởi ba biến Cloudinary. Lab 5 working tree không thay đổi; chưa push.

## Việc ngoài code còn thiếu

1. Điền `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` vào `.env.server.local`, rồi restart API.
2. Chạy luồng bằng browser thật: signed upload/progress → verified media → Mongo post → reload giữ bài → tab khác nhận đúng một delta. Khi chưa làm, các hàng Ex 1.1/1.2/Sprint 2 giữ trạng thái chưa nghiệm thu dịch vụ.
3. Rủi ro dependency: npm audit báo hai critical entries mongoose/mongodb; bản sửa npm đề xuất chuyển Mongoose 9. Không tự đổi major hoặc override driver khi yêu cầu hiện tại là Mongoose 8.

## Màn hình sẵn sàng chụp thủ công

Feed/stories và empty state; dialog đăng ký/login + validation; user đang đăng nhập/logout; ảnh preview + lỗi MIME/size; card/Like/Verify/Share từ event demo thật khi trang đang subscribe. Màn upload thành công/progress và post persisted thật chưa sẵn sàng nghiệm thu trước khi gỡ blocker Cloudinary. Không tạo screenshot/evidence report tự động.

Quy tắc: project_rules.md. Lỗi AI quan sát thực tế: AI_FAILURE_AUDIT.md. Setup và payload: README.md.
