import { useEffect, useState } from "react";
import { Briefcase, Plus, Edit, CheckCircle, FileText } from "lucide-react";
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

export const Placement = () => {
  const { user, isLoading } = useAuth();
  const [companies, setCompanies] = useState<any[]>([]);
  const [drives, setDrives] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("companies");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "dean", "hod", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "student", "system_admin"]);

  useEffect(() => {
    const loadData = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const [cData, dData, aData] = await Promise.all([
          supabase.from("placement_companies").select("*").order("created_at", { ascending: false }),
          supabase.from("placement_drives").select("*, placement_companies(name)").order("created_at", { ascending: false }),
          supabase.from("placement_applications").select("*, students(enrollment_no, first_name, last_name), placement_drives(job_role)").order("created_at", { ascending: false }).limit(50),
        ]);
        if (cData.error) throw cData.error;
        if (dData.error) throw dData.error;
        if (aData.error) throw aData.error;
        setCompanies(cData.data || []);
        setDrives(dData.data || []);
        setApplications(aData.data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load placement data");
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
            <p className="mt-2 text-slate-500">You don't have permission to view placement.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Placement Management</h1>
          <p className="text-sm text-slate-500">Manage placement drives and applications</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => alert("Add company coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Add Company
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button
          variant={activeTab === "companies" ? "default" : "outline"}
          onClick={() => setActiveTab("companies")}
        >
          <Briefcase className="h-4 w-4 mr-2" /> Companies
        </Button>
        <Button
          variant={activeTab === "drives" ? "default" : "outline"}
          onClick={() => setActiveTab("drives")}
        >
          <CheckCircle className="h-4 w-4 mr-2" /> Drives
        </Button>
        <Button
          variant={activeTab === "applications" ? "default" : "outline"}
          onClick={() => setActiveTab("applications")}
        >
          <FileText className="h-4 w-4 mr-2" /> Applications
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{activeTab === "companies" ? "Companies" : activeTab === "drives" ? "Drives" : "Applications"}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {activeTab === "companies" && (
                    <>
                      <TableHead>Company Name</TableHead>
                      <TableHead>Industry</TableHead>
                      <TableHead>Contact Person</TableHead>
                      <TableHead>Contact Email</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "drives" && (
                    <>
                      <TableHead>Company</TableHead>
                      <TableHead>Job Role</TableHead>
                      <TableHead>Package (LPA)</TableHead>
                      <TableHead>Drive Date</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "applications" && (
                    <>
                      <TableHead>Student</TableHead>
                      <TableHead>Enrollment No</TableHead>
                      <TableHead>Job Role</TableHead>
                      <TableHead>Applied Date</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  let data: any[] = [];
                  if (activeTab === "companies") data = companies;
                  if (activeTab === "drives") data = drives;
                  if (activeTab === "applications") data = applications;
                  return data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 6 : 5} className="text-center py-8">
                        No records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.map((item) => (
                      <TableRow key={item.id}>
                        {activeTab === "companies" && (
                          <>
                            <TableCell>{item.name}</TableCell>
                            <TableCell>{item.industry}</TableCell>
                            <TableCell>{item.contact_person}</TableCell>
                            <TableCell>{item.contact_email}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_active ? "success" : "danger"}>
                                {item.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit company")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "drives" && (
                          <>
                            <TableCell>{item.placement_companies?.name || "—"}</TableCell>
                            <TableCell>{item.job_role}</TableCell>
                            <TableCell>{item.package_lpa}</TableCell>
                            <TableCell>{item.drive_date}</TableCell>
                            <TableCell>
                              <Badge variant={item.status === "completed" ? "success" : "warning"}>
                                {item.status}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit drive")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "applications" && (
                          <>
                            <TableCell>
                              <div className="font-medium">
                                {item.students?.first_name} {item.students?.last_name}
                              </div>
                            </TableCell>
                            <TableCell>{item.students?.enrollment_no}</TableCell>
                            <TableCell>{item.placement_drives?.job_role || "—"}</TableCell>
                            <TableCell>{item.applied_at}</TableCell>
                            <TableCell>
                              <Badge variant={item.status === "selected" ? "success" : "warning"}>
                                {item.status}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit application")}>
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

export default Placement;
