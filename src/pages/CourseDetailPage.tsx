import { useRef } from "react";
import { resolveUrl } from "../lib/api";
import { isMeetLink } from "../lib/store";
import type { AppApi } from "../types";

export default function CourseDetailPage({ app }: { app: AppApi }) {
  const course = app.selectedCourse;
  const enrolled = app.isEnrolled(course.id);
  const done = app.completedCount(course);
  const sessionsRef = useRef<HTMLDivElement>(null);

  const startCourse = () => {
    if (!enrolled) {
      app.enroll(course.id);
      return;
    }
    sessionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    app.toast(done >= course.sessions.length ? "You finished every session. Review your work." : `Next: ${course.sessions[done].title}`);
  };

  return (
    <section aria-label="Course Detail">
      <button onClick={() => app.go("courses")} className="text-sm font-bold text-[#0369A1]">← Courses</button>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[320px_1fr]">
        <aside className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm lg:sticky lg:top-24">
          <span className="rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-extrabold text-[#0369A1]">{course.category}</span>
          <h2 className="font-serif-premium mt-3 text-[30px] font-bold leading-tight [overflow-wrap:anywhere]">{course.title}</h2>
          <p className="mt-2 text-sm font-semibold text-[#475569]">{course.level} • {course.sessions.length} sessions • {course.price}</p>
          <p className="font-serif-premium mt-5 text-4xl font-bold">{course.price}</p>
          <button onClick={startCourse} className={`mt-4 w-full rounded-full py-3 text-sm font-bold text-white ${enrolled ? "bg-[#0EA5E9]" : "bg-black"}`}>
            {enrolled ? (done >= course.sessions.length ? "✓ Course complete — Review" : `✓ Enrolled — Continue Session ${done + 1}`) : "Enroll — Free"}
          </button>
          {enrolled && (
            <div className="mt-3 rounded-xl bg-[#F0F7FF] px-3 py-2 text-center text-xs font-bold text-[#0369A1]">
              You are enrolled in this course.
              <button onClick={() => { app.unenroll(course.id); app.go("courses"); }} className="ml-1 underline underline-offset-2">Leave course</button>
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-[#DCEEFF] bg-[#F0F7FF] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold tracking-wide text-[#0369A1]">LIVE CLASS</p>
              <span className={`h-2 w-2 rounded-full ${isMeetLink(course.meetLink) ? "bg-[#22C55E]" : "bg-[#94A3B8]"}`} aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-bold">{course.instructor}</p>
            <p className="mt-1 break-all text-[11px] leading-relaxed text-[#475569]">{isMeetLink(course.meetLink) ? course.meetLink : "No Google Meet link yet."}</p>
            <div className="mt-3 flex gap-2">
              <button onClick={() => app.joinMeet(course)} className="flex-1 rounded-full bg-black px-3 py-2 text-xs font-bold text-white">Join on Meet</button>
              <button onClick={() => app.copyMeet(course)} className="rounded-full border border-[#DCEEFF] bg-white px-3 py-2 text-xs font-bold text-[#0369A1]">Copy</button>
            </div>
            {app.role === "instructor" && (
              <button onClick={() => app.go("instructor")} className="mt-3 w-full text-xs font-bold text-[#0369A1] underline underline-offset-4">Edit the Meet link →</button>
            )}
          </div>

          {course.materialName && (
            <div className="mt-4 rounded-xl border border-[#DCEEFF] p-3">
              <p className="text-xs font-extrabold tracking-wide text-[#475569]">COURSE MATERIAL</p>
              <p className="mt-1 break-all text-sm font-semibold text-[#0369A1]">{course.materialName}</p>
              {course.materialUrl && (
                <a href={resolveUrl(course.materialUrl)} target="_blank" rel="noreferrer" className="mt-2 inline-block rounded-full border border-[#DCEEFF] bg-white px-3 py-1.5 text-xs font-bold text-[#0369A1]">Open material →</a>
              )}
            </div>
          )}

          <div className="mt-5 border-t border-[#DCEEFF] pt-4">
            <p className="text-xs font-extrabold tracking-wide text-[#475569]">WHAT YOU NEED</p>
            <ul className="mt-1.5 space-y-1 text-sm leading-relaxed">
              {(course.requirements?.length ? course.requirements : ["Free tools only."]).map((item) => (
                <li key={item} className="flex gap-2"><span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#0EA5E9]" /><span>{item}</span></li>
              ))}
            </ul>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">{["Beginner", `${course.sessions.length} sessions`].map((t) => <span key={t} className="rounded-full bg-[#F0F7FF] px-2.5 py-1 text-xs font-bold text-[#0369A1]">{t}</span>)}</div>
        </aside>

        <div className="min-w-0">
          <div className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm sm:p-7">
            <h3 className="font-serif-premium text-2xl font-bold">Overview</h3>
            <p className="mt-3 leading-relaxed text-[#475569]">{course.overview}</p>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-2" ref={sessionsRef}>
            <h3 className="font-serif-premium text-2xl font-bold">Session Breakdown</h3>
            <span className="rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0369A1]">{done}/{course.sessions.length} complete</span>
          </div>
          <div className="mt-4 space-y-4">
            {course.sessions.map((s, i) => {
              const complete = enrolled && done > i;
              return (
                <article key={`${s.title}-${i}`} className={`rounded-[20px] border bg-white p-5 shadow-sm sm:p-6 ${complete ? "border-[#0EA5E9]" : "border-[#DCEEFF]"}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black text-white ${complete ? "bg-[#0EA5E9]" : "bg-black"}`}>{complete ? "✓" : i + 1}</span>
                    <h4 className="text-base font-extrabold leading-snug sm:text-lg">{s.title}</h4>
                    <button
                      onClick={() => (enrolled ? app.toggleSession(course, i) : app.toast("Enroll first to track your sessions.", "err"))}
                      aria-pressed={complete}
                      className={`ml-auto rounded-full px-3 py-1.5 text-xs font-bold ${complete ? "bg-[#E0F2FE] text-[#0369A1]" : "border border-[#DCEEFF] text-[#475569]"}`}
                    >
                      {complete ? "Completed ✓" : "Mark complete"}
                    </button>
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl bg-[#F0F7FF] p-3"><p className="text-xs font-extrabold text-[#0369A1]">OBJECTIVES</p><p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{s.objective}</p></div>
                    <div className="rounded-xl bg-[#F0F7FF] p-3"><p className="text-xs font-extrabold text-[#0369A1]">PRACTICAL ACTIVITY</p><p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{s.activity}</p></div>
                    <div className="rounded-xl bg-[#F0F7FF] p-3"><p className="text-xs font-extrabold text-[#0369A1]">HOMEWORK</p><p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{s.homework}</p></div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-6 rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
            <h3 className="font-serif-premium text-2xl font-bold">Research &amp; References</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-[#475569]">
              {(course.references?.length ? course.references : ["References will be added by the instructor."]).map((item) => (
                <li key={item}>{item}</li>
              ))}
              <li>Compare at least two trusted sources before you draw a conclusion.</li>
            </ul>
            <button onClick={() => app.go("guidelines")} className="mt-4 text-sm font-bold text-[#0369A1]">Read the course guidelines →</button>
          </div>
        </div>
      </div>
    </section>
  );
}
