import { hashPassword, sha256Hex, signToken, verifyPassword, verifyToken } from "./auth.ts";
import { buildCourse, isMeetLink, readDraft } from "./courses.ts";
import type { Mail } from "./mail.ts";
import type { FileStore, Role, Store, User } from "./types.ts";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
const MAX_UPLOAD = 8 * 1024 * 1024;
const RESET_TTL_MS = 30 * 60 * 1000;

// Simple limits for a short time window. Counters live in the database.
const QUARTER_HOUR_MS = 15 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const LOGIN_EMAIL_MAX = 8;
const LOGIN_IP_MAX = 25;
const REGISTER_IP_MAX = 10;
const FORGOT_EMAIL_MAX = 3;
const FORGOT_IP_MAX = 10;
const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".txt"];

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type AppDeps = {
  store: Store;
  files: FileStore;
  secret: string;
  inviteCode?: string;
  allowedOrigins?: string[];
  storageKind?: string;
  tokenTtlSeconds?: number;
  mail?: Mail;
  appUrl?: string;
};

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

function corsHeaders(origin: string, allowed?: string[]): Record<string, string> {
  const list = (allowed ?? []).filter(Boolean);
  const allowOrigin = list.length === 0 || list.includes("*")
    ? "*"
    : list.includes(origin)
      ? origin
      : list[0];
  return {
    "access-control-allow-origin": allowOrigin,
    "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "authorization,apikey,content-type,x-client-info",
    vary: "origin",
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0].trim();
  return first || (request.headers.get("cf-connecting-ip") ?? "").trim();
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") throw new HttpError(400, "Send a JSON body.");
  return body as Record<string, unknown>;
}

async function optionalUser(request: Request, deps: AppDeps): Promise<User | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const payload = await verifyToken(header.slice(7).trim(), deps.secret);
  if (!payload) return null;
  return deps.store.getUser(payload.sub);
}

async function requireUser(request: Request, deps: AppDeps): Promise<User> {
  const user = await optionalUser(request, deps);
  if (!user) throw new HttpError(401, "Log in first.");
  return user;
}

async function requireMentor(request: Request, deps: AppDeps): Promise<User> {
  const user = await requireUser(request, deps);
  if (user.role !== "mentor") throw new HttpError(403, "Approved technical mentors only.");
  return user;
}

export function createHandler(deps: AppDeps) {
  return async function handle(request: Request): Promise<Response> {
    const cors = corsHeaders(request.headers.get("origin") ?? "", deps.allowedOrigins);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    try {
      return await route(request, deps, cors);
    } catch (error) {
      if (error instanceof HttpError) return json({ detail: error.message }, error.status, cors);
      console.error("Unhandled error", error);
      return json({ detail: "Server error. Try again." }, 500, cors);
    }
  };
}

