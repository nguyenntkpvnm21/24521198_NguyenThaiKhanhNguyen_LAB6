# Lab 6 · Justice Journal

React 19 + TypeScript strict + Vite; Firebase Modular Auth, Zod, Pusher Channels và CSS thường. Phạm vi: Ex 0.1, Ex 0.2, Sprint 1 (#JusticeForHimassTanVuu). Không có backend, Homework, cloud upload hay lưu bài lên server.

Node.js 24 và npm:

```powershell
npm ci
Copy-Item .env.example .env.local  # chỉ khi chưa có .env.local
npm run dev
```

Dev: http://127.0.0.1:5176 (strict port, riêng với Lab 5).

Điền cấu hình client công khai vào `.env.local`, rồi khởi động lại Vite:

| Biến | Giá trị |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web app apiKey |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase authDomain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase projectId |
| `VITE_FIREBASE_APP_ID` | Firebase Web app appId |
| `VITE_PUSHER_KEY` | Pusher Channels public key |
| `VITE_PUSHER_CLUSTER` | Cluster của app, ví dụ `ap1` |
| `VITE_PUSHER_CHANNEL` | Public channel riêng, ví dụ `lab6-evidence` |
| `VITE_PUSHER_EVENT` | Tên event, ví dụ `post-created` |

`.env.local` bị Git bỏ qua. Không đưa service account, Pusher secret, admin/storage credentials vào frontend; mọi biến `VITE_*` đều có thể đọc từ trình duyệt. Thiếu cấu hình thì feed demo vẫn hoạt động và báo trạng thái chưa kết nối.

Firebase Console → Authentication → Sign-in method: bật Email/Password. Trong Settings → Authorized domains, cho phép `localhost` và `127.0.0.1` nếu cần. Dùng dialog Đăng ký, kiểm tra tên hiển thị, Đăng xuất rồi Đăng nhập lại cùng tài khoản. Dữ liệu nhập sai được báo tại trường; Escape/Đóng trả focus về nút mở.

Pusher Dashboard → app tương ứng → Debug Console/Event Creator: gửi event theo hai biến channel/event ở trên, với payload JSON trực tiếp (không bọc trong `post`):

```json
{
  "_id": "demo-console-001",
  "author": "Người kiểm tra · Demo",
  "createdAt": "2026-12-11T10:00:00+07:00",
  "caption": "Bài kiểm tra realtime minh họa, không phải bằng chứng thật.",
  "verification": "unverified",
  "isDemo": true
}
```

`verification`: `unverified`, `reviewing`, `verified`. `imageUrl` và `imageAlt` tùy chọn; URL ảnh ngoài phải dùng HTTPS. Event hợp lệ được thêm đầu feed; gửi lại `_id` không tạo bài trùng, payload sai bị bỏ qua và không refetch feed. Đây là public channel: chỉ gửi dữ liệu công khai, không chứa thông tin riêng tư. Không thêm server hoặc dùng secret trong frontend để phát event.

Stories và bài mẫu đều ghi rõ Demo. Like/Verify là lựa chọn cục bộ của người xem, không xác thực bằng chứng hoặc lưu server. Share dùng trình duyệt/clipboard; liên kết theo `_id` không phải một permalink lưu trữ bài realtime sau khi tải lại. Form ảnh dùng native FormData, nhận JPEG/PNG/WebP tối đa 5 MB, preview có revoke URL. Nút Kiểm tra bản nháp chỉ validation, chưa upload hay đăng bài.

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

Browser test dùng Chrome đã cài trên Windows; có thể đặt `LAB6_BROWSER_PATH` tới Chromium/Chrome khác. Kiểm tra dialog bằng bàn phím, mobile 320/390px và desktop, Like/Verify/Share, validation/preview; không lưu screenshot/report. Unit test dùng SDK doubles để kiểm tra StrictMode, listener cleanup, delta validation/dedup và vòng đời preview, không chứng minh dịch vụ thật.

Để thử dịch vụ thật (khi cấu hình sẵn):

```powershell
$env:LAB6_LIVE_SERVICES = '1'
npm run test:browser
Remove-Item Env:LAB6_LIVE_SERVICES
```

Bài Firebase tạo tài khoản thử ngẫu nhiên, kiểm tra đăng ký/đăng xuất/đăng nhập và xóa chính tài khoản thử trong cleanup. Nếu Email/Password chưa bật, bài đó được ghi rõ skipped. Bài Pusher xác minh subscription thật; việc nhận delta từ dịch vụ phải kiểm tra thêm bằng Event Creator ở trên. Không có mock mode hoặc event tự phát trong ứng dụng.

Tài liệu: [Firebase Auth](https://firebase.google.com/docs/auth/web/start), [Pusher events](https://pusher.com/docs/channels/using_channels/events/).
