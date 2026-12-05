// API client for the College Management System.
// Backend and frontend are deployed separately. All requests go to VITE_API_URL.
// Authorization uses Bearer JWT access tokens stored in memory + localStorage.

const API_BASE = import.meta.env.VITE_API_URL || "/api";

class ApiErrorClass extends Error {
  status: number;
  data: any;

  constructor(status: number, message: string, data: any) {
    super(message);
    this.status = status;
    this.data = data;
    this.name = "ApiError";
  }
}

async function request<T>(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };

  const token = localStorage.getItem("access_token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = String(input).startsWith("http")
    ? String(input)
    : `${API_BASE}${String(input)}`;

  const res = await fetch(url, { ...init, headers });

  // Handle non-JSON error responses gracefully
  let body: any = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      body = await res.json();
    } catch {
      body = { detail: res.statusText };
    }
  } else {
    body = { detail: res.statusText };
  }

  if (!res.ok) {
    const err: ApiErrorClass = new ApiErrorClass(
      res.status,
      (body?.detail || `Request failed with status ${res.status}`),
      body
    );
    throw err;
  }

  return body as T;
}

export const api = {
  get: <T>(path: string, headers?: Record<string, string>) =>
    request<T>(path, { method: "GET", headers }),

  post: <T>(path: string, body: any, headers?: Record<string, string>) =>
    request<T>(path, {
      method: "POST",
      body: JSON.stringify(body),
      headers,
    }),

  put: <T>(path: string, body: any, headers?: Record<string, string>) =>
    request<T>(path, {
      method: "PUT",
      body: JSON.stringify(body),
      headers,
    }),

  delete: <T>(path: string, headers?: Record<string, string>) =>
    request<T>(path, { method: "DELETE", headers }),
};

export { ApiErrorClass };

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem("access_token", token);
  } else {
    localStorage.removeItem("access_token");
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem("access_token");
}
