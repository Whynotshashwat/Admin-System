import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle,
  Clock,
  FileText,
  Paperclip,
  ReceiptText,
  Upload,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatDocDate, money, paymentModeLabel, fetchCollegeSettings, COLLEGE_DEFAULTS } from "@/lib/documents";
import { openProof, uploadProof } from "@/lib/proofs";

const outstandingOf = (fee: any) =>
  Number(fee?.amount || 0) - Number(fee?.paid_amount || 0);

const studentName = (student: any) => {
  if (!student) return "—";
  const name = [student.first_name, student.last_name]
    .filter(Boolean)
    .join(" ");
  return name || student.enrollment_no || "—";
};

const feeStudent = (fee: any) => {
  const student = Array.isArray(fee?.students) ? fee.students[0] : fee?.students;
  return student;
};

const emptyForm = {
  fee_id: "",
  amount: "",
  payer_upi_id: "",
  transaction_id: "",
  notes: "",
};

const submissionBadge = (status: string) =>
  status === "verified" ? "success" : status === "rejected" ? "danger" : "warning";

export const MyFees = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [fees, setFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [submissionsReady, setSubmissionsReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [payOpen, setPayOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [upiId, setUpiId] = useState(COLLEGE_DEFAULTS.upiId);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [feeRes, payRes, subRes] = await Promise.all([
        supabase
          .from("fees")
          .select(
            "*, students(id, enrollment_no, first_name, last_name, branches(name))"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("fee_payments")
          .select(
            "*, fees(fee_type, academic_year, amount, students(first_name, last_name, enrollment_no))"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("payment_submissions")
          .select(
            "*, fees(fee_type, amount, students(first_name, last_name, enrollment_no))"
          )
          .order("created_at", { ascending: false }),
      ]);

      if (feeRes.error) throw feeRes.error;
      if (payRes.error) throw payRes.error;

      setFees(feeRes.data || []);
      setPayments(payRes.data || []);

      if (subRes.error) {
        setSubmissions([]);
        setSubmissionsReady(false);
      } else {
        setSubmissions(subRes.data || []);
        setSubmissionsReady(true);
      }
    } catch (err: any) {
      setError(err?.message || "Could not load your fees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    fetchCollegeSettings().then((settings) => {
      if (active) setUpiId(settings.upiId);
    });
    return () => {
      active = false;
    };
  }, []);

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy the UPI ID. Select it manually.");
    }
  };

  const payableFees = fees.filter((fee) => outstandingOf(fee) > 0);
  const totalBilled = fees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const totalPaid = fees.reduce(
    (sum, fee) => sum + Number(fee.paid_amount || 0),
    0
  );
  const totalOutstanding = totalBilled - totalPaid;
  const pendingCount = submissions.filter((s) => s.status === "pending").length;

  const openPay = (fee: any) => {
    setForm({
      fee_id: fee.id,
      amount: String(outstandingOf(fee)),
      payer_upi_id: "",
      transaction_id: "",
      notes: "",
    });
    setProofFile(null);
    setError(null);
    setNotice(null);
    setPayOpen(true);
  };

  const selectedFee = fees.find((fee) => fee.id === form.fee_id);

  const submitClaim = async () => {
    if (!supabase || !user) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      if (!selectedFee) throw new Error("Choose a fee to pay.");
      const amount = Number(form.amount);
      if (!(amount > 0)) throw new Error("Enter an amount greater than zero.");
      if (amount > outstandingOf(selectedFee)) {
        throw new Error(
          `Amount exceeds the outstanding balance of ${money(
            outstandingOf(selectedFee)
          )}.`
        );
      }
      const utr = form.transaction_id.trim();
      if (utr.length < 6) {
        throw new Error("Enter the UPI transaction reference (at least 6 characters).");
      }
      if (!proofFile) {
        throw new Error("Attach a screenshot or PDF of the UPI payment.");
      }
      const student = feeStudent(selectedFee);
      if (!student?.id) throw new Error("This fee record has no student.");

      const proofPath = await uploadProof(proofFile, user.id);

      const { error: insertError } = await supabase
        .from("payment_submissions")
        .insert([
          {
            fee_id: selectedFee.id,
            student_id: student.id,
            submitted_by: user.id,
            amount,
            payer_upi_id: form.payer_upi_id.trim() || null,
            transaction_id: utr,
            proof_path: proofPath,
            notes: form.notes.trim() || null,
            status: "pending",
          },
        ]);

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            "This UPI reference has already been submitted. Check your claims below."
          );
        }
        throw insertError;
      }

      setPayOpen(false);
      setForm({ ...emptyForm });
      setProofFile(null);
      setNotice(
        "UPI payment submitted. The accounts office will verify it and your receipt will appear here."
      );
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not submit the payment proof.");
    } finally {
      setSaving(false);
    }
  };

  const showProof = async (path?: string | null) => {
    setError(null);
    try {
      await openProof(path);
    } catch (err: any) {
      setError(err?.message || "Could not open the proof.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">My Fees &amp; Receipts</h1>
          <p className="page-subtitle">
            Pay by UPI, track verification and print your receipts
          </p>
        </div>
        <Button onClick={() => payableFees[0] && openPay(payableFees[0])} disabled={payableFees.length === 0}>
          <Upload className="h-4 w-4" aria-hidden="true" />
          Submit UPI payment
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Could not complete the action">
          {error}
        </Alert>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}
      {!submissionsReady && (
        <Alert variant="warning" title="UPI submissions not enabled yet">
          The accounts office still needs to run the Phase 5 SQL patch. Your fee
          records and receipts work normally.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total billed",
            value: money(totalBilled),
            icon: ReceiptText,
            tone: "text-state-primary bg-state-primary-soft border-state-primary-border",
          },
          {
            label: "Paid",
            value: money(totalPaid),
            icon: CheckCircle,
            tone: "text-state-success bg-state-success-soft border-state-success-border",
          },
          {
            label: "Outstanding",
            value: money(totalOutstanding),
            icon: AlertCircle,
            tone: "text-state-danger bg-state-danger-soft border-state-danger-border",
          },
          {
            label: "Pending claims",
            value: String(pendingCount),
            icon: Clock,
            tone: "text-state-warning bg-state-warning-soft border-state-warning-border",
          },
        ].map((stat) => (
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

      <Card>
        <CardHeader>
          <CardTitle>Fee records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="min-w-[820px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Outstanding</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-fg-subtle">
                      Loading your fees…
                    </TableCell>
                  </TableRow>
                ) : fees.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-fg-subtle">
                      No fees have been assigned to you yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  fees.map((fee) => {
                    const student = feeStudent(fee);
                    const due = outstandingOf(fee);
                    return (
                      <TableRow key={fee.id}>
                        <TableCell>
                          <div className="font-medium text-fg">
                            {studentName(student)}
                          </div>
                          <div className="text-xs text-fg-subtle">
                            {student?.enrollment_no}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>{fee.fee_type}</div>
                          <div className="text-xs text-fg-subtle">
                            {fee.academic_year}
                            {fee.semester_number
                              ? ` · Sem ${fee.semester_number}`
                              : ""}
                          </div>
                        </TableCell>
                        <TableCell>{money(fee.amount)}</TableCell>
                        <TableCell>{money(fee.paid_amount)}</TableCell>
                        <TableCell
                          className={
                            due > 0
                              ? "font-medium text-state-danger"
                              : "text-fg-subtle"
                          }
                        >
                          {money(due)}
                        </TableCell>
                        <TableCell>{formatDocDate(fee.due_date)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              fee.status === "paid"
                                ? "success"
                                : fee.status === "overdue"
                                  ? "danger"
                                  : fee.status === "partial"
                                    ? "info"
                                    : "warning"
                            }
                          >
                            {String(fee.status || "pending")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {due > 0 ? (
                            <Button size="sm" onClick={() => openPay(fee)}>
                              <Upload className="h-4 w-4" aria-hidden="true" />
                              Pay via UPI
                            </Button>
                          ) : (
                            <span className="text-xs font-medium text-state-success">
                              Settled
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Receipts</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt no</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Document</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-fg-subtle">
                      Loading receipts…
                    </TableCell>
                  </TableRow>
                ) : payments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-fg-subtle">
                      No payments recorded yet. Receipts appear here once the
                      accounts office records a payment.
                    </TableCell>
                  </TableRow>
                ) : (
                  payments.map((payment) => {
                    const fee = Array.isArray(payment.fees)
                      ? payment.fees[0]
                      : payment.fees;
                    const student = Array.isArray(fee?.students)
                      ? fee.students[0]
                      : fee?.students;
                    return (
                      <TableRow key={payment.id}>
                        <TableCell className="font-mono text-xs">
                          {payment.receipt_no}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-fg">
                            {studentName(student)}
                          </div>
                          <div className="text-xs text-fg-subtle">
                            {student?.enrollment_no}
                          </div>
                        </TableCell>
                        <TableCell>{fee?.fee_type || "—"}</TableCell>
                        <TableCell>{formatDocDate(payment.payment_date)}</TableCell>
                        <TableCell className="font-medium">
                          {money(payment.amount)}
                        </TableCell>
                        <TableCell>
                          {paymentModeLabel(payment.payment_mode)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                navigate(`/receipts/fee/${payment.id}`)
                              }
                            >
                              <FileText className="h-4 w-4" aria-hidden="true" />
                              Receipt
                            </Button>
                            {payment.proof_path && (
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="View payment proof"
                                title="View payment proof"
                                onClick={() => showProof(payment.proof_path)}
                              >
                                <Paperclip className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {submissionsReady && (
        <Card>
          <CardHeader>
            <CardTitle>
              UPI submissions
              {pendingCount > 0 && (
                <Badge variant="warning" className="ml-2">
                  {pendingCount} pending
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table className="min-w-[780px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>UTR / reference</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Proof</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-fg-subtle">
                        No UPI claims submitted yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    submissions.map((sub) => {
                      const fee = Array.isArray(sub.fees)
                        ? sub.fees[0]
                        : sub.fees;
                      return (
                        <TableRow key={sub.id}>
                          <TableCell>{formatDocDate(sub.created_at)}</TableCell>
                          <TableCell>
                            <div>{fee?.fee_type || "—"}</div>
                            <div className="text-xs text-fg-subtle">
                              {studentName(
                                Array.isArray(fee?.students)
                                  ? fee.students[0]
                                  : fee?.students
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">
                            {money(sub.amount)}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {sub.transaction_id}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Badge variant={submissionBadge(sub.status) as any}>
                                {sub.status}
                              </Badge>
                              {sub.status === "verified" && sub.payment_id && (
                                <div>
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
                                </div>
                              )}
                              {sub.status === "rejected" && sub.rejection_reason && (
                                <p className="max-w-[16rem] text-xs text-state-danger">
                                  {sub.rejection_reason}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {sub.proof_path ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => showProof(sub.proof_path)}
                              >
                                <Paperclip className="h-4 w-4" aria-hidden="true" />
                                View
                              </Button>
                            ) : (
                              <span className="text-xs text-fg-faint">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={payOpen}
        onClose={() => {
          setPayOpen(false);
          setProofFile(null);
        }}
        title="Submit a UPI payment"        description="The accounts office verifies the reference and screenshot before recording the payment."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setPayOpen(false);
                setProofFile(null);
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={submitClaim} disabled={saving}>
              {saving ? "Submitting…" : "Submit for verification"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-surface-sunken p-4 sm:col-span-2">
            <p className="text-2xs font-semibold uppercase tracking-widest text-fg-faint">
              College UPI ID
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <code className="rounded bg-surface-raised px-2.5 py-1 text-sm font-semibold text-fg">
                {upiId}
              </code>
              <Button size="sm" variant="outline" onClick={copyUpi}>
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-fg-subtle">
              Pay the exact amount below, then submit the UTR and a screenshot
              so the accounts office can verify it.
            </p>
          </div>
          <Select
            label="Fee record"
            value={form.fee_id}
            onChange={(e) => {
              const fee = fees.find((item) => item.id === e.target.value);
              setForm({
                ...form,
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
                {studentName(feeStudent(fee))} — {fee.fee_type} —{" "}
                {money(outstandingOf(fee))} due
              </option>
            ))}
          </Select>
          <Input
            label="Amount (₹)"
            type="number"
            min={0}
            step="0.01"
            max={selectedFee ? outstandingOf(selectedFee) : undefined}
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            helper={
              selectedFee
                ? `Outstanding: ${money(outstandingOf(selectedFee))}`
                : undefined
            }
            required
          />
          <Input
            label="Your UPI ID"
            value={form.payer_upi_id}
            onChange={(e) => setForm({ ...form, payer_upi_id: e.target.value })}
            placeholder="name@bank (optional)"
          />
          <Input
            label="UPI reference / UTR"
            value={form.transaction_id}
            onChange={(e) => setForm({ ...form, transaction_id: e.target.value })}
            placeholder="12-digit UTR from your UPI app"
            required
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <label
              htmlFor="payment-proof"
              className="mb-1.5 block text-sm font-medium text-fg"
            >
              Payment proof <span className="text-state-danger">*</span>
            </label>
            <input
              id="payment-proof"
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              className="block w-full cursor-pointer rounded-md border border-line bg-surface-raised text-sm text-fg-subtle file:mr-3 file:cursor-pointer file:border-0 file:bg-state-primary-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-state-primary hover:file:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary"
            />
            <p className="mt-1 text-xs text-fg-faint">
              JPG, PNG or PDF · up to 5 MB.{" "}
              {proofFile
                ? `Selected: ${proofFile.name}`
                : "Screenshot the successful UPI payment."}
            </p>
          </div>
          <div className="sm:col-span-2">
            <Textarea
              label="Note to accounts"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
              placeholder="Optional"
            />
          </div>
        </div>
        <Alert variant="info" className="mt-4">
          Submitting a claim does not mark the fee as paid. It is recorded only
          after the accounts office verifies the reference.
        </Alert>
      </Modal>
    </div>
  );
};

export default MyFees;
