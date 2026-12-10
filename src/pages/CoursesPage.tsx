import { filterCourses } from "../lib/store";
import type { AppApi } from "../types";

export default function CoursesPage({ app }: { app: AppApi }) {
  const filters = ["All", ...Array.from(new Set(app.courses.map((c) => c.category)))];
  const visible = filterCourses(app.courses, app.filter, app.query);

  return (
    <section aria-label="Courses">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h2 className="font-serif-premium text-[clamp(2rem,5vw,42px)] font-bold leading-none">Courses</h2><p className="mt-3 text-[#475569]">STEM for all — start from zero.</p></div>
        <span className="rounded-full border border-[#DCEEFF] bg-white px-3 py-1.5 text-xs font-bold text-[#0369A1]">{visible.length} of {app.courses.length} courses</span>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter courses">
        {filters.map((f) => (
          <button key={f} onClick={() => app.setFilter(f)} aria-pressed={app.filter === f} className={`rounded-full px-4 py-2 text-sm font-bold ${app.filter === f ? "bg-black text-white" : "border border-[#DCEEFF] bg-white text-[#334155]"}`}>{f}</button>
        ))}
      </div>

      {app.role === "instructor" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BAE6FD] bg-[#E0F2FE] px-4 py-3">
          <p className="text-sm font-bold text-[#0369A1]">Instructor mode: publish a new course and add its Google Meet link.</p>
          <button onClick={() => app.go("instructor")} className="rounded-full bg-black px-4 py-2 text-xs font-bold text-white">Upload a course →</button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-[#DCEEFF] bg-white p-6 text-[#475569]">No courses match that search and filter. <button onClick={() => { app.setQuery(""); app.setFilter("All"); }} className="font-bold text-[#0369A1] underline">Clear filters</button></p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => (
            <article key={c.id} className="flex flex-col overflow-hidden rounded-[20px] border border-[#DCEEFF] bg-white shadow-sm">
              <button onClick={() => app.openCourse(c)} className="flex h-[132px] items-center justify-center bg-gradient-to-br from-[#E0F2FE] via-[#F0F7FF] to-[#BAE6FD] text-left" aria-label={`Open ${c.title}`}>
                <span className="font-serif-premium text-[64px] font-bold leading-none text-[#0369A1]">{c.letter}</span>
              </button>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-extrabold tracking-wide text-[#0EA5E9]">{c.category.toUpperCase()}</p>
                  {c.source === "instructor" && <span className="rounded-full bg-[#F0F7FF] px-2 py-0.5 text-[10px] font-extrabold text-[#0369A1]">NEW</span>}
                </div>
                <h3 className="mt-1.5 text-[18px] font-extrabold leading-snug [overflow-wrap:anywhere]">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">{c.desc}</p>
                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between gap-2 border-t border-[#DCEEFF] pt-4 text-[13px]"><span className="font-semibold text-[#475569]">{c.level} • {c.sessions.length} sessions • {c.price}</span><span className="font-black">{c.price}</span></div>
                  <button onClick={() => app.openCourse(c)} className="mt-3 w-full rounded-full border border-[#DCEEFF] py-2.5 text-sm font-bold text-[#0369A1]">View course →</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
