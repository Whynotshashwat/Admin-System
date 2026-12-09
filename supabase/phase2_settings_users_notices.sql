-- ============================================================
-- PHASE 2: SETTINGS, USER MANAGEMENT, NOTICES
-- Run this in the Supabase SQL Editor. Safe to re-run.
-- ============================================================

-- 1. Persistent system settings.
create table if not exists public.system_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz default now(),
  updated_by uuid references public.users(id) on delete set null
);

alter table public.system_settings enable row level security;

drop policy if exists "system_settings_manage_admin" on public.system_settings;
create policy "system_settings_manage_admin" on public.system_settings
  for all using (public.is_user_manager())
  with check (public.is_user_manager());

-- Publishers need to read the notice defaults even when they are not user
-- managers (for example an HOD or dean).
drop policy if exists "system_settings_select_leads" on public.system_settings;
create policy "system_settings_select_leads" on public.system_settings
  for select using (public.is_academic_lead());

insert into public.system_settings (key, value)
values
  ('notice_default_audience', 'all'),
  ('notice_default_expiry_days', '30'),
  ('notice_default_pinned', 'false')
on conflict (key) do nothing;

-- 2. Users may edit their own name and phone, but never their own role,
--    status, email or verification flags. A SECURITY DEFINER RPC keeps the
--    writable columns explicit instead of opening a broad UPDATE policy.
create or replace function public.update_my_profile(
  p_first_name text,
  p_last_name text,
  p_phone text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not coalesce(public.is_active_user(), false) then
    raise exception 'Account is not active';
  end if;

  if btrim(coalesce(p_first_name, '')) = ''
     or btrim(coalesce(p_last_name, '')) = '' then
    raise exception 'First and last name are required';
  end if;

  update public.users
  set first_name = btrim(p_first_name),
      last_name = btrim(p_last_name),
      phone = nullif(btrim(coalesce(p_phone, '')), ''),
      updated_at = now()
  where id = auth.uid();

  if not found then
    raise exception 'Profile not found';
  end if;
end;
$$;

revoke all on function public.update_my_profile(text, text, text) from public;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- 3. Close the direct role-escalation path: a user manager (for example a
--    registrar) must not be able to insert or promote a system administrator
--    by writing to public.users directly. The service role has no auth.uid()
--    and is used by the create-user Edge Function, so it is unaffected.
create or replace function public.guard_user_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.role = 'system_admin' and not public.is_system_admin() then
      raise exception 'Only a system administrator can create a system administrator';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    if not public.is_system_admin() then
      raise exception 'Only a system administrator can change user roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists users_guard_role on public.users;
create trigger users_guard_role
  before insert or update on public.users
  for each row execute function public.guard_user_role_change();

-- 4. Notices: audience + expiry enforcement.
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
    when p_audience = 'staff' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role is not null
        and u.role not in ('student','parent','alumni')
        and u.is_active = true
        and u.status = 'active'
    )
    else false
  end;
$$;

revoke all on function public.notice_visible(text, timestamptz) from public;
grant execute on function public.notice_visible(text, timestamptz) to authenticated;

drop policy if exists "notices_select_all" on public.notices;
drop policy if exists "notices_select_scope" on public.notices;
create policy "notices_select_scope" on public.notices
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or (
      auth.uid() is not null
      and public.notice_visible(audience, expiry_date)
    )
  );

create index if not exists idx_notices_expiry
  on public.notices (expiry_date);

-- 5. Suspension must take effect at the database layer, not only on the next
--    page load. Every role helper now requires an active account.
create or replace function public.is_admin_role()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','system_admin')
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_academic_lead()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','vice_principal','dean','hod','registrar','system_admin')
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_system_admin()
returns boolean language sql stable security definer as $$
  select role = 'system_admin'
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_parent()
returns boolean language sql stable security definer as $$
  select role = 'parent'
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_user_manager()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','registrar','system_admin')
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_payroll_manager()
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select role = 'accounts_officer'
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;
