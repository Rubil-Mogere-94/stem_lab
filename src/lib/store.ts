export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage is full or blocked. The app keeps working for this session. */
  }
}

export function isMeetLink(link: string): boolean {
  return /^https:\/\/meet\.google\.com\/[a-z0-9\-_/?=&.]+$/i.test(link.trim());
}

export function filterCourses<T extends { title: string; desc: string; category: string }>(
  courses: T[],
  filter: string,
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  return courses.filter((course) => {
    const byFilter = filter === "All" || course.category === filter;
    const byQuery =
      !q ||
      course.title.toLowerCase().includes(q) ||
      course.desc.toLowerCase().includes(q) ||
      course.category.toLowerCase().includes(q);
    return byFilter && byQuery;
  });
}
