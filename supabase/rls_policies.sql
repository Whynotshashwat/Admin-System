-- ============================================================
-- ROW-LEVEL SECURITY (RLS) — enforces the permission matrix
-- All references use EXISTS subqueries to avoid ambiguous columns.
-- Helper functions use SECURITY DEFINER to bypass RLS when checking roles.
-- ============================================================

-- ------------------------------------------------------------------
-- HELPER FUNCTIONS (SECURITY DEFINER - bypasses RLS for role checks)
-- ------------------------------------------------------------------
create or replace function public.current_user_role()
returns text language sql stable security definer as $$
  select role from public.users where id = auth.uid();
$$;

create or replace function public.is_admin_role()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','system_admin')
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_academic_lead()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','vice_principal','dean','hod','registrar','system_admin')
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_system_admin()
returns boolean language sql stable security definer as $$
  select role = 'system_admin'
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_parent()
returns boolean language sql stable security definer as $$
  select role = 'parent'
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer as $$
  select is_active = true and status = 'active' from public.users where id = auth.uid();
$$;

create or replace function public.is_library_manager()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','registrar','librarian','system_admin')
  from public.users where id = auth.uid();
$$;

create or replace function public.is_placement_manager()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','vice_principal','dean','hod','registrar','system_admin')
  from public.users where id = auth.uid();
$$;

create or replace function public.is_user_manager()
returns boolean language sql stable security definer as $$
  select role in ('board','principal','registrar','system_admin')
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

create or replace function public.is_payroll_manager()
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select role = 'accounts_officer'
    and is_active = true and status = 'active'
  from public.users where id = auth.uid();
$$;

-- Audience + expiry check used by the notices SELECT policy.
create or replace function public.notice_visible(
  p_audience text,
  p_expiry timestamptz
)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select case
    when p_expiry is not null and p_expiry <= now() then false
    when p_audience = 'all' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.is_active = true
        and u.status = 'active'
    )
    when p_audience = 'students' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'student'
        and u.is_active = true
        and u.status = 'active'
    )
    when p_audience = 'parents' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role = 'parent'
        and u.is_active = true
        and u.status = 'active'
    )
    when p_audience = 'staff' then exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role is not null
        and u.role not in ('student','parent','alumni')
        and u.is_active = true
        and u.status = 'active'
    )
    else false
  end;
$$;

-- Parent self-registration: link the signed-in parent to a student by
-- enrollment number. SECURITY DEFINER so the parent does not need read
-- access to the students table before the link exists.
create or replace function public.link_parent_to_student(p_enrollment text)
returns uuid language plpgsql security definer as $$
declare
  v_student_id uuid;
begin
  if not public.is_parent() then
    raise exception 'Only parent accounts can link a student';
  end if;

  select id into v_student_id
    from public.students
   where enrollment_no = p_enrollment;

  if v_student_id is null then
    raise exception 'Student enrollment number not found';
  end if;

  insert into public.student_parent (student_id, parent_user_id, relationship, is_primary)
  values (v_student_id, auth.uid(), 'parent', true)
  on conflict (student_id, parent_user_id) do nothing;

  return v_student_id;
end;
$$;

-- ------------------------------------------------------------------
-- ENABLE RLS ON ALL TABLES
-- ------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.student_parent enable row level security;
alter table public.admin_actions enable row level security;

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
alter table public.system_settings enable row level security;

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
-- Users can see their own profile
create policy "users_select_own" on public.users
  for select using (id = auth.uid());

-- Admins can see all users
create policy "users_select_admin" on public.users
  for select using (public.is_user_manager());

-- Academic leads and finance can see staff profiles for the directory
-- and payroll runs.
create policy "users_select_academic_lead" on public.users
  for select using (public.is_academic_lead());

create policy "users_select_payroll" on public.users
  for select using (public.is_payroll_manager());

-- Only admins can insert users
create policy "users_insert_admin" on public.users
  for insert with check (public.is_user_manager());

