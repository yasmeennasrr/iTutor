import { describe, expect, it } from "vitest";
import { getPostLoginDestination } from "./post-login";

const student = { role: "student" as const, teacherVerification: null, requestedNext: null };

describe("post-login destination", () => {
  it("sends existing students home when an old signup link requests onboarding", () => {
    expect(getPostLoginDestination({ ...student, requestedNext: "/onboarding" })).toBe("/student/dashboard");
    expect(getPostLoginDestination({ ...student, requestedNext: "/onboarding?step=1" })).toBe("/student/dashboard");
  });
  it("preserves legitimate return destinations", () => {
    expect(getPostLoginDestination({ ...student, requestedNext: "/?checkoutCourse=course-1" })).toBe("/student/dashboard?checkoutCourse=course-1");
    expect(getPostLoginDestination({ ...student, requestedNext: "https://example.com" })).toBe("/student/dashboard");
  });
  it("routes teachers according to verification", () => {
    expect(getPostLoginDestination({ ...student, role: "teacher", teacherVerification: "verified", requestedNext: "/teacher/apply" })).toBe("/teacher/dashboard");
    expect(getPostLoginDestination({ ...student, role: "teacher", teacherVerification: "under_review" })).toBe("/teacher/apply");
    expect(getPostLoginDestination({ ...student, signupPersona: "teacher" })).toBe("/teacher/apply");
    expect(getPostLoginDestination({ ...student, role: "teacher", teacherVerification: "verified", requestedNext: "/teacher/courses" })).toBe("/teacher/courses");
  });
  it("routes administrators to administration", () => {
    expect(getPostLoginDestination({ ...student, role: "admin", requestedNext: "/onboarding" })).toBe("/admin/teachers");
  });
});
