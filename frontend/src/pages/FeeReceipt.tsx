import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { DocumentShell, DocumentStatus } from "@/components/documents/DocumentShell";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  amountInWords,
  fetchCollegeSettings,
  formatDocDate,
  formatDocDateTime,
  inr,
  money,
  paymentModeLabel,
  COLLEGE_DEFAULTS,
  type CollegeSettings,
} from "@/lib/documents";
import { openProof } from "@/lib/proofs";

const Detail = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
      {label}
    </dt>
    <dd className="mt-0.5 text-sm font-medium text-slate-900">{value}</dd>
  </div>
);

export const FeeReceipt = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [payment, setPayment] = useState<any | null>(null);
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
      setError("No receipt was selected.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [{ data, error: queryError }, settings] = await Promise.all([
        supabase
          .from("fee_payments")
          .select(
            "*, fees(id, fee_type, amount, paid_amount, academic_year, semester_number, due_date, students(id, enrollment_no, first_name, last_name, branch_id, branches(name)))"
          )
          .eq("id", id)
          .maybeSingle(),
        fetchCollegeSettings(),
      ]);

      if (queryError) throw queryError;
      if (!data) {
        setError(
          "This receipt was not found, or it does not belong to your account."
        );
      } else {
        setPayment(data);
      }
      setCollege(settings);
    } catch (err: any) {
      setError(err?.message || "Could not load the receipt.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    document.title = "Fee Receipt · CollegeSys";
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-200">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-slate-300 border-t-slate-900"
          role="status"
          aria-label="Loading receipt"
        />
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-200 px-4">
        <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-6 text-center shadow-lg">
          <h1 className="font-display text-lg font-semibold text-slate-900">
            Receipt unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error || "This receipt could not be loaded."}
          </p>
          <Button className="mt-5" onClick={() => window.history.back()}>
            Go back
          </Button>
        </div>
      </div>
    );
  }

  const snapshot = payment.receipt_snapshot || {};
  const student = payment.fees?.students;
  const studentName =
    snapshot.student_name ||
    [student?.first_name, student?.last_name].filter(Boolean).join(" ") ||
    "Student";
  const enrollment = snapshot.enrollment_no || student?.enrollment_no || "—";
  const branch = snapshot.branch || student?.branches?.name || "—";
  const feeType = snapshot.fee_type || payment.fees?.fee_type || "Fee payment";
  const academicYear =
    snapshot.academic_year || payment.fees?.academic_year || "—";
  const semester = snapshot.semester_number ?? payment.fees?.semester_number;
  const receivedBy = snapshot.received_by || "Accounts Office";
  const paidOn = snapshot.paid_on || payment.payment_date || payment.created_at;
  const amount = Number(payment.amount || 0);

  const role = user?.role;
  const backTo =
    role === "student" || role === "parent"
      ? "/my-fees"
      : role === "teacher" ||
          role === "hod" ||
          role === "dean" ||
          role === "exam_controller" ||
          role === "librarian" ||
          role === "admin_staff"
        ? "/dashboard"
        : "/accounts";
  const backLabel =
    backTo === "/my-fees"
      ? "Back to my fees"
      : backTo === "/accounts"
        ? "Back to accounts"
        : "Back to dashboard";

  return (
    <DocumentShell
      backTo={backTo}
      backLabel={backLabel}
      documentLabel="Fee Receipt"
      documentNo={payment.receipt_no || "—"}
      college={college}
      status={<DocumentStatus status="Paid" tone="paid" />}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-300 p-4">
          <p className="text-2xs font-semibold uppercase tracking-widest text-slate-500">
            Received with thanks from
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-slate-900">
            {studentName}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            {enrollment}
            {branch !== "—" ? ` · ${branch}` : ""}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-300 p-4">
          <Detail label="Receipt date" value={formatDocDate(paidOn)} />
          <Detail label="Payment mode" value={paymentModeLabel(payment.payment_mode)} />
          <Detail label="Academic year" value={academicYear} />
          <Detail
            label="Semester"
            value={semester ? String(semester) : "—"}
          />
        </dl>
      </div>

      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-y bg-slate-100 text-left text-2xs uppercase tracking-widest text-slate-600">
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Particulars
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-slate-200">
            <td className="px-3 py-3">
              <p className="font-medium text-slate-900">{feeType}</p>
              <p className="text-xs text-slate-500">
                {academicYear}
                {semester ? ` · Semester ${semester}` : ""}
              </p>
            </td>
            <td className="px-3 py-3 text-right font-mono text-sm text-slate-900">
              {money(amount)}
            </td>
          </tr>
          <tr>
            <td className="px-3 py-3 text-right font-semibold text-slate-900">
              Total paid
            </td>
            <td className="border-t-2 border-slate-900 px-3 py-3 text-right font-mono text-base font-bold text-slate-900">
              {money(amount)}
            </td>
          </tr>
        </tbody>
      </table>

      <p className="mt-3 rounded bg-slate-50 px-3 py-2 text-xs italic text-slate-600">
        Amount in words: {amountInWords(amount)}
      </p>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <Detail
          label="Transaction / UTR"
          value={payment.transaction_id || "Not provided"}
        />
        <Detail label="Payer UPI ID" value={payment.payer_upi_id || "Not provided"} />
        <Detail label="Received by" value={receivedBy} />
        <Detail label="Recorded on" value={formatDocDateTime(payment.created_at)} />
      </dl>

      {payment.notes && (
        <p className="mt-4 rounded border border-slate-200 px-3 py-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-700">Note: </span>
          {payment.notes}
        </p>
      )}

      {payment.proof_path && (
        <div className="no-print mt-4">
          <Button
            variant="outline"
            className="!border-slate-400 !bg-white !text-slate-800 hover:!bg-slate-100"
            onClick={async () => {
              setProofError(null);
              try {
                await openProof(payment.proof_path);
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
        <div className="text-xs text-slate-500">
          <p>Total in figures</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-900">
            {inr(amount)}
          </p>
          <p className="mt-2 max-w-xs text-2xs leading-relaxed">
            This receipt is issued against the fee record above. Please quote
            the receipt number in all correspondence.
          </p>
        </div>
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

export default FeeReceipt;
