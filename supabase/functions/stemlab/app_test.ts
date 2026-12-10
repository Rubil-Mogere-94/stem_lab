import { createHandler } from "./app.ts";
import type { Mail, MailMessage } from "./mail.ts";
import type { Course, Role, Store, StoredUser, UserState } from "./types.ts";

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

class MemoryStore implements Store {
  courses: Course[] = [];
  users: StoredUser[] = [];
  states = new Map<string, UserState>();

  async listCourses() {
    return this.courses;
  }
  async getCourse(id: string) {
    return this.courses.find((course) => course.id === id) ?? null;
  }
  async createCourse(course: Course) {
    this.courses = [course, ...this.courses];
    return course;
  }
  async updateMeet(id: string, link: string) {
    const course = await this.getCourse(id);
    if (!course) return null;
    course.meetLink = link;
    return course;
  }
  async deleteCourse(id: string) {
    if (!(await this.getCourse(id))) return false;
    this.courses = this.courses.filter((course) => course.id !== id);
    return true;
  }
  async createUser(name: string, email: string, passwordHash: string, role: Role) {
    const user: StoredUser = { id: `user-${this.users.length + 1}`, name, email, role, passwordHash };
    this.users.push(user);
    return { id: user.id, name, email, role };
  }
  async getUser(id: string) {
    const user = this.users.find((item) => item.id === id);
    return user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
  }
  async getCredentials(email: string) {
    return this.users.find((user) => user.email === email) ?? null;
  }
  async emailExists(email: string) {
    return this.users.some((user) => user.email === email);
  }
  async countUsers() {
    return this.users.length;
  }
  async setPassword(userId: string, passwordHash: string) {
    const user = this.users.find((item) => item.id === userId);
    if (user) user.passwordHash = passwordHash;
  }
  resets = new Map<string, { userId: string; expiresAt: string; used: boolean }>();
  async saveReset(userId: string, tokenHash: string, expiresAt: string) {
    for (const [hash, item] of this.resets) if (item.userId === userId) this.resets.delete(hash);
    this.resets.set(tokenHash, { userId, expiresAt, used: false });
  }
  async consumeReset(tokenHash: string) {
    const item = this.resets.get(tokenHash);
    if (!item || item.used || Date.parse(item.expiresAt) < Date.now()) return null;
    item.used = true;
    return item.userId;
  }
  limits = new Map<string, { hits: number; started: number }>();
  async hits(bucket: string, windowMs: number) {
    const item = this.limits.get(bucket);
    if (!item) return 0;
    return Date.now() - item.started > windowMs ? 0 : item.hits;
  }
  async recordHit(bucket: string, windowMs: number) {
    const current = await this.hits(bucket, windowMs);
    if (current === 0) {
      this.limits.set(bucket, { hits: 1, started: Date.now() });
      return 1;
    }
    this.limits.set(bucket, { hits: current + 1, started: this.limits.get(bucket)!.started });
    return current + 1;
  }
  async clearHits(bucket: string) {
    this.limits.delete(bucket);
  }
  async getState(userId: string) {
    return this.states.get(userId) ?? { enrolled: [], progress: {} };
  }
  async enroll(userId: string, courseId: string) {
    const state = await this.getState(userId);
    this.states.set(userId, { ...state, enrolled: [...new Set([...state.enrolled, courseId])] });
  }
  async unenroll(userId: string, courseId: string) {
    const state = await this.getState(userId);
    this.states.set(userId, { ...state, enrolled: state.enrolled.filter((id) => id !== courseId) });
  }
  async setProgress(userId: string, courseId: string, completed: number) {
    const state = await this.getState(userId);
    this.states.set(userId, { ...state, progress: { ...state.progress, [courseId]: completed } });
  }
}

const BASE = "https://demo.supabase.co/functions/v1/stemlab";
const APP_URL = "https://stem-lab-rouge.vercel.app";

class MemoryMail implements Mail {
  sent: MailMessage[] = [];
  async send(message: MailMessage) {
    this.sent.push(message);
    return true;
  }
}

function makeApp() {
  const store = new MemoryStore();
  const mail = new MemoryMail();
  const handler = createHandler({
    store,
    files: { save: async (name) => ({ name, url: `https://files.example/${name}` }) },
    secret: "test-secret-that-is-long-enough-for-hmac",
    inviteCode: "MENTOR-TEST",
    allowedOrigins: ["*"],
    storageKind: "memory",
    mail,
    appUrl: APP_URL,
  });
  return { store, handler, mail };
}

