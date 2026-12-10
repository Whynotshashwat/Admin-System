import { useCallback, useEffect, useState } from "react";
import { Edit, Pin, Plus, Search, Trash2 } from "lucide-react";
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
  Textarea,
} from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { UrgencyBadge } from "@/components/notices/DashboardNotices";
import { useNotices } from "@/context/NoticesContext";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole } from "@/lib/auth";
import { NOTICE_AUDIENCES } from "@/lib/notices";

const NOTICE_TYPES = [
  "general",
  "academic",
  "exam",
  "fee",
  "holiday",
  "emergency",
] as const;

const AUDIENCES = NOTICE_AUDIENCES;

type NoticeDefaults = {
  audience: (typeof AUDIENCES)[number];
  expiryDays: number;
  pinned: boolean;
};

const DEFAULT_PREFERENCES: NoticeDefaults = {
  audience: "all",
  expiryDays: 30,
  pinned: false,
};

const formatDateInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const dateInDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatDateInput(date);
};

const toDateInput = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDateInput(date);
};

const isExpired = (value?: string | null) => {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.getTime() <= Date.now();
};

const emptyForm = {
  title: "",
  content: "",
  notice_type: "general",
  audience: "all",
  department_id: "",
  expiry_date: "",
  is_pinned: false,
};

