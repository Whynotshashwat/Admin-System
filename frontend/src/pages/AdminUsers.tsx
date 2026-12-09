import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  Plus,
  Search,
  Shield,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole } from "@/lib/auth";
import type { Role } from "@/types";

const ROLE_OPTIONS: Role[] = [
  "student",
  "parent",
  "alumni",
  "teacher",
  "hod",
  "dean",
  "exam_controller",
  "accounts_officer",
  "cashier",
  "librarian",
  "admin_staff",
  "registrar",
  "vice_principal",
  "principal",
  "board",
  "system_admin",
];

const roleLabel = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const statusVariant = (status: string) => {
  if (status === "active") return "success" as const;
  if (status === "suspended") return "warning" as const;
  if (status === "terminated") return "danger" as const;
  return "outline" as const;
};

const emptyForm = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  role: "teacher" as Role,
};

type Credentials = {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: string;
};

export const AdminUsers = () => {
  const { user, isLoading } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const [addModal, setAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [copied, setCopied] = useState(false);

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, [
    "board",
    "principal",
    "registrar",
    "system_admin",
  ]);
  const canCreate = hasAnyRole(role, [
    "board",
    "principal",
    "system_admin",
  ]);

  const availableRoles = ROLE_OPTIONS.filter(
    (option) => option !== "system_admin" || role === "system_admin"
  );

  const loadUsers = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !canManage) return;
    setLoading(true);
    try {
      const { data, error: dbError } = await supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: false });
      if (dbError) throw dbError;
      setUsers(data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [isSupabaseConfigured, canManage]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openAdd = () => {
    setForm({ ...emptyForm });
    setError(null);
    setNotice(null);
    setAddModal(true);
  };

  const createUser = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!form.first_name.trim()) throw new Error("First name is required.");
      if (!form.last_name.trim()) throw new Error("Last name is required.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
        throw new Error("Enter a valid email address.");

      const { data, error: fnError } = await supabase.functions.invoke(
        "create-user",
        {
          body: {
            first_name: form.first_name.trim(),
            last_name: form.last_name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim() || null,
            role: form.role,
          },
        }
      );

      if (fnError) {
        let message = fnError.message || "Failed to create user.";
        const context = (fnError as any).context;
        if (context && typeof context.json === "function") {
          try {
            const body = await context.json();
            if (body?.error) message = body.error;
          } catch {
            // Keep the original message when the body cannot be parsed.
          }
        }
        if (/failed to send|not found|404/i.test(message)) {
          message +=
            " Make sure the create-user Edge Function is deployed in Supabase.";
        }
        throw new Error(message);
      }

      if (!data?.temporary_password) {
        throw new Error(
          "The account was created but no temporary password was returned. Reset the password from Supabase if needed."
        );
      }

      setCredentials({
        email: data.user.email,
        password: data.temporary_password,
        first_name: data.user.first_name,
        last_name: data.user.last_name,
        role: data.user.role,
      });
      setAddModal(false);
      setNotice("User account created.");
      await loadUsers();
    } catch (err: any) {
      setError(err.message || "Failed to create user.");
    } finally {
      setSaving(false);
    }
  };

  const copyCredentials = async () => {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${credentials.email}\nTemporary password: ${credentials.password}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to the clipboard. Select and copy manually.");
    }
  };

  const toggleUserStatus = async (userItem: any) => {
    if (!supabase || !user) return;
    const newStatus = userItem.status === "active" ? "suspended" : "active";
    setError(null);
    setNotice(null);
    try {
      const { error: updateError } = await supabase
        .from("users")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", userItem.id);

      if (updateError) throw updateError;

      await supabase.from("admin_actions").insert([
        {
          admin_id: user.id,
          target_user_id: userItem.id,
          action: userItem.status === "active" ? "suspend" : "reactivate",
          reason: `User ${
            userItem.status === "active" ? "suspended" : "reactivated"
          } by admin`,
        },
      ]);

      setNotice(
        newStatus === "suspended"
          ? "User suspended."
          : "User activated."
      );
      await loadUsers();
    } catch (err: any) {
      setError(err.message || "Failed to update user status");
    }
  };

  const terminateUser = async (userItem: any) => {
    if (!supabase || !user) return;
    if (
      !window.confirm(
        `Terminate ${userItem.first_name} ${userItem.last_name}? The account is deactivated immediately.`
      )
    ) {
      return;
    }

    setError(null);
    setNotice(null);
    try {
      const { error: updateError } = await supabase
        .from("users")
        .update({
          status: "terminated",
          is_active: false,
          terminated_at: new Date().toISOString(),
          terminated_by: user.id,
        })
        .eq("id", userItem.id);

      if (updateError) throw updateError;

      await supabase.from("admin_actions").insert([
        {
          admin_id: user.id,
          target_user_id: userItem.id,
          action: "terminate",
          reason: "User terminated by admin",
        },
      ]);

      setNotice("User terminated and deactivated.");
      await loadUsers();
    } catch (err: any) {
      setError(err.message || "Failed to terminate user");
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-[spin_1s_linear_infinite] rounded-full border-4 border-slate-200 border-t-primary-900" />
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md text-center shadow-lg">
          <div className="p-8">
            <Shield className="h-6 w-6 text-danger-500" aria-hidden="true" />
            <h2 className="mt-2 font-display text-xl font-semibold text-slate-900">
              Access Denied
            </h2>
            <p className="mt-2 text-slate-500">
              You don't have permission to manage users.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const query = search.trim().toLowerCase();
  const filteredUsers = !query
    ? users
    : users.filter((item) =>
        `${item.email} ${item.first_name} ${item.last_name} ${item.role}`
          .toLowerCase()
          .includes(query)
      );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">
            Create accounts, assign roles and manage access
          </p>
        </div>
        {canCreate && (
          <Button onClick={openAdd} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add User
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="danger" title="Could not complete the action">
          {error}
        </Alert>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>User Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Input
              placeholder="Search by name, email or role…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
              className="w-full md:max-w-md"
            />

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center">
                      Loading users…
                    </TableCell>
                  </TableRow>
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center">
                      No users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((item) => {
                    const isSelf = item.id === user.id;
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <span className="font-medium text-slate-900">
                            {item.first_name} {item.last_name}
                          </span>
                          {isSelf && (
                            <span className="ml-2 text-xs text-slate-500">
                              (you)
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{item.email}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{roleLabel(item.role)}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusVariant(item.status)}>
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {item.created_at?.slice(0, 10) || "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleUserStatus(item)}
                              disabled={
                                item.status === "terminated" || isSelf
                              }
                            >
                              {item.status === "active" ? (
                                <>
                                  <Clock
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <Shield
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Activate
                                </>
                              )}
                            </Button>
                            {item.status !== "terminated" && !isSelf && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => terminateUser(item)}
                                className="text-danger-600 hover:text-danger-700"
                              >
                                <Trash2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Terminate
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Modal
        isOpen={addModal}
        onClose={() => setAddModal(false)}
        title="Add User"
        description="Create a login account and assign its role."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setAddModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={createUser} disabled={saving}>
              {saving ? "Creating…" : "Create User"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="First name"
            value={form.first_name}
            onChange={(e) =>
              setForm({ ...form, first_name: e.target.value })
            }
            required
          />
          <Input
            label="Last name"
            value={form.last_name}
            onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            required
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="sm:col-span-2"
            required
          />
          <Input
            label="Phone (optional)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Select
            label="Role"
            value={form.role}
            onChange={(e) =>
              setForm({ ...form, role: e.target.value as Role })
            }
            required
          >
            {availableRoles.map((option) => (
              <option key={option} value={option}>
                {roleLabel(option)}
              </option>
            ))}
          </Select>
          <Alert variant="info" className="sm:col-span-2">
            A temporary password is generated and shown once after creation.
            This creates the login account only — add the student or staff
            record on its own page.
          </Alert>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(credentials)}
        onClose={() => setCredentials(null)}
        title="User created"
        description="Share these credentials securely. The password is shown only once."
        footer={
          <Button onClick={() => setCredentials(null)}>Done</Button>
        }
      >
        {credentials && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Name</span>
                <span className="text-right font-medium text-slate-900">
                  {credentials.first_name} {credentials.last_name}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-slate-500">Role</span>
                <span className="text-right font-medium text-slate-900">
                  {roleLabel(credentials.role)}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-slate-500">Email</span>
                <span className="break-all text-right font-medium text-slate-900">
                  {credentials.email}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Temporary password
              </p>
              <code className="block break-all rounded-md bg-slate-900 px-3 py-2 font-mono text-sm text-white">
                {credentials.password}
              </code>
              <Button variant="outline" size="sm" onClick={copyCredentials}>
                {copied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy email &amp; password
                  </>
                )}
              </Button>
            </div>

            <Alert variant="warning">
              Treat this password as temporary. The user should change it after
              their first sign-in.
            </Alert>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminUsers;
