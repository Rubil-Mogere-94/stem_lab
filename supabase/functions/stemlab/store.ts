import { seedCourses } from "./seed.ts";
import { TursoClient, type ArgValue } from "./turso.ts";
import type { Course, Role, Store, StoredUser, User, UserState } from "./types.ts";

const SCHEMA = [
  `create table if not exists users (
    id text primary key,
    name text not null,
    email text not null unique,
    password_hash text not null,
    role text not null check (role in ('learner', 'mentor')),
    created_at text not null default current_timestamp
  )`,
  `create table if not exists courses (
    id text primary key,
    letter text not null,
    title text not null,
    category text not null,
    description text not null,
    overview text not null,
    detail text not null,
    level text not null,
    price text not null default '$0',
    mentor text not null,
    meet_link text not null default '',
    requirements text not null default '[]',
    reference_list text not null default '[]',
    material_name text,
    material_url text,
    source text not null default 'uploaded',
    created_at text not null default current_timestamp
  )`,
  `create table if not exists sessions (
    id integer primary key autoincrement,
    course_id text not null,
    position integer not null,
    title text not null,
    objective text not null default '',
    activity text not null default '',
    homework text not null default ''
  )`,
  `create table if not exists enrollments (
    user_id text not null,
    course_id text not null,
    created_at text not null default current_timestamp,
    primary key (user_id, course_id)
  )`,
  `create table if not exists rate_limits (
    bucket text primary key,
    hits integer not null default 0,
    window_started text not null
  )`,
  `create table if not exists password_resets (
    token_hash text primary key,
    user_id text not null,
    expires_at text not null,
    used integer not null default 0,
    created_at text not null default current_timestamp
  )`,
  `create table if not exists progress (
    user_id text not null,
    course_id text not null,
    completed integer not null default 0,
    updated_at text not null default current_timestamp,
    primary key (user_id, course_id)
  )`,
];

function parseList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function toCourse(row: Record<string, unknown>, sessions: Record<string, unknown>[]): Course {
  return {
    id: String(row.id),
    letter: String(row.letter),
    title: String(row.title),
    category: String(row.category),
    desc: String(row.description),
    overview: String(row.overview),
    detail: String(row.detail),
    level: String(row.level),
    price: String(row.price),
    mentor: String(row.mentor),
    meetLink: String(row.meet_link ?? ""),
    requirements: parseList(row.requirements),
    references: parseList(row.reference_list),
    materialName: row.material_name ? String(row.material_name) : null,
    materialUrl: row.material_url ? String(row.material_url) : null,
    source: row.source === "seed" ? "seed" : "uploaded",
    sessions: sessions
      .slice()
      .sort((a, b) => Number(a.position) - Number(b.position))
      .map((item) => ({
        title: String(item.title),
        objective: String(item.objective ?? ""),
        activity: String(item.activity ?? ""),
        homework: String(item.homework ?? ""),
      })),
  };
}

function toUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: row.role === "mentor" ? "mentor" : "learner",
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

export class TursoStore implements Store {
  #db: TursoClient;
  #ready: Promise<void> | null = null;

  constructor(url: string, token: string) {
    this.#db = new TursoClient(url, token);
  }

