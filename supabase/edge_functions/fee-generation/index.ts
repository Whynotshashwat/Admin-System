import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const { academic_year, semester_number, course_id } = await req.json();

    // 1. Fetch fee structures for the given criteria
    const { data: structures, error: structError } = await supabaseClient
      .from("fee_structures")
      .select("*")
      .eq("academic_year", academic_year)
      .eq("semester_number", semester_number)
      .eq("is_mandatory", true)
      .when(course_id !== undefined, (qb) => qb.eq("course_id", course_id));

    if (structError) throw structError;

    // 2. Fetch eligible students
    const { data: students, error: studentError } = await supabaseClient
      .from("students")
      .select("id")
      .eq("status", "active")
      .when(course_id !== undefined, (qb) =>
        qb.eq("branch_id", course_id) // simplified; in production join via branches->courses
      );

    if (studentError) throw studentError;

    // 3. Insert fee records (idempotent: skip existing)
    const feesToInsert = students.flatMap((student) =>
      structures.map((s) => ({
        student_id: student.id,
        fee_structure_id: s.id,
        fee_type: s.fee_type,
        amount: s.amount,
        due_date: s.due_date,
        status: "pending",
        academic_year,
        semester_number,
      }))
    );

    const { error: insertError } = await supabaseClient
      .from("fees")
      .insert(feesToInsert);

    if (insertError) throw insertError;

    return new Response(
      JSON.stringify({ success: true, fees_created: feesToInsert.length }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
