import { useEffect, useState } from "react";
import { BookOpen, Plus, Edit, Clock } from "lucide-react";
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

export const Library = () => {
  const { user, isLoading } = useAuth();
  const [books, setBooks] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("books");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, ["board", "principal", "librarian", "registrar", "system_admin"]);
  const canView = hasAnyRole(role, [...ACADEMIC_ROLES, "teacher", "librarian", "system_admin"]);

  useEffect(() => {
    const loadData = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase not configured");
        return;
      }
      try {
        const [bData, tData] = await Promise.all([
          supabase.from("library_books").select("*").order("created_at", { ascending: false }),
          supabase
            .from("library_transactions")
            .select("*, library_books(title), library_members(membership_no)")
            .order("created_at", { ascending: false })
            .limit(50),
        ]);
        if (bData.error) throw bData.error;
        if (tData.error) throw tData.error;
        setBooks(bData.data || []);
        setTransactions(tData.data || []);
      } catch (err: any) {
        setError(err.message || "Failed to load library data");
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
            <p className="mt-2 text-slate-500">You don't have permission to view library.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold serif text-slate-900">Library Management</h1>
          <p className="text-sm text-slate-500">Manage books, issues, and returns</p>
        </div>
        {canManage && (
          <Button variant="outline" onClick={() => alert("Add book coming soon")}>
            <Plus className="h-4 w-4 mr-2" /> Add Book
          </Button>
        )}
      </div>

      {error && <Alert variant="danger" title="Error">{error}</Alert>}

      <div className="flex gap-2">
        <Button
          variant={activeTab === "books" ? "default" : "outline"}
          onClick={() => setActiveTab("books")}
        >
          <BookOpen className="h-4 w-4 mr-2" /> Books
        </Button>
        <Button
          variant={activeTab === "transactions" ? "default" : "outline"}
          onClick={() => setActiveTab("transactions")}
        >
          <Clock className="h-4 w-4 mr-2" /> Transactions
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {activeTab === "books" ? "Book Catalog" : "Issue/Return Transactions"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {activeTab === "books" && (
                    <>
                      <TableHead>Title</TableHead>
                      <TableHead>Author</TableHead>
                      <TableHead>ISBN</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Total Copies</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </>
                  )}
                  {activeTab === "transactions" && (
                    <>
                      <TableHead>Book</TableHead>
                      <TableHead>Member</TableHead>
                      <TableHead>Issue Date</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Return Date</TableHead>
                      <TableHead>Fine</TableHead>
                      <TableHead>Status</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  let data: any[] = [];
                  if (activeTab === "books") data = books;
                  if (activeTab === "transactions") data = transactions;
                  return data.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 7 : 6} className="text-center py-8">
                        No records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.map((item) => (
                      <TableRow key={item.id}>
                        {activeTab === "books" && (
                          <>
                            <TableCell>{item.title}</TableCell>
                            <TableCell>{item.author}</TableCell>
                            <TableCell>{item.isbn}</TableCell>
                            <TableCell>{item.category}</TableCell>
                            <TableCell>{item.total_copies}</TableCell>
                            <TableCell>{item.available_copies}</TableCell>
                            <TableCell>
                              <Badge variant={item.is_active ? "success" : "danger"}>
                                {item.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            {canManage && (
                              <TableCell>
                                <Button variant="ghost" size="sm" onClick={() => alert("Edit book")}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </>
                        )}
                        {activeTab === "transactions" && (
                          <>
                            <TableCell>{item.library_books?.title || "—"}</TableCell>
                            <TableCell>{item.library_members?.membership_no || "—"}</TableCell>
                            <TableCell>{item.issue_date}</TableCell>
                            <TableCell>{item.due_date}</TableCell>
                            <TableCell>{item.return_date || "—"}</TableCell>
                            <TableCell>₹{item.fine_amount}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  item.status === "returned"
                                    ? "success"
                                    : item.status === "overdue"
                                    ? "danger"
                                    : "warning"
                                }
                              >
                                {item.status}
                              </Badge>
                            </TableCell>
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

export default Library;