export const Messages = () => {
  const { user, isLoading } = useAuth();
  const {
    markAllRead,
    refresh: refreshLiveNotices,
    notices: liveNotices,
  } = useNotices();
  const [notices, setNotices] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [preferences, setPreferences] =
    useState<NoticeDefaults>(DEFAULT_PREFERENCES);

  const role = user?.role as string | undefined;
  const canPublish = hasAnyRole(role, [
    "board",
    "principal",
    "vice_principal",
    "dean",
    "registrar",
    "hod",
    "system_admin",
  ]);
  // Every authenticated role may read notices; RLS decides which notices they
  // actually receive (audience + expiry), so there is nothing to gate here.
  const canView = Boolean(role);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [nData, dData] = await Promise.all([
        supabase
          .from("notices")
          .select("*, users(first_name, last_name), departments(name)")
          .order("is_pinned", { ascending: false })
          .order("publish_date", { ascending: false })
          .limit(200),
        supabase.from("departments").select("id, name").order("name"),
      ]);
      if (nData.error) throw nData.error;
      if (dData.error) throw dData.error;

      setNotices(nData.data || []);
      setDepartments(dData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load notices");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Opening Messages marks every live notice as read, and anything that
  // arrives while the page is open is marked read too.
  useEffect(() => {
    markAllRead();
  }, [markAllRead, liveNotices.length]);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !canPublish) return;
    let mounted = true;

    (async () => {
      const { data } = await supabase
        .from("system_settings")
        .select("key, value");

      if (!mounted || !data) return;
      const map: Record<string, string> = {};
      data.forEach((row: { key: string; value: string }) => {
        map[row.key] = row.value;
      });

      const audience = AUDIENCES.includes(
        map.notice_default_audience as (typeof AUDIENCES)[number]
      )
        ? (map.notice_default_audience as (typeof AUDIENCES)[number])
        : DEFAULT_PREFERENCES.audience;
      const expiryDays = Number(map.notice_default_expiry_days);

      setPreferences({
        audience,
        expiryDays: Number.isFinite(expiryDays)
          ? Math.min(Math.max(expiryDays, 0), 365)
          : DEFAULT_PREFERENCES.expiryDays,
        pinned: map.notice_default_pinned === "true",
      });
    })().catch(() => {
      // Keep the built-in defaults when preferences cannot be loaded.
    });

    return () => {
      mounted = false;
    };
  }, [canPublish]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      audience: preferences.audience,
      expiry_date:
        preferences.expiryDays > 0 ? dateInDays(preferences.expiryDays) : "",
      is_pinned: preferences.pinned,
    });
    setError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setForm({
      title: item.title ?? "",
      content: item.content ?? "",
      notice_type: item.notice_type ?? "general",
      audience: item.audience ?? "all",
      department_id: item.department_id ?? "",
      expiry_date: toDateInput(item.expiry_date),
      is_pinned: Boolean(item.is_pinned),
    });
    setError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const title = form.title.trim();
      const content = form.content.trim();
      if (!title) throw new Error("Title is required.");
      if (!content) throw new Error("Notice content is required.");

      const expiryDate = form.expiry_date
        ? new Date(`${form.expiry_date}T23:59:59`).toISOString()
        : null;

      const payload = {
        title,
        content,
        notice_type: form.notice_type,
        audience: form.audience,
        department_id: form.department_id || null,
        expiry_date: expiryDate,
        is_pinned: Boolean(form.is_pinned),
        updated_at: new Date().toISOString(),
      };

      if (editing?.id) {
        const { error: updateError } = await supabase
          .from("notices")
          .update(payload)
          .eq("id", editing.id);
        if (updateError) throw updateError;
        setNotice("Notice updated.");
      } else {
        const { error: insertError } = await supabase.from("notices").insert([
          {
            ...payload,
            published_by: user?.id ?? null,
            publish_date: new Date().toISOString(),
          },
        ]);
        if (insertError) throw insertError;
        setNotice("Notice published.");
      }

      setModalOpen(false);
      setEditing(null);
      await loadData();
      void refreshLiveNotices();
    } catch (err: any) {
      setError(err.message || "Failed to save notice.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: any) => {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Delete notice "${item.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase
        .from("notices")
        .delete()
        .eq("id", item.id);
      if (deleteError) throw deleteError;
      setNotice("Notice deleted.");
      await loadData();
      void refreshLiveNotices();
    } catch (err: any) {
      setError(err.message || "Failed to delete notice.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="h-10 w-10 animate-[spin_1s_linear_infinite] rounded-full border-4 border-line border-t-primary-900" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <Card padded={false} className="w-full max-w-md text-center shadow-lg">
          <div className="p-8">
            <h2 className="font-display text-xl font-semibold text-fg">
              Access Denied
            </h2>
            <p className="mt-2 text-fg-subtle">
              You don't have permission to view messages.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const query = search.trim().toLowerCase();
  const filtered = !query
    ? notices
    : notices.filter((item) =>
        [
          item.title,
          item.content,
          item.notice_type,
          item.audience,
          item.departments?.name,
          item.users?.first_name,
          item.users?.last_name,
          item.expiry_date,
          isExpired(item.expiry_date) ? "expired" : "active",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query)
      );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Messages &amp; Notices</h1>
          <p className="page-subtitle">
            College announcements and communications
          </p>
        </div>
        {canPublish && (
          <Button onClick={openCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Publish Notice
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
          <CardTitle>College Notices</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Input
              placeholder="Search notices by title, type or audience…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
              className="w-full md:max-w-md"
            />

            <Table className="min-w-[880px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Audience</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Published By</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead>Expires</TableHead>
                  {canPublish && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canPublish ? 8 : 7}
                      className="py-8 text-center"
                    >
                      No notices found.
                      {canPublish && " Use Publish Notice to create one."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((item) => (
                    <TableRow
                      key={item.id}
                      className={item.is_pinned ? "bg-state-warning-soft/40" : undefined}
                    >
                      <TableCell className="max-w-md">
                        <div className="flex items-center gap-2">
                          {item.is_pinned && (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 text-accent-600"
                              aria-label="Pinned"
                            />
                          )}
                          <span className="font-medium text-fg">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-sm text-fg-subtle">
                          {item.content}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <UrgencyBadge notice={item} />
                          <span className="text-2xs capitalize text-fg-subtle">
                            {item.notice_type}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize">
                        {item.audience}
                      </TableCell>
                      <TableCell>{item.departments?.name || "All"}</TableCell>
                      <TableCell>
                        {[item.users?.first_name, item.users?.last_name]
                          .filter(Boolean)
                          .join(" ") || "—"}
                      </TableCell>
                      <TableCell>
                        {item.publish_date
                          ? new Date(item.publish_date).toLocaleDateString()
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {item.expiry_date ? (
                          <span className="flex flex-wrap items-center gap-2">
                            {new Date(item.expiry_date).toLocaleDateString()}
                            {isExpired(item.expiry_date) && (
                              <Badge variant="danger">Expired</Badge>
                            )}
                          </span>
                        ) : (
                          <span className="text-fg-subtle">Never</span>
                        )}
                      </TableCell>
                      {canPublish && (
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Edit ${item.title}`}
                              title="Edit"
                              onClick={() => openEdit(item)}
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                              aria-label={`Delete ${item.title}`}
                              title="Delete"
                              onClick={() => handleDelete(item)}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Notice" : "Publish Notice"}
        description={
          editing
            ? "Update the announcement and save."
            : "Share an announcement with the college."
        }
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : editing ? "Save Changes" : "Publish"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="sm:col-span-2"
            required
          />
          <Select
            label="Type"
            value={form.notice_type}
            onChange={(e) =>
              setForm({ ...form, notice_type: e.target.value })
            }
          >
            {NOTICE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </option>
            ))}
          </Select>
          <Select
            label="Audience"
            value={form.audience}
            onChange={(e) => setForm({ ...form, audience: e.target.value })}
          >
            {AUDIENCES.map((audience) => (
              <option key={audience} value={audience}>
                {audience.charAt(0).toUpperCase() + audience.slice(1)}
              </option>
            ))}
          </Select>
          <Select
            label="Department"
            value={form.department_id}
            onChange={(e) =>
              setForm({ ...form, department_id: e.target.value })
            }
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
          <Input
            label="Expiry date"
            type="date"
            value={form.expiry_date}
            onChange={(e) =>
              setForm({ ...form, expiry_date: e.target.value })
            }
            helper="The notice stops appearing to its audience at the end of this day."
          />
          <Select
            label="Pin to top"
            value={String(form.is_pinned)}
            onChange={(e) =>
              setForm({ ...form, is_pinned: e.target.value === "true" })
            }
            className="sm:col-span-2"
          >
            <option value="false">No</option>
            <option value="true">Yes — keep at the top</option>
          </Select>
          <Alert variant="info" className="sm:col-span-2">
            Audience limits who can see the notice: students, staff, parents,
            alumni or everyone. Expired notices are hidden from that audience,
            while managers can still see them here. The default audience and
            expiry come from Settings → System Config.
          </Alert>
          <Textarea
            label="Content"
            rows={6}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            className="sm:col-span-2"
            placeholder="Write the announcement…"
            required
          />
        </div>
      </Modal>
    </div>
  );
};

export default Messages;
