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

function generatePassword(length = 14): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*";
  const all = upper + lower + digits + symbols;

  const random = (max: number) => {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] % max;
  };

  const chars = [
    upper[random(upper.length)],
    lower[random(lower.length)],
    digits[random(digits.length)],
    symbols[random(symbols.length)],
  ];

  for (let i = chars.length; i < length; i++) {
    chars.push(all[random(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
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

  const allowedCallers = ["board", "principal", "system_admin"];
  if (
    !callerProfile ||
    !allowedCallers.includes(callerProfile.role) ||
    callerProfile.status !== "active" ||
    callerProfile.is_active !== true
  ) {
    return json(
      {
        error:
          "Only an active board member, principal or system administrator can reset passwords.",
      },
      403
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const userId = String(payload.user_id ?? "").trim();
  if (!userId) {
    return json({ error: "Choose a user to reset." }, 400);
  }
  if (userId === caller.id) {
    return json(
      { error: "Use the Settings page to change your own password." },
      400
    );
  }

  const { data: target, error: targetError } = await admin
    .from("users")
    .select("id, email, first_name, last_name, role, status, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (targetError) {
    return json({ error: targetError.message }, 500);
  }
  if (!target) {
    return json({ error: "That user no longer exists." }, 404);
  }
  if (target.status === "terminated" || target.is_active === false) {
    return json(
      { error: "This account is inactive. Reactivate it before resetting the password." },
      400
    );
  }
  if (target.role === "system_admin" && callerProfile.role !== "system_admin") {
    return json(
      {
        error:
          "Only a system administrator can reset another system administrator's password.",
      },
      403
    );
  }

  const temporaryPassword = generatePassword(14);

  const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
    password: temporaryPassword,
    email_confirm: true,
  });

  if (updateError) {
    return json(
      { error: updateError.message ?? "Could not reset the password." },
      400
    );
  }

  await admin.from("admin_actions").insert([
    {
      admin_id: caller.id,
      target_user_id: userId,
      action: "reset_password",
      reason: `Password reset for ${target.email}`,
    },
  ]);

  return json({
    user: {
      id: target.id,
      email: target.email,
      first_name: target.first_name,
      last_name: target.last_name,
      role: target.role,
    },
    temporary_password: temporaryPassword,
  });
});
