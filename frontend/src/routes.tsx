import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/layout/Sidebar";
import { Login } from "@/pages/Login";
import { Dashboard } from "@/pages/Dashboard";
import { Debug } from "@/pages/Debug";
import { NotFound } from "@/pages/NotFound";
import type { Role } from "@/types";
import { hasAnyRole } from "@/lib/auth";

// Route definition with required roles
interface RouteDef {
  path: string;
  element: React.ReactNode;
  roles?: Role[]; // if undefined, any authenticated user can access
  layout?: boolean; // wrap in Layout
  public?: boolean; // no auth required (login)
}

const routes: RouteDef[] = [
  { path: "/login", element: <Login />, public: true, layout: false },
  { path: "/debug", element: <Debug />, public: true, layout: false },
  {
    path: "/dashboard",
    element: <Dashboard />,
    roles: [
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
    ],
    layout: true,
  },
  // Module routes — scaffolded; wire real pages as modules are implemented
  { path: "/students", element: <Dashboard />, roles: ["board", "principal", "dean", "registrar", "hod", "teacher", "accounts_officer", "librarian", "admin_staff"], layout: true },
  { path: "/academics", element: <Dashboard />, roles: ["board", "principal", "dean", "hod", "teacher", "registrar"], layout: true },
  { path: "/attendance", element: <Dashboard />, roles: ["board", "principal", "dean", "hod", "teacher", "registrar", "admin_staff"], layout: true },
  { path: "/examinations", element: <Dashboard />, roles: ["board", "principal", "dean", "exam_controller", "hod", "teacher", "registrar"], layout: true },
  { path: "/library", element: <Dashboard />, roles: ["board", "principal", "librarian", "dean", "registrar", "hod"], layout: true },
  { path: "/accounts", element: <Dashboard />, roles: ["board", "principal", "accounts_officer", "cashier", "registrar", "vice_principal"], layout: true },
  { path: "/placement", element: <Dashboard />, roles: ["board", "principal", "dean", "hod", "teacher"], layout: true },
  { path: "/messages", element: <Dashboard />, roles: ["board", "principal", "dean", "hod", "teacher", "student", "parent", "registrar", "admin_staff"], layout: true },
  { path: "/settings", element: <Dashboard />, roles: ["board", "principal", "system_admin", "registrar"], layout: true },
  { path: "*", element: <NotFound />, layout: false },
];

// Role-aware route wrapper: enforces auth + role, wraps in Layout when needed
const RoleRoute: React.FC<{ route: RouteDef }> = ({ route }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return null;

  // Public routes (login)
  if (route.public) {
    if (isAuthenticated) return <Navigate to="/dashboard" replace />;
    return <>{route.element}</>;
  }

  // Require authentication
  if (!isAuthenticated || !user) {
    return <Navigate to={`/login?from=${encodeURIComponent(location.pathname)}`} replace />;
  }

  // Require role
  if (route.roles && !hasAnyRole(user.role as Role | undefined, route.roles)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (route.layout) {
    return <Layout>{route.element}</Layout>;
  }
  return route.element;
};

export function AppRoutes() {
  return (
    <>
      {routes.map((route) => (
        <RoleRoute key={route.path} route={route} />
      ))}
    </>
  );
}
