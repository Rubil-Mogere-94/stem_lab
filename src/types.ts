export type Page =
  | "home"
  | "courses"
  | "detail"
  | "labs"
  | "paths"
  | "dashboard"
  | "guidelines"
  | "instructor";

export type Role = "learner" | "instructor";

export type ToastKind = "ok" | "err";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt?: string;
};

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
  detail: string;
  overview: string;
  level: string;
  price: string;
  instructor: string;
  meetLink: string;
  requirements?: string[];
  references?: string[];
  materialName?: string;
  materialUrl?: string;
  sessions: Session[];
  source: "seed" | "instructor";
};

export type CourseDraft = {
  title: string;
  category: string;
  level: string;
  desc: string;
  overview: string;
  instructor: string;
  meetLink: string;
  requirements: string[];
  references: string[];
  materialName?: string;
  materialUrl?: string;
  sessionTitles: string[];
};

export type AppApi = {
  role: Role;
  user: User;
  logout: () => void;
  page: Page;
  go: (page: Page) => void;
  courses: Course[];
  enrolled: string[];
  progress: Record<string, number>;
  homeworkDone: string[];
  query: string;
  setQuery: (query: string) => void;
  filter: string;
  setFilter: (filter: string) => void;
  selectedCourse: Course;
  openCourse: (course: Course) => void;
  toast: (text: string, kind?: ToastKind) => void;
  isEnrolled: (id: string) => boolean;
  enroll: (id: string) => void;
  unenroll: (id: string) => void;
  completedCount: (course: Course) => number;
  progressPct: (course: Course) => number;
  toggleSession: (course: Course, index: number) => void;
  joinMeet: (course: Course) => void;
  copyMeet: (course: Course) => void;
  toggleHomework: (key: string) => void;
  publishCourse: (draft: CourseDraft) => void;
  updateMeet: (id: string, link: string) => boolean;
  deleteCourse: (id: string) => void;
};
