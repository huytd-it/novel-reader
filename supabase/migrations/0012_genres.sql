-- 0012_genres.sql
-- Bảng thể loại chuẩn + chuẩn hoá genre để hết lỗi hoa-thường tạo 2 dòng
-- thể loại (đề xuất spec 2026-08-21). `books.genre` giữ text[], nhưng mọi giá
-- trị ghi vào đều là TÊN CHUẨN trong `genres` (khớp không phân biệt hoa thường
-- khi ghi). Backfill dưới đây gộp luôn các biến thể hoa-thường trong dữ liệu cũ.

-- ------------------------------------------------------------------
-- Bảng + RLS
-- ------------------------------------------------------------------
create table if not exists public.genres (
  id uuid primary key default uuid_generate_v4(),
  name text unique not null,
  created_at timestamptz default now()
);

alter table public.genres enable row level security;

-- select công khai (dropdown nav + trang quản lý).
drop policy if exists "public genres" on public.genres;
create policy "public genres" on public.genres
  for select using (true);

-- write chỉ admin (tái sử dụng is_admin() từ 0003).
drop policy if exists "admin manage genres" on public.genres;
create policy "admin manage genres" on public.genres
  for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------
-- Helper normalize: trim, gộp khoảng trắng, lowercase, viết hoa chữ cái đầu.
--   ' kiếm  hiệp ' -> 'Kiếm hiệp'
-- ------------------------------------------------------------------
create or replace function public.genre_normalize(v text)
returns text
language plpgsql
immutable
as $$
declare
  t text;
begin
  t := regexp_replace(v, '\s+', ' ', 'g');
  t := btrim(t);
  t := lower(t);
  if t = '' then return null; end if;
  return upper(substr(t, 1, 1)) || substr(t, 2);
end;
$$;

revoke all on function public.genre_normalize(text) from public;
grant execute on function public.genre_normalize(text) to anon, authenticated, service_role;

-- ------------------------------------------------------------------
-- Backfill: sinh genres từ dữ liệu cũ (đã gộp hoa-thường), rồi ghi lại
-- books.genre về dãy tên chuẩn, bỏ trùng.
-- ------------------------------------------------------------------
do $$
declare
  v_id uuid;
  v_genre text[];
  g text;
  c text;
  arr text[];
  i int;
begin
  for v_id, v_genre in select id, genre from public.books where genre is not null loop
    arr := array[]::text[];
    for i in 1..coalesce(cardinality(v_genre), 0) loop
      c := public.genre_normalize(v_genre[i]);
      continue when c is null;
      if not (c = any(arr)) then
        insert into public.genres (name) values (c)
        on conflict (name) do nothing;
        arr := arr || c;
      end if;
    end loop;
    update public.books set genre = arr where id = v_id;
  end loop;
end $$;

-- ------------------------------------------------------------------
-- RPC admin (SECURITY DEFINER + gate is_admin) — chỉ authenticated.
-- ------------------------------------------------------------------

