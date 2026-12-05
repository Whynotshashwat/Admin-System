import * as React from "react";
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

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]" />
      </div>
    );
  }

  const role = user?.role as string | undefined;

  const isFinance = hasAnyRole(role, FINANCE_ROLES);
  const isAcademic = hasAnyRole(role, ACADEMIC_ROLES);
  const isStudent = hasAnyRole(role, STUDENT_ROLES);

  const stats: StatCard[] = [];
  if (isFinance) {
    stats.push(
      { title: "Fee Collection", value: "₹48.2L", delta: "12% vs last month", icon: CreditCard, color: "primary" },
      { title: "Pending Dues", value: "₹6.4L", delta: "42 students", icon: AlertCircle, color: "danger" },
      { title: "Scholarships", value: "₹1.8L", delta: "36 awarded", icon: CheckCircle, color: "success" }
    );
  }
  if (isAcademic) {
    stats.push(
      { title: "Classes Today", value: "14", delta: "3 substitutions", icon: Calendar, color: "primary" },
      { title: "Attendance Avg", value: "88%", delta: "+2% vs week", icon: CheckCircle, color: "success" },
      { title: "Pending Marks", value: "4", delta: "awaiting entry", icon: AlertCircle, color: "warning" as any }
    );
  }
  if (isStudent) {
    stats.push(
      { title: "My Attendance", value: "87%", delta: "above threshold", icon: CheckCircle, color: "success" },
      { title: "Fee Dues", value: "₹0", delta: "cleared", icon: CreditCard, color: "primary" },
      { title: "Pending Results", value: "2", delta: "published", icon: AlertCircle, color: "warning" as any }
    );
  }
  if (stats.length === 0) {
    stats.push(
      { title: "Overview", value: "—", icon: BookOpen, color: "primary" }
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
            {role || "User"}
          </Badge>
        </div>
      </div>

      {role === "student" || role === "parent" ? (
        <Alert variant="info" title="Portal view">
          You are viewing a personal portal. You can see your own attendance,
          marks, fee status, and library records. Official record changes must be
          requested through the registrar.
        </Alert>
      ) : null}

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
