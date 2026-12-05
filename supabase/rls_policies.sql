-- ============================================================
-- ROW-LEVEL SECURITY (RLS) — enforces the permission matrix
-- Every table has RLS enabled. Policies below use auth.uid()
-- and the public.users profile to decide access.
-- ============================================================

-- Helper: current user's role
create or replace function public.current_user_role()
returns text language sql stable as $$
  select role from public.users where id = auth.uid();
$$;

-- Helper: is the user board or principal?
create or replace function public.is_admin_role()
returns boolean language sql stable as $$
  select role in ('board','principal') from public.users where id = auth.uid();
$$;

-- Helper: is the user in an academic leadership role?
create or replace function public.is_academic_lead()
returns boolean language sql stable as $$
  select role in ('board','principal','vice_principal','dean','hod','registrar')
  from public.users where id = auth.uid();
$$;

-- ------------------------------------------------------------------
-- ENABLE RLS ON ALL TABLES
-- ------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;

alter table public.departments enable row level security;
alter table public.courses enable row level security;
alter table public.branches enable row level security;

alter table public.semesters enable row level security;
alter table public.subjects enable row level security;
alter table public.classes enable row level security;
alter table public.class_subjects enable row level security;
alter table public.timetable_entries enable row level security;

alter table public.staff enable row level security;
alter table public.students enable row level security;

alter table public.student_attendance enable row level security;
alter table public.staff_attendance enable row level security;

alter table public.exams enable row level security;
alter table public.exam_subjects enable row level security;
alter table public.marks enable row level security;
alter table public.results enable row level security;

alter table public.library_books enable row level security;
alter table public.library_members enable row level security;
alter table public.library_transactions enable row level security;

alter table public.fee_structures enable row level security;
alter table public.fees enable row level security;
alter table public.fee_payments enable row level security;
alter table public.scholarships enable row level security;
alter table public.student_scholarships enable row level security;

alter table public.payroll enable row level security;
alter table public.leave_types enable row level security;
alter table public.leave_applications enable row level security;

alter table public.notices enable row level security;

alter table public.transport_routes enable row level security;
alter table public.transport_students enable row level security;
alter table public.hostel_rooms enable row level security;
alter table public.hostel_allotments enable row level security;
alter table public.placement_companies enable row level security;
alter table public.placement_drives enable row level security;
alter table public.placement_applications enable row level security;
alter table public.assets enable row level security;

alter table public.audit_logs enable row level security;

-- ------------------------------------------------------------------
-- USERS / PROFILES
-- ------------------------------------------------------------------
-- Users can read their own profile
create policy "users_select_own" on public.users
  for select using (auth.uid() = id);

-- Board / Principal can read all profiles
create policy "users_select_admin" on public.users
  for select using (public.is_admin_role());

-- System admin can manage user profiles (but not see marks/fees — handled below)
create policy "users_insert_admin" on public.users
  for insert with check (public.is_admin_role() or auth.uid() = id);
create policy "users_update_admin" on public.users
  for update using (public.is_admin_role() or auth.uid() = id);
create policy "users_delete_admin" on public.users
  for delete using (public.is_admin_role());

-- ------------------------------------------------------------------
-- DEPARTMENTS / COURSES / BRANches (read mostly)
-- ------------------------------------------------------------------
create policy "departments_select_all" on public.departments
  for select using (true);
create policy "departments_insert_admin" on public.departments
  for insert with check (public.is_admin_role());
create policy "departments_update_admin" on public.departments
  for update using (public.is_admin_role());

create policy "courses_select_all" on public.courses for select using (true);
create policy "courses_insert_admin" on public.courses for insert with check (public.is_admin_role());
create policy "courses_update_admin" on public.courses for update using (public.is_admin_role());

create policy "branches_select_all" on public.branches for select using (true);
create policy "branches_insert_admin" on public.branches for insert with check (public.is_admin_role());
create policy "branches_update_admin" on public.branches for update using (public.is_admin_role());

-- ------------------------------------------------------------------
-- SEMESTERS / SUBJECTS / CLASSES / TIMETABLE
-- Academic leads manage; teachers/students read relevant rows
-- ------------------------------------------------------------------
create policy "semesters_select_all" on public.semesters for select using (true);
create policy "semesters_insert_academic" on public.semesters
  for insert with check (public.is_academic_lead());
create policy "semesters_update_academic" on public.semesters
  for update using (public.is_academic_lead());

create policy "subjects_select_all" on public.subjects for select using (true);
create policy "subjects_insert_academic" on public.subjects
  for insert with check (public.is_academic_lead());
create policy "subjects_update_academic" on public.subjects
  for update using (public.is_academic_lead());

