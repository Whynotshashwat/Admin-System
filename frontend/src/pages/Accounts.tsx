import { useEffect, useState } from "react";
import { CreditCard, Plus, FileText, AlertCircle, CheckCircle, Edit } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole, FINANCE_ROLES } from "@/lib/auth";

export const Accounts = () => {
  const { user, isLoading } = useAuth();
  const [fees, setFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("fees");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "accounts_officer", "cashier", "registrar", "system_admin"]);
  const canView = hasAnyRole(role, [...FINANCE_ROLES, "registrar", "vice_principal", "system_admin"]);

  useEffect(() => {
    const loadData = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const [fData, pData] = await Promise.all([
          supabase.from("fees").select("*, students(enrollment_no, first_name, last_name)").order("created_at", { ascending: false }).limit(100),
          supabase.from("fee_payments").select("*, fees(fee_type, amount)").order("created_at", { ascending: false }).limit(50),
        ]);
        if (fData.error) throw fData.error;
        if (pData.error) throw pData.error;
        setFees(fData.data || []);
        setPayments(pData.data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load accounts data");
      }
    };
    loadData();
  }, [user, isSupabaseConfigured, supabase]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg text-center">
          <div className="p-8">
            <h2 className="text-xl font-semibold serif text-slate-900">Access Denied</h2>
            <p className="mt-2 text-slate-500">You don't have permission to view accounts.</p>
          </div>
        </Card>
      </div>
    );
  }

  const totalDue = fees.reduce((sum, f) => sum + Number(f.amount), 0);
  const totalPaid = fees.reduce((sum, f) => sum + Number(f.paid_amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Accounts Management</h1>
          <p className="text-sm text-slate-500">Manage fees, payments, and financial records</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => alert("Record payment coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Record Payment
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Total Fees Due</p>
                <p className="text-2xl font-bold text-slate-900">₹{(totalDue / 100000).toFixed(2)}L</p>
              </div>
              <CreditCard className="h-8 w-8 text-primary-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Total Paid</p>
                <p className="text-2xl font-bold text-slate-900">₹{(totalPaid / 100000).toFixed(2)}L</p>
              </div>
              <CheckCircle className="h-8 w-8 text-success-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Pending Dues</p>
                <p className="text-2xl font-bold text-danger-600">
                  ₹{((totalDue - totalPaid) / 100000).toFixed(2)}L
                </p>
              </div>
              <AlertCircle className="h-8 w-8 text-danger-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        <Button
          variant={activeTab === "fees" ? "default" : "outline"}
          onClick={() => setActiveTab("fees")}
        >
          <FileText className="h-4 w-4 mr-2" /> Fee Records
        </Button>
        <Button
          variant={activeTab === "payments" ? "default" : "outline"}
          onClick={() => setActiveTab("payments")}
        >
          <CreditCard className="h-4 w-4 mr-2" /> Payments
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{activeTab === "fees" ? "Fee Records" : "Payment History"}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {activeTab === "fees" && (
                    <>
                      <TableHead>Student</TableHead>
                      <TableHead>Fee Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Paid</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "payments" && (
                    <>
                      <TableHead>Fee Type</TableHead>
                      <TableHead>Amount Paid</TableHead>
                      <TableHead>Payment Date</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead>Receipt No</TableHead>
                      <TableHead>Received By</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  let data: any[] = [];
                  if (activeTab === "fees") data = fees;
                  if (activeTab === "payments") data = payments;
                  return data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 7 : 6} className="text-center py-8">
                        No records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.map((item) => (
                      <TableRow key={item.id}>
                        {activeTab === "fees" && (
                          <>
                            <TableCell>
                              <div className="font-medium">
                                {item.students?.first_name} {item.students?.last_name}
                              </div>
                            </TableCell>
                            <TableCell>{item.fee_type}</TableCell>
                            <TableCell>₹{item.amount}</TableCell>
                            <TableCell>₹{item.paid_amount}</TableCell>
                            <TableCell>{item.due_date}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  item.status === "paid"
                                    ? "success"
                                    : item.status === "overdue"
                                    ? "danger"
                                    : "warning"
                                }
                              >
                                {item.status}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit fee")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "payments" && (
                          <>
                            <TableCell>{item.fees?.fee_type || "—"}</TableCell>
                            <TableCell>₹{item.amount}</TableCell>
                            <TableCell>{item.payment_date}</TableCell>
                            <TableCell>{item.payment_mode}</TableCell>
                            <TableCell>{item.receipt_no}</TableCell>
                            <TableCell>{item.received_by}</TableCell>
                          </>
                        )}
                      </TableRow>
                    ))
                  )}
                )()}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Accounts;
