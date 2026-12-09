import { useEffect, useState } from "react";
import { FileText, Plus, Edit, CheckCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Button,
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
import { hasAnyRole, ACADEMIC_ROLES } from "@/lib/auth";

export const Examinations = () => {
  const { user, isLoading } = useAuth();
  const [exams, setExams] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("exams");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "dean", "exam_controller", "registrar", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "system_admin"]);

  useEffect(() => {
    const loadData = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const [eData, rData] = await Promise.all([
          supabase.from("exams").select("*, semesters(name)").order("created_at", { ascending: false }),
          supabase.from("results").select("*, students(enrollment_no, first_name, last_name)").order("created_at", { ascending: false }).limit(50),
        ]);
        if (eData.error) throw eData.error;
        if (rData.error) throw rData.error;
        setExams(eData.data || []);
        setResults(rData.data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load examination data");
      }
    };
    loadData();
  }, [user, isSupabaseConfigured, supabase]);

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
            <p className="mt-2 text-slate-500">You don't have permission to view examinations.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Examination Management</h1>
          <p className="text-sm text-slate-500">Manage exams, marks, and results</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => alert("Create exam coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Create Exam
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button
          variant={activeTab === "exams" ? "default" : "outline"}
          onClick={() => setActiveTab("exams")}
        >
          <FileText className="h-4 w-4 mr-2" /> Exams
        </Button>
        <Button
          variant={activeTab === "results" ? "default" : "outline"}
          onClick={() => setActiveTab("results")}
        >
          <CheckCircle className="h-4 w-4 mr-2" /> Results
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{activeTab === "exams" ? "Exams" : "Results"}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {activeTab === "exams" && (
                    <>
                      <TableHead>Exam Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Semester</TableHead>
                      <TableHead>Academic Year</TableHead>
                      <TableHead>Start Date</TableHead>
                      <TableHead>End Date</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "results" && (
                    <>
                      <TableHead>Student</TableHead>
                      <TableHead>Enrollment No</TableHead>
                      <TableHead>Exam</TableHead>
                      <TableHead>SGPA</TableHead>
                      <TableHead>CGPA</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  let data: any[] = [];
                  if (activeTab === "exams") data = exams;
                  if (activeTab === "results") data = results;
                  return data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 7 : 6} className="text-center py-8">
                        No records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.map((item) => (
                      <TableRow key={item.id}>
                        {activeTab === "exams" && (
                          <>
                            <TableCell>{item.name}</TableCell>
                            <TableCell>{item.exam_type}</TableCell>
                            <TableCell>{item.semesters?.name || "—"}</TableCell>
                            <TableCell>{item.academic_year}</TableCell>
                            <TableCell>{item.start_date}</TableCell>
                            <TableCell>{item.end_date}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_published ? "success" : "warning"}>
                                {item.is_published ? "Published" : "Draft"}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit exam")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "results" && (
                          <>
                            <TableCell>
                              <div className="font-medium">
                                {item.students?.first_name} {item.students?.last_name}
                              </div>
                            </TableCell>
                            <TableCell>{item.students?.enrollment_no}</TableCell>
                            <TableCell>{item.exams?.name || "—"}</TableCell>
                            <TableCell>{item.sgpa || "—"}</TableCell>
                            <TableCell>{item.cgpa || "—"}</TableCell>
                            <TableCell>
                              <Badge variant={item.status === "passed" ? "success" : "danger"}>
                                {item.status}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit result")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                      </TableRow>
                    ))
                  )}
                )()}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Examinations;