-- Self-registration: a new signup may create their own PARENT profile only.
-- (Staff/students are created by an administrator.)
create policy "users_insert_self_parent" on public.users
  for insert with check (id = auth.uid() and role = 'parent');

-- Only admins can update users (terminate, suspend, etc.)
create policy "users_update_admin" on public.users
  for update using (public.is_user_manager());

-- Only admins can delete users
create policy "users_delete_admin" on public.users
  for delete using (public.is_user_manager());

-- Users edit their own name/phone through this RPC. It deliberately does not
-- expose role, status, email or verification flags.
create or replace function public.update_my_profile(
  p_first_name text,
  p_last_name text,
  p_phone text default null
)
returns void language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not coalesce(public.is_active_user(), false) then
    raise exception 'Account is not active';
  end if;

  if btrim(coalesce(p_first_name, '')) = ''
     or btrim(coalesce(p_last_name, '')) = '' then
    raise exception 'First and last name are required';
  end if;

  update public.users
  set first_name = btrim(p_first_name),
      last_name = btrim(p_last_name),
      phone = nullif(btrim(coalesce(p_phone, '')), ''),
      updated_at = now()
  where id = auth.uid();

  if not found then
    raise exception 'Profile not found';
  end if;
end;
$$;

revoke all on function public.update_my_profile(text, text, text) from public;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- Role escalation guard: only a system_admin may change an existing role.
create or replace function public.guard_user_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.role = 'system_admin' and not public.is_system_admin() then
      raise exception 'Only a system administrator can create a system administrator';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    if not public.is_system_admin() then
      raise exception 'Only a system administrator can change user roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists users_guard_role on public.users;
create trigger users_guard_role
  before insert or update on public.users
  for each row execute function public.guard_user_role_change();

-- ------------------------------------------------------------------
-- STUDENT-PARENT LINKAGE
-- ------------------------------------------------------------------
-- Parents can see their linkage records
create policy "student_parent_select_parent" on public.student_parent
  for select using (parent_user_id = auth.uid());

-- Admins can see all
create policy "student_parent_select_admin" on public.student_parent
  for select using (public.is_admin_role());

-- Only admins can insert student-parent links
create policy "student_parent_insert_admin" on public.student_parent
  for insert with check (public.is_admin_role());

-- ------------------------------------------------------------------
-- ADMIN ACTIONS AUDIT LOG
-- ------------------------------------------------------------------
-- Only admins can see audit logs
create policy "admin_actions_select_admin" on public.admin_actions
  for select using (public.is_user_manager());

-- Only admins can insert audit logs
create policy "admin_actions_insert_admin" on public.admin_actions
  for insert with check (public.is_user_manager());

-- ------------------------------------------------------------------
-- REFERENCE TABLES (read-only for all authenticated users)
-- ------------------------------------------------------------------
create policy "roles_select_all" on public.roles for select using (true);
create policy "permissions_select_all" on public.permissions for select using (true);
create policy "role_permissions_select_all" on public.role_permissions for select using (true);

create policy "departments_select_all" on public.departments for select using (true);
create policy "departments_insert_admin" on public.departments
  for insert with check (public.is_admin_role());
create policy "departments_update_admin" on public.departments
  for update using (public.is_admin_role());

create policy "courses_select_all" on public.courses for select using (true);
create policy "courses_insert_academic" on public.courses for insert with check (public.is_academic_lead());
create policy "courses_update_academic" on public.courses
  for update using (public.is_academic_lead());
create policy "courses_delete_academic" on public.courses
  for delete using (public.is_academic_lead());

create policy "branches_select_all" on public.branches for select using (true);
create policy "branches_insert_academic" on public.branches
  for insert with check (public.is_academic_lead());
create policy "branches_update_academic" on public.branches
  for update using (public.is_academic_lead());
create policy "branches_delete_academic" on public.branches
  for delete using (public.is_academic_lead());

