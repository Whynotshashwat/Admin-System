import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Check,
  Edit,
  FileText,
  IdCard,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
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
import { hasAnyRole } from "@/lib/auth";
import { uploadProof } from "@/lib/proofs";
import { friendlyRpcError } from "@/lib/rpc";
import type { Role } from "@/types";

type Tab = "directory" | "payroll" | "leave";

const STAFF_VIEW_ROLES: Role[] = [
  "board",
  "principal",
  "vice_principal",
  "dean",
  "registrar",
  "hod",
  "teacher",
  "exam_controller",
  "accounts_officer",
  "cashier",
  "librarian",
  "admin_staff",
  "system_admin",
];

const STAFF_MANAGERS: Role[] = [
  "board",
  "principal",
  "registrar",
  "system_admin",
];

const PAYROLL_MANAGERS: Role[] = [
  "board",
  "principal",
  "accounts_officer",
  "system_admin",
];

const PAYROLL_APPROVERS: Role[] = ["board", "principal", "system_admin"];

const LEAVE_APPROVERS: Role[] = [
  "board",
  "principal",
  "vice_principal",
  "dean",
  "hod",
  "registrar",
  "system_admin",
];

const TODAY = () => new Date().toISOString().slice(0, 10);

const userOf = (row: any) =>
  Array.isArray(row?.users) ? row.users[0] : row?.users;

const fullName = (row: any) => {
  const u = userOf(row);
  const name = [u?.first_name, u?.last_name].filter(Boolean).join(" ");
  return name || row?.employee_id || "Unnamed staff";
};

const money = (value: unknown) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (value?: string | null) =>
  value ? value.slice(0, 10).split("-").reverse().join("-") : "—";

const periodLabel = (month: number, year: number) =>
  new Date(year, month - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });

const num = (value: string) => Number(value) || 0;

const emptyStaffForm = {
  user_id: "",
  employee_id: "",
  department_id: "",
  designation: "",
  staff_type: "teaching",
  qualification: "",
  experience_years: "0",
  date_of_joining: TODAY(),
  date_of_birth: "",
  gender: "",
  phone: "",
  emergency_contact: "",
  address: "",
  salary_scale: "",
  basic_salary: "0",
  is_active: "true",
};

const emptyPayrollForm = {
  basic: "0",
  da: "0",
  hra: "0",
  pf: "0",
  esi: "0",
  tds: "0",
  other_deductions: "0",
};

const emptyLeaveForm = {
  leave_type_id: "",
  start_date: TODAY(),
  end_date: TODAY(),
  reason: "",
};

const calcNet = (form: typeof emptyPayrollForm) =>
  num(form.basic) +
  num(form.da) +
  num(form.hra) -
  num(form.pf) -
  num(form.esi) -
  num(form.tds) -
  num(form.other_deductions);

