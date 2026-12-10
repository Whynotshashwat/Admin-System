# Demo setup — roles, sample data, and the login switcher

This build is a presentation demo. It adds a public demo-account directory, a
role switcher on the login page, and sample academic data for one student in
each department.

The directory is intentionally demo-only. Drop it before production.

> **Public demo warning:** `public.demo_accounts` is readable by anonymous
> visitors and includes a working `system_admin` password. Anyone with the site
> URL can sign in as that demo admin. Use synthetic data only. See
> [`SECURITY.md`](SECURITY.md) for the production lock-down checklist.

## 1. Run the SQL patches

In the Supabase dashboard, open **SQL Editor** and run these files in order:

1. `supabase/phase2_settings_users_notices.sql` (if you have not applied it yet)
2. `supabase/phase3_demo_accounts.sql`
3. `supabase/phase4_notices_alumni_realtime.sql`
4. `supabase/phase5_receipts_proofs.sql`

The second file creates `public.demo_accounts`, which stores the demo email and
password used to autofill the form. It is readable by the login page and
writable only by the service role. The third file adds an **alumni** audience to
notices and puts `public.notices` on the Supabase Realtime publication so new
announcements appear without a refresh. The fourth file adds receipt snapshots,
UPI proof columns, the `payment_submissions` verification queue, the private
`payment-proofs` Storage bucket and the payroll payment function.

After running `phase5_receipts_proofs.sql`, the verification query should return
`fee_payment_columns = 4`, `payroll_columns = 5` and `proof_bucket = 1`.

The patch creates a private `payment-proofs` Storage bucket (5 MB limit; JPG,
PNG and PDF only). If your project blocks bucket creation from SQL, create the
bucket manually in **Storage > New bucket** with those settings; the access
policies are still installed by the script.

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

## Fee receipts, UPI proofs and payslips

Students and parents have **My Fees** in the sidebar. It shows fee balances, a
printable receipt for every recorded payment, and a **Pay via UPI** form. The
form uploads a JPG, PNG or PDF screenshot (maximum 5 MB) to the private
`payment-proofs` bucket and creates a claim in `payment_submissions`.

Accounts flow:

- A cashier or accounts officer records a payment from **Accounts > Record
  Payment**, optionally attaching a UPI screenshot, payer UPI ID and note.
- `record_fee_payment_v2` atomically checks the outstanding balance, rejects a
  duplicate UTR, stores the receiver and writes an immutable
  `receipt_snapshot` so later edits cannot change a printed receipt.
- The **Payment Proofs** tab lists student claims. **Verify** records the
  payment and generates the receipt; **Reject** requires a reason that the
  student can see under **My Fees**.
- Every row in **Payment History** has a receipt icon. **Print / Save PDF**
  produces an A4 document with the college letterhead.

Payslips:

- Every payroll row has a payslip icon. Staff can open their own; administrators
  and payroll managers can open any.
- **Mark paid** asks for the payment mode, reference and an optional proof, then
  calls the admin-only `pay_payroll` function. Only approved payslips can be
  paid.
- Receipts and payslips stay paper-white in both themes and print without the
  sidebar, top bar or buttons.

Without `phase5_receipts_proofs.sql`, existing fee records and receipts still
render, but the UPI claim queue and the payroll payment modal show a clear
warning.

To change the printed letterhead, edit these rows in **Settings** or
`system_settings`: `college_name`, `college_address`, `college_phone`,
`college_email`, `college_website`, `college_upi_id`, `receipt_footer`.

## Production cleanup

Before using this outside a demo:

```sql
drop table if exists public.demo_accounts;
```

If you enabled fee proofs, also remove the private files and bucket:

```sql
delete from storage.objects where bucket_id = 'payment-proofs';
delete from storage.buckets where id = 'payment-proofs';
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
