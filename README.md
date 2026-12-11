# Lab 6

Nền tảng Vite + React 19 + TypeScript strict, dùng CSS thông thường.

Phạm vi toàn đợt: Ex 0.1, Ex 0.2 và Sprint 1. Hiện tại chỉ khởi tạo nền tảng; chưa triển khai feed, auth, upload, Homework hoặc Exercise/Sprint khác.

Yêu cầu: Node.js 24 và npm.

Cài đặt và chạy:

```powershell
npm ci
npm run dev
```

Mở địa chỉ do Vite hiển thị trong terminal.

Kiểm tra và build:

```powershell
npm run typecheck
npm run lint
npm run build
```

Không đưa secrets vào source hoặc Git. Các file `.env` và `.env.*` được bỏ qua; biến `VITE_*` có thể xuất hiện trong mã gửi đến trình duyệt, nên không dùng để chứa secrets.
