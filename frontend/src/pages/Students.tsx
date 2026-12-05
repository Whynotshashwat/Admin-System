import { useEffect, useState } from "react";
import { Search, Plus, Edit, Trash2 } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasAnyRole, FINANCE_ROLES, ACADEMIC_ROLES } from "@/lib/auth";

export const Students = () => {
  const { user, isLoading } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "registrar", "admin_staff"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, ...FINANCE_ROLES, "librarian"]);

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

  const filteredStudents = students.filter((s) =>
    `${s.enrollment_no} ${s.roll_no} ${s.first_name} ${s.last_name} ${s.email}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Student Management</h1>
          <p className="text-sm text-slate-500">Manage student records and enrollment</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => alert("Add student form coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Add Student
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Student Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <Input
                placeholder="Search by name, roll no, or enrollment..."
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
                      <TableCell colSpan={canManage ? 8 : 7} className="text-center py-8">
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
