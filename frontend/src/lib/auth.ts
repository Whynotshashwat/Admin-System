import { supabase } from "./supabase";
import type { User, Role } from "@/types";

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function fetchProfile(userId: string): Promise<User | null> {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !data) return null;
  return data as unknown as User;
}

export function onAuthStateChange(callback: (user: any) => void) {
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
