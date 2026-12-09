-- ============================================================
-- COLLEGE MANAGEMENT SYSTEM — SUPABASE SCHEMA
-- Managed Postgres + Auth. Backend logic lives in RLS policies
-- and Edge Functions. Frontend calls Supabase directly.
-- ============================================================

create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------------
-- PROFILES: linked 1:1 to Supabase auth.users
-- ------------------------------------------------------------------
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  first_name text not null,
  last_name text not null,
  phone text,
  role text not null,
  is_active boolean default true,
  email_verified boolean default false,
  status text default 'pending', -- pending, active, suspended, terminated
  invitation_token text,
  invitation_expires timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  created_by uuid references public.users(id),
  terminated_at timestamptz,
  termination_reason text,
  terminated_by uuid references public.users(id)
);

comment on table public.users is 'Profile for every authenticated user. role matches RBAC hierarchy.';

-- ------------------------------------------------------------------
-- ROLES / PERMISSIONS metadata (reference for UI + auditing)
-- RLS is enforced inline below; these tables are read-only reference.
-- ------------------------------------------------------------------
create table public.roles (
  id uuid primary key default uuid_generate_v4(),
  name text unique not null,
  display_name text not null,
  level integer default 0
);

create table public.permissions (
  id uuid primary key default uuid_generate_v4(),
  code text unique not null,
  module text not null,
  action text not null
);

create table public.role_permissions (
  id uuid primary key default uuid_generate_v4(),
  role_id uuid references public.roles(id) on delete cascade,
  permission_id uuid references public.permissions(id) on delete cascade,
  scope text default 'own', -- own, department, all
  created_at timestamptz default now(),
  unique (role_id, permission_id)
);