  #ensureReady(): Promise<void> {
    if (!this.#ready) {
      this.#ready = this.#init().catch((error) => {
        this.#ready = null;
        throw error;
      });
    }
    return this.#ready;
  }

  async #init(): Promise<void> {
    for (const statement of SCHEMA) await this.#db.execute(statement);
    const existing = await this.#db.execute("select id from courses limit 1");
    if (!existing.rows.length) {
      for (const course of seedCourses) await this.#insertCourse(course);
    }
  }

  async #insertCourse(course: Course): Promise<void> {
    await this.#db.execute(
      `insert into courses
       (id, letter, title, category, description, overview, detail, level, price,
        mentor, meet_link, requirements, reference_list, material_name, material_url, source)
       values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        course.id, course.letter, course.title, course.category, course.desc,
        course.overview, course.detail, course.level, course.price, course.mentor,
        course.meetLink, JSON.stringify(course.requirements), JSON.stringify(course.references),
        course.materialName, course.materialUrl, course.source,
      ]
    );
    for (const [index, item] of course.sessions.entries()) {
      await this.#db.execute(
        `insert into sessions (course_id, position, title, objective, activity, homework)
         values (?,?,?,?,?,?)`,
        [course.id, index, item.title, item.objective, item.activity, item.homework]
      );
    }
  }

  async listCourses(): Promise<Course[]> {
    await this.#ensureReady();
    const courses = await this.#db.execute("select * from courses order by created_at desc");
    const sessions = await this.#db.execute("select * from sessions");
    const grouped = new Map<string, Record<string, unknown>[]>();
    for (const session of sessions.rows) {
      const key = String(session.course_id);
      grouped.set(key, [...(grouped.get(key) ?? []), session]);
    }
    return courses.rows.map((row) => toCourse(row, grouped.get(String(row.id)) ?? []));
  }

  async getCourse(id: string): Promise<Course | null> {
    await this.#ensureReady();
    const course = await this.#db.execute("select * from courses where id = ? limit 1", [id]);
    if (!course.rows.length) return null;
    const sessions = await this.#db.execute("select * from sessions where course_id = ?", [id]);
    return toCourse(course.rows[0], sessions.rows);
  }

  async createCourse(course: Course): Promise<Course> {
    await this.#ensureReady();
    await this.#insertCourse(course);
    return (await this.getCourse(course.id))!;
  }

  async updateMeet(id: string, link: string): Promise<Course | null> {
    await this.#ensureReady();
    if (!(await this.getCourse(id))) return null;
    await this.#db.execute("update courses set meet_link = ? where id = ?", [link, id]);
    return this.getCourse(id);
  }

  async deleteCourse(id: string): Promise<boolean> {
    await this.#ensureReady();
    if (!(await this.getCourse(id))) return false;
    for (const table of ["sessions", "enrollments", "progress"]) {
      await this.#db.execute(`delete from ${table} where course_id = ?`, [id]);
    }
    await this.#db.execute("delete from courses where id = ?", [id]);
    return true;
  }

  async createUser(name: string, email: string, passwordHash: string, role: Role): Promise<User> {
    await this.#ensureReady();
    const id = `user-${crypto.randomUUID().slice(0, 12)}`;
    await this.#db.execute(
      "insert into users (id, name, email, password_hash, role) values (?,?,?,?,?)",
      [id, name, email, passwordHash, role]
    );
    return (await this.getUser(id))!;
  }

  async getUser(id: string): Promise<User | null> {
    await this.#ensureReady();
    const result = await this.#db.execute("select * from users where id = ? limit 1", [id]);
    return result.rows.length ? toUser(result.rows[0]) : null;
  }

  async getCredentials(email: string): Promise<StoredUser | null> {
    await this.#ensureReady();
    const result = await this.#db.execute("select * from users where email = ? limit 1", [email]);
    if (!result.rows.length) return null;
    const row = result.rows[0];
    return { ...toUser(row), passwordHash: String(row.password_hash) };
  }

  async emailExists(email: string): Promise<boolean> {
    await this.#ensureReady();
    const result = await this.#db.execute("select id from users where email = ? limit 1", [email]);
    return result.rows.length > 0;
  }

  async countUsers(): Promise<number> {
    await this.#ensureReady();
    const result = await this.#db.execute("select count(*) as total from users");
    return Number(result.rows[0]?.total ?? 0);
  }

  async setPassword(userId: string, passwordHash: string): Promise<void> {
    await this.#ensureReady();
    await this.#db.execute("update users set password_hash = ? where id = ?", [passwordHash, userId]);
  }

  async saveReset(userId: string, tokenHash: string, expiresAt: string): Promise<void> {
    await this.#ensureReady();
    // Only the newest link works.
    await this.#db.execute("delete from password_resets where user_id = ?", [userId]);
    await this.#db.execute(
      "insert into password_resets (token_hash, user_id, expires_at) values (?,?,?)",
      [tokenHash, userId, expiresAt]
    );
  }

  async consumeReset(tokenHash: string): Promise<string | null> {
    await this.#ensureReady();
    const result = await this.#db.execute(
      "select user_id, expires_at, used from password_resets where token_hash = ? limit 1",
      [tokenHash]
    );
    if (!result.rows.length) return null;
    const row = result.rows[0];
    if (Number(row.used) === 1) return null;
    if (Date.parse(String(row.expires_at)) < Date.now()) return null;
    await this.#db.execute("update password_resets set used = 1 where token_hash = ?", [tokenHash]);
    return String(row.user_id);
  }

  async hits(bucket: string, windowMs: number): Promise<number> {
    await this.#ensureReady();
    const result = await this.#db.execute(
      "select hits, window_started from rate_limits where bucket = ? limit 1",
      [bucket]
    );
    if (!result.rows.length) return 0;
    const row = result.rows[0];
    if (Date.now() - Date.parse(String(row.window_started)) > windowMs) return 0;
    return Number(row.hits ?? 0);
  }

  async recordHit(bucket: string, windowMs: number): Promise<number> {
    const current = await this.hits(bucket, windowMs);
    const started = new Date().toISOString();
    if (current === 0) {
      await this.#db.execute(
        `insert into rate_limits (bucket, hits, window_started) values (?,?,?)
         on conflict(bucket) do update set hits = 1, window_started = excluded.window_started`,
        [bucket, 1, started]
      );
      return 1;
    }
    await this.#db.execute("update rate_limits set hits = hits + 1 where bucket = ?", [bucket]);
    return current + 1;
  }

  async clearHits(bucket: string): Promise<void> {
    await this.#ensureReady();
    await this.#db.execute("delete from rate_limits where bucket = ?", [bucket]);
  }

  async getState(userId: string): Promise<UserState> {
    await this.#ensureReady();
    const enrolled = await this.#db.execute("select course_id from enrollments where user_id = ?", [userId]);
    const progress = await this.#db.execute("select course_id, completed from progress where user_id = ?", [userId]);
    return {
      enrolled: enrolled.rows.map((row) => String(row.course_id)),
      progress: Object.fromEntries(progress.rows.map((row) => [String(row.course_id), Number(row.completed)])),
    };
  }

  async enroll(userId: string, courseId: string): Promise<void> {
    await this.#ensureReady();
    await this.#db.execute("insert or ignore into enrollments (user_id, course_id) values (?,?)", [userId, courseId]);
  }

  async unenroll(userId: string, courseId: string): Promise<void> {
    await this.#ensureReady();
    await this.#db.execute("delete from enrollments where user_id = ? and course_id = ?", [userId, courseId]);
  }

  async setProgress(userId: string, courseId: string, completed: number): Promise<void> {
    await this.#ensureReady();
    await this.#db.execute(
      `insert into progress (user_id, course_id, completed) values (?,?,?)
       on conflict(user_id, course_id) do update set completed = excluded.completed,
       updated_at = current_timestamp`,
      [userId, courseId, completed] as ArgValue[]
    );
  }
}
