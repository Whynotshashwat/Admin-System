import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const { staff_id, month, year } = await req.json();

    // Fetch staff salary scale / basic
    const { data: staff } = await supabaseClient
      .from("staff")
      .select("id, salary_scale")
      .eq("id", staff_id)
      .single();

    // Simple payroll computation (production: use configurable rules)
    const basic = Number(staff?.salary_scale?.replace(/[^\d.]/g, "")) ?? 30000;
    const da = basic * 0.10;
    const hra = basic * 0.20;
    const pf = basic * 0.12;
    const esi = basic * 0.0075;
    const tds = basic * 0.05;
    const other = 0;
    const net_pay = basic + da + hra - pf - esi - tds - other;

    const { error } = await supabaseClient.from("payroll").upsert({
      staff_id,
      month,
      year,
      basic,
      da,
      hra,
      pf,
      esi,
      tds,
      other_deductions: other,
      net_pay,
      status: "draft",
      updated_at: new Date().toISOString(),
    });

    if (error) throw error;

    return new Response(
      JSON.stringify({ success: true, net_pay }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
