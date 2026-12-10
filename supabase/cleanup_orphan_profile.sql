-- ============================================================
-- ONE-OFF CLEANUP — duplicate legacy system admin
--
-- Confirmed target:
--   profile: fdbfa10a-3698-486a-b98e-4c3704a52fe1
--            legacy.fdbfa10a-3698-486a-b98e-4c3704a52fe1@college.edu
--   auth:    demo.admin@college.edu
--
-- The profile was renamed to a legacy placeholder during an earlier
-- cleanup, but the Supabase Auth account was never removed. This
-- script removes both, after verifying:
--   1. the profile is still the legacy placeholder,
--   2. the profile is a system_admin,
--   3. the Auth email is exactly demo.admin@college.edu,
--   4. at least two other active system admins remain,
--   5. the two admin_actions audit rows are preserved.
--
-- IRREVERSIBLE: this deletes the Auth login. Run only with owner
-- approval. Safe to re-run: if the account is gone it only raises
-- a notice.
-- ============================================================

begin;

do $$
declare
  v_account uuid := 'fdbfa10a-3698-486a-b98e-4c3704a52fe1';
  v_expected_auth_email constant text := 'demo.admin@college.edu';
  v_profile_email text;
  v_profile_role text;
  v_auth_email text;
  v_auth_last_sign_in timestamptz;
  v_other_admins int;
begin
  select email, role
  into v_profile_email, v_profile_role
  from public.users
  where id = v_account;

  if v_profile_email is null then
    raise notice 'Account % is already gone. Nothing to do.', v_account;
    return;
  end if;

  if v_profile_email not like 'legacy.%@college.edu' then
    raise exception
      'Refusing: % is not the expected legacy profile (%).',
      v_account, v_profile_email;
  end if;

  if v_profile_role <> 'system_admin' then
    raise exception
      'Refusing: % has role %, expected system_admin.',
      v_account, v_profile_role;
  end if;

  select email, last_sign_in_at
  into v_auth_email, v_auth_last_sign_in
  from auth.users
  where id = v_account;

  if v_auth_email is null then
    raise exception
      'Refusing: no auth.users row found for %. Check manually before deleting the profile.',
      v_account;
  end if;

  if v_auth_email <> v_expected_auth_email then
    raise exception
      'Refusing: auth email is %, expected %.',
      v_auth_email, v_expected_auth_email;
  end if;

  select count(*)
  into v_other_admins
  from public.users
  where role = 'system_admin'
    and is_active = true
    and status = 'active'
    and id <> v_account;

  if v_other_admins < 2 then
    raise exception
      'Refusing: only % other active system admin(s) remain; need at least 2.',
      v_other_admins;
  end if;

  raise notice
    'Deleting auth login % (last sign-in %) and legacy profile %. Other active system admins: %.',
    v_auth_email,
    coalesce(v_auth_last_sign_in::text, 'never'),
    v_account,
    v_other_admins;

  -- Preserve the audit trail without the foreign-key link.
  update public.admin_actions
  set reason = concat_ws(
        ' ',
        reason,
        '[deleted duplicate admin ' || v_account || ']'
      ),
      target_user_id = null
  where target_user_id = v_account;

  update public.admin_actions
  set reason = concat_ws(
        ' ',
        reason,
        '[deleted duplicate admin ' || v_account || ']'
      ),
      admin_id = null
  where admin_id = v_account;

  -- public.users.id references auth.users(id) on delete cascade.
  delete from auth.users where id = v_account;

  -- Safety net if the cascade is ever changed.
  delete from public.users where id = v_account;

  raise notice 'Deleted duplicate admin % (%).', v_account, v_auth_email;
end
$$;

commit;

-- Verify: both queries should return 0 rows.
select id, email, role, status
from public.users
where id = 'fdbfa10a-3698-486a-b98e-4c3704a52fe1';

select id, email, last_sign_in_at
from auth.users
where id = 'fdbfa10a-3698-486a-b98e-4c3704a52fe1';
