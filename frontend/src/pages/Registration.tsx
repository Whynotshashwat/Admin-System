import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { supabase } from "@/lib/supabase";
import { Alert } from "@/components/ui/Alert";

/**
 * Self-registration is for PARENTS / GUARDIANS only.
 * All other roles (student, teacher, staff, admin) are created and assigned by
 * an administrator — roles are never self-selected.
 */
export const Registration = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<"register" | "success">("register");
  const [form, setForm] = useState({
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    child_enrollment_no: "",
  });
  const { isSupabaseReady } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            first_name: form.first_name,
            last_name: form.last_name,
            role: "parent",
          },
        },
      });

      if (signUpError) throw signUpError;
      if (!data.user) throw new Error("Failed to create account");

      // If email confirmation is enabled, there is no session yet and RLS
      // (auth.uid()) cannot create the profile. Tell the user clearly.
      if (!data.session) {
        throw new Error(
          "Account created, but email confirmation is required. Confirm your email then sign in. " +
            "(For instant signup, disable 'Confirm email' in Supabase → Authentication → Providers → Email.)"
        );
      }

      const { error: profileError } = await supabase.from("users").insert([
        {
          id: data.user.id,
          email: form.email,
          first_name: form.first_name,
          last_name: form.last_name,
          role: "parent",
          is_active: true,
          email_verified: false,
          status: "active",
          created_by: data.user.id,
        },
      ]);

      if (profileError) throw profileError;

      const { error: linkError } = await supabase.rpc("link_parent_to_student", {
        p_enrollment: form.child_enrollment_no.trim(),
      });

      if (linkError) throw linkError;

      setStep("success");
    } catch (err: any) {
      setError(err.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isSupabaseReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-6 w-6 text-state-warning" />
              <h2 className="text-xl font-semibold serif text-fg">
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
            <div className="bg-surface-sunken rounded-lg p-4 text-sm text-fg">
              Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render
              environment variables and redeploy.
            </div>
          </CardContent>
          <CardFooter className="pt-6 border-t border-line">
            <Button variant="outline" onClick={() => window.location.reload()}>
              Retry after config
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (step === "register") {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-surface px-4">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeToggle />
        </div>
        <Card padded={false} className="w-full max-w-md shadow-lg">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-6 w-6 text-fg" />
              <h2 className="text-xl font-semibold serif text-fg">
                Parent Registration
              </h2>
            </div>
            <CardTitle className="mb-1">Create your parent account</CardTitle>
            <CardDescription>
              Enter your details and your child's college enrollment number to
              link your account. Staff and student accounts are created by the
              administration.
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-6">
            {error && <Alert variant="danger">{error}</Alert>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex gap-2">
                <Input
                  label="First Name"
                  value={form.first_name}
                  onChange={(e) =>
                    setForm({ ...form, first_name: e.target.value })
                  }
                />
                <Input
                  label="Last Name"
                  value={form.last_name}
                  onChange={(e) =>
                    setForm({ ...form, last_name: e.target.value })
                  }
                />
              </div>
              <Input
                type="email"
                label="Email Address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Input
                type="password"
                label="Password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <div className="space-y-1">
                <Input
                  type="text"
                  label="Child's Enrollment Number"
                  value={form.child_enrollment_no}
                  onChange={(e) =>
                    setForm({ ...form, child_enrollment_no: e.target.value })
                  }
                  placeholder="e.g., ENR12345"
                />
                <p className="text-xs text-fg-subtle">
                  Your account will be linked to your child's records.
                </p>
              </div>
            </form>
          </CardContent>
          <CardFooter className="pt-6 border-t border-line">
            <div className="flex w-full items-center justify-between gap-2">
              <Button
                variant="outline"
                onClick={() => (window.location.href = "/login")}
              >
                Already have an account?
              </Button>
              <Button
                variant="default"
                disabled={isLoading}
                onClick={handleSubmit}
              >
                {isLoading ? "Creating Account…" : "Create Account"}
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <Card padded={false} className="w-full max-w-md shadow-lg text-center">
        <CardHeader className="pt-8">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="h-6 w-6 text-state-success" />
            <h2 className="text-xl font-semibold serif text-fg">
              Account Created
            </h2>
          </div>
          <CardTitle className="mb-1">You're all set</CardTitle>
          <CardDescription>
            Your parent account is active and linked to enrollment{" "}
            <span className="font-semibold">{form.child_enrollment_no}</span>.
            You can sign in now.
          </CardDescription>
        </CardHeader>
        <CardFooter className="pt-6 border-t border-line">
          <Button variant="default" onClick={() => (window.location.href = "/login")}>
            Go to Login
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};

export default Registration;
