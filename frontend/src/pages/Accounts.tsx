import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle,
  CreditCard,
  Edit,
  Eye,
  FileText,
  Paperclip,
  Plus,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole, FINANCE_ROLES } from "@/lib/auth";
import { formatDocDate, paymentModeLabel } from "@/lib/documents";
import { openProof, uploadProof } from "@/lib/proofs";
import { friendlyRpcError } from "@/lib/rpc";

type Tab = "fees" | "payments" | "proofs";

const TODAY = new Date().toISOString().slice(0, 10);

const inr = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);

const outstandingOf = (fee: any) =>
  Number(fee?.amount || 0) - Number(fee?.paid_amount || 0);

const studentName = (student: any) => {
  if (!student) return "—";
  const name = [student.first_name, student.last_name].filter(Boolean).join(" ");
  return name || student.enrollment_no || "—";
};

const emptyFeeForm = {
  student_id: "",
  fee_type: "Tuition",
  amount: "",
  due_date: "",
  academic_year: "2026-27",
  semester_number: "1",
};

const emptyPayForm = {
  fee_id: "",
  amount: "",
  payment_mode: "cash",
  transaction_id: "",
  receipt_no: "",
  payment_date: TODAY,
  payer_upi_id: "",
  notes: "",
};

export const Accounts = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [fees, setFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [proofsReady, setProofsReady] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("fees");
  const [saving, setSaving] = useState(false);

  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<any | null>(null);
  const [feeForm, setFeeForm] = useState({ ...emptyFeeForm });

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payForm, setPayForm] = useState({ ...emptyPayForm });
  const [payProofFile, setPayProofFile] = useState<File | null>(null);
  const [lastReceipt, setLastReceipt] = useState<{
    no: string;
    id?: string;
  } | null>(null);

  const [reviewTarget, setReviewTarget] = useState<any | null>(null);
  const [reviewMode, setReviewMode] = useState<"approve" | "reject" | null>(
    null
  );
  const [reviewReason, setReviewReason] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const role = user?.role as string | undefined;
  const canManageFees = hasAnyRole(role, [
    "board",
    "principal",
    "accounts_officer",
    "system_admin",
  ]);
  const canRecordPayment = hasAnyRole(role, [
    "board",
    "principal",
    "accounts_officer",
    "cashier",
    "registrar",
    "system_admin",
  ]);
  const canView = hasAnyRole(role, [
    ...FINANCE_ROLES,
    "registrar",
    "vice_principal",
    "system_admin",
  ]);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [fData, pData, sData] = await Promise.all([
        supabase
          .from("fees")
          .select(
            "*, students(id, enrollment_no, first_name, last_name)"
          )
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("fee_payments")
          .select(
            "*, fees(fee_type, amount, students(first_name, last_name, enrollment_no))"
          )
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("students")
          .select("id, enrollment_no, first_name, last_name")
          .order("first_name"),
      ]);
      if (fData.error) throw fData.error;
      if (pData.error) throw pData.error;
      if (sData.error) throw sData.error;

      setFees(fData.data || []);
      setPayments(pData.data || []);
      setStudents(sData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load accounts data");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadProofs = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error: queryError } = await supabase
        .from("payment_submissions")
        .select(
          "*, fees(fee_type, amount, paid_amount, academic_year, students(first_name, last_name, enrollment_no))"
        )
        .order("created_at", { ascending: false })
        .limit(200);

      if (queryError) {
        setSubmissions([]);
        setProofsReady(false);
        return;
      }
      setSubmissions(data || []);
      setProofsReady(true);
    } catch {
      setSubmissions([]);
      setProofsReady(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "proofs") loadProofs();
  }, [activeTab, loadProofs]);

  const openAddFee = () => {
    setEditingFee(null);
    setFeeForm({ ...emptyFeeForm });
    setError(null);
    setNotice(null);
    setLastReceipt(null);
    setFeeModalOpen(true);
  };

  const openEditFee = (fee: any) => {
    setEditingFee(fee);
    setFeeForm({
      student_id: fee.student_id ?? "",
      fee_type: fee.fee_type ?? "",
      amount: String(fee.amount ?? ""),
      due_date: fee.due_date ?? "",
      academic_year: fee.academic_year ?? "2026-27",
      semester_number: fee.semester_number ? String(fee.semester_number) : "",
    });
    setError(null);
    setNotice(null);
    setFeeModalOpen(true);
  };

  const handleSaveFee = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!feeForm.student_id) throw new Error("Select a student.");
      const feeType = feeForm.fee_type.trim();
      if (!feeType) throw new Error("Fee type is required.");
      const amount = Number(feeForm.amount);
      if (!(amount > 0)) throw new Error("Amount must be greater than zero.");

      const alreadyPaid = Number(editingFee?.paid_amount || 0);
      if (amount < alreadyPaid) {
        throw new Error("Amount cannot be less than the amount already paid.");
      }

      let status =
        alreadyPaid >= amount ? "paid" : alreadyPaid > 0 ? "partial" : "pending";
      if (status !== "paid" && feeForm.due_date && feeForm.due_date < TODAY) {
        status = "overdue";
      }

      const payload = {
        student_id: feeForm.student_id,
        fee_type: feeType,
        amount,
        due_date: feeForm.due_date || null,
        status,
        academic_year: feeForm.academic_year.trim() || "2026-27",
        semester_number: feeForm.semester_number
          ? Number(feeForm.semester_number)
          : null,
        updated_at: new Date().toISOString(),
      };

      if (editingFee?.id) {
        const { error: updateError } = await supabase
          .from("fees")
          .update(payload)
          .eq("id", editingFee.id);
        if (updateError) throw updateError;
        setNotice("Fee record updated.");
      } else {
        const { error: insertError } = await supabase
          .from("fees")
          .insert([{ ...payload, paid_amount: 0 }]);
        if (insertError) throw insertError;
        setNotice("Fee record created.");
      }

      setFeeModalOpen(false);
      setEditingFee(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save fee record.");
    } finally {
      setSaving(false);
    }
  };

  const openPay = () => {
    const payable = fees.filter((fee) => outstandingOf(fee) > 0);
    if (payable.length === 0) {
      setError("No outstanding fees. Add a fee record first.");
      return;
    }
    const first = payable[0];
    setPayForm({
      ...emptyPayForm,
      fee_id: first.id,
      amount: String(outstandingOf(first)),
    });
    setError(null);
    setNotice(null);
    setLastReceipt(null);
    setPayProofFile(null);
    setPayModalOpen(true);
  };

  const handleRecordPayment = async () => {
    if (!supabase || !user) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    setLastReceipt(null);
    try {
      const fee = fees.find((item) => item.id === payForm.fee_id);
      if (!fee) throw new Error("Select a fee record to pay.");
      if (
        payForm.payment_mode !== "cash" &&
        !payForm.transaction_id.trim()
      ) {
        throw new Error(
          "Enter the transaction reference (UTR, cheque number or transfer reference)."
        );
      }
      const amount = Number(payForm.amount);
      if (!(amount > 0)) throw new Error("Amount must be greater than zero.");
      const outstanding = outstandingOf(fee);
      if (amount > outstanding) {
        throw new Error(
          `Amount exceeds the outstanding balance of ${inr(outstanding)}.`
        );
      }

      let proofPath: string | null = null;
      if (payProofFile) {
        proofPath = await uploadProof(payProofFile, user.id);
      }

      const { data: receipt, error: rpcError } = await supabase.rpc(
        "record_fee_payment_v2",
        {
          p_fee_id: payForm.fee_id,
          p_amount: amount,
          p_mode: payForm.payment_mode,
          p_transaction_id: payForm.transaction_id || null,
          p_receipt_no: payForm.receipt_no || null,
          p_payment_date: payForm.payment_date
            ? new Date(`${payForm.payment_date}T00:00:00`).toISOString()
            : null,
          p_payer_upi_id: payForm.payer_upi_id || null,
          p_proof_path: proofPath,
          p_notes: payForm.notes || null,
        }
      );
      if (rpcError) throw rpcError;

      const { data: saved } = await supabase
        .from("fee_payments")
        .select("id")
        .eq("receipt_no", receipt)
        .maybeSingle();
      setLastReceipt({ no: String(receipt), id: saved?.id });
      setPayModalOpen(false);
      setPayProofFile(null);
      setPayForm({ ...emptyPayForm });
      setActiveTab("payments");
      await loadData();
    } catch (err: any) {
      setError(friendlyRpcError(err, "Failed to record payment."));
    } finally {
      setSaving(false);
    }
  };

  const openReview = (submission: any, mode: "approve" | "reject") => {
    setReviewTarget(submission);
    setReviewMode(mode);
    setReviewReason("");
    setError(null);
    setNotice(null);
  };

  const submitReview = async () => {
    if (!supabase || !reviewTarget || !reviewMode) return;
    if (reviewMode === "reject" && !reviewReason.trim()) {
      setError("Enter a reason so the student knows why the claim was rejected.");
      return;
    }

    const mode = reviewMode;
    setReviewing(true);
    setError(null);
    setNotice(null);
    try {
      const { data: receipt, error: rpcError } = await supabase.rpc(
        "verify_payment_submission",
        {
          p_submission_id: reviewTarget.id,
          p_approve: mode === "approve",
          p_reason: mode === "reject" ? reviewReason.trim() : null,
        }
      );
      if (rpcError) throw rpcError;

      setReviewTarget(null);
      setReviewMode(null);
      setReviewReason("");
      if (mode === "approve") {
        setNotice(`Payment verified and recorded. Receipt ${receipt}.`);
        setActiveTab("payments");
      } else {
        setNotice("Submission rejected. The student can see the reason.");
      }
      await Promise.all([loadData(), loadProofs()]);
    } catch (err: any) {
      setError(friendlyRpcError(err, "Could not verify the submission."));
    } finally {
      setReviewing(false);
    }
  };

  const viewProof = async (path?: string | null) => {
    setError(null);
    try {
      await openProof(path);
    } catch (err: any) {
      setError(err?.message || "Could not open the proof.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="h-10 w-10 animate-[spin_1s_linear_infinite] rounded-full border-4 border-line border-t-primary-900" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <Card padded={false} className="w-full max-w-md text-center shadow-lg">
          <div className="p-8">
            <h2 className="font-display text-xl font-semibold text-fg">
              Access Denied
            </h2>
            <p className="mt-2 text-fg-subtle">
              You don't have permission to view accounts.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const totalBilled = fees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const totalPaid = fees.reduce(
    (sum, fee) => sum + Number(fee.paid_amount || 0),
    0
  );
  const totalOutstanding = totalBilled - totalPaid;

  const payableFees = fees.filter((fee) => outstandingOf(fee) > 0);
  const selectedFee = fees.find((fee) => fee.id === payForm.fee_id);

  const statCards = [
    {
      label: "Total Billed",
      value: inr(totalBilled),
      icon: CreditCard,
      tone: "text-state-primary bg-state-primary-soft border-state-primary-border",
    },
    {
      label: "Total Collected",
      value: inr(totalPaid),
      icon: CheckCircle,
      tone: "text-state-success bg-state-success-soft border-state-success-border",
    },
    {
      label: "Outstanding",
      value: inr(totalOutstanding),
      icon: AlertCircle,
      tone: "text-state-danger bg-state-danger-soft border-state-danger-border",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Accounts Management</h1>
          <p className="page-subtitle">
            Manage fee records, payments and financial balances
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageFees && (
            <Button variant="outline" onClick={openAddFee}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Fee
            </Button>
          )}
          {canRecordPayment && (
            <Button onClick={openPay}>
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Record Payment
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Could not complete the action">
          {error}
        </Alert>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}
      {lastReceipt && (
        <Alert variant="success" title="Payment recorded">
          <div className="flex flex-wrap items-center gap-3">
            <span>Receipt {lastReceipt.no} is ready.</span>
            {lastReceipt.id && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/receipts/fee/${lastReceipt.id}`)}
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Open receipt
              </Button>
            )}
          </div>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {statCards.map((stat) => (
          <Card key={stat.label} padded={false}>
            <div className="flex items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  {stat.label}
                </p>
                <p className="mt-2 truncate font-display text-2xl font-semibold tracking-tight text-fg">
                  {stat.value}
                </p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${stat.tone}`}
              >
                <stat.icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "fees" ? "default" : "outline"}
          onClick={() => setActiveTab("fees")}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Fee Records
        </Button>
        <Button
          variant={activeTab === "payments" ? "default" : "outline"}
          onClick={() => setActiveTab("payments")}
        >
          <CreditCard className="h-4 w-4" aria-hidden="true" />
          Payments
        </Button>
        {canRecordPayment && (
          <Button
            variant={activeTab === "proofs" ? "default" : "outline"}
            onClick={() => setActiveTab("proofs")}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Payment Proofs
            {submissions.filter((s) => s.status === "pending").length > 0 && (
              <Badge variant="warning" className="ml-1">
                {submissions.filter((s) => s.status === "pending").length}
              </Badge>
            )}
          </Button>
        )}
      </div>

      {activeTab !== "proofs" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {activeTab === "fees" ? "Fee Records" : "Payment History"}
            </CardTitle>
          </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {activeTab === "fees" && (
                  <>
                    <TableHead>Student</TableHead>
                    <TableHead>Fee Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Outstanding</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Status</TableHead>
                    {canManageFees && <TableHead>Actions</TableHead>}
                  </>
                )}
                {activeTab === "payments" && (
                  <>
                    <TableHead>Student</TableHead>
                    <TableHead>Fee Type</TableHead>
                    <TableHead>Amount Paid</TableHead>
                    <TableHead>Payment Date</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Receipt No</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(() => {
                const data = activeTab === "fees" ? fees : payments;

                if (data.length === 0) {
                  return (
                    <TableRow>
                      <TableCell
                        colSpan={
                          activeTab === "fees"
                            ? canManageFees
                              ? 8
                              : 7
                            : 6
                        }
                        className="py-8 text-center"
                      >
                        {activeTab === "fees"
                          ? "No fee records yet. Use Add Fee to create one."
                          : "No payments recorded yet."}
                      </TableCell>
                    </TableRow>
                  );
                }

                return data.map((item) => (
                  <TableRow key={item.id}>
                    {activeTab === "fees" && (
                      <>
                        <TableCell>
                          <div className="font-medium text-fg">
                            {studentName(item.students)}
                          </div>
                          <div className="text-xs text-fg-subtle">
                            {item.students?.enrollment_no}
                          </div>
                        </TableCell>
                        <TableCell>{item.fee_type}</TableCell>
                        <TableCell>{inr(Number(item.amount))}</TableCell>
                        <TableCell>{inr(Number(item.paid_amount || 0))}</TableCell>
                        <TableCell
                          className={
                            outstandingOf(item) > 0
                              ? "font-medium text-state-danger"
                              : "text-fg-subtle"
                          }
                        >
                          {inr(outstandingOf(item))}
                        </TableCell>
                        <TableCell>{item.due_date || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.status === "paid"
                                ? "success"
                                : item.status === "overdue"
                                  ? "danger"
                                  : item.status === "partial"
                                    ? "info"
                                    : "warning"
                            }
                          >
                            {item.status}
                          </Badge>
                        </TableCell>
                        {canManageFees && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Edit fee for ${studentName(item.students)}`}
                              title="Edit fee"
                              onClick={() => openEditFee(item)}
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </TableCell>
                        )}
                      </>
                    )}
                    {activeTab === "payments" && (
                      <>
                        <TableCell>
                          <div className="font-medium text-fg">
                            {studentName(item.fees?.students)}
                          </div>
                          <div className="text-xs text-fg-subtle">
                            {item.fees?.students?.enrollment_no}
                          </div>
                        </TableCell>
                        <TableCell>{item.fees?.fee_type || "—"}</TableCell>
                        <TableCell className="font-medium text-fg">
                          {inr(Number(item.amount))}
                        </TableCell>
                        <TableCell>
                          {item.payment_date
                            ? new Date(item.payment_date).toLocaleDateString()
                            : "—"}
                        </TableCell>
                        <TableCell>
                          {paymentModeLabel(item.payment_mode)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-xs">
                              {item.receipt_no || "—"}
                            </span>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label="Open receipt"
                              title="Open receipt"
                              onClick={() => navigate(`/receipts/fee/${item.id}`)}
                            >
                              <FileText className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            {item.proof_path && (
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="View payment proof"
                                title="View payment proof"
                                onClick={() => viewProof(item.proof_path)}
                              >
                                <Paperclip
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ));
              })()}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      )}

      {activeTab === "proofs" && (
        <Card>
          <CardHeader>
            <CardTitle>UPI Payment Proofs</CardTitle>
          </CardHeader>
          <CardContent>
            {!proofsReady ? (
              <Alert variant="warning" title="Proof queue not enabled">
                Run the Phase 5 SQL patch to create the payment-submission
                queue and private proof storage.
              </Alert>
            ) : submissions.length === 0 ? (
              <p className="py-8 text-center text-sm text-fg-subtle">
                No payment proofs have been submitted yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table className="min-w-[980px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Fee</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>UTR / UPI ID</TableHead>
                      <TableHead>Proof</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {submissions.map((sub) => {
                      const fee = Array.isArray(sub.fees)
                        ? sub.fees[0]
                        : sub.fees;
                      const student = Array.isArray(fee?.students)
                        ? fee.students[0]
                        : fee?.students;
                      return (
                        <TableRow key={sub.id}>
                          <TableCell>{formatDocDate(sub.created_at)}</TableCell>
                          <TableCell>
                            <div className="font-medium text-fg">
                              {studentName(student)}
                            </div>
                            <div className="text-xs text-fg-subtle">
                              {student?.enrollment_no}
                            </div>
                          </TableCell>
                          <TableCell>{fee?.fee_type || "—"}</TableCell>
                          <TableCell className="font-medium">
                            {inr(Number(sub.amount))}
                          </TableCell>
                          <TableCell>
                            <div className="font-mono text-xs">
                              {sub.transaction_id}
                            </div>
                            <div className="text-xs text-fg-subtle">
                              {sub.payer_upi_id || "—"}
                            </div>
                          </TableCell>
                          <TableCell>
                            {sub.proof_path ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => viewProof(sub.proof_path)}
                              >
                                <Eye className="h-4 w-4" aria-hidden="true" />
                                View
                              </Button>
                            ) : (
                              <span className="text-xs text-fg-faint">None</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Badge
                                variant={
                                  sub.status === "verified"
                                    ? "success"
                                    : sub.status === "rejected"
                                      ? "danger"
                                      : "warning"
                                }
                              >
                                {sub.status}
                              </Badge>
                              {sub.status === "rejected" &&
                                sub.rejection_reason && (
                                  <p className="max-w-[14rem] text-xs text-state-danger">
                                    {sub.rejection_reason}
                                  </p>
                                )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {sub.status === "pending" ? (
                              <div className="flex flex-wrap gap-1">
                                <Button
                                  size="sm"
                                  onClick={() => openReview(sub, "approve")}
                                  disabled={reviewing}
                                >
                                  <ShieldCheck
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                  Verify
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openReview(sub, "reject")}
                                  disabled={reviewing}
                                >
                                  <XCircle
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                  Reject
                                </Button>
                              </div>
                            ) : sub.payment_id ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  navigate(`/receipts/fee/${sub.payment_id}`)
                                }
                              >
                                <FileText
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                                Receipt
                              </Button>
                            ) : (
                              <span className="text-xs text-fg-faint">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add / edit fee */}
      <Modal
        isOpen={feeModalOpen}
        onClose={() => setFeeModalOpen(false)}
        title={editingFee ? "Edit Fee Record" : "Add Fee Record"}
        description={
          editingFee
            ? "Update the fee details. Payments already recorded are preserved."
            : "Create a fee that a student needs to pay."
        }
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFeeModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveFee} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Student"
            value={feeForm.student_id}
            onChange={(e) =>
              setFeeForm({ ...feeForm, student_id: e.target.value })
            }
            required
          >
            <option value="">Select student…</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {studentName(student)} — {student.enrollment_no}
              </option>
            ))}
          </Select>
          <Input
            label="Fee type"
            value={feeForm.fee_type}
            onChange={(e) =>
              setFeeForm({ ...feeForm, fee_type: e.target.value })
            }
            placeholder="Tuition, Hostel, Exam…"
            required
          />
          <Input
            label="Amount (₹)"
            type="number"
            min={0}
            step="0.01"
            value={feeForm.amount}
            onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
            required
          />
          <Input
            label="Due date"
            type="date"
            value={feeForm.due_date}
            onChange={(e) =>
              setFeeForm({ ...feeForm, due_date: e.target.value })
            }
          />
          <Input
            label="Academic year"
            value={feeForm.academic_year}
            onChange={(e) =>
              setFeeForm({ ...feeForm, academic_year: e.target.value })
            }
            placeholder="2026-27"
          />
          <Input
            label="Semester number"
            type="number"
            min={1}
            value={feeForm.semester_number}
            onChange={(e) =>
              setFeeForm({ ...feeForm, semester_number: e.target.value })
            }
          />
        </div>
        {students.length === 0 && (
          <Alert variant="warning" className="mt-4">
            No students found. Add a student first, then create a fee.
          </Alert>
        )}
      </Modal>

      {/* Record payment */}
      <Modal
        isOpen={payModalOpen}
        onClose={() => {
          setPayModalOpen(false);
          setPayProofFile(null);
        }}
        title="Record Payment"
        description="Payments are applied atomically to the fee balance."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setPayModalOpen(false);
                setPayProofFile(null);
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={handleRecordPayment} disabled={saving}>
              {saving ? "Recording…" : "Record Payment"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Fee record"
            value={payForm.fee_id}
            onChange={(e) => {
              const fee = fees.find((item) => item.id === e.target.value);
              setPayForm({
                ...payForm,
                fee_id: e.target.value,
                amount: fee ? String(outstandingOf(fee)) : "",
              });
            }}
            className="sm:col-span-2"
            required
          >
            <option value="">Select fee…</option>
            {payableFees.map((fee) => (
              <option key={fee.id} value={fee.id}>
                {studentName(fee.students)} — {fee.fee_type} —{" "}
                {inr(outstandingOf(fee))} due
              </option>
            ))}
          </Select>
          <Input
            label="Amount (₹)"
            type="number"
            min={0}
            step="0.01"
            max={selectedFee ? outstandingOf(selectedFee) : undefined}
            value={payForm.amount}
            onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            helper={
              selectedFee
                ? `Outstanding: ${inr(outstandingOf(selectedFee))}`
                : undefined
            }
            required
          />
          <Select
            label="Payment mode"
            value={payForm.payment_mode}
            onChange={(e) =>
              setPayForm({ ...payForm, payment_mode: e.target.value })
            }
          >
            <option value="cash">Cash</option>
            <option value="online">Online</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="cheque">Cheque</option>
            <option value="bank_transfer">Bank transfer</option>
          </Select>
          <Input
            label="Payment date"
            type="date"
            value={payForm.payment_date}
            onChange={(e) =>
              setPayForm({ ...payForm, payment_date: e.target.value })
            }
          />
          <Input
            label="Transaction ID / UTR"
            value={payForm.transaction_id}
            onChange={(e) =>
              setPayForm({ ...payForm, transaction_id: e.target.value })
            }
            placeholder="Required for UPI"
          />
          <Input
            label="Payer UPI ID"
            value={payForm.payer_upi_id}
            onChange={(e) =>
              setPayForm({ ...payForm, payer_upi_id: e.target.value })
            }
            placeholder="name@bank (optional)"
          />
          <div className="sm:col-span-2">
            <Input
              label="Receipt number"
              value={payForm.receipt_no}
              onChange={(e) =>
                setPayForm({ ...payForm, receipt_no: e.target.value })
              }
              placeholder="Auto-generated if left blank"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="cashier-proof"
              className="mb-1.5 block text-sm font-medium text-fg"
            >
              Payment proof (optional)
            </label>
            <input
              id="cashier-proof"
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => setPayProofFile(e.target.files?.[0] || null)}
              className="block w-full cursor-pointer rounded-md border border-line bg-surface-raised text-sm text-fg-subtle file:mr-3 file:cursor-pointer file:border-0 file:bg-state-primary-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-state-primary hover:file:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary"
            />
            <p className="mt-1 text-xs text-fg-faint">
              JPG, PNG or PDF · up to 5 MB.{" "}
              {payProofFile
                ? `Selected: ${payProofFile.name}`
                : "Attach the UPI confirmation for the audit trail."}
            </p>
          </div>
          <div className="sm:col-span-2">
            <Textarea
              label="Internal note"
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              rows={2}
              placeholder="Optional"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!reviewTarget}
        onClose={() => {
          setReviewTarget(null);
          setReviewMode(null);
          setReviewReason("");
        }}
        title={
          reviewMode === "reject"
            ? "Reject payment claim"
            : "Verify payment claim"
        }
        description={
          reviewMode === "reject"
            ? "The claim stays unrecorded and the student sees your reason."
            : "Verifying records the payment, generates a receipt and marks the fee paid."
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setReviewTarget(null);
                setReviewMode(null);
                setReviewReason("");
              }}
              disabled={reviewing}
            >
              Cancel
            </Button>
            <Button
              onClick={submitReview}
              disabled={reviewing}
              variant={reviewMode === "reject" ? "destructive" : "default"}
            >
              {reviewing
                ? "Saving…"
                : reviewMode === "reject"
                  ? "Reject claim"
                  : "Verify and record"}
            </Button>
          </>
        }
      >
        {reviewTarget && (
          <div className="space-y-4">
            <dl className="grid gap-3 rounded-lg border border-line bg-surface-sunken p-4 sm:grid-cols-2">
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  Student
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-fg">
                  {studentName(
                    Array.isArray(reviewTarget.fees?.students)
                      ? reviewTarget.fees.students[0]
                      : reviewTarget.fees?.students
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  Fee
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-fg">
                  {reviewTarget.fees?.fee_type || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  Amount claimed
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-fg">
                  {inr(Number(reviewTarget.amount))}
                </dd>
              </div>
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  Submitted
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-fg">
                  {formatDocDate(reviewTarget.created_at)}
                </dd>
              </div>
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  UTR / reference
                </dt>
                <dd className="mt-0.5 break-all font-mono text-xs text-fg">
                  {reviewTarget.transaction_id}
                </dd>
              </div>
              <div>
                <dt className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
                  Payer UPI ID
                </dt>
                <dd className="mt-0.5 break-all font-mono text-xs text-fg">
                  {reviewTarget.payer_upi_id || "—"}
                </dd>
              </div>
            </dl>

            {reviewTarget.proof_path && (
              <Button
                variant="outline"
                onClick={() => viewProof(reviewTarget.proof_path)}
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Open payment proof
              </Button>
            )}

            {reviewMode === "reject" && (
              <Textarea
                label="Reason for rejection"
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
                rows={3}
                placeholder="For example: the UTR does not match any received payment."
                required
              />
            )}

            {reviewMode === "approve" && (
              <Alert variant="info">
                Confirm that the reference and proof match a payment received by
                the college before verifying.
              </Alert>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Accounts;
