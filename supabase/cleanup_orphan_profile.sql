-- ============================================================
-- ONE-OFF CLEANUP — orphaned legacy profile
--
-- The profile below has no auth.users account (the auth user was
-- deleted earlier) but is still referenced by two admin_actions
-- audit rows, so a plain DELETE from the app fails on the FK.
--
-- This script:
--   1. refuses to run if an auth account still exists,
--   2. refuses to run if the row is not a generated legacy profile,
--   3. preserves the audit rows (target cleared, UUID kept in reason),
--   4. deletes the orphaned profile.
--
-- Safe to re-run: if the profile is already gone it only raises a notice.
-- ============================================================

begin;

do $$
declare
  v_orphan uuid := 'fdbfa10a-3698-486a-b98e-4c3704a52fe1';
  v_email text;
begin
  select email into v_email
  from public.users
  where id = v_orphan;

  if v_email is null then
    raise notice 'Profile % is already gone. Nothing to do.', v_orphan;
    return;
  end if;

  if v_email not like 'legacy.%@college.edu' then
    raise exception 'Refusing to delete %: it is not a generated legacy profile (%).',
      v_orphan, v_email;
  end if;

  if exists (select 1 from auth.users where id = v_orphan) then
    raise exception 'Refusing to delete %: an auth.users account still exists.',
      v_orphan;
  end if;

  update public.admin_actions
  set reason = concat_ws(
        ' ',
        reason,
        '[purged orphan profile ' || v_orphan || ']'
      ),
      target_user_id = null
  where target_user_id = v_orphan;

  update public.admin_actions
  set reason = concat_ws(
        ' ',
        reason,
        '[purged orphan profile ' || v_orphan || ']'
      ),
      admin_id = null
  where admin_id = v_orphan;

  delete from public.users where id = v_orphan;

  raise notice 'Removed orphan profile % (%).', v_orphan, v_email;
end
$$;

commit;

-- Verify: this should return 0 rows.
select id, email, role, status
from public.users
where id = 'fdbfa10a-3698-486a-b98e-4c3704a52fe1';
