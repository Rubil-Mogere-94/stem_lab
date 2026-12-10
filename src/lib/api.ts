import type { Course, CourseDraft, User } from "../types";

export type { User };

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

/** True when VITE_API_URL is set. Without it the app runs in demo mode with no accounts. */
export const apiEnabled = Boolean(BASE);

export type AuthResult = { token: string; user: User };
export type UserState = { enrolled: string[]; progress: Record<string, number> };

let authToken = "";

export function setAuthToken(token: string | null): void {
  authToken = token ?? "";
}

export function resolveUrl(url: string | undefined): string {
  if (!url) return "";
  return /^https?:/i.test(url) ? url : `${BASE}${url}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new Error("The backend is not reachable. Check VITE_API_URL.");
  }
  if (!response.ok) {
    let message = `Backend error ${response.status}.`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) message = body.detail[0].msg;
    } catch {
      /* Keep the status message. */
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  register: (name: string, email: string, password: string, inviteCode: string) =>
    request<AuthResult>("/api/auth/register", json("POST", { name, email, password, inviteCode })),
  login: (email: string, password: string) => request<AuthResult>("/api/auth/login", json("POST", { email, password })),
  me: () => request<User>("/api/auth/me"),
  forgotPassword: (email: string) =>
    request<{ sent: boolean; message: string }>("/api/auth/forgot", json("POST", { email })),
  resetPassword: (token: string, password: string) =>
    request<{ reset: boolean }>("/api/auth/reset", json("POST", { token, password })),

  getCourses: () => request<Course[]>("/api/courses"),
  getState: () => request<UserState>("/api/me/state"),

  createCourse: (draft: CourseDraft) => request<Course>("/api/courses", json("POST", draft)),
  updateMeet: (courseId: string, meetLink: string) =>
    request<Course>(`/api/courses/${encodeURIComponent(courseId)}/meet`, json("PATCH", { meetLink })),
  deleteCourse: (courseId: string) =>
    request<{ deleted: boolean }>(`/api/courses/${encodeURIComponent(courseId)}`, { method: "DELETE" }),

  enroll: (courseId: string) => request("/api/me/enrollments", json("POST", { courseId })),
  unenroll: (courseId: string) =>
    request(`/api/me/enrollments/${encodeURIComponent(courseId)}`, { method: "DELETE" }),
  setProgress: (courseId: string, completed: number) =>
    request(`/api/me/progress/${encodeURIComponent(courseId)}`, json("PUT", { completed })),

  uploadMaterial: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<{ name: string; url: string }>("/api/materials", { method: "POST", body });
  },
};
