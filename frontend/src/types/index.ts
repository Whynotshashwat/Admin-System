export type Role =
  | "board"
  | "principal"
  | "vice_principal"
  | "dean"
  | "registrar"
  | "hod"
  | "teacher"
  | "exam_controller"
  | "accounts_officer"
  | "cashier"
  | "librarian"
  | "admin_staff"
  | "system_admin"
  | "student"
  | "parent"
  | "alumni";

export type UserStatus = "active" | "inactive" | "suspended" | "terminated";

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  role?: Role;
  status?: UserStatus;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
  created_by?: string;
  terminated_at?: string;
  termination_reason?: string;
  terminated_by?: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface PaginationParams {
  page?: number;
  page_size?: number;
  search?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