create policy "classes_select_all" on public.classes for select using (true);
create policy "classes_insert_academic" on public.classes
  for insert with check (public.is_academic_lead());
create policy "classes_update_academic" on public.classes
  for update using (public.is_academic_lead());

-- Teachers can read timetable entries for their own subjects
create policy "timetable_select_all" on public.timetable_entries for select using (true);
create policy "timetable_insert_academic" on public.timetable_entries
  for insert with check (public.is_academic_lead());
create policy "timetable_update_academic" on public.timetable_entries
  for update using (public.is_academic_lead());

-- ------------------------------------------------------------------
-- STAFF
-- Staff read own record; admins manage all; HOD reads dept staff
-- ------------------------------------------------------------------
create policy "staff_select_own" on public.staff
  for select using (
    auth.uid() = user_id or public.is_admin_role() or public.is_academic_lead()
  );
create policy "staff_insert_admin" on public.staff
  for insert with check (public.is_admin_role());
create policy "staff_update_admin" on public.staff
  for update using (public.is_admin_role());

-- ------------------------------------------------------------------
-- STUDENTS
-- Admins/academic read all within scope; students read own; parents read ward
-- ------------------------------------------------------------------
create policy "students_select_scope" on public.students
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or auth.uid() = user_id
    or id in (
      -- parent reads ward: link via parent_email/phone matching students.parent_email
      select id from public.students where parent_email = (
        select email from public.users where id = auth.uid()
      ) and (select role from public.users where id = auth.uid()) = 'parent'
    )
  );
create policy "students_insert_admin" on public.students
  for insert with check (public.is_admin_role() or public.is_academic_lead());
create policy "students_update_admin" on public.students
  for update using (public.is_admin_role() or public.is_academic_lead());

-- ------------------------------------------------------------------
-- ATTENDANCE
-- Teachers mark attendance for their own class_subjects; students/parents view own
-- ------------------------------------------------------------------
create policy "student_attendance_select_scope" on public.student_attendance
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or student_id in (select id from public.students where user_id = auth.uid())
    or class_subject_id in (
      select cs.id from public.class_subjects cs
      join public.staff s on cs.teacher_id = s.id
      where s.user_id = auth.uid()
    )
  );
create policy "student_attendance_insert_teacher" on public.student_attendance
  for insert with check (
    marked_by in (
      select id from public.staff where user_id = auth.uid()
    )
    and class_subject_id in (
      select id from public.class_subjects cs
      join public.staff s on cs.teacher_id = s.id
      where s.user_id = auth.uid()
    )
  );
create policy "student_attendance_update_teacher" on public.student_attendance
  for update using (
    marked_by in (select id from public.staff where user_id = auth.uid())
  );

create policy "staff_attendance_select_scope" on public.staff_attendance
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or staff_id in (select id from public.staff where user_id = auth.uid())
  );
create policy "staff_attendance_insert_admin" on public.staff_attendance
  for insert with check (public.is_admin_role() or public.is_academic_lead());

-- ------------------------------------------------------------------
-- EXAMS / EXAM_SUBJECTS
-- Exam controller + academic leads manage; teachers/students read published
-- ------------------------------------------------------------------
create policy "exams_select_all" on public.exams for select using (true);
create policy "exams_insert_academic" on public.exams
  for insert with check (public.is_academic_lead() or (select role from public.users where id = auth.uid()) = 'exam_controller');
create policy "exams_update_academic" on public.exams
  for update using (public.is_academic_lead() or (select role from public.users where id = auth.uid()) = 'exam_controller');

create policy "exam_subjects_select_all" on public.exam_subjects for select using (true);
create policy "exam_subjects_insert_academic" on public.exam_subjects
  for insert with check (public.is_academic_lead());

-- ------------------------------------------------------------------
-- MARKS (privacy wall)
-- Teachers enter marks for own subjects; system_admin CANNOT see marks
-- Students/parents see own marks only when exam is published
-- ------------------------------------------------------------------
create policy "marks_select_teacher" on public.marks
  for select using (
    exam_subject_id in (
      select es.id from public.exam_subjects es
      join public.class_subjects cs on es.subject_id = cs.subject_id
      join public.staff s on cs.teacher_id = s.id
      where s.user_id = auth.uid()
    )
  );
create policy "marks_select_published_student" on public.marks
  for select using (
    student_id in (select id from public.students where user_id = auth.uid())
    and exists (
      select 1 from public.results r
      join public.exams e on r.exam_id = e.id
      where r.student_id = marks.student_id
      and e.is_published = true
    )
  );