-- ------------------------------------------------------------------
-- ACADEMICS
-- ------------------------------------------------------------------
create policy "semesters_select_all" on public.semesters for select using (true);
create policy "semesters_insert_academic" on public.semesters
  for insert with check (public.is_academic_lead());
create policy "semesters_update_academic" on public.semesters
  for update using (public.is_academic_lead());
create policy "semesters_delete_academic" on public.semesters
  for delete using (public.is_academic_lead());

create policy "subjects_select_all" on public.subjects for select using (true);
create policy "subjects_insert_academic" on public.subjects
  for insert with check (public.is_academic_lead());
create policy "subjects_update_academic" on public.subjects
  for update using (public.is_academic_lead());
create policy "subjects_delete_academic" on public.subjects
  for delete using (public.is_academic_lead());

create policy "classes_select_all" on public.classes for select using (true);
create policy "classes_insert_academic" on public.classes
  for insert with check (public.is_academic_lead());
create policy "classes_update_academic" on public.classes
  for update using (public.is_academic_lead());

create policy "class_subjects_select_all" on public.class_subjects for select using (true);
create policy "class_subjects_insert_academic" on public.class_subjects
  for insert with check (public.is_academic_lead());
create policy "class_subjects_update_academic" on public.class_subjects
  for update using (public.is_academic_lead());

create policy "timetable_select_all" on public.timetable_entries for select using (true);
create policy "timetable_insert_academic" on public.timetable_entries
  for insert with check (public.is_academic_lead());
create policy "timetable_update_academic" on public.timetable_entries
  for update using (public.is_academic_lead());

-- ------------------------------------------------------------------
-- STAFF
-- ------------------------------------------------------------------
create policy "staff_select_scope" on public.staff
  for select using (
    user_id = auth.uid()
    or public.is_admin_role()
    or public.is_academic_lead()
    or public.is_payroll_manager()
  );

create policy "staff_insert_manager" on public.staff
  for insert with check (public.is_user_manager());

create policy "staff_update_manager" on public.staff
  for update using (public.is_user_manager())
  with check (public.is_user_manager());

create policy "staff_delete_manager" on public.staff
  for delete using (public.is_user_manager());

-- ------------------------------------------------------------------
-- STUDENTS
-- ------------------------------------------------------------------
-- Students can see their own record
create policy "students_select_own" on public.students
  for select using (id = auth.uid() or user_id = auth.uid());

-- Parents can see their children
create policy "students_select_parent" on public.students
  for select using (
    exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.students.id
        and sp.parent_user_id = auth.uid()
    )
  );

-- Admins and academic leads can see all students
create policy "students_select_scope" on public.students
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
  );

create policy "students_insert_admin" on public.students
  for insert with check (public.is_admin_role());

create policy "students_update_admin" on public.students
  for update using (public.is_admin_role());

-- ------------------------------------------------------------------
-- ATTENDANCE
-- ------------------------------------------------------------------
create policy "student_attendance_select_scope" on public.student_attendance
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or exists (
      select 1 from public.students s
      where s.id = public.student_attendance.student_id
        and s.user_id = auth.uid()
    )
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.student_attendance.student_id
        and sp.parent_user_id = auth.uid()
    )
    or exists (
      select 1 from public.class_subjects cs
      join public.staff sf on cs.teacher_id = sf.id
      where cs.id = public.student_attendance.class_subject_id
        and sf.user_id = auth.uid()
    )
  );

create policy "student_attendance_insert_teacher" on public.student_attendance
  for insert with check (
    exists (
      select 1 from public.staff sf
      where sf.id = public.student_attendance.marked_by
        and sf.user_id = auth.uid()
    )
    and exists (
      select 1 from public.class_subjects cs
      join public.staff sf on cs.teacher_id = sf.id
      where cs.id = public.student_attendance.class_subject_id
        and sf.user_id = auth.uid()
    )
  );

create policy "student_attendance_update_teacher" on public.student_attendance
  for update using (
    exists (
      select 1 from public.staff sf
      where sf.id = public.student_attendance.marked_by
        and sf.user_id = auth.uid()
    )
  );

