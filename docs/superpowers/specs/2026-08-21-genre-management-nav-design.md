# Xử lý thể loại chuẩn + Trang quản lý thể loại + Nav chính

Ngày: 2026-08-21
Trạng thái: Approved

## Bối cảnh

`books.genre` là cột `text[]` gõ tự do (migration 0001). Admin nhập genre tách
bằng dấu phẩy ở `AdminBookEdit`; `useGenres` (src/hooks/useGenres.ts) và
`fetchDistinctGenres` (src/lib/adminBooks.ts) gộp bằng `Set` phân biệt hoa
thường → "Kiếm hiệp" / "kiếm hiệp" thành 2 dòng thể loại riêng. Bộ lọc qua URL
`?genre=` cũng khớp chính xác chuỗi nên nhạy cảm với lỗi hoa thường.

Nav chính hiện tại (SiteHeader) chỉ có: logo + dropdown Thể loại + search +
chuông + account — chưa có lối vào Đọc tiếp, xếp hạng, truyện mới.

## Mục tiêu

1. Chuẩn hoá thể loại để không còn 2 dòng trùng nhau do khác hoa thường.
2. Trang quản lý thể loại cho admin (thêm / đổi tên / gộp / xoá).
3. Nav chính hiển thị thông tin hữu ích hơn: Đọc tiếp, số truyện theo thể
   loại, link nhanh Xếp hạng / Truyện mới.

## Phần 1 — Bảng `genres` + chuẩn hoá (Migration `0012_genres.sql`)

### Bảng

```sql
create table public.genres (
  id uuid primary key default uuid_generate_v4(),
  name text unique not null,          -- tên chuẩn hiển thị, ví dụ "Kiếm hiệp"
  created_at timestamptz default now()
);
```

Không có cột `slug` — URL và bộ lọc vẫn dùng `name` (khớp chuỗi như hiện tại).

### RLS

- `select` công khai (anon + authenticated) — cho dropdown nav và trang quản lý.
- `insert / update / delete` chỉ admin, tái sử dụng `is_admin()` (0003).

### Helper `genre_normalize(v text) returns text`

- `trim` + `lower` toàn chuỗi + viết hoa chữ cái đầu (chuẩn tiếng Việt):
  "kiếm hiệp" → "Kiếm hiệp", "KIẾM  HIỆP" → "Kiếm hiệp".
- `immutable`, dùng chung cho backfill lẫn RPC.

### Backfill (cùng migration, chạy 1 lần)

- Sinh bảng `genres` từ các giá trị trong `books.genre` (đã normalize + dedupe).
- Ghi lại mỗi `books.genre` về dãy tên chuẩn, bỏ trùng → gộp vĩnh viễn các
  biến thể hoa-thường trong dữ liệu cũ.

### RPC — admin (SECURITY DEFINER, gate `is_admin()`, chỉ `authenticated`)

- `admin_set_book_genres(p_book_id uuid, p_genres text[])`
  - Với mỗi tên: khớp `genres.name` theo lowercase; thiếu → `genre_normalize`
    + insert; dùng tên chuẩn.
  - Dedupe, ghi lại `books.genre`. AdminBookEdit gọi RPC này thay vì ghi
    `genre` thô trong `updateBook`.
- `admin_rename_genre(p_old text, p_new text)`
  - `p_new` normalize; đổi `genres.name`; thay đồng loạt trong mọi `books.genre`
    (dedupe theo lowercase trong từng sách để không tạo trùng mới).
- `admin_merge_genres(p_target text, p_sources text[])`
  - Thay từng nguồn bằng `p_target` trong mọi sách; xoá các nguồn khỏi `genres`.
- `admin_delete_genre(p_name text)`
  - Gỡ khỏi mọi `books.genre`; xoá khỏi `genres`.
- `admin_add_genre(p_name text)`
  - `genre_normalize` + insert nếu chưa tồn tại (on conflict do nothing). Dùng
    cho nút "Thêm thể loại" ở trang quản lý.

### RPC — công khai (SECURITY INVOKER, RLS tự áp)

- `genres_with_counts() returns table (name text, book_count bigint)`
  - Mọi dòng `genres` (kể cả count 0), `book_count` = số sách **đã publish**
    có chứa genre đó (`b.genre @> array[name]`).
  - Dùng cho dropdown nav và trang quản lý.

### Client

- Thêm `src/lib/genres.ts`: `fetchGenresWithCounts()` + các wrapper rpc admin.
- `GenreMenu` chuyển sang `genres_with_counts` (hiện tên + số truyện).
- `useGenres` giữ nguyên cho chip/sidebar Library (sau backfill đã sạch).

## Phần 2 — Trang quản lý thể loại (`/admin/genres`)

- Route mới lazy trong `App.tsx` + item "Thể loại" trong `AdminNav`
  (src/components/admin/AdminNav.tsx).
- Dữ liệu: `genres_with_counts` → danh sách (tên + số truyện).
- Thao tác:
  - **Thêm**: input + nút → `admin_add_genre`.
  - **Đổi tên**: inline → `admin_rename_genre`.
  - **Gộp trùng**: chọn đích + các nguồn → `admin_merge_genres`.
  - **Xoá**: ConfirmDialog → `admin_delete_genre`.
- Sau mỗi thao tác invalidate: `['genres-counts']`, `['books']`,
  `['admin-books']`, `['admin-book']`, `['admin-genres']`.

## Phần 3 — Nav chính

Layout desktop mới cho `SiteHeader`:

```
Logo | Truyện mới · Xếp hạng · Thể loại ▾ · Đọc tiếp ▾ | Search · Bell · Account
```

- **Truyện mới** → `/?sort=moi` (lưới duyệt mới nhất).
- **Xếp hạng** → `/#xep-hang`; thêm `id="xep-hang"` quanh `RankingWidget` trên
  trang chủ (Library).
- **Thể loại ▾** → `genres_with_counts`, mỗi dòng `Tên (số truyện)` →
  `/?genre=<name>`. Giữ mục "Tất cả thể loại".
- **Đọc tiếp ▾** → NavPopover liệt kê top vài mục từ `fetchMyShelf`
  (src/lib/progress.ts), mỗi dòng hiện tên truyện + "Chương x/y · z%", bấm vào
  tiếp tục. Ẩn khi chưa đăng nhập hoặc kệ rỗng.
- Mobile: ẩn 2 link text (Truyện mới / Xếp hạng), giữ các dropdown.

## Không làm (YAGNI)

- Không thêm cột `slug` cho genres — filter theo `name`.
- Không tạo route `/xep-hang` riêng — link anchor về trang chủ.
- Không đổi `useGenres` / `fetchDistinctGenres` — sau backfill dữ liệu đã sạch.
- Không chỉnh luồng import (admin-import không set genre).

## Kiểm thử

- Sau khi apply migration: `genres_with_counts()` trả danh sách đã gộp;
  `books.genre` không còn biến thể hoa-thường trùng nhau.
- `npm run typecheck` + `npm run lint` pass.