-- ------------------------------------------------------------------
-- ADMIN ACTIONS AUDIT LOG
-- ------------------------------------------------------------------
create table public.admin_actions (
  id uuid primary key default uuid_generate_v4(),
  admin_id uuid references public.users(id),
  target_user_id uuid references public.users(id),
  action varchar(50), -- create, activate, suspend, terminate, reactivate
  reason text,
  created_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- ORGANISATION
-- ------------------------------------------------------------------
create table public.departments (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  code text unique not null,
  head_id uuid, -- references staff, set later
  description text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.courses (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  code text not null,
  department_id uuid references public.departments(id) on delete cascade,
  duration_years integer default 4,
  total_semesters integer default 8,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (code, department_id)
);

create table public.branches (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  code text not null,
  course_id uuid references public.courses(id) on delete cascade,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (code, course_id)
);

-- ------------------------------------------------------------------
-- ACADEMICS
-- ------------------------------------------------------------------
create table public.semesters (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  number integer not null,
  branch_id uuid references public.branches(id) on delete cascade,
  academic_year text not null,
  start_date date,
  end_date date,
  is_active boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.subjects (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  code text not null,
  credits integer default 3,
  hours_per_week integer default 3,
  semester_id uuid references public.semesters(id) on delete cascade,
  department_id uuid references public.departments(id) on delete cascade,
  subject_type text default 'core',
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.classes (
  id uuid primary key default uuid_generate_v4(),
  name text not null, -- "A", "B", "C"
  semester_id uuid references public.semesters(id) on delete cascade,
  academic_year text not null,
  capacity integer default 60,
  class_teacher_id uuid, -- references staff
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.class_subjects (
  id uuid primary key default uuid_generate_v4(),
  class_id uuid references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  teacher_id uuid, -- references staff; nullable until a teacher is assigned
  academic_year text not null,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (class_id, subject_id, academic_year)
);

create table public.timetable_entries (
  id uuid primary key default uuid_generate_v4(),
  class_id uuid references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id),
  teacher_id uuid not null, -- references staff
  day_of_week integer not null, -- 1=Monday ... 7=Sunday
  period_number integer not null,
  start_time time not null,
  end_time time not null,
  room text,
  academic_year text not null,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- PEOPLE
-- ------------------------------------------------------------------
create table public.staff (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete set null,
  employee_id text unique not null,
  department_id uuid references public.departments(id) on delete set null,
  designation text not null,
  staff_type text default 'teaching', -- teaching, non-teaching
  qualification text,
  experience_years integer default 0,
  date_of_joining date not null,
  date_of_birth date,
  gender text,
  address text,
  phone text,
  emergency_contact text,
  salary_scale text,
  basic_salary numeric(10,2) not null default 0,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.students (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete set null,
  enrollment_no text unique not null,
  roll_no text,
  admission_no text unique not null,
  first_name text,
  last_name text,
  email text,
  date_of_birth date,
  gender text,
  blood_group text,
  address text,
  city text,
  state text,
  pincode text,
  country text default 'India',
  father_name text,
  mother_name text,
  parent_phone text,
  parent_email text,
  branch_id uuid references public.branches(id) on delete set null,
  semester_id uuid references public.semesters(id) on delete set null,
  class_id uuid references public.classes(id) on delete set null,
  admission_date date not null,
  status text default 'active', -- active, inactive, graduated, withdrawn, suspended
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- STUDENT-PARENT LINKAGE (many-to-many) — must come after students
-- ------------------------------------------------------------------
create table public.student_parent (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid not null references public.students(id) on delete cascade,
  parent_user_id uuid not null references public.users(id) on delete cascade,
  relationship varchar(20) default 'parent', -- father, mother, guardian
  is_primary boolean default true,
  created_at timestamptz default now(),
  unique (student_id, parent_user_id)
);

-- ------------------------------------------------------------------
-- ATTENDANCE
-- ------------------------------------------------------------------
create table public.student_attendance (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  class_subject_id uuid references public.class_subjects(id) on delete cascade,
  date date not null,
  status text default 'present', -- present, absent, late, excused
  marked_by uuid not null, -- staff
  marked_at timestamptz default now(),
  unique (student_id, class_subject_id, date)
);

create table public.staff_attendance (
  id uuid primary key default uuid_generate_v4(),
  staff_id uuid references public.staff(id) on delete cascade,
  date date not null,
  status text default 'present', -- present, absent, leave, on_duty
  leave_type text,
  marked_by uuid, -- references staff
  marked_at timestamptz default now(),
  unique (staff_id, date)
);

-- ------------------------------------------------------------------
-- EXAMINATIONS
-- ------------------------------------------------------------------
create table public.exams (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  exam_type text not null, -- internal, university, supplementary, revaluation
  semester_id uuid references public.semesters(id) on delete cascade,
  academic_year text not null,
  start_date date,
  end_date date,
  is_published boolean default false,
  published_at timestamptz,
  published_by uuid references public.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.exam_subjects (
  id uuid primary key default uuid_generate_v4(),
  exam_id uuid references public.exams(id) on delete cascade,
  subject_id uuid references public.subjects(id),
  exam_date date,
  duration_minutes integer,
  max_marks integer default 100,
  pass_marks integer default 40,
  created_at timestamptz default now()
);

create table public.marks (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  exam_subject_id uuid references public.exam_subjects(id) on delete cascade,
  marks_obtained numeric(6,2) not null,
  internal_marks numeric(6,2),
  grade text,
  grade_points numeric(3,2),
  entered_by uuid not null, -- staff
  entered_at date not null,
  updated_at date not null,
  unique (student_id, exam_subject_id)
);

create table public.results (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete cascade,
  sgpa numeric(4,2),
  cgpa numeric(4,2),
  overall_grade text,
  status text default 'pending', -- pending, passed, failed, withheld
  rank integer,
  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (student_id, exam_id)
);

-- ------------------------------------------------------------------
-- LIBRARY
-- ------------------------------------------------------------------
create table public.library_books (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  author text,
  isbn text,
  publisher text,
  category text,
  accession_no text unique,
  total_copies integer default 1,
  available_copies integer default 1,
  location text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.library_members (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete set null,
  member_type text default 'student', -- student, staff
  membership_no text unique not null,
  membership_date date default current_date,
  expiry_date date,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.library_transactions (
  id uuid primary key default uuid_generate_v4(),
  book_id uuid references public.library_books(id),
  member_id uuid references public.library_members(id),
  issue_date date default current_date,
  due_date date not null,
  return_date date,
  fine_amount numeric(8,2) default 0,
  fine_paid boolean default false,
  status text default 'issued', -- issued, returned, overdue, lost
  issued_by uuid references public.staff(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- FINANCE
-- ------------------------------------------------------------------
create table public.fee_structures (
  id uuid primary key default uuid_generate_v4(),
  course_id uuid references public.courses(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  semester_number integer not null,
  academic_year text not null,
  fee_type text not null,
  amount numeric(10,2) not null,
  due_date date,
  is_mandatory boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.fees (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  fee_structure_id uuid references public.fee_structures(id) on delete set null,
  fee_type text not null,
  amount numeric(10,2) not null,
  paid_amount numeric(10,2) default 0,
  due_date date,
  status text default 'pending', -- pending, partial, paid, overdue, waived
  academic_year text not null,
  semester_number integer,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.fee_payments (
  id uuid primary key default uuid_generate_v4(),
  fee_id uuid references public.fees(id) on delete cascade,
  amount numeric(10,2) not null,
  payment_date timestamptz default now(),
  payment_mode text not null, -- cash, online, card, upi, cheque
  transaction_id text,
  receipt_no text unique not null,
  received_by uuid references public.staff(id),
  created_at timestamptz default now()
);

create table public.scholarships (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  provider text not null, -- government, private, institutional
  amount numeric(10,2) not null,
  eligibility_criteria text,
  academic_year text not null,
  is_active boolean default true,
  created_at timestamptz default now()
);

create table public.student_scholarships (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  scholarship_id uuid references public.scholarships(id) on delete cascade,
  amount_awarded numeric(10,2) not null,
  awarded_date date default current_date,
  status text default 'approved', -- applied, approved, disbursed, rejected
  created_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- HR / LEAVE
-- ------------------------------------------------------------------
create table public.payroll (
  id uuid primary key default uuid_generate_v4(),
  staff_id uuid references public.staff(id) on delete cascade,
  month integer not null,
  year integer not null,
  basic numeric(10,2) not null,
  da numeric(10,2) default 0,
  hra numeric(10,2) default 0,
  pf numeric(10,2) default 0,
  esi numeric(10,2) default 0,
  tds numeric(10,2) default 0,
  other_deductions numeric(10,2) default 0,
  net_pay numeric(10,2) not null,
  status text default 'draft', -- draft, approved, paid
  approved_by uuid references public.users(id),
  approved_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (staff_id, month, year)
);

create table public.leave_types (
  id uuid primary key default uuid_generate_v4(),
  name text unique not null,
  max_days_per_year integer default 12,
  is_applicable_to_students boolean default false,
  is_applicable_to_staff boolean default true,
  created_at timestamptz default now()
);

create table public.leave_applications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete cascade,
  leave_type_id uuid references public.leave_types(id),
  start_date date not null,
  end_date date not null,
  total_days numeric(4,2) not null,
  reason text not null,
  status text default 'pending', -- pending, approved, rejected, cancelled
  applied_at date default current_date,
  approved_by uuid references public.users(id),
  approved_at timestamptz,
  rejection_reason text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- NOTICES
-- ------------------------------------------------------------------
create table public.notices (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  content text not null,
  notice_type text default 'general', -- general, academic, exam, fee, holiday, emergency
  audience text default 'all', -- all, students, staff, parents
  department_id uuid references public.departments(id) on delete set null,
  published_by uuid references public.users(id),
  publish_date timestamptz default now(),
  expiry_date timestamptz,
  is_pinned boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- SUPPORT SERVICES (transport, hostel, placement, assets)
-- ------------------------------------------------------------------
create table public.transport_routes (
  id uuid primary key default uuid_generate_v4(),
  route_name text not null,
  vehicle_no text,
  driver_name text,
  conductor_name text,
  is_active boolean default true,
  created_at timestamptz default now()
);

create table public.transport_students (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  route_id uuid references public.transport_routes(id),
  stop_name text not null,
  transport_fee numeric(10,2) default 0,
  academic_year text not null,
  is_active boolean default true,
  created_at timestamptz default now()
);

create table public.hostel_rooms (
  id uuid primary key default uuid_generate_v4(),
  hostel_name text not null,
  block text not null,
  room_no text not null,
  capacity integer default 2,
  gender text not null, -- male, female
  is_active boolean default true,
  created_at timestamptz default now(),
  unique (hostel_name, block, room_no)
);

create table public.hostel_allotments (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  room_id uuid references public.hostel_rooms(id),
  from_date date not null,
  to_date date,
  hostel_fee numeric(10,2) default 0,
  status text default 'active', -- active, vacated
  created_at timestamptz default now()
);

create table public.placement_companies (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  industry text,
  website text,
  contact_person text,
  contact_email text,
  contact_phone text,
  is_active boolean default true,
  created_at timestamptz default now()
);

create table public.placement_drives (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid references public.placement_companies(id) on delete cascade,
  drive_date date not null,
  job_role text not null,
  package_lpa numeric(6,2),
  eligibility_criteria text,
  status text default 'scheduled', -- scheduled, ongoing, completed, cancelled
  created_at timestamptz default now()
);

create table public.placement_applications (
  id uuid primary key default uuid_generate_v4(),
  student_id uuid references public.students(id) on delete cascade,
  drive_id uuid references public.placement_drives(id) on delete cascade,
  resume_url text,
  applied_at date default current_date,
  status text default 'applied', -- applied, shortlisted, interviewed, selected, rejected
  created_at timestamptz default now(),
  unique (student_id, drive_id)
);

create table public.assets (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  category text not null,
  department_id uuid references public.departments(id) on delete set null,
  purchase_date date,
  cost numeric(12,2),
  status text default 'active', -- active, under_repair, retired, lost
  location text,
  serial_no text,
  warranty_expiry date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ------------------------------------------------------------------
-- AUDIT LOG
-- ------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz default now()
);

create table public.system_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz default now(),
  updated_by uuid references public.users(id) on delete set null
);

-- ============================================================
-- INDEXES
-- ============================================================
create index idx_users_role on public.users(role);
create index idx_users_status on public.users(status);
create index idx_users_email on public.users(email);
create index idx_students_branch on public.students(branch_id);
create index idx_students_class on public.students(class_id);
create index idx_staff_department on public.staff(department_id);
create index idx_marks_student on public.marks(student_id);
create index idx_fees_student on public.fees(student_id);
create index idx_notices_publish_date on public.notices(publish_date);
create index idx_notices_expiry on public.notices(expiry_date);
create index idx_student_parent_student on public.student_parent(student_id);
create index idx_student_parent_parent on public.student_parent(parent_user_id);
create index idx_admin_actions_admin on public.admin_actions(admin_id);
create index idx_admin_actions_target on public.admin_actions(target_user_id);

-- ============================================================
-- DEMO LOGIN DIRECTORY (DEMO ONLY)
-- Plaintext demo credentials for the presentation login switcher.
-- Drop this table and the seed function before production.
-- ============================================================
create table if not exists public.demo_accounts (
  id uuid primary key default uuid_generate_v4(),
  email text unique not null,
  password text not null,
  role text not null,
  department_code text,
  label text not null,
  group_name text not null default 'Administration',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists demo_accounts_group_sort_idx
  on public.demo_accounts (group_name, sort_order);

comment on table public.demo_accounts is
  'DEMO ONLY: plaintext credentials for the login-page role switcher. Drop before production.';