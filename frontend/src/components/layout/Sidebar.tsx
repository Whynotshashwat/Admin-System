import { ReactNode, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  IdCard,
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
  UserCog,
  Wallet,
  X,
} from "lucide-react";
import type { Role } from "@/types";
import { hasAnyRole } from "@/lib/auth";
import { useAuth } from "@/context/AuthContext";
import { useNotices } from "@/context/NoticesContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ["board", "principal", "dean", "hod", "teacher", "accounts_officer", "librarian", "admin_staff", "registrar", "exam_controller", "vice_principal", "system_admin", "cashier", "student", "parent", "alumni"] },
  { label: "My Fees", href: "/my-fees", icon: Wallet, roles: ["student", "parent"] },
  { label: "Students", href: "/students", icon: Users, roles: ["board", "principal", "dean", "registrar", "hod", "teacher", "accounts_officer", "admin_staff", "librarian", "system_admin"] },
  { label: "Staff", href: "/staff", icon: IdCard, roles: ["board", "principal", "vice_principal", "dean", "registrar", "hod", "teacher", "exam_controller", "accounts_officer", "cashier", "librarian", "admin_staff", "system_admin"] },
  { label: "Academics", href: "/academics", icon: GraduationCap, roles: ["board", "principal", "dean", "hod", "teacher", "registrar", "system_admin"] },
  { label: "Attendance", href: "/attendance", icon: Calendar, roles: ["board", "principal", "dean", "hod", "teacher", "registrar", "admin_staff", "system_admin"] },
  { label: "Examinations", href: "/examinations", icon: FileText, roles: ["board", "principal", "dean", "exam_controller", "hod", "teacher", "registrar", "system_admin"] },
  { label: "Library", href: "/library", icon: BookOpen, roles: ["board", "principal", "librarian", "dean", "registrar", "hod", "system_admin"] },
  { label: "Accounts", href: "/accounts", icon: CreditCard, roles: ["board", "principal", "accounts_officer", "cashier", "registrar", "vice_principal", "system_admin"] },
  { label: "Placement", href: "/placement", icon: Briefcase, roles: ["board", "principal", "dean", "hod", "teacher", "system_admin"] },
  { label: "Messages", href: "/messages", icon: MessageCircle, roles: ["board", "principal", "vice_principal", "dean", "registrar", "hod", "teacher", "exam_controller", "accounts_officer", "cashier", "librarian", "admin_staff", "system_admin", "student", "parent", "alumni"] },
  { label: "User Management", href: "/admin/users", icon: UserCog, roles: ["board", "principal", "system_admin", "registrar"] },
  { label: "Settings", href: "/settings", icon: Shield, roles: ["board", "principal", "system_admin", "registrar"] },
];

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/students": "Students",
  "/staff": "Staff & Payroll",
  "/academics": "Academics",
  "/attendance": "Attendance",
  "/examinations": "Examinations",
  "/library": "Library",
  "/accounts": "Accounts",
  "/placement": "Placement",
  "/messages": "Messages",
  "/my-fees": "My Fees & Receipts",
  "/settings": "Settings",
  "/admin/users": "User Management",
};

function roleLabel(role?: string | null) {
  if (!role) return "Member";
  return role.replace(/_/g, " ");
}

function initials(first?: string, last?: string) {
  const a = first?.trim()?.[0] ?? "";
  const b = last?.trim()?.[0] ?? "";
  return (a + b || "U").toUpperCase();
}

