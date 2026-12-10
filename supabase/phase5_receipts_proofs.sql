-- =====================================================================
-- PHASE 5 — PAYMENT RECEIPTS, PROOFS AND PAYSLIPS
-- Run once in the Supabase SQL Editor as the project owner.
-- Safe to re-run: columns use IF NOT EXISTS, policies are dropped first.
--
-- What this adds:
--   1. Proof + receipt snapshot columns on fee_payments
--   2. Payment details columns on payroll
--   3. payment_submissions queue (students/parents submit UPI proof,
--      finance verifies before any money is recorded)
--   4. record_fee_payment_v2  — records a payment with proof + snapshot
--   5. verify_payment_submission — approve/reject a student UPI claim
--   6. pay_payroll — admin-only "mark paid" with mode/reference/proof
--   7. Private payment-proofs Storage bucket + access policies
--   8. College letterhead defaults in system_settings
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Fee payments: proof, payer details, immutable receipt snapshot
-- ---------------------------------------------------------------------
alter table public.fee_payments
  add column if not exists payer_upi_id text,
  add column if not exists proof_path text,
  add column if not exists notes text,
  add column if not exists receipt_snapshot jsonb;

-- Prevent the same UPI reference from paying two different fees.
do $$
begin
  if not exists (
    select 1
    from public.fee_payments
    where transaction_id is not null
    group by lower(btrim(transaction_id))
    having count(*) > 1
  ) then
    create unique index if not exists fee_payments_transaction_unique
      on public.fee_payments (lower(btrim(transaction_id)))
      where transaction_id is not null;
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 2. Payroll: how the salary was paid
-- ---------------------------------------------------------------------
alter table public.payroll
  add column if not exists payment_mode text,
  add column if not exists payment_reference text,
  add column if not exists proof_path text,
  add column if not exists payment_notes text,
  add column if not exists paid_by uuid references public.users(id);


-- ---------------------------------------------------------------------
-- 3. Student/parent UPI claim queue.
--    Students may only INSERT pending claims. Only the verification
--    function can move a claim to verified/rejected.
-- ---------------------------------------------------------------------
create table if not exists public.payment_submissions (
  id uuid primary key default uuid_generate_v4(),
  fee_id uuid not null references public.fees(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  submitted_by uuid not null references public.users(id),
  amount numeric(10,2) not null check (amount > 0),
  payer_upi_id text,
  transaction_id text not null,
  proof_path text,
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  verified_by uuid references public.users(id),
  verified_at timestamptz,
  rejection_reason text,
  payment_id uuid references public.fee_payments(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists payment_submissions_utr_pending_idx
  on public.payment_submissions (lower(btrim(transaction_id)))
  where status in ('pending', 'verified');

create index if not exists payment_submissions_status_idx
  on public.payment_submissions (status, created_at desc);

alter table public.payment_submissions enable row level security;

drop policy if exists "payment_submissions_select_scope" on public.payment_submissions;
create policy "payment_submissions_select_scope" on public.payment_submissions
  for select using (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.is_active = true
        and u.status = 'active'
        and u.role in ('accounts_officer', 'cashier', 'registrar', 'vice_principal')
    )
    or submitted_by = auth.uid()
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.payment_submissions.student_id
        and sp.parent_user_id = auth.uid()
    )
  );

drop policy if exists "payment_submissions_insert_own" on public.payment_submissions;
create policy "payment_submissions_insert_own" on public.payment_submissions
  for insert with check (
    submitted_by = auth.uid()
    and status = 'pending'
    and (
      proof_path is null
      or proof_path like (auth.uid()::text || '/%')
    )
    and exists (
      select 1
      from public.fees f
      join public.students s on s.id = f.student_id
      where f.id = public.payment_submissions.fee_id
        and s.id = public.payment_submissions.student_id
        and (
          s.user_id = auth.uid()
          or exists (
            select 1 from public.student_parent sp
            where sp.student_id = s.id
              and sp.parent_user_id = auth.uid()
          )
        )
    )
  );

grant select, insert on public.payment_submissions to authenticated;


-- ---------------------------------------------------------------------
-- 4. Helper: finance roles (used by Storage policies)
-- ---------------------------------------------------------------------
create or replace function public.is_finance_role()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid()
      and u.is_active = true
      and u.status = 'active'
      and u.role in ('accounts_officer', 'cashier', 'registrar', 'vice_principal')
  );
