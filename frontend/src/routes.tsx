import { Navigate, Routes, Route, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Sidebar";
import { Login } from "@/pages/Login";
import { Dashboard } from "@/pages/Dashboard";
import { Debug } from "@/pages/Debug";
import { NotFound } from "@/pages/NotFound";
import type { Role } from "@/types";
import { hasAnyRole } from "@/lib/auth";

/**
 * Protected route wrapper — enforces authentication + role-based access.
 * Only renders children if user is authenticated and has required role.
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

      {/* Public: debug */}
      <Route path="/debug" element={<Debug />} />

      {/* Protected routes */}
      <Route
        element={
          <Layout>
            <ProtectedRoute roles={ALL_AUTH_ROLES}>
              <Outlet />
            </ProtectedRoute>
          </Layout>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/students" element={<Dashboard />} />
        <Route path="/academics" element={<Dashboard />} />
        <Route path="/attendance" element={<Dashboard />} />
        <Route path="/examinations" element={<Dashboard />} />
        <Route path="/library" element={<Dashboard />} />
        <Route path="/accounts" element={<Dashboard />} />
        <Route path="/placement" element={<Dashboard />} />
        <Route path="/messages" element={<Dashboard />} />
        <Route path="/settings" element={<Dashboard />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Fallback for unmatched paths */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
