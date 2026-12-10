import type { Course, CourseDraft, Session } from "./types.ts";

const MEET_RE = /^https:\/\/meet\.google\.com\/[a-z0-9\-_/?=&.]+$/i;
const DEFAULT_TITLES = ["Getting started", "Core ideas", "Practice", "Show your work"];

export function isMeetLink(link: string): boolean {
  return MEET_RE.test((link ?? "").trim());
}

export function cleanList(value: unknown, limit: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, limit);
}

export function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function buildCourse(draft: CourseDraft, id: string): Course {
  const rawTitles = cleanList(draft.sessionTitles, 8, 140);
  const titles = rawTitles.length
    ? rawTitles
    : DEFAULT_TITLES.map((title, index) => `Session ${index + 1}: ${title}`);

  const sessions: Session[] = titles.map((title, index) => {
    const fullTitle = /^session\s*\d+/i.test(title) ? title : `Session ${index + 1}: ${title}`;
    const focus = fullTitle.replace(/^session\s*\d+\s*:?\s*/i, "").trim().toLowerCase() || "the topic";
    return {
      title: fullTitle,
      objective: `Explain ${focus} in plain language.`,
      activity: `Try ${focus} on your own device and save what you find.`,
      homework: `Write three sentences about ${focus}.`,
    };
  });

  const requirements = cleanList(draft.requirements, 10, 160);

  return {
    id,
    letter: (draft.title.trim()[0] ?? "S").toUpperCase(),
    title: draft.title.trim(),
    category: draft.category.trim(),
    desc: draft.desc.trim(),
    overview: draft.overview.trim(),
    detail: `${draft.level} • ${sessions.length} sessions • $0`,
    level: draft.level,
    price: "$0",
    mentor: draft.mentor.trim(),
    meetLink: draft.meetLink.trim(),
    requirements: requirements.length ? requirements : ["A smartphone and an internet connection"],
    references: cleanList(draft.references, 10, 200),
    materialName: draft.materialName ?? null,
    materialUrl: draft.materialUrl ?? null,
    source: "uploaded",
    sessions,
  };
}

export type DraftCheck = { ok: true; draft: CourseDraft } | { ok: false; error: string };

export function readDraft(input: unknown): DraftCheck {
  const body = (input ?? {}) as Record<string, unknown>;
  const title = text(body.title);
  const desc = text(body.desc);
  const overview = text(body.overview);
  const mentor = text(body.mentor);
  const category = text(body.category) || "Tech Basics";
  const level = text(body.level) || "Beginner";
  const meetLink = text(body.meetLink);

  if (title.length < 4) return { ok: false, error: "Add a course title (at least 4 characters)." };
  if (desc.length < 12) return { ok: false, error: "Write a short card description (at least 12 characters)." };
  if (overview.length < 30) return { ok: false, error: "Write an overview of at least 30 characters." };
  if (mentor.length < 2) return { ok: false, error: "Add the technical mentor name." };
  if (meetLink && !isMeetLink(meetLink)) {
    return { ok: false, error: "Use a Google Meet link like https://meet.google.com/abc-defg-hij" };
  }
  if (category.length > 60) return { ok: false, error: "Keep the category under 60 characters." };

  return {
    ok: true,
    draft: {
      title: title.slice(0, 120),
      category,
      level,
      desc: desc.slice(0, 400),
      overview: overview.slice(0, 4000),
      mentor: mentor.slice(0, 120),
      meetLink,
      requirements: cleanList(body.requirements, 10, 160),
      references: cleanList(body.references, 10, 200),
      materialName: text(body.materialName) || null,
      materialUrl: text(body.materialUrl) || null,
      sessionTitles: cleanList(body.sessionTitles, 8, 140),
    },
  };
}
