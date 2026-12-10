export type Role = "learner" | "mentor";

export type Session = {
  title: string;
  objective: string;
  activity: string;
  homework: string;
};

export type Course = {
  id: string;
  letter: string;
  title: string;
  category: string;
  desc: string;
  overview: string;
  detail: string;
  level: string;
  price: string;
  mentor: string;
  meetLink: string;
  requirements: string[];
  references: string[];
  materialName: string | null;
  materialUrl: string | null;
  source: "seed" | "uploaded";
  sessions: Session[];
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt?: string;
};

export type StoredUser = User & { passwordHash: string };

export type UserState = {
  enrolled: string[];
  progress: Record<string, number>;
};

export type CourseDraft = {
  title: string;
  category: string;
  level: string;
  desc: string;
  overview: string;
  mentor: string;
  meetLink: string;
  requirements: string[];
  references: string[];
  materialName?: string | null;
  materialUrl?: string | null;
  sessionTitles: string[];
};

export interface Store {
  listCourses(): Promise<Course[]>;
  getCourse(id: string): Promise<Course | null>;
  createCourse(course: Course): Promise<Course>;
  updateMeet(id: string, link: string): Promise<Course | null>;
  deleteCourse(id: string): Promise<boolean>;

  createUser(name: string, email: string, passwordHash: string, role: Role): Promise<User>;
  getUser(id: string): Promise<User | null>;
  getCredentials(email: string): Promise<StoredUser | null>;
  emailExists(email: string): Promise<boolean>;
  countUsers(): Promise<number>;
  setPassword(userId: string, passwordHash: string): Promise<void>;
  saveReset(userId: string, tokenHash: string, expiresAt: string): Promise<void>;
  consumeReset(tokenHash: string): Promise<string | null>;

  hits(bucket: string, windowMs: number): Promise<number>;
  recordHit(bucket: string, windowMs: number): Promise<number>;
  clearHits(bucket: string): Promise<void>;

  getState(userId: string): Promise<UserState>;
  enroll(userId: string, courseId: string): Promise<void>;
  unenroll(userId: string, courseId: string): Promise<void>;
  setProgress(userId: string, courseId: string, completed: number): Promise<void>;
}

export interface FileStore {
  save(filename: string, data: ArrayBuffer, contentType: string): Promise<{ name: string; url: string }>;
}
