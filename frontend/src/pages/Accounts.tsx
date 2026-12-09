import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  CreditCard,
  Edit,
  FileText,
  Plus,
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
} from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole, FINANCE_ROLES } from "@/lib/auth";

type Tab = "fees" | "payments";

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
};

export const Accounts = () => {
  const { user, isLoading } = useAuth();
  const [fees, setFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("fees");
  const [saving, setSaving] = useState(false);

  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<any | null>(null);
  const [feeForm, setFeeForm] = useState({ ...emptyFeeForm });

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payForm, setPayForm] = useState({ ...emptyPayForm });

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

  const openAddFee = () => {
    setEditingFee(null);
    setFeeForm({ ...emptyFeeForm });
    setError(null);
    setNotice(null);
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
    setPayModalOpen(true);
  };

  const handleRecordPayment = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const fee = fees.find((item) => item.id === payForm.fee_id);
      if (!fee) throw new Error("Select a fee record to pay.");
      const amount = Number(payForm.amount);
      if (!(amount > 0)) throw new Error("Amount must be greater than zero.");
      const outstanding = outstandingOf(fee);
      if (amount > outstanding) {
        throw new Error(
          `Amount exceeds the outstanding balance of ${inr(outstanding)}.`
        );
      }

      const { data: receipt, error: rpcError } = await supabase.rpc(
        "record_fee_payment",
        {
          p_fee_id: payForm.fee_id,
          p_amount: amount,
          p_mode: payForm.payment_mode,
          p_transaction_id: payForm.transaction_id || null,
          p_receipt_no: payForm.receipt_no || null,
          p_payment_date: payForm.payment_date
            ? new Date(`${payForm.payment_date}T00:00:00`).toISOString()
            : null,
        }
      );
      if (rpcError) throw rpcError;

      setNotice(`Payment recorded. Receipt ${receipt}.`);
      setPayModalOpen(false);
      setActiveTab("payments");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to record payment.");
    } finally {
      setSaving(false);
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
      </div>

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
                        <TableCell className="capitalize">
                          {String(item.payment_mode).replace(/_/g, " ")}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {item.receipt_no}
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
        onClose={() => setPayModalOpen(false)}
        title="Record Payment"
        description="Payments are applied atomically to the fee balance."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setPayModalOpen(false)}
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
            label="Transaction ID"
            value={payForm.transaction_id}
            onChange={(e) =>
              setPayForm({ ...payForm, transaction_id: e.target.value })
            }
            placeholder="Optional"
          />
          <Input
            label="Receipt number"
            value={payForm.receipt_no}
            onChange={(e) =>
              setPayForm({ ...payForm, receipt_no: e.target.value })
            }
            placeholder="Auto-generated if left blank"
            className="sm:col-span-2"
          />
        </div>
      </Modal>
    </div>
  );
};

export default Accounts;
