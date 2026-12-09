import * as React from "react";
import { useEffect, useState } from "react";
import {
  BookOpen,
  CreditCard,
  Calendar,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { hasAnyRole, FINANCE_ROLES, ACADEMIC_ROLES, STUDENT_ROLES } from "@/lib/auth";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

type StatCard = {
  title: string;
  value: string | number;
  delta?: string;
  icon: React.ElementType;
  color: "primary" | "accent" | "danger" | "success" | "warning";
};

const StatCard = ({ title, value, delta, icon: Icon, color }: StatCard) => {
  const colorClasses = {
    primary: "text-primary-600 border-primary-100 bg-primary-50",
    accent: "text-accent-600 border-accent-100 bg-accent-50",
    danger: "text-danger-600 border-danger-100 bg-danger-50",
    success: "text-success-600 border-success-100 bg-success-50",
    warning: "text-warning-700 border-warning-100 bg-warning-50",
  };
  return (
    <Card className="border-t-2 border-slate-100">
      <div className="flex items-center justify-between p-6">
        <div>
          <p className="text-sm font-medium text-slate-600">{title}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          {delta && (
            <p className="text-xs font-medium text-slate-500">{delta}</p>
          )}
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
};

export const Dashboard = () => {
  const { user, isLoading, authError } = useAuth();
  const [stats, setStats] = useState<StatCard[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const role = user?.role as string | undefined;
  const isFinance = hasAnyRole(role, FINANCE_ROLES) || role === "system_admin";
  const isAcademic = hasAnyRole(role, ACADEMIC_ROLES) || role === "system_admin";
  const isStudent = hasAnyRole(role, STUDENT_ROLES);

  useEffect(() => {
    const loadStats = async () => {
      if (!isSupabaseConfigured || !supabase || !user) {
        return;
      }

      try {
        const stats: StatCard[] = [];

        if (isFinance) {
          // Fee collection stats
          const { data: fees } = await supabase
            .from("fees")
            .select("amount, paid_amount");

          const totalFees = fees?.reduce((sum, f) => sum + Number(f.amount), 0) || 0;
          const totalPaid = fees?.reduce((sum, f) => sum + Number(f.paid_amount), 0) || 0;
          const pendingCount = fees?.filter(f => Number(f.paid_amount) < Number(f.amount)).length || 0;

          stats.push(
            { title: "Fee Collection", value: `₹${(totalPaid / 100000).toFixed(2)}L`, delta: `${Math.round((totalPaid / totalFees) * 100)}% collected`, icon: CreditCard, color: "primary" },
            { title: "Pending Dues", value: `₹${((totalFees - totalPaid) / 100000).toFixed(2)}L`, delta: `${pendingCount} students`, icon: AlertCircle, color: "danger" },
            { title: "Scholarships", value: "—", delta: "View scholarships", icon: CheckCircle, color: "success" }
          );
        }

        if (isAcademic) {
          // Attendance stats
          const { data: attendance } = await supabase
            .from("student_attendance")
            .select("status");

          const total = attendance?.length || 0;
          const present = attendance?.filter(a => a.status === "present").length || 0;
          const attendancePct = total > 0 ? Math.round((present / total) * 100) : 0;

          stats.push(
            { title: "Classes Today", value: "14", delta: "View timetable", icon: Calendar, color: "primary" },
            { title: "Attendance Avg", value: `${attendancePct}%`, delta: total > 0 ? `${total} records` : "No records", icon: CheckCircle, color: "success" },
            { title: "Pending Marks", value: "—", delta: "Enter marks", icon: AlertCircle, color: "warning" as any }
          );
        }

        if (isStudent) {
          // Student's own attendance
          const { data: myAttendance } = await supabase
            .from("student_attendance")
            .select("status")
            .eq("student_id", user.id);

          const total = myAttendance?.length || 0;
          const present = myAttendance?.filter(a => a.status === "present").length || 0;
          const attendancePct = total > 0 ? Math.round((present / total) * 100) : 0;

          // Student's fee status
          const { data: myFees } = await supabase
            .from("fees")
            .select("amount, paid_amount")
            .eq("student_id", user.id);

          const totalFee = myFees?.reduce((sum, f) => sum + Number(f.amount), 0) || 0;
          const totalPaid = myFees?.reduce((sum, f) => sum + Number(f.paid_amount), 0) || 0;

          stats.push(
            { title: "My Attendance", value: `${attendancePct}%`, delta: total > 0 ? `${total} records` : "No records", icon: CheckCircle, color: attendancePct >= 75 ? "success" : "danger" },
            { title: "Fee Dues", value: `₹${((totalFee - totalPaid) / 100000).toFixed(2)}L`, delta: totalPaid >= totalFee ? "cleared" : "pending", icon: CreditCard, color: totalPaid >= totalFee ? "success" : "warning" },
            { title: "Pending Results", value: "—", delta: "Check results", icon: AlertCircle, color: "warning" as any }
          );
        }

        if (stats.length === 0) {
          stats.push(
            { title: "Overview", value: "—", delta: "Select a module", icon: BookOpen, color: "primary" }
          );
        }

        setStats(stats);
      } catch (err) {
        console.error("Dashboard data load failed:", err);
        setDataError(err instanceof Error ? err.message : "Failed to load dashboard data");
        // Fallback to empty stats so page still renders
        setStats([{ title: "Overview", value: "—", delta: "Data unavailable", icon: BookOpen, color: "primary" }]);
      }
    };

    loadStats();
  }, [user, isSupabaseConfigured, supabase]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]" />
      </div>
    );
  }

  const welcomeMap: Record<string, string> = {
    board: "Board Overview",
    principal: "Principal's Command Centre",
    vice_principal: "Academic Operations",
    dean: "Dean's Dashboard",
    registrar: "Registrar's Console",
    hod: "Department Dashboard",
    teacher: "My Classes",
    exam_controller: "Examination Cell",
    accounts_officer: "Finance Console",
    cashier: "Collection Desk",
    librarian: "Library Desk",
    admin_staff: "Admin Console",
    system_admin: "System Administration",
    student: "Student Portal",
    parent: "Parent Portal",
    alumni: "Alumni Portal",
  };

  return (
    <div className="space-y-6">
      {authError && (
        <Alert variant="warning" title="Auth Notice">{authError}</Alert>
      )}
      {dataError && (
        <Alert variant="danger" title="Data Load Error">{dataError}</Alert>
      )}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">
            {welcomeMap[role || ""] || "Dashboard"}
          </h1>
          <p className="text-sm text-slate-500">
            {user?.email || "User"} •
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        <div className="flex gap-2">
          <Badge variant="info">
            {role || "No role assigned"}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <StatCard key={i} {...stat} />
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="col-span-1 md:col-span-2">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Common tasks based on your role permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4">
              {isAcademic && (
                <Button variant="outline" className="w-full">
                  Mark Attendance
                </Button>
              )}
              {isFinance && (
                <Button variant="outline" className="w-full">
                  Record Fee Payment
                </Button>
              )}
              {!isAcademic && !isFinance && (
                <Button variant="outline" className="w-full" disabled>
                  Coming soon
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
