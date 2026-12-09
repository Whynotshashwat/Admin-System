import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

const ACADEMIC_YEAR = "2026-27";

function randomIndex(max: number) {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] % max;
}

function generatePassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*";
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    symbols[randomIndex(symbols.length)],
  ];

  for (let i = chars.length; i < 14; i++) {
    chars.push(all[randomIndex(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

type AccountKind = "admin" | "hod" | "teacher" | "student" | "parent" | "alumni";

type DemoSpec = {
  key: string;
  email: string;
  role: string;
  first_name: string;
  last_name: string;
  label: string;
  group_name: string;
  department_code?: string;
  kind: AccountKind;
  sort_order: number;
};

const ADMIN_ACCOUNTS: Omit<DemoSpec, "kind" | "group_name" | "sort_order">[] = [
  {
    key: "sysadmin",
    email: "sysadmin@demo.college",
    role: "system_admin",
    first_name: "System",
    last_name: "Administrator",
    label: "System Administrator",
  },
  {
    key: "board",
    email: "board@demo.college",
    role: "board",
    first_name: "Board",
    last_name: "Member",
    label: "Board Member",
  },
  {
    key: "principal",
    email: "principal@demo.college",
    role: "principal",
    first_name: "College",
    last_name: "Principal",
    label: "Principal",
  },
  {
    key: "vice_principal",
    email: "vice.principal@demo.college",
    role: "vice_principal",
    first_name: "Vice",
    last_name: "Principal",
    label: "Vice Principal",
  },
  {
    key: "dean",
    email: "dean@demo.college",
    role: "dean",
    first_name: "Academic",
    last_name: "Dean",
    label: "Dean",
  },
  {
    key: "registrar",
    email: "registrar@demo.college",
    role: "registrar",
    first_name: "College",
    last_name: "Registrar",
    label: "Registrar",
  },
  {
    key: "exam_controller",
    email: "exam.controller@demo.college",
    role: "exam_controller",
    first_name: "Exam",
    last_name: "Controller",
    label: "Exam Controller",
  },
  {
    key: "accounts_officer",
    email: "accounts@demo.college",
    role: "accounts_officer",
    first_name: "Accounts",
    last_name: "Officer",
    label: "Accounts Officer",
  },
  {
    key: "cashier",
    email: "cashier@demo.college",
    role: "cashier",
    first_name: "Fees",
    last_name: "Cashier",
    label: "Cashier",
  },
  {
    key: "librarian",
    email: "librarian@demo.college",
    role: "librarian",
    first_name: "College",
    last_name: "Librarian",
    label: "Librarian",
  },
  {
    key: "admin_staff",
    email: "admin.staff@demo.college",
    role: "admin_staff",
    first_name: "Admin",
    last_name: "Staff",
    label: "Admin Staff",
  },
];

const DEPARTMENTS = [
  { code: "CSE", name: "Computer Science & Engineering" },
  { code: "ECE", name: "Electronics & Communication" },
  { code: "ME", name: "Mechanical Engineering" },
  { code: "CE", name: "Civil Engineering" },
  { code: "MBA", name: "Business Administration" },
];

function buildSpecs(): DemoSpec[] {
  const specs: DemoSpec[] = ADMIN_ACCOUNTS.map((account, index) => ({
    ...account,
    group_name: "Administration",
    kind: "admin",
    sort_order: 10 + index,
  }));

  DEPARTMENTS.forEach((department, index) => {
    const base = 100 + index * 10;
    const slug = department.code.toLowerCase();
    specs.push(
      {
        key: `hod_${slug}`,
        email: `hod.${slug}@demo.college`,
        role: "hod",
        first_name: "Head",
        last_name: department.code,
        label: `HOD — ${department.code}`,
        group_name: "Departments",
        department_code: department.code,
        kind: "hod",
        sort_order: base,
      },
      {
        key: `teacher_${slug}`,
        email: `teacher.${slug}@demo.college`,
        role: "teacher",
        first_name: "Faculty",
        last_name: department.code,
        label: `Teacher — ${department.code}`,
        group_name: "Departments",
        department_code: department.code,
        kind: "teacher",
        sort_order: base + 1,
      },
      {
        key: `student_${slug}`,
        email: `student.${slug}@demo.college`,
        role: "student",
        first_name: "Student",
        last_name: department.code,
        label: `Student — ${department.code}`,
        group_name: "Departments",
        department_code: department.code,
        kind: "student",
        sort_order: base + 2,
      }
    );
  });

  specs.push(
    {
      key: "parent",
      email: "parent@demo.college",
      role: "parent",
      first_name: "Demo",
      last_name: "Parent",
      label: "Parent — CSE student",
      group_name: "Community",
      department_code: "CSE",
      kind: "parent",
      sort_order: 300,
    },
    {
      key: "alumni",
      email: "alumni@demo.college",
      role: "alumni",
      first_name: "Demo",
      last_name: "Alumni",
      label: "Alumni",
      group_name: "Community",
      kind: "alumni",
      sort_order: 301,
    }
  );

  return specs;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

  if (!supabaseUrl || !serviceKey || !anonKey) {
    return json(
      { error: "Function is missing Supabase environment variables." },
      500
    );
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) {
    return json({ error: "Missing authorization header." }, 401);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const {
    data: { user: caller },
    error: authError,
  } = await callerClient.auth.getUser();

  if (authError || !caller) {
    return json(
      { error: "Your session is invalid. Please sign in again." },
      401
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: callerProfile, error: profileLookupError } = await admin
    .from("users")
    .select("role, status, is_active")
    .eq("id", caller.id)
    .maybeSingle();

  if (profileLookupError) {
    return json({ error: profileLookupError.message }, 500);
  }

  if (
    !callerProfile ||
    callerProfile.role !== "system_admin" ||
    callerProfile.status !== "active" ||
    callerProfile.is_active === false
  ) {
    return json(
      { error: "Only an active system administrator can seed demo accounts." },
      403
    );
  }

  const { error: demoTableError } = await admin
    .from("demo_accounts")
    .select("id")
    .limit(1);

  if (demoTableError) {
    return json(
      {
        error:
          "The demo_accounts table is missing. Run supabase/phase3_demo_accounts.sql first.",
      },
      500
    );
  }

  const specs = buildSpecs();
  const accounts: Record<string, unknown>[] = [];
  const errors: string[] = [];

  const findAuthUserByEmail = async (email: string) => {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await admin.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (error) throw error;
      const match = data.users.find(
        (user) => user.email?.toLowerCase() === email.toLowerCase()
      );
      if (match) return match;
      if (data.users.length < 1000) break;
    }
    return null;
  };

  const reference = new Map<
    string,
    {
      departmentId: string;
      branchId: string;
      semesterId: string;
      classId: string;
      subjectId: string;
    }
  >();
  const staffIds = new Map<string, string>();
  const studentIds = new Map<string, string>();

  for (const department of DEPARTMENTS) {
    const { data: dept, error: deptError } = await admin
      .from("departments")
      .select("id")
      .eq("code", department.code)
      .maybeSingle();
    if (deptError || !dept) {
      errors.push(`${department.code}: department not found`);
      continue;
    }

    const { data: course } = await admin
      .from("courses")
      .select("id")
      .eq("department_id", dept.id)
      .limit(1)
      .maybeSingle();
    if (!course) {
      errors.push(`${department.code}: course not found`);
      continue;
    }

    const { data: branch } = await admin
      .from("branches")
      .select("id")
      .eq("course_id", course.id)
      .limit(1)
      .maybeSingle();
    if (!branch) {
      errors.push(`${department.code}: branch not found`);
      continue;
    }

    const { data: semester } = await admin
      .from("semesters")
      .select("id")
      .eq("branch_id", branch.id)
      .eq("number", 1)
      .maybeSingle();
    if (!semester) {
      errors.push(`${department.code}: semester 1 not found`);
      continue;
    }

    let { data: classRow } = await admin
      .from("classes")
      .select("id")
      .eq("semester_id", semester.id)
      .limit(1)
      .maybeSingle();

    if (!classRow) {
      const { data: createdClass, error: classError } = await admin
        .from("classes")
        .insert([
          {
            name: "A",
            semester_id: semester.id,
            academic_year: ACADEMIC_YEAR,
            capacity: 60,
            is_active: true,
          },
        ])
        .select("id")
        .single();
      if (classError || !createdClass) {
        errors.push(`${department.code}: could not create class`);
        continue;
      }
      classRow = createdClass;
    }

    let { data: subject } = await admin
      .from("subjects")
      .select("id")
      .eq("department_id", dept.id)
      .eq("semester_id", semester.id)
      .limit(1)
      .maybeSingle();

    if (!subject) {
      const { data: createdSubject, error: subjectError } = await admin
        .from("subjects")
        .insert([
          {
            name: `${department.name} Core`,
            code: `DEMO-${department.code}`,
            credits: 3,
            hours_per_week: 3,
            semester_id: semester.id,
            department_id: dept.id,
            subject_type: "core",
            is_active: true,
          },
        ])
        .select("id")
        .single();
      if (subjectError || !createdSubject) {
        errors.push(`${department.code}: could not create subject`);
        continue;
      }
      subject = createdSubject;
    }

    reference.set(department.code, {
      departmentId: dept.id,
      branchId: branch.id,
      semesterId: semester.id,
      classId: classRow.id,
      subjectId: subject.id,
    });
  }

  for (const spec of specs) {
    try {
      const password = generatePassword();
      let userId: string | undefined;

      const { data: created, error: createError } =
        await admin.auth.admin.createUser({
          email: spec.email,
          password,
          email_confirm: true,
          user_metadata: {
            first_name: spec.first_name,
            last_name: spec.last_name,
            role: spec.role,
          },
        });

      if (created?.user) {
        userId = created.user.id;
      } else {
        const existing = await findAuthUserByEmail(spec.email);
        if (!existing) {
          throw new Error(createError?.message ?? "Could not create auth user");
        }
        userId = existing.id;
        const { error: updateError } = await admin.auth.admin.updateUserById(
          userId,
          { password, email_confirm: true }
        );
        if (updateError) throw updateError;
      }

      const { error: profileError } = await admin.from("users").upsert(
        {
          id: userId,
          email: spec.email,
          first_name: spec.first_name,
          last_name: spec.last_name,
          role: spec.role,
          status: "active",
          is_active: true,
          email_verified: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
      if (profileError) throw profileError;

      const { error: demoError } = await admin.from("demo_accounts").upsert(
        {
          email: spec.email,
          password,
          role: spec.role,
          department_code: spec.department_code ?? null,
          label: spec.label,
          group_name: spec.group_name,
          sort_order: spec.sort_order,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "email" }
      );
      if (demoError) throw demoError;

      if (
        spec.department_code &&
        (spec.kind === "hod" || spec.kind === "teacher")
      ) {
        const ref = reference.get(spec.department_code);
        if (!ref) throw new Error("Department reference data is missing");

        const employeeId = `DEMO-${spec.department_code}-${spec.kind.toUpperCase()}`;
        const { data: staffRow, error: staffError } = await admin
          .from("staff")
          .upsert(
            {
              user_id: userId,
              employee_id: employeeId,
              department_id: ref.departmentId,
              designation:
                spec.kind === "hod" ? "Head of Department" : "Assistant Professor",
              staff_type: "teaching",
              qualification: "Ph.D.",
              experience_years: spec.kind === "hod" ? 14 : 7,
              date_of_joining: "2020-06-01",
              basic_salary: spec.kind === "hod" ? 120000 : 85000,
              is_active: true,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "employee_id" }
          )
          .select("id")
          .single();
        if (staffError || !staffRow) {
          throw new Error(staffError?.message ?? "Could not upsert staff record");
        }
        staffIds.set(spec.department_code, staffRow.id);

        if (spec.kind === "hod") {
          await admin
            .from("departments")
            .update({ head_id: staffRow.id })
            .eq("id", ref.departmentId);
        }
      }

      if (spec.department_code && spec.kind === "student") {
        const ref = reference.get(spec.department_code);
        if (!ref) throw new Error("Department reference data is missing");

        const enrollmentNo = `DEMO-${spec.department_code}-001`;
        const { data: studentRow, error: studentError } = await admin
          .from("students")
          .upsert(
            {
              user_id: userId,
              enrollment_no: enrollmentNo,
              admission_no: `ADM-${enrollmentNo}`,
              roll_no: `${spec.department_code}-01`,
              first_name: spec.first_name,
              last_name: spec.last_name,
              email: spec.email,
              branch_id: ref.branchId,
              semester_id: ref.semesterId,
              class_id: ref.classId,
              admission_date: "2026-07-01",
              status: "active",
              updated_at: new Date().toISOString(),
            },
            { onConflict: "enrollment_no" }
          )
          .select("id")
          .single();
        if (studentError || !studentRow) {
          throw new Error(
            studentError?.message ?? "Could not upsert student record"
          );
        }
        studentIds.set(spec.department_code, studentRow.id);
      }

      accounts.push({
        email: spec.email,
        role: spec.role,
        label: spec.label,
        department_code: spec.department_code ?? null,
        group_name: spec.group_name,
      });
    } catch (error) {
      errors.push(
        `${spec.email}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  const teacherFor = (code: string) => staffIds.get(code);

  for (const department of DEPARTMENTS) {
    const studentId = studentIds.get(department.code);
    const ref = reference.get(department.code);
    const teacherId = teacherFor(department.code);
    if (!studentId || !ref || !teacherId) continue;

    const { data: classSubject, error: classSubjectError } = await admin
      .from("class_subjects")
      .upsert(
        {
          class_id: ref.classId,
          subject_id: ref.subjectId,
          teacher_id: teacherId,
          academic_year: ACADEMIC_YEAR,
          is_active: true,
        },
        { onConflict: "class_id,subject_id,academic_year" }
      )
      .select("id")
      .single();

    if (classSubjectError || !classSubject) {
      errors.push(
        `${department.code}: could not create class subject (${classSubjectError?.message})`
      );
      continue;
    }

    const paidAmounts: Record<string, number> = {
      CSE: 120000,
      ECE: 60000,
      ME: 0,
      CE: 90000,
      MBA: 30000,
    };
    const paid = paidAmounts[department.code] ?? 0;
    const { data: existingFee } = await admin
      .from("fees")
      .select("id")
      .eq("student_id", studentId)
      .eq("fee_type", "Tuition")
      .eq("academic_year", ACADEMIC_YEAR)
      .maybeSingle();

    if (!existingFee) {
      const { error: feeError } = await admin.from("fees").insert([
        {
          student_id: studentId,
          fee_type: "Tuition",
          amount: 120000,
          paid_amount: paid,
          due_date: "2026-12-31",
          status: paid >= 120000 ? "paid" : paid > 0 ? "partial" : "pending",
          academic_year: ACADEMIC_YEAR,
          semester_number: 1,
        },
      ]);
      if (feeError) errors.push(`${department.code}: fee seed failed`);
    }

    const today = new Date();
    let inserted = 0;
    for (let offset = 0; offset < 20 && inserted < 10; offset++) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      const date = day.toISOString().slice(0, 10);
      const status = inserted % 5 === 4 ? "absent" : "present";
      const { error: attendanceError } = await admin
        .from("student_attendance")
        .upsert(
          {
            student_id: studentId,
            class_subject_id: classSubject.id,
            date,
            status,
            marked_by: teacherId,
          },
          { onConflict: "student_id,class_subject_id,date" }
        );
      if (attendanceError) {
        errors.push(`${department.code}: attendance seed failed`);
        break;
      }
      inserted++;
    }
  }

  const parentSpec = specs.find((spec) => spec.kind === "parent");
  const cseStudentId = studentIds.get("CSE");
  if (parentSpec && cseStudentId) {
    const { data: parentAuth } = await admin
      .from("users")
      .select("id")
      .eq("email", parentSpec.email)
      .maybeSingle();
    if (parentAuth) {
      const { error: parentLinkError } = await admin
        .from("student_parent")
        .upsert(
          {
            student_id: cseStudentId,
            parent_user_id: parentAuth.id,
            relationship: "father",
            is_primary: true,
          },
          { onConflict: "student_id,parent_user_id" }
        );
      if (parentLinkError) {
        errors.push(`parent: could not link to the CSE student (${parentLinkError.message})`);
      }
    }
  }

  return json({
    accounts,
    seeded: accounts.length,
    expected: specs.length,
    errors,
  });
});
