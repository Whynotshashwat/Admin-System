import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Lock, LogOut, Shield, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button, Input } from "@/components/ui";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { hasAnyRole } from "@/lib/auth";

export const Settings = () => {
  const { user, logout, isLoading } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("profile");

  const role = user?.role as string | undefined;
  const isAdmin = hasAnyRole(role, [
    "board",
    "principal",
    "system_admin",
    "registrar",
  ]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-[spin_1s_linear_infinite] rounded-full border-4 border-slate-200 border-t-primary-900" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Manage your profile and system configuration
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "profile" ? "default" : "outline"}
          onClick={() => setActiveTab("profile")}
        >
          <Lock className="h-4 w-4" aria-hidden="true" />
          Profile
        </Button>
        <Button
          variant={activeTab === "users" ? "default" : "outline"}
          onClick={() => setActiveTab("users")}
          disabled={!isAdmin}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          User Management
        </Button>
        <Button
          variant={activeTab === "system" ? "default" : "outline"}
          onClick={() => setActiveTab("system")}
          disabled={!isAdmin}
        >
          <Shield className="h-4 w-4" aria-hidden="true" />
          System Config
        </Button>
      </div>

      {activeTab === "profile" && (
        <Card>
          <CardHeader>
            <CardTitle>User Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">
                  Name
                </label>
                <p className="text-sm text-slate-900">
                  {user?.first_name} {user?.last_name}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">
                  Email
                </label>
                <p className="text-sm text-slate-900">{user?.email}</p>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">
                  Role
                </label>
                <Badge variant="info">{user?.role}</Badge>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">
                  Status
                </label>
                <Badge variant={user?.is_active ? "success" : "danger"}>
                  {user?.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">
                  Email Verified
                </label>
                <Badge variant={user?.email_verified ? "success" : "warning"}>
                  {user?.email_verified ? "Yes" : "No"}
                </Badge>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">
                  Member Since
                </label>
                <p className="text-sm text-slate-900">{user?.created_at}</p>
              </div>
            </div>
            <div className="mt-8 flex gap-2">
              <Button variant="destructive" onClick={() => logout()}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "users" && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>User Management</CardTitle>
            <CardDescription>
              Create accounts, assign roles, and suspend or terminate users.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">
              User accounts are managed on a dedicated page so there is a single
              place to add staff, student and parent logins, and to review their
              access.
            </p>
            <Button
              className="mt-4"
              onClick={() => navigate("/admin/users")}
            >
              Open User Management
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === "system" && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>System Configuration</CardTitle>
            <CardDescription>
              System-wide settings and configuration
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Card padded={false}>
                <CardContent className="p-4">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Attendance Settings
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">
                        Attendance Threshold (%)
                      </span>
                      <Input type="number" defaultValue="75" className="w-20" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">
                        Auto-mark absent after (days)
                      </span>
                      <Input type="number" defaultValue="3" className="w-20" />
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card padded={false}>
                <CardContent className="p-4">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Fee Settings
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">
                        Late Fee per Day (₹)
                      </span>
                      <Input type="number" defaultValue="10" className="w-20" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">
                        Fee Reminder Days Before Due
                      </span>
                      <Input type="number" defaultValue="3" className="w-20" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className="mt-6">
              <Button
                variant="outline"
                onClick={() => alert("Save settings coming soon")}
              >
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