-- Mark attendance for a class + subject + date atomically.
-- Creates the class_subjects assignment on first use (teacher optional).
create or replace function public.mark_attendance(
  p_class_id uuid,
  p_subject_id uuid,
  p_date date,
  p_academic_year text,
  p_records jsonb
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_staff_id uuid;
  v_class_subject_id uuid;
  v_teacher_user uuid;
  v_count integer := 0;
  r record;
begin
  if p_date is null then
    raise exception 'Attendance date is required';
  end if;
  if p_academic_year is null or btrim(p_academic_year) = '' then
    raise exception 'Academic year is required';
  end if;
  if p_records is null
     or jsonb_typeof(p_records) <> 'array'
     or jsonb_array_length(p_records) = 0 then
    raise exception 'At least one student record is required';
  end if;

  select sf.id into v_staff_id
  from public.staff sf
  where sf.user_id = auth.uid()
  limit 1;

  select cs.id, sf.user_id
    into v_class_subject_id, v_teacher_user
  from public.class_subjects cs
  left join public.staff sf on sf.id = cs.teacher_id
  where cs.class_id = p_class_id
    and cs.subject_id = p_subject_id
    and cs.academic_year = p_academic_year
  order by (sf.user_id = auth.uid()) desc nulls last
  limit 1;

  if not (
    public.is_admin_role()
    or public.is_academic_lead()
    or (v_teacher_user is not null and v_teacher_user = auth.uid())
    or exists (
      select 1
      from public.classes cl
      join public.staff sf on sf.id = cl.class_teacher_id
      where cl.id = p_class_id
        and sf.user_id = auth.uid()
    )
  ) then
    raise exception 'Not authorised to mark attendance for this class';
  end if;

  if v_class_subject_id is null then
    insert into public.class_subjects
      (class_id, subject_id, teacher_id, academic_year)
    values
      (p_class_id, p_subject_id, v_staff_id, p_academic_year)
    returning id into v_class_subject_id;
  end if;

  for r in
    select * from jsonb_to_recordset(p_records)
      as x(student_id uuid, status text)
  loop
    if r.status not in ('present','absent','late','excused') then
      raise exception 'Invalid attendance status: %', r.status;
    end if;

    if not exists (
      select 1 from public.students s
      where s.id = r.student_id and s.class_id = p_class_id
    ) then
      raise exception 'Student % is not in the selected class', r.student_id;
    end if;

    insert into public.student_attendance
      (student_id, class_subject_id, date, status, marked_by, marked_at)
    values
      (r.student_id, v_class_subject_id, p_date, r.status,
       coalesce(v_staff_id, auth.uid()), now())
    on conflict (student_id, class_subject_id, date)
    do update set
      status = excluded.status,
      marked_by = excluded.marked_by,
      marked_at = now();

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.mark_attendance(uuid, uuid, date, text, jsonb) from public;
grant execute on function public.mark_attendance(uuid, uuid, date, text, jsonb) to authenticated;

create policy "staff_attendance_select_scope" on public.staff_attendance
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or staff_id = (select id from public.staff where user_id = auth.uid() limit 1)
  );

create policy "staff_attendance_insert_admin" on public.staff_attendance
  for insert with check (public.is_admin_role() or public.is_academic_lead());

-- ------------------------------------------------------------------
-- EXAMINATIONS / EXAM_SUBJECTS
-- ------------------------------------------------------------------
create policy "exams_select_all" on public.exams for select using (true);

