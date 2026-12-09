import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Role } from "@/types";

export type DemoAccount = {
  email: string;
  password: string;
  role: Role;
  department_code: string | null;
  label: string;
  group_name: string;
  sort_order: number;
};

/**
 * The public demo directory is intentionally opt-in. Set VITE_DEMO_MODE=true
 * for presentation builds, then drop the table and flag before production.
 */
export const demoModeEnabled = import.meta.env.VITE_DEMO_MODE === "true";

export async function fetchDemoAccounts(): Promise<DemoAccount[]> {
  if (!demoModeEnabled || !isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from("demo_accounts")
    .select(
      "email, password, role, department_code, label, group_name, sort_order"
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as DemoAccount[]).map((account) => ({
    ...account,
    department_code: account.department_code ?? null,
  }));
}
