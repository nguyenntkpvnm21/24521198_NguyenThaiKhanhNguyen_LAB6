# Lab 6 · Justice Journal

React 19/createRoot + TypeScript strict + Vite/CSS, Firebase Modular/Admin, Zod, Express 5, Mongoose 8, Cloudinary signed direct upload, Pusher Channels. Phạm vi: Ex 0.1–2.1, Sprint 1–2; không Ex 2.2+, Sprint 3, Homework.

## Setup và chạy

Node.js 24, npm, Chrome (hoặc đặt `LAB6_BROWSER_PATH`):

```powershell
npm ci
npm --prefix mcp ci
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
npm run typecheck   # web + API/scripts + MCP
npm run lint        # web/API + MCP
npm test            # web + API + MCP; MCP test gọi subprocess stdio thật
npm run build       # dist/, dist-server/, mcp/dist/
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

Kiểm tra upload thật khi đã có Cloudinary: xem Network xác nhận binary chỉ đến `api.cloudinary.com`, POST metadata thành công, một card mới xuất hiện; reload còn bài; tab thứ hai nhận đúng một card. Thử sai MIME/size, mất mạng khi upload và metadata lỗi: không có thông báo thành công giả. Hiện chưa có cấu hình Cloudinary nên chưa xác minh luồng này end-to-end.

## MCP stdio (Ex 2.1)

Package độc lập `mcp/`, dùng [`@modelcontextprotocol/server` 2.5.0](https://ts.sdk.modelcontextprotocol.io/v2/), `registerTool`, Zod input/output schemas và structuredContent. Sau build, cấu hình MCP host dùng executable `node`, argument là đường dẫn tuyệt đối tới `mcp/dist/main.js`. Không chạy qua npm banner vào stdout; server chỉ ghi protocol ra stdout, diagnostics đã che chi tiết ra stderr.

Tools: `check_env_leaks`, `audit_wcag_buttons`. Input `{ "maxFindings": 50 }`, không nhận đường dẫn. Root cố định theo vị trí package; bỏ .git/node_modules/dist/dist-server/binary/symlink. Giới hạn 1500 files, 5000 entries, 256 KiB/file, 8 MiB tổng, tối đa 100 findings. Private env chỉ kiểm tra tracked/ignored, không đọc giá trị; env ignore hợp lệ không bị coi là leak. Finding chỉ có path/line/column/code/mô tả che giá trị. Vượt giới hạn trả isError và structuredContent an toàn, process vẫn sống.

Accessibility audit dùng Babel JSX AST; dynamic labels, aria-labelledby targets, CSS/focus và toàn bộ WCAG cần kiểm tra browser, không có chứng nhận WCAG từ static scan. Test stdio thật: `npm --prefix mcp test` (list/call hai tool, invalid input, lỗi scan và phục hồi).

## Trạng thái và giới hạn

Xem [TASK_DECOMPOSITION.md](TASK_DECOMPOSITION.md), [project_rules.md](project_rules.md), [AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md). Auth, ID token qua Firebase Admin và Pusher event thật đã xác minh; MongoDB riêng đã kết nối/tạo index/GET thật. Direct upload → verified media → post DB → broadcast thật vẫn bị chặn bởi ba biến Cloudinary; các nhánh độc lập được test bằng doubles.

Theo yêu cầu vẫn giữ Mongoose 8. `npm audit` hiện báo hai critical entries (`mongoose`/`mongodb`, gồm advisory của driver); bản sửa npm đề xuất đổi major Mongoose 9. Không override driver không tương thích hoặc tự đổi stack. Build web hiện có cảnh báo chunk khoảng 509 kB; build vẫn PASS.
