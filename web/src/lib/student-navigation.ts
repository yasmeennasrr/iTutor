const sections = {
  "Overview": "home",
  "My learning": "my-courses",
  "Explore courses": "browse",
  "Calendar": "calendar",
  "Quizzes & exams": "assessments",
  "Resources": "resources",
  "Progress": "progress",
  "Reviews": "reviews",
  "Support": "support",
  "Profile": "profile",
} as const;

export type StudentView = { section: string; learningId: string; previewId: string };

export function readStudentView(href: string): StudentView {
  const params = new URL(href).searchParams;
  const section = Object.entries(sections).find(([, slug]) => slug === params.get("view"))?.[0] ?? "Overview";
  const learningId = params.get("learning") ?? "";
  const previewId = learningId ? "" : params.get("preview") ?? params.get("checkoutCourse") ?? "";
  return { section, learningId, previewId };
}

export function studentViewUrl(href: string, view: StudentView, checkout: Record<string, string> = {}): string {
  const url = new URL(href);
  for (const key of ["view", "learning", "preview", "checkoutCourse", "checkoutType", "checkoutLecture", "checkoutSession"]) {
    url.searchParams.delete(key);
  }
  const slug = Object.prototype.hasOwnProperty.call(sections, view.section)
    ? sections[view.section as keyof typeof sections] : "home";
  if (slug !== "home") url.searchParams.set("view", slug);
  if (view.learningId) url.searchParams.set("learning", view.learningId);
  else if (view.previewId) url.searchParams.set("preview", view.previewId);
  for (const [key, value] of Object.entries(checkout)) {
    if (["checkoutCourse", "checkoutType", "checkoutLecture", "checkoutSession"].includes(key)) url.searchParams.set(key, value);
  }
  return url.pathname + url.search + url.hash;
}