$$;

revoke all on function public.is_finance_role() from public;
grant execute on function public.is_finance_role() to authenticated;


-- ---------------------------------------------------------------------
-- 5. record_fee_payment_v2
--    Same atomic rules as record_fee_payment, plus UPI proof, duplicate
--    reference protection, receiver capture and a receipt snapshot.
-- ---------------------------------------------------------------------
create or replace function public.record_fee_payment_v2(
  p_fee_id uuid,
  p_amount numeric,
  p_mode text,
  p_transaction_id text default null,
  p_receipt_no text default null,
  p_payment_date timestamptz default now(),
  p_payer_upi_id text default null,
  p_proof_path text default null,
  p_notes text default null,
  p_ignore_submission_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_fee public.fees%rowtype;
  v_receipt text;
  v_outstanding numeric;
  v_new_paid numeric;
  v_staff_id uuid;
  v_receiver text;
  v_snapshot jsonb;
begin
  if not (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.is_active = true
        and u.status = 'active'
        and u.role in ('accounts_officer', 'cashier', 'registrar')
    )
  ) then
    raise exception 'Not authorised to record fee payments';
  end if;

  if p_mode is null or btrim(p_mode) = '' then
    raise exception 'Payment mode is required';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Payment amount must be greater than zero';
  end if;

  -- The same UTR must never settle two fees.
  if nullif(btrim(coalesce(p_transaction_id, '')), '') is not null then
    if exists (
      select 1 from public.fee_payments fp
      where fp.transaction_id is not null
        and lower(btrim(fp.transaction_id)) = lower(btrim(p_transaction_id))
    ) then
      raise exception 'This payment reference has already been recorded';
    end if;
    if exists (
      select 1 from public.payment_submissions ps
      where ps.status in ('pending', 'verified')
        and ps.id <> coalesce(
          p_ignore_submission_id,
          '00000000-0000-0000-0000-000000000000'::uuid
        )
        and lower(btrim(ps.transaction_id)) = lower(btrim(p_transaction_id))
    ) then
      raise exception 'This payment reference is already submitted for verification';
    end if;
  end if;

  select * into v_fee from public.fees where id = p_fee_id for update;
  if not found then
    raise exception 'Fee record not found';
  end if;

  v_outstanding := coalesce(v_fee.amount, 0) - coalesce(v_fee.paid_amount, 0);
  if p_amount > v_outstanding then
    raise exception 'Amount exceeds outstanding balance of %', v_outstanding;
  end if;

  v_receipt := coalesce(
    nullif(btrim(p_receipt_no), ''),
    'RCPT-' || to_char(now(), 'YYYYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  );

  select id into v_staff_id
  from public.staff
  where user_id = auth.uid()
  limit 1;

  select coalesce(
           nullif(trim(concat_ws(' ', u.first_name, u.last_name)), ''),
           'Accounts Office'
         )
  into v_receiver
  from public.users u
  where u.id = auth.uid();

  select jsonb_build_object(
           'student_name', coalesce(
             nullif(trim(concat_ws(' ', s.first_name, s.last_name)), ''),
             s.enrollment_no
           ),
           'enrollment_no', s.enrollment_no,
           'branch', b.name,
           'fee_type', f.fee_type,
           'academic_year', f.academic_year,
           'semester_number', f.semester_number,
           'amount', p_amount,
           'received_by', coalesce(v_receiver, 'Accounts Office'),
           'paid_on', coalesce(p_payment_date, now())
         )
  into v_snapshot
  from public.fees f
  join public.students s on s.id = f.student_id
  left join public.branches b on b.id = s.branch_id
  where f.id = p_fee_id;

  insert into public.fee_payments
    (fee_id, amount, payment_date, payment_mode, transaction_id, receipt_no,
     received_by, payer_upi_id, proof_path, notes, receipt_snapshot)
  values
    (p_fee_id, p_amount, coalesce(p_payment_date, now()), p_mode,
     nullif(btrim(p_transaction_id), ''),
     v_receipt, v_staff_id,
     nullif(btrim(p_payer_upi_id), ''),
     nullif(btrim(p_proof_path), ''),
     nullif(btrim(p_notes), ''),
     v_snapshot);

  v_new_paid := coalesce(v_fee.paid_amount, 0) + p_amount;

  update public.fees
  set paid_amount = v_new_paid,
      status = case when v_new_paid >= v_fee.amount then 'paid' else 'partial' end,
      updated_at = now()
  where id = p_fee_id;

  return v_receipt;
end;
$$;

revoke all on function public.record_fee_payment_v2(
  uuid, numeric, text, text, text, timestamptz, text, text, text, uuid
) from public;
grant execute on function public.record_fee_payment_v2(
  uuid, numeric, text, text, text, timestamptz, text, text, text, uuid
) to authenticated;


-- ---------------------------------------------------------------------
-- 6. verify_payment_submission
--    Finance approves (records the payment) or rejects with a reason.
-- ---------------------------------------------------------------------
create or replace function public.verify_payment_submission(
  p_submission_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sub public.payment_submissions%rowtype;
  v_receipt text;
  v_payment_id uuid;
begin
  if not (public.is_admin_role() or public.is_finance_role()) then
    raise exception 'Not authorised to verify payment submissions';
  end if;

  select * into v_sub
  from public.payment_submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'Payment submission not found';
  end if;

  if v_sub.status <> 'pending' then
    raise exception 'This submission has already been %', v_sub.status;
  end if;

  if not p_approve then
    update public.payment_submissions
    set status = 'rejected',
        verified_by = auth.uid(),
        verified_at = now(),
        rejection_reason = nullif(btrim(coalesce(p_reason, '')), '')
    where id = p_submission_id;

    return 'rejected';
  end if;

  v_receipt := public.record_fee_payment_v2(
    p_fee_id => v_sub.fee_id,
    p_amount => v_sub.amount,
    p_mode => 'upi',
    p_transaction_id => v_sub.transaction_id,
    p_receipt_no => null,
    p_payment_date => now(),
    p_payer_upi_id => v_sub.payer_upi_id,
    p_proof_path => v_sub.proof_path,
    p_notes => v_sub.notes,
    p_ignore_submission_id => p_submission_id
  );

  select id into v_payment_id
  from public.fee_payments
  where receipt_no = v_receipt;

  update public.payment_submissions
  set status = 'verified',
      verified_by = auth.uid(),
      verified_at = now(),
      payment_id = v_payment_id
  where id = p_submission_id;

  return v_receipt;
end;
$$;

revoke all on function public.verify_payment_submission(uuid, boolean, text) from public;
grant execute on function public.verify_payment_submission(uuid, boolean, text) to authenticated;


-- ---------------------------------------------------------------------
-- 7. pay_payroll — admin-only, requires an approved payslip
-- ---------------------------------------------------------------------
create or replace function public.pay_payroll(
  p_payroll_id uuid,
  p_mode text,
  p_reference text default null,
  p_proof_path text default null,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.payroll%rowtype;
begin
  if not public.is_admin_role() then
    raise exception 'Only an administrator can mark payroll paid';
  end if;

  if p_mode is null or btrim(p_mode) = '' then
    raise exception 'Payment mode is required';
  end if;

  select * into v_row from public.payroll where id = p_payroll_id for update;
  if not found then
    raise exception 'Payslip not found';
  end if;

  if v_row.status <> 'approved' then
    raise exception 'Payslip must be approved before it can be marked paid';
  end if;

  update public.payroll
  set status = 'paid',
      paid_at = now(),
      paid_by = auth.uid(),
      payment_mode = btrim(p_mode),
      payment_reference = nullif(btrim(coalesce(p_reference, '')), ''),
      proof_path = nullif(btrim(coalesce(p_proof_path, '')), ''),
      payment_notes = nullif(btrim(coalesce(p_notes, '')), ''),
      updated_at = now()
  where id = p_payroll_id;
end;
$$;

revoke all on function public.pay_payroll(uuid, text, text, text, text) from public;
grant execute on function public.pay_payroll(uuid, text, text, text, text) to authenticated;


-- ---------------------------------------------------------------------
-- 8. Private proof storage
-- ---------------------------------------------------------------------
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'payment-proofs',
    'payment-proofs',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'application/pdf']
  )
  on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;
exception
  when insufficient_privilege then
    raise warning 'Could not create the payment-proofs bucket automatically. Create a private bucket named payment-proofs (5 MB; JPG, PNG, PDF) in Storage. The access policies below are still installed.';
end
$$;

drop policy if exists "payment_proofs_insert" on storage.objects;
create policy "payment_proofs_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin_role()
      or public.is_finance_role()
    )
  );

