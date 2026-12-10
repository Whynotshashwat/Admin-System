import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/** Document helpers shared by receipts, payslips and the My Fees page. */

export interface CollegeSettings {
  name: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  upiId: string;
  footer: string;
}

export const COLLEGE_DEFAULTS: CollegeSettings = {
  name: "CollegeSys Institute of Technology",
  address: "Sector 12, Knowledge Park, New Delhi 110001",
  phone: "+91 11 4000 0000",
  email: "accounts@collegesys.edu",
  website: "https://system-manager-508l.onrender.com",
  upiId: "collegesys@upi",
  footer: "This is a computer-generated document. Retain it for your records.",
};

const SETTING_KEYS: Array<[keyof CollegeSettings, string]> = [
  ["name", "college_name"],
  ["address", "college_address"],
  ["phone", "college_phone"],
  ["email", "college_email"],
  ["website", "college_website"],
  ["upiId", "college_upi_id"],
  ["footer", "receipt_footer"],
];

export async function fetchCollegeSettings(): Promise<CollegeSettings> {
  if (!isSupabaseConfigured || !supabase) return COLLEGE_DEFAULTS;

  try {
    const { data, error } = await supabase
      .from("system_settings")
      .select("key, value")
      .in(
        "key",
        SETTING_KEYS.map(([, key]) => key)
      );

    if (error || !data) return COLLEGE_DEFAULTS;

    const map = new Map(data.map((row) => [row.key, row.value]));
    const settings = { ...COLLEGE_DEFAULTS };
    for (const [field, key] of SETTING_KEYS) {
      const value = map.get(key);
      if (value) settings[field] = value;
    }
    return settings;
  } catch {
    // A missing letterhead must never block printing; defaults are safe.
    return COLLEGE_DEFAULTS;
  }
}

export const inr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function under100(n: number): string {
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return [TENS[tens], ONES[ones]].filter(Boolean).join(" ");
}

function under1000(n: number): string {
  if (n < 100) return under100(n);
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [`${ONES[hundreds]} Hundred`, under100(rest)]
    .filter(Boolean)
    .join(" ");
}

function indianWords(n: number): string {
  if (n === 0) return "Zero";
  let rest = n;
  const parts: string[] = [];

  const crore = Math.floor(rest / 10000000);
  rest %= 10000000;
  if (crore) parts.push(`${indianWords(crore)} Crore`);

  const lakh = Math.floor(rest / 100000);
  rest %= 100000;
  if (lakh) parts.push(`${under1000(lakh)} Lakh`);

  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousand) parts.push(`${under1000(thousand)} Thousand`);

  if (rest) parts.push(under1000(rest));

  return parts.join(" ");
}

/** 125430.5 → "One Lakh Twenty Five Thousand Four Hundred Thirty Rupees and Fifty Paise Only" */
export function amountInWords(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.abs(amount) : 0;
  const rupees = Math.floor(safe + 1e-9);
  const paise = Math.round((safe - rupees) * 100);
  const parts = [`${indianWords(rupees)} Rupees`];
  if (paise > 0) parts.push(`and ${indianWords(paise)} Paise`);
  parts.push("Only");
  return `${amount < 0 ? "Minus " : ""}${parts.join(" ")}`;
}

const MODE_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  online: "Online",
  card: "Card",
  cheque: "Cheque",
  dd: "Demand draft",
  demand_draft: "Demand draft",
  bank_transfer: "Bank transfer",
  net_banking: "Net banking",
};

export function paymentModeLabel(mode?: string | null): string {
  const key = String(mode || "").trim().toLowerCase();
  if (!key) return "—";
  return MODE_LABELS[key] || key.replace(/_/g, " ");
}

export function formatDocDate(value?: string | null): string {  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDocDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function money(value: number | string | null | undefined): string {
  return inr(Number(value || 0));
}