async function route(request: Request, deps: AppDeps, cors: Record<string, string>): Promise<Response> {
  const method = request.method.toUpperCase();
  const rawPath = new URL(request.url).pathname;
  const apiIndex = rawPath.indexOf("/api/");
  const path = ((apiIndex >= 0 ? rawPath.slice(apiIndex) : rawPath).replace(/\/+$/, "") || "/");
  const token = (user: User) =>
    signToken(user, deps.secret, deps.tokenTtlSeconds ?? 60 * 60 * 24 * 7);

  if (method === "GET" && (path === "/" || path === "/api")) {
    return json({ service: "STEMLAB API", health: "/api/health" }, 200, cors);
  }

  if (method === "GET" && path === "/api/health") {
    return json({ status: "ok", storage: deps.storageKind ?? "unknown" }, 200, cors);
  }

  if (method === "POST" && path === "/api/auth/register") {
    const body = await readBody(request);
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const invite = String(body.inviteCode ?? "").trim();

    const ip = clientIp(request);
    if (ip) {
      const count = await deps.store.recordHit(`register-ip:${ip}`, HOUR_MS);
      if (count > REGISTER_IP_MAX) {
        throw new HttpError(429, "Too many new accounts from this network. Try again later.");
      }
    }

    if (name.length < 2) throw new HttpError(422, "Add your name.");
    if (!EMAIL_RE.test(email)) throw new HttpError(422, "Add a valid email address.");
    if (password.length < 8) throw new HttpError(422, "Use a password with at least 8 characters.");
    if (await deps.store.emailExists(email)) {
      throw new HttpError(409, "This email already has an account. Log in instead.");
    }

    let role: Role = "learner";
    if (invite) {
      if (!deps.inviteCode || !sameSecret(invite, deps.inviteCode)) {
        throw new HttpError(403, "That technical mentor code is not valid.");
      }
      role = "mentor";
    }

    const user = await deps.store.createUser(name, email, await hashPassword(password), role);
    return json({ token: await token(user), user }, 201, cors);
  }

  if (method === "POST" && path === "/api/auth/login") {
    const body = await readBody(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const ip = clientIp(request);
    const emailKey = `login-email:${email}`;
    const ipKey = `login-ip:${ip}`;
    if (await deps.store.hits(emailKey, QUARTER_HOUR_MS) >= LOGIN_EMAIL_MAX) {
      throw new HttpError(429, "Too many wrong passwords. Wait 15 minutes or reset your password.");
    }
    if (ip && (await deps.store.hits(ipKey, QUARTER_HOUR_MS) >= LOGIN_IP_MAX)) {
      throw new HttpError(429, "Too many tries from this network. Wait 15 minutes.");
    }

    const stored = await deps.store.getCredentials(email);
    if (!stored || !(await verifyPassword(password, stored.passwordHash))) {
      await deps.store.recordHit(emailKey, QUARTER_HOUR_MS);
      if (ip) await deps.store.recordHit(ipKey, QUARTER_HOUR_MS);
      throw new HttpError(401, "Wrong email or password.");
    }
    await deps.store.clearHits(emailKey);
    const user: User = {
      id: stored.id,
      name: stored.name,
      email: stored.email,
      role: stored.role,
      createdAt: stored.createdAt,
    };
    return json({ token: await token(user), user }, 200, cors);
  }

  if (method === "POST" && path === "/api/auth/forgot") {
    const body = await readBody(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError(422, "Add a valid email address.");

    // Stop loops that would fill one inbox with reset emails.
    const ip = clientIp(request);
    const emailKey = `forgot-email:${email}`;
    const ipKey = `forgot-ip:${ip}`;
    if (await deps.store.hits(emailKey, QUARTER_HOUR_MS) >= FORGOT_EMAIL_MAX) {
      throw new HttpError(429, "Too many reset emails. Wait 15 minutes and try again.");
    }
    if (ip && (await deps.store.hits(ipKey, QUARTER_HOUR_MS) >= FORGOT_IP_MAX)) {
      throw new HttpError(429, "Too many reset emails from this network. Wait 15 minutes.");
    }
    await deps.store.recordHit(emailKey, QUARTER_HOUR_MS);
    if (ip) await deps.store.recordHit(ipKey, QUARTER_HOUR_MS);

    // The answer is always the same, so nobody can test which emails have an account.
    const reply = { sent: true, message: "If that email has an account, we sent a reset link." };
    const stored = await deps.store.getCredentials(email);
    if (!stored || !deps.mail) return json(reply, 200, cors);

    const rawToken = `${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
    await deps.store.saveReset(stored.id, await sha256Hex(rawToken), new Date(Date.now() + RESET_TTL_MS).toISOString());

    const link = `${baseUrl(deps)}/reset?token=${rawToken}`;
    const sent = await deps.mail.send({
      to: stored.email,
      subject: "Reset your STEMLAB password",
      text: `Hello ${stored.name},\n\nUse this link to set a new STEMLAB password:\n${link}\n\nThe link works once and ends in 30 minutes. If you did not ask for it, ignore this email.\n`,
      html: `<p>Hello ${escapeHtml(stored.name)},</p><p>Use this link to set a new STEMLAB password:</p><p><a href="${link}">Set a new password</a></p><p>The link works once and ends in 30 minutes. If you did not ask for it, ignore this email.</p>`,
    });
    if (!sent) console.warn("The reset email was not sent.");
    return json(reply, 200, cors);
  }

  if (method === "POST" && path === "/api/auth/reset") {
    const body = await readBody(request);
    const rawToken = String(body.token ?? "").trim();
    const password = String(body.password ?? "");
    if (!rawToken) throw new HttpError(400, "Open the link from your email again.");
    if (password.length < 8) throw new HttpError(422, "Use a password with at least 8 characters.");

    const userId = await deps.store.consumeReset(await sha256Hex(rawToken));
    if (!userId) throw new HttpError(400, "This link is not valid or it ended. Ask for a new one.");
    await deps.store.setPassword(userId, await hashPassword(password));
    return json({ reset: true }, 200, cors);
  }

  if (method === "GET" && path === "/api/auth/me") {
    return json(await requireUser(request, deps), 200, cors);
  }

  if (method === "GET" && path === "/api/courses") {
    return json(await deps.store.listCourses(), 200, cors);
  }

  if (method === "POST" && path === "/api/courses") {
    const user = await requireMentor(request, deps);
    const check = readDraft(await readBody(request));
    if (!check.ok) throw new HttpError(422, check.error);
    const course = buildCourse(check.draft, `course-${crypto.randomUUID().slice(0, 10)}`);
    course.mentor = course.mentor || user.name;
    return json(await deps.store.createCourse(course), 201, cors);
  }

  const courseIdMatch = path.match(/^\/api\/courses\/([^/]+)$/);
  if (courseIdMatch) {
    const courseId = decodeURIComponent(courseIdMatch[1]);
    if (method === "GET") {
      const course = await deps.store.getCourse(courseId);
      if (!course) throw new HttpError(404, "Course not found.");
      return json(course, 200, cors);
    }
    if (method === "DELETE") {
      await requireMentor(request, deps);
      const deleted = await deps.store.deleteCourse(courseId);
      if (!deleted) throw new HttpError(404, "Course not found.");
      return json({ deleted: true }, 200, cors);
    }
  }

  const meetMatch = path.match(/^\/api\/courses\/([^/]+)\/meet$/);
  if (meetMatch && method === "PATCH") {
    await requireMentor(request, deps);
    const body = await readBody(request);
    const meetLink = String(body.meetLink ?? "").trim();
    if (!isMeetLink(meetLink)) {
      throw new HttpError(422, "Use a Google Meet link like https://meet.google.com/abc-defg-hij");
    }
    const course = await deps.store.updateMeet(decodeURIComponent(meetMatch[1]), meetLink);
    if (!course) throw new HttpError(404, "Course not found.");
    return json(course, 200, cors);
  }

  if (method === "GET" && path === "/api/me/state") {
    const user = await requireUser(request, deps);
    return json(await deps.store.getState(user.id), 200, cors);
  }

  if (method === "POST" && path === "/api/me/enrollments") {
    const user = await requireUser(request, deps);
    const body = await readBody(request);
    const courseId = String(body.courseId ?? "").trim();
    if (!courseId) throw new HttpError(422, "Choose a course.");
    if (!(await deps.store.getCourse(courseId))) throw new HttpError(404, "Course not found.");
    await deps.store.enroll(user.id, courseId);
    return json({ enrolled: true }, 201, cors);
  }

  const enrollMatch = path.match(/^\/api\/me\/enrollments\/([^/]+)$/);
  if (enrollMatch && method === "DELETE") {
    const user = await requireUser(request, deps);
    await deps.store.unenroll(user.id, decodeURIComponent(enrollMatch[1]));
    return json({ enrolled: false }, 200, cors);
  }

  const progressMatch = path.match(/^\/api\/me\/progress\/([^/]+)$/);
  if (progressMatch && method === "PUT") {
    const user = await requireUser(request, deps);
    const body = await readBody(request);
    const completed = Number(body.completed);
    if (!Number.isInteger(completed) || completed < 0 || completed > 20) {
      throw new HttpError(422, "Send a whole number of completed sessions.");
    }
    const courseId = decodeURIComponent(progressMatch[1]);
    if (!(await deps.store.getCourse(courseId))) throw new HttpError(404, "Course not found.");
    await deps.store.setProgress(user.id, courseId, completed);
    return json({ completed }, 200, cors);
  }

  if (method === "POST" && path === "/api/materials") {
    await requireMentor(request, deps);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new HttpError(422, "Attach a file.");
    const dot = file.name.lastIndexOf(".");
    const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      throw new HttpError(415, "Use a PDF, Word, PowerPoint or text file.");
    }
    if (file.size > MAX_UPLOAD) throw new HttpError(413, "The file is larger than 8 MB.");
    if (file.size === 0) throw new HttpError(400, "The file is empty.");
    const saved = await deps.files.save(file.name, await file.arrayBuffer(), file.type);
    return json(saved, 201, cors);
  }

  throw new HttpError(404, "Route not found.");
}

function baseUrl(deps: AppDeps): string {
  const fromEnv = (deps.appUrl ?? "").trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const origin = (deps.allowedOrigins ?? []).find((item) => item.startsWith("http"));
  return (origin ?? "").replace(/\/+$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function ensureBootstrapMentor(
  store: Store,
  email: string,
  password: string,
  name: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || password.length < 8) return;
  if (await store.emailExists(cleanEmail)) return;
  await store.createUser(name.trim() || "JOI Technical Mentor", cleanEmail, await hashPassword(password), "mentor");
}
