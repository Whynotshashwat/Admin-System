import { useEffect, useState } from "react";
import { Search, Clock } from "lucide-react";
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
import { hasAnyRole, ACADEMIC_ROLES } from "@/lib/auth";

export const Attendance = () => {
  const { user, isLoading } = useAuth();
  const [records, setRecords] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState("");

  const role = user?.role as string | undefined;
  const canMark = hasAnyRole(role, ["teacher", "hod", "dean", "registrar", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "system_admin"]);

  useEffect(() => {
    const loadAttendance = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const { data, error: dbError } = await supabase
          .from("student_attendance")
          .select("*, students(enrollment_no, first_name, last_name), class_subjects(subjects(name))")
          .order("date", { ascending: false })
          .limit(100);
        if (dbError) throw dbError;
        setRecords(data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load attendance");
      }
    };
    loadAttendance();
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
            <p className="mt-2 text-slate-500">You don't have permission to view attendance.</p>
          </div>
        </Card>
      </div>
    );
  }

  const filtered = records.filter((r) =>
    r.date.includes(dateFilter) ||
    r.students?.enrollment_no.toLowerCase().includes(dateFilter.toLowerCase()) ||
    r.students?.first_name.toLowerCase().includes(dateFilter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Attendance Management</h1>
          <p className="text-sm text-slate-500">Mark and track student attendance</p>
        </div>
        {canMark && (
          <Button variant="outline" onClick={() => alert("Mark attendance form coming soon")}>
            <Clock className="h-4 w-4 mr-2" /> Mark Attendance
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <Input
                placeholder="Filter by date (YYYY-MM-DD) or student name..."
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                leftIcon={<Search className="h-4 w-4 text-slate-400" />}
                className="w-full md:w-96"
              />
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Enrollment No</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Marked By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        No attendance records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.date}</TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {r.students?.first_name} {r.students?.last_name}
                          </div>
                        </TableCell>
                        <TableCell>{r.students?.enrollment_no}</TableCell>
                        <TableCell>
                          {r.class_subjects?.subjects?.name || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              r.status === "present"
                                ? "success"
                                : r.status === "absent"
                                ? "danger"
                                : "warning"
                            }
                          >
                            {r.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{r.marked_by}</TableCell>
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

export default Attendance;
