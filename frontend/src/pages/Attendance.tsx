import { useCallback, useEffect, useState } from "react";
import { Clock, Search } from "lucide-react";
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

const TODAY = new Date().toISOString().slice(0, 10);
const ATTENDANCE_STATUSES = ["present", "absent", "late", "excused"] as const;

const studentName = (student: any) => {
  if (!student) return "—";
  return (
    [student.first_name, student.last_name].filter(Boolean).join(" ") ||
    student.enrollment_no ||
    "—"
  );
};

const statusVariant = (status: string) => {
  if (status === "present") return "success" as const;
  if (status === "absent") return "danger" as const;
  if (status === "late") return "warning" as const;
  return "info" as const;
};

export const Attendance = () => {
  const { user, isLoading } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classStudents, setClassStudents] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [markForm, setMarkForm] = useState({
    class_id: "",
    subject_id: "",
    date: TODAY,
    academic_year: "2026-27",
  });
  const [statuses, setStatuses] = useState<Record<string, string>>({});

  const role = user?.role as string | undefined;
  const canMark = hasAnyRole(role, [
    "board",
    "principal",
    "vice_principal",
    "dean",
    "hod",
    "registrar",
    "teacher",
    "system_admin",
  ]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "system_admin"]);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [aData, cData, sData] = await Promise.all([
        supabase
          .from("student_attendance")
          .select(
            "*, students(enrollment_no, first_name, last_name), class_subjects(subjects(name), classes(name))"
          )
          .order("date", { ascending: false })
          .order("marked_at", { ascending: false })
          .limit(200),
        supabase
          .from("classes")
          .select("id, name, semesters(name, branches(name))")
          .order("name"),
        supabase.from("subjects").select("id, name, code").order("name"),
      ]);
      if (aData.error) throw aData.error;
      if (cData.error) throw cData.error;
      if (sData.error) throw sData.error;

      setRecords(aData.data || []);
      setClasses(cData.data || []);
      setSubjects(sData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load attendance");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openMark = () => {
    setMarkForm({
      class_id: "",
      subject_id: "",
      date: TODAY,
      academic_year: "2026-27",
    });
    setClassStudents([]);
    setStatuses({});
    setError(null);
    setNotice(null);
    setModalOpen(true);
  };

  const handleClassChange = async (classId: string) => {
    setMarkForm((prev) => ({ ...prev, class_id: classId }));
    setStatuses({});
    if (!classId || !supabase) {
      setClassStudents([]);
      return;
    }
    const { data, error: dbError } = await supabase
      .from("students")
      .select("id, enrollment_no, first_name, last_name")
      .eq("class_id", classId)
      .order("first_name");
    if (dbError) {
      setError(dbError.message);
      setClassStudents([]);
      return;
    }
    const list = data || [];
    setClassStudents(list);
    setStatuses(
      Object.fromEntries(list.map((student) => [student.id, "present"]))
    );
  };

  const setAllStatuses = (status: string) => {
    setStatuses(
      Object.fromEntries(classStudents.map((student) => [student.id, status]))
    );
  };

  const handleSave = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!markForm.class_id) throw new Error("Select a class.");
      if (!markForm.subject_id) throw new Error("Select a subject.");
      if (!markForm.date) throw new Error("Select a date.");
      if (classStudents.length === 0) {
        throw new Error("This class has no students to mark.");
      }

      const payload = classStudents.map((student) => ({
        student_id: student.id,
        status: statuses[student.id] || "present",
      }));

      const { data, error: rpcError } = await supabase.rpc("mark_attendance", {
        p_class_id: markForm.class_id,
        p_subject_id: markForm.subject_id,
        p_date: markForm.date,
        p_academic_year: markForm.academic_year,
        p_records: payload,
      });
      if (rpcError) throw rpcError;

      setNotice(
        `${data ?? payload.length} attendance record${
          Number(data) === 1 ? "" : "s"
        } saved.`
      );
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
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
              You don't have permission to view attendance.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const query = filter.trim().toLowerCase();
  const filtered = !query
    ? records
    : records.filter((record) => {
        const haystack = [
          record.date,
          record.students?.enrollment_no,
          record.students?.first_name,
          record.students?.last_name,
          record.class_subjects?.subjects?.name,
          record.class_subjects?.classes?.name,
          record.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      });

  const selectedClass = classes.find((cls) => cls.id === markForm.class_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Attendance Management</h1>
          <p className="page-subtitle">Mark and track student attendance</p>
        </div>
        {canMark && (
          <Button onClick={openMark} className="w-fit">
            <Clock className="h-4 w-4" aria-hidden="true" />
            Mark Attendance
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
          <CardTitle>Attendance Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Input
              placeholder="Filter by date, student, class or subject…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
              className="w-full md:max-w-md"
            />

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Enrollment No</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center">
                      No attendance records found.
                      {canMark && " Use Mark Attendance to add some."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{record.date}</TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900">
                          {studentName(record.students)}
                        </div>
                      </TableCell>
                      <TableCell>{record.students?.enrollment_no}</TableCell>
                      <TableCell>
                        {record.class_subjects?.classes?.name || "—"}
                      </TableCell>
                      <TableCell>
                        {record.class_subjects?.subjects?.name || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(record.status)}>
                          {record.status}
                        </Badge>
                      </TableCell>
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
        title="Mark Attendance"
        description="Choose a class, subject and date, then set each student's status."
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
              {saving ? "Saving…" : "Save Attendance"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Class"
            value={markForm.class_id}
            onChange={(e) => handleClassChange(e.target.value)}
            helper={
              classes.length === 0
                ? "No classes found. Create classes and assign students first."
                : undefined
            }
            required
          >
            <option value="">Select class…</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
                {cls.semesters?.name ? ` — ${cls.semesters.name}` : ""}
                {cls.semesters?.branches?.name
                  ? ` (${cls.semesters.branches.name})`
                  : ""}
              </option>
            ))}
          </Select>

          <Select
            label="Subject"
            value={markForm.subject_id}
            onChange={(e) =>
              setMarkForm({ ...markForm, subject_id: e.target.value })
            }
            helper={
              subjects.length === 0
                ? "No subjects found. Add subjects under Academics."
                : undefined
            }
            required
          >
            <option value="">Select subject…</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
                {subject.code ? ` (${subject.code})` : ""}
              </option>
            ))}
          </Select>

          <Input
            label="Date"
            type="date"
            value={markForm.date}
            onChange={(e) => setMarkForm({ ...markForm, date: e.target.value })}
            required
          />

          <Input
            label="Academic year"
            value={markForm.academic_year}
            onChange={(e) =>
              setMarkForm({ ...markForm, academic_year: e.target.value })
            }
            placeholder="2026-27"
            required
          />

          <div className="space-y-3 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-700">Students</p>
                {selectedClass && (
                  <p className="text-xs text-slate-500">
                    {classStudents.length} student
                    {classStudents.length === 1 ? "" : "s"} in class{" "}
                    {selectedClass.name}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAllStatuses("present")}
                  disabled={classStudents.length === 0}
                >
                  All present
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAllStatuses("absent")}
                  disabled={classStudents.length === 0}
                >
                  All absent
                </Button>
              </div>
            </div>

            {!markForm.class_id ? (
              <p className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                Select a class to load its students.
              </p>
            ) : classStudents.length === 0 ? (
              <Alert variant="warning">
                This class has no students. Assign students to this class on the
                Students page first.
              </Alert>
            ) : (
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
                {classStudents.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {studentName(student)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {student.enrollment_no}
                      </p>
                    </div>
                    <select
                      aria-label={`Attendance status for ${studentName(
                        student
                      )}`}
                      value={statuses[student.id] ?? "present"}
                      onChange={(e) =>
                        setStatuses({
                          ...statuses,
                          [student.id]: e.target.value,
                        })
                      }
                      className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 shadow-xs focus:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                    >
                      {ATTENDANCE_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Attendance;