export const Staff = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>("directory");
  const [staff, setStaff] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [linkableUsers, setLinkableUsers] = useState<any[]>([]);
  const [payroll, setPayroll] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [staffModal, setStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [staffForm, setStaffForm] = useState({ ...emptyStaffForm });

  const [payPeriod, setPayPeriod] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  });
  const [payrollModal, setPayrollModal] = useState(false);
  const [editingPayroll, setEditingPayroll] = useState<any | null>(null);
  const [payrollForm, setPayrollForm] = useState({ ...emptyPayrollForm });

  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ ...emptyLeaveForm });
  const [rejecting, setRejecting] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({
    mode: "bank_transfer",
    reference: "",
    notes: "",
  });
  const [payProof, setPayProof] = useState<File | null>(null);
  const [paySaving, setPaySaving] = useState(false);

  const role = user?.role as string | undefined;
  const canView = hasAnyRole(role, STAFF_VIEW_ROLES);
  const canManageStaff = hasAnyRole(role, STAFF_MANAGERS);
  const canManagePayroll = hasAnyRole(role, PAYROLL_MANAGERS);
  const canApprovePayroll = hasAnyRole(role, PAYROLL_APPROVERS);
  const canApproveLeave = hasAnyRole(role, LEAVE_APPROVERS);

  const loadAll = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [staffRes, deptRes, payrollRes, typesRes, leaveRes] =
        await Promise.all([
          supabase
            .from("staff")
            .select(
              "*, departments(name), users(email, first_name, last_name)"
            )
            .order("created_at", { ascending: false }),
          supabase.from("departments").select("id, name").order("name"),
          supabase
            .from("payroll")
            .select("*")
            .order("year", { ascending: false })
            .order("month", { ascending: false }),
          supabase.from("leave_types").select("*").order("name"),
          supabase
            .from("leave_applications")
            .select(
              "*, leave_types(name), users(first_name, last_name, email)"
            )
            .order("created_at", { ascending: false }),
        ]);

      if (staffRes.error) throw staffRes.error;
      setStaff(staffRes.data || []);
      setDepartments(deptRes.data || []);
      if (!payrollRes.error) setPayroll(payrollRes.data || []);
      if (!typesRes.error) setLeaveTypes(typesRes.data || []);
      if (!leaveRes.error) setLeaves(leaveRes.data || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load staff data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, user?.id]);

  useEffect(() => {
    const loadUsers = async () => {
      if (!canManageStaff || !supabase) return;
      const { data, error: usersError } = await supabase
        .from("users")
        .select("id, email, first_name, last_name, role")
        .order("first_name");
      if (!usersError) {
        setLinkableUsers(
          (data || []).filter(
            (u: any) =>
              !["student", "parent", "alumni"].includes(String(u.role))
          )
        );
      }
    };
    void loadUsers();
  }, [canManageStaff]);

  const filteredStaff = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return staff;
    return staff.filter((s) => {
      const u = userOf(s);
      return `${s.employee_id} ${u?.first_name} ${u?.last_name} ${
        u?.email
      } ${s.designation} ${s.departments?.name || ""}`
        .toLowerCase()
        .includes(term);
    });
  }, [staff, search]);

  const totalLeaveDays = useMemo(() => {
    if (!leaveForm.start_date || !leaveForm.end_date) return 0;
    const start = new Date(leaveForm.start_date);
    const end = new Date(leaveForm.end_date);
    if (end < start) return 0;
    return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  }, [leaveForm.start_date, leaveForm.end_date]);

  const openNewStaff = () => {
    setEditingStaff(null);
    setStaffForm({ ...emptyStaffForm });
    setStaffModal(true);
  };

  const openEditStaff = (row: any) => {
    setEditingStaff(row);
    setStaffForm({
      user_id: row.user_id || "",
      employee_id: row.employee_id || "",
      department_id: row.department_id || "",
      designation: row.designation || "",
      staff_type: row.staff_type || "teaching",
      qualification: row.qualification || "",
      experience_years: String(row.experience_years ?? 0),
      date_of_joining: row.date_of_joining || TODAY(),
      date_of_birth: row.date_of_birth || "",
      gender: row.gender || "",
      phone: row.phone || "",
      emergency_contact: row.emergency_contact || "",
      address: row.address || "",
      salary_scale: row.salary_scale || "",
      basic_salary: String(row.basic_salary ?? 0),
      is_active: row.is_active === false ? "false" : "true",
    });
    setStaffModal(true);
  };

  const saveStaff = async () => {
    if (!supabase) return;
    setError(null);
    setNotice(null);

    if (
      !staffForm.employee_id.trim() ||
      !staffForm.designation.trim() ||
      !staffForm.date_of_joining
    ) {
      setError("Employee ID, designation and joining date are required.");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        user_id: staffForm.user_id || null,
        employee_id: staffForm.employee_id.trim(),
        department_id: staffForm.department_id || null,
        designation: staffForm.designation.trim(),
        staff_type: staffForm.staff_type,
        qualification: staffForm.qualification.trim() || null,
        experience_years: num(staffForm.experience_years),
        date_of_joining: staffForm.date_of_joining,
        date_of_birth: staffForm.date_of_birth || null,
        gender: staffForm.gender || null,
        phone: staffForm.phone.trim() || null,
        emergency_contact: staffForm.emergency_contact.trim() || null,
        address: staffForm.address.trim() || null,
        salary_scale: staffForm.salary_scale.trim() || null,
        basic_salary: num(staffForm.basic_salary),
        is_active: staffForm.is_active === "true",
        updated_at: new Date().toISOString(),
      };

      if (editingStaff) {
        const { error: updateError } = await supabase
          .from("staff")
          .update(payload)
          .eq("id", editingStaff.id);
        if (updateError) throw updateError;
        setNotice("Staff record updated.");
      } else {
        const { error: insertError } = await supabase
          .from("staff")
          .insert([payload]);
        if (insertError) throw insertError;
        setNotice("Staff member added.");
      }

      setStaffModal(false);
      setEditingStaff(null);
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not save the staff record.");
    } finally {
      setBusy(false);
    }
  };

  const deleteStaff = async (row: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Delete the staff record for ${fullName(
          row
        )}? Payroll history for this person will also be removed.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase
        .from("staff")
        .delete()
        .eq("id", row.id);
      if (deleteError) throw deleteError;
      setNotice("Staff record deleted.");
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not delete the staff record.");
    }
  };

  const generatePayroll = async () => {
    if (!supabase) return;
    setError(null);
    setNotice(null);

    if (staff.length === 0) {
      setError("Add staff members before generating payroll.");
      return;
    }

    const existing = new Set(
      payroll
        .filter(
          (p) => p.month === payPeriod.month && p.year === payPeriod.year
        )
        .map((p) => p.staff_id)
    );

    const rows = staff
      .filter((s) => s.is_active && !existing.has(s.id))
      .map((s) => {
        const basic = Number(s.basic_salary || 0);
        return {
          staff_id: s.id,
          month: payPeriod.month,
          year: payPeriod.year,
          basic,
          da: 0,
          hra: 0,
          pf: 0,
          esi: 0,
          tds: 0,
          other_deductions: 0,
          net_pay: basic,
          status: "draft",
        };
      });

    if (rows.length === 0) {
      setNotice(
        `Payroll is already generated for ${periodLabel(
          payPeriod.month,
          payPeriod.year
        )}.`
      );
      return;
    }

    setBusy(true);
    try {
      const { error: insertError } = await supabase
        .from("payroll")
        .insert(rows);
      if (insertError) throw insertError;
      setNotice(
        `Created ${rows.length} draft payslip${
          rows.length === 1 ? "" : "s"
        } for ${periodLabel(payPeriod.month, payPeriod.year)}.`
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not generate payroll.");
    } finally {
      setBusy(false);
    }
  };

  const openEditPayroll = (row: any) => {
    setEditingPayroll(row);
    setPayrollForm({
      basic: String(row.basic ?? 0),
      da: String(row.da ?? 0),
      hra: String(row.hra ?? 0),
      pf: String(row.pf ?? 0),
      esi: String(row.esi ?? 0),
      tds: String(row.tds ?? 0),
      other_deductions: String(row.other_deductions ?? 0),
    });
    setPayrollModal(true);
  };

  const savePayroll = async () => {
    if (!supabase || !editingPayroll) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: updateError } = await supabase
        .from("payroll")
        .update({
          basic: num(payrollForm.basic),
          da: num(payrollForm.da),
          hra: num(payrollForm.hra),
          pf: num(payrollForm.pf),
          esi: num(payrollForm.esi),
          tds: num(payrollForm.tds),
          other_deductions: num(payrollForm.other_deductions),
          net_pay: calcNet(payrollForm),
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingPayroll.id);
      if (updateError) throw updateError;
      setPayrollModal(false);
      setEditingPayroll(null);
      setNotice("Payslip updated.");
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not update the payslip.");
    } finally {
      setBusy(false);
    }
  };

  const setPayrollStatus = async (row: any, status: "approved" | "paid") => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const patch: Record<string, unknown> = {
        status,
        updated_at: new Date().toISOString(),
      };
      if (status === "approved") {
        patch.approved_by = user?.id || null;
        patch.approved_at = new Date().toISOString();
      }
      if (status === "paid") {
        patch.paid_at = new Date().toISOString();
      }
      const { error: updateError } = await supabase
        .from("payroll")
        .update(patch)
        .eq("id", row.id);
      if (updateError) throw updateError;
      setNotice(
        status === "approved" ? "Payroll approved." : "Payroll marked paid."
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not update payroll status.");
    } finally {
      setBusy(false);
    }
  };

  const openMarkPaid = (row: any) => {
    setPayTarget(row);
    setPayForm({ mode: "bank_transfer", reference: "", notes: "" });
    setPayProof(null);
    setError(null);
    setNotice(null);
  };

  const handleMarkPaid = async () => {
    if (!supabase || !user || !payTarget) return;
    setPaySaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!payForm.mode) throw new Error("Select how the salary was paid.");
      if (payForm.mode !== "cash" && !payForm.reference.trim()) {
        throw new Error("Enter the bank/UPI/cheque reference for this payment.");
      }
      let proofPath: string | null = null;
      if (payProof) proofPath = await uploadProof(payProof, user.id);

      const { error: rpcError } = await supabase.rpc("pay_payroll", {
        p_payroll_id: payTarget.id,
        p_mode: payForm.mode,
        p_reference: payForm.reference.trim() || null,
        p_proof_path: proofPath,
        p_notes: payForm.notes.trim() || null,
      });
      if (rpcError) throw rpcError;

      setPayTarget(null);
      setPayProof(null);
      setNotice("Payroll marked paid and the payslip is ready to print.");
      await loadAll();
    } catch (err: any) {
      setError(friendlyRpcError(err, "Could not mark the payroll paid."));
    } finally {
      setPaySaving(false);
    }
  };

  const deletePayroll = async (row: any) => {
    if (!supabase) return;
    if (!window.confirm("Delete this draft payslip?")) return;
    setError(null);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase
        .from("payroll")
        .delete()
        .eq("id", row.id);
      if (deleteError) throw deleteError;
      setNotice("Draft payslip deleted.");
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not delete the payslip.");
    }
  };

  const applyLeave = async () => {
    if (!supabase || !user) return;
    setError(null);
    setNotice(null);

    if (
      !leaveForm.leave_type_id ||
      !leaveForm.start_date ||
      !leaveForm.end_date ||
      !leaveForm.reason.trim()
    ) {
      setError("Leave type, dates and reason are required.");
      return;
    }
    if (totalLeaveDays <= 0) {
      setError("End date must be on or after the start date.");
      return;
    }

    setBusy(true);
    try {
      const { error: insertError } = await supabase
        .from("leave_applications")
        .insert([
          {
            user_id: user.id,
            leave_type_id: leaveForm.leave_type_id,
            start_date: leaveForm.start_date,
            end_date: leaveForm.end_date,
            total_days: totalLeaveDays,
            reason: leaveForm.reason.trim(),
            status: "pending",
          },
        ]);
      if (insertError) throw insertError;
      setLeaveModal(false);
      setLeaveForm({ ...emptyLeaveForm });
      setNotice("Leave application submitted.");
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not submit the leave application.");
    } finally {
      setBusy(false);
    }
  };

  const decideLeave = async (
    row: any,
    status: "approved" | "rejected",
    reason?: string
  ) => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const now = new Date().toISOString();
      const { error: updateError } = await supabase
        .from("leave_applications")
        .update({
          status,
          approved_by: user?.id || null,
          approved_at: now,
          rejection_reason:
            status === "rejected" ? (reason || "").trim() || null : null,
          updated_at: now,
        })
        .eq("id", row.id);
      if (updateError) throw updateError;
      setRejecting(null);
      setRejectReason("");
      setNotice(
        status === "approved" ? "Leave approved." : "Leave rejected."
      );
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not update the leave request.");
    } finally {
      setBusy(false);
    }
  };

  const cancelLeave = async (row: any) => {
    if (!supabase) return;
    if (!window.confirm("Cancel this leave request?")) return;
    setError(null);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase
        .from("leave_applications")
        .delete()
        .eq("id", row.id);
      if (deleteError) throw deleteError;
      setNotice("Leave request cancelled.");
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not cancel the leave request.");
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
              You don't have permission to view staff records.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Staff &amp; Payroll</h1>
          <p className="page-subtitle">
            Manage staff records, monthly payroll and leave requests
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab === "directory" && canManageStaff && (
            <Button onClick={openNewStaff}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Staff
            </Button>
          )}
          {tab === "payroll" && canManagePayroll && (
            <Button onClick={generatePayroll} disabled={busy}>
              <Wallet className="h-4 w-4" aria-hidden="true" />
              {busy ? "Generating…" : "Generate Payroll"}
            </Button>
          )}
          {tab === "leave" && (
            <Button onClick={() => setLeaveModal(true)}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Apply for Leave
            </Button>
          )}
        </div>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Staff sections"
      >
        <Button
          variant={tab === "directory" ? "default" : "outline"}
          onClick={() => setTab("directory")}
          role="tab"
          aria-selected={tab === "directory"}
        >
          <IdCard className="h-4 w-4" aria-hidden="true" />
          Directory
        </Button>
        <Button
          variant={tab === "payroll" ? "default" : "outline"}
          onClick={() => setTab("payroll")}
          role="tab"
          aria-selected={tab === "payroll"}
        >
          <Wallet className="h-4 w-4" aria-hidden="true" />
          Payroll
        </Button>
        <Button
          variant={tab === "leave" ? "default" : "outline"}
          onClick={() => setTab("leave")}
          role="tab"
          aria-selected={tab === "leave"}
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          Leave
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Something went wrong">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" title="Done">
          {notice}
        </Alert>
      )}

      {tab === "directory" && (
        <Card>
          <CardHeader>
            <CardTitle>Staff Directory</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by name, employee ID, department or designation…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4 text-fg-faint" />}
                className="w-full md:w-96"
              />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Designation</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Status</TableHead>
                      {canManageStaff && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell
                          colSpan={canManageStaff ? 9 : 8}
                          className="py-8 text-center text-fg-subtle"
                        >
                          Loading staff…
                        </TableCell>
                      </TableRow>
                    ) : filteredStaff.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={canManageStaff ? 9 : 8}
                          className="py-8 text-center text-fg-subtle"
                        >
                          {staff.length === 0
                            ? "No staff records yet."
                            : "No staff match your search."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredStaff.map((row) => {
                        const u = userOf(row);
                        return (
                          <TableRow key={row.id}>
                            <TableCell className="font-medium">
                              {row.employee_id}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {[u?.first_name, u?.last_name]
                                  .filter(Boolean)
                                  .join(" ") || "—"}
                              </div>
                              <div className="text-xs text-fg-subtle">
                                {u?.email || "No login linked"}
                              </div>
                            </TableCell>
                            <TableCell>
                              {row.departments?.name || "—"}
                            </TableCell>
                            <TableCell>{row.designation}</TableCell>
                            <TableCell className="capitalize">
                              {String(row.staff_type || "").replace("-", " ")}
                            </TableCell>
                            <TableCell>
                              {fmtDate(row.date_of_joining)}
                            </TableCell>
                            <TableCell>{row.phone || "—"}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  row.is_active ? "success" : "outline"
                                }
                              >
                                {row.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            {canManageStaff && (
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Edit ${fullName(row)}`}
                                    onClick={() => openEditStaff(row)}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Delete ${fullName(row)}`}
                                    className="text-state-danger hover:text-state-danger"
                                    onClick={() => deleteStaff(row)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "payroll" && (
        <Card>
          <CardHeader>
            <CardTitle>Payroll</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {canManagePayroll && (
                <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-sunken p-4 md:flex-row md:items-end">
                  <Select
                    label="Month"
                    value={String(payPeriod.month)}
                    onChange={(e) =>
                      setPayPeriod({
                        ...payPeriod,
                        month: Number(e.target.value),
                      })
                    }
                    className="md:w-40"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {new Date(2024, m - 1, 1).toLocaleString("en-IN", {
                          month: "long",
                        })}
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="Year"
                    value={String(payPeriod.year)}
                    onChange={(e) =>
                      setPayPeriod({
                        ...payPeriod,
                        year: Number(e.target.value),
                      })
                    }
                    className="md:w-32"
                  >
                    {Array.from(
                      { length: 5 },
                      (_, i) => new Date().getFullYear() - 2 + i
                    ).map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </Select>
                  <p className="text-sm text-fg-subtle md:pb-2">
                    Drafts use each staff member's basic salary. Edit a draft to
                    add allowances and deductions.
                  </p>
                </div>
              )}

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead>Basic</TableHead>
                      <TableHead>Deductions</TableHead>
                      <TableHead>Net Pay</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell
                          colSpan={8}
                          className="py-8 text-center text-fg-subtle"
                        >
                          Loading payroll…
                        </TableCell>
                      </TableRow>
                    ) : payroll.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={8}
                          className="py-8 text-center text-fg-subtle"
                        >
                          No payslips yet.
                          {canManagePayroll
                            ? " Choose a period and generate payroll."
                            : ""}
                        </TableCell>
                      </TableRow>
                    ) : (
                      payroll.map((row) => {
                        const staffRow = staff.find(
                          (s) => s.id === row.staff_id
                        );
                        const deductions =
                          Number(row.pf || 0) +
                          Number(row.esi || 0) +
                          Number(row.tds || 0) +
                          Number(row.other_deductions || 0);
                        return (
                          <TableRow key={row.id}>
                            <TableCell className="font-medium">
                              {staffRow?.employee_id || "—"}
                            </TableCell>
                            <TableCell>
                              {staffRow ? fullName(staffRow) : "—"}
                            </TableCell>
                            <TableCell>
                              {periodLabel(row.month, row.year)}
                            </TableCell>
                            <TableCell>{money(row.basic)}</TableCell>
                            <TableCell>{money(deductions)}</TableCell>
                            <TableCell className="font-medium">
                              {money(row.net_pay)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  row.status === "paid"
                                    ? "success"
                                    : row.status === "approved"
                                      ? "info"
                                      : "outline"
                                }
                              >
                                {row.status}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                {canManagePayroll &&
                                  row.status === "draft" && (
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label="Edit payslip"
                                      onClick={() => openEditPayroll(row)}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  )}
                                {canApprovePayroll &&
                                  row.status === "draft" && (
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        setPayrollStatus(row, "approved")
                                      }
                                      disabled={busy}
                                    >
                                      <Check
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                      />
                                      Approve
                                    </Button>
                                  )}
                                {canApprovePayroll &&
                                  row.status === "approved" && (
                                    <Button
                                      size="sm"
                                      onClick={() => openMarkPaid(row)}
                                      disabled={busy}
                                    >
                                      Mark paid
                                    </Button>
                                  )}
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="View payslip"
                                  title="View payslip"
                                  onClick={() =>
                                    navigate(`/receipts/payslip/${row.id}`)
                                  }
                                >
                                  <FileText className="h-4 w-4" />
                                </Button>
                                {canManagePayroll &&
                                  row.status === "draft" && (
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label="Delete draft payslip"
                                      className="text-state-danger hover:text-state-danger"
                                      onClick={() => deletePayroll(row)}
                                    >
                                      <Trash2 className="h-4 w-4" />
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
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "leave" && (
        <Card>
          <CardHeader>
            <CardTitle>Leave Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {leaveTypes.length === 0 && (
                <Alert variant="warning" title="Leave types missing">
                  Run the Phase 1 SQL patch to add the default leave types.
                </Alert>
              )}
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Applicant</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>From</TableHead>
                      <TableHead>To</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-fg-subtle"
                        >
                          Loading leave requests…
                        </TableCell>
                      </TableRow>
                    ) : leaves.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-fg-subtle"
                        >
                          No leave requests yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      leaves.map((row) => {
                        const u = userOf(row);
                        return (
                          <TableRow key={row.id}>
                            <TableCell>
                              <div className="font-medium">
                                {[u?.first_name, u?.last_name]
                                  .filter(Boolean)
                                  .join(" ") || "—"}
                              </div>
                              <div className="text-xs text-fg-subtle">
                                {u?.email || ""}
                              </div>
                            </TableCell>
                            <TableCell>
                              {row.leave_types?.name || "—"}
                            </TableCell>
                            <TableCell>{fmtDate(row.start_date)}</TableCell>
                            <TableCell>{fmtDate(row.end_date)}</TableCell>
                            <TableCell>{row.total_days}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  row.status === "approved"
                                    ? "success"
                                    : row.status === "rejected"
                                      ? "danger"
                                      : row.status === "cancelled"
                                        ? "outline"
                                        : "warning"
                                }
                              >
                                {row.status}
                              </Badge>
                              {row.status === "rejected" &&
                                row.rejection_reason && (
                                  <div className="mt-1 max-w-[16rem] text-xs text-fg-subtle">
                                    {row.rejection_reason}
                                  </div>
                                )}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                {canApproveLeave &&
                                  row.status === "pending" && (
                                    <>
                                      <Button
                                        size="sm"
                                        onClick={() =>
                                          decideLeave(row, "approved")
                                        }
                                        disabled={busy}
                                      >
                                        <Check
                                          className="h-4 w-4"
                                          aria-hidden="true"
                                        />
                                        Approve
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-state-danger hover:text-state-danger"
                                        onClick={() => {
                                          setRejecting(row);
                                          setRejectReason("");
                                        }}
                                        disabled={busy}
                                      >
                                        <X
                                          className="h-4 w-4"
                                          aria-hidden="true"
                                        />
                                        Reject
                                      </Button>
                                    </>
                                  )}
                                {row.user_id === user?.id &&
                                  row.status === "pending" && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => cancelLeave(row)}
                                      disabled={busy}
                                    >
                                      Cancel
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
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add / edit staff */}
      <Modal
        isOpen={staffModal}
        onClose={() => {
          setStaffModal(false);
          setEditingStaff(null);
        }}
        title={editingStaff ? "Edit Staff Member" : "Add Staff Member"}
        description="Link a staff record to a login to give the person access."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setStaffModal(false);
                setEditingStaff(null);
              }}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={saveStaff} disabled={busy}>
              {busy ? "Saving…" : "Save Staff"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label="Linked Login"
            value={staffForm.user_id}
            helper={
              canManageStaff
                ? "Optional. Create the login under User Management first."
                : undefined
            }
            onChange={(e) =>
              setStaffForm({ ...staffForm, user_id: e.target.value })
            }
          >
            <option value="">No login linked</option>
            {linkableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {[u.first_name, u.last_name].filter(Boolean).join(" ") ||
                  u.email}{" "}
                — {u.email} ({u.role})
              </option>
            ))}
          </Select>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Employee ID *
            </span>
            <Input
              value={staffForm.employee_id}
              onChange={(e) =>
                setStaffForm({ ...staffForm, employee_id: e.target.value })
              }
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Designation *
            </span>
            <Input
              value={staffForm.designation}
              onChange={(e) =>
                setStaffForm({ ...staffForm, designation: e.target.value })
              }
              placeholder="Assistant Professor"
            />
          </label>

          <Select
            label="Department"
            value={staffForm.department_id}
            onChange={(e) =>
              setStaffForm({ ...staffForm, department_id: e.target.value })
            }
          >
            <option value="">No department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>

          <Select
            label="Staff Type"
            value={staffForm.staff_type}
            onChange={(e) =>
              setStaffForm({ ...staffForm, staff_type: e.target.value })
            }
          >
            <option value="teaching">Teaching</option>
            <option value="non-teaching">Non-teaching</option>
            <option value="administrative">Administrative</option>
          </Select>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Qualification
            </span>
            <Input
              value={staffForm.qualification}
              onChange={(e) =>
                setStaffForm({ ...staffForm, qualification: e.target.value })
              }
              placeholder="M.Tech, Ph.D"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Experience (years)
            </span>
            <Input
              type="number"
              min="0"
              value={staffForm.experience_years}
              onChange={(e) =>
                setStaffForm({
                  ...staffForm,
                  experience_years: e.target.value,
                })
              }
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Date of Joining *
            </span>
            <Input
              type="date"
              value={staffForm.date_of_joining}
              onChange={(e) =>
                setStaffForm({ ...staffForm, date_of_joining: e.target.value })
              }
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Date of Birth
            </span>
            <Input
              type="date"
              value={staffForm.date_of_birth}
              onChange={(e) =>
                setStaffForm({ ...staffForm, date_of_birth: e.target.value })
              }
            />
          </label>

          <Select
            label="Gender"
            value={staffForm.gender}
            onChange={(e) =>
              setStaffForm({ ...staffForm, gender: e.target.value })
            }
          >
            <option value="">Not specified</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </Select>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Phone
            </span>
            <Input
              value={staffForm.phone}
              onChange={(e) =>
                setStaffForm({ ...staffForm, phone: e.target.value })
              }
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Emergency Contact
            </span>
            <Input
              value={staffForm.emergency_contact}
              onChange={(e) =>
                setStaffForm({
                  ...staffForm,
                  emergency_contact: e.target.value,
                })
              }
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Salary Scale
            </span>
            <Input
              value={staffForm.salary_scale}
              onChange={(e) =>
                setStaffForm({ ...staffForm, salary_scale: e.target.value })
              }
              placeholder="Academic Level 10"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Basic Salary (₹)
            </span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={staffForm.basic_salary}
              onChange={(e) =>
                setStaffForm({ ...staffForm, basic_salary: e.target.value })
              }
            />
          </label>

          <Select
            label="Status"
            value={staffForm.is_active}
            onChange={(e) =>
              setStaffForm({ ...staffForm, is_active: e.target.value })
            }
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>

          <label className="block space-y-1.5 md:col-span-2">
            <span className="block text-sm font-medium text-fg">
              Address
            </span>
            <Textarea
              rows={2}
              value={staffForm.address}
              onChange={(e) =>
                setStaffForm({ ...staffForm, address: e.target.value })
              }
            />
          </label>
        </div>
      </Modal>

      {/* Edit payslip */}
      <Modal
        isOpen={payrollModal}
        onClose={() => {
          setPayrollModal(false);
          setEditingPayroll(null);
        }}
        title="Edit Payslip"
        description={
          editingPayroll
            ? `${periodLabel(
                editingPayroll.month,
                editingPayroll.year
              )} · ${fullName(
                staff.find((s) => s.id === editingPayroll.staff_id) || {}
              )}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setPayrollModal(false);
                setEditingPayroll(null);
              }}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={savePayroll} disabled={busy}>
              {busy ? "Saving…" : "Save Payslip"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(
            [
              ["basic", "Basic (₹)"],
              ["da", "DA (₹)"],
              ["hra", "HRA (₹)"],
              ["pf", "PF (₹)"],
              ["esi", "ESI (₹)"],
              ["tds", "TDS (₹)"],
              ["other_deductions", "Other Deductions (₹)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block space-y-1.5">
              <span className="block text-sm font-medium text-fg">
                {label}
              </span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={payrollForm[key]}
                onChange={(e) =>
                  setPayrollForm({ ...payrollForm, [key]: e.target.value })
                }
              />
            </label>
          ))}
          <div className="rounded-lg border border-line bg-surface-sunken p-4 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-fg-muted">
                Net Pay
              </span>
              <span className="font-display text-xl font-semibold text-fg">
                {money(calcNet(payrollForm))}
              </span>
            </div>
          </div>
        </div>
      </Modal>

      {/* Mark payroll paid */}
      <Modal
        isOpen={!!payTarget}
        onClose={() => {
          setPayTarget(null);
          setPayProof(null);
        }}
        title="Mark Payroll Paid"
        description={
          payTarget
            ? `${periodLabel(payTarget.month, payTarget.year)} · ${fullName(
                staff.find((s) => s.id === payTarget.staff_id) || {}
              )}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setPayTarget(null);
                setPayProof(null);
              }}
              disabled={paySaving}
            >
              Cancel
            </Button>
            <Button onClick={handleMarkPaid} disabled={paySaving}>
              {paySaving ? "Saving…" : "Mark paid"}
            </Button>
          </>
        }
      >
        {payTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-surface-sunken px-4 py-3">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-fg-muted">Net pay</span>
                <span className="font-display text-lg font-semibold text-fg">
                  {money(payTarget.net_pay)}
                </span>
              </div>
            </div>

            <Select
              label="Payment mode"
              value={payForm.mode}
              onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })}
              required
            >
              <option value="bank_transfer">Bank transfer</option>
              <option value="upi">UPI</option>
              <option value="cheque">Cheque</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </Select>

            <Input
              label="Payment reference"
              value={payForm.reference}
              onChange={(e) =>
                setPayForm({ ...payForm, reference: e.target.value })
              }
              placeholder={
                payForm.mode === "cash"
                  ? "Optional for cash"
                  : "UTR, cheque number or transfer reference"
              }
              helper={
                payForm.mode === "cash"
                  ? undefined
                  : "Required so the payment can be traced later."
              }
            />

            <div>
              <label
                htmlFor="payroll-proof"
                className="mb-1.5 block text-sm font-medium text-fg"
              >
                Payment proof
              </label>
              <input
                id="payroll-proof"
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setPayProof(e.target.files?.[0] || null)}
                className="block w-full cursor-pointer rounded-md border border-line bg-surface-raised text-sm text-fg-subtle file:mr-3 file:cursor-pointer file:border-0 file:bg-state-primary-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-state-primary hover:file:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary"
              />
              <p className="mt-1 text-xs text-fg-faint">
                JPG, PNG or PDF · up to 5 MB.{" "}
                {payProof
                  ? `Selected: ${payProof.name}`
                  : "Attach the bank advice or UPI confirmation."}
              </p>
            </div>

            <Textarea
              label="Internal note"
              value={payForm.notes}
              onChange={(e) =>
                setPayForm({ ...payForm, notes: e.target.value })
              }
              rows={2}
              placeholder="Optional"
            />

            <Alert variant="info">
              Marking paid is final for this payslip. The staff member can print
              it immediately.
            </Alert>
          </div>
        )}
      </Modal>

      {/* Apply for leave */}
      <Modal
        isOpen={leaveModal}
        onClose={() => setLeaveModal(false)}
        title="Apply for Leave"
        description="Submit a leave request for approval."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setLeaveModal(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={applyLeave} disabled={busy}>
              {busy ? "Submitting…" : "Submit Request"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Leave Type"
            value={leaveForm.leave_type_id}
            onChange={(e) =>
              setLeaveForm({ ...leaveForm, leave_type_id: e.target.value })
            }
          >
            <option value="">Select leave type…</option>
            {leaveTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-fg">
                From
              </span>
              <Input
                type="date"
                value={leaveForm.start_date}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, start_date: e.target.value })
                }
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-fg">
                To
              </span>
              <Input
                type="date"
                value={leaveForm.end_date}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, end_date: e.target.value })
                }
              />
            </label>
          </div>
          <p className="text-sm text-fg-subtle">
            {totalLeaveDays > 0
              ? `${totalLeaveDays} day${totalLeaveDays === 1 ? "" : "s"}`
              : "Choose a valid date range."}
          </p>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium text-fg">
              Reason
            </span>
            <Textarea
              rows={3}
              value={leaveForm.reason}
              onChange={(e) =>
                setLeaveForm({ ...leaveForm, reason: e.target.value })
              }
              placeholder="Why do you need this leave?"
            />
          </label>
        </div>
      </Modal>

      {/* Reject leave */}
      <Modal
        isOpen={!!rejecting}
        onClose={() => {
          setRejecting(null);
          setRejectReason("");
        }}
        title="Reject Leave Request"
        description={
          rejecting
            ? `Applicant: ${fullName(
                leaves.find((l) => l.id === rejecting.id) || {}
              )}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setRejecting(null);
                setRejectReason("");
              }}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                rejecting &&
                decideLeave(rejecting, "rejected", rejectReason)
              }
              disabled={busy}
            >
              {busy ? "Rejecting…" : "Reject Request"}
            </Button>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-fg">
            Reason for rejection
          </span>
          <Textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why the request is being rejected."
          />
        </label>
      </Modal>
    </div>
  );
};

export default Staff;
