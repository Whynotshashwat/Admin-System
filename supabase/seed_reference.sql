-- ==================================================================
-- Reference data for the College Management System
-- Run once in the Supabase SQL editor. Safe to re-run (idempotent).
-- Creates departments -> courses -> branches -> semesters -> classes,
-- plus leave types. Academic year: 2026-27.
-- ==================================================================

-- Departments ------------------------------------------------------
insert into public.departments (name, code, description)
values
  ('Computer Science & Engineering', 'CSE', 'Computing, software and artificial intelligence'),
  ('Electronics & Communication', 'ECE', 'Electronics, signals and communication systems'),
  ('Mechanical Engineering', 'ME', 'Design, thermal and manufacturing engineering'),
  ('Civil Engineering', 'CE', 'Structures, surveying and construction'),
  ('Business Administration', 'MBA', 'Management, finance and entrepreneurship')
on conflict (code) do nothing;

-- Courses (programmes) ---------------------------------------------
insert into public.courses (name, code, department_id, duration_years, total_semesters)
select v.name, v.code, d.id, v.duration_years, v.total_semesters
from (values
  ('B.Tech Computer Science', 'BT-CSE', 'CSE', 4, 8),
  ('B.Tech Electronics & Communication', 'BT-ECE', 'ECE', 4, 8),
  ('B.Tech Mechanical Engineering', 'BT-ME', 'ME', 4, 8),
  ('B.Tech Civil Engineering', 'BT-CE', 'CE', 4, 8),
  ('Master of Business Administration', 'MBA', 'MBA', 2, 4)
) as v(name, code, dept_code, duration_years, total_semesters)
join public.departments d on d.code = v.dept_code
on conflict (code, department_id) do nothing;

-- Branches (specialisations) ---------------------------------------
insert into public.branches (name, code, course_id)
select v.name, v.code, c.id
from (values
  ('Computer Science & Engineering', 'CSE', 'BT-CSE'),
  ('Electronics & Communication', 'ECE', 'BT-ECE'),
  ('Mechanical Engineering', 'ME', 'BT-ME'),
  ('Civil Engineering', 'CE', 'BT-CE'),
  ('Business Administration', 'MBA', 'MBA')
) as v(name, code, course_code)
join public.courses c on c.code = v.course_code
on conflict (code, course_id) do nothing;

-- Semesters (one per branch per course semester) -------------------
insert into public.semesters
  (name, number, branch_id, academic_year, start_date, end_date, is_active)
select
  'Semester ' || g.n,
  g.n,
  b.id,
  '2026-27',
  case when g.n % 2 = 1 then date '2026-07-01' else date '2027-01-02' end,
  case when g.n % 2 = 1 then date '2026-12-15' else date '2027-06-15' end,
  g.n = 1
from public.branches b
join public.courses c on c.id = b.course_id
cross join generate_series(1, c.total_semesters) as g(n)
where not exists (
  select 1 from public.semesters s
  where s.branch_id = b.id
    and s.number = g.n
    and s.academic_year = '2026-27'
);

-- Classes (sections A and B for every semester) ---------------------
insert into public.classes (name, semester_id, academic_year)
select cl.name, s.id, s.academic_year
from public.semesters s
cross join (values ('A'), ('B')) as cl(name)
where not exists (
  select 1 from public.classes c
  where c.semester_id = s.id
    and c.name = cl.name
    and c.academic_year = s.academic_year
);

-- Leave types ------------------------------------------------------
insert into public.leave_types
  (name, max_days_per_year, is_applicable_to_students, is_applicable_to_staff)
values
  ('Casual Leave', 12, true, true),
  ('Sick Leave', 10, true, true),
  ('Earned Leave', 15, false, true),
  ('Maternity/Paternity Leave', 90, false, true),
  ('Duty Leave', 10, true, false)
on conflict (name) do nothing;

-- System settings --------------------------------------------------
insert into public.system_settings (key, value)
values
  ('notice_default_audience', 'all'),
  ('notice_default_expiry_days', '30'),
  ('notice_default_pinned', 'false')
on conflict (key) do nothing;