function resetToken(mail: MemoryMail): string {
  const text = mail.sent[0]?.text ?? "";
  const match = text.match(/\/reset\?token=([a-z0-9]+)/i);
  return match ? match[1] : "";
}

function call(handler: (request: Request) => Promise<Response>, path: string, init: RequestInit = {}, token?: string) {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" || init.body === undefined) {
    headers.set("content-type", "application/json");
  }
  if (token) headers.set("authorization", `Bearer ${token}`);
  return handler(new Request(`${BASE}${path}`, { ...init, headers }));
}

async function register(handler: (request: Request) => Promise<Response>, email: string, role: Role) {
  const response = await call(handler, "/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: role === "mentor" ? "Test Mentor" : "Test Learner",
      email,
      password: "password-123",
      inviteCode: role === "mentor" ? "MENTOR-TEST" : "",
    }),
  });
  const body = await response.json();
  return { status: response.status, body };
}

Deno.test("learner can sign up and cannot publish", async () => {
  const { handler } = makeApp();
  const { status, body } = await register(handler, "learner@example.com", "learner");
  assert(status === 201, `register learner returned ${status}`);
  assert(body.user.role === "learner", "learner role is wrong");

  const publish = await call(handler, "/api/courses", {
    method: "POST",
    body: JSON.stringify({ title: "Blocked Course", desc: "Learners cannot publish.", overview: "x".repeat(40), mentor: "Someone" }),
  }, body.token);
  assert(publish.status === 403, `learner publish returned ${publish.status}`);
});

Deno.test("mentor code is required", async () => {
  const { handler } = makeApp();
  const wrong = await call(handler, "/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: "Bad Mentor", email: "bad@example.com", password: "password-123", inviteCode: "NOPE" }),
  });
  assert(wrong.status === 403, `wrong code returned ${wrong.status}`);

  const good = await register(handler, "mentor@example.com", "mentor");
  assert(good.status === 201, `mentor register returned ${good.status}`);
  assert(good.body.user.role === "mentor", "mentor role is wrong");
});

Deno.test("mentor publishes a course, learner enrolls and makes progress", async () => {
  const { handler } = makeApp();
  const mentor = await register(handler, "mentor@example.com", "mentor");
  const learner = await register(handler, "learner@example.com", "learner");

  const created = await call(handler, "/api/courses", {
    method: "POST",
    body: JSON.stringify({
      title: "Water and Light",
      category: "Science",
      level: "Beginner",
      desc: "Test water and light at home.",
      overview: "Learners test water and light with simple tools and explain what they find.",
      mentor: "Test Mentor",
      meetLink: "https://meet.google.com/abc-defg-hij",
      requirements: ["A smartphone"],
      references: ["Test source"],
      sessionTitles: ["First look", "Measure it"],
    }),
  }, mentor.body.token);
  assert(created.status === 201, `mentor publish returned ${created.status}`);
  const course = await created.json();
  assert(course.sessions.length === 2, "sessions were not built");
  assert(course.source === "uploaded", "source should be uploaded");

  const enrolled = await call(handler, "/api/me/enrollments", {
    method: "POST",
    body: JSON.stringify({ courseId: course.id }),
  }, learner.body.token);
  assert(enrolled.status === 201, `enroll returned ${enrolled.status}`);

  const progress = await call(handler, `/api/me/progress/${course.id}`, {
    method: "PUT",
    body: JSON.stringify({ completed: 1 }),
  }, learner.body.token);
  assert(progress.status === 200, `progress returned ${progress.status}`);

  const state = await call(handler, "/api/me/state", {}, learner.body.token);
  const stateBody = await state.json();
  assert(stateBody.enrolled.includes(course.id), "enrollment missing");
  assert(stateBody.progress[course.id] === 1, "progress missing");
});

