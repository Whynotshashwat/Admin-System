import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VALID_ROLES = [
  "board",
  "principal",
  "vice_principal",
  "dean",
  "registrar",
  "hod",
  "teacher",
  "exam_controller",
  "accounts_officer",
  "cashier",
  "librarian",
  "admin_staff",
  "system_admin",
  "student",
  "parent",
  "alumni",
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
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

  const { data: profile, error: profileLookupError } = await admin
    .from("users")
    .select("role, status, is_active")
    .eq("id", caller.id)
    .maybeSingle();

  if (profileLookupError) {
    return json({ error: profileLookupError.message }, 500);
  }

  const allowedCallers = ["board", "principal", "system_admin"];
  if (
    !profile ||
    !allowedCallers.includes(profile.role) ||
    profile.status !== "active" ||
    profile.is_active !== true
  ) {
    return json(
      {
        error:
          "Only an active board member, principal or system administrator can create users.",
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

  const email = String(payload.email ?? "")
    .trim()
    .toLowerCase();
  const firstName = String(payload.first_name ?? "").trim();
  const lastName = String(payload.last_name ?? "").trim();
  const phone = payload.phone ? String(payload.phone).trim() : null;
  const role = String(payload.role ?? "").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (!firstName) {
    return json({ error: "First name is required." }, 400);
  }
  if (!lastName) {
    return json({ error: "Last name is required." }, 400);
  }
  if (!VALID_ROLES.includes(role)) {
    return json({ error: "Choose a valid role." }, 400);
  }
  if (role === "system_admin" && profile.role !== "system_admin") {
    return json(
      { error: "Only a system administrator can create another system administrator." },
      403
    );
  }

  const { data: existing } = await admin
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    return json({ error: "A user with that email already exists." }, 409);
  }

  const temporaryPassword = generatePassword(14);

  const { data: created, error: createError } = await admin.auth.admin.createUser(
    {
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: {
        first_name: firstName,
        last_name: lastName,
        role,
      },
    }
  );

  if (createError || !created?.user) {
    return json(
      { error: createError?.message ?? "Could not create the auth user." },
      400
    );
  }

  const { error: insertError } = await admin.from("users").insert([
    {
      id: created.user.id,
      email,
      first_name: firstName,
      last_name: lastName,
      phone,
      role,
      is_active: true,
      email_verified: true,
      status: "active",
      created_by: caller.id,
    },
  ]);

  if (insertError) {
    // Roll back the auth user so we never leave an orphaned login.
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ error: insertError.message }, 400);
  }

  await admin.from("admin_actions").insert([
    {
      admin_id: caller.id,
      target_user_id: created.user.id,
      action: "create",
      reason: `Created ${role} account for ${email}`,
    },
  ]);

  return json(
    {
      user: {
        id: created.user.id,
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        phone,
      },
      temporary_password: temporaryPassword,
    },
    201
  );
});