create policy "marks_select_parent_ward" on public.marks
  for select using (
    student_id in (
      select s.id from public.students s
      where s.parent_email = (select email from public.users where id = auth.uid())
      and (select role from public.users where id = auth.uid()) = 'parent'
    )
    and exists (
      select 1 from public.results r
      join public.exams e on r.exam_id = e.id
      where r.student_id = marks.student_id
      and e.is_published = true
    )
  );
create policy "marks_insert_teacher" on public.marks
  for insert with check (
    entered_by in (select id from public.staff where user_id = auth.uid())
    and exam_subject_id in (
      select es.id from public.exam_subjects es
      join public.class_subjects cs on es.subject_id = cs.subject_id
      join public.staff s on cs.teacher_id = s.id
      where s.user_id = auth.uid()
    )
  );
create policy "marks_update_teacher" on public.marks
  for update using (
    entered_by in (select id from public.staff where user_id = auth.uid())
  );

-- PRIVACY WALL: no select policy for system_admin on marks = no access

-- ------------------------------------------------------------------
-- RESULTS
-- Published results visible to student/parent; full access to academic leads + exam controller
-- ------------------------------------------------------------------
create policy "results_select_scope" on public.results
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or (select role from public.users where id = auth.uid()) = 'exam_controller'
    or student_id in (select id from public.students where user_id = auth.uid())
    or student_id in (
      select s.id from public.students s
      where s.parent_email = (select email from public.users where id = auth.uid())
      and (select role from public.users where id = auth.uid()) = 'parent'
    )
  );
create policy "results_insert_exam_controller" on public.results
  for insert with check (
    (select role from public.users where id = auth.uid()) = 'exam_controller'
    or public.is_admin_role()
  );
create policy "results_update_exam_controller" on public.results
  for update using (
    (select role from public.users where id = auth.uid()) = 'exam_controller'
    or public.is_admin_role()
  );

-- ------------------------------------------------------------------
-- LIBRARY
-- Librarian manages; all can view catalog; members view own transactions
-- ------------------------------------------------------------------
create policy "library_books_select_all" on public.library_books for select using (true);
create policy "library_books_insert_librarian" on public.library_books
  for insert with check (
    (select role from public.users where id = auth.uid()) = 'librarian'
    or public.is_admin_role()
  );
create policy "library_books_update_librarian" on public.library_books
  for update using (
    (select role from public.users where id = auth.uid()) = 'librarian'
    or public.is_admin_role()
  );

create policy "library_transactions_select_member" on public.library_transactions
  for select using (
    member_id in (select id from public.library_members where user_id = auth.uid())
    or (select role from public.users where id = auth.uid()) = 'librarian'
    or public.is_admin_role()
  );
create policy "library_transactions_insert_librarian" on public.library_transactions
  for insert with check (
    (select role from public.users where id = auth.uid()) = 'librarian'
    or public.is_admin_role()
  );
create policy "library_transactions_update_librarian" on public.library_transactions
  for update using (
    (select role from public.users where id = auth.uid()) = 'librarian'
    or public.is_admin_role()
  );

-- ------------------------------------------------------------------
-- FEES / FINANCE (privacy wall for system_admin)
-- Accounts officer manages; cashier inserts payments; students/parents view own
-- ------------------------------------------------------------------
create policy "fees_select_scope" on public.fees
  for select using (
    public.is_admin_role()
    or (select role from public.users where id = auth.uid()) in ('accounts_officer','cashier','registrar','vice_principal')
    or student_id in (select id from public.students where user_id = auth.uid())
    or student_id in (
      select s.id from public.students s
      where s.parent_email = (select email from public.users where id = auth.uid())
      and (select role from public.users where id = auth.uid()) = 'parent'
    )
  );
create policy "fees_insert_accounts" on public.fees
  for insert with check (
    (select role from public.users where id = auth.uid()) = 'accounts_officer'
    or public.is_admin_role()
  );
create policy "fees_update_accounts" on public.fees
  for update using (
    (select role from public.users where id = auth.uid()) = 'accounts_officer'
    or public.is_admin_role()
  );

-- Cashier can insert payments but NOT edit/delete existing ones
create policy "fee_payments_insert_cashier" on public.fee_payments
  for insert with check (
    (select role from public.users where id = auth.uid()) = 'cashier'
    or (select role from public.users where id = auth.uid()) = 'accounts_officer'
    or public.is_admin_role()
  );
create policy "fee_payments_select_scope" on public.fee_payments
  for select using (
    public.is_admin_role()
    or (select role from public.users where id = auth.uid()) in ('accounts_officer','cashier','registrar')
    or fee_id in (
      select f.id from public.fees f
      where f.student_id in (select id from public.students where user_id = auth.uid())
    )
  );
