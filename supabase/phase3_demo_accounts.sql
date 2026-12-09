-- ============================================================
-- PHASE 3 — DEMO LOGIN DIRECTORY (DEMO ONLY)
-- Plaintext demo credentials for the presentation login switcher.
-- Drop this table and the seed function before production.
-- ============================================================

create table if not exists public.demo_accounts (
  id uuid primary key default uuid_generate_v4(),
  email text unique not null,
  password text not null,
  role text not null,
  department_code text,
  label text not null,
  group_name text not null default 'Administration',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists demo_accounts_group_sort_idx
  on public.demo_accounts (group_name, sort_order);

alter table public.demo_accounts enable row level security;

drop policy if exists "demo_accounts_read" on public.demo_accounts;
create policy "demo_accounts_read"
  on public.demo_accounts
  for select
  to anon, authenticated
  using (is_active = true);

grant select on public.demo_accounts to anon, authenticated;
revoke insert, update, delete on public.demo_accounts from anon, authenticated;

comment on table public.demo_accounts is
  'DEMO ONLY: plaintext credentials for the login-page role switcher. Drop before production.';
