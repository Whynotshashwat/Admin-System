# Security notes

This project is currently a **public presentation demo**. Some demo choices are
deliberately permissive. They are safe only while every record is synthetic.

## The publishable key is not a secret

`VITE_SUPABASE_ANON_KEY` / the `sb_publishable_...` key is shipped to every
browser. It is designed to be public. Row Level Security (RLS) is the security
boundary, not the key.

The keys that must never reach the frontend or a public repository are:

- the Supabase `service_role` key,
- the database password,
- the JWT secret,
- any personal access token.

## Current demo exposure

- `public.demo_accounts` is readable by `anon` and contains plaintext demo
  passwords, including a `system_admin` account. Anyone who finds the site can
  sign in as that demo admin.
- Auth email signups are currently enabled and auto-confirmed.
- `public.system_settings` is readable by `anon` (college letterhead and UPI ID
  only; no secrets).
- Anonymous access to `users`, `fees`, `fee_payments`, `payment_submissions` and
  `notices` is blocked by RLS. This was verified.
- The private `payment-proofs` bucket is readable only through its policies.

With the demo admin login, a visitor can change or delete demo data, record
payments, approve payroll, view demo proofs, and change settings. They cannot
open the Supabase dashboard, delete the project, access billing, or obtain the
`service_role` key.

**Do not put real student, staff, payroll or payment data in this project while
demo mode is enabled.**

## Before using real data

1. Set `VITE_DEMO_MODE=false` in `frontend/.env.production`, rebuild and redeploy.
2. Revoke access to the demo directory:
   ```sql
   revoke select on public.demo_accounts from anon, authenticated;
   ```
   Then truncate or drop `public.demo_accounts`.
3. Create a private system-admin account with a strong password and MFA.
4. Deactivate the demo profiles:
   ```sql
   update public.users
   set is_active = false,
       status = 'terminated',
       terminated_at = now(),
       termination_reason = 'Demo mode disabled'
   where email like '%@demo.college'
      or email like '%@demo.%';
   ```
   Then delete the matching users from **Authentication > Users** in the
   Supabase dashboard.
5. In **Authentication > Providers > Email**, disable new signups and enable
   email confirmation.
6. Prefer a separate Supabase project for production. Never reuse the demo
   project for real data.
7. Review every table for RLS and every `security definer` function for an
   explicit role check.
8. Restrict the proof upload policy if signups stay enabled. The current policy
   lets any authenticated user upload to a folder named after their own UID;
   with open signups that is a storage-abuse path.
9. Enable database backups/PITR and review the `admin_actions` audit log.
10. Add rate limiting/CAPTCHA to auth and admin mutations if the app is exposed
    to the public internet.

## If a secret leaks

- **`service_role` key or database password:** rotate it immediately in the
  Supabase dashboard, review Auth/DB logs, and restore from a known-good backup
  if data was changed.
- **Publishable/anon key:** rotating it does not fix the exposure because the
  replacement is also public. Fix the RLS policy or remove the public demo data
  instead.
- **Demo passwords:** regenerate the demo accounts or delete them. Treat every
  account listed in `public.demo_accounts` as public.
