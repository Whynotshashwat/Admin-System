import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  CheckCircle,
  Edit,
  FileText,
  Plus,
  Search,
  Trash2,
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

const DRIVE_STATUSES = ["scheduled", "ongoing", "completed", "cancelled"] as const;
const APPLICATION_STATUSES = [
  "applied",
  "shortlisted",
  "interviewed",
  "selected",
  "rejected",
] as const;

const todayStr = () => new Date().toISOString().slice(0, 10);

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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const driveVariant = (status: string) => {
  if (status === "completed") return "success" as const;
  if (status === "ongoing") return "warning" as const;
  if (status === "cancelled") return "danger" as const;
  return "info" as const;
};

const applicationVariant = (status: string) => {
  if (status === "selected") return "success" as const;
  if (status === "rejected") return "danger" as const;
  if (status === "shortlisted") return "info" as const;
  if (status === "interviewed") return "warning" as const;
  return "outline" as const;
};

const emptyCompany = {
  name: "",
  industry: "",
  website: "",
  contact_person: "",
  contact_email: "",
  contact_phone: "",
  is_active: true,
};

const emptyDrive = {
  company_id: "",
  job_role: "",
  drive_date: todayStr(),
  package_lpa: "",
  eligibility_criteria: "",
  status: "scheduled",
};

const emptyApplication = {
  drive_id: "",
  student_id: "",
  resume_url: "",
  applied_at: todayStr(),
  status: "applied",
};

