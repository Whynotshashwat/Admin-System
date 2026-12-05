import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    // Find students with attendance below threshold (e.g., 75%)
    const { data: deficient, error } = await supabaseClient.rpc(
      "get_attendance_defaulters"
    );

    if (error) throw error;

    // In production: send SMS/Email via Supabase Edge Function + Twilio/SendGrid
    // Here we just log and insert audit records
    const { error: auditError } = await supabaseClient.from("audit_logs").insert(
      deficient?.map((d) => ({
        user_id: d.student_id,
        action: "attendance_alert",
        entity_type: "student_attendance",
        entity_id: d.student_id,
        new_values: { attendance_pct: d.attendance_pct, alert: "below_threshold" },
      })) ?? []
    );

    if (auditError) throw auditError;

    return new Response(
      JSON.stringify({ success: true, alerts_sent: deficient?.length ?? 0 }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
