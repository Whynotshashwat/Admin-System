import { useEffect, useState } from "react";
import { GraduationCap, BookOpen, Plus, Edit, Trash2 } from "lucide-react";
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

export const Academics = () => {
  const { user, isLoading } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("courses");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "dean", "registrar", "hod", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "system_admin"]);

  useEffect(() => {
    const loadData = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const [cData, bData, sData, semData] = await Promise.all([
          supabase.from("courses").select("*").order("created_at", { ascending: false }),
          supabase.from("branches").select("*, courses(name)").order("created_at", { ascending: false }),
          supabase.from("subjects").select("*, semesters(name), departments(name)").order("created_at", { ascending: false }),
          supabase.from("semesters").select("*, branches(name)").order("created_at", { ascending: false }),
        ]);
        if (cData.error) throw cData.error;
        if (bData.error) throw bData.error;
        if (sData.error) throw sData.error;
        if (semData.error) throw semData.error;
        setCourses(cData.data || []);
        setBranches(bData.data || []);
        setSubjects(sData.data || []);
        setSemesters(semData.data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load academic data");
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
            <p className="mt-2 text-slate-500">You don't have permission to view academics.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Academic Management</h1>
          <p className="text-sm text-slate-500">Manage courses, branches, subjects, and semesters</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => alert("Add academic record coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Add Record
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button
          variant={activeTab === "courses" ? "default" : "outline"}
          onClick={() => setActiveTab("courses")}
        >
          <BookOpen className="h-4 w-4 mr-2" /> Courses
        </Button>
        <Button
          variant={activeTab === "branches" ? "default" : "outline"}
          onClick={() => setActiveTab("branches")}
        >
          <GraduationCap className="h-4 w-4 mr-2" /> Branches
        </Button>
        <Button
          variant={activeTab === "subjects" ? "default" : "outline"}
          onClick={() => setActiveTab("subjects")}
        >
          <BookOpen className="h-4 w-4 mr-2" /> Subjects
        </Button>
        <Button
          variant={activeTab === "semesters" ? "default" : "outline"}
          onClick={() => setActiveTab("semesters")}
        >
          <GraduationCap className="h-4 w-4 mr-2" /> Semesters
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {activeTab === "courses" ? "Courses" : activeTab === "branches" ? "Branches" : activeTab === "subjects" ? "Subjects" : "Semesters"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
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
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "branches" && (
                    <>
                      <TableHead>Branch Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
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
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "semesters" && (
                    <>
                      <TableHead>Semester Name</TableHead>
                      <TableHead>Number</TableHead>
                      <TableHead>Branch</TableHead>
                      <TableHead>Academic Year</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  let data: any[] = [];
                  if (activeTab === "courses") data = courses;
                  if (activeTab === "branches") data = branches;
                  if (activeTab === "subjects") data = subjects;
                  if (activeTab === "semesters") data = semesters;
                  return data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 7 : 6} className="text-center py-8">
                        No records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.map((item) => (
                      <TableRow key={item.id}>
                        {activeTab === "courses" && (
                          <>
                            <TableCell>{item.name}</TableCell>
                            <TableCell>{item.code}</TableCell>
                            <TableCell>{item.duration_years}</TableCell>
                            <TableCell>{item.total_semesters}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_active ? "success" : "danger"}>
                                {item.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit course")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => alert("Delete course")}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "branches" && (
                          <>
                            <TableCell>{item.name}</TableCell>
                            <TableCell>{item.code}</TableCell>
                            <TableCell>{item.courses?.name || "—"}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_active ? "success" : "danger"}>
                                {item.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit branch")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => alert("Delete branch")}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "subjects" && (
                          <>
                            <TableCell>{item.name}</TableCell>
                            <TableCell>{item.code}</TableCell>
                            <TableCell>{item.credits}</TableCell>
                            <TableCell>{item.hours_per_week}</TableCell>
                            <TableCell>{item.semesters?.name || "—"}</TableCell>
                            <TableCell>{item.departments?.name || "—"}</TableCell>
                            <TableCell>{item.subject_type}</TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit subject")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => alert("Delete subject")}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "semesters" && (
                          <>
                            <TableCell>{item.name}</TableCell>
                            <TableCell>{item.number}</TableCell>
                            <TableCell>{item.branches?.name || "—"}</TableCell>
                            <TableCell>{item.academic_year}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_active ? "success" : "danger"}>
                                {item.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit semester")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => alert("Delete semester")}
                                >
                                  <Trash2 className="h-4 w-4" />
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

export default Academics;
