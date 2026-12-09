import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Save,
  Shield,
  UserRound,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button, Input, Select } from "@/components/ui";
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
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

type TabKey = "profile" | "security" | "users" | "system";

const roleLabel = (value?: string) =>
  value
    ? value
        .split("_")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ")
    : "Member";

const AUDIENCE_OPTIONS = ["all", "students", "staff", "parents"] as const;

const SETTING_DEFAULTS: Record<string, string> = {
  notice_default_audience: "all",
  notice_default_expiry_days: "30",
  notice_default_pinned: "false",
};

const formatDate = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const Settings = () => {
  const { user, logout, isLoading, refresh } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");

  const role = user?.role as string | undefined;
  const isAdmin = hasAnyRole(role, [
    "board",
    "principal",
    "system_admin",
    "registrar",
  ]);

  // Profile form
  const [profileForm, setProfileForm] = useState({
    first_name: "",
    last_name: "",
    phone: "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Password form
  const [passwordForm, setPasswordForm] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  // Notice defaults
  const [settingsMap, setSettingsMap] =
    useState<Record<string, string>>(SETTING_DEFAULTS);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      first_name: user.first_name ?? "",
      last_name: user.last_name ?? "",
      phone: user.phone ?? "",
    });
  }, [user]);

  const loadSettings = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured || !isAdmin) return;
    setSettingsLoading(true);
    setSettingsError(null);
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("key, value");
      if (error) throw error;
      const next = { ...SETTING_DEFAULTS };
      (data ?? []).forEach((row: { key: string; value: string }) => {
        if (row.key in SETTING_DEFAULTS) next[row.key] = row.value;
      });
      setSettingsMap(next);
    } catch (err: any) {
      const message = err?.message || "Failed to load settings.";
      setSettingsError(
        /relation .* does not exist|Could not find the table/i.test(message)
          ? "The system_settings table is missing. Run supabase/phase2_settings_users_notices.sql in the Supabase SQL Editor."
          : message
      );
    } finally {
      setSettingsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (activeTab === "system" && isAdmin) loadSettings();
  }, [activeTab, isAdmin, loadSettings]);

  const saveProfile = async () => {
    if (!supabase) return;
    setProfileError(null);
    setProfileNotice(null);

    if (!profileForm.first_name.trim() || !profileForm.last_name.trim()) {
      setProfileError("First and last name are required.");
      return;
    }

    setProfileSaving(true);
    try {
      const { error } = await supabase.rpc("update_my_profile", {
        p_first_name: profileForm.first_name.trim(),
        p_last_name: profileForm.last_name.trim(),
        p_phone: profileForm.phone.trim() || null,
      });
      if (error) throw error;

      await refresh();
      setProfileNotice("Profile updated.");
    } catch (err: any) {
      const message = err?.message || "Failed to update your profile.";
      setProfileError(
        /could not find the function|does not exist/i.test(message)
          ? "The profile update function is missing. Run supabase/phase2_settings_users_notices.sql in the Supabase SQL Editor."
          : message
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const changePassword = async () => {
    if (!supabase || !user?.email) return;
    setPasswordError(null);
    setPasswordNotice(null);

    if (!passwordForm.current) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (passwordForm.next.length < 8) {
      setPasswordError("The new password must be at least 8 characters.");
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    if (passwordForm.next === passwordForm.current) {
      setPasswordError("Choose a password different from the current one.");
      return;
    }

    setPasswordSaving(true);
    try {
      // Re-authenticate before changing the password so an unattended
      // session cannot be used to lock the owner out.
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: passwordForm.current,
      });
      if (verifyError) {
        throw new Error("Your current password is incorrect.");
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: passwordForm.next,
      });
      if (updateError) throw updateError;

      setPasswordForm({ current: "", next: "", confirm: "" });
      setPasswordNotice(
        "Password updated. Use the new password the next time you sign in."
      );
    } catch (err: any) {
      setPasswordError(err?.message || "Failed to change your password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const saveSettings = async () => {
    if (!supabase || !user) return;
    setSettingsError(null);
    setSettingsNotice(null);

    const expiryDays = Number(settingsMap.notice_default_expiry_days);
    if (!Number.isFinite(expiryDays) || expiryDays < 0 || expiryDays > 365) {
      setSettingsError("Default expiry must be a number between 0 and 365 days.");
      return;
    }

    setSettingsSaving(true);
    try {
      const now = new Date().toISOString();
      const rows = Object.entries(SETTING_DEFAULTS).map(([key]) => ({
        key,
        value: String(settingsMap[key] ?? SETTING_DEFAULTS[key]),
        updated_at: now,
        updated_by: user.id,
      }));

      const { error } = await supabase
        .from("system_settings")
        .upsert(rows, { onConflict: "key" });
      if (error) throw error;

      setSettingsNotice("Preferences saved. New notices will use these defaults.");
    } catch (err: any) {
      const message = err?.message || "Failed to save settings.";
      setSettingsError(
        /relation .* does not exist|Could not find the table/i.test(message)
          ? "The system_settings table is missing. Run supabase/phase2_settings_users_notices.sql in the Supabase SQL Editor."
          : message
      );
    } finally {
      setSettingsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-[spin_1s_linear_infinite] rounded-full border-4 border-slate-200 border-t-primary-900" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md text-center shadow-lg">
          <div className="p-8">
            <Lock className="mx-auto h-6 w-6 text-danger-500" aria-hidden="true" />
            <h2 className="mt-2 font-display text-xl font-semibold text-slate-900">
              Session ended
            </h2>
            <p className="mt-2 text-slate-500">
              Please sign in again to manage your settings.
            </p>
            <Button className="mt-4" onClick={() => navigate("/login")}>
              Go to sign in
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Lock; adminOnly: boolean }> = [
    { key: "profile", label: "Profile", icon: UserRound, adminOnly: false },
    { key: "security", label: "Security", icon: KeyRound, adminOnly: false },
    { key: "users", label: "User Management", icon: Users, adminOnly: true },
    { key: "system", label: "System Config", icon: Shield, adminOnly: true },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Manage your account, security and college-wide preferences
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Settings sections">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const disabled = tab.adminOnly && !isAdmin;
          return (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? "default" : "outline"}
              onClick={() => setActiveTab(tab.key)}
              disabled={disabled}
              role="tab"
              aria-selected={activeTab === tab.key}
              title={
                disabled ? "Only administrators can open this section" : undefined
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {activeTab === "profile" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal details</CardTitle>
              <CardDescription>
                Update the name and phone number shown across the college system.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {profileError && (
                <Alert variant="danger" title="Could not save your profile" className="mb-4">
                  {profileError}
                </Alert>
              )}
              {profileNotice && (
                <Alert variant="success" className="mb-4">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {profileNotice}
                  </span>
                </Alert>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Input
                  label="First name"
                  value={profileForm.first_name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, first_name: e.target.value })
                  }
                  autoComplete="given-name"
                  required
                />
                <Input
                  label="Last name"
                  value={profileForm.last_name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, last_name: e.target.value })
                  }
                  autoComplete="family-name"
                  required
                />
                <Input
                  label="Phone"
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                  autoComplete="tel"
                  placeholder="Optional"
                />
                <Input
                  label="Email"
                  value={user.email}
                  readOnly
                  disabled
                  helper="Contact an administrator to change your sign-in email."
                />
              </div>

              <div className="mt-6 flex items-center gap-2">
                <Button onClick={saveProfile} disabled={profileSaving}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {profileSaving ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
              <CardDescription>
                Your role and account status are assigned by the administration.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-sm font-medium text-slate-600">Role</dt>
                  <dd className="mt-1">
                    <Badge variant="info">{roleLabel(user.role)}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-slate-600">Status</dt>
                  <dd className="mt-1">
                    <Badge variant={user.is_active ? "success" : "danger"}>
                      {user.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-slate-600">
                    Email verified
                  </dt>
                  <dd className="mt-1">
                    <Badge variant={user.email_verified ? "success" : "warning"}>
                      {user.email_verified ? "Yes" : "No"}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-slate-600">
                    Member since
                  </dt>
                  <dd className="mt-1 text-sm text-slate-900">
                    {formatDate(user.created_at)}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 border-t border-slate-200 pt-5">
                <Button variant="destructive" onClick={() => logout()}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "security" && (
        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>
              Confirm your current password, then choose a new one of at least 8
              characters.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {passwordError && (
              <Alert variant="danger" title="Could not change your password" className="mb-4">
                {passwordError}
              </Alert>
            )}
            {passwordNotice && (
              <Alert variant="success" className="mb-4">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {passwordNotice}
                </span>
              </Alert>
            )}

            <div className="grid max-w-2xl grid-cols-1 gap-4">
              <Input
                label="Current password"
                type="password"
                value={passwordForm.current}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, current: e.target.value })
                }
                autoComplete="current-password"
                required
              />
              <Input
                label="New password"
                type="password"
                value={passwordForm.next}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, next: e.target.value })
                }
                autoComplete="new-password"
                helper="Use at least 8 characters. A mix of letters, numbers and symbols is stronger."
                required
              />
              <Input
                label="Confirm new password"
                type="password"
                value={passwordForm.confirm}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirm: e.target.value })
                }
                autoComplete="new-password"
                required
              />
              <div>
                <Button onClick={changePassword} disabled={passwordSaving}>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  {passwordSaving ? "Updating…" : "Update password"}
                </Button>
              </div>
            </div>

            <Alert variant="info" className="mt-6 max-w-2xl">
              Changing your password does not sign out other devices that are
              already signed in. If you think someone else has access to your
              account, change the password and contact an administrator.
            </Alert>
          </CardContent>
        </Card>
      )}

      {activeTab === "users" && isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>User Management</CardTitle>
            <CardDescription>
              Create accounts, assign roles, reset passwords and suspend or
              terminate users.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">
              User accounts live on a dedicated page so there is one place to add
              staff, student and parent logins and to review their access.
            </p>
            <Button className="mt-4" onClick={() => navigate("/admin/users")}>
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
              College-wide defaults stored in the database and shared by every
              administrator.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {settingsError && (
              <Alert variant="danger" title="Could not load or save settings" className="mb-4">
                {settingsError}
              </Alert>
            )}
            {settingsNotice && (
              <Alert variant="success" className="mb-4">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {settingsNotice}
                </span>
              </Alert>
            )}

            {settingsLoading ? (
              <p className="py-6 text-sm text-slate-500">Loading settings…</p>
            ) : (
              <div className="max-w-2xl space-y-5">
                <div className="rounded-lg border border-slate-200 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Notice defaults
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    These values prefill the Publish Notice form. They do not
                    change notices that are already published.
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      label="Default audience"
                      value={settingsMap.notice_default_audience}
                      onChange={(e) =>
                        setSettingsMap({
                          ...settingsMap,
                          notice_default_audience: e.target.value,
                        })
                      }
                    >
                      {AUDIENCE_OPTIONS.map((audience) => (
                        <option key={audience} value={audience}>
                          {audience.charAt(0).toUpperCase() + audience.slice(1)}
                        </option>
                      ))}
                    </Select>

                    <Input
                      label="Default expiry (days)"
                      type="number"
                      min={0}
                      max={365}
                      value={settingsMap.notice_default_expiry_days}
                      onChange={(e) =>
                        setSettingsMap({
                          ...settingsMap,
                          notice_default_expiry_days: e.target.value,
                        })
                      }
                      helper="Use 0 for notices that do not expire."
                    />

                    <Select
                      label="Pin new notices by default"
                      value={settingsMap.notice_default_pinned}
                      onChange={(e) =>
                        setSettingsMap({
                          ...settingsMap,
                          notice_default_pinned: e.target.value,
                        })
                      }
                      className="sm:col-span-2"
                    >
                      <option value="false">No</option>
                      <option value="true">Yes — keep at the top</option>
                    </Select>
                  </div>
                </div>

                <Button onClick={saveSettings} disabled={settingsSaving}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {settingsSaving ? "Saving…" : "Save preferences"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Settings;
