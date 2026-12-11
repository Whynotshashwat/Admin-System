import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui";
import { DocumentShell, DocumentStatus } from "@/components/documents/DocumentShell";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  amountInWords,
  fetchCollegeSettings,
  formatDocDate,
  inr,
  money,
  paymentModeLabel,
  COLLEGE_DEFAULTS,
  type CollegeSettings,
} from "@/lib/documents";
import { openProof } from "@/lib/proofs";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const Row = ({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) => (
  <div
    className={`flex items-center justify-between gap-4 px-3 py-2 ${
      strong ? "font-semibold text-slate-900" : "text-slate-700"
    }`}
  >
    <span className="text-sm">{label}</span>
    <span className="font-mono text-sm">{value}</span>
  </div>
);

export const Payslip = () => {
  const { id } = useParams<{ id: string }>();
  const [row, setRow] = useState<any | null>(null);
  const [college, setCollege] = useState<CollegeSettings>(COLLEGE_DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }
    if (!id) {
      setError("No payslip was selected.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [{ data, error: queryError }, settings] = await Promise.all([
        supabase
          .from("payroll")
          .select(
            "*, staff(id, employee_id, designation, staff_type, users(first_name, last_name, email), departments(name))"
          )
          .eq("id", id)
          .maybeSingle(),
        fetchCollegeSettings(),
      ]);

      if (queryError) throw queryError;
      if (!data) {
        setError(
          "This payslip was not found, or it does not belong to your account."
        );
      } else {
        setRow(data);
      }
      setCollege(settings);
    } catch (err: any) {
      setError(err?.message || "Could not load the payslip.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    document.title = "Payslip · CollegeSys";
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-200">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-slate-300 border-t-slate-900"
          role="status"
          aria-label="Loading payslip"
        />
      </div>
    );
  }

  if (error || !row) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-200 px-4">
        <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-6 text-center shadow-lg">
          <h1 className="font-display text-lg font-semibold text-slate-900">
            Payslip unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error || "This payslip could not be loaded."}
          </p>
          <Button className="mt-5" onClick={() => window.history.back()}>
            Go back
          </Button>
        </div>
      </div>
    );
  }

  const staffRow = Array.isArray(row.staff) ? row.staff[0] : row.staff;
  const user = Array.isArray(staffRow?.users)
    ? staffRow.users[0]
    : staffRow?.users;
  const department = Array.isArray(staffRow?.departments)
    ? staffRow.departments[0]
    : staffRow?.departments;
  const name =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    staffRow?.employee_id ||
    "Staff member";
  const period = `${MONTHS[(row.month || 1) - 1]} ${row.year}`;

  const earnings = [
    { label: "Basic salary", value: Number(row.basic || 0) },
    { label: "Dearness allowance", value: Number(row.da || 0) },
    { label: "House rent allowance", value: Number(row.hra || 0) },
  ].filter((item) => item.value !== 0);

  const deductions = [
    { label: "Provident fund", value: Number(row.pf || 0) },
    { label: "ESI", value: Number(row.esi || 0) },
    { label: "TDS", value: Number(row.tds || 0) },
    { label: "Other deductions", value: Number(row.other_deductions || 0) },
  ].filter((item) => item.value !== 0);

  const gross = earnings.reduce((sum, item) => sum + item.value, 0);
  const totalDeductions = deductions.reduce((sum, item) => sum + item.value, 0);
  const net = Number(row.net_pay || gross - totalDeductions);
  const statusTone =
    row.status === "paid"
      ? "paid"
      : row.status === "approved"
        ? "neutral"
        : "pending";

  return (
    <DocumentShell
      backTo="/staff"
      backLabel="Back to staff"
      documentLabel="Payslip"
      documentNo={`${row.year}-${String(row.month).padStart(2, "0")}-${staffRow?.employee_id || "—"}`}
      college={college}
      status={
        <DocumentStatus
          status={String(row.status || "draft")}
          tone={statusTone as "paid" | "pending" | "neutral"}
        />
      }
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-300 p-4">
          <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
            Employee
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-slate-900">
            {name}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            {staffRow?.employee_id || "—"}
            {department?.name ? ` · ${department.name}` : ""}
          </p>
          {staffRow?.designation && (
            <p className="text-xs text-slate-500">{staffRow.designation}</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-300 p-4">
          <div>
            <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
              Pay period
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-900">{period}</p>
          </div>
          <div>
            <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
              Paid on
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-900">
              {row.paid_at ? formatDocDate(row.paid_at) : "—"}
            </p>
          </div>
          <div>
            <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
              Payment mode
            </p>
            <p className="mt-0.5 text-sm font-medium capitalize text-slate-900">
              {row.payment_mode ? paymentModeLabel(row.payment_mode) : "—"}
            </p>
          </div>
          <div>
            <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
              Reference
            </p>
            <p className="mt-0.5 break-all font-mono text-xs text-slate-900">
              {row.payment_reference || "—"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <section className="rounded-lg border border-slate-300" aria-label="Earnings">
          <h2 className="border-b border-slate-200 bg-slate-100 px-3 py-2 text-2xs font-semibold uppercase tracking-widest text-slate-600">
            Earnings
          </h2>
          <div className="divide-y divide-slate-100 py-1">
            {earnings.length === 0 ? (
              <p className="px-3 py-3 text-sm text-slate-500">
                No earnings recorded.
              </p>
            ) : (
              earnings.map((item) => (
                <Row key={item.label} label={item.label} value={money(item.value)} />
              ))
            )}
          </div>
          <div className="border-t border-slate-300 bg-slate-50 px-1 py-1">
            <Row label="Gross earnings" value={money(gross)} strong />
          </div>
        </section>

        <section
          className="rounded-lg border border-slate-300"
          aria-label="Deductions"
        >
          <h2 className="border-b border-slate-200 bg-slate-100 px-3 py-2 text-2xs font-semibold uppercase tracking-widest text-slate-600">
            Deductions
          </h2>
          <div className="divide-y divide-slate-100 py-1">
            {deductions.length === 0 ? (
              <p className="px-3 py-3 text-sm text-slate-500">
                No deductions recorded.
              </p>
            ) : (
              deductions.map((item) => (
                <Row key={item.label} label={item.label} value={money(item.value)} />
              ))
            )}
          </div>
          <div className="border-t border-slate-300 bg-slate-50 px-1 py-1">
            <Row label="Total deductions" value={money(totalDeductions)} strong />
          </div>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-slate-900 px-4 py-3">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
            Net pay
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900">{inr(net)}</p>
          <p className="mt-0.5 text-xs italic text-slate-600">
            {amountInWords(net)}
          </p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p>{period}</p>
          <p>{staffRow?.employee_id || ""}</p>
        </div>
      </div>

      {row.payment_notes && (
        <p className="mt-4 rounded border border-slate-200 px-3 py-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-700">Note: </span>
          {row.payment_notes}
        </p>
      )}

      {row.proof_path && (
        <div className="no-print mt-4">
          <Button
            variant="outline"
            className="!border-slate-400 !bg-white !text-slate-800 hover:!bg-slate-100"
            onClick={async () => {
              setProofError(null);
              try {
                await openProof(row.proof_path);
              } catch (err: any) {
                setProofError(err?.message || "Could not open the proof.");
              }
            }}
          >
            <Paperclip className="h-4 w-4" aria-hidden="true" />
            View payment proof
          </Button>
          {proofError && (
            <p className="mt-2 text-xs text-red-700" role="alert">
              {proofError}
            </p>
          )}
        </div>
      )}

      <div className="doc-break-avoid mt-12 flex items-end justify-between gap-6">
        <p className="max-w-xs text-2xs leading-relaxed text-slate-500">
          This payslip is system generated for the period shown. Salary
          deductions are applied as recorded by the payroll office.
        </p>
        <div className="text-center">
          <p className="mb-10 text-2xs uppercase tracking-widest text-slate-500">
            For {college.name}
          </p>
          <p className="border-t border-slate-400 px-6 pt-1 text-xs font-medium text-slate-700">
            Authorised Signatory
          </p>
        </div>
      </div>
    </DocumentShell>
  );
};

export default Payslip;
