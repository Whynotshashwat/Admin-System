import { useEffect, useState } from "react";
import { Search, Plus, Edit, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Button,
  Input,
  Select,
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
import { hasAnyRole, FINANCE_ROLES, ACADEMIC_ROLES } from "@/lib/auth";

export const Students = () => {
  const { user, isLoading } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [studentUsers, setStudentUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    enrollment_no: "",
    admission_no: "",
    roll_no: "",
    first_name: "",
    last_name: "",
    email: "",
    parent_email: "",
    user_id: "",
    branch_id: "",
    semester_id: "",
    class_id: "",
    admission_date: "",
  });

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "registrar", "admin_staff", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, ...FINANCE_ROLES, "librarian", "system_admin"]);

  useEffect(() => {
    const loadStudents = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const { data, error: dbError } = await supabase
          .from("students")
          .select("*, branches(name), semesters(name), classes(name)")
          .order("created_at", { ascending: false });
        if (dbError) throw dbError;
        setStudents(data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load students");
      }
    };
    loadStudents();
  }, [user, isSupabaseConfigured, supabase]);

  useEffect(() => {
    const loadReferenceData = async () => {
      if (!isSupabaseConfigured || !supabase) return;
      try {
        const [branchRes, semesterRes, classRes] = await Promise.all([
          supabase.from("branches").select("id, name, code").order("name"),
          supabase
            .from("semesters")
            .select("id, name, number, branch_id")
            .order("number"),
          supabase.from("classes").select("id, name, semester_id").order("name"),
        ]);
        if (!branchRes.error) setBranches(branchRes.data || []);
        if (!semesterRes.error) setSemesters(semesterRes.data || []);
        if (!classRes.error) setClasses(classRes.data || []);

        if (canManage) {
          const { data: userData } = await supabase
            .from("users")
            .select("id, email, first_name, last_name")
            .eq("role", "student")
            .eq("is_active", true)
            .order("email");
          setStudentUsers(userData || []);
        }
      } catch (err) {
        // Reference data is optional — never block the page on it.
        console.warn("Failed to load academic reference data:", err);
      }
    };
    loadReferenceData();
  }, [isSupabaseConfigured, supabase, canManage]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card padded={false} className="w-full max-w-md shadow-lg text-center">
          <div className="p-8">
            <h2 className="text-xl font-semibold serif text-slate-900">Access Denied</h2>
            <p className="mt-2 text-slate-500">You don't have permission to view students.</p>
          </div>
        </Card>
      </div>
    );
  }

  const linkedStudentUserIds = new Set(
    students.map((student) => student.user_id).filter(Boolean)
  );
  const availableStudentUsers = studentUsers.filter(
    (studentUser) =>
      !linkedStudentUserIds.has(studentUser.id) ||
      studentUser.id === formData.user_id
  );

  const filteredStudents = students.filter((s) =>
    `${s.enrollment_no} ${s.roll_no} ${s.first_name} ${s.last_name} ${s.email} ${s.parent_email}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Student Management</h1>
          <p className="text-sm text-slate-500">Manage student records and enrollment</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-2" /> Add Student
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Student</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Enrollment No *</label>
                <Input
                  type="text"
                  required
                  value={formData.enrollment_no}
                  onChange={(e) => setFormData({ ...formData, enrollment_no: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Admission No</label>
                <Input
                  type="text"
                  placeholder="Auto-generated if left blank"
                  value={formData.admission_no}
                  onChange={(e) => setFormData({ ...formData, admission_no: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Roll No</label>
                <Input
                  type="text"
                  value={formData.roll_no}
                  onChange={(e) => setFormData({ ...formData, roll_no: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">First Name</label>
                <Input
                  type="text"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Last Name</label>
                <Input
                  type="text"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Email</label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Parent Email</label>
                <Input
                  type="email"
                  value={formData.parent_email}
                  onChange={(e) => setFormData({ ...formData, parent_email: e.target.value })}
                  placeholder="parent@email.com"
                />
              </div>
              <Select
                label="Login account (optional)"
                value={formData.user_id}
                helper={
                  studentUsers.length === 0
                    ? "Create a student login under User Management first"
                    : availableStudentUsers.length === 0
                      ? "All student logins are already linked"
                      : "Link this record to an existing student login"
                }
                onChange={(e) =>
                  setFormData({ ...formData, user_id: e.target.value })
                }
              >
                <option value="">Not linked</option>
                {availableStudentUsers.map((studentUser) => (
                  <option key={studentUser.id} value={studentUser.id}>
                    {studentUser.first_name} {studentUser.last_name} (
                    {studentUser.email})
                  </option>
                ))}
              </Select>
              <Select
                label="Branch"
                value={formData.branch_id}
                helper={
                  branches.length === 0
                    ? "No branches yet — add them under Academics"
                    : undefined
                }
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    branch_id: e.target.value,
                    semester_id: "",
                    class_id: "",
                  })
                }
              >
                <option value="">Select branch…</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                    {branch.code ? ` (${branch.code})` : ""}
                  </option>
                ))}
              </Select>
              <Select
                label="Semester"
                value={formData.semester_id}
                helper={
                  semesters.length === 0
                    ? "No semesters yet — add them under Academics"
                    : undefined
                }
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    semester_id: e.target.value,
                    class_id: "",
                  })
                }
              >
                <option value="">Select semester…</option>
                {semesters
                  .filter(
                    (semester) =>
                      !formData.branch_id ||
                      semester.branch_id === formData.branch_id
                  )
                  .map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.name}
                    </option>
                  ))}
              </Select>
              <Select
                label="Class"
                value={formData.class_id}
                helper={
                  classes.length === 0
                    ? "No classes yet — add them under Academics"
                    : undefined
                }
                onChange={(e) =>
                  setFormData({ ...formData, class_id: e.target.value })
                }
              >
                <option value="">Select class…</option>
                {classes
                  .filter(
                    (cls) =>
                      !formData.semester_id ||
                      cls.semester_id === formData.semester_id
                  )
                  .map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      Class {cls.name}
                    </option>
                  ))}
              </Select>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-600">Admission Date</label>
                <Input
                  type="date"
                  value={formData.admission_date}
                  onChange={(e) => setFormData({ ...formData, admission_date: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-2 pt-8">
                  <Button
                    variant="default"
                    onClick={async () => {
                      if (!isSupabaseConfigured || !supabase) return;
                      if (!formData.enrollment_no.trim()) {
                        setError("Enrollment number is required");
                        return;
                      }
                      setError(null);
                      try {
                        const { error: insertError } = await supabase
                          .from("students")
                          .insert([
                            {
                              enrollment_no: formData.enrollment_no.trim(),
                              admission_no:
                                formData.admission_no.trim() ||
                                `ADM-${formData.enrollment_no.trim()}`,
                              roll_no: formData.roll_no || null,
                              first_name: formData.first_name || null,
                              last_name: formData.last_name || null,
                              email: formData.email || null,
                              parent_email: formData.parent_email || null,
                              user_id: formData.user_id || null,
                              branch_id: formData.branch_id || null,
                              semester_id: formData.semester_id || null,
                              class_id: formData.class_id || null,
                              admission_date: formData.admission_date || new Date().toISOString().split("T")[0],
                              status: "active",
                            },
                          ]);
                        if (insertError) throw insertError;
                        setShowForm(false);
                        setFormData({
                          enrollment_no: "",
                          admission_no: "",
                          roll_no: "",
                          first_name: "",
                          last_name: "",
                          email: "",
                          parent_email: "",
                          user_id: "",
                          branch_id: "",
                          semester_id: "",
                          class_id: "",
                          admission_date: "",
                        });
                        const { data } = await supabase
                          .from("students")
                          .select("*, branches(name), semesters(name), classes(name)")
                          .order("created_at", { ascending: false });
                        setStudents(data || []);
                      } catch (err: any) {
                        setError(err.message || "Failed to create student");
                      }
                    }}
                  >
                    Save Student
                  </Button>
                  <Button variant="outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Student Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <Input
                placeholder="Search by name, roll no, enrollment, or parent email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4 text-slate-400" />}
                className="w-full md:w-80"
              />
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Enrollment No</TableHead>
                    <TableHead>Roll No</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Parent Email</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 10 : 9} className="text-center py-8">
                        No students found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.enrollment_no}</TableCell>
                        <TableCell>{s.roll_no}</TableCell>
                        <TableCell>
                          <div className="font-medium">{s.first_name} {s.last_name}</div>
                        </TableCell>
                        <TableCell>{s.email}</TableCell>
                        <TableCell>{s.parent_email || "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{s.branches?.name || "—"}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{s.semesters?.name || "—"}</Badge>
                        </TableCell>
                        <TableCell>{s.classes?.name || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              s.status === "active" ? "success" : "warning"
                            }
                          >
                            {s.status}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <Button variant="ghost" size="sm" onClick={() => alert("Edit student")}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => alert("Delete student")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        )}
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

export default Students;
