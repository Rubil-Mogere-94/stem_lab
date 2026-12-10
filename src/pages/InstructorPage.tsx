import { useState } from "react";
import { api, apiEnabled } from "../lib/api";
import { isMeetLink } from "../lib/store";
import type { AppApi } from "../types";

type Errors = Partial<Record<"title" | "desc" | "overview" | "instructor" | "meetLink" | "references", string>>;

const emptyForm = {
  title: "",
  category: "Tech Basics",
  level: "Beginner",
  desc: "",
  overview: "",
  instructor: "Alex — JOI STEM Team",
  meetLink: "",
  materialName: "",
  requirements: "A smartphone and an internet connection",
  references: "",
  sessionTitles: "",
};

export default function InstructorPage({ app }: { app: AppApi }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Errors>({});
  const [meetDraft, setMeetDraft] = useState<Record<string, string>>({});
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const set = (field: keyof typeof emptyForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === "meetLink" || field === "title") setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (form.title.trim().length < 4) next.title = "Add a course title (at least 4 characters).";
    if (form.desc.trim().length < 12) next.desc = "Write a short card description (at least 12 characters).";
    if (form.overview.trim().length < 30) next.overview = "Write an overview of at least 30 characters.";
    if (!form.instructor.trim()) next.instructor = "Add the instructor name.";
    if (form.meetLink.trim() && !isMeetLink(form.meetLink)) next.meetLink = "Use a Google Meet link like https://meet.google.com/abc-defg-hij";
    if (!form.references.split("\n").some((line) => line.trim())) next.references = "Add at least one reference, as the JOI guidelines ask.";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      app.toast("Check the highlighted fields, then publish again.", "err");
      return;
    }
    let materialUrl: string | undefined;
    if (apiEnabled && materialFile) {
      setUploading(true);
      try {
        const uploaded = await api.uploadMaterial(materialFile);
        materialUrl = uploaded.url;
      } catch (error) {
        app.toast(error instanceof Error ? error.message : "Material upload failed.", "err");
      } finally {
        setUploading(false);
      }
    }

    app.publishCourse({
      title: form.title.trim(),
      category: form.category,
      level: form.level,
      desc: form.desc.trim(),
      overview: form.overview.trim(),
      instructor: form.instructor.trim(),
      meetLink: form.meetLink.trim(),
      requirements: form.requirements.split("\n").map((line) => line.trim()).filter(Boolean),
      references: form.references.split("\n").map((line) => line.trim()).filter(Boolean),
      materialName: form.materialName || undefined,
      materialUrl,
      sessionTitles: form.sessionTitles.split("\n").map((line) => line.trim()).filter(Boolean),
    });
    setForm(emptyForm);
    setMaterialFile(null);
  };

  const saveMeet = (id: string, current: string) => {
    const value = (meetDraft[id] ?? current).trim();
    if (!value) {
      app.toast("Paste a Google Meet link first.", "err");
      return;
    }
    const ok = app.updateMeet(id, value);
    app.toast(ok ? "Google Meet link saved." : "That is not a Google Meet link.", ok ? "ok" : "err");
  };

  const field = "mt-1.5 w-full rounded-xl border border-[#DCEEFF] bg-[#F0F7FF] px-3 py-2.5 text-sm text-[#0F172A] outline-none placeholder:text-slate-400";

  return (
    <section aria-label="Instructor tools">
      <p className="text-xs font-extrabold tracking-[0.18em] text-[#0EA5E9]">INSTRUCTOR WORKSPACE</p>
      <h2 className="font-serif-premium mt-3 text-[clamp(2rem,5vw,42px)] font-bold leading-tight">Upload a course</h2>
      <p className="mt-3 max-w-[620px] text-[#475569]">Publish a course to the catalogue and attach its Google Meet room. Every field you send appears in the learner view at once.</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_360px]">
        <form onSubmit={submit} noValidate className="rounded-[20px] border border-[#DCEEFF] bg-white p-6 shadow-sm">
          <h3 className="font-serif-premium text-xl font-bold">Course details</h3>

          <label className="mt-4 block text-sm font-bold">
            Course title *
            <input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Science of Everyday Things" className={field} />
            {errors.title && <span className="mt-1 block text-xs font-bold text-[#B91C1C]">{errors.title}</span>}
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-bold">
              Category
              <select value={form.category} onChange={(e) => set("category", e.target.value)} className={field}>
                {["Tech Basics", "AI", "Web", "Data", "Robotics", "Science", "Math"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">
              Level
              <select value={form.level} onChange={(e) => set("level", e.target.value)} className={field}>
                {["Beginner", "Intermediate", "Advanced"].map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
          </div>

          <label className="mt-4 block text-sm font-bold">
            Card description *
            <textarea value={form.desc} onChange={(e) => set("desc", e.target.value)} rows={2} placeholder="One line that says what learners will do." className={`${field} resize-none`} />
            {errors.desc && <span className="mt-1 block text-xs font-bold text-[#B91C1C]">{errors.desc}</span>}
          </label>

          <label className="mt-4 block text-sm font-bold">
            Overview *
            <textarea value={form.overview} onChange={(e) => set("overview", e.target.value)} rows={3} placeholder="What the course covers and how learners practice it." className={`${field} resize-none`} />
            {errors.overview && <span className="mt-1 block text-xs font-bold text-[#B91C1C]">{errors.overview}</span>}
          </label>

          <label className="mt-4 block text-sm font-bold">
            Instructor *
            <input value={form.instructor} onChange={(e) => set("instructor", e.target.value)} className={field} />
            {errors.instructor && <span className="mt-1 block text-xs font-bold text-[#B91C1C]">{errors.instructor}</span>}
          </label>

          <label className="mt-4 block text-sm font-bold">
            Google Meet link
            <input value={form.meetLink} onChange={(e) => set("meetLink", e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" className={field} inputMode="url" />
            {errors.meetLink ? (
              <span className="mt-1 block text-xs font-bold text-[#B91C1C]">{errors.meetLink}</span>
            ) : (
              <span className="mt-1 block text-xs font-semibold text-[#475569]">Learners use this link for the live class. You can add or change it later.</span>
            )}
          </label>

          <label className="mt-4 block text-sm font-bold">
            Course material (optional)
            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setMaterialFile(file);
                set("materialName", file ? file.name : "");
                app.toast(file ? `Attached ${file.name}` : "Material removed.");
              }}
              className="mt-1.5 block w-full rounded-xl border border-dashed border-[#BAE6FD] bg-[#F0F7FF] px-3 py-3 text-xs font-semibold text-[#0369A1] file:mr-3 file:rounded-full file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
            />
            {form.materialName && <span className="mt-1 block break-all text-xs font-semibold text-[#0369A1]">{form.materialName} attached</span>}
          </label>

          <label className="mt-4 block text-sm font-bold">
            What learners need — one per line
            <textarea value={form.requirements} onChange={(e) => set("requirements", e.target.value)} rows={2} placeholder="A smartphone and an internet connection" className={`${field} resize-none`} />
            <span className="mt-1 block text-xs font-semibold text-[#475569]">Keep this short. List any extra device, app or software here.</span>
          </label>

          <label className="mt-4 block text-sm font-bold">
            Research references — one per line *
            <textarea value={form.references} onChange={(e) => set("references", e.target.value)} rows={3} placeholder={"Khan Academy — statistics basics\nCommon Sense Education — digital citizenship"} className={`${field} resize-none`} />
            {errors.references ? (
              <span className="mt-1 block text-xs font-bold text-[#B91C1C]">{errors.references}</span>
            ) : (
              <span className="mt-1 block text-xs font-semibold text-[#475569]">Name the trusted sources you used. Learners see them on the course page.</span>
            )}
          </label>

          <label className="mt-4 block text-sm font-bold">
            Session titles — one per line
            <textarea value={form.sessionTitles} onChange={(e) => set("sessionTitles", e.target.value)} rows={4} placeholder={"How plants use light\nMeasure growth\nBuild a light box\nShare results"} className={`${field} resize-none`} />
            <span className="mt-1 block text-xs font-semibold text-[#475569]">Leave blank to use four standard sessions. Empty lines are ignored.</span>
          </label>

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" disabled={uploading} className="rounded-full bg-black px-6 py-3 text-sm font-bold text-white disabled:opacity-60">{uploading ? "Uploading material…" : "Publish course →"}</button>
            <button type="button" onClick={() => { setForm(emptyForm); setErrors({}); app.toast("Form cleared."); }} className="rounded-full border border-[#DCEEFF] px-6 py-3 text-sm font-bold text-[#334155]">Clear form</button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-[20px] border border-[#BAE6FD] bg-[#E0F2FE] p-5">
            <h3 className="font-serif-premium text-lg font-bold text-[#0369A1]">JOI guideline check</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#0369A1]">
              <li>Beginners, mainly high school students.</li>
              <li>A smartphone and internet connection are enough.</li>
              <li>Free tools only. List extra equipment.</li>
              <li>Each session has an activity and a homework task.</li>
              <li>Add trusted references for the research.</li>
            </ul>
            <button onClick={() => app.go("guidelines")} className="mt-3 text-sm font-bold text-[#0369A1] underline underline-offset-4">Read the full JOI guidelines →</button>
          </div>
          <div className="rounded-[20px] border border-[#DCEEFF] bg-white p-5 shadow-sm">
            <p className="text-xs font-extrabold tracking-wide text-[#475569]">PUBLISHED</p>
            <p className="font-serif-premium mt-1 text-[34px] font-bold leading-none">{app.courses.length}</p>
            <p className="mt-1 text-sm text-[#475569]">courses in the catalogue</p>
          </div>
        </aside>
      </div>

      <h3 className="font-serif-premium mt-10 text-2xl font-bold">Manage live class links</h3>
      <p className="mt-2 text-sm text-[#475569]">Paste a Google Meet link for any course, then save. Learners see it on the course page at once.</p>
      <div className="mt-4 space-y-3">
        {app.courses.map((c) => (
          <article key={c.id} className="rounded-[20px] border border-[#DCEEFF] bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-extrabold [overflow-wrap:anywhere]">{c.title}</h4>
                  <span className="rounded-full bg-[#F0F7FF] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0369A1]">{c.source === "instructor" ? "Uploaded" : "Seed"}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#475569]">{c.category} • {c.sessions.length} sessions • {c.instructor}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button onClick={() => app.openCourse(c)} className="rounded-full border border-[#DCEEFF] px-3 py-1.5 text-xs font-bold text-[#0369A1]">Open</button>
                {c.source === "instructor" && (
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${c.title}"? Learners will lose access.`)) app.deleteCourse(c.id);
                    }}
                    className="rounded-full border border-[#FECACA] px-3 py-1.5 text-xs font-bold text-[#B91C1C]"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                value={meetDraft[c.id] ?? c.meetLink}
                onChange={(e) => setMeetDraft({ ...meetDraft, [c.id]: e.target.value })}
                placeholder="https://meet.google.com/abc-defg-hij"
                className="min-w-0 flex-1 rounded-full border border-[#DCEEFF] bg-[#F0F7FF] px-4 py-2 text-xs font-semibold outline-none"
                aria-label={`Google Meet link for ${c.title}`}
              />
              <button onClick={() => saveMeet(c.id, c.meetLink)} className="rounded-full bg-black px-4 py-2 text-xs font-bold text-white">Save link</button>
              <button onClick={() => app.copyMeet({ ...c, meetLink: meetDraft[c.id] ?? c.meetLink })} className="rounded-full border border-[#DCEEFF] px-4 py-2 text-xs font-bold text-[#0369A1]">Copy</button>
              <button onClick={() => app.joinMeet({ ...c, meetLink: meetDraft[c.id] ?? c.meetLink })} className="rounded-full border border-[#DCEEFF] px-4 py-2 text-xs font-bold text-[#0369A1]">Test</button>
            </div>
            <p className={`mt-2 text-xs font-bold ${isMeetLink(meetDraft[c.id] ?? c.meetLink) ? "text-[#0369A1]" : "text-[#94A3B8]"}`}>
              {isMeetLink(meetDraft[c.id] ?? c.meetLink) ? "Link ready for learners." : "No valid Meet link saved yet."}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