create policy "exams_insert_academic" on public.exams
  for insert with check (
    public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "exams_update_academic" on public.exams
  for update using (
    public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "exam_subjects_select_all" on public.exam_subjects for select using (true);

create policy "exam_subjects_insert_academic" on public.exam_subjects
  for insert with check (
    public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "exam_subjects_update_academic" on public.exam_subjects
  for update using (
    public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "exam_subjects_delete_academic" on public.exam_subjects
  for delete using (
    public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "exams_delete_academic" on public.exams
  for delete using (
    public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

-- ------------------------------------------------------------------
-- MARKS (privacy wall - system_admin has NO select policy)
-- ------------------------------------------------------------------
create policy "marks_select_teacher" on public.marks
  for select using (
    exists (
      select 1 from public.exam_subjects es
      join public.class_subjects cs on es.subject_id = cs.subject_id
      join public.staff sf on cs.teacher_id = sf.id
      where es.id = public.marks.exam_subject_id
        and sf.user_id = auth.uid()
    )
  );

create policy "marks_select_published_student" on public.marks
  for select using (
    exists (
      select 1 from public.students s
      where s.id = public.marks.student_id
        and s.user_id = auth.uid()
    )
    and exists (
      select 1 from public.results r
      join public.exams e on r.exam_id = e.id
      where r.student_id = public.marks.student_id
        and e.is_published = true
    )
  );

create policy "marks_select_parent" on public.marks
  for select using (
    exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.marks.student_id
        and sp.parent_user_id = auth.uid()
    )
    and exists (
      select 1 from public.results r
      join public.exams e on r.exam_id = e.id
      where r.student_id = public.marks.student_id
        and e.is_published = true
    )
  );

create policy "marks_insert_teacher" on public.marks
  for insert with check (
    exists (
      select 1 from public.staff sf
      where sf.id = public.marks.entered_by
        and sf.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exam_subjects es
      join public.class_subjects cs on es.subject_id = cs.subject_id
      join public.staff sf on cs.teacher_id = sf.id
      where es.id = public.marks.exam_subject_id
        and sf.user_id = auth.uid()
    )
  );

create policy "marks_update_teacher" on public.marks
  for update using (
    exists (
      select 1 from public.staff sf
      where sf.id = public.marks.entered_by
        and sf.user_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------
-- RESULTS
-- ------------------------------------------------------------------
create policy "results_select_scope" on public.results
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
    or exists (
      select 1 from public.students s
      where s.id = public.results.student_id
        and s.user_id = auth.uid()
    )
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.results.student_id
        and sp.parent_user_id = auth.uid()
    )
  );

create policy "results_insert_exam_controller" on public.results
  for insert with check (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "results_update_exam_controller" on public.results
  for update using (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

create policy "results_delete_exam_controller" on public.results
  for delete using (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'exam_controller'
    )
  );

-- ------------------------------------------------------------------
-- LIBRARY
-- ------------------------------------------------------------------
create policy "library_books_select_all" on public.library_books for select using (true);

create policy "library_books_insert_librarian" on public.library_books
  for insert with check (public.is_library_manager());

create policy "library_books_update_librarian" on public.library_books
  for update using (public.is_library_manager());

create policy "library_books_delete_librarian" on public.library_books
  for delete using (public.is_library_manager());

create policy "library_members_select_scope" on public.library_members
  for select using (public.is_library_manager() or user_id = auth.uid());

create policy "library_members_insert_scope" on public.library_members
  for insert with check (public.is_library_manager());

create policy "library_members_update_scope" on public.library_members
  for update using (public.is_library_manager());

create policy "library_members_delete_scope" on public.library_members
  for delete using (public.is_library_manager());

create policy "library_transactions_select_scope" on public.library_transactions
  for select using (
    public.is_library_manager()
    or exists (
      select 1 from public.library_members lm
      where lm.id = public.library_transactions.member_id
        and lm.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.student_parent sp
      join public.students s on s.id = sp.student_id
      join public.library_members lm on lm.user_id = s.user_id
      where lm.id = public.library_transactions.member_id
        and sp.parent_user_id = auth.uid()
    )
  );

create policy "library_transactions_insert_librarian" on public.library_transactions
  for insert with check (public.is_library_manager());

create policy "library_transactions_update_librarian" on public.library_transactions
  for update using (public.is_library_manager());

-- Issue a book atomically: validates availability/membership, writes the
-- transaction and decrements available copies in one operation.
create or replace function public.issue_book(
  p_book_id uuid,
  p_member_id uuid,
  p_due_date date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_book public.library_books%rowtype;
  v_member public.library_members%rowtype;
  v_staff_id uuid;
  v_txn_id uuid;
begin
  if p_due_date is null then
    raise exception 'Due date is required';
  end if;
  if p_due_date < current_date then
    raise exception 'Due date cannot be in the past';
  end if;
  if not public.is_library_manager() then
    raise exception 'Not authorised to issue books';
  end if;

  select * into v_book
  from public.library_books
  where id = p_book_id
  for update;

  if not found then
    raise exception 'Book not found';
  end if;
  if v_book.is_active = false then
    raise exception 'This book is inactive';
  end if;
  if v_book.available_copies <= 0 then
    raise exception 'No copies of this book are available';
  end if;

  select * into v_member
  from public.library_members
  where id = p_member_id;

  if not found then
    raise exception 'Member not found';
  end if;
  if v_member.is_active = false then
    raise exception 'This membership is inactive';
  end if;

  select sf.id into v_staff_id
  from public.staff sf
  where sf.user_id = auth.uid()
  limit 1;

  insert into public.library_transactions
    (book_id, member_id, issue_date, due_date, status, fine_amount, fine_paid, issued_by)
  values
    (p_book_id, p_member_id, current_date, p_due_date, 'issued', 0, false, v_staff_id)
  returning id into v_txn_id;

  update public.library_books
  set available_copies = available_copies - 1,
      updated_at = now()
  where id = p_book_id;

  return v_txn_id;
end;
$$;

revoke all on function public.issue_book(uuid, uuid, date) from public;
grant execute on function public.issue_book(uuid, uuid, date) to authenticated;

-- Return a book atomically: marks the transaction returned, sets the fine
-- (auto-calculated at 5/day when omitted) and restores availability.
create or replace function public.return_book(
  p_transaction_id uuid,
  p_fine_amount numeric default null
)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_txn public.library_transactions%rowtype;
  v_fine numeric(8,2);
begin
  if not public.is_library_manager() then
    raise exception 'Not authorised to return books';
  end if;

  select * into v_txn
  from public.library_transactions
  where id = p_transaction_id
  for update;

  if not found then
    raise exception 'Transaction not found';
  end if;
  if v_txn.status = 'returned' then
    raise exception 'This book has already been returned';
  end if;

  if p_fine_amount is null then
    v_fine := greatest(0, (current_date - v_txn.due_date)) * 5;
  else
    v_fine := greatest(0, p_fine_amount);
  end if;

  update public.library_transactions
  set return_date = current_date,
      status = 'returned',
      fine_amount = v_fine,
      updated_at = now()
  where id = p_transaction_id;

  update public.library_books b
  set available_copies = least(b.total_copies, b.available_copies + 1),
      updated_at = now()
  where b.id = v_txn.book_id;

  return v_fine;
end;
$$;

revoke all on function public.return_book(uuid, numeric) from public;
grant execute on function public.return_book(uuid, numeric) to authenticated;

-- ------------------------------------------------------------------
-- FEES / FINANCE
-- ------------------------------------------------------------------
create policy "fees_select_scope" on public.fees
  for select using (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role in ('accounts_officer','cashier','registrar','vice_principal')
    )
    or exists (
      select 1 from public.students s
      where s.id = public.fees.student_id
        and s.user_id = auth.uid()
    )
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.fees.student_id
        and sp.parent_user_id = auth.uid()
    )
  );

create policy "fees_insert_accounts" on public.fees
  for insert with check (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'accounts_officer'
    )
  );

create policy "fees_update_accounts" on public.fees
  for update using (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'accounts_officer'
    )
  );

create policy "fee_payments_insert_cashier" on public.fee_payments
  for insert with check (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role in ('cashier','accounts_officer')
    )
  );

create policy "fee_payments_select_scope" on public.fee_payments
  for select using (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role in ('accounts_officer','cashier','registrar')
    )
    or exists (
      select 1 from public.fees f
      where f.id = public.fee_payments.fee_id
        and (
          f.student_id in (select s.id from public.students s where s.user_id = auth.uid())
          or f.student_id in (
            select sp.student_id from public.student_parent sp
            where sp.parent_user_id = auth.uid()
          )
        )
    )
  );

-- Atomically record a fee payment and update the fee balance.
create or replace function public.record_fee_payment(
  p_fee_id uuid,
  p_amount numeric,
  p_mode text,
  p_transaction_id text default null,
  p_receipt_no text default null,
  p_payment_date timestamptz default now()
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
begin
  if not (
    public.is_admin_role()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.role in ('accounts_officer','cashier','registrar')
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

  insert into public.fee_payments
    (fee_id, amount, payment_date, payment_mode, transaction_id, receipt_no)
  values
    (p_fee_id, p_amount, coalesce(p_payment_date, now()), p_mode,
     nullif(btrim(p_transaction_id), ''), v_receipt);

  v_new_paid := coalesce(v_fee.paid_amount, 0) + p_amount;

  update public.fees
  set paid_amount = v_new_paid,
      status = case when v_new_paid >= v_fee.amount then 'paid' else 'partial' end,
      updated_at = now()
  where id = p_fee_id;

  return v_receipt;
end;
$$;

revoke all on function public.record_fee_payment(uuid, numeric, text, text, text, timestamptz) from public;
grant execute on function public.record_fee_payment(uuid, numeric, text, text, text, timestamptz) to authenticated;

-- ------------------------------------------------------------------
-- PAYROLL
-- ------------------------------------------------------------------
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

create policy "payroll_insert_accounts" on public.payroll
  for insert with check (
    public.is_admin_role() or public.is_payroll_manager()
  );

create policy "payroll_update_accounts" on public.payroll
  for update using (
    public.is_admin_role() or public.is_payroll_manager()
  ) with check (
    public.is_admin_role() or public.is_payroll_manager()
  );

create policy "payroll_delete_accounts" on public.payroll
  for delete using (
    public.is_admin_role() or public.is_payroll_manager()
  );

-- Separation of duties: the accounts officer prepares drafts; only an
-- administrator may approve or mark payroll paid.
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

-- ------------------------------------------------------------------
-- LEAVE APPLICATIONS
-- ------------------------------------------------------------------
create policy "leave_types_select_all" on public.leave_types
  for select using (auth.uid() is not null);

create policy "leave_types_manage_admin" on public.leave_types
  for all using (public.is_admin_role())
  with check (public.is_admin_role());

create policy "leave_applications_select_scope" on public.leave_applications
  for select using (
    public.leave_applications.user_id = auth.uid()
    or public.is_admin_role()
    or public.is_academic_lead()
  );

create policy "leave_applications_insert_own" on public.leave_applications
  for insert with check (public.leave_applications.user_id = auth.uid());

create policy "leave_applications_update_approver" on public.leave_applications
  for update using (
    public.is_admin_role()
    or public.is_academic_lead()
  );

create policy "leave_applications_update_own_pending" on public.leave_applications
  for update using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'pending');

create policy "leave_applications_delete_own_pending" on public.leave_applications
  for delete using (user_id = auth.uid() and status = 'pending');

-- ------------------------------------------------------------------
-- NOTICES
-- ------------------------------------------------------------------
create policy "notices_select_scope" on public.notices
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or (
      auth.uid() is not null
      and public.notice_visible(audience, expiry_date)
    )
  );

create policy "notices_insert_publisher" on public.notices
  for insert with check (
    public.is_admin_role()
    or public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'registrar'
    )
  );