export const Placement = () => {
  const { user, isLoading } = useAuth();
  const [companies, setCompanies] = useState<any[]>([]);
  const [drives, setDrives] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"companies" | "drives" | "applications">(
    "companies"
  );
  const [saving, setSaving] = useState(false);

  const [companySearch, setCompanySearch] = useState("");
  const [driveSearch, setDriveSearch] = useState("");
  const [applicationSearch, setApplicationSearch] = useState("");

  const [companyModal, setCompanyModal] = useState(false);
  const [companyEditing, setCompanyEditing] = useState<any | null>(null);
  const [companyForm, setCompanyForm] = useState({ ...emptyCompany });

  const [driveModal, setDriveModal] = useState(false);
  const [driveEditing, setDriveEditing] = useState<any | null>(null);
  const [driveForm, setDriveForm] = useState({ ...emptyDrive });

  const [applicationModal, setApplicationModal] = useState(false);
  const [applicationEditing, setApplicationEditing] = useState<any | null>(
    null
  );
  const [applicationForm, setApplicationForm] = useState({
    ...emptyApplication,
  });

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, [
    "board",
    "principal",
    "vice_principal",
    "dean",
    "hod",
    "registrar",
    "system_admin",
  ]);
  const canView = hasAnyRole(role, [
    ...ACADEMIC_ROLES,
    "teacher",
    "student",
    "system_admin",
  ]);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [cData, dData, aData, sData] = await Promise.all([
        supabase.from("placement_companies").select("*").order("name"),
        supabase
          .from("placement_drives")
          .select("*, placement_companies(name)")
          .order("drive_date", { ascending: false }),
        supabase
          .from("placement_applications")
          .select(
            "*, students(enrollment_no, first_name, last_name), placement_drives(job_role, placement_companies(name))"
          )
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("students")
          .select("id, enrollment_no, first_name, last_name")
          .order("first_name"),
      ]);

      if (cData.error) throw cData.error;
      if (dData.error) throw dData.error;
      if (aData.error) throw aData.error;
      if (sData.error) throw sData.error;

      setCompanies(cData.data || []);
      setDrives(dData.data || []);
      setApplications(aData.data || []);
      setStudents(sData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load placement data");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCompanyCreate = () => {
    setCompanyEditing(null);
    setCompanyForm({ ...emptyCompany });
    setError(null);
    setNotice(null);
    setCompanyModal(true);
  };

  const openCompanyEdit = (company: any) => {
    setCompanyEditing(company);
    setCompanyForm({
      name: company.name ?? "",
      industry: company.industry ?? "",
      website: company.website ?? "",
      contact_person: company.contact_person ?? "",
      contact_email: company.contact_email ?? "",
      contact_phone: company.contact_phone ?? "",
      is_active: company.is_active !== false,
    });
    setError(null);
    setNotice(null);
    setCompanyModal(true);
  };

  const saveCompany = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const name = companyForm.name.trim();
      if (!name) throw new Error("Company name is required.");
      const email = companyForm.contact_email.trim();
      if (email && !EMAIL_RE.test(email))
        throw new Error("Enter a valid contact email address.");

      const payload = {
        name,
        industry: companyForm.industry.trim() || null,
        website: companyForm.website.trim() || null,
        contact_person: companyForm.contact_person.trim() || null,
        contact_email: email || null,
        contact_phone: companyForm.contact_phone.trim() || null,
        is_active: Boolean(companyForm.is_active),
      };

      if (companyEditing?.id) {
        const { error: dbError } = await supabase
          .from("placement_companies")
          .update(payload)
          .eq("id", companyEditing.id);
        if (dbError) throw dbError;
        setNotice("Company updated.");
      } else {
        const { error: dbError } = await supabase
          .from("placement_companies")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Company added.");
      }

      setCompanyModal(false);
      setCompanyEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save company.");
    } finally {
      setSaving(false);
    }
  };

  const deleteCompany = async (company: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Delete "${company.name}"? Its drives and applications will also be removed.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("placement_companies")
        .delete()
        .eq("id", company.id);
      if (dbError) throw dbError;
      setNotice("Company deleted.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to delete company.");
    }
  };

  const openDriveCreate = () => {
    setDriveEditing(null);
    setDriveForm({ ...emptyDrive });
    setError(null);
    setNotice(null);
    setDriveModal(true);
  };

  const openDriveEdit = (drive: any) => {
    setDriveEditing(drive);
    setDriveForm({
      company_id: drive.company_id ?? "",
      job_role: drive.job_role ?? "",
      drive_date: drive.drive_date
        ? String(drive.drive_date).slice(0, 10)
        : todayStr(),
      package_lpa:
        drive.package_lpa != null ? String(drive.package_lpa) : "",
      eligibility_criteria: drive.eligibility_criteria ?? "",
      status: drive.status ?? "scheduled",
    });
    setError(null);
    setNotice(null);
    setDriveModal(true);
  };

  const saveDrive = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!driveForm.company_id) throw new Error("Select a company.");
      if (!driveForm.job_role.trim()) throw new Error("Job role is required.");
      if (!driveForm.drive_date) throw new Error("Drive date is required.");

      const packageLpa = toNumberOrNull(driveForm.package_lpa);
      if (packageLpa != null && packageLpa < 0)
        throw new Error("Package cannot be negative.");

      const payload = {
        company_id: driveForm.company_id,
        job_role: driveForm.job_role.trim(),
        drive_date: driveForm.drive_date,
        package_lpa: packageLpa,
        eligibility_criteria:
          driveForm.eligibility_criteria.trim() || null,
        status: driveForm.status,
      };

      if (driveEditing?.id) {
        const { error: dbError } = await supabase
          .from("placement_drives")
          .update(payload)
          .eq("id", driveEditing.id);
        if (dbError) throw dbError;
        setNotice("Drive updated.");
      } else {
        const { error: dbError } = await supabase
          .from("placement_drives")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Drive created.");
      }

      setDriveModal(false);
      setDriveEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save drive.");
    } finally {
      setSaving(false);
    }
  };

  const deleteDrive = async (drive: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Delete the "${drive.job_role}" drive? Its applications will also be removed.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("placement_drives")
        .delete()
        .eq("id", drive.id);
      if (dbError) throw dbError;
      setNotice("Drive deleted.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to delete drive.");
    }
  };

  const openApplicationCreate = () => {
    setApplicationEditing(null);
    setApplicationForm({ ...emptyApplication });
    setError(null);
    setNotice(null);
    setApplicationModal(true);
  };

  const openApplicationEdit = (application: any) => {
    setApplicationEditing(application);
    setApplicationForm({
      drive_id: application.drive_id ?? "",
      student_id: application.student_id ?? "",
      resume_url: application.resume_url ?? "",
      applied_at: application.applied_at
        ? String(application.applied_at).slice(0, 10)
        : todayStr(),
      status: application.status ?? "applied",
    });
    setError(null);
    setNotice(null);
    setApplicationModal(true);
  };

  const saveApplication = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!applicationForm.drive_id) throw new Error("Select a drive.");
      if (!applicationForm.student_id) throw new Error("Select a student.");

      const duplicate = applications.some(
        (item) =>
          item.drive_id === applicationForm.drive_id &&
          item.student_id === applicationForm.student_id &&
          item.id !== applicationEditing?.id
      );
      if (duplicate)
        throw new Error("This student has already applied to that drive.");

      const payload = {
        drive_id: applicationForm.drive_id,
        student_id: applicationForm.student_id,
        resume_url: applicationForm.resume_url.trim() || null,
        applied_at: applicationForm.applied_at || null,
        status: applicationForm.status,
      };

      if (applicationEditing?.id) {
        const { error: dbError } = await supabase
          .from("placement_applications")
          .update(payload)
          .eq("id", applicationEditing.id);
        if (dbError) throw dbError;
        setNotice("Application updated.");
      } else {
        const { error: dbError } = await supabase
          .from("placement_applications")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Application added.");
      }

      setApplicationModal(false);
      setApplicationEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save application.");
    } finally {
      setSaving(false);
    }
  };

  const deleteApplication = async (application: any) => {
    if (!supabase) return;
    if (!window.confirm("Delete this application? This cannot be undone."))
      return;
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("placement_applications")
        .delete()
        .eq("id", application.id);
      if (dbError) throw dbError;
      setNotice("Application deleted.");
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to delete application.");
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
              You don't have permission to view placement.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const companyQuery = companySearch.trim().toLowerCase();
  const filteredCompanies = !companyQuery
    ? companies
    : companies.filter((company) =>
        [
          company.name,
          company.industry,
          company.contact_person,
          company.contact_email,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(companyQuery)
      );

  const driveQuery = driveSearch.trim().toLowerCase();
  const filteredDrives = !driveQuery
    ? drives
    : drives.filter((drive) =>
        [
          drive.placement_companies?.name,
          drive.job_role,
          drive.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(driveQuery)
      );

  const applicationQuery = applicationSearch.trim().toLowerCase();
  const filteredApplications = !applicationQuery
    ? applications
    : applications.filter((application) =>
        [
          application.students?.enrollment_no,
          application.students?.first_name,
          application.students?.last_name,
          application.placement_drives?.job_role,
          application.placement_drives?.placement_companies?.name,
          application.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(applicationQuery)
      );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Placement Management</h1>
          <p className="page-subtitle">
            Manage companies, drives and student applications
          </p>
        </div>
        {canManage && tab === "companies" && (
          <Button onClick={openCompanyCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Company
          </Button>
        )}
        {canManage && tab === "drives" && (
          <Button onClick={openDriveCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Drive
          </Button>
        )}
        {canManage && tab === "applications" && (
          <Button onClick={openApplicationCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Application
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
          variant={tab === "companies" ? "default" : "outline"}
          onClick={() => setTab("companies")}
        >
          <Briefcase className="h-4 w-4" aria-hidden="true" />
          Companies
        </Button>
        <Button
          variant={tab === "drives" ? "default" : "outline"}
          onClick={() => setTab("drives")}
        >
          <CheckCircle className="h-4 w-4" aria-hidden="true" />
          Drives
        </Button>
        <Button
          variant={tab === "applications" ? "default" : "outline"}
          onClick={() => setTab("applications")}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Applications
        </Button>
      </div>

      {tab === "companies" && (
        <Card>
          <CardHeader>
            <CardTitle>Companies</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by company, industry or contact…"
                value={companySearch}
                onChange={(e) => setCompanySearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                className="w-full md:max-w-md"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Industry</TableHead>
                    <TableHead>Contact Person</TableHead>
                    <TableHead>Contact Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCompanies.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 7 : 6}
                        className="py-8 text-center"
                      >
                        No companies found.
                        {canManage && " Use Add Company to create one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCompanies.map((company) => (
                      <TableRow key={company.id}>
                        <TableCell>
                          <span className="font-medium text-fg">
                            {company.name}
                          </span>
                          {company.website && (
                            <p className="text-xs text-fg-subtle">
                              {company.website}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>{company.industry || "—"}</TableCell>
                        <TableCell>{company.contact_person || "—"}</TableCell>
                        <TableCell>{company.contact_email || "—"}</TableCell>
                        <TableCell>{company.contact_phone || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={company.is_active ? "success" : "danger"}
                          >
                            {company.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit ${company.name}`}
                                onClick={() => openCompanyEdit(company)}
                              >
                                <Edit className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                                title="Delete"
                                aria-label={`Delete ${company.name}`}
                                onClick={() => deleteCompany(company)}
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

      {tab === "drives" && (
        <Card>
          <CardHeader>
            <CardTitle>Placement Drives</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by company, role or status…"
                value={driveSearch}
                onChange={(e) => setDriveSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                className="w-full md:max-w-md"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Job Role</TableHead>
                    <TableHead>Package (LPA)</TableHead>
                    <TableHead>Drive Date</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDrives.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 6 : 5}
                        className="py-8 text-center"
                      >
                        No drives found.
                        {canManage && " Use Create Drive to create one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredDrives.map((drive) => (
                      <TableRow key={drive.id}>
                        <TableCell>
                          <span className="font-medium text-fg">
                            {drive.placement_companies?.name || "—"}
                          </span>
                        </TableCell>
                        <TableCell>{drive.job_role}</TableCell>
                        <TableCell>
                          {drive.package_lpa != null
                            ? Number(drive.package_lpa).toFixed(2)
                            : "—"}
                        </TableCell>
                        <TableCell>{drive.drive_date || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={driveVariant(drive.status)}>
                            {drive.status}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit ${drive.job_role}`}
                                onClick={() => openDriveEdit(drive)}
                              >
                                <Edit className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                                title="Delete"
                                aria-label={`Delete ${drive.job_role}`}
                                onClick={() => deleteDrive(drive)}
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

      {tab === "applications" && (
        <Card>
          <CardHeader>
            <CardTitle>Student Applications</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by student, company, role or status…"
                value={applicationSearch}
                onChange={(e) => setApplicationSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                className="w-full md:max-w-md"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Enrollment No</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Job Role</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredApplications.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 7 : 6}
                        className="py-8 text-center"
                      >
                        No applications found.
                        {canManage && " Use Add Application to create one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredApplications.map((application) => (
                      <TableRow key={application.id}>
                        <TableCell>
                          <span className="font-medium text-fg">
                            {studentName(application.students)}
                          </span>
                        </TableCell>
                        <TableCell>
                          {application.students?.enrollment_no || "—"}
                        </TableCell>
                        <TableCell>
                          {application.placement_drives?.placement_companies
                            ?.name || "—"}
                        </TableCell>
                        <TableCell>
                          {application.placement_drives?.job_role || "—"}
                        </TableCell>
                        <TableCell>{application.applied_at || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={applicationVariant(application.status)}>
                            {application.status}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit application for ${studentName(
                                  application.students
                                )}`}
                                onClick={() => openApplicationEdit(application)}
                              >
                                <Edit className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-state-danger hover:bg-state-danger-soft hover:text-state-danger"
                                title="Delete"
                                aria-label={`Delete application for ${studentName(
                                  application.students
                                )}`}
                                onClick={() =>
                                  deleteApplication(application)
                                }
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
        isOpen={companyModal}
        onClose={() => setCompanyModal(false)}
        title={companyEditing ? "Edit Company" : "Add Company"}
        description="Recruiter details and contact information."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCompanyModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveCompany} disabled={saving}>
              {saving ? "Saving…" : companyEditing ? "Save Changes" : "Add"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Company name"
            value={companyForm.name}
            onChange={(e) =>
              setCompanyForm({ ...companyForm, name: e.target.value })
            }
            className="sm:col-span-2"
            required
          />
          <Input
            label="Industry"
            value={companyForm.industry}
            onChange={(e) =>
              setCompanyForm({ ...companyForm, industry: e.target.value })
            }
          />
          <Input
            label="Website"
            value={companyForm.website}
            onChange={(e) =>
              setCompanyForm({ ...companyForm, website: e.target.value })
            }
            placeholder="https://…"
          />
          <Input
            label="Contact person"
            value={companyForm.contact_person}
            onChange={(e) =>
              setCompanyForm({ ...companyForm, contact_person: e.target.value })
            }
          />
          <Input
            label="Contact email"
            type="email"
            value={companyForm.contact_email}
            onChange={(e) =>
              setCompanyForm({ ...companyForm, contact_email: e.target.value })
            }
          />
          <Input
            label="Contact phone"
            value={companyForm.contact_phone}
            onChange={(e) =>
              setCompanyForm({ ...companyForm, contact_phone: e.target.value })
            }
          />
          <Select
            label="Status"
            value={String(companyForm.is_active)}
            onChange={(e) =>
              setCompanyForm({
                ...companyForm,
                is_active: e.target.value === "true",
              })
            }
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>
      </Modal>

      <Modal
        isOpen={driveModal}
        onClose={() => setDriveModal(false)}
        title={driveEditing ? "Edit Drive" : "Create Drive"}
        description="Schedule a recruitment drive for a company."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDriveModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveDrive} disabled={saving}>
              {saving ? "Saving…" : driveEditing ? "Save Changes" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Company"
            value={driveForm.company_id}
            onChange={(e) =>
              setDriveForm({ ...driveForm, company_id: e.target.value })
            }
            className="sm:col-span-2"
            helper={
              companies.length === 0
                ? "Add a company first."
                : undefined
            }
            required
          >
            <option value="">Select company…</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
                {company.industry ? ` — ${company.industry}` : ""}
              </option>
            ))}
          </Select>
          <Input
            label="Job role"
            value={driveForm.job_role}
            onChange={(e) =>
              setDriveForm({ ...driveForm, job_role: e.target.value })
            }
            placeholder="e.g. Software Engineer"
            required
          />
          <Input
            label="Package (LPA)"
            type="number"
            min={0}
            step="0.01"
            value={driveForm.package_lpa}
            onChange={(e) =>
              setDriveForm({ ...driveForm, package_lpa: e.target.value })
            }
          />
          <Input
            label="Drive date"
            type="date"
            value={driveForm.drive_date}
            onChange={(e) =>
              setDriveForm({ ...driveForm, drive_date: e.target.value })
            }
            required
          />
          <Select
            label="Status"
            value={driveForm.status}
            onChange={(e) =>
              setDriveForm({ ...driveForm, status: e.target.value })
            }
          >
            {DRIVE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </Select>
          <Input
            label="Eligibility criteria"
            value={driveForm.eligibility_criteria}
            onChange={(e) =>
              setDriveForm({
                ...driveForm,
                eligibility_criteria: e.target.value,
              })
            }
            className="sm:col-span-2"
            placeholder="e.g. CGPA ≥ 7.0, no active backlogs"
          />
        </div>
      </Modal>

      <Modal
        isOpen={applicationModal}
        onClose={() => setApplicationModal(false)}
        title={applicationEditing ? "Edit Application" : "Add Application"}
        description="Track a student's progress through a drive."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setApplicationModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveApplication} disabled={saving}>
              {saving
                ? "Saving…"
                : applicationEditing
                  ? "Save Changes"
                  : "Add"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Drive"
            value={applicationForm.drive_id}
            onChange={(e) =>
              setApplicationForm({
                ...applicationForm,
                drive_id: e.target.value,
              })
            }
            className="sm:col-span-2"
            helper={drives.length === 0 ? "Create a drive first." : undefined}
            required
          >
            <option value="">Select drive…</option>
            {drives.map((drive) => (
              <option key={drive.id} value={drive.id}>
                {drive.placement_companies?.name || "Company"} —{" "}
                {drive.job_role} ({drive.drive_date})
              </option>
            ))}
          </Select>
          <Select
            label="Student"
            value={applicationForm.student_id}
            onChange={(e) =>
              setApplicationForm({
                ...applicationForm,
                student_id: e.target.value,
              })
            }
            className="sm:col-span-2"
            helper={
              students.length === 0
                ? "No students found. Add students first."
                : undefined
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
            label="Applied date"
            type="date"
            value={applicationForm.applied_at}
            onChange={(e) =>
              setApplicationForm({
                ...applicationForm,
                applied_at: e.target.value,
              })
            }
          />
          <Select
            label="Status"
            value={applicationForm.status}
            onChange={(e) =>
              setApplicationForm({
                ...applicationForm,
                status: e.target.value,
              })
            }
          >
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </Select>
          <Input
            label="Resume URL"
            value={applicationForm.resume_url}
            onChange={(e) =>
              setApplicationForm({
                ...applicationForm,
                resume_url: e.target.value,
              })
            }
            className="sm:col-span-2"
            placeholder="https://…"
          />
        </div>
      </Modal>
    </div>
  );
};

export default Placement;