-- Ghi danh sách thể loại chuẩn hoá cho 1 sách (AdminBookEdit dùng thay cho
-- cập nhật text[] thô). Tên chưa có trong genres -> tự tạo.
create or replace function public.admin_set_book_genres(p_book_id uuid, p_genres text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  g text;
  c text;
  arr text[] := array[]::text[];
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  foreach g in array p_genres loop
    c := public.genre_normalize(g);
    continue when c is null;
    select name into c from public.genres where lower(name) = lower(c) limit 1;
    if c is null then
      c := public.genre_normalize(g);
      insert into public.genres (name) values (c) on conflict (name) do nothing;
      select name into c from public.genres where lower(name) = lower(c) limit 1;
    end if;
    if not (c = any(arr)) then
      arr := arr || c;
    end if;
  end loop;
  update public.books set genre = arr where id = p_book_id;
end;
$$;

-- Đổi tên thể loại: cập nhật genres + thay đồng loạt trên mọi books.genre
-- (không phân biệt hoa thường, dedupe để không tạo trùng trong cùng 1 sách).
create or replace function public.admin_rename_genre(p_old text, p_new text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  new_name text;
  v_id uuid;
  v_genre text[];
  g text;
  cand text;
  arr text[];
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  new_name := public.genre_normalize(p_new);
  if new_name is null then
    raise exception 'invalid genre name';
  end if;
  if exists (select 1 from public.genres where lower(name) = lower(new_name) and name <> p_old) then
    delete from public.genres where name = p_old;
  else
    update public.genres set name = new_name where name = p_old;
  end if;
  for v_id, v_genre in select id, genre from public.books where genre is not null loop
    arr := array[]::text[];
    foreach g in array v_genre loop
      cand := case when lower(g) = lower(p_old) then new_name else g end;
      if not exists (select 1 from unnest(arr) u where lower(u) = lower(cand)) then
        arr := arr || cand;
      end if;
    end loop;
    update public.books set genre = arr where id = v_id;
  end loop;
end;
$$;

-- Gộp nhiều thể loại nguồn vào 1 đích, xoá các nguồn khỏi genres.
create or replace function public.admin_merge_genres(p_target text, p_sources text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_name text;
  v_id uuid;
  v_genre text[];
  g text;
  cand text;
  arr text[];
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  target_name := public.genre_normalize(p_target);
  if target_name is null then
    raise exception 'invalid target genre';
  end if;
  select name into target_name from public.genres where lower(name) = lower(target_name);
  if target_name is null then
    insert into public.genres (name) values (public.genre_normalize(p_target))
    on conflict (name) do nothing;
    select name into target_name from public.genres
    where lower(name) = lower(public.genre_normalize(p_target));
  end if;
  for v_id, v_genre in select id, genre from public.books where genre is not null loop
    arr := array[]::text[];
    foreach g in array v_genre loop
      if lower(g) = any (select lower(s) from unnest(p_sources) s) then
        cand := target_name;
      else
        cand := g;
      end if;
      if not exists (select 1 from unnest(arr) u where lower(u) = lower(cand)) then
        arr := arr || cand;
      end if;
    end loop;
    update public.books set genre = arr where id = v_id;
  end loop;
  delete from public.genres
    where lower(name) = any (select lower(s) from unnest(p_sources) s);
end;
$$;

-- Xoá thể loại: gỡ khỏi mọi books.genre + xoá khỏi genres.
create or replace function public.admin_delete_genre(p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_genre text[];
  g text;
  arr text[];
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  for v_id, v_genre in select id, genre from public.books where genre is not null loop
    arr := array[]::text[];
    foreach g in array v_genre loop
      if lower(g) <> lower(p_name) then
        arr := arr || g;
      end if;
    end loop;
    update public.books set genre = arr where id = v_id;
  end loop;
  delete from public.genres where lower(name) = lower(p_name);
end;
$$;

-- Thêm thể loại mới (chuẩn hoá, bỏ qua nếu đã tồn tại).
create or replace function public.admin_add_genre(p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c text;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  c := public.genre_normalize(p_name);
  if c is null then
    raise exception 'invalid genre name';
  end if;
  insert into public.genres (name) values (c)
  on conflict (name) do nothing;
end;
$$;

revoke all on function public.admin_set_book_genres(uuid, text[]) from public;
revoke all on function public.admin_rename_genre(text, text) from public;
revoke all on function public.admin_merge_genres(text, text[]) from public;
revoke all on function public.admin_delete_genre(text) from public;
revoke all on function public.admin_add_genre(text) from public;
grant execute on function public.admin_set_book_genres(uuid, text[]) to authenticated;
grant execute on function public.admin_rename_genre(text, text) to authenticated;
grant execute on function public.admin_merge_genres(text, text[]) to authenticated;
grant execute on function public.admin_delete_genre(text) to authenticated;
grant execute on function public.admin_add_genre(text) to authenticated;

-- ------------------------------------------------------------------
-- RPC công khai (SECURITY INVOKER — RLS books tự giới hạn published).
-- Mọi dòng genres (kể cả count 0), book_count = số sách đã publish có chứa.
-- ------------------------------------------------------------------
create or replace function public.genres_with_counts()
returns table (name text, book_count bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select g.name,
         (select count(*) from public.books b
          where b.is_published and b.genre @> array[g.name]) as book_count
  from public.genres g
  order by g.name;
$$;

revoke all on function public.genres_with_counts() from public;
grant execute on function public.genres_with_counts() to anon, authenticated;