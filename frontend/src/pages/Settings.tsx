import { useEffect, useState } from "react";
import { Shield, Users, Lock, LogOut, Edit as EditIcon } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole } from "@/lib/auth";

export const Settings = () => {
  const { user, logout, isLoading } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("profile");

  const role = user?.role as string | undefined;
  const isAdmin = hasAnyRole(role, ["board", "principal", "system_admin", "registrar"]);

  useEffect(() => {
    const loadUsers = async () => {
      if (!isSupabaseConfigured || !supabase || !isAdmin) {
        return;
      }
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
  }, [user, isSupabaseConfigured, supabase, isAdmin]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500">Manage system configuration and user accounts</p>
        </div>
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button
          variant={activeTab === "profile" ? "default" : "outline"}
          onClick={() => setActiveTab("profile")}
        >
          <Lock className="h-4 w-4 mr-2" /> Profile
        </Button>
        <Button
          variant={activeTab === "users" ? "default" : "outline"}
          onClick={() => setActiveTab("users")}
          disabled={!isAdmin}
        >
          <Users className="h-4 w-4 mr-2" /> User Management
        </Button>
        <Button
          variant={activeTab === "system" ? "default" : "outline"}
          onClick={() => setActiveTab("system")}
          disabled={!isAdmin}
        >
          <Shield className="h-4 w-4 mr-2" /> System Config
        </Button>
      </div>

      {activeTab === "profile" && (
        <Card>
          <CardHeader>
            <CardTitle>User Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Name</label>
                <p className="text-sm text-slate-900">
                  {user?.first_name} {user?.last_name}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Email</label>
                <p className="text-sm text-slate-900">{user?.email}</p>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Role</label>
                <Badge variant="info">{user?.role}</Badge>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Status</label>
                <Badge variant={user?.is_active ? "success" : "danger"}>
                  {user?.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Email Verified</label>
                <Badge variant={user?.email_verified ? "success" : "warning"}>
                  {user?.email_verified ? "Yes" : "No"}
                </Badge>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Member Since</label>
                <p className="text-sm text-slate-900">{user?.created_at}</p>
              </div>
            </div>
            <div className="mt-8 flex gap-2">
              <Button variant="destructive" onClick={() => logout()}>
                <LogOut className="h-4 w-4 mr-2" /> Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "users" && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>User Management</CardTitle>
            <CardDescription>Manage system users and their roles</CardDescription>
          </CardHeader>
          <CardContent>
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
                  {users.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        No users found
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>{u.first_name} {u.last_name}</TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{u.role}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.is_active ? "success" : "danger"}>
                            {u.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>{u.created_at}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => alert("Edit user")}>
                            <EditIcon className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "system" && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>System Configuration</CardTitle>
            <CardDescription>System-wide settings and configuration</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card padded={false}>
                <CardContent className="p-4">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Attendance Settings</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Attendance Threshold (%)</span>
                      <Input type="number" defaultValue="75" className="w-20" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Auto-mark absent after (days)</span>
                      <Input type="number" defaultValue="3" className="w-20" />
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card padded={false}>
                <CardContent className="p-4">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Fee Settings</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Late Fee per Day (₹)</span>
                      <Input type="number" defaultValue="10" className="w-20" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Fee Reminder Days Before Due</span>
                      <Input type="number" defaultValue="3" className="w-20" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className="mt-6">
              <Button variant="outline" onClick={() => alert("Save settings coming soon")}>
                Save Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "system" && !isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>System Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="warning" title="Access Denied">
              You don't have permission to view system configuration.
            </Alert>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Settings;
