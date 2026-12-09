-- ============================================================
-- PHASE 1: STAFF & PAYROLL
-- Run this in the Supabase SQL Editor. Safe to re-run.
-- ============================================================

-- 1. Staff salary column (payroll needs a numeric basic amount).
alter table public.staff
  add column if not exists basic_salary numeric(10,2) not null default 0;

-- 2. Helper: finance roles. SECURITY DEFINER avoids recursive RLS
--    when a policy on public.users needs to inspect public.users.
create or replace function public.is_payroll_manager()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role = 'accounts_officer'
  from public.users
  where id = auth.uid();
$$;

revoke all on function public.is_payroll_manager() from public;
grant execute on function public.is_payroll_manager() to authenticated;

-- 3. Staff profiles: academic leads and the payroll manager need names/emails
--    for the staff directory and payroll runs.
drop policy if exists "users_select_academic_lead" on public.users;
create policy "users_select_academic_lead" on public.users
  for select using (public.is_academic_lead());

drop policy if exists "users_select_finance" on public.users;
drop policy if exists "users_select_payroll" on public.users;
create policy "users_select_payroll" on public.users
  for select using (public.is_payroll_manager());

-- 4. Staff directory policies.
--    Fixes the old "id = auth.uid()" check (should be user_id) and
--    lets HR/user managers create, edit and remove staff records.
drop policy if exists "staff_select_scope" on public.staff;
create policy "staff_select_scope" on public.staff
  for select using (
    user_id = auth.uid()
    or public.is_admin_role()
    or public.is_academic_lead()
    or public.is_payroll_manager()
  );

drop policy if exists "staff_insert_admin" on public.staff;
drop policy if exists "staff_update_admin" on public.staff;
drop policy if exists "staff_insert_manager" on public.staff;
drop policy if exists "staff_update_manager" on public.staff;
drop policy if exists "staff_delete_manager" on public.staff;

create policy "staff_insert_manager" on public.staff
  for insert with check (public.is_user_manager());

create policy "staff_update_manager" on public.staff
  for update using (public.is_user_manager())
  with check (public.is_user_manager());

create policy "staff_delete_manager" on public.staff
  for delete using (public.is_user_manager());

-- 5. Payroll: admin + the accounts officer can create/edit/delete; staff
--    still see their own payslips through the self clause.
drop policy if exists "payroll_select_scope" on public.payroll;
create policy "payroll_select_scope" on public.payroll
  for select using (
    public.is_admin_role()
    or public.is_payroll_manager()
    or exists (
      select 1 from public.staff sf
      where sf.id = public.payroll.staff_id
        and sf.user_id = auth.uid()
    )
  );

drop policy if exists "payroll_insert_accounts" on public.payroll;
create policy "payroll_insert_accounts" on public.payroll
  for insert with check (
    public.is_admin_role() or public.is_payroll_manager()
  );

drop policy if exists "payroll_update_accounts" on public.payroll;
create policy "payroll_update_accounts" on public.payroll
  for update using (
    public.is_admin_role() or public.is_payroll_manager()
  ) with check (
    public.is_admin_role() or public.is_payroll_manager()
  );

drop policy if exists "payroll_delete_accounts" on public.payroll;
create policy "payroll_delete_accounts" on public.payroll
  for delete using (
    public.is_admin_role() or public.is_payroll_manager()
  );

-- 6. Leave types had RLS enabled with no policies, so the leave form
--    could not load them. Read for any signed-in user, manage by admin.
drop policy if exists "leave_types_select_all" on public.leave_types;
create policy "leave_types_select_all" on public.leave_types
  for select using (auth.uid() is not null);

drop policy if exists "leave_types_manage_admin" on public.leave_types;
create policy "leave_types_manage_admin" on public.leave_types
  for all using (public.is_admin_role())
  with check (public.is_admin_role());

-- 7. Leave applications: an applicant may edit or cancel their own
--    request while it is still pending.
drop policy if exists "leave_applications_update_own_pending" on public.leave_applications;
create policy "leave_applications_update_own_pending" on public.leave_applications
  for update using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "leave_applications_delete_own_pending" on public.leave_applications;
create policy "leave_applications_delete_own_pending" on public.leave_applications
  for delete using (user_id = auth.uid() and status = 'pending');

-- 8. Common leave types so the form is usable immediately.
insert into public.leave_types
  (name, max_days_per_year, is_applicable_to_students, is_applicable_to_staff)
values
  ('Casual Leave', 12, false, true),
  ('Sick Leave', 10, false, true),
  ('Earned Leave', 15, false, true)
on conflict (name) do nothing;

-- 9. Separation of duties: the accounts officer can prepare drafts, but
--    only an administrator can approve or mark payroll as paid.
create or replace function public.guard_payroll_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin_role() then
    if tg_op = 'INSERT' and new.status <> 'draft' then
      raise exception 'New payroll entries must start as drafts';
    end if;
    if tg_op = 'UPDATE'
       and new.status is distinct from old.status
       and new.status in ('approved', 'paid') then
      raise exception 'Only an administrator can approve or mark payroll paid';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists payroll_guard_status on public.payroll;
create trigger payroll_guard_status
  before insert or update on public.payroll
  for each row execute function public.guard_payroll_status();

-- 10. Helpful index for payroll period lookups.
create index if not exists payroll_period_idx
  on public.payroll (year desc, month desc);

-- Clean up the helper name used by an earlier draft of this patch.
drop function if exists public.is_finance_role();
