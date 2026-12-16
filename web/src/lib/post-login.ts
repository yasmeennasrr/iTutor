import { safeInternalRedirect } from "./safe-redirect";

export function getPostLoginDestination(input: {
  role: "student" | "teacher" | "admin";
  teacherVerification: string | null;
  signupPersona?: string;
  requestedNext: string | null;
}) {
  if (input.role === "admin") return "/admin/teachers";
  const isTeacher = input.role === "teacher" || input.signupPersona === "teacher";
  if (isTeacher && input.teacherVerification !== "verified") return "/teacher/apply";

  const fallback = isTeacher ? "/teacher/dashboard" : "/";
  const destination = safeInternalRedirect(input.requestedNext, fallback);
  const path = new URL(destination, "https://ilearn.invalid").pathname.replace(/\/$/, "") || "/";
  if (path === "/onboarding" || path === "/teacher/apply" || path === "/login" || path === "/signup") return fallback;
  return destination;
}
