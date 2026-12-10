import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  demoModeEnabled,
  fetchDemoAccounts,
  type DemoAccount,
} from "@/lib/demoAccounts";

const ROLE_LABELS: Record<string, string> = {
  board: "Board",
  principal: "Principal",
  vice_principal: "Vice Principal",
  dean: "Dean",
  registrar: "Registrar",
  hod: "Head of Department",
  teacher: "Teacher",
  exam_controller: "Exam Controller",
  accounts_officer: "Accounts Officer",
  cashier: "Cashier",
  librarian: "Librarian",
  admin_staff: "Admin Staff",
  system_admin: "System Administrator",
  student: "Student",
  parent: "Parent",
  alumni: "Alumni",
};

const GROUPS = ["All", "Administration", "Departments", "Community"] as const;
type GroupFilter = (typeof GROUPS)[number];

const FALLBACK_ACCOUNTS: DemoAccount[] = [
  {
    email: "demo.admin2@college.edu",
    password: "demo@sys2026",
    role: "system_admin",
    department_code: null,
    label: "System Administrator",
    group_name: "Administration",
    sort_order: 0,
  },
];

type DemoStatus = "loading" | "ready" | "fallback" | "unavailable";

function AccountSlide({
  account,
  isActive,
  onSelect,
}: {
  account: DemoAccount;
  isActive: boolean;
  onSelect: (account: DemoAccount) => void;
}) {
  return (
    <article className="flex h-full w-full shrink-0 flex-col justify-between rounded-xl border border-line bg-surface-raised p-4 shadow-xs">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="info">{account.group_name}</Badge>
          <span className="font-mono text-2xs font-semibold uppercase tracking-[0.14em] text-fg-faint">
            {account.department_code || ROLE_LABELS[account.role] || account.role}
          </span>
        </div>
        <h3 className="mt-3 font-display text-lg font-semibold tracking-tight text-fg">
          {account.label}
        </h3>
        <p className="mt-1 truncate text-xs text-fg-subtle">{account.email}</p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="mt-4 w-full"
        tabIndex={isActive ? undefined : -1}
        onClick={() => onSelect(account)}
      >
        Use this account
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </article>
  );
}

function DemoDrawer({
  isOpen,
  accounts,
  onClose,
  onSelect,
}: {
  isOpen: boolean;
  accounts: DemoAccount[];
  onClose: () => void;
  onSelect: (account: DemoAccount) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [query, setQuery] = useState("");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const previousActive = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => closeRef.current?.focus(), 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) setQuery("");
  }, [isOpen]);

  const groups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = normalized
      ? accounts.filter((account) =>
          [account.label, account.email, account.role, account.department_code]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(normalized))
        )
      : accounts;

    const order = ["Administration", "Departments", "Community"];

    return order
      .map((group) => ({
        name: group,
        accounts: filtered
          .filter((account) => account.group_name === group)
          .sort((a, b) => a.sort_order - b.sort_order),
      }))
      .filter((group) => group.accounts.length > 0);
  }, [accounts, query]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-overlay/55 backdrop-blur-[2px]"
        aria-label="Close demo accounts"
        onClick={onClose}
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-drawer-title"
        className="demo-drawer-panel absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl bg-surface-raised shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-full md:max-w-md md:rounded-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-state-primary">
              Presentation directory
            </p>
            <h2
              id="demo-drawer-title"
              className="mt-1 font-display text-xl font-semibold tracking-tight text-fg"
            >
              All demo accounts
            </h2>
            <p className="mt-1 text-xs text-fg-subtle">
              Choose a role to fill the sign-in form.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-surface-muted hover:text-fg"
            aria-label="Close demo accounts"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-line px-5 py-3">
          <label htmlFor="demo-account-search" className="sr-only">
            Search demo accounts
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-faint"
              aria-hidden="true"
            />
            <input
              id="demo-account-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by role, department or email"
              className="h-10 w-full rounded-md border border-line-strong bg-field pl-9 pr-3 text-sm text-fg shadow-xs placeholder:text-fg-faint focus:border-state-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-state-primary/40"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {groups.length === 0 ? (
            <p className="px-2 py-10 text-center text-sm text-fg-subtle">
              No accounts match “{query}”.
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.name} className="mb-4 last:mb-0">
                <h3 className="px-2 py-1.5 text-2xs font-semibold uppercase tracking-[0.16em] text-fg-faint">
                  {group.name} · {group.accounts.length}
                </h3>
                <ul className="space-y-1">
                  {group.accounts.map((account) => (
                    <li key={account.email}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(account);
                          onClose();
                        }}
                        className="group flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-state-primary-soft focus-visible:bg-state-primary-soft"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-fg">
                            {account.label}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-fg-subtle">
                            {account.email}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-2xs font-semibold uppercase tracking-wide text-state-primary opacity-70 transition-opacity group-hover:opacity-100">
                          Use
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-line bg-surface-sunken px-5 py-3 text-2xs text-fg-subtle">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-state-success" aria-hidden="true" />
          Demo credentials only · Removed before production
        </div>
      </div>
    </div>,
    document.body
  );
}

