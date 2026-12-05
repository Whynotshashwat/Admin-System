import { supabase, isSupabaseConfigured } from "./supabase";
import type { User, Role } from "@/types";

export async function signIn(email: string, password: string) {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render environment variables."
    );
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getUser() {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function fetchProfile(userId: string): Promise<User | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !data) return null;
  return data as unknown as User;
}

export function onAuthStateChange(callback: (user: any) => void) {
  if (!isSupabaseConfigured) {
    return { data: { subscription: { unsubscribe: () => {} } } };
  }
  return supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
}

export const ACADEMIC_ROLES: Role[] = [
  "dean",
  "hod",
  "teacher",
  "exam_controller",
  "vice_principal",
];

export const FINANCE_ROLES: Role[] = ["accounts_officer", "cashier"];

export const STUDENT_ROLES: Role[] = ["student", "parent", "alumni"];

export const FULL_ACCESS_ROLES: Role[] = ["board", "principal"];

export const SYSTEM_ROLES: Role[] = ["system_admin"];

export function hasAnyRole(
  role: string | null | undefined,
  targets: Role[]
): boolean {
  return !!role && targets.includes(role as Role);
}
