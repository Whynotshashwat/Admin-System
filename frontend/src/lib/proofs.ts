import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/** Private payment-proof storage (screenshots, UPI confirmations, PDFs). */

export const PROOF_BUCKET = "payment-proofs";
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PROOF_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

export function validateProof(file: File): string | null {
  if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
    return "Attach a JPG, PNG or PDF file.";
  }
  if (file.size > MAX_PROOF_BYTES) {
    return "The file is larger than 5 MB. Compress it and try again.";
  }
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  return null;
}

/**
 * Uploads into the caller's own folder. Storage RLS enforces that folder,
 * plus the bucket's MIME and size limits, so this cannot be bypassed by
 * editing the form.
 */
export async function uploadProof(file: File, userId: string): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }

  const problem = validateProof(file);
  if (problem) throw new Error(problem);

  const extension =
    EXTENSIONS[file.type] ||
    (file.name.split(".").pop() || "bin").toLowerCase().slice(0, 5);

  const path = `${userId}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage.from(PROOF_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(
      /bucket/i.test(error.message)
        ? "Proof storage is not set up yet. Run the Phase 5 SQL patch."
        : error.message
    );
  }

  return path;
}

export async function signedProofUrl(
  path: string,
  expiresInSeconds = 300
): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase.storage
    .from(PROOF_BUCKET)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(
      error?.message || "Could not open this proof. You may not have access."
    );
  }

  return data.signedUrl;
}

export async function openProof(path?: string | null) {
  if (!path) {
    throw new Error("No proof was attached.");
  }

  // Open the tab while the user gesture is still active, then resolve the
  // short-lived signed URL into it. A late window.open would be popup-blocked.
  const popup = window.open("about:blank", "_blank");
  if (popup) {
    popup.opener = null;
    popup.document.title = "Loading payment proof…";
  }

  try {
    const url = await signedProofUrl(path);
    if (popup && !popup.closed) {
      popup.location.replace(url);
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    popup?.close();
    throw error;
  }
}

export const fileSizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
