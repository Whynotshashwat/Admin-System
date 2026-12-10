/** Turn PostgREST "function not found" errors into an actionable message. */
export function friendlyRpcError(error: any, fallback: string): string {
  const message = error?.message || fallback;

  if (
    error?.code === "PGRST202" ||
    /could not find the function|schema cache/i.test(message)
  ) {
    return "This action needs the Phase 5 SQL patch. Run supabase/phase5_receipts_proofs.sql in the Supabase SQL Editor, then try again.";
  }

  return message;
}
