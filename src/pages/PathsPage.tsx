import { pathSteps } from "../data";
import type { AppApi } from "../types";

export default function PathsPage({ app }: { app: AppApi }) {
  return (
    <section aria-label="Paths">
      <h2 className="font-serif-premium text-[clamp(2rem,5vw,42px)] font-bold leading-none">Paths</h2>
      <p className="mt-3 text-[#475569]">Follow one clear path for four weeks — one focus at a time.</p>
      <div className="relative mt-8 pl-6 sm:pl-10">
        <div className="absolute bottom-4 left-[11px] top-4 w-[3px] rounded-full bg-[#BAE6FD] sm:left-[19px]" aria-hidden="true" />
        <div className="space-y-4">
          {pathSteps.map((step, i) => (
            <article key={step.week} className="relative rounded-[20px] border border-[#DCEEFF] bg-white p-5 shadow-sm sm:p-6">
              <span className="absolute -left-6 top-6 flex h-[22px] w-[22px] items-center justify-center rounded-full border-4 border-[#F0F7FF] bg-[#0EA5E9] sm:-left-10" aria-hidden="true"><span className="text-[9px] font-black text-white">{i + 1}</span></span>
              <p className="text-xs font-extrabold tracking-[0.14em] text-[#0EA5E9]">{step.week.toUpperCase()}</p>
              <h3 className="font-serif-premium mt-1.5 text-2xl font-bold">{step.title}</h3>
              <p className="mt-1.5 leading-relaxed text-[#475569]">{step.text}</p>
              <button
                onClick={() => { app.setFilter(step.filter); app.setQuery(""); app.go("courses"); }}
                className="mt-3 text-sm font-bold text-[#0369A1]"
              >
                Explore this week →
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