create policy "notices_update_publisher" on public.notices
  for update using (
    public.is_admin_role()
    or public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'registrar'
    )
  );

create policy "notices_delete_publisher" on public.notices
  for delete using (
    public.is_admin_role()
    or public.is_academic_lead()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.role = 'registrar'
    )
  );

-- ------------------------------------------------------------------
-- SYSTEM SETTINGS
-- ------------------------------------------------------------------
create policy "system_settings_manage_admin" on public.system_settings
  for all using (public.is_user_manager())
  with check (public.is_user_manager());

create policy "system_settings_select_leads" on public.system_settings
  for select using (public.is_academic_lead());

-- ------------------------------------------------------------------
-- SUPPORT SERVICES
-- ------------------------------------------------------------------
create policy "transport_routes_select_all" on public.transport_routes for select using (true);

create policy "transport_routes_insert_admin" on public.transport_routes
  for insert with check (public.is_admin_role());

create policy "transport_students_select_scope" on public.transport_students
  for select using (
    public.is_admin_role()
    or exists (
      select 1 from public.students s
      where s.id = public.transport_students.student_id
        and s.user_id = auth.uid()
    )
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.transport_students.student_id
        and sp.parent_user_id = auth.uid()
    )
  );

create policy "transport_students_insert_admin" on public.transport_students
  for insert with check (public.is_admin_role());

