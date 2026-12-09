import {
  useCallback,
  useEffect,
  useState,
  type ElementType,
} from "react";
import {
  BookOpen,
  GraduationCap,
  Plus,
  Edit,
  Trash2,
  CalendarDays,
  Layers,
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
import { hasAnyRole, ACADEMIC_ROLES } from "@/lib/auth";

type Entity = "courses" | "branches" | "subjects" | "semesters";

const TABS: { key: Entity; label: string; icon: ElementType }[] = [
  { key: "courses", label: "Courses", icon: BookOpen },
  { key: "branches", label: "Branches", icon: GraduationCap },
  { key: "subjects", label: "Subjects", icon: Layers },
  { key: "semesters", label: "Semesters", icon: CalendarDays },
];

const ENTITY_LABELS: Record<Entity, string> = {
  courses: "Course",
  branches: "Branch",
  subjects: "Subject",
  semesters: "Semester",
};

const COLUMN_COUNTS: Record<Entity, number> = {
  courses: 5,
  branches: 4,
  subjects: 7,
  semesters: 5,
};

const EMPTY_FORMS: Record<Entity, Record<string, any>> = {
  courses: {
    name: "",
    code: "",
    department_id: "",
    duration_years: 4,
    total_semesters: 8,
    is_active: true,
  },
  branches: {
    name: "",
    code: "",
    course_id: "",
    is_active: true,
  },
  subjects: {
    name: "",
    code: "",
    credits: 3,
    hours_per_week: 3,
    semester_id: "",
    department_id: "",
    subject_type: "core",
    is_active: true,
  },
  semesters: {
    name: "",
    number: 1,
    branch_id: "",
    academic_year: "2026-27",
    start_date: "",
    end_date: "",
    is_active: true,
  },
};

export const Academics = () => {
  const { user, isLoading } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Entity>("courses");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<Record<string, any>>(EMPTY_FORMS.courses);
  const [saving, setSaving] = useState(false);

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, [
    "board",
    "principal",
    "vice_principal",
    "dean",
    "registrar",
    "hod",
    "system_admin",
  ]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "system_admin"]);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [cData, bData, sData, semData, deptData] = await Promise.all([
        supabase.from("courses").select("*").order("name"),
        supabase
          .from("branches")
          .select("*, courses(name)")
          .order("name"),
        supabase
          .from("subjects")
          .select("*, semesters(name), departments(name)")
          .order("name"),
        supabase
          .from("semesters")
          .select("*, branches(name)")
          .order("number"),
        supabase.from("departments").select("id, name, code").order("name"),
      ]);
      if (cData.error) throw cData.error;
      if (bData.error) throw bData.error;
      if (sData.error) throw sData.error;
      if (semData.error) throw semData.error;
      if (deptData.error) throw deptData.error;

      setCourses(cData.data || []);
      setBranches(bData.data || []);
      setSubjects(sData.data || []);
      setSemesters(semData.data || []);
      setDepartments(deptData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load academic data");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORMS[activeTab] });
    setError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setForm({ ...item });
    setError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setSaving(false);
  };

  const handleSave = async () => {
    if (!supabase) return;
    const entity = activeTab;
    const label = ENTITY_LABELS[entity];
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const name = String(form.name ?? "").trim();
      if (!name) throw new Error("Name is required.");

      const payload: Record<string, any> = { ...form };
      [
        "id",
        "created_at",
        "updated_at",
        "courses",
        "branches",
        "semesters",
        "departments",
      ].forEach((key) => delete payload[key]);

      payload.name = name;
      payload.is_active = Boolean(form.is_active);

      if (entity === "courses") {
        const code = String(form.code ?? "").trim();
        if (!code) throw new Error("Course code is required.");
        payload.code = code;
        payload.department_id = form.department_id || null;
        payload.duration_years = Number(form.duration_years) || 0;
        payload.total_semesters = Number(form.total_semesters) || 0;
      }

      if (entity === "branches") {
        const code = String(form.code ?? "").trim();
        if (!code) throw new Error("Branch code is required.");
        payload.code = code;
        payload.course_id = form.course_id || null;
      }

      if (entity === "subjects") {
        const code = String(form.code ?? "").trim();
        if (!code) throw new Error("Subject code is required.");
        payload.code = code;
        payload.credits = Number(form.credits) || 0;
        payload.hours_per_week = Number(form.hours_per_week) || 0;
        payload.semester_id = form.semester_id || null;
        payload.department_id = form.department_id || null;
        payload.subject_type = form.subject_type || "core";
      }

      if (entity === "semesters") {
        payload.number = Number(form.number) || 1;
        payload.branch_id = form.branch_id || null;
        payload.academic_year = String(form.academic_year ?? "").trim();
        if (!payload.academic_year) {
          throw new Error("Academic year is required.");
        }
        payload.start_date = form.start_date || null;
        payload.end_date = form.end_date || null;
      }

      payload.updated_at = new Date().toISOString();

      if (editing?.id) {
        const { error: updateError } = await supabase
          .from(entity)
          .update(payload)
          .eq("id", editing.id);
        if (updateError) throw updateError;
        setNotice(`${label} updated.`);
      } else {
        const { error: insertError } = await supabase
          .from(entity)
          .insert([payload]);
        if (insertError) throw insertError;
        setNotice(`${label} created.`);
      }

      closeModal();
      await loadData();
    } catch (err: any) {
      setError(err.message || `Failed to save ${label.toLowerCase()}.`);
      setSaving(false);
    }
  };

  const handleDelete = async (item: any) => {
    if (!supabase) return;
    const entity = activeTab;
    const label = ENTITY_LABELS[entity];

    const cascadeWarning: Record<Entity, string> = {
      courses:
        "This also deletes its branches, semesters, subjects and classes. Linked students will be unassigned.",
      branches:
        "This also deletes its semesters, subjects and classes. Linked students will be unassigned.",
      semesters:
        "This also deletes its subjects and classes. Linked students will be unassigned.",
      subjects: "This removes the subject and its class assignments.",
    };

    const confirmed = window.confirm(
      `Delete "${item.name}"?\n\n${cascadeWarning[entity]} This cannot be undone.`
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase
        .from(entity)
        .delete()
        .eq("id", item.id);
      if (deleteError) throw deleteError;
      setNotice(`${label} deleted.`);
      await loadData();
    } catch (err: any) {
      setError(err.message || `Failed to delete ${label.toLowerCase()}.`);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-[spin_1s_linear_infinite] rounded-full border-4 border-slate-200 border-t-primary-900" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md text-center shadow-lg">
          <div className="p-8">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Access Denied
            </h2>
            <p className="mt-2 text-slate-500">
              You don't have permission to view academics.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const totalColumns = COLUMN_COUNTS[activeTab] + (canManage ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Academic Management</h1>
          <p className="page-subtitle">
            Manage courses, branches, subjects and semesters
          </p>
        </div>
        {canManage && (
          <Button onClick={openCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add {ENTITY_LABELS[activeTab]}
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="danger" title="Could not complete the action">
          {error}
        </Alert>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Button
            key={tab.key}
            variant={activeTab === tab.key ? "default" : "outline"}
            onClick={() => {
              setActiveTab(tab.key);
              setNotice(null);
              setError(null);
            }}
          >
            <tab.icon className="h-4 w-4" aria-hidden="true" />
            {tab.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{ENTITY_LABELS[activeTab]}s</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {activeTab === "courses" && (
                  <>
                    <TableHead>Course Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Duration (Years)</TableHead>
                    <TableHead>Total Semesters</TableHead>
                    <TableHead>Status</TableHead>
                  </>
                )}
                {activeTab === "branches" && (
                  <>
                    <TableHead>Branch Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Status</TableHead>
                  </>
                )}
                {activeTab === "subjects" && (
                  <>
                    <TableHead>Subject Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Credits</TableHead>
                    <TableHead>Hours/Week</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Type</TableHead>
                  </>
                )}
                {activeTab === "semesters" && (
                  <>
                    <TableHead>Semester Name</TableHead>
                    <TableHead>Number</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Academic Year</TableHead>
                    <TableHead>Status</TableHead>
                  </>
                )}
                {canManage && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(() => {
                let data: any[] = [];
                if (activeTab === "courses") data = courses;
                if (activeTab === "branches") data = branches;
                if (activeTab === "subjects") data = subjects;
                if (activeTab === "semesters") data = semesters;

                if (data.length === 0) {
                  return (
                    <TableRow>
                      <TableCell colSpan={totalColumns} className="py-8 text-center">
                        No {ENTITY_LABELS[activeTab].toLowerCase()}s found.
                        {canManage && " Use the Add button to create one."}
                      </TableCell>
                    </TableRow>
                  );
                }

                return data.map((item) => (
                  <TableRow key={item.id}>
                    {activeTab === "courses" && (
                      <>
                        <TableCell className="font-medium text-slate-900">
                          {item.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {item.code}
                        </TableCell>
                        <TableCell>{item.duration_years}</TableCell>
                        <TableCell>{item.total_semesters}</TableCell>
                        <TableCell>
                          <Badge variant={item.is_active ? "success" : "danger"}>
                            {item.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </>
                    )}
                    {activeTab === "branches" && (
                      <>
                        <TableCell className="font-medium text-slate-900">
                          {item.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {item.code}
                        </TableCell>
                        <TableCell>{item.courses?.name || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={item.is_active ? "success" : "danger"}>
                            {item.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </>
                    )}
                    {activeTab === "subjects" && (
                      <>
                        <TableCell className="font-medium text-slate-900">
                          {item.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {item.code}
                        </TableCell>
                        <TableCell>{item.credits}</TableCell>
                        <TableCell>{item.hours_per_week}</TableCell>
                        <TableCell>{item.semesters?.name || "—"}</TableCell>
                        <TableCell>{item.departments?.name || "—"}</TableCell>
                        <TableCell className="capitalize">
                          {item.subject_type}
                        </TableCell>
                      </>
                    )}
                    {activeTab === "semesters" && (
                      <>
                        <TableCell className="font-medium text-slate-900">
                          {item.name}
                        </TableCell>
                        <TableCell>{item.number}</TableCell>
                        <TableCell>{item.branches?.name || "—"}</TableCell>
                        <TableCell>{item.academic_year}</TableCell>
                        <TableCell>
                          <Badge variant={item.is_active ? "success" : "danger"}>
                            {item.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </>
                    )}
                    {canManage && (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${item.name}`}
                            title="Edit"
                            onClick={() => openEdit(item)}
                          >
                            <Edit className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-danger-600 hover:bg-danger-50 hover:text-danger-700"
                            aria-label={`Delete ${item.name}`}
                            title="Delete"
                            onClick={() => handleDelete(item)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ));
              })()}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={
          editing
            ? `Edit ${ENTITY_LABELS[activeTab]}`
            : `Add ${ENTITY_LABELS[activeTab]}`
        }
        description={
          editing
            ? "Update the record and save your changes."
            : "Create a new academic record."
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Name"
            value={form.name ?? ""}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />

          {activeTab !== "semesters" && (
            <Input
              label="Code"
              value={form.code ?? ""}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
          )}

          {activeTab === "courses" && (
            <>
              <Select
                label="Department"
                value={form.department_id ?? ""}
                onChange={(e) =>
                  setForm({ ...form, department_id: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Duration (years)"
                type="number"
                min={1}
                value={form.duration_years ?? 4}
                onChange={(e) =>
                  setForm({ ...form, duration_years: e.target.value })
                }
              />
              <Input
                label="Total semesters"
                type="number"
                min={1}
                value={form.total_semesters ?? 8}
                onChange={(e) =>
                  setForm({ ...form, total_semesters: e.target.value })
                }
              />
            </>
          )}

          {activeTab === "branches" && (
            <Select
              label="Course"
              value={form.course_id ?? ""}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            >
              <option value="">Unassigned</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </Select>
          )}

          {activeTab === "subjects" && (
            <>
              <Input
                label="Credits"
                type="number"
                min={0}
                value={form.credits ?? 3}
                onChange={(e) => setForm({ ...form, credits: e.target.value })}
              />
              <Input
                label="Hours per week"
                type="number"
                min={0}
                value={form.hours_per_week ?? 3}
                onChange={(e) =>
                  setForm({ ...form, hours_per_week: e.target.value })
                }
              />
              <Select
                label="Semester"
                value={form.semester_id ?? ""}
                onChange={(e) =>
                  setForm({ ...form, semester_id: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.name}
                    {semester.branches?.name ? ` — ${semester.branches.name}` : ""}
                  </option>
                ))}
              </Select>
              <Select
                label="Department"
                value={form.department_id ?? ""}
                onChange={(e) =>
                  setForm({ ...form, department_id: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Type"
                value={form.subject_type ?? "core"}
                onChange={(e) =>
                  setForm({ ...form, subject_type: e.target.value })
                }
              >
                <option value="core">Core</option>
                <option value="elective">Elective</option>
                <option value="lab">Lab</option>
                <option value="project">Project</option>
              </Select>
            </>
          )}

          {activeTab === "semesters" && (
            <>
              <Input
                label="Number"
                type="number"
                min={1}
                value={form.number ?? 1}
                onChange={(e) => setForm({ ...form, number: e.target.value })}
              />
              <Select
                label="Branch"
                value={form.branch_id ?? ""}
                onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Academic year"
                value={form.academic_year ?? ""}
                onChange={(e) =>
                  setForm({ ...form, academic_year: e.target.value })
                }
                placeholder="2026-27"
                required
              />
              <Input
                label="Start date"
                type="date"
                value={form.start_date ?? ""}
                onChange={(e) =>
                  setForm({ ...form, start_date: e.target.value })
                }
              />
              <Input
                label="End date"
                type="date"
                value={form.end_date ?? ""}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </>
          )}

          <Select
            label="Status"
            value={String(form.is_active ?? true)}
            onChange={(e) =>
              setForm({ ...form, is_active: e.target.value === "true" })
            }
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>
      </Modal>
    </div>
  );
};

export default Academics;
