import type { AppApi } from "../types";

export default function HomePage({ app }: { app: AppApi }) {
  const featured = app.courses.find((c) => c.id === "tech") ?? app.courses[0];
  const learning = app.courses.filter((c) => app.isEnrolled(c.id)).slice(0, 2);
  const sessionTotal = app.courses.reduce((sum, c) => sum + c.sessions.length, 0);

  const nextSession = (courseId: string) => {
    const course = app.courses.find((c) => c.id === courseId);
    if (!course) return "";
    const done = app.completedCount(course);
    const next = course.sessions[Math.min(done, course.sessions.length - 1)];
    return next ? next.title : "";
  };

  return (
    <section aria-label="Home">
      <p className="text-xs font-extrabold tracking-[0.18em] text-[#0EA5E9]">STEM FOR ALL • JOI – STEM TEAM</p>
      <h1 className="font-serif-premium mt-4 max-w-[720px] text-[clamp(2.6rem,7vw,56px)] font-bold leading-[1.02] tracking-tight">Learn tech skills. Build real things.</h1>
      <p className="mt-5 max-w-[640px] text-base leading-relaxed text-[#475569] sm:text-lg">Short lessons and real labs in the tech skills that power everything — starting from zero. No coding experience needed.</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <button onClick={() => app.go("courses")} className="rounded-full bg-black px-6 py-3.5 text-sm font-bold text-white shadow-sm">Browse Courses →</button>
        <button onClick={() => app.go("paths")} className="rounded-full border border-[#DCEEFF] bg-white px-6 py-3.5 text-sm font-bold text-[#0F172A] shadow-sm">View Paths</button>
        {app.role === "instructor" && (
          <button onClick={() => app.go("instructor")} className="rounded-full border border-[#BAE6FD] bg-[#E0F2FE] px-6 py-3.5 text-sm font-bold text-[#0369A1] shadow-sm">Publish a course</button>
        )}
      </div>

      <div className="mt-9 flex flex-wrap items-stretch divide-y divide-[#DCEEFF] rounded-2xl border border-[#DCEEFF] bg-white sm:divide-x sm:divide-y-0">
        {[
          { n: String(app.courses.length), l: "Courses" },
          { n: String(sessionTotal), l: "Sessions" },
          { n: "4.9", l: "Rating" },
          { n: "$0", l: "Cost" },
        ].map((s) => (
          <div key={s.l} className="flex-1 basis-1/2 px-5 py-4 sm:basis-0">
            <p className="font-serif-premium text-2xl font-bold">{s.n}</p>
            <p className="mt-0.5 text-xs font-bold tracking-wide text-[#475569]">{s.l}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-serif-premium text-[28px] font-bold">Continue Learning</h2>
        <button onClick={() => app.go("courses")} className="text-sm font-bold text-[#0369A1]">All courses →</button>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {learning.length === 0 ? (
          <article className="rounded-[20px] border border-dashed border-[#BAE6FD] bg-white p-5 shadow-sm md:col-span-2">
            <p className="text-xs font-extrabold tracking-wide text-[#0EA5E9]">NOT ENROLLED YET</p>
            <h3 className="mt-1.5 text-lg font-extrabold leading-snug">Pick a course and start today</h3>
            <p className="mt-2 text-sm text-[#475569]">All courses are free. You can finish one session at a time on any device.</p>
            <button onClick={() => app.go("courses")} className="mt-4 rounded-full bg-black px-5 py-2.5 text-sm font-bold text-white">Find a course →</button>
          </article>
        ) : (
          learning.map((course) => {
            const pct = app.progressPct(course);
            return (
              <article key={course.id} className="rounded-[20px] border border-[#DCEEFF] bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="text-xs font-extrabold tracking-wide text-[#0EA5E9]">IN PROGRESS</p><h3 className="mt-1.5 text-lg font-extrabold leading-snug">{course.title}</h3></div>
                  <span className="rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-extrabold text-[#0369A1]">{pct}%</span>
                </div>
                <p className="mt-2 text-sm text-[#475569]">{nextSession(course.id)}</p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#E0F2FE]"><div className="h-full rounded-full bg-[#0EA5E9]" style={{ width: `${pct}%` }} /></div>
                <button onClick={() => app.openCourse(course)} className="mt-4 text-sm font-bold text-[#0369A1] underline underline-offset-4">Continue →</button>
              </article>
            );
          })
        )}
      </div>

      {featured && (
        <article className="relative mt-6 overflow-hidden rounded-[20px] border border-[#DCEEFF] bg-white shadow-sm">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <span className="rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-extrabold text-[#0369A1]">FEATURED</span>
              <h3 className="font-serif-premium mt-4 text-[30px] font-bold leading-tight sm:text-[36px]">{featured.title}</h3>
              <p className="mt-3 leading-relaxed text-[#475569]">{featured.overview}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {[`${featured.level} • High School Friendly`, "Free Tools Only"].map((t) => <span key={t} className="rounded-full border border-[#DCEEFF] bg-[#F0F7FF] px-3 py-1.5 text-xs font-bold text-[#0369A1]">{t}</span>)}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <button onClick={() => app.openCourse(featured)} className="rounded-full bg-black px-5 py-3 text-sm font-bold text-white">Start featured course →</button>
                <button onClick={() => app.joinMeet(featured)} className="rounded-full border border-[#DCEEFF] bg-white px-5 py-3 text-sm font-bold text-[#0369A1]">Join live class</button>
              </div>
            </div>
            <div className="relative min-h-[210px] overflow-hidden rounded-2xl bg-[#E0F2FE]" aria-hidden="true">
              <div className="absolute left-1/2 top-1/2 h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[22px] border-white/70" />
              <div className="absolute left-1/2 top-1/2 h-[190px] w-[190px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[18px] border-[#38BDF8]/50" />
              <div className="absolute left-1/2 top-1/2 h-[110px] w-[110px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0EA5E9]" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-serif-premium text-4xl font-bold text-white">{featured.letter}</div>
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
