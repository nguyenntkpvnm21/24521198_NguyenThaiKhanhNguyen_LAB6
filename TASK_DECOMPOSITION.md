# Lab 6 — Task decomposition

Phạm vi: Ex 0.1 → Ex 2.1, gồm Sprint 1–2. Không Ex 2.2+, Sprint 3, Homework. Tên chuẩn: **TASK_DECOMPOSITION.md**.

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

## Nộp bài qua GitHub

Người dùng đã yêu cầu push toàn bộ lịch sử từ khởi tạo đến hết Ex 2.1 lên nhánh main của https://github.com/nguyenntkpvnm21/24521198_NguyenThaiKhanhNguyen_LAB6. Không có Ex 2.2/Sprint 3/Homework. Chỉ .env.example placeholder được theo dõi; các env riêng tư, node_modules và build outputs bị ignore. Kiểm tra trước push: 93 blobs trong lịch sử, 0 private env path và 0 match với secret đang cấu hình; không in giá trị. Kết quả chức năng và rủi ro npm audit giữ nguyên như các phần trên.
