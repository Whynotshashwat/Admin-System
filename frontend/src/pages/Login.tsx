import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GraduationCap, ShieldCheck, ArrowRight, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { DemoAccess } from "@/components/demo/DemoAccess";
import type { DemoAccount } from "@/lib/demoAccounts";

const CAPABILITIES = [
  "Role-aware access for every department",
  "Attendance, exams, fees and library together",
  "Built for principals, faculty, staff and parents",
];

export const Login = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const { login, isLoading: isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const signInRef = useRef<HTMLButtonElement>(null);

  const handleDemoSelect = (account: DemoAccount) => {
    setForm({ email: account.email, password: account.password });
    setError(null);
    // Wait for the demo drawer (if open) to finish restoring focus first.
    window.setTimeout(() => signInRef.current?.focus(), 50);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await login(form);
      navigate("/dashboard", { replace: true });
    } catch (err: any) {
      setError(err.message || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-primary-900 p-12 text-white dark:bg-[linear-gradient(165deg,#211c15_0%,#141210_55%,#0d0c0b_100%)] dark:ring-1 dark:ring-inset dark:ring-white/5 lg:flex">
        {/* Ambient light — depth without gradients on the content itself */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-96 w-96 rounded-full bg-accent-500/10 blur-3xl dark:bg-accent-400/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-28 h-[30rem] w-[30rem] rounded-full bg-primary-400/20 blur-3xl dark:bg-accent-600/15"
        />

        <div className="relative z-10 flex h-full flex-col justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 ring-1 ring-inset ring-white/15">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">
              CollegeSys
            </span>
          </div>

          <div className="max-w-md">
            <p className="mb-4 text-2xs font-semibold uppercase tracking-[0.22em] text-accent-300">
              Institutional management
            </p>
            <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-white">
              One system for the whole campus.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-white/85">
              A single, role-aware workspace for academics, attendance,
              examinations, finance, library and placement.
            </p>

            <ul className="mt-8 space-y-3">
              {CAPABILITIES.map((capability) => (
                <li key={capability} className="flex items-start gap-3 text-sm text-white/85">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent-400"
                    aria-hidden="true"
                  />
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-white/60">
            Authorised users only · Access is role-based
          </p>
        </div>
      </section>

      {/* Sign-in form */}
      <section className="relative flex min-w-0 items-center justify-center px-4 py-12 sm:px-8">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeToggle />
        </div>
        <div className="w-full min-w-0 max-w-md">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-900 text-white dark:bg-accent-300 dark:text-[#191307]">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-fg">
              CollegeSys
            </span>
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight text-fg">
            Sign in
          </h2>
          <p className="mt-1 text-sm text-fg-subtle">
            Use your institutional credentials to continue.
          </p>

          {error && (
            <div className="mt-6">
              <Alert variant="danger" title="Sign-in failed">
                {error}
              </Alert>
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="name@college.edu"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <Button
              ref={signInRef}
              type="submit"
              className="w-full"
              disabled={isLoading || isAuthLoading}
            >
              {isLoading || isAuthLoading ? "Signing in…" : "Sign in"}
              {!(isLoading || isAuthLoading) && (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </form>

          <DemoAccess onSelect={handleDemoSelect} />

          <p className="mt-6 text-sm text-fg-muted">
            Parent or guardian?{" "}
            <Link
              to="/register"
              className="font-medium text-state-primary underline-offset-4 hover:underline"
            >
              Create a parent account
            </Link>
          </p>

          <div className="mt-8 flex items-center gap-2 border-t border-line pt-6 text-xs text-fg-subtle">
            <ShieldCheck className="h-4 w-4 text-state-success" aria-hidden="true" />
            Secure, role-based access
          </div>
        </div>
      </section>
    </div>
  );
};

export default Login;