Deno.test("publishing checks fields and Meet links", async () => {
  const { handler } = makeApp();
  const mentor = await register(handler, "mentor@example.com", "mentor");

  const short = await call(handler, "/api/courses", {
    method: "POST",
    body: JSON.stringify({ title: "Tiny", desc: "short", overview: "short", mentor: "M" }),
  }, mentor.body.token);
  assert(short.status === 422, `short draft returned ${short.status}`);

  const created = await call(handler, "/api/courses", {
    method: "POST",
    body: JSON.stringify({
      title: "Sound Lab",
      category: "Science",
      desc: "Hear sound with simple tools.",
      overview: "Learners test how sound moves through air, water and solid objects at home.",
      mentor: "Test Mentor",
    }),
  }, mentor.body.token);
  const course = await created.json();

  const badMeet = await call(handler, `/api/courses/${course.id}/meet`, {
    method: "PATCH",
    body: JSON.stringify({ meetLink: "https://zoom.us/j/1" }),
  }, mentor.body.token);
  assert(badMeet.status === 422, `bad meet returned ${badMeet.status}`);

  const goodMeet = await call(handler, `/api/courses/${course.id}/meet`, {
    method: "PATCH",
    body: JSON.stringify({ meetLink: "https://meet.google.com/xyz-abcd-efg" }),
  }, mentor.body.token);
  assert(goodMeet.status === 200, `good meet returned ${goodMeet.status}`);

  const deleted = await call(handler, `/api/courses/${course.id}`, { method: "DELETE" }, mentor.body.token);
  assert(deleted.status === 200, `delete returned ${deleted.status}`);
});

Deno.test("only a mentor can upload course material", async () => {
  const { handler } = makeApp();
  const mentor = await register(handler, "mentor@example.com", "mentor");
  const learner = await register(handler, "learner@example.com", "learner");

  const payload = new FormData();
  payload.set("file", new File(["hello"], "notes.txt", { type: "text/plain" }));

  const denied = await call(handler, "/api/materials", { method: "POST", body: payload }, learner.body.token);
  assert(denied.status === 403, `learner upload returned ${denied.status}`);

  const allowed = await call(handler, "/api/materials", { method: "POST", body: payload }, mentor.body.token);
  assert(allowed.status === 201, `mentor upload returned ${allowed.status}`);
});

Deno.test("login rejects a wrong password and accepts the right one", async () => {
  const { handler } = makeApp();
  await register(handler, "learner@example.com", "learner");

  const wrong = await call(handler, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com", password: "not-the-password" }),
  });
  assert(wrong.status === 401, `wrong password returned ${wrong.status}`);

  const right = await call(handler, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com", password: "password-123" }),
  });
  assert(right.status === 200, `login returned ${right.status}`);
  const body = await right.json();

  const me = await call(handler, "/api/auth/me", {}, body.token);
  assert(me.status === 200, `me returned ${me.status}`);

  const anonymous = await call(handler, "/api/courses", {
    method: "POST",
    body: JSON.stringify({ title: "No Token Course", desc: "No token here at all.", overview: "x".repeat(40), mentor: "Nobody" }),
  });
  assert(anonymous.status === 401, `anonymous publish returned ${anonymous.status}`);
});

Deno.test("forgot sends a link and reset changes the password", async () => {
  const { handler, mail } = makeApp();
  await register(handler, "learner@example.com", "learner");

  const forgot = await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com" }),
  });
  assert(forgot.status === 200, `forgot returned ${forgot.status}`);
  assert(mail.sent.length === 1, "no reset email was sent");
  assert(mail.sent[0].to === "learner@example.com", "email went to the wrong address");

  const token = resetToken(mail);
  assert(token.length > 20, "the link has no token");
  assert(mail.sent[0].text.includes(`${APP_URL}/reset?token=`), "the link points at the wrong site");

  const reset = await call(handler, "/api/auth/reset", {
    method: "POST",
    body: JSON.stringify({ token, password: "new-password-456" }),
  });
  assert(reset.status === 200, `reset returned ${reset.status}`);

  const oldLogin = await call(handler, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com", password: "password-123" }),
  });
  assert(oldLogin.status === 401, `old password still works: ${oldLogin.status}`);

  const newLogin = await call(handler, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com", password: "new-password-456" }),
  });
  assert(newLogin.status === 200, `new password rejected: ${newLogin.status}`);
});

Deno.test("a reset link works only one time", async () => {
  const { handler, mail } = makeApp();
  await register(handler, "learner@example.com", "learner");
  await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com" }),
  });
  const token = resetToken(mail);

  const first = await call(handler, "/api/auth/reset", {
    method: "POST",
    body: JSON.stringify({ token, password: "first-password" }),
  });
  assert(first.status === 200, `first reset returned ${first.status}`);

  const second = await call(handler, "/api/auth/reset", {
    method: "POST",
    body: JSON.stringify({ token, password: "second-password" }),
  });
  assert(second.status === 400, `reused link returned ${second.status}`);

  const unknown = await call(handler, "/api/auth/reset", {
    method: "POST",
    body: JSON.stringify({ token: "a".repeat(64), password: "second-password" }),
  });
  assert(unknown.status === 400, `made up link returned ${unknown.status}`);
});

