import { Navigate, Routes, Route } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Sidebar";
import { Login } from "@/pages/Login";
import { Registration } from "@/pages/Registration";
import { Dashboard } from "@/pages/Dashboard";
import { Debug } from "@/pages/Debug";
import { NotFound } from "@/pages/NotFound";
import { Students } from "@/pages/Students";
import { Staff } from "@/pages/Staff";
import { Academics } from "@/pages/Academics";
import { Attendance } from "@/pages/Attendance";
import { Examinations } from "@/pages/Examinations";
import { Library } from "@/pages/Library";
import { Accounts } from "@/pages/Accounts";
import { Placement } from "@/pages/Placement";
import { Messages } from "@/pages/Messages";
import { Settings } from "@/pages/Settings";
import { AdminUsers } from "@/pages/AdminUsers";
import { MyFees } from "@/pages/MyFees";
import { FeeReceipt } from "@/pages/FeeReceipt";
import { Payslip } from "@/pages/Payslip";
import type { Role } from "@/types";
import { hasAnyRole } from "@/lib/auth";

/**
 * Protected route wrapper — enforces authentication + role-based access.
 * Wraps a single route element.
 */
const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: Role[] }> = ({
  children,
  roles,
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return null;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !hasAnyRole(user.role as Role | undefined, roles)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const ALL_AUTH_ROLES: Role[] = [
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
  "student",
  "parent",
  "alumni",
];

export function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      {/* Public: login */}
      <Route
        path="/login"
        element={
          isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Login />
          )
        }
      />

      {/* Public: registration */}
      <Route path="/register" element={<Registration />} />

      {/* Public: debug */}
      <Route path="/debug" element={<Debug />} />

      {/* Protected routes — each wrapped individually */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/students"
        element={
          <ProtectedRoute roles={["board", "principal", "dean", "registrar", "hod", "teacher", "accounts_officer", "librarian", "admin_staff", "system_admin"]}>
            <Layout>
              <Students />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff"
        element={
          <ProtectedRoute
            roles={[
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
            ]}
          >
            <Layout>
              <Staff />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/academics"
        element={
          <ProtectedRoute roles={["board", "principal", "dean", "hod", "teacher", "registrar", "system_admin"]}>
            <Layout>
              <Academics />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute roles={["board", "principal", "dean", "hod", "teacher", "registrar", "admin_staff", "system_admin"]}>
            <Layout>
              <Attendance />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/examinations"
        element={
          <ProtectedRoute roles={["board", "principal", "dean", "exam_controller", "hod", "teacher", "registrar", "system_admin"]}>
            <Layout>
              <Examinations />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/library"
        element={
          <ProtectedRoute roles={["board", "principal", "librarian", "dean", "registrar", "hod", "system_admin"]}>
            <Layout>
              <Library />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/accounts"
        element={
          <ProtectedRoute roles={["board", "principal", "accounts_officer", "cashier", "registrar", "vice_principal", "system_admin"]}>
            <Layout>
              <Accounts />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/placement"
        element={
          <ProtectedRoute roles={["board", "principal", "dean", "hod", "teacher", "system_admin"]}>
            <Layout>
              <Placement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Messages />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-fees"
        element={
          <ProtectedRoute roles={["student", "parent"]}>
            <Layout>
              <MyFees />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/receipts/fee/:id"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <FeeReceipt />
          </ProtectedRoute>
        }
      />
      <Route
        path="/receipts/payslip/:id"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Payslip />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute roles={["board", "principal", "system_admin", "registrar"]}>
            <Layout>
              <Settings />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute roles={["board", "principal", "system_admin", "registrar"]}>
            <Layout>
              <AdminUsers />
            </Layout>
          </ProtectedRoute>
        }
      />

      {/* Root redirect to dashboard */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Fallback for unmatched paths */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
