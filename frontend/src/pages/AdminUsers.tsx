import { useEffect, useState } from "react";
import { Search, Plus, Clock, Shield, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Button,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole } from "@/lib/auth";

export const AdminUsers = () => {
  const { user, isLoading } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "system_admin", "registrar"]);

  useEffect(() => {
    const loadUsers = async () => {
      if (!isSupabaseConfigured || !supabase || !canManage) return;
      try {
        const { data, error: dbError } = await supabase
          .from("users")
          .select("*")
          .order("created_at", { ascending: false });
        if (dbError) throw dbError;
        setUsers(data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load users");
      }
    };
    loadUsers();
  }, [user, isSupabaseConfigured, supabase, canManage]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]" />
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg text-center">
          <div className="p-8">
            <Shield className="h-6 w-6 text-danger-500" />
            <h2 className="text-xl font-semibold serif text-slate-900 mt-2">Access Denied</h2>
            <p className="mt-2 text-slate-500">You don't have permission to manage users.</p>
          </div>
        </Card>
      </div>
    );
  }

  const filteredUsers = users.filter((u) =>
    `${u.email} ${u.first_name} ${u.last_name} ${u.role}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const toggleUserStatus = async (userId: string) => {
    const userItem = users.find((u) => u.id === userId);
    if (!userItem) return;

    const newStatus = userItem.status === "active" ? "suspended" : "active";
    try {
      const { error: updateError } = await supabase
        .from("users")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", userId);

      if (updateError) throw updateError;

      await supabase.from("admin_actions").insert([
        {
          admin_id: user.id,
          target_user_id: userId,
          action: userItem.status === "active" ? "suspend" : "reactivate",
          reason: `User ${userItem.status === "active" ? "suspended" : "reactivated"} by admin`,
        },
      ]);

      const { data } = await supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: false });
      setUsers(data || []);
    } catch (err: any) {
      setError(err.message || "Failed to update user status");
    }
  };

  const terminateUser = async (userId: string) => {
    if (!confirm("Are you sure you want to terminate this user?")) return;

    try {
      const { error: updateError } = await supabase
        .from("users")
        .update({
          status: "terminated",
          is_active: false,
          terminated_at: new Date().toISOString(),
          terminated_by: user.id,
        })
        .eq("id", userId);

      if (updateError) throw updateError;

      await supabase.from("admin_actions").insert([
        {
          admin_id: user.id,
          target_user_id: userId,
          action: "terminate",
          reason: `User terminated by admin`,
        },
      ]);

      const { data } = await supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: false });
      setUsers(data || []);
    } catch (err: any) {
      setError(err.message || "Failed to terminate user");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">User Management</h1>
          <p className="text-sm text-slate-500">Manage user accounts and roles</p>
        </div>
        <Button variant="outline" onClick={() => alert("Create user form coming soon")}>
          <Plus className="h-4 w-4 mr-2" /> Add User
        </Button>
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>User Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <Input
                placeholder="Search by name, email, or role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4 text-slate-400" />}
                className="w-full md:w-96"
              />
            </div>
            <div className="overflow-x-auto">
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
                  {filteredUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8">
                        No users found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredUsers.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="font-medium">{u.first_name} {u.last_name}</div>
                        </TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{u.role}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              u.status === "active"
                                ? "success"
                                : u.status === "suspended"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {u.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{u.created_at?.slice(0, 10) || "—"}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleUserStatus(u.id)}
                              disabled={u.status === "terminated"}
                            >
                              {u.status === "active" ? (
                                <>
                                  <Clock className="h-3 w-3 mr-1" />
                                  Suspend
                                </>
                              ) : u.status === "suspended" ? (
                                <>
                                  <Shield className="h-3 w-3 mr-1" />
                                  Reactivate
                                </>
                              ) : (
                                <>
                                  <Shield className="h-3 w-3 mr-1" />
                                  Activate
                                </>
                              )}
                            </Button>
                            {u.status !== "terminated" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => terminateUser(u.id)}
                                className="text-danger-600 hover:text-danger-700"
                              >
                                <Trash2 className="h-3 w-3 mr-1" />Terminate
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminUsers;