export const Sidebar = ({
  collapsed,
  mobileOpen,
  onToggle,
  onClose,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}) => {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotices();
  const location = useLocation();
  const role = user?.role as Role | undefined;

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!role) return false;
    // "My Fees" is a personal view; a system admin has no student record.
    if (item.href === "/my-fees") return hasAnyRole(role, item.roles);
    return role === "system_admin" || hasAnyRole(role, item.roles);
  });

  return (
    <>
      {/* Mobile scrim */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-overlay/40 backdrop-blur-sm transition-opacity md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-surface-raised",
          "transition-[transform,width] duration-200 ease-out-soft",
          "md:translate-x-0",
          collapsed ? "md:w-[76px]" : "md:w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Main navigation"
      >
        {/* Brand */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-line",
            collapsed ? "justify-center gap-2 px-2" : "gap-2.5 px-4"
          )}
        >
          {/* Brand mark — always visible on mobile */}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-900 text-white dark:bg-accent-300 dark:text-[#191307] md:hidden">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          {/* Desktop brand mark + wordmark (expanded only) */}
          {!collapsed && (
            <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-900 text-white dark:bg-accent-300 dark:text-[#191307] md:flex">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
          {!collapsed && (
            <span className="hidden font-display text-lg font-semibold tracking-tight text-fg md:block">
              College<span className="text-accent-600 dark:text-accent-300">Sys</span>
            </span>
          )}
          <button
            onClick={onToggle}
            className={cn(
              "hidden rounded-md p-1.5 text-fg-faint transition-colors hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary md:inline-flex",
              !collapsed && "ml-auto"
            )}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            onClick={onClose}
            className="ml-auto rounded-md p-1.5 text-fg-faint transition-colors hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {!collapsed && <p className="section-label px-3 pb-2">Menu</p>}
          <ul className="space-y-1">
            {visibleItems.map((item) => {
              const active =
                location.pathname === item.href ||
                location.pathname.startsWith(`${item.href}/`);
              const showUnread = item.href === "/messages" && unreadCount > 0;
              return (
                <li key={item.href}>
                  <NavLink
                    to={item.href}
                    onClick={onClose}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-state-primary-soft text-state-primary"
                        : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                      collapsed && "md:justify-center md:px-0"
                    )}
                  >
                    <span className="relative flex shrink-0 items-center">
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-state-primary"
                            : "text-fg-faint group-hover:text-fg-muted"
                        )}
                        aria-hidden="true"
                      />
                      {collapsed && showUnread && (
                        <span
                          className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-state-danger ring-2 ring-surface-raised"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {!collapsed && showUnread && (
                      <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-state-danger-border bg-state-danger-soft px-1.5 text-2xs font-semibold tabular-nums text-state-danger">
                        {unreadCount > 9 ? "9+" : unreadCount}
                        <span className="sr-only"> unread notices</span>
                      </span>
                    )}
                    {!collapsed && active && (
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full bg-accent-500",
                          showUnread ? "ml-1" : "ml-auto"
                        )}
                        aria-hidden="true"
                      />
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Account */}
        <div className="shrink-0 border-t border-line p-3">
          {!collapsed ? (
            <div className="space-y-1">
              <div className="flex items-center gap-3 rounded-md px-2 py-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-state-primary-soft text-xs font-semibold text-state-primary">
                  {initials(user?.first_name, user?.last_name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-fg">
                    {[user?.first_name, user?.last_name].filter(Boolean).join(" ") || "User"}
                  </p>
                  <p className="truncate text-2xs uppercase tracking-widest text-fg-faint">
                    {roleLabel(role)}
                  </p>
                </div>
              </div>
              <button
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-state-danger transition-colors hover:bg-state-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="flex w-full items-center justify-center rounded-md p-2 text-state-danger transition-colors hover:bg-state-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

export const Topbar = ({ onOpenMobile }: { onOpenMobile: () => void }) => {
  const { user } = useAuth();
  const location = useLocation();

  const title =
    PAGE_TITLES[location.pathname] ||
    (location.pathname.startsWith("/admin") ? "Administration" : "CollegeSys");

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface-raised/90 px-4 backdrop-blur sm:px-6">
      <button
        onClick={onOpenMobile}
        className="rounded-md p-1.5 text-fg-subtle transition-colors hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary md:hidden"
        aria-label="Open navigation"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div className="min-w-0">
        <p className="text-2xs uppercase tracking-widest text-fg-faint">
          College Management
        </p>
        <h1 className="truncate font-display text-base font-semibold tracking-tight text-fg">
          {title}
        </h1>
      </div>

      <div className="ml-auto flex items-center gap-3">
        <span className="hidden text-xs text-fg-faint sm:block">
          {new Date().toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </span>
        <ThemeToggle />
        <div className="flex items-center gap-2 rounded-full border border-line bg-surface-raised py-1 pl-2.5 pr-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-success-500" aria-hidden="true" />
          <span className="max-w-[10rem] truncate text-xs font-medium text-fg">
            {user?.first_name || "User"}
          </span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-state-primary-soft text-2xs font-semibold text-state-primary">
            {initials(user?.first_name, user?.last_name)}
          </span>
        </div>
      </div>
    </header>
  );
};

export const Layout = ({ children }: { children?: ReactNode }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={() => setCollapsed((c) => !c)}
        onClose={() => setMobileOpen(false)}
      />
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-200 ease-out-soft",
          collapsed ? "md:pl-[76px]" : "md:pl-64"
        )}
      >
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
};
