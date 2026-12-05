import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { supabase } from "@/lib/supabase";
import { Alert } from "@/components/ui/Alert";

export const Registration = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    role: "",
    child_enrollment_no: "",
  });
  const [step, setStep] = useState("role");
  const { isSupabaseReady } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
      });

      if (signUpError) throw signUpError;
      if (!data.user) throw new Error("Failed to create account");

      const { error: profileError } = await supabase
        .from("users")
        .insert([
          {
            id: data.user.id,
            email: form.email,
            first_name: form.first_name,
            last_name: form.last_name,
            role: form.role,
            is_active: true,
            email_verified: false,
            status: "active",
            created_by: data.user.id,
          },
        ]);

      if (profileError) throw profileError;

      if (form.role === "parent" && form.child_enrollment_no) {
        const { data: student } = await supabase
          .from("students")
          .select("id")
          .eq("enrollment_no", form.child_enrollment_no)
          .single();

        if (student) {
          await supabase.from("student_parent").insert([
            {
              student_id: student.id,
              parent_user_id: data.user.id,
              relationship: "parent",
              is_primary: true,
            },
          ]);
        } else {
          throw new Error("Student enrollment number not found");
        }
      }

      setStep("success");
    } catch (err: any) {
      setError(err.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isSupabaseReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-6 w-6 text-warning-500" />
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
            <div className="bg-slate-50 rounded-lg p-4 text-sm text-slate-700">
              Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render
              environment variables and redeploy.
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

  if (step === "role") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-6 w-6 text-primary-900" />
              <h2 className="text-xl font-semibold serif text-primary-900">
                Create Account
              </h2>
            </div>
            <CardTitle className="mb-1">Select Your Role</CardTitle>
            <CardDescription>
              Choose your role to create an account. Your access will be based
              on your role permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-6">
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full text-left"
                onClick={() => setForm({ ...form, role: "student" })}
              >
                <div className="flex items-center justify-between w-full">
                  <span>Student</span>
                  <span className="text-sm text-slate-400">
                    Requires enrollment number
                  </span>
                </div>
              </Button>
              <Button
                variant="outline"
                className="w-full text-left"
                onClick={() => setForm({ ...form, role: "teacher" })}
              >
                <div className="flex items-center justify-between w-full">
                  <span>Teacher / Staff</span>
                  <span className="text-sm text-slate-400">
                    Requires employee ID
                  </span>
                </div>
              </Button>
              <Button
                variant="outline"
                className="w-full text-left"
                onClick={() => setForm({ ...form, role: "parent" })}
              >
                <div className="flex items-center justify-between w-full">
                  <span>Parent / Guardian</span>
                  <span className="text-sm text-slate-400">
                    Requires child's enrollment no
                  </span>
                </div>
              </Button>
            </div>
          </CardContent>
          <CardFooter className="pt-6 border-t border-slate-100 bg-slate-50/50">
            <Button variant="outline" onClick={() => window.location.href = "/login"}>
              Already have an account? Sign in
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (step === "register") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-6 w-6 text-primary-900" />
              <h2 className="text-xl font-semibold serif text-primary-900">
                Create Account
              </h2>
            </div>
            <CardTitle className="mb-1">
              {form.role.charAt(0).toUpperCase() + form.role.slice(1)} Registration
            </CardTitle>
            <CardDescription>
              Create your account. You will be able to log in once your account
              is activated.
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-6">
            {error && <Alert variant="danger">{error}</Alert>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">
                  Full Name
                </label>
                <div className="flex gap-2">
                  <Input
                    label="First Name"
                    value={form.first_name}
                    onChange={(e) =>
                      setForm({ ...form, first_name: e.target.value })}
                  />
                  <Input
                    label="Last Name"
                    value={form.last_name}
                    onChange={(e) =>
                      setForm({ ...form, last_name: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">
                  Email Address
                </label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-600">
                  Password
                </label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })}
                />
              </div>
              {form.role === "parent" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-600">
                    Child's Enrollment Number
                  </label>
                  <Input
                    type="text"
                    value={form.child_enrollment_no}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        child_enrollment_no: e.target.value,
                      })}
                    placeholder="e.g., ENR12345"
                  />
                  <p className="text-xs text-slate-500">
                    Enter your child's college enrollment number to link your
                    account.
                  </p>
                </div>
              )}
              {form.role === "teacher" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-600">
                    Employee ID
                  </label>
                  <Input type="text" placeholder="e.g., EMP12345" />
                </div>
              )}
            </form>
          </CardContent>
          <CardFooter className="pt-6 border-t border-slate-100">
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("role")}>
                Back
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

  if (step === "success") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg text-center">
          <CardHeader className="pt-8">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-6 w-6 text-success-600" />
              <h2 className="text-xl font-semibold serif text-slate-900">
                Account Created
              </h2>
            </div>
            <CardTitle className="mb-1">Account Created Successfully</CardTitle>
            <CardDescription>
              Your account has been created with role:{" "}
              <span className="font-semibold">{form.role}</span>.
              Please wait for admin approval before logging in.
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-6">
            <div className="bg-slate-50 rounded-lg p-4 text-sm text-slate-700">
              <p className="mb-2">What happens next:</p>
              <ul className="text-left space-y-2 ml-4 list-disc text-slate-600">
                <li>Your account is pending admin approval</li>
                <li>
                  You will be notified when your account is activated
                </li>
                <li>
                  Once approved, you can log in with your email and password
                </li>
              </ul>
            </div>
          </CardContent>
          <CardFooter className="pt-6 border-t border-slate-100">
            <Button variant="outline" onClick={() => window.location.href = "/login"}>
              Go to Login
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return null;
};

export default Registration;
