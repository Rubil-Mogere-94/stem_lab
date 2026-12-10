import { guidelineNote, guidelineSignature, guidelines } from "../data";
import type { AppApi } from "../types";

export default function GuidelinesPage({ app }: { app: AppApi }) {
  return (
    <section aria-label="Guidelines">
      <p className="text-xs font-extrabold tracking-[0.18em] text-[#0EA5E9]">JOI – STEM TEAM</p>
      <h2 className="font-serif-premium mt-3 text-[clamp(2rem,6vw,42px)] font-bold leading-tight">Guidelines for choosing and preparing a course topic</h2>
      <p className="mt-3 max-w-[680px] text-[#475569]">Our goal is to offer accessible, practical and useful learning. Read these points before you choose a topic or prepare a course.</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {guidelines.map((section, index) => (
          <article key={section.title} className="rounded-[20px] border border-[#DCEEFF] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="font-serif-premium shrink-0 text-sm font-bold text-[#0EA5E9]">0{index + 1}</span>
              <h3 className="text-lg font-extrabold leading-snug sm:text-xl">{section.title}</h3>
            </div>
            <ul className="mt-3 space-y-2">
              {section.items.map((item) => (
                <li key={item} className="flex gap-2 text-sm leading-relaxed text-[#475569]">
                  <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0EA5E9]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <article className="mt-5 rounded-[20px] border border-[#BAE6FD] bg-[#E0F2FE] p-6 sm:p-7">
        <h3 className="font-serif-premium text-xl font-bold text-[#0369A1]">Final note</h3>
        <p className="mt-2 max-w-[720px] leading-relaxed text-[#0369A1]">{guidelineNote}</p>
        <p className="mt-4 text-sm font-extrabold text-[#0369A1]">{guidelineSignature}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={() => (app.role === "instructor" ? app.go("instructor") : app.toast("Instructor tools need an approved instructor account.", "err"))} className="rounded-full bg-black px-5 py-2.5 text-sm font-bold text-white">Open instructor tools →</button>
          <button onClick={() => app.go("courses")} className="rounded-full border border-[#0369A1] bg-white px-5 py-2.5 text-sm font-bold text-[#0369A1]">See published courses</button>
        </div>
      </article>
    </section>
  );
}
