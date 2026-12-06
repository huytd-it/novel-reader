# Novel Reader

Web app đọc truyện chữ tiếng Việt — ưu tiên **trải nghiệm đọc: đơn giản, nhẹ, mượt**.
Nội dung được bảo vệ ở mức chặn bot phổ thông nhưng vẫn cho Google index phần công khai.

> Xem `SPEC.md` (bản gốc) để hiểu đầy đủ mục tiêu và các đánh đổi thiết kế.

## Stack

- **Frontend:** Vite + React 18 + TypeScript, React Router v6, Tailwind CSS (theming bằng CSS vars)
- **State:** TanStack Query (server) + Zustand (settings đọc, persist localStorage)
- **Backend:** [novel-platform](../novel-platform) — Laravel for Rust + PostgreSQL, cùng origin với SPA
  (phiên đăng nhập bằng cookie + CSRF). Endpoint: `novel-platform/contracts/reader-api.md`.
- **Nội dung:** quản lý ở novel2epub, publish sang novel-platform qua `/internal`. Reader không còn
  nhập EPUB/sửa chương; độc giả gửi *đề xuất sửa* về xưởng dịch.
- **Bảo mật/CDN:** Cloudflare (Tunnel, WAF, cache catalog, Turnstile)

> Thư mục `supabase/` chỉ còn để tham chiếu khi chuyển dữ liệu cũ; app không dùng Supabase nữa.

## Chạy local

```powershell
# 1. Backend (ở repo novel-platform): Postgres dev + migrate + server tại :8000
powershell -File ..\novel-platform\scripts\dev.ps1 -Detach

# 2a. Dev frontend có HMR: Vite proxy /api sang :8000
npm install
npm run dev

# 2b. Hoặc build để Laravel phục vụ trực tiếp tại http://127.0.0.1:8000
npm run build:platform
```

Ở dev, email đăng nhập chỉ ghi vào log server. Lấy link: `..\novel-platform\scripts\dev-login-link.ps1`.

## Scripts

| Lệnh | Việc |
|---|---|
| `npm run dev` | Dev server (proxy API sang novel-platform) |
| `npm run build` | Typecheck + build production vào `dist/` |
| `npm run build:platform` | Build rồi chép vào `novel-platform/public/` |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |

## Reader UX (tóm tắt)

- Pane căn giữa `max-width: 68ch`, padding ngang mobile 20px.
- 5 cỡ chữ (16 / 17.5 / 19 / 21 / 23px), 3 theme (paper/sepia/night), đổi font serif↔sans.
- Toolbar auto-hide khi cuộn xuống; tap giữa màn hình để hiện lại.
- Prefetch chương kế khi đọc quá 50%; lưu tiến độ debounce 2s + `sendBeacon` khi rời trang.
- Tôn trọng `prefers-reduced-motion`.
