import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Clock,
  Edit,
  Plus,
  Search,
  Trash2,
  Undo2,
  Users,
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

const FINE_PER_DAY = 5;

const todayStr = () => new Date().toISOString().slice(0, 10);

const addDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const daysOverdue = (dueDate?: string) => {
  if (!dueDate) return 0;
  const due = new Date(`${dueDate}T00:00:00`);
  const today = new Date(`${todayStr()}T00:00:00`);
  return Math.max(0, Math.round((today.getTime() - due.getTime()) / 86400000));
};

const studentName = (student: any) => {
  if (!student) return "";
  return (
    [student.first_name, student.last_name].filter(Boolean).join(" ") ||
    student.enrollment_no ||
    ""
  );
};

const toNumberOrNull = (value: string) => {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const emptyBook = {
  title: "",
  author: "",
  isbn: "",
  publisher: "",
  category: "",
  accession_no: "",
  total_copies: "1",
  available_copies: "1",
  location: "",
  is_active: true,
};

const emptyMember = {
  member_type: "student",
  membership_no: "",
  membership_date: todayStr(),
  expiry_date: "",
  is_active: true,
  user_id: "",
  linked_student_id: "",
};

const emptyIssue = {
  book_id: "",
  member_id: "",
  due_date: addDays(14),
};

export const Library = () => {
  const { user, isLoading } = useAuth();
  const [books, setBooks] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"books" | "members" | "transactions">("books");
  const [saving, setSaving] = useState(false);

  const [bookSearch, setBookSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [txnSearch, setTxnSearch] = useState("");

  const [bookModal, setBookModal] = useState(false);
  const [bookEditing, setBookEditing] = useState<any | null>(null);
  const [bookForm, setBookForm] = useState({ ...emptyBook });

  const [memberModal, setMemberModal] = useState(false);
  const [memberEditing, setMemberEditing] = useState<any | null>(null);
  const [memberForm, setMemberForm] = useState({ ...emptyMember });

  const [issueModal, setIssueModal] = useState(false);
  const [issueForm, setIssueForm] = useState({ ...emptyIssue });

  const [returnTxn, setReturnTxn] = useState<any | null>(null);
  const [returnFine, setReturnFine] = useState("0");

  const role = user?.role as string | undefined;
  const canManage = hasAnyRole(role, [
    "board",
    "principal",
    "registrar",
    "librarian",
    "system_admin",
  ]);
  const canView = hasAnyRole(role, [
    ...ACADEMIC_ROLES,
    "teacher",
    "librarian",
    "system_admin",
  ]);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase not configured");
      return;
    }
    try {
      const [bData, mData, tData, sData] = await Promise.all([
        supabase.from("library_books").select("*").order("title"),
        supabase
          .from("library_members")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("library_transactions")
          .select(
            "*, library_books(title, accession_no), library_members(membership_no, member_type, user_id)"
          )
          .order("created_at", { ascending: false })
          .limit(300),
        supabase
          .from("students")
          .select("id, enrollment_no, first_name, last_name, user_id")
          .order("first_name"),
      ]);

      if (bData.error) throw bData.error;
      if (mData.error) throw mData.error;
      if (tData.error) throw tData.error;
      if (sData.error) throw sData.error;

      setBooks(bData.data || []);
      setMembers(mData.data || []);
      setTransactions(tData.data || []);
      setStudents(sData.data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load library data");
    }
  }, [isSupabaseConfigured]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const linkedStudent = (userId?: string | null) =>
    students.find((student) => student.user_id && student.user_id === userId);

  const openBookCreate = () => {
    setBookEditing(null);
    setBookForm({ ...emptyBook });
    setError(null);
    setNotice(null);
    setBookModal(true);
  };

  const openBookEdit = (book: any) => {
    setBookEditing(book);
    setBookForm({
      title: book.title ?? "",
      author: book.author ?? "",
      isbn: book.isbn ?? "",
      publisher: book.publisher ?? "",
      category: book.category ?? "",
      accession_no: book.accession_no ?? "",
      total_copies:
        book.total_copies != null ? String(book.total_copies) : "1",
      available_copies:
        book.available_copies != null ? String(book.available_copies) : "1",
      location: book.location ?? "",
      is_active: book.is_active !== false,
    });
    setError(null);
    setNotice(null);
    setBookModal(true);
  };

  const saveBook = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const title = bookForm.title.trim();
      if (!title) throw new Error("Book title is required.");

      const total = toNumberOrNull(bookForm.total_copies) ?? 1;
      const available = toNumberOrNull(bookForm.available_copies) ?? total;
      if (total < 1) throw new Error("Total copies must be at least 1.");
      if (available < 0 || available > total)
        throw new Error("Available copies must be between 0 and total copies.");

      const accession = bookForm.accession_no.trim();
      if (
        accession &&
        books.some(
          (book) =>
            book.accession_no === accession && book.id !== bookEditing?.id
        )
      ) {
        throw new Error("That accession number is already in use.");
      }

      const payload = {
        title,
        author: bookForm.author.trim() || null,
        isbn: bookForm.isbn.trim() || null,
        publisher: bookForm.publisher.trim() || null,
        category: bookForm.category.trim() || null,
        accession_no: accession || null,
        total_copies: total,
        available_copies: available,
        location: bookForm.location.trim() || null,
        is_active: Boolean(bookForm.is_active),
        updated_at: new Date().toISOString(),
      };

      if (bookEditing?.id) {
        const { error: dbError } = await supabase
          .from("library_books")
          .update(payload)
          .eq("id", bookEditing.id);
        if (dbError) throw dbError;
        setNotice("Book updated.");
      } else {
        const { error: dbError } = await supabase
          .from("library_books")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Book added to the catalog.");
      }

      setBookModal(false);
      setBookEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save book.");
    } finally {
      setSaving(false);
    }
  };

  const deleteBook = async (book: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Delete "${book.title}" from the catalog? This cannot be undone.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("library_books")
        .delete()
        .eq("id", book.id);
      if (dbError) throw dbError;
      setNotice("Book deleted.");
      await loadData();
    } catch (err: any) {
      setError(
        err.message ||
          "Failed to delete book. Books with issue history cannot be deleted — mark them inactive instead."
      );
    }
  };

  const openMemberCreate = () => {
    setMemberEditing(null);
    setMemberForm({ ...emptyMember });
    setError(null);
    setNotice(null);
    setMemberModal(true);
  };

  const openMemberEdit = (member: any) => {
    const match = linkedStudent(member.user_id);
    setMemberEditing(member);
    setMemberForm({
      member_type: member.member_type ?? "student",
      membership_no: member.membership_no ?? "",
      membership_date: member.membership_date
        ? String(member.membership_date).slice(0, 10)
        : todayStr(),
      expiry_date: member.expiry_date
        ? String(member.expiry_date).slice(0, 10)
        : "",
      is_active: member.is_active !== false,
      user_id: member.user_id ?? "",
      linked_student_id: match?.id ?? "",
    });
    setError(null);
    setNotice(null);
    setMemberModal(true);
  };

  const handleLinkedStudent = (studentId: string) => {
    const student = students.find((item) => item.id === studentId);
    setMemberForm((prev) => ({
      ...prev,
      linked_student_id: studentId,
      user_id: student?.user_id ?? "",
      membership_no:
        prev.membership_no || student?.enrollment_no || prev.membership_no,
    }));
  };

  const saveMember = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const membershipNo = memberForm.membership_no.trim();
      if (!membershipNo) throw new Error("Membership number is required.");
      if (
        members.some(
          (member) =>
            member.membership_no === membershipNo &&
            member.id !== memberEditing?.id
        )
      ) {
        throw new Error("That membership number is already in use.");
      }

      const payload = {
        user_id: memberForm.user_id || null,
        member_type: memberForm.member_type,
        membership_no: membershipNo,
        membership_date: memberForm.membership_date || null,
        expiry_date: memberForm.expiry_date || null,
        is_active: Boolean(memberForm.is_active),
        updated_at: new Date().toISOString(),
      };

      if (memberEditing?.id) {
        const { error: dbError } = await supabase
          .from("library_members")
          .update(payload)
          .eq("id", memberEditing.id);
        if (dbError) throw dbError;
        setNotice("Membership updated.");
      } else {
        const { error: dbError } = await supabase
          .from("library_members")
          .insert([payload]);
        if (dbError) throw dbError;
        setNotice("Member added.");
      }

      setMemberModal(false);
      setMemberEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to save member.");
    } finally {
      setSaving(false);
    }
  };

  const deleteMember = async (member: any) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Delete membership ${member.membership_no}? Members with issue history cannot be deleted.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const { error: dbError } = await supabase
        .from("library_members")
        .delete()
        .eq("id", member.id);
      if (dbError) throw dbError;
      setNotice("Membership deleted.");
      await loadData();
    } catch (err: any) {
      setError(
        err.message ||
          "Failed to delete membership. Deactivate it instead if it has history."
      );
    }
  };

  const openIssue = () => {
    setIssueForm({ ...emptyIssue });
    setError(null);
    setNotice(null);
    setIssueModal(true);
  };

  const issueBook = async () => {
    if (!supabase) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (!issueForm.book_id) throw new Error("Select a book.");
      if (!issueForm.member_id) throw new Error("Select a member.");
      if (!issueForm.due_date) throw new Error("Select a due date.");
      if (issueForm.due_date < todayStr())
        throw new Error("Due date cannot be in the past.");

      const { error: rpcError } = await supabase.rpc("issue_book", {
        p_book_id: issueForm.book_id,
        p_member_id: issueForm.member_id,
        p_due_date: issueForm.due_date,
      });
      if (rpcError) throw rpcError;

      setNotice("Book issued.");
      setIssueModal(false);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to issue book.");
    } finally {
      setSaving(false);
    }
  };

  const openReturn = (txn: any) => {
    const overdue = daysOverdue(txn.due_date);
    setReturnTxn(txn);
    setReturnFine(String(overdue * FINE_PER_DAY));
    setError(null);
    setNotice(null);
  };

  const returnBook = async () => {
    if (!supabase || !returnTxn) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { error: rpcError } = await supabase.rpc("return_book", {
        p_transaction_id: returnTxn.id,
        p_fine_amount: toNumberOrNull(returnFine),
      });
      if (rpcError) throw rpcError;

      setNotice("Book returned.");
      setReturnTxn(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Failed to return book.");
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
              You don't have permission to view the library.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const bookQuery = bookSearch.trim().toLowerCase();
  const filteredBooks = !bookQuery
    ? books
    : books.filter((book) =>
        [
          book.title,
          book.author,
          book.isbn,
          book.accession_no,
          book.category,
          book.publisher,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(bookQuery)
      );

  const memberQuery = memberSearch.trim().toLowerCase();
  const filteredMembers = !memberQuery
    ? members
    : members.filter((member) =>
        [
          member.membership_no,
          member.member_type,
          studentName(linkedStudent(member.user_id)),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(memberQuery)
      );

  const txnQuery = txnSearch.trim().toLowerCase();
  const filteredTransactions = !txnQuery
    ? transactions
    : transactions.filter((txn) =>
        [
          txn.library_books?.title,
          txn.library_members?.membership_no,
          txn.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(txnQuery)
      );

  const availableBooks = books.filter(
    (book) => book.is_active !== false && Number(book.available_copies) > 0
  );
  const activeMembers = members.filter((member) => member.is_active !== false);

  const txnStatus = (txn: any) => {
    if (txn.status === "returned") return "returned";
    if (txn.status === "lost") return "lost";
    if (txn.due_date && String(txn.due_date).slice(0, 10) < todayStr()) {
      return "overdue";
    }
    return "issued";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Library Management</h1>
          <p className="page-subtitle">Manage the catalog, members and issues</p>
        </div>
        {canManage && tab === "books" && (
          <Button onClick={openBookCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Book
          </Button>
        )}
        {canManage && tab === "members" && (
          <Button onClick={openMemberCreate} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Member
          </Button>
        )}
        {canManage && tab === "transactions" && (
          <Button onClick={openIssue} className="w-fit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Issue Book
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
          variant={tab === "books" ? "default" : "outline"}
          onClick={() => setTab("books")}
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Books
        </Button>
        <Button
          variant={tab === "members" ? "default" : "outline"}
          onClick={() => setTab("members")}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          Members
        </Button>
        <Button
          variant={tab === "transactions" ? "default" : "outline"}
          onClick={() => setTab("transactions")}
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
          Issues &amp; Returns
        </Button>
      </div>

      {tab === "books" && (
        <Card>
          <CardHeader>
            <CardTitle>Book Catalog</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by title, author, ISBN or accession no…"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                className="w-full md:max-w-md"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>ISBN</TableHead>
                    <TableHead>Accession No</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBooks.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 9 : 8}
                        className="py-8 text-center"
                      >
                        No books found.
                        {canManage && " Use Add Book to create one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBooks.map((book) => (
                      <TableRow key={book.id}>
                        <TableCell>
                          <span className="font-medium text-slate-900">
                            {book.title}
                          </span>
                        </TableCell>
                        <TableCell>{book.author || "—"}</TableCell>
                        <TableCell>{book.isbn || "—"}</TableCell>
                        <TableCell>{book.accession_no || "—"}</TableCell>
                        <TableCell>{book.category || "—"}</TableCell>
                        <TableCell>{book.total_copies ?? "—"}</TableCell>
                        <TableCell>
                          <span
                            className={
                              Number(book.available_copies) === 0
                                ? "font-medium text-danger-600"
                                : "font-medium text-slate-900"
                            }
                          >
                            {book.available_copies ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={book.is_active ? "success" : "danger"}
                          >
                            {book.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit ${book.title}`}
                                onClick={() => openBookEdit(book)}
                              >
                                <Edit className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-danger-600 hover:bg-danger-50 hover:text-danger-700"
                                title="Delete"
                                aria-label={`Delete ${book.title}`}
                                onClick={() => deleteBook(book)}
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

      {tab === "members" && (
        <Card>
          <CardHeader>
            <CardTitle>Library Members</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by membership no, type or student name…"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                className="w-full md:max-w-md"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Membership No</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Linked Student</TableHead>
                    <TableHead>Membership Date</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMembers.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 7 : 6}
                        className="py-8 text-center"
                      >
                        No members found.
                        {canManage && " Use Add Member to create one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredMembers.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>
                          <span className="font-medium text-slate-900">
                            {member.membership_no}
                          </span>
                        </TableCell>
                        <TableCell className="capitalize">
                          {member.member_type}
                        </TableCell>
                        <TableCell>
                          {studentName(linkedStudent(member.user_id)) || "—"}
                        </TableCell>
                        <TableCell>{member.membership_date || "—"}</TableCell>
                        <TableCell>{member.expiry_date || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={member.is_active ? "success" : "danger"}
                          >
                            {member.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                title="Edit"
                                aria-label={`Edit membership ${member.membership_no}`}
                                onClick={() => openMemberEdit(member)}
                              >
                                <Edit className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-danger-600 hover:bg-danger-50 hover:text-danger-700"
                                title="Delete"
                                aria-label={`Delete membership ${member.membership_no}`}
                                onClick={() => deleteMember(member)}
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

      {tab === "transactions" && (
        <Card>
          <CardHeader>
            <CardTitle>Issues &amp; Returns</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                placeholder="Search by book, membership no or status…"
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                className="w-full md:max-w-md"
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Book</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead>Issue Date</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Return Date</TableHead>
                    <TableHead>Fine</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canManage ? 8 : 7}
                        className="py-8 text-center"
                      >
                        No issues or returns recorded.
                        {canManage && " Use Issue Book to start one."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTransactions.map((txn) => {
                      const status = txnStatus(txn);
                      return (
                        <TableRow key={txn.id}>
                          <TableCell>
                            <span className="font-medium text-slate-900">
                              {txn.library_books?.title || "—"}
                            </span>
                          </TableCell>
                          <TableCell>
                            {txn.library_members?.membership_no || "—"}
                          </TableCell>
                          <TableCell>{txn.issue_date || "—"}</TableCell>
                          <TableCell>{txn.due_date || "—"}</TableCell>
                          <TableCell>{txn.return_date || "—"}</TableCell>
                          <TableCell>
                            ₹{Number(txn.fine_amount || 0).toFixed(2)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                status === "returned"
                                  ? "success"
                                  : status === "overdue"
                                    ? "danger"
                                    : status === "lost"
                                      ? "warning"
                                      : "info"
                              }
                            >
                              {status}
                            </Badge>
                          </TableCell>
                          {canManage && (
                            <TableCell>
                              {status === "returned" || status === "lost" ? (
                                <span className="text-xs text-slate-400">—</span>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openReturn(txn)}
                                >
                                  <Undo2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                  Return
                                </Button>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={bookModal}
        onClose={() => setBookModal(false)}
        title={bookEditing ? "Edit Book" : "Add Book"}
        description="Catalog details and copy availability."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setBookModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveBook} disabled={saving}>
              {saving ? "Saving…" : bookEditing ? "Save Changes" : "Add Book"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Title"
            value={bookForm.title}
            onChange={(e) =>
              setBookForm({ ...bookForm, title: e.target.value })
            }
            className="sm:col-span-2"
            required
          />
          <Input
            label="Author"
            value={bookForm.author}
            onChange={(e) =>
              setBookForm({ ...bookForm, author: e.target.value })
            }
          />
          <Input
            label="Publisher"
            value={bookForm.publisher}
            onChange={(e) =>
              setBookForm({ ...bookForm, publisher: e.target.value })
            }
          />
          <Input
            label="ISBN"
            value={bookForm.isbn}
            onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
          />
          <Input
            label="Accession number"
            value={bookForm.accession_no}
            onChange={(e) =>
              setBookForm({ ...bookForm, accession_no: e.target.value })
            }
          />
          <Input
            label="Category"
            value={bookForm.category}
            onChange={(e) =>
              setBookForm({ ...bookForm, category: e.target.value })
            }
          />
          <Input
            label="Location / shelf"
            value={bookForm.location}
            onChange={(e) =>
              setBookForm({ ...bookForm, location: e.target.value })
            }
          />
          <Input
            label="Total copies"
            type="number"
            min={1}
            value={bookForm.total_copies}
            onChange={(e) => {
              const total = e.target.value;
              setBookForm((prev) => ({
                ...prev,
                total_copies: total,
                available_copies: bookEditing ? prev.available_copies : total,
              }));
            }}
            required
          />
          <Input
            label="Available copies"
            type="number"
            min={0}
            value={bookForm.available_copies}
            onChange={(e) =>
              setBookForm({ ...bookForm, available_copies: e.target.value })
            }
            required
          />
          <Select
            label="Status"
            value={String(bookForm.is_active)}
            onChange={(e) =>
              setBookForm({ ...bookForm, is_active: e.target.value === "true" })
            }
            className="sm:col-span-2"
          >
            <option value="true">Active — can be issued</option>
            <option value="false">Inactive — hidden from issuing</option>
          </Select>
        </div>
      </Modal>

      <Modal
        isOpen={memberModal}
        onClose={() => setMemberModal(false)}
        title={memberEditing ? "Edit Member" : "Add Member"}
        description="Create a library membership for a student or staff member."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setMemberModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={saveMember} disabled={saving}>
              {saving
                ? "Saving…"
                : memberEditing
                  ? "Save Changes"
                  : "Add Member"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Member type"
            value={memberForm.member_type}
            onChange={(e) =>
              setMemberForm({ ...memberForm, member_type: e.target.value })
            }
          >
            <option value="student">Student</option>
            <option value="staff">Staff</option>
          </Select>
          <Input
            label="Membership number"
            value={memberForm.membership_no}
            onChange={(e) =>
              setMemberForm({ ...memberForm, membership_no: e.target.value })
            }
            helper="Must be unique. Selecting a student below prefills their enrollment number."
            required
          />
          <Select
            label="Linked student (optional)"
            value={memberForm.linked_student_id}
            onChange={(e) => handleLinkedStudent(e.target.value)}
            className="sm:col-span-2"
            helper="Linking lets that student see their own issues. Leave blank for record-only memberships."
          >
            <option value="">No linked student</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {studentName(student)} ({student.enrollment_no})
                {student.user_id ? "" : " — no login"}
              </option>
            ))}
          </Select>
          <Input
            label="Membership date"
            type="date"
            value={memberForm.membership_date}
            onChange={(e) =>
              setMemberForm({ ...memberForm, membership_date: e.target.value })
            }
          />
          <Input
            label="Expiry date"
            type="date"
            value={memberForm.expiry_date}
            onChange={(e) =>
              setMemberForm({ ...memberForm, expiry_date: e.target.value })
            }
          />
          <Select
            label="Status"
            value={String(memberForm.is_active)}
            onChange={(e) =>
              setMemberForm({
                ...memberForm,
                is_active: e.target.value === "true",
              })
            }
            className="sm:col-span-2"
          >
            <option value="true">Active — can borrow</option>
            <option value="false">Inactive — cannot borrow</option>
          </Select>
        </div>
      </Modal>

      <Modal
        isOpen={issueModal}
        onClose={() => setIssueModal(false)}
        title="Issue Book"
        description="Only active members and books with available copies can be issued."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIssueModal(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={issueBook} disabled={saving}>
              {saving ? "Issuing…" : "Issue Book"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Book"
            value={issueForm.book_id}
            onChange={(e) =>
              setIssueForm({ ...issueForm, book_id: e.target.value })
            }
            className="sm:col-span-2"
            helper={
              availableBooks.length === 0
                ? "No copies are currently available. Add books or return an issue first."
                : undefined
            }
            required
          >
            <option value="">Select a book…</option>
            {availableBooks.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title} — {book.available_copies} available
              </option>
            ))}
          </Select>
          <Select
            label="Member"
            value={issueForm.member_id}
            onChange={(e) =>
              setIssueForm({ ...issueForm, member_id: e.target.value })
            }
            className="sm:col-span-2"
            helper={
              activeMembers.length === 0
                ? "No active members. Add a member first."
                : undefined
            }
            required
          >
            <option value="">Select a member…</option>
            {activeMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.membership_no} — {member.member_type}
                {studentName(linkedStudent(member.user_id))
                  ? ` · ${studentName(linkedStudent(member.user_id))}`
                  : ""}
              </option>
            ))}
          </Select>
          <Input
            label="Due date"
            type="date"
            min={todayStr()}
            value={issueForm.due_date}
            onChange={(e) =>
              setIssueForm({ ...issueForm, due_date: e.target.value })
            }
            className="sm:col-span-2"
            required
          />
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(returnTxn)}
        onClose={() => setReturnTxn(null)}
        title="Return Book"
        description="Confirm the return and settle any fine."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setReturnTxn(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={returnBook} disabled={saving}>
              {saving ? "Returning…" : "Confirm Return"}
            </Button>
          </>
        }
      >
        {returnTxn && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Book</span>
                <span className="text-right font-medium text-slate-900">
                  {returnTxn.library_books?.title || "—"}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-slate-500">Member</span>
                <span className="text-right font-medium text-slate-900">
                  {returnTxn.library_members?.membership_no || "—"}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-slate-500">Due date</span>
                <span className="text-right font-medium text-slate-900">
                  {returnTxn.due_date || "—"}
                </span>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <span className="text-slate-500">Days overdue</span>
                <span className="text-right font-medium text-slate-900">
                  {daysOverdue(returnTxn.due_date)}
                </span>
              </div>
            </div>
            <Input
              label="Fine amount (₹)"
              type="number"
              min={0}
              step="0.01"
              value={returnFine}
              onChange={(e) => setReturnFine(e.target.value)}
              helper={`Suggested at ₹${FINE_PER_DAY}/day. Leave 0 for no fine.`}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Library;
