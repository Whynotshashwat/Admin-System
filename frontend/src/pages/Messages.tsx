import { useEffect, useState } from "react";
import { Search, Plus, Edit } from "lucide-react";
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

export const Messages = () => {
  const { user, isLoading } = useAuth();
  const [notices, setNotices] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const role = user?.role as string | undefined;
  const canPublish = hasAnyRole(role, ["board", "principal", "dean", "registrar", "hod", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "student", "parent", "system_admin"]);

  useEffect(() => {
    const loadNotices = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const { data, error: dbError } = await supabase
          .from("notices")
          .select("*, users(first_name, last_name), departments(name)")
          .order("publish_date", { ascending: false })
          .limit(100);
        if (dbError) throw dbError;
        setNotices(data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load notices");
      }
    };
    loadNotices();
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
            <p className="mt-2 text-slate-500">You don't have permission to view messages.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Messages & Notices</h1>
          <p className="text-sm text-slate-500">College announcements and communications</p>
        </div>
        {canPublish && (
          <Button variant="outline" onClick={() => alert("Create notice coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Publish Notice
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>College Notices</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-4">
              <Input
                placeholder="Search notices..."
                leftIcon={<Search className="h-4 w-4 text-slate-400" />}
                className="w-full md:w-96"
              />
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Published By</TableHead>
                    <TableHead>Publish Date</TableHead>
                    <TableHead>Status</TableHead>
                    {canPublish && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {notices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canPublish ? 8 : 7} className="text-center py-8">
                        No notices found
                      </TableCell>
                    </TableRow>
                  ) : (
                    notices.map((n) => (
                      <TableRow key={n.id}>
                        <TableCell>
                          <div className="font-medium">{n.title}</div>
                          <div className="text-sm text-slate-500">{n.content.substring(0, 100)}...</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{n.notice_type}</Badge>
                        </TableCell>
                        <TableCell>{n.audience}</TableCell>
                        <TableCell>{n.departments?.name || "All"}</TableCell>
                        <TableCell>{n.users?.first_name} {n.users?.last_name}</TableCell>
                        <TableCell>{n.publish_date}</TableCell>
                        <TableCell>
                          <Badge variant={n.is_pinned ? "success" : "outline"}>
                            {n.is_pinned ? "Pinned" : "Active"}
                          </Badge>
                        </TableCell>
                        {canPublish && (
                          <TableCell>
                            <Button variant="ghost" size="sm" onClick={() => alert("Edit notice")}>
                              <Edit className="h-4 w-4" />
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

export default Messages;
