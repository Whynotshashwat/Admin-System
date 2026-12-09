import { ReactNode, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  FileText,
  CreditCard,
  Briefcase,
  Shield,
  LogOut,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
} from "lucide-react";
import type { Role } from "@/types";
import { hasAnyRole } from "@/lib/auth";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["board", "principal", "dean", "hod", "teacher", "accounts_officer", "librarian", "admin_staff", "registrar", "exam_controller", "vice_principal"] },
  { label: "Students", href: "/students", icon: Users, roles: ["board", "principal", "dean", "registrar", "hod", "teacher", "accounts_officer", "admin_staff", "librarian"] },
  { label: "Academics", href: "/academics", icon: GraduationCap, roles: ["board", "principal", "dean", "hod", "teacher", "registrar"] },
  { label: "Attendance", href: "/attendance", icon: Calendar, roles: ["board", "principal", "dean", "hod", "teacher", "registrar", "admin_staff"] },
  { label: "Examinations", href: "/examinations", icon: FileText, roles: ["board", "principal", "dean", "exam_controller", "hod", "teacher", "registrar"] },
  { label: "Library", href: "/library", icon: BookOpen, roles: ["board", "principal", "librarian", "dean", "registrar", "hod"] },
  { label: "Accounts", href: "/accounts", icon: CreditCard, roles: ["board", "principal", "accounts_officer", "cashier", "registrar", "vice_principal"] },
  { label: "Placement", href: "/placement", icon: Briefcase, roles: ["board", "principal", "dean", "hod", "teacher"] },
  { label: "Messages", href: "/messages", icon: MessageCircle, roles: ["board", "principal", "dean", "hod", "teacher", "student", "parent", "registrar", "admin_staff"] },
  { label: "Settings", href: "/settings", icon: Shield, roles: ["board", "principal", "system_admin", "registrar"] },
];

export const Sidebar = ({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = user?.role as Role | undefined;

  // system_admin is an IT superuser: show every module, matching routes.tsx.
  const visibleItems = NAV_ITEMS.filter((item) =>
    role ? role === "system_admin" || hasAnyRole(role, item.roles) : false
  );

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 border-r border-slate-200 bg-white shadow-sm transition-all duration-300",
        collapsed
          ? "w-16 -translate-y-4 top-4 rounded-lg shadow-lg md:top-auto md:w-16 md:-translate-y-0 md:rounded-none md:shadow-sm"
          : "w-64"
      )}
      aria-label="Main navigation"
    >
      <div className="flex h-12 items-center justify-between px-4 border-b border-slate-100">
        {!collapsed && (
          <h1 className="text-xl font-semibold serif text-primary-900">
            College<span className="text-accent-600">Sys</span>
          </h1>
        )}
        <button
          onClick={onToggle}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Toggle navigation"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex h-full flex-col overflow-y-auto">
        {collapsed ? (
          <div className="flex flex-col gap-1 px-2 pt-4 pb-8">
            {visibleItems.map((item) => (
              <button
                key={item.href}
                onClick={() => navigate(item.href)}
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-primary-700"
                title={item.label}
                aria-label={item.label}
              >
                <item.icon className="h-5 w-5" />
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="px-4 pt-4 pb-8 space-y-2">
              {visibleItems.map((item) => (
                <button
                  key={item.href}
                  onClick={() => navigate(item.href)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    "text-slate-600 hover:bg-slate-100 hover:text-primary-700"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-auto px-4 pt-4 pb-8">
              <div className="px-2 pb-2">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                  Account
                </p>
                <button
                  onClick={logout}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-danger-600 hover:bg-danger-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </div>
          </>
        )}
      </nav>
    </aside>
  );
};

export const Topbar = ({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) => {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-slate-100 bg-white/95 backdrop-blur px-4 shadow-sm">
      <div className="flex items-center gap-3">
        {collapsed && (
          <button
            onClick={onToggle}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Open navigation"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
        {!collapsed && (
          <button
            onClick={onToggle}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 hidden sm:block"
            aria-label="Collapse navigation"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        <h1 className="hidden sm:block text-sm font-semibold serif text-primary-900">
          CollegeSys
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden sm:block text-xs text-slate-400">
          {new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
        </span>
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-success-500"></span>
          <span className="text-xs font-medium text-slate-700">
            {user?.first_name || "User"}
          </span>
        </div>
      </div>
    </header>
  );
};

export const Layout = ({
  children,
}: {
  children?: ReactNode;
}) => {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <div className={cn("flex-1 flex flex-col overflow-hidden", collapsed ? "ml-16" : "ml-64")}>
        <Topbar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
};
