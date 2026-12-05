import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GraduationCap, ShieldCheck, AlertTriangle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { isSupabaseConfigured } from "@/lib/supabase";

export const Login = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({ email: "admin@college.edu", password: "" });
  const { login, isSupabaseReady, authError } = useAuth();
  const navigate = useNavigate();

  // Show config error page if Supabase not configured
  if (!isSupabaseReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-6 w-6 text-warning-500" />
              <h2 className="text-xl font-semibold serif text-slate-900">
                Configuration Missing
              </h2>
            </div>
            <CardTitle className="mb-1">Supabase not configured</CardTitle>
            <CardDescription>
              Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your
              Render environment variables and redeploy.
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-6">
            <div className="bg-slate-50 rounded-lg p-4 text-sm text-slate-700 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-warning-500 mt-0.5" />
                <span>
                  <strong>1. In Render dashboard:</strong> Go to your service →
                  Environment → Add Environment Variable
                </span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-warning-500 mt-0.5" />
                <span>
                  <strong>Key:</strong> VITE_SUPABASE_URL{" "}
                  <strong>Value:</strong> https://mwrtjhfzbyq.supabase.co
                </span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-warning-500 mt-0.5" />
                <span>
                  <strong>Key:</strong> VITE_SUPABASE_ANON_KEY{" "}
                  <strong>Value:</strong> your-anon-key-from-Supabase
                </span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-warning-500 mt-0.5" />
                <span>
                  <strong>2.</strong> Click Save Changes, then redeploy
                </span>
              </div>
            </div>
          </CardContent>
          <CardFooter className="pt-6 border-t border-slate-100">
            <Button variant="outline" onClick={() => window.location.reload()}>
              Retry after config
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // Display errors (never call setState during render)
  const displayError = error || authError || null;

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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card padded={false} className="w-full max-w-md shadow-lg">
        <CardHeader className="pt-8">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap className="h-6 w-6 text-primary-900" />
            <h2 className="text-xl font-semibold serif text-primary-900">
              CollegeSys
            </h2>
          </div>
          <CardTitle className="mb-1">Sign in to your account</CardTitle>
          <CardDescription>
            Access the College Management System with your institutional credentials.
          </CardDescription>
        </CardHeader>

        <CardContent className="pb-6">
          {displayError && (
            <Alert variant="danger" title="Login failed">
              {displayError}
            </Alert>
          )}
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              label="Email address"
              type="email"
              placeholder="name@college.edu"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              helper="Use your college email address"
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="pt-6 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <ShieldCheck className="h-4 w-4" />
            <span>Secure login — RBAC enforced</span>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
};

export default Login;