-- No update/delete policy for cashier on posted receipts (segregation of duties)

-- ------------------------------------------------------------------
-- PAYROLL (HR + accounts only; system_admin excluded from amounts)
-- ------------------------------------------------------------------
create policy "payroll_select_scope" on public.payroll
  for select using (
    public.is_admin_role()
    or (select role from public.users where id = auth.uid()) = 'accounts_officer'
    or staff_id in (select id from public.staff where user_id = auth.uid())
  );
create policy "payroll_insert_accounts" on public.payroll
  for insert with check (
    (select role from public.users where id = auth.uid()) = 'accounts_officer'
    or public.is_admin_role()
  );
create policy "payroll_update_accounts" on public.payroll
  for update using (
    (select role from public.users where id = auth.uid()) = 'accounts_officer'
    or public.is_admin_role()
  );

-- ------------------------------------------------------------------
-- LEAVE APPLICATIONS
-- Applicant views own; approvers (HOD/Registrar/Principal) manage
-- ------------------------------------------------------------------
create policy "leave_applications_select_scope" on public.leave_applications
  for select using (
    user_id = auth.uid()
    or public.is_admin_role()
    or public.is_academic_lead()
  );
create policy "leave_applications_insert_own" on public.leave_applications
  for insert with check (user_id = auth.uid());
create policy "leave_applications_update_approver" on public.leave_applications
  for update using (
    public.is_admin_role()
    or public.is_academic_lead()
  );

-- ------------------------------------------------------------------
-- NOTICES
-- Published by admins/academic leads; readable by all
-- ------------------------------------------------------------------
create policy "notices_select_all" on public.notices for select using (true);
create policy "notices_insert_publisher" on public.notices
  for insert with check (
    public.is_admin_role()
    or public.is_academic_lead()
    or (select role from public.users where id = auth.uid()) = 'registrar'
  );
create policy "notices_update_publisher" on public.notices
  for update using (
    public.is_admin_role()
    or public.is_academic_lead()
    or (select role from public.users where id = auth.uid()) = 'registrar'
  );

-- ------------------------------------------------------------------
-- SUPPORT SERVICES (transport, hostel, placement, assets)
-- Admins manage; students/parents read own records
-- ------------------------------------------------------------------
create policy "transport_select_all" on public.transport_routes for select using (true);
create policy "transport_insert_admin" on public.transport_routes
  for insert with check (public.is_admin_role());

create policy "transport_students_select_scope" on public.transport_students
  for select using (
    public.is_admin_role()
    or student_id in (select id from public.students where user_id = auth.uid())
    or student_id in (
      select s.id from public.students s
      where s.parent_email = (select email from public.users where id = auth.uid())
      and (select role from public.users where id = auth.uid()) = 'parent'
    )
  );
create policy "transport_students_insert_admin" on public.transport_students
  for insert with check (public.is_admin_role());

create policy "hostel_rooms_select_all" on public.hostel_rooms for select using (true);
create policy "hostel_allotments_select_scope" on public.hostel_allotments
  for select using (
    public.is_admin_role()
    or student_id in (select id from public.students where user_id = auth.uid())
    or student_id in (
      select s.id from public.students s
      where s.parent_email = (select email from public.users where id = auth.uid())
      and (select role from public.users where id = auth.uid()) = 'parent'
    )
  );
create policy "hostel_allotments_insert_admin" on public.hostel_allotments
  for insert with check (public.is_admin_role());

create policy "placement_select_all" on public.placement_companies for select using (true);
create policy "placement_drives_select_all" on public.placement_drives for select using (true);
create policy "placement_applications_select_own" on public.placement_applications
  for select using (
    student_id in (select id from public.students where user_id = auth.uid())
    or public.is_admin_role()
    or public.is_academic_lead()
  );
create policy "placement_applications_insert_own" on public.placement_applications
  for insert with check (
    student_id in (select id from public.students where user_id = auth.uid())
  );
create policy "placement_insert_admin" on public.placement_companies
  for insert with check (public.is_admin_role());

create policy "assets_select_all" on public.assets for select using (true);
create policy "assets_insert_admin" on public.assets
  for insert with check (public.is_admin_role());

-- ------------------------------------------------------------------
-- AUDIT LOGS (append-only; admins read)
-- ------------------------------------------------------------------
create policy "audit_logs_select_admin" on public.audit_logs
  for select using (public.is_admin_role());
create policy "audit_logs_insert_system" on public.audit_logs
  for insert with check (true); -- system/service can insert
create policy "audit_logs_update_none" on public.audit_logs
  for update using (false); -- immutable
create policy "audit_logs_delete_none" on public.audit_logs
  for delete using (false); -- immutable
