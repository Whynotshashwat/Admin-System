import { Navigate, Routes, Route } from "react-router-dom";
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
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/academics"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/examinations"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/library"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/accounts"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/placement"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute roles={ALL_AUTH_ROLES}>
            <Layout>
              <Dashboard />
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