Deno.test("forgot answers the same for an unknown email and sends nothing", async () => {
  const { handler, mail } = makeApp();
  const response = await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "nobody@example.com" }),
  });
  assert(response.status === 200, `unknown email returned ${response.status}`);
  assert(mail.sent.length === 0, "an email was sent to an unknown address");

  const bad = await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "not-an-email" }),
  });
  assert(bad.status === 422, `bad email returned ${bad.status}`);
});

Deno.test("forgot stops after too many reset emails for one address", async () => {
  const { handler, mail } = makeApp();
  await register(handler, "learner@example.com", "learner");

  for (let index = 0; index < 3; index += 1) {
    const response = await call(handler, "/api/auth/forgot", {
      method: "POST",
      body: JSON.stringify({ email: "learner@example.com" }),
    });
    assert(response.status === 200, `reset request ${index} returned ${response.status}`);
  }
  assert(mail.sent.length === 3, `expected 3 emails, got ${mail.sent.length}`);

  const blocked = await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com" }),
  });
  assert(blocked.status === 429, `the fourth reset request returned ${blocked.status}`);
  assert(mail.sent.length === 3, "an email was sent after the limit");

  const other = await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "other@example.com" }),
  });
  assert(other.status === 200, `another address was blocked: ${other.status}`);
});

Deno.test("forgot stops after too many reset emails from one network", async () => {
  const { handler } = makeApp();
  const headers = { "x-forwarded-for": "203.0.113.7" };
  let last = 0;
  for (let index = 0; index < 11; index += 1) {
    const response = await call(handler, "/api/auth/forgot", {
      method: "POST",
      headers,
      body: JSON.stringify({ email: `person${index}@example.com` }),
    });
    last = response.status;
    if (index < 10) assert(last === 200, `request ${index} returned ${last}`);
  }
  assert(last === 429, `the eleventh request returned ${last}`);
});

Deno.test("login stops after too many wrong passwords", async () => {
  const { handler } = makeApp();
  await register(handler, "learner@example.com", "learner");

  for (let index = 0; index < 8; index += 1) {
    const wrong = await call(handler, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "learner@example.com", password: `wrong-${index}` }),
    });
    assert(wrong.status === 401, `wrong try ${index} returned ${wrong.status}`);
  }

  const blocked = await call(handler, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com", password: "password-123" }),
  });
  assert(blocked.status === 429, `the right password was not blocked: ${blocked.status}`);
});

Deno.test("a good login clears the wrong password count", async () => {
  const { handler } = makeApp();
  await register(handler, "learner@example.com", "learner");

  for (let index = 0; index < 3; index += 1) {
    await call(handler, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "learner@example.com", password: "wrong-one" }),
    });
  }
  const good = await call(handler, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com", password: "password-123" }),
  });
  assert(good.status === 200, `good login returned ${good.status}`);

  for (let index = 0; index < 5; index += 1) {
    const wrong = await call(handler, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "learner@example.com", password: "wrong-two" }),
    });
    assert(wrong.status === 401, `try ${index} after the good login returned ${wrong.status}`);
  }
});

Deno.test("register stops after too many accounts from one network", async () => {
  const { handler } = makeApp();
  const headers = { "x-forwarded-for": "203.0.113.9" };
  let last = 0;
  for (let index = 0; index < 11; index += 1) {
    const response = await call(handler, "/api/auth/register", {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: `Learner ${index}`,
        email: `learner${index}@example.com`,
        password: "password-123",
      }),
    });
    last = response.status;
    if (index < 10) assert(last === 201, `account ${index} returned ${last}`);
  }
  assert(last === 429, `the eleventh account returned ${last}`);
});

Deno.test("reset refuses a short password", async () => {
  const { handler, mail } = makeApp();
  await register(handler, "learner@example.com", "learner");
  await call(handler, "/api/auth/forgot", {
    method: "POST",
    body: JSON.stringify({ email: "learner@example.com" }),
  });
  const token = resetToken(mail);

  const short = await call(handler, "/api/auth/reset", {
    method: "POST",
    body: JSON.stringify({ token, password: "short" }),
  });
  assert(short.status === 422, `short password returned ${short.status}`);

  const good = await call(handler, "/api/auth/reset", {
    method: "POST",
    body: JSON.stringify({ token, password: "long-enough-pass" }),
  });
  assert(good.status === 200, `the link stopped working after a short try: ${good.status}`);
});
