-- 0011_chapter_content_edit.sql
-- Cho phép admin sửa nội dung chương (chapter_contents) trực tiếp từ client,
-- kèm lịch sử chỉnh sửa ghi TỰ ĐỘNG qua trigger — không thể bỏ qua log dù
-- sửa qua đường nào (form sửa 1 chương hay RPC tìm & thay hàng loạt bên dưới).
-- Toàn bộ truyện trong hệ thống này đều vào qua admin-import (EPUB) nên
-- không cần cột phân biệt "nguồn sách" — mọi book đều đủ điều kiện sửa.

-- ------------------------------------------------------------------
-- RLS: admin đọc/sửa chapter_contents trực tiếp (như chapters ở 0010)
-- ------------------------------------------------------------------
drop policy if exists "admin select chapter contents" on chapter_contents;
create policy "admin select chapter contents" on chapter_contents
  for select using (public.is_admin());

drop policy if exists "admin update chapter contents" on chapter_contents;
create policy "admin update chapter contents" on chapter_contents
  for update using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------
-- Lịch sử chỉnh sửa nội dung chương
-- ------------------------------------------------------------------
create table if not exists chapter_content_edits (
  id bigserial primary key,
  chapter_id uuid not null references chapters(id) on delete cascade,
  editor_id uuid references auth.users(id) on delete set null,
  old_content text not null,
  new_content text not null,
  created_at timestamptz default now()
);
create index if not exists chapter_content_edits_chapter_idx
  on chapter_content_edits (chapter_id, created_at desc);

alter table chapter_content_edits enable row level security;

drop policy if exists "admin read chapter edits" on chapter_content_edits;
create policy "admin read chapter edits" on chapter_content_edits
  for select using (public.is_admin());

-- Cố ý KHÔNG có policy insert/update/delete cho client — chỉ trigger
-- (security definer) mới ghi được, nên admin không thể sửa/xoá log từ UI.

create or replace function public.log_chapter_content_edit()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.content is distinct from old.content then
    insert into chapter_content_edits (chapter_id, editor_id, old_content, new_content)
    values (old.chapter_id, auth.uid(), old.content, new.content);
  end if;
  return new;
end;
$$;

drop trigger if exists on_chapter_content_update on chapter_contents;
create trigger on_chapter_content_update
  after update on chapter_contents
  for each row execute function public.log_chapter_content_edit();

-- ------------------------------------------------------------------
-- Tìm & thay thế hàng loạt trong toàn truyện
-- Literal, phân biệt hoa/thường (strpos/replace, không phải regex) — an
-- toàn với ký tự đặc biệt trong nội dung EPUB, không cần escape ở client.
-- ------------------------------------------------------------------

-- Preview: đếm số lần khớp theo từng chương, KHÔNG kéo nội dung đầy đủ về
-- client (truyện dài hàng trăm chương preview vẫn nhẹ).
create or replace function public.admin_search_chapter_content(
  p_book_id uuid,
  p_query text
)
returns table (
  chapter_id uuid,
  chapter_index int,
  chapter_title text,
  match_count int
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_query is null or length(p_query) = 0 then
    raise exception 'empty_query';
  end if;

  return query
    select
      c.id,
      c.index,
      c.title,
      ((length(cc.content) - length(replace(cc.content, p_query, ''))) / length(p_query))::int
    from chapters c
    join chapter_contents cc on cc.chapter_id = c.id
    where c.book_id = p_book_id
      and strpos(cc.content, p_query) > 0
    order by c.index;
end;
$$;

revoke all on function public.admin_search_chapter_content(uuid, text) from public;
grant execute on function public.admin_search_chapter_content(uuid, text)
  to authenticated;

-- Áp dụng thay thế lên các chương khớp (hoặc chỉ p_chapter_ids nếu admin đã
-- chọn lọc từ kết quả preview). Cập nhật lại word_count trong cùng câu lệnh.
-- Lịch sử tự ghi bởi trigger on_chapter_content_update ở trên.
create or replace function public.admin_replace_chapter_content(
  p_book_id uuid,
  p_query text,
  p_replacement text default '',
  p_chapter_ids uuid[] default null
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_query is null or length(p_query) = 0 then
    raise exception 'empty_query';
  end if;

  with matched as (
    select cc.chapter_id, replace(cc.content, p_query, coalesce(p_replacement, '')) as new_content
    from chapter_contents cc
    join chapters c on c.id = cc.chapter_id
    where c.book_id = p_book_id
      and (p_chapter_ids is null or c.id = any(p_chapter_ids))
      and strpos(cc.content, p_query) > 0
  ),
  updated_content as (
    update chapter_contents cc
    set content = m.new_content
    from matched m
    where cc.chapter_id = m.chapter_id
    returning cc.chapter_id, cc.content
  )
  update chapters c
  set word_count = case
    when trim(uc.content) = '' then 0
    else array_length(regexp_split_to_array(trim(uc.content), '\s+'), 1)
  end
  from updated_content uc
  where c.id = uc.chapter_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.admin_replace_chapter_content(uuid, text, text, uuid[]) from public;
grant execute on function public.admin_replace_chapter_content(uuid, text, text, uuid[])
  to authenticated;