drop policy if exists "payment_proofs_select" on storage.objects;
create policy "payment_proofs_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin_role()
      or public.is_finance_role()
      -- The student or parent behind a fee payment may open its proof.
      or exists (
        select 1
        from public.fee_payments fp
        join public.fees f on f.id = fp.fee_id
        join public.students s on s.id = f.student_id
        where fp.proof_path = storage.objects.name
          and (
            s.user_id = auth.uid()
            or exists (
              select 1 from public.student_parent sp
              where sp.student_id = s.id
                and sp.parent_user_id = auth.uid()
            )
          )
      )
      -- A staff member may open the proof attached to their own payslip.
      or exists (
        select 1
        from public.payroll p
        join public.staff st on st.id = p.staff_id
        where p.proof_path = storage.objects.name
          and st.user_id = auth.uid()
      )
    )
  );

drop policy if exists "payment_proofs_delete" on storage.objects;
create policy "payment_proofs_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (public.is_admin_role() or public.is_finance_role())
  );


-- ---------------------------------------------------------------------
-- 9. College letterhead (used on printed receipts and payslips)
-- ---------------------------------------------------------------------
insert into public.system_settings (key, value)
values
  ('college_name', 'CollegeSys Institute of Technology'),
  ('college_address', 'Sector 12, Knowledge Park, New Delhi 110001'),
  ('college_phone', '+91 11 4000 0000'),
  ('college_email', 'accounts@collegesys.edu'),
  ('college_website', 'https://system-manager-508l.onrender.com'),
  ('college_upi_id', 'collegesys@upi'),
  ('receipt_footer', 'This is a computer-generated document. Retain it for your records.')
on conflict (key) do nothing;

-- Students and staff need the letterhead to print their own documents.
drop policy if exists "system_settings_select_letterhead" on public.system_settings;
create policy "system_settings_select_letterhead" on public.system_settings
  for select using (
    key in (
      'college_name',
      'college_address',
      'college_phone',
      'college_email',
      'college_website',
      'college_upi_id',
      'receipt_footer'
    )
  );


-- ---------------------------------------------------------------------
-- 10. Verify
-- ---------------------------------------------------------------------
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'fee_payments'
      and column_name in ('payer_upi_id', 'proof_path', 'notes', 'receipt_snapshot')) as fee_payment_columns,
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'payroll'
      and column_name in ('payment_mode', 'payment_reference', 'proof_path', 'payment_notes', 'paid_by')) as payroll_columns,
  (select count(*) from storage.buckets where id = 'payment-proofs') as proof_bucket;
