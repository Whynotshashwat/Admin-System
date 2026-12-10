-- =====================================================================
-- PHASE 4 — NOTICES: ALUMNI AUDIENCE + REALTIME
-- Run once in the Supabase SQL Editor as the project owner.
-- Safe to re-run: every statement is idempotent.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Alumni audience
--    Adds "alumni" to notice_visible() so publishers can target alumni
--    instead of only reaching them through audience = 'all'.
-- ---------------------------------------------------------------------
create or replace function public.notice_visible(
  p_audience text,
  p_expiry timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when p_expiry is not null and p_expiry <= now() then false

    when p_audience = 'all' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.is_active = true
        and u.status = 'active'
    )

    when p_audience = 'students' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'student'
        and u.is_active = true
        and u.status = 'active'
    )

    when p_audience = 'parents' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'parent'
        and u.is_active = true
        and u.status = 'active'
    )

    when p_audience = 'alumni' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'alumni'
        and u.is_active = true
        and u.status = 'active'
    )

    when p_audience = 'staff' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role is not null
        and u.role not in ('student', 'parent', 'alumni')
        and u.is_active = true
        and u.status = 'active'
    )

    else false
  end;
$$;

revoke all on function public.notice_visible(text, timestamptz) from public;
grant execute on function public.notice_visible(text, timestamptz) to authenticated;


-- ---------------------------------------------------------------------
-- 2. Realtime
--    Adds public.notices to the Supabase Realtime publication so a
--    notice published in one tab appears in every other open tab
--    without a refresh. Realtime respects the existing RLS policy
--    (notice_visible / admin bypass), so audience scoping still holds.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notices'
  ) then
    alter publication supabase_realtime add table public.notices;
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 3. Verify (should return exactly one row)
-- ---------------------------------------------------------------------
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and tablename = 'notices';
