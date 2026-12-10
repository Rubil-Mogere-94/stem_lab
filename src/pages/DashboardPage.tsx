import { badges, homeworkItems } from "../data";
import type { AppApi } from "../types";

export default function DashboardPage({ app }: { app: AppApi }) {
  const myCourses = app.courses.filter((c) => app.isEnrolled(c.id));
  const completed = myCourses.reduce((sum, c) => sum + app.completedCount(c), 0);
  const avg = myCourses.length
    ? Math.round(myCourses.reduce((sum, c) => sum + app.progressPct(c), 0) / myCourses.length)
    : 0;
  const nextCourse = myCourses.filter((c) => app.completedCount(c) < c.sessions.length)[0] ?? myCourses[0];
  const nextSession = nextCourse ? nextCourse.sessions[Math.min(app.completedCount(nextCourse), nextCourse.sessions.length - 1)] : null;

  return (
    <section aria-label="Dashboard">
      <h2 className="font-serif-premium text-[clamp(2rem,5vw,42px)] font-bold leading-tight">Good morning, Alex</h2>
      <p className="mt-3 text-[#475569]">Your next step is ready when you are.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Progress", value: `${avg}%`, sub: myCourses.length ? "Across your courses" : "Enroll to start" },
          { label: "Sessions done", value: String(completed), sub: "Marked complete" },
          { label: "XP", value: String(completed * 35), sub: "Earned from labs" },
        ].map((k) => (
          <div key={k.label} className="rounded-[20px] border border-[#DCEEFF] bg-white p-5 shadow-sm"><p className="text-xs font-extrabold tracking-wide text-[#475569]">{k.label.toUpperCase()}</p><p className="font-serif-premium mt-2 text-[34px] font-bold leading-none">{k.value}</p><p className="mt-2 text-sm text-[#475569]">{k.sub}</p></div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <article className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
          <h3 className="font-serif-premium text-xl font-bold">Next step</h3>
          {nextCourse && nextSession ? (
            <>
              <p className="mt-2 leading-relaxed text-[#475569]">{nextCourse.title} — {nextSession.title}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={() => app.openCourse(nextCourse)} className="rounded-full bg-black px-5 py-2.5 text-sm font-bold text-white">Continue learning →</button>
                <button onClick={() => app.joinMeet(nextCourse)} className="rounded-full border border-[#DCEEFF] px-5 py-2.5 text-sm font-bold text-[#0369A1]">Join live class</button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 leading-relaxed text-[#475569]">You have no active course yet. Pick one free course and start today.</p>
              <button onClick={() => app.go("courses")} className="mt-4 rounded-full bg-black px-5 py-2.5 text-sm font-bold text-white">Browse courses →</button>
            </>
          )}
        </article>

        <article className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
          <h3 className="font-serif-premium text-xl font-bold">Homework due</h3>
          <ul className="mt-3 space-y-3">
            {homeworkItems.map((h) => {
              const isDone = app.homeworkDone.includes(h.key);
              return (
                <li key={h.key} className="flex items-start justify-between gap-3">
                  <span className={`text-sm leading-relaxed ${isDone ? "text-[#94A3B8] line-through" : ""}`}><strong>{h.course}:</strong> {h.text}</span>
                  <button onClick={() => app.toggleHomework(h.key)} aria-pressed={isDone} className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${isDone ? "bg-[#E0F2FE] text-[#0369A1]" : "bg-[#F0F7FF] text-[#0369A1]"}`}>
                    {isDone ? "Done ✓" : h.due}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs font-semibold text-[#475569]">Select a due date to mark it done.</p>
        </article>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
          <h3 className="font-serif-premium text-xl font-bold">Badges</h3>
          <div className="mt-4 flex flex-wrap gap-3">
            {badges.map((b) => (
              <button key={b} onClick={() => app.toast(`Badge: ${b} — earned from labs.`)} className="flex items-center gap-2 rounded-full border border-[#DCEEFF] bg-[#F0F7FF] px-4 py-2 text-sm font-bold"><span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0EA5E9] text-xs text-white">★</span>{b}</button>
            ))}
          </div>
        </div>

        <div className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
          <h3 className="font-serif-premium text-xl font-bold">Live classes</h3>
          {myCourses.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">No classes yet. Enroll in a course to see its Google Meet room.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {myCourses.slice(0, 3).map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0F7FF] px-3 py-2.5">
                  <span className="min-w-0 text-sm font-bold [overflow-wrap:anywhere]">{c.title}</span>
                  <button onClick={() => app.joinMeet(c)} className="rounded-full bg-black px-3 py-1.5 text-xs font-bold text-white">Join</button>
                </li>
              ))}
            </ul>
          )}
          {app.role === "instructor" && (
            <button onClick={() => app.go("instructor")} className="mt-4 w-full rounded-full border border-[#DCEEFF] py-2.5 text-sm font-bold text-[#0369A1]">Manage courses and Meet links →</button>
          )}
        </div>
      </div>
    </section>
  );
}