create policy "hostel_rooms_select_all" on public.hostel_rooms for select using (true);

create policy "hostel_allotments_select_scope" on public.hostel_allotments
  for select using (
    public.is_admin_role()
    or exists (
      select 1 from public.students s
      where s.id = public.hostel_allotments.student_id
        and s.user_id = auth.uid()
    )
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.hostel_allotments.student_id
        and sp.parent_user_id = auth.uid()
    )
  );

create policy "hostel_allotments_insert_admin" on public.hostel_allotments
  for insert with check (public.is_admin_role());

create policy "placement_companies_select_all" on public.placement_companies for select using (true);

create policy "placement_drives_select_all" on public.placement_drives for select using (true);

create policy "placement_applications_select_scope" on public.placement_applications
  for select using (
    public.is_admin_role()
    or public.is_academic_lead()
    or exists (
      select 1 from public.students s
      where s.id = public.placement_applications.student_id
        and s.user_id = auth.uid()
    )
    or exists (
      select 1 from public.student_parent sp
      where sp.student_id = public.placement_applications.student_id
        and sp.parent_user_id = auth.uid()
    )
  );

create policy "placement_applications_insert_own" on public.placement_applications
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = public.placement_applications.student_id
        and s.user_id = auth.uid()
    )
  );

create policy "placement_applications_insert_manager" on public.placement_applications
  for insert with check (public.is_placement_manager());

