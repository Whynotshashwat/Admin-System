import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle,
  Edit,
  FileText,
  Plus,
  Send,
  Trash2,
  XCircle,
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

const EXAM_TYPES = ["internal", "university", "supplementary", "revaluation"] as const;
const RESULT_STATUSES = ["pending", "passed", "failed", "withheld"] as const;

const emptyExam = {
  name: "",
  exam_type: "internal",
  semester_id: "",
  academic_year: "2026-27",
  start_date: "",
  end_date: "",
};

const emptySubject = {
  exam_id: "",
  subject_id: "",
  exam_date: "",
  duration_minutes: "180",
  max_marks: "100",
  pass_marks: "40",
};

const emptyResult = {
  exam_id: "",
  student_id: "",
  sgpa: "",
  cgpa: "",
  overall_grade: "",
  status: "pending",
  rank: "",
};

const studentName = (student: any) => {
  if (!student) return "—";
  return (
    [student.first_name, student.last_name].filter(Boolean).join(" ") ||
    student.enrollment_no ||
    "—"
  );
};

const toNumberOrNull = (value: string) => {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const resultVariant = (status: string) => {
  if (status === "passed") return "success" as const;
  if (status === "failed") return "danger" as const;
  if (status === "withheld") return "warning" as const;
  return "outline" as const;
};

export const Examinations = () => {
  const { user, isLoading } = useAuth();
  const [exams, setExams] = useState<any[]>([]);
  const [examSubjects, setExamSubjects] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"exams" | "subjects" | "results">("exams");
  const [saving, setSaving] = useState(false);

  const [subjectExamId, setSubjectExamId] = useState("");
  const [resultExamId, setResultExamId] = useState("");

  const [examModal, setExamModal] = useState(false);
  const [examEditing, setExamEditing] = useState<any | null>(null);
  const [examForm, setExamForm] = useState({ ...emptyExam });

  const [subjectModal, setSubjectModal] = useState(false);
  const [subjectEditing, setSubjectEditing] = useState<any | null>(null);
  const [subjectForm, setSubjectForm] = useState({ ...emptySubject });

  const [resultModal, setResultModal] = useState(false);
  const [resultEditing, setResultEditing] = useState<any | null>(null);
  const [resultForm, setResultForm] = useState({ ...emptyResult });

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, [
    "board",
    "principal",
    "vice_principal",
    "dean",
    "exam_controller",
    "registrar",
    "hod",
    "system_admin",
  ]);
  const canView = hasAnyRole(role, [
    ...ACADEMIC_ROLES,
    "teacher",
    "system_admin",
  ]);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [eData, esData, rData, semData, subData, stData] =
        await Promise.all([
          supabase
            .from("exams")
            .select("*, semesters(name, branches(name))")
            .order("created_at", { ascending: false }),
          supabase
            .from("exam_subjects")
            .select("*, subjects(name, code), exams(name)")
            .order("created_at", { ascending: false }),
          supabase
            .from("results")
            .select(
              "*, students(enrollment_no, first_name, last_name), exams(name)"
            )
            .order("created_at", { ascending: false })
            .limit(500),
          supabase
            .from("semesters")
            .select("id, name, branches(name)")
            .order("name"),
          supabase.from("subjects").select("id, name, code").order("name"),
          supabase
            .from("students")
            .select("id, enrollment_no, first_name, last_name")
            .order("first_name"),
        ]);

      if (eData.error) throw eData.error;
      if (esData.error) throw esData.error;
      if (rData.error) throw rData.error;
      if (semData.error) throw semData.error;
      if (subData.error) throw subData.error;
      if (stData.error) throw stData.error;

      setExams(eData.data || []);
      setExamSubjects(esData.data || []);
      setResults(rData.data || []);
      setSemesters(semData.data || []);
      setSubjects(subData.data || []);
      setStudents(stData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load examination data");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!subjectExamId && exams.length > 0) {
      setSubjectExamId(exams[0].id);
    }
  }, [exams, subjectExamId]);

  const openExamCreate = () => {
    setExamEditing(null);
    setExamForm({ ...emptyExam });
    setError(null);
    setNotice(null);
    setExamModal(true);
  };

  const openExamEdit = (exam: any) => {
    setExamEditing(exam);
    setExamForm({
      name: exam.name ?? "",
      exam_type: exam.exam_type ?? "internal",
      semester_id: exam.semester_id ?? "",
      academic_year: exam.academic_year ?? "2026-27",
      start_date: exam.start_date ? String(exam.start_date).slice(0, 10) : "",
      end_date: exam.end_date ? String(exam.end_date).slice(0, 10) : "",
    });
    setError(null);
    setNotice(null);
    setExamModal(true);
  };

  const saveExam = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!examForm.name.trim()) throw new Error("Exam name is required.");
      if (!examForm.academic_year.trim())
        throw new Error("Academic year is required.");
      if (
        examForm.start_date &&
        examForm.end_date &&
        examForm.end_date < examForm.start_date
      ) {
        throw new Error("End date cannot be before the start date.");
      }

      const payload = {
        name: examForm.name.trim(),
        exam_type: examForm.exam_type,
        semester_id: examForm.semester_id || null,
        academic_year: examForm.academic_year.trim(),
        start_date: examForm.start_date || null,
        end_date: examForm.end_date || null,
        updated_at: new Date().toISOString(),
      };

      if (examEditing?.id) {
        const { error: dbError } = await supabase
          .from("exams")
          .update(payload)
          .eq("id", examEditing.id);
        if (dbError) throw dbError;
        setNotice("Exam updated.");
      } else {
        const { error: dbError } = await supabase
          .from("exams")
          .insert([{ ...payload, is_published: false }]);
        if (dbError) throw dbError;
        setNotice("Exam created.");
      }

      setExamModal(false);
      setExamEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save exam.");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (exam: any) => {
    if (!supabase) return;
    setError(null);
    setNotice(null);
    try {
      const next = !exam.is_published;
      const { error: dbError } = await supabase
        .from("exams")
        .update({
          is_published: next,
          published_at: next ? new Date().toISOString() : null,
          published_by: next ? user?.id ?? null : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", exam.id);
      if (dbError) throw dbError;
      setNotice(next ? "Exam marked as published." : "Exam unpublished.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to update publish status.");
    }
  };

  const deleteExam = async (exam: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Delete "${exam.name}"? Its subjects, marks and results will also be removed.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("exams")
        .delete()
        .eq("id", exam.id);
      if (dbError) throw dbError;
      setNotice("Exam deleted.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to delete exam.");
    }
  };

  const openSubjectCreate = () => {
    setSubjectEditing(null);
    setSubjectForm({ ...emptySubject, exam_id: subjectExamId || "" });
    setError(null);
    setNotice(null);
    setSubjectModal(true);
  };

  const openSubjectEdit = (item: any) => {
    setSubjectEditing(item);
    setSubjectForm({
      exam_id: item.exam_id ?? "",
      subject_id: item.subject_id ?? "",
      exam_date: item.exam_date ? String(item.exam_date).slice(0, 10) : "",
      duration_minutes:
        item.duration_minutes != null ? String(item.duration_minutes) : "",
      max_marks: item.max_marks != null ? String(item.max_marks) : "100",
      pass_marks: item.pass_marks != null ? String(item.pass_marks) : "40",
    });
    setError(null);
    setNotice(null);
    setSubjectModal(true);
  };

  const saveSubject = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!subjectForm.exam_id) throw new Error("Select an exam.");
      if (!subjectForm.subject_id) throw new Error("Select a subject.");

      const maxMarks = toNumberOrNull(subjectForm.max_marks);
      const passMarks = toNumberOrNull(subjectForm.pass_marks);
      if (maxMarks != null && maxMarks <= 0)
        throw new Error("Maximum marks must be greater than zero.");
      if (passMarks != null && maxMarks != null && passMarks > maxMarks)
        throw new Error("Pass marks cannot exceed maximum marks.");

      const duplicate = examSubjects.some(
        (item) =>
          item.exam_id === subjectForm.exam_id &&
          item.subject_id === subjectForm.subject_id &&
          item.id !== subjectEditing?.id
      );
      if (duplicate)
        throw new Error("This subject is already added to the exam.");

      const payload = {
        exam_id: subjectForm.exam_id,
        subject_id: subjectForm.subject_id,
        exam_date: subjectForm.exam_date || null,
        duration_minutes: toNumberOrNull(subjectForm.duration_minutes),
        max_marks: maxMarks ?? 100,
        pass_marks: passMarks ?? 40,
      };

      if (subjectEditing?.id) {
        const { error: dbError } = await supabase
          .from("exam_subjects")
          .update(payload)
          .eq("id", subjectEditing.id);
        if (dbError) throw dbError;
        setNotice("Exam subject updated.");
      } else {
        const { error: dbError } = await supabase
          .from("exam_subjects")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Subject added to exam.");
      }

      setSubjectModal(false);
      setSubjectEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save exam subject.");
    } finally {
      setSaving(false);
    }
  };

  const deleteSubject = async (item: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Remove "${item.subjects?.name || "this subject"}" from the exam? Any marks for it will also be removed.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("exam_subjects")
        .delete()
        .eq("id", item.id);
      if (dbError) throw dbError;
      setNotice("Subject removed from exam.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to remove exam subject.");
    }
  };

  const openResultCreate = () => {
    setResultEditing(null);
    setResultForm({ ...emptyResult, exam_id: resultExamId || "" });
    setError(null);
    setNotice(null);
    setResultModal(true);
  };

  const openResultEdit = (item: any) => {
    setResultEditing(item);
    setResultForm({
      exam_id: item.exam_id ?? "",
      student_id: item.student_id ?? "",
      sgpa: item.sgpa != null ? String(item.sgpa) : "",
      cgpa: item.cgpa != null ? String(item.cgpa) : "",
      overall_grade: item.overall_grade ?? "",
      status: item.status ?? "pending",
      rank: item.rank != null ? String(item.rank) : "",
    });
    setError(null);
    setNotice(null);
    setResultModal(true);
  };

  const saveResult = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!resultForm.exam_id) throw new Error("Select an exam.");
      if (!resultForm.student_id) throw new Error("Select a student.");

      const duplicate = results.some(
        (item) =>
          item.exam_id === resultForm.exam_id &&
          item.student_id === resultForm.student_id &&
          item.id !== resultEditing?.id
      );
      if (duplicate)
        throw new Error("A result for this student and exam already exists.");

      const payload = {
        exam_id: resultForm.exam_id,
        student_id: resultForm.student_id,
        sgpa: toNumberOrNull(resultForm.sgpa),
        cgpa: toNumberOrNull(resultForm.cgpa),
        overall_grade: resultForm.overall_grade.trim() || null,
        status: resultForm.status,
        rank: toNumberOrNull(resultForm.rank),
        updated_at: new Date().toISOString(),
      };

      if (resultEditing?.id) {
        const { error: dbError } = await supabase
          .from("results")
          .update(payload)
          .eq("id", resultEditing.id);
        if (dbError) throw dbError;
        setNotice("Result updated.");
      } else {
        const { error: dbError } = await supabase
          .from("results")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Result added.");
      }

      setResultModal(false);
      setResultEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save result.");
    } finally {
      setSaving(false);
    }
  };

  const deleteResult = async (item: any) => {
    if (!supabase) return;
    if (!window.confirm("Delete this result? This cannot be undone.")) return;
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("results")
        .delete()
        .eq("id", item.id);
      if (dbError) throw dbError;
      setNotice("Result deleted.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to delete result.");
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
              You don't have permission to view examinations.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const filteredSubjects = subjectExamId
    ? examSubjects.filter((item) => item.exam_id === subjectExamId)
    : [];
  const filteredResults = resultExamId
    ? results.filter((item) => item.exam_id === resultExamId)
    : results;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Examination Management</h1>
          <p className="page-subtitle">
            Manage exams, subjects and student results
          </p>
        </div>
        {canManage && (
          <Button onClick={openExamCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Exam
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
        <Button
          variant={tab === "exams" ? "default" : "outline"}
          onClick={() => setTab("exams")}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Exams
        </Button>
        <Button
          variant={tab === "subjects" ? "default" : "outline"}
          onClick={() => setTab("subjects")}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Subjects
        </Button>
        <Button
          variant={tab === "results" ? "default" : "outline"}
          onClick={() => setTab("results")}
        >
          <CheckCircle className="h-4 w-4" aria-hidden="true" />
          Results
        </Button>
      </div>

      {tab === "exams" && (
        <Card>
          <CardHeader>
            <CardTitle>Exams</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exam Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Academic Year</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canManage ? 8 : 7}
                      className="py-8 text-center"
                    >
                      No exams found.
                      {canManage && " Use Create Exam to add one."}
                    </TableCell>
                  </TableRow>
                ) : (
                  exams.map((exam) => (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <span className="font-medium text-fg">
                          {exam.name}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {exam.exam_type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {exam.semesters?.name || "—"}
                        {exam.semesters?.branches?.name
                          ? ` (${exam.semesters.branches.name})`
                          : ""}
                      </TableCell>
                      <TableCell>{exam.academic_year}</TableCell>
                      <TableCell>{exam.start_date || "—"}</TableCell>
                      <TableCell>{exam.end_date || "—"}</TableCell>
                      <TableCell>
                        <Badge
                          variant={exam.is_published ? "success" : "warning"}
                        >
                          {exam.is_published ? "Published" : "Draft"}
                        </Badge>
                      </TableCell>
                      {canManage && (
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title={
                                exam.is_published ? "Unpublish" : "Publish"
                              }
                              aria-label={
                                exam.is_published
                                  ? `Unpublish ${exam.name}`
                                  : `Publish ${exam.name}`
                              }
                              onClick={() => togglePublish(exam)}
                            >
                              {exam.is_published ? (
                                <XCircle
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Send className="h-4 w-4" aria-hidden="true" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Edit"
                              aria-label={`Edit ${exam.name}`}
                              onClick={() => openExamEdit(exam)}
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                              title="Delete"
                              aria-label={`Delete ${exam.name}`}
                              onClick={() => deleteExam(exam)}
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
          </CardContent>
        </Card>
      )}

      {tab === "subjects" && (
        <Card>
          <CardHeader>
            <CardTitle>Exam Subjects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <Select
                  label="Exam"
                  value={subjectExamId}
                  onChange={(e) => setSubjectExamId(e.target.value)}
                  className="sm:max-w-md"
                  helper={
                    exams.length === 0
                      ? "Create an exam first."
                      : "Choose which exam's subjects to manage."
                  }
                >
                  <option value="">Select exam…</option>
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.name} — {exam.academic_year}
                    </option>
                  ))}
                </Select>
                {canManage && (
                  <Button
                    onClick={openSubjectCreate}
                    disabled={!subjectExamId}
                    className="w-fit"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Subject
                  </Button>
                )}
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Exam Date</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Max Marks</TableHead>
                    <TableHead>Pass Marks</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!subjectExamId ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 6 : 5}
                        className="py-8 text-center"
                      >
                        Select an exam to see its subjects.
                      </TableCell>
                    </TableRow>
                  ) : filteredSubjects.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 6 : 5}
                        className="py-8 text-center"
                      >
                        No subjects added to this exam.
                        {canManage && " Use Add Subject to add one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredSubjects.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <span className="font-medium text-fg">
                            {item.subjects?.name || "—"}
                          </span>
                          {item.subjects?.code && (
                            <span className="ml-1 text-sm text-fg-subtle">
                              ({item.subjects.code})
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{item.exam_date || "—"}</TableCell>
                        <TableCell>
                          {item.duration_minutes != null
                            ? `${item.duration_minutes} min`
                            : "—"}
                        </TableCell>
                        <TableCell>{item.max_marks ?? "—"}</TableCell>
                        <TableCell>{item.pass_marks ?? "—"}</TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit ${
                                  item.subjects?.name || "subject"
                                }`}
                                onClick={() => openSubjectEdit(item)}
                              >
                                <Edit
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                                title="Remove"
                                aria-label={`Remove ${
                                  item.subjects?.name || "subject"
                                }`}
                                onClick={() => deleteSubject(item)}
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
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
      )}

      {tab === "results" && (
        <Card>
          <CardHeader>
            <CardTitle>Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <Select
                  label="Filter by exam"
                  value={resultExamId}
                  onChange={(e) => setResultExamId(e.target.value)}
                  className="sm:max-w-md"
                  helper="Leave as All exams to see every result."
                >
                  <option value="">All exams</option>
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.name} — {exam.academic_year}
                    </option>
                  ))}
                </Select>
                {canManage && (
                  <Button onClick={openResultCreate} className="w-fit">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Result
                  </Button>
                )}
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Enrollment No</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>SGPA</TableHead>
                    <TableHead>CGPA</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Rank</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredResults.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 9 : 8}
                        className="py-8 text-center"
                      >
                        No results found.
                        {canManage && " Use Add Result to add one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredResults.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <span className="font-medium text-fg">
                            {studentName(item.students)}
                          </span>
                        </TableCell>
                        <TableCell>
                          {item.students?.enrollment_no || "—"}
                        </TableCell>
                        <TableCell>{item.exams?.name || "—"}</TableCell>
                        <TableCell>{item.sgpa ?? "—"}</TableCell>
                        <TableCell>{item.cgpa ?? "—"}</TableCell>
                        <TableCell>{item.overall_grade || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={resultVariant(item.status)}>
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{item.rank ?? "—"}</TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit result for ${studentName(
                                  item.students
                                )}`}
                                onClick={() => openResultEdit(item)}
                              >
                                <Edit
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                                title="Delete"
                                aria-label={`Delete result for ${studentName(
                                  item.students
                                )}`}
                                onClick={() => deleteResult(item)}
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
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
      )}

      <Modal
        isOpen={examModal}
        onClose={() => setExamModal(false)}
        title={examEditing ? "Edit Exam" : "Create Exam"}
        description="Set the exam schedule and academic period."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setExamModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveExam} disabled={saving}>
              {saving ? "Saving…" : examEditing ? "Save Changes" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Exam name"
            value={examForm.name}
            onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
            className="sm:col-span-2"
            placeholder="e.g. Mid-Semester Examination"
            required
          />
          <Select
            label="Exam type"
            value={examForm.exam_type}
            onChange={(e) =>
              setExamForm({ ...examForm, exam_type: e.target.value })
            }
          >
            {EXAM_TYPES.map((type) => (
              <option key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </option>
            ))}
          </Select>
          <Select
            label="Semester"
            value={examForm.semester_id}
            onChange={(e) =>
              setExamForm({ ...examForm, semester_id: e.target.value })
            }
          >
            <option value="">Not set</option>
            {semesters.map((semester) => (
              <option key={semester.id} value={semester.id}>
                {semester.name}
                {semester.branches?.name
                  ? ` (${semester.branches.name})`
                  : ""}
              </option>
            ))}
          </Select>
          <Input
            label="Academic year"
            value={examForm.academic_year}
            onChange={(e) =>
              setExamForm({ ...examForm, academic_year: e.target.value })
            }
            placeholder="2026-27"
            required
          />
          <Input
            label="Start date"
            type="date"
            value={examForm.start_date}
            onChange={(e) =>
              setExamForm({ ...examForm, start_date: e.target.value })
            }
          />
          <Input
            label="End date"
            type="date"
            value={examForm.end_date}
            onChange={(e) =>
              setExamForm({ ...examForm, end_date: e.target.value })
            }
          />
        </div>
      </Modal>

      <Modal
        isOpen={subjectModal}
        onClose={() => setSubjectModal(false)}
        title={subjectEditing ? "Edit Exam Subject" : "Add Exam Subject"}
        description="Attach a subject to the exam and set its marking scheme."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setSubjectModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveSubject} disabled={saving}>
              {saving ? "Saving…" : subjectEditing ? "Save Changes" : "Add"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Exam"
            value={subjectForm.exam_id}
            onChange={(e) =>
              setSubjectForm({ ...subjectForm, exam_id: e.target.value })
            }
            className="sm:col-span-2"
            required
          >
            <option value="">Select exam…</option>
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name} — {exam.academic_year}
              </option>
            ))}
          </Select>
          <Select
            label="Subject"
            value={subjectForm.subject_id}
            onChange={(e) =>
              setSubjectForm({ ...subjectForm, subject_id: e.target.value })
            }
            className="sm:col-span-2"
            helper={
              subjects.length === 0
                ? "No subjects found. Add subjects under Academics first."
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
            label="Exam date"
            type="date"
            value={subjectForm.exam_date}
            onChange={(e) =>
              setSubjectForm({ ...subjectForm, exam_date: e.target.value })
            }
          />
          <Input
            label="Duration (minutes)"
            type="number"
            min={0}
            value={subjectForm.duration_minutes}
            onChange={(e) =>
              setSubjectForm({
                ...subjectForm,
                duration_minutes: e.target.value,
              })
            }
          />
          <Input
            label="Maximum marks"
            type="number"
            min={1}
            value={subjectForm.max_marks}
            onChange={(e) =>
              setSubjectForm({ ...subjectForm, max_marks: e.target.value })
            }
          />
          <Input
            label="Pass marks"
            type="number"
            min={0}
            value={subjectForm.pass_marks}
            onChange={(e) =>
              setSubjectForm({ ...subjectForm, pass_marks: e.target.value })
            }
          />
        </div>
      </Modal>

      <Modal
        isOpen={resultModal}
        onClose={() => setResultModal(false)}
        title={resultEditing ? "Edit Result" : "Add Result"}
        description="Record a student's outcome for an exam."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setResultModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveResult} disabled={saving}>
              {saving ? "Saving…" : resultEditing ? "Save Changes" : "Add"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Exam"
            value={resultForm.exam_id}
            onChange={(e) =>
              setResultForm({ ...resultForm, exam_id: e.target.value })
            }
            required
          >
            <option value="">Select exam…</option>
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name} — {exam.academic_year}
              </option>
            ))}
          </Select>
          <Select
            label="Student"
            value={resultForm.student_id}
            onChange={(e) =>
              setResultForm({ ...resultForm, student_id: e.target.value })
            }
            required
          >
            <option value="">Select student…</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {studentName(student)} ({student.enrollment_no})
              </option>
            ))}
          </Select>
          <Input
            label="SGPA"
            type="number"
            step="0.01"
            min={0}
            max={99.99}
            value={resultForm.sgpa}
            onChange={(e) =>
              setResultForm({ ...resultForm, sgpa: e.target.value })
            }
          />
          <Input
            label="CGPA"
            type="number"
            step="0.01"
            min={0}
            max={99.99}
            value={resultForm.cgpa}
            onChange={(e) =>
              setResultForm({ ...resultForm, cgpa: e.target.value })
            }
          />
          <Input
            label="Overall grade"
            value={resultForm.overall_grade}
            onChange={(e) =>
              setResultForm({ ...resultForm, overall_grade: e.target.value })
            }
            placeholder="e.g. A+"
          />
          <Select
            label="Status"
            value={resultForm.status}
            onChange={(e) =>
              setResultForm({ ...resultForm, status: e.target.value })
            }
          >
            {RESULT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </Select>
          <Input
            label="Rank"
            type="number"
            min={1}
            value={resultForm.rank}
            onChange={(e) =>
              setResultForm({ ...resultForm, rank: e.target.value })
            }
            className="sm:col-span-2"
          />
        </div>
      </Modal>
    </div>
  );
};

export default Examinations;