export function DemoAccess({
  onSelect,
}: {
  onSelect: (account: DemoAccount) => void;
}) {
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);
  const [status, setStatus] = useState<DemoStatus>("loading");
  const [filter, setFilter] = useState<GroupFilter>("All");
  const [activeIndex, setActiveIndex] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!demoModeEnabled) {
      setStatus("unavailable");
      return;
    }

    fetchDemoAccounts()
      .then((results) => {
        if (cancelled) return;
        if (results.length > 0) {
          setAccounts(results);
          setStatus("ready");
        } else {
          setAccounts(FALLBACK_ACCOUNTS);
          setStatus("fallback");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAccounts(FALLBACK_ACCOUNTS);
        setStatus("fallback");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredAccounts = useMemo(() => {
    if (filter === "All") return accounts;
    return accounts.filter((account) => account.group_name === filter);
  }, [accounts, filter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filter]);

  useEffect(() => {
    if (activeIndex > filteredAccounts.length - 1) {
      setActiveIndex(0);
    }
  }, [activeIndex, filteredAccounts.length]);

  if (!demoModeEnabled) return null;

  const activeAccount = filteredAccounts[activeIndex];
  const count = accounts.length;

  return (
    <section
      aria-labelledby="demo-access-title"
      className="mt-8 rounded-xl border border-line bg-surface-sunken/80 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-900 text-white dark:bg-accent-300 dark:text-[#191307]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="demo-access-title"
              className="text-sm font-semibold text-fg"
            >
              Demo access
            </h2>
            <p className="mt-0.5 text-xs text-fg-subtle">
              Pick a role. Credentials fill automatically.
            </p>
          </div>
        </div>
        <Badge variant="warning" className="shrink-0">
          {count > 1 ? `${count} roles` : "Demo"}
        </Badge>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter demo accounts by group"
      >
        {GROUPS.map((group) => {
          const isActive = filter === group;
          const groupCount =
            group === "All"
              ? accounts.length
              : accounts.filter((account) => account.group_name === group)
                  .length;

          return (
            <button
              key={group}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(group)}
              className={cn(
                "min-h-[28px] rounded-full border px-2.5 py-1 text-2xs font-semibold transition-colors",
                isActive
                  ? "border-primary-700 bg-primary-700 text-white dark:border-accent-300 dark:bg-accent-300 dark:text-[#191307]"
                  : "border-line-strong bg-surface-raised text-fg-muted hover:border-state-primary-border hover:text-state-primary"
              )}
            >
              {group}
              <span
                className={cn(
                  "ml-1",
                  isActive ? "text-primary-200 dark:text-[#191307]/70" : "text-fg-faint"
                )}
              >
                {groupCount}
              </span>
            </button>
          );
        })}
      </div>

      {status === "loading" && (
        <div className="mt-4 h-[172px] animate-pulse rounded-xl border border-line bg-surface-raised" />
      )}

      {status !== "loading" && filteredAccounts.length > 0 && (
        <div
          className="relative mt-4"
          aria-roledescription="carousel"
          aria-label="Demo accounts"
        >
          <div className="overflow-hidden rounded-xl">
            <div
              className="flex transition-transform duration-500 ease-out-soft motion-reduce:transition-none"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            >
              {filteredAccounts.map((account, index) => (
                <div
                  key={account.email}
                  className="w-full shrink-0 px-0.5"
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} of ${filteredAccounts.length}`}
                  aria-hidden={index !== activeIndex}
                >
                  <AccountSlide
                    account={account}
                    isActive={index === activeIndex}
                    onSelect={onSelect}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            {filteredAccounts.length <= 10 ? (
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {filteredAccounts.map((account, index) => (
                  <span
                    key={account.email}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none",
                      index === activeIndex
                        ? "w-5 bg-primary-700 dark:bg-accent-300"
                        : "w-1.5 bg-line-strong"
                    )}
                  />
                ))}
              </div>
            ) : (
              /* Too many slides for a dot strip — use a progress rail instead. */
              <div className="flex min-w-0 flex-1 items-center gap-2" aria-hidden="true">
                <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-line-strong/60">
                  <div
                    className="h-full rounded-full bg-primary-700 transition-[width] duration-300 ease-out-soft motion-reduce:transition-none dark:bg-accent-300"
                    style={{
                      width: `${((activeIndex + 1) / filteredAccounts.length) * 100}%`,
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono text-2xs tabular-nums text-fg-faint">
                  {activeIndex + 1}/{filteredAccounts.length}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex(
                    (index) =>
                      (index - 1 + filteredAccounts.length) %
                      filteredAccounts.length
                  )
                }
                className="flex h-7 w-7 items-center justify-center rounded-md border border-line-strong bg-surface-raised text-fg-muted transition-colors hover:border-state-primary-border hover:text-state-primary"
                aria-label="Previous demo account"
                disabled={filteredAccounts.length <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex(
                    (index) => (index + 1) % filteredAccounts.length
                  )
                }
                className="flex h-7 w-7 items-center justify-center rounded-md border border-line-strong bg-surface-raised text-fg-muted transition-colors hover:border-state-primary-border hover:text-state-primary"
                aria-label="Next demo account"
                disabled={filteredAccounts.length <= 1}
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="sr-only" aria-live="polite">
            {activeAccount
              ? `${activeAccount.label} selected, ${activeIndex + 1} of ${
                  filteredAccounts.length
                }`
              : ""}
          </p>
        </div>
      )}

      {status === "unavailable" && (
        <p className="mt-4 rounded-lg border border-line bg-surface-raised px-3 py-3 text-xs text-fg-subtle">
          Demo access is disabled for this build.
        </p>
      )}

      {status === "fallback" && (
        <p className="mt-3 rounded-lg border border-state-warning-border bg-state-warning-soft px-3 py-2 text-2xs leading-relaxed text-state-warning">
          The full demo directory is not seeded yet. The built-in administrator
          is available; run the demo seed to load all roles.
        </p>
      )}

      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="mt-3 flex w-full items-center justify-between rounded-lg border border-line-strong bg-surface-raised px-3 py-2.5 text-left text-xs font-medium text-fg transition-colors hover:border-state-primary-border hover:text-state-primary"
      >
        <span className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 text-fg-faint" aria-hidden="true" />
          View all demo accounts
        </span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <DemoDrawer
        isOpen={drawerOpen}
        accounts={accounts}
        onClose={() => setDrawerOpen(false)}
        onSelect={onSelect}
      />
    </section>
  );
}
