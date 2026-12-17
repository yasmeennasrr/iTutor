import { describe, expect, it } from "vitest";
import { readStudentView, studentViewUrl } from "./student-navigation";

const base = "https://ilearn.example/student/dashboard";

describe("student browser navigation", () => {
  it("restores sections and course views from URLs", () => {
    const view = { section: "My learning", learningId: "course-1", previewId: "" };
    const url = studentViewUrl(base, view);
    expect(url).toBe("/student/dashboard?view=my-courses&learning=course-1");
    expect(readStudentView(new URL(url, base).href)).toEqual(view);
    expect(readStudentView(base)).toEqual({ section: "Overview", learningId: "", previewId: "" });
  });

  it("supports previews and checkout links", () => {
    const view = { section: "Browse", learningId: "", previewId: "course-2" };
    const url = studentViewUrl(base, { ...view, section: "Explore courses" }, { checkoutType: "lecture", checkoutLecture: "lecture-1" });
    expect(readStudentView(new URL(url, base).href)).toEqual({ ...view, section: "Explore courses" });
    expect(studentViewUrl(new URL(url, base).href, { section: "Profile", learningId: "", previewId: "" }))
      .toBe("/student/dashboard?view=profile");
    expect(readStudentView(base + "?checkoutCourse=course-3").previewId).toBe("course-3");
  });

  it("falls back safely for unknown sections and preserves unrelated parameters", () => {
    expect(readStudentView(base + "?view=unknown").section).toBe("Overview");
    expect(studentViewUrl(base + "?other=1#part", { section: "Overview", learningId: "", previewId: "" }))
      .toBe("/student/dashboard?other=1#part");
  });
});
