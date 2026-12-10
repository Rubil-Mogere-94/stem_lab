import { useEffect, useState } from "react";
import { navItems, seedCourses } from "./data";
import { api as backendApi, apiEnabled, setAuthToken, type AuthResult, type User } from "./lib/api";
import { demoUser } from "./lib/users";
import { filterCourses, isMeetLink, load, save } from "./lib/store";
import type { AppApi, Course, CourseDraft, Page, Role, Session, ToastKind } from "./types";
import AuthPage from "./pages/AuthPage";
import HomePage from "./pages/HomePage";
import CoursesPage from "./pages/CoursesPage";
import CourseDetailPage from "./pages/CourseDetailPage";
import LabsPage from "./pages/LabsPage";
import PathsPage from "./pages/PathsPage";
import DashboardPage from "./pages/DashboardPage";
import GuidelinesPage from "./pages/GuidelinesPage";
import MentorPage from "./pages/MentorPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

const KEYS = {
  courses: "stemlab.courses",
  enrolled: "stemlab.enrolled",
  progress: "stemlab.progress",
  homework: "stemlab.homework",
  token: "stemlab.token",
};

const defaultTitles = ["Getting started", "Core ideas", "Practice", "Show your work"];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(apiEnabled);
  const [page, setPage] = useState<Page>("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [courses, setCourses] = useState<Course[]>(() => load<Course[]>(KEYS.courses, seedCourses));
  const [enrolled, setEnrolled] = useState<string[]>(() => load<string[]>(KEYS.enrolled, []));
  const [progress, setProgress] = useState<Record<string, number>>(() => load<Record<string, number>>(KEYS.progress, {}));
  const [homeworkDone, setHomeworkDone] = useState<string[]>(() => load<string[]>(KEYS.homework, []));
  const [selectedCourseId, setSelectedCourseId] = useState("tech");
  // The password reset link looks like /reset?token=...
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [toastState, setToastState] = useState<{ text: string; kind: ToastKind; id: number } | null>(null);

  useEffect(() => save(KEYS.courses, courses), [courses]);
  useEffect(() => save(KEYS.enrolled, enrolled), [enrolled]);
  useEffect(() => save(KEYS.progress, progress), [progress]);
  useEffect(() => save(KEYS.homework, homeworkDone), [homeworkDone]);

  useEffect(() => {
    if (!toastState) return;
    const timer = window.setTimeout(() => setToastState(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastState]);

  const toast = (text: string, kind: ToastKind = "ok") => setToastState({ text, kind, id: Date.now() });

  // Restore a saved login when the page opens.
  useEffect(() => {
    if (!apiEnabled) return;
    const savedToken = load<string>(KEYS.token, "");
    if (!savedToken) {
      setBooting(false);
      return;
    }
    setAuthToken(savedToken);
    backendApi
      .me()
      .then((me) => setUser(me))
      .catch(() => {
        setAuthToken(null);
        save(KEYS.token, "");
      })
      .finally(() => setBooting(false));
  }, []);

  // Load the catalogue and this account's state from the API.
  useEffect(() => {
    if (!apiEnabled || !user) return;
    let alive = true;
    Promise.all([backendApi.getCourses(), backendApi.getState()])
      .then(([remoteCourses, state]) => {
        if (!alive) return;
        if (remoteCourses.length) setCourses(remoteCourses);
        setEnrolled(state.enrolled);
        setProgress(state.progress);
      })
      .catch((error: Error) => {
        if (alive) toast(error.message || "The backend did not answer.", "err");
      });
    return () => {
      alive = false;
    };
  }, [user]);

  const handleAuth = (result: AuthResult) => {
    save(KEYS.token, result.token);
    setAuthToken(result.token);
    setUser(result.user);
    setPage("home");
    toast(`Welcome, ${result.user.name}.`);
  };

  const logout = () => {
    setAuthToken(null);
    save(KEYS.token, "");
    setUser(null);
    setPage("home");
    toast("You logged out.");
  };

  const go = (next: Page) => {
    setPage(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const openCourse = (course: Course) => {
    setSelectedCourseId(course.id);
    go("detail");
  };

  const isEnrolled = (id: string) => enrolled.includes(id);
  const completedCount = (course: Course) => Math.min(progress[course.id] ?? 0, course.sessions.length);
  const progressPct = (course: Course) =>
    course.sessions.length ? Math.round((completedCount(course) / course.sessions.length) * 100) : 0;

  const enroll = (id: string) => {
    if (enrolled.includes(id)) return;
    setEnrolled([...enrolled, id]);
    setProgress({ ...progress, [id]: progress[id] ?? 0 });
    toast("Enrolled. Your first session is ready.");
    if (apiEnabled) backendApi.enroll(id).catch((error: Error) => toast(error.message, "err"));
  };

  const unenroll = (id: string) => {
    setEnrolled(enrolled.filter((item) => item !== id));
    toast("You left the course. Your notes are still saved.");
    if (apiEnabled) backendApi.unenroll(id).catch((error: Error) => toast(error.message, "err"));
  };

  const toggleSession = (course: Course, index: number) => {
    if (!isEnrolled(course.id)) {
      toast("Enroll first to track your sessions.", "err");
      return;
    }
    const current = completedCount(course);
    const next = current > index ? index : index + 1;
    setProgress({ ...progress, [course.id]: next });
    toast(next > index ? "Session marked complete." : "Session marked as not complete.");
    if (apiEnabled) backendApi.setProgress(course.id, next).catch((error: Error) => toast(error.message, "err"));
  };

  const joinMeet = (course: Course) => {
    if (!isMeetLink(course.meetLink)) {
      toast("This course has no valid Google Meet link yet. A technical mentor can add one.", "err");
      return;
    }
    window.open(course.meetLink, "_blank", "noopener,noreferrer");
    toast("Opening the Google Meet room…");
  };

  const copyMeet = async (course: Course) => {
    if (!isMeetLink(course.meetLink)) {
      toast("No Google Meet link to copy yet.", "err");
      return;
    }
    try {
      await navigator.clipboard.writeText(course.meetLink);
      toast("Google Meet link copied.");
    } catch {
      toast("Could not copy. Select the link and copy it yourself.", "err");
    }
  };

  const toggleHomework = (key: string) => {
    const done = homeworkDone.includes(key);
    setHomeworkDone(done ? homeworkDone.filter((item) => item !== key) : [...homeworkDone, key]);
    toast(done ? "Homework opened again." : "Homework marked done. +35 XP");
  };

  const publishCourse = (draft: CourseDraft) => {
    if (apiEnabled) {
      backendApi
        .createCourse(draft)
        .then((course) => {
          setCourses([course, ...courses]);
          setSelectedCourseId(course.id);
          toast(isMeetLink(course.meetLink) ? "Course published with a live Meet link." : "Course published. Add a Meet link when you have it.");
        })
        .catch((error: Error) => toast(error.message || "The backend did not save the course.", "err"));
      return;
    }
    const titles = draft.sessionTitles.length
      ? draft.sessionTitles
      : defaultTitles.map((title, index) => `Session ${index + 1}: ${title}`);
    const sessions: Session[] = titles.map((title, index) => {
      const fullTitle = /^session\s*\d+/i.test(title) ? title : `Session ${index + 1}: ${title}`;
      const focus = fullTitle.replace(/^session\s*\d+\s*:?\s*/i, "").toLowerCase() || "the topic";
      return {
        title: fullTitle,
        objective: `Explain ${focus} in plain language.`,
        activity: `Try ${focus} on your own device and save what you find.`,
        homework: `Write three sentences about ${focus}.`,
      };
    });
    const course: Course = {
      id: `course-${Date.now()}`,
      letter: (draft.title.trim()[0] ?? "S").toUpperCase(),
      title: draft.title,
      category: draft.category,
      desc: draft.desc,
      detail: `${draft.level} • ${sessions.length} sessions • $0`,
      overview: draft.overview,
      level: draft.level,
      price: "$0",
      mentor: draft.mentor,
      meetLink: draft.meetLink,
      requirements: draft.requirements.length ? draft.requirements : ["A smartphone and an internet connection"],
      references: draft.references,
      materialName: draft.materialName,
      materialUrl: draft.materialUrl,
      sessions,
      source: "uploaded",
    };
    setCourses([course, ...courses]);
    setSelectedCourseId(course.id);
    toast("Course published in demo mode.");
  };

  const updateMeet = (id: string, link: string): boolean => {
    if (!isMeetLink(link)) return false;
    setCourses(courses.map((course) => (course.id === id ? { ...course, meetLink: link } : course)));
    if (apiEnabled) backendApi.updateMeet(id, link).catch((error: Error) => toast(error.message, "err"));
    return true;
  };

  const deleteCourse = (id: string) => {
    if (courses.length <= 1) {
      toast("Keep at least one course in the catalogue.", "err");
      return;
    }
    const remaining = courses.filter((course) => course.id !== id);
    setCourses(remaining);
    if (selectedCourseId === id) setSelectedCourseId(remaining[0].id);
    toast("Course deleted from the catalogue.");
    if (apiEnabled) backendApi.deleteCourse(id).catch((error: Error) => toast(error.message, "err"));
  };

  if (resetToken) {
    return <ResetPasswordPage token={resetToken} />;
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F0F7FF]">
        <p className="text-sm font-extrabold text-[#0369A1]">Loading STEMLAB…</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuth={handleAuth} onDemo={() => setUser(demoUser)} />;
  }

  const role: Role = user.role;
  const initials = user.name.trim().charAt(0).toUpperCase() || "A";

  const api: AppApi = {
    role,
    user,
    logout,
    page,
    go,
    courses,
    enrolled,
    progress,
    homeworkDone,
    query,
    setQuery,
    filter,
    setFilter,
    selectedCourse,
    openCourse,
    toast,
    isEnrolled,
    enroll,
    unenroll,
    completedCount,
    progressPct,
    toggleSession,
    joinMeet,
    copyMeet,
    toggleHomework,
    publishCourse,
    updateMeet,
    deleteCourse,
  };

  const searchCount = filterCourses(courses, "All", query).length;
  const visibleNav = navItems.filter((item) => item.id !== "mentor" || role === "mentor");

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <button onClick={() => go("home")} className="text-[22px] font-black tracking-tight text-[#0F172A]">STEMLAB<span className="text-[#0EA5E9]">.</span></button>
        <button onClick={() => setSidebarOpen(false)} className="rounded-full border border-[#DCEEFF] px-2.5 py-1 text-sm font-bold lg:hidden" aria-label="Close menu">×</button>
      </div>

      <div className="mx-4 mb-4 rounded-2xl border border-[#DCEEFF] bg-[#F0F7FF] px-3 py-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#0369A1]">Signed in as</p>
        <p className="mt-0.5 truncate text-sm font-extrabold text-[#0F172A]">{user.name}</p>
        <p className="text-xs font-semibold text-[#475569]">{role === "mentor" ? "Technical mentor" : "Learner"} account</p>
      </div>

      <nav className="px-3" aria-label="Main navigation">
        <div className="space-y-1">
          {visibleNav.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => go(item.id)}
                aria-current={active ? "page" : undefined}
                className="sidebar-link flex w-full items-center gap-3 rounded-r-xl rounded-l-[2px] px-3 py-2.5 text-left text-[15px]"
                style={active ? { background: "#E0F2FE", borderLeft: "3px solid #0EA5E9", fontWeight: 800, color: "#0369A1" } : { borderLeft: "3px solid transparent", fontWeight: 600, color: "#334155" }}
              >
                <span aria-hidden="true" className="w-5 text-center text-base">{item.icon}</span>
                {item.label}
                {active && <span className="ml-auto text-[#0EA5E9]" aria-hidden="true">•</span>}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="mx-4 mt-5 rounded-2xl border border-[#DCEEFF] bg-[#F0F7FF] p-4">
        <p className="text-[13px] font-extrabold leading-snug text-[#0369A1]">JOI – STEM Team</p>
        <p className="mt-1 text-[13px] leading-snug text-[#475569]">STEM for All • Free tools only</p>
        <button onClick={() => go("guidelines")} className="mt-3 text-[13px] font-bold text-[#0369A1] underline underline-offset-4">Read guidelines →</button>
      </div>

      <div className="mt-auto border-t border-[#DCEEFF] p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0EA5E9] text-sm font-black text-white">{initials}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-[#0F172A]">{user.name}</p>
            <p className="text-xs font-semibold text-[#475569]">{role === "mentor" ? "Technical mentor" : "Learner"}</p>
          </div>
          <button onClick={() => go("dashboard")} className="ml-auto rounded-full border border-[#DCEEFF] px-2.5 py-1 text-xs font-bold text-[#0369A1]">View</button>
        </div>
        <button onClick={logout} className="mt-3 w-full rounded-full border border-[#DCEEFF] py-2 text-xs font-bold text-[#475569]">Log out</button>
      </div>
    </div>
  );

  return (
    <div data-safe-area-inset-root className="min-h-screen overflow-x-clip bg-[#F0F7FF] text-[#0F172A]" style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)" }}>
      {sidebarOpen && <button aria-label="Close menu" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" />}

      <aside className={`fixed inset-y-0 left-0 z-40 w-[260px] overflow-y-auto bg-white shadow-xl transition-transform duration-200 lg:translate-x-0 lg:border-r lg:border-[#DCEEFF] lg:shadow-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`} aria-label="Sidebar">
        {sidebarContent}
      </aside>

      <div className="lg:ml-[260px]">
        <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-4 sm:px-10 sm:pt-6">
          <header data-safe-area-sticky-top className="sticky z-20 -mx-1 mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[#DCEEFF] bg-white/95 px-3 py-3 shadow-sm backdrop-blur sm:px-4" style={{ top: "var(--safe-area-inset-top)" }}>
            <button onClick={() => setSidebarOpen(true)} className="rounded-full border border-[#DCEEFF] px-3 py-2 text-sm font-bold lg:hidden" aria-label="Open menu">☰ Menu</button>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#DCEEFF] bg-[#F0F7FF] px-4 py-2.5">
              <button onClick={() => go("courses")} aria-label="Search courses" className="text-base">🔍</button>
              <label className="min-w-0 flex-1">
                <span className="sr-only">Search courses</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setFilter("All");
                      go("courses");
                    }
                  }}
                  placeholder="Search courses..."
                  className="w-full min-w-0 bg-transparent text-sm font-medium outline-none placeholder:text-slate-400"
                />
              </label>
              {query && <button onClick={() => { setQuery(""); toast("Search cleared."); }} className="shrink-0 text-xs font-bold text-[#0369A1]">Clear</button>}
            </div>
            {role === "mentor" && (
              <button onClick={() => go("mentor")} className="rounded-full border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-2 text-xs font-extrabold text-[#0369A1]">Mentor tools</button>
            )}
            <button onClick={() => go("dashboard")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0EA5E9] text-sm font-black text-white" aria-label={`Open dashboard for ${user.name}`}>{initials}</button>
          </header>

          {query.trim() && (
            <p className="mb-5 rounded-xl border border-[#DCEEFF] bg-white px-4 py-2.5 text-sm text-[#475569]">
              Showing <strong className="text-[#0F172A]">{searchCount}</strong> course{searchCount === 1 ? "" : "s"} for “<span className="[overflow-wrap:anywhere]">{query.trim()}</span>” · <button onClick={() => go("courses")} className="font-bold text-[#0369A1] underline">View in Courses</button>
            </p>
          )}

          <main>
            {page === "home" && <HomePage app={api} />}
            {page === "courses" && <CoursesPage app={api} />}
            {page === "detail" && <CourseDetailPage app={api} />}
            {page === "labs" && <LabsPage app={api} />}
            {page === "paths" && <PathsPage app={api} />}
            {page === "dashboard" && <DashboardPage app={api} />}
            {page === "guidelines" && <GuidelinesPage app={api} />}
            {page === "mentor" && (
              role === "mentor" ? (
                <MentorPage app={api} />
              ) : (
                <section aria-label="Technical mentors only" className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
                  <p className="text-xs font-extrabold tracking-[0.18em] text-[#0EA5E9]">TECHNICAL MENTORS ONLY</p>
                  <h2 className="font-serif-premium mt-3 text-3xl font-bold">Your account is a learner account</h2>
                  <p className="mt-3 max-w-[560px] leading-relaxed text-[#475569]">Course upload and Google Meet links need an approved technical mentor account. Ask the JOI team for the technical mentor code, then create a new account.</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button onClick={() => go("guidelines")} className="rounded-full bg-black px-5 py-2.5 text-sm font-bold text-white">Read the guidelines →</button>
                    <button onClick={logout} className="rounded-full border border-[#DCEEFF] px-5 py-2.5 text-sm font-bold text-[#0369A1]">Log out and use the code</button>
                  </div>
                </section>
              )
            )}
          </main>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCEEFF] pt-5 text-sm font-bold text-[#475569]">
            <span>STEMLAB • STEM for All</span>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={() => go("guidelines")} className="underline underline-offset-4">Guidelines</button>
              <span className="text-xs font-semibold">© 2026 JOI STEM Team</span>
            </div>
          </footer>
        </div>
      </div>

      {toastState && (
        <div role="status" aria-live="polite" className={`toast-in fixed bottom-5 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-full px-5 py-3 text-sm font-bold text-white shadow-xl ${toastState.kind === "err" ? "bg-[#B91C1C]" : "bg-[#0F172A]"}`}>
          <span className="[overflow-wrap:anywhere]">{toastState.text}</span>
          <button onClick={() => setToastState(null)} aria-label="Dismiss message" className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-xs">×</button>
        </div>
      )}
    </div>
  );
}
