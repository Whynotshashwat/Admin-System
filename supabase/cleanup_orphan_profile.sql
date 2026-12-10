-- ============================================================
-- ONE-OFF CLEANUP — orphaned legacy account
--
-- This profile was created for a stale demo identity. It has a
-- matching auth.users account and two admin_actions audit rows,
-- so the normal app delete is blocked by the audit FK.
--
-- Safety rules in this script:
--   1. the profile must still be a generated `legacy.*` profile,
--   2. the auth email must exactly match the profile email,
--   3. the audit rows are preserved (target cleared, UUID kept
--      in the reason),
--   4. the auth user is deleted, which cascades to public.users,
--   5. the script prints a verification SELECT afterwards.
--
-- It is safe to re-run: if the profile is already gone it only
-- raises a notice. It refuses to touch a real, non-legacy email.
-- ============================================================

begin;

do $$
declare
  v_account uuid := 'fdbfa10a-3698-486a-b98e-4c3704a52fe1';
  v_profile_email text;
  v_has_auth boolean := false;
  v_auth_email text;
  v_last_sign_in timestamptz;
begin
  select email into v_profile_email
  from public.users
  where id = v_account;

  if v_profile_email is null then
    raise notice 'Account % is already gone. Nothing to do.', v_account;
    return;
  end if;

  if v_profile_email not like 'legacy.%@college.edu' then
    raise exception
      'Refusing to delete %: it is not a generated legacy profile (%).',
      v_account, v_profile_email;
  end if;

  select true, email, last_sign_in_at
  into v_has_auth, v_auth_email, v_last_sign_in
  from auth.users
  where id = v_account;

  v_has_auth := coalesce(v_has_auth, false);

  if v_has_auth and v_auth_email is null then
    raise exception
      'Refusing to delete %: the auth account has no email. Confirm manually before deleting.',
      v_account;
  end if;

  if v_has_auth and v_auth_email <> v_profile_email then
    raise exception
      'Refusing to delete %: auth email (%) does not match profile email (%). Confirm manually before deleting.',
      v_account, v_auth_email, v_profile_email;
  end if;

  raise notice 'Removing legacy account % (auth email %, last sign-in %).',
    v_account,
    case when v_has_auth then v_auth_email else 'none' end,
    coalesce(v_last_sign_in::text, 'never');

  -- Preserve the audit trail without the foreign-key link.
  update public.admin_actions
  set reason = concat_ws(
        ' ',
        reason,
        '[purged legacy account ' || v_account || ']'
      ),
      target_user_id = null
  where target_user_id = v_account;

  update public.admin_actions
  set reason = concat_ws(
        ' ',
        reason,
        '[purged legacy account ' || v_account || ']'
      ),
      admin_id = null
  where admin_id = v_account;

  -- Deleting the auth user cascades to public.users (id FK ON DELETE CASCADE).
  delete from auth.users where id = v_account;

  -- Safety net if the cascade is ever changed.
  delete from public.users where id = v_account;

  raise notice 'Removed legacy account % (%).', v_account, v_profile_email;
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
