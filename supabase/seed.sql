-- ============================================================
-- SEED: default roles, permissions, and role-permission grants
-- Run after schema.sql. Idempotent where possible.
-- ============================================================

-- Roles (hierarchy level = authority)
insert into public.roles (name, display_name, level) values
  ('board', 'Board / Management', 100),
  ('principal', 'Principal / Director', 90),
  ('vice_principal', 'Vice Principal', 80),
  ('dean', 'Dean (Academics)', 75),
  ('registrar', 'Registrar / Admin Officer', 70),
  ('accounts_officer', 'Accounts / Finance Officer', 65),
  ('hod', 'Head of Department', 60),
  ('exam_controller', 'Examination Controller', 55),
  ('librarian', 'Librarian', 35),
  ('teacher', 'Teacher / Faculty', 40),
  ('cashier', 'Cashier / Account Clerk', 30),
  ('admin_staff', 'Non-Teaching / Admin Staff', 25),
  ('system_admin', 'System Administrator (IT)', 95),
  ('student', 'Student', 10),
  ('parent', 'Parent / Guardian', 5),
  ('alumni', 'Alumni', 5)
on conflict (name) do nothing;

-- Permissions (module:action)
insert into public.permissions (code, module, action) values
  ('students:view','students','view'),
  ('students:create','students','create'),
  ('students:edit','students','edit'),
  ('students:delete','students','delete'),
  ('students:approve','students','approve'),
  ('students:export','students','export'),
  ('academics:view','academics','view'),
  ('academics:create','academics','create'),
  ('academics:edit','academics','edit'),
  ('academics:delete','academics','delete'),
  ('academics:approve','academics','approve'),
  ('academics:export','academics','export'),
  ('timetable:view','timetable','view'),
  ('timetable:create','timetable','create'),
  ('timetable:edit','timetable','edit'),
  ('timetable:delete','timetable','delete'),
  ('attendance:view','attendance','view'),
  ('attendance:create','attendance','create'),
  ('attendance:edit','attendance','edit'),
  ('examinations:view','examinations','view'),
  ('examinations:create','examinations','create'),
  ('examinations:edit','examinations','edit'),
  ('examinations:approve','examinations','approve'),
  ('library:view','library','view'),
  ('library:create','library','create'),
  ('library:edit','library','edit'),
  ('accounts:view','accounts','view'),
  ('accounts:create','accounts','create'),
  ('accounts:edit','accounts','edit'),
  ('accounts:approve','accounts','approve'),
  ('hr:view','hr','view'),
  ('hr:create','hr','create'),
  ('hr:edit','hr','edit'),
  ('leave:view','leave','view'),
  ('leave:create','leave','create'),
  ('leave:edit','leave','edit'),
  ('leave:approve','leave','approve'),
  ('notices:view','notices','view'),
  ('notices:create','notices','create'),
  ('notices:edit','notices','edit'),
  ('system:view','system','view'),
  ('system:create','system','create'),
  ('system:edit','system','edit'),
  ('system:delete','system','delete'),
  ('system:manage','system','manage')
on conflict (code) do nothing;

-- Role -> Permission grants (representative set; RLS enforces runtime)
insert into public.role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from public.roles r, public.permissions p
where r.name in ('board','principal')
on conflict do nothing;

-- System admin: system config only (privacy wall — no marks/fees grants)
insert into public.role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from public.roles r, public.permissions p
where r.name = 'system_admin'
  and p.module = 'system'
on conflict do nothing;

-- Teacher: own attendance & examinations
insert into public.role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'own'
from public.roles r, public.permissions p
where r.name = 'teacher'
  and p.module in ('attendance','examinations')
  and p.action in ('view','create','edit')
on conflict do nothing;

-- Student: view own records
insert into public.role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'own'
from public.roles r, public.permissions p
where r.name = 'student'
  and p.module in ('students','attendance','examinations','library','accounts')
  and p.action = 'view'
on conflict do nothing;

-- Parent: view ward's records
insert into public.role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'own'
from public.roles r, public.permissions p
where r.name = 'parent'
  and p.module in ('students','attendance','examinations','accounts')
  and p.action = 'view'
on conflict do nothing;

-- Default system admin auth user (create via Supabase Auth dashboard, then
-- insert profile here linking auth.users.id to this profile)
-- insert into public.users (id, email, first_name, last_name, role, is_active, email_verified)
-- values ('00000000-0000-0000-0000-000000000000', 'admin@college.edu', 'System', 'Administrator', 'system_admin', true, true);
