# Demo setup — roles, sample data, and the login switcher

This build is a presentation demo. It adds a public demo-account directory, a
role switcher on the login page, and sample academic data for one student in
each department.

The directory is intentionally demo-only. Drop it before production.

## 1. Run the SQL patches

In the Supabase dashboard, open **SQL Editor** and run these files in order:

1. `supabase/phase2_settings_users_notices.sql` (if you have not applied it yet)
2. `supabase/phase3_demo_accounts.sql`
3. `supabase/phase4_notices_alumni_realtime.sql`

The second file creates `public.demo_accounts`, which stores the demo email and
password used to autofill the form. It is readable by the login page and
writable only by the service role. The third file adds an **alumni** audience to
notices and puts `public.notices` on the Supabase Realtime publication so new
announcements appear without a refresh.

## 2. Deploy the Edge Functions

From the repository root:

```bash
supabase login
supabase link --project-ref mwrtjhfzlbkoipvkibyq
supabase functions deploy create-user
supabase functions deploy admin-reset-password
supabase functions deploy seed-demo-users
```

`create-user` may already be deployed. `admin-reset-password` must be deployed
for the **Reset password** button in User Management to work.

## 3. Seed the 28 demo accounts

1. Sign in with the demo administrator:
   - Email: `demo.admin2@college.edu`
   - Password: `demo@sys2026`
2. Open **User Management**.
3. Click **Seed demo accounts**.
4. Wait for the success notice. The function creates or refreshes:
   - 11 administration accounts
   - 5 departments × HOD, teacher and student (15)
   - 1 parent and 1 alumni
   - staff records for HODs and teachers
   - student records, tuition fees, class-subject links and 10 attendance days
     for the 5 demo students
5. Open the login page. The switcher should show **28 roles**.

Each run generates a new unique password for every account, updates Supabase
Auth, and refreshes the `demo_accounts` row. The seed is safe to run again.

If the function reports missing demo data, confirm that all five departments
(`CSE`, `ECE`, `ME`, `CE`, `MBA`) exist and that `phase3_demo_accounts.sql` has
been run.

## 4. Deploy the frontend

`frontend/.env.production` contains:

```text
VITE_DEMO_MODE=true
```

Commit and push the changes, then redeploy Render. If you prefer to control the
flag from Render, add `VITE_DEMO_MODE=true` in the Render environment and
rebuild.

The login page also has a built-in fallback card for
`demo.admin2@college.edu` / `demo@sys2026` when the directory has not been
seeded yet. The full 28-role carousel and drawer appear after step 3.

## What the switcher does

- Always-visible carousel with group filters and previous/next controls.
- **View all demo accounts** opens a searchable drawer.
- Selecting a role fills the email and password fields and moves focus to
  **Sign in**.
- Keyboard support: arrow-label buttons, `Escape` closes the drawer, focus is
  trapped in the drawer, and focus returns to the opener.
- Reduced-motion preferences disable the auto-advance and shorten transitions.
- Mobile uses a bottom-sheet drawer.

## Dashboard notices

Every role now sees announcements on `/dashboard` instead of only on the
Messages page:

- **Campus Notices card** — the three most relevant live notices, each with an
  urgency badge, relative timestamp and a **New** marker until read.
- **Emergency banner** — a full-width red alert for the newest live
  `emergency` notice. The **×** dismissal is remembered per user.
- **Sidebar badge** — a count on **Messages** for notices published since that
  user last opened the page. Opening Messages marks everything read.
- **Realtime** — after running `phase4_notices_alumni_realtime.sql`, publishing
  in one tab updates every other open tab. Without that patch the dashboard
  still works, it just refreshes on navigation.
- **Urgency** is derived from the notice type: `emergency` → Critical,
  `fee`/`exam` → High, `academic` → Normal, `general`/`holiday` → Info.
- **Audiences** are enforced by the database (`notice_visible`): `all`,
  `students`, `staff`, `parents`, `alumni`. Alumni can now open Messages and be
  targeted directly instead of only through `all`.

Read state is stored in the browser (`localStorage`, keyed per user), not in the
database. It is demo-friendly and resets if browser storage is cleared.

## Production cleanup

Before using this outside a demo:

```sql
drop table if exists public.demo_accounts;
```

Then:

- Delete the seeded Auth users, or delete users whose email ends in
  `@demo.college` from the Supabase Authentication dashboard.
- Remove the `seed-demo-users` Edge Function.
- Remove `frontend/.env.production` and set `VITE_DEMO_MODE=false`.
- Confirm the login page no longer renders the demo section.

## Notes

- `demo_accounts` contains plaintext passwords by design. It is public-readable
  so the pre-login page can autofill. This is not a production pattern.
- The seeded academic records use enrollment numbers such as `DEMO-CSE-001`,
  employee IDs such as `DEMO-CSE-HOD`, and the academic year `2026-27`.
- Terminated accounts can now be reactivated from User Management. Reactivation
  clears `terminated_at`, `termination_reason`, and `terminated_by`.
