import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Database,
  KeyRound,
  Pencil,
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

const emptyEditForm = {
  first_name: "",
  last_name: "",
  phone: "",
  role: "teacher" as Role,
};

export const AdminUsers = () => {
  const { user, isLoading } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const [addModal, setAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [credentialsKind, setCredentialsKind] = useState<"created" | "reset">(
    "created"
  );
  const [copied, setCopied] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const [editModal, setEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ ...emptyEditForm });
  const [savingEdit, setSavingEdit] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);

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

  const seedDemoAccounts = async () => {
    if (!supabase) return;
    if (
      !window.confirm(
        "Create or refresh all 28 demo accounts and their sample academic records?"
      )
    ) {
      return;
    }

    setSeedingDemo(true);
    setError(null);
    setNotice(null);

    try {
      const { data, error: functionError } = await supabase.functions.invoke(
        "seed-demo-users",
        { body: {} }
      );

      if (functionError) {
        throw new Error(
          functionError.message ||
            "The seed-demo-users function is not deployed yet."
        );
      }
      if (data?.error) throw new Error(data.error);

      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        setNotice(
          `Seeded ${data.seeded ?? 0} of ${data.expected ?? 0} accounts. ${
            data.errors.length
          } item(s) need attention: ${data.errors.slice(0, 3).join(" · ")}`
        );
      } else {
        setNotice(
          `Seeded ${data?.seeded ?? 0} demo accounts and their sample records.`
        );
      }

      await loadUsers();
    } catch (err: any) {
      setError(err.message || "Failed to seed demo accounts");
    } finally {
      setSeedingDemo(false);
    }
  };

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
      setCredentialsKind("created");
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

  const copyPassword = async () => {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(credentials.password);
      setCopiedPassword(true);
      window.setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      setError("Could not copy to the clipboard. Select and copy manually.");
    }
  };

  const openEdit = (item: any) => {
    setEditingUser(item);
    setEditForm({
      first_name: item.first_name ?? "",
      last_name: item.last_name ?? "",
      phone: item.phone ?? "",
      role: (item.role ?? "teacher") as Role,
    });
    setError(null);
    setNotice(null);
    setEditModal(true);
  };

  const saveEdit = async () => {
    if (!supabase || !user || !editingUser) return;
    setError(null);
    setNotice(null);
    try {
      const firstName = editForm.first_name.trim();
      const lastName = editForm.last_name.trim();
      if (!firstName || !lastName) {
        throw new Error("First and last name are required.");
      }

      const isSelf = editingUser.id === user.id;
      const roleChanged = editForm.role !== editingUser.role;

      if (roleChanged && role !== "system_admin") {
        throw new Error("Only a system administrator can change roles.");
      }
      if (roleChanged && isSelf) {
        throw new Error("You cannot change your own role.");
      }
      if (
        roleChanged &&
        !window.confirm(
          `Change ${editingUser.first_name} ${editingUser.last_name}'s role from ${roleLabel(
            editingUser.role
          )} to ${roleLabel(editForm.role)}?`
        )
      ) {
        return;
      }

      setSavingEdit(true);

      const payload: Record<string, unknown> = {
        first_name: firstName,
        last_name: lastName,
        phone: editForm.phone.trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (roleChanged) payload.role = editForm.role;

      const { error: updateError } = await supabase
        .from("users")
        .update(payload)
        .eq("id", editingUser.id);
      if (updateError) throw updateError;

      await supabase.from("admin_actions").insert([
        {
          admin_id: user.id,
          target_user_id: editingUser.id,
          action: roleChanged ? "role_change" : "update",
          reason: roleChanged
            ? `Role changed from ${editingUser.role} to ${editForm.role}`
            : "User details updated by admin",
        },
      ]);

      setNotice("User updated.");
      setEditModal(false);
      setEditingUser(null);
      await loadUsers();
    } catch (err: any) {
      setError(err.message || "Failed to update user.");
    } finally {
      setSavingEdit(false);
    }
  };

  const resetPassword = async (userItem: any) => {
    if (!supabase || !canCreate || userItem.id === user?.id) return;
    if (userItem.role === "system_admin" && role !== "system_admin") {
      setError("Only a system administrator can reset another system administrator's password.");
      return;
    }
    if (
      !window.confirm(
        `Reset the password for ${userItem.first_name} ${userItem.last_name}? Their current password will stop working immediately.`
      )
    ) {
      return;
    }

    setResettingId(userItem.id);
    setError(null);
    setNotice(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        "admin-reset-password",
        { body: { user_id: userItem.id } }
      );

      if (fnError) {
        let message = fnError.message || "Failed to reset the password.";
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
            " Make sure the admin-reset-password Edge Function is deployed in Supabase.";
        }
        throw new Error(message);
      }

      if (!data?.temporary_password) {
        throw new Error(
          "The password was changed but no temporary password was returned. Reset it from the Supabase dashboard if needed."
        );
      }

      setCredentials({
        email: data.user?.email ?? userItem.email,
        password: data.temporary_password,
        first_name: data.user?.first_name ?? userItem.first_name,
        last_name: data.user?.last_name ?? userItem.last_name,
        role: data.user?.role ?? userItem.role,
      });
      setCredentialsKind("reset");
      setNotice(
        `Password reset for ${userItem.first_name} ${userItem.last_name}.`
      );
      await loadUsers();
    } catch (err: any) {
      setError(err.message || "Failed to reset the password.");
    } finally {
      setResettingId(null);
    }
  };

  const toggleUserStatus = async (userItem: any) => {
    if (!supabase || !user) return;
    const wasActive = userItem.status === "active";
    const newStatus = wasActive ? "suspended" : "active";
    setError(null);
    setNotice(null);
    try {
      const payload: Record<string, unknown> = {
        status: newStatus,
        is_active: newStatus === "active",
        updated_at: new Date().toISOString(),
      };

      if (newStatus === "active") {
        payload.terminated_at = null;
        payload.termination_reason = null;
        payload.terminated_by = null;
      }

      const { error: updateError } = await supabase
        .from("users")
        .update(payload)
        .eq("id", userItem.id);

      if (updateError) throw updateError;

      await supabase.from("admin_actions").insert([
        {
          admin_id: user.id,
          target_user_id: userItem.id,
          action: wasActive ? "suspend" : "reactivate",
          reason: `User ${wasActive ? "suspended" : "reactivated"} by admin`,
        },
      ]);

      setNotice(
        newStatus === "suspended"
          ? "User suspended."
          : userItem.status === "terminated"
            ? "User reactivated."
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
        <div className="flex flex-wrap items-center gap-2">
          {user.role === "system_admin" && (
            <Button
              variant="outline"
              onClick={seedDemoAccounts}
              disabled={seedingDemo}
              className="w-fit"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              {seedingDemo ? "Seeding demo data…" : "Seed demo accounts"}
            </Button>
          )}
          {canCreate && (
            <Button onClick={openAdd} className="w-fit">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add User
            </Button>
          )}
        </div>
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
                              size="icon-sm"
                              aria-label={`Edit ${item.first_name} ${item.last_name}`}
                              title="Edit details"
                              onClick={() => openEdit(item)}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            {canCreate &&
                              !isSelf &&
                              item.status === "active" && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Reset password for ${item.first_name} ${item.last_name}`}
                                  title="Reset password"
                                  onClick={() => resetPassword(item)}
                                  disabled={resettingId === item.id}
                                >
                                  <KeyRound
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </Button>
                              )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleUserStatus(item)}
                              disabled={isSelf}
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
        isOpen={editModal}
        onClose={() => {
          if (savingEdit) return;
          setEditModal(false);
          setEditingUser(null);
        }}
        title="Edit User"
        description={
          editingUser
            ? `Update the account details for ${editingUser.first_name} ${editingUser.last_name}.`
            : "Update the account details."
        }
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setEditModal(false);
                setEditingUser(null);
              }}
              disabled={savingEdit}
            >
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={savingEdit}>
              {savingEdit ? "Saving…" : "Save Changes"}
            </Button>
          </>
        }
      >
        {editingUser && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="First name"
              value={editForm.first_name}
              onChange={(e) =>
                setEditForm({ ...editForm, first_name: e.target.value })
              }
              required
            />
            <Input
              label="Last name"
              value={editForm.last_name}
              onChange={(e) =>
                setEditForm({ ...editForm, last_name: e.target.value })
              }
              required
            />
            <Input
              label="Email"
              value={editingUser.email}
              disabled
              readOnly
              className="sm:col-span-2"
              helper="Sign-in email changes are not supported from this page."
            />
            <Input
              label="Phone"
              type="tel"
              value={editForm.phone}
              onChange={(e) =>
                setEditForm({ ...editForm, phone: e.target.value })
              }
              placeholder="Optional"
            />
            {role === "system_admin" ? (
              <Select
                label="Role"
                value={editForm.role}
                onChange={(e) =>
                  setEditForm({ ...editForm, role: e.target.value as Role })
                }
                disabled={editingUser.id === user.id}
                helper={
                  editingUser.id === user.id
                    ? "You cannot change your own role."
                    : "Role changes take effect on the user's next request."
                }
              >
                {availableRoles.map((option) => (
                  <option key={option} value={option}>
                    {roleLabel(option)}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-slate-700">
                  Role
                </span>
                <div className="flex h-10 items-center">
                  <Badge variant="outline">{roleLabel(editingUser.role)}</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Only a system administrator can change roles.
                </p>
              </div>
            )}
            <Alert variant="info" className="sm:col-span-2">
              Name and phone changes apply immediately. Use Reset password for a
              one-time temporary password — existing passwords cannot be viewed.
            </Alert>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(credentials)}
        onClose={() => setCredentials(null)}
        title={credentialsKind === "created" ? "User created" : "Password reset"}
        description={
          credentialsKind === "created"
            ? "Share these credentials securely. The password is shown only once."
            : "The previous password no longer works. Share this temporary password securely; it is shown only once."
        }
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
              <code className="block select-all break-all rounded-md bg-slate-900 px-3 py-2 font-mono text-sm text-white">
                {credentials.password}
              </code>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={copyPassword}>
                  {copiedPassword ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Copied password
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Copy password only
                    </>
                  )}
                </Button>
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
