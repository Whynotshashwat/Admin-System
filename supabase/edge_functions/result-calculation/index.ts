import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const { exam_id } = await req.json();

    // 1. Get exam subjects with max marks
    const { data: examSubjects } = await supabaseClient
      .from("exam_subjects")
      .select("id, max_marks")
      .eq("exam_id", exam_id);

    // 2. Get all marks for this exam
    const { data: marks } = await supabaseClient
      .from("marks")
      .select("student_id, exam_subject_id, marks_obtained")
      .in(
        "exam_subject_id",
        examSubjects?.map((es) => es.id) ?? []
      );

    // 3. Group by student and compute SGPA (simplified)
    const studentResults: Record<string, { obtained: number; max: number }> = {};
    marks?.forEach((m) => {
      if (!studentResults[m.student_id]) {
        studentResults[m.student_id] = { obtained: 0, max: 0 };
      }
      const subj = examSubjects?.find((es) => es.id === m.exam_subject_id);
      studentResults[m.student_id].obtained += Number(m.marks_obtained);
      studentResults[m.student_id].max += subj?.max_marks ?? 0;
    });

    // 4. Upsert results
    const results = Object.entries(studentResults).map(([student_id, vals]) => {
      const percentage = vals.max > 0 ? (vals.obtained / vals.max) * 100 : 0;
      const sgpa = Math.round((percentage / 100) * 10) / 10; // simplified 10-point scale
      return {
        student_id,
        exam_id,
        sgpa,
        status: percentage >= 40 ? "passed" : "failed",
        updated_at: new Date().toISOString(),
      };
    });

    const { error } = await supabaseClient.from("results").upsert(results);

    if (error) throw error;

    return new Response(
      JSON.stringify({ success: true, results_processed: results.length }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