create policy "placement_applications_update_manager" on public.placement_applications
  for update using (public.is_placement_manager());

create policy "placement_applications_delete_manager" on public.placement_applications
  for delete using (public.is_placement_manager());

create policy "placement_companies_insert_admin" on public.placement_companies
  for insert with check (public.is_placement_manager());

create policy "placement_companies_update_admin" on public.placement_companies
  for update using (public.is_placement_manager());

create policy "placement_companies_delete_admin" on public.placement_companies
  for delete using (public.is_placement_manager());

create policy "placement_drives_insert_manager" on public.placement_drives
  for insert with check (public.is_placement_manager());

create policy "placement_drives_update_manager" on public.placement_drives
  for update using (public.is_placement_manager());

create policy "placement_drives_delete_manager" on public.placement_drives
  for delete using (public.is_placement_manager());

create policy "assets_select_all" on public.assets for select using (true);

create policy "assets_insert_admin" on public.assets
  for insert with check (public.is_admin_role());

-- Demo login directory: readable by the public login page, writable only by
-- the service-role seed function. This is intentionally demo-only.
alter table public.demo_accounts enable row level security;

drop policy if exists "demo_accounts_read" on public.demo_accounts;
create policy "demo_accounts_read" on public.demo_accounts
  for select to anon, authenticated
  using (is_active = true);

grant select on public.demo_accounts to anon, authenticated;
revoke insert, update, delete on public.demo_accounts from anon, authenticated;