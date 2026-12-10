import { useState } from "react";
import { labs } from "../data";
import { load, save } from "../lib/store";
import type { AppApi } from "../types";

type LabWork = { question: string; source: string; notes: string };

const blank: LabWork = { question: "", source: "", notes: "" };

export default function LabsPage({ app }: { app: AppApi }) {
  const [selectedId, setSelectedId] = useState(labs[0].id);
  const [work, setWork] = useState<Record<string, LabWork>>(() =>
    labs.reduce<Record<string, LabWork>>((acc, lab) => {
      acc[lab.id] = load<LabWork>(`stemlab.lab.${lab.id}`, blank);
      return acc;
    }, {})
  );
  const [notesOpen, setNotesOpen] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const selected = labs.find((l) => l.id === selectedId) ?? labs[0];
  const current = work[selected.id] ?? blank;

  const update = (field: keyof LabWork, value: string) => {
    const next = { ...current, [field]: value };
    const all = { ...work, [selected.id]: next };
    setWork(all);
    save(`stemlab.lab.${selected.id}`, next);
  };

  const check = () => {
    if (current.question.trim().length < 8) {
      app.toast("Write one clear question first (at least 8 characters).", "err");
      return;
    }
    if (!current.source.trim()) {
      app.toast("Add what the trusted source said, then check again.", "err");
      return;
    }
    setChecked({ ...checked, [selected.id]: true });
    app.toast("Checked and saved. Compare both answers side by side.");
  };

  return (
    <section aria-label="Labs">
      <h2 className="font-serif-premium text-[clamp(2rem,5vw,42px)] font-bold leading-none">Practical Labs</h2>
      <p className="mt-3 text-[#475569]">Short, hands-on tasks you can finish with the device you already have. Select a lab to preview it below.</p>
      <div className="mt-6 space-y-3">
        {labs.map((lab) => {
          const active = selected.id === lab.id;
          return (
            <button key={lab.id} onClick={() => { setSelectedId(lab.id); setNotesOpen(false); }} aria-pressed={active} className={`flex w-full items-center gap-4 rounded-[20px] border bg-white p-5 text-left shadow-sm sm:p-6 ${active ? "border-[#0EA5E9] ring-2 ring-[#E0F2FE]" : "border-[#DCEEFF]"}`}>
              <span className="font-serif-premium shrink-0 text-3xl font-bold text-[#0EA5E9]">{lab.num}</span>
              <span className="min-w-0 flex-1"><span className="block text-lg font-extrabold leading-snug [overflow-wrap:anywhere]">{lab.title}</span><span className="mt-1 block text-sm leading-relaxed text-[#475569]">{lab.desc}</span></span>
              <span aria-hidden="true" className="shrink-0 text-xl font-bold text-[#0369A1]">→</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 overflow-hidden rounded-[20px] border border-[#DCEEFF] bg-[#E0F2FE] p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-extrabold tracking-[0.16em] text-[#0369A1]">LAB PREVIEW • {selected.num}</p><span className={`rounded-full px-3 py-1 text-xs font-bold ${checked[selected.id] ? "bg-[#0EA5E9] text-white" : "bg-white text-[#0369A1]"}`}>{checked[selected.id] ? "Checked ✓" : "Trajectory"}</span></div>
        <h3 className="font-serif-premium mt-3 text-[28px] font-bold leading-tight">{selected.title}</h3>
        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_300px]">
          <ol className="space-y-3">
            {selected.steps.map((step, i) => (
              <li key={step} className="flex items-center gap-3 rounded-xl bg-white p-3.5 shadow-sm"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-xs font-bold text-white">{i + 1}</span><span className="text-sm font-semibold">{step}</span><span className="ml-auto hidden text-[#0EA5E9] sm:block">→</span></li>
            ))}
            <li className="rounded-xl border border-dashed border-[#0EA5E9] bg-white/60 p-3.5 text-center text-sm font-bold text-[#0369A1]">Check your work · Share what you found · Try again</li>
          </ol>
          <div className="rounded-2xl border border-white bg-white p-4 shadow-sm">
            <p className="text-xs font-extrabold text-[#475569]">LAB WORKSHEET — {selected.num}</p>
            <label className="mt-3 block rounded-xl bg-[#F0F7FF] p-3">
              <span className="text-sm font-bold">Your question</span>
              <textarea value={current.question} onChange={(e) => update("question", e.target.value)} rows={2} placeholder="Type one clear question here." className="mt-1.5 w-full resize-none rounded-lg bg-white p-2.5 text-xs leading-relaxed text-[#334155] outline-none placeholder:text-slate-400" />
            </label>
            <label className="mt-3 block rounded-xl bg-[#F0F7FF] p-3">
              <span className="text-sm font-bold">Trusted source says</span>
              <textarea value={current.source} onChange={(e) => update("source", e.target.value)} rows={2} placeholder="Compare the two answers side by side." className="mt-1.5 w-full resize-none rounded-lg bg-white p-2.5 text-xs leading-relaxed text-[#334155] outline-none placeholder:text-slate-400" />
            </label>
            {notesOpen && (
              <label className="mt-3 block rounded-xl bg-[#F0F7FF] p-3">
                <span className="text-sm font-bold">Your notes</span>
                <textarea value={current.notes} onChange={(e) => update("notes", e.target.value)} rows={3} placeholder="What will you trust? What will you check again?" className="mt-1.5 w-full resize-none rounded-lg bg-white p-2.5 text-xs leading-relaxed text-[#334155] outline-none placeholder:text-slate-400" />
              </label>
            )}
            <div className="mt-3 flex gap-2">
              <button onClick={check} className="flex-1 rounded-full bg-black py-2 text-center text-xs font-bold text-white">Check</button>
              <button onClick={() => setNotesOpen((open) => !open)} aria-pressed={notesOpen} className="flex-1 rounded-full border border-[#DCEEFF] py-2 text-center text-xs font-bold text-[#0369A1]">{notesOpen ? "Hide Notes" : "Notes"}</button>
            </div>
            <button onClick={() => app.go("courses")} className="mt-3 w-full text-center text-xs font-bold text-[#0369A1] underline underline-offset-4">Find a course to practice this lab →</button>
          </div>
        </div>
      </div>
    </section>
  );
}
