import { describe, expect, it } from "vitest";
import {
  canAccessLiveSession,
  canAccessPrerequisiteContent,
  canAttemptQuiz,
  getLectureDeadline,
  getMaximumQuizAttempts,
  getPurchaseOptions,
  hasCourseEntitlement,
  isVideoComplete,
} from "./learning-rules";

describe("iLearn learning rules", () => {
  it("marks a video complete at 75 percent watched", () => {
    expect(isVideoComplete(449, 600)).toBe(false);
    expect(isVideoComplete(450, 600)).toBe(true);
  });

  it("adds time already elapsed since publication to the catch-up period", () => {
    const deadline = getLectureDeadline({
      publishedAt: new Date("2026-12-01T12:00:00Z"),
      subscriptionAt: new Date("2026-12-05T12:00:00Z"),
      normalWindowHours: 168,
      courseEndsAt: new Date("2027-01-01T00:00:00Z"),
    });
    expect(deadline.toISOString()).toBe("2026-12-12T12:00:00.000Z");
  });

  it("caps a catch-up deadline at the course end date", () => {
    const deadline = getLectureDeadline({
      publishedAt: new Date("2026-12-01T12:00:00Z"),
      subscriptionAt: new Date("2026-12-20T12:00:00Z"),
      normalWindowHours: 168,
      courseEndsAt: new Date("2026-12-25T00:00:00Z"),
    });
    expect(deadline.toISOString()).toBe("2026-12-25T00:00:00.000Z");
  });

  it("allows the initial quiz attempt plus the configured retakes", () => {
    expect(getMaximumQuizAttempts(2)).toBe(3);
    expect(canAttemptQuiz(2, 2)).toBe(true);
    expect(canAttemptQuiz(3, 2)).toBe(false);
    expect(canAttemptQuiz(1, 0)).toBe(false);
  });

  it("requires a pass before prerequisite-protected content is available", () => {
    expect(canAccessPrerequisiteContent(false)).toBe(false);
    expect(canAccessPrerequisiteContent(true)).toBe(true);
  });

  it("offers individual sessions only for live-only courses", () => {
    expect(getPurchaseOptions("live_only")).toEqual(["course", "live_session"]);
    expect(getPurchaseOptions("recorded")).toEqual(["course", "lecture"]);
    expect(getPurchaseOptions("hybrid")).toEqual(["course", "lecture"]);
  });

  it("recognizes whole-course access for every included activity", () => {
    expect(hasCourseEntitlement([{ courseId: "math" }], "math")).toBe(true);
    expect(hasCourseEntitlement([{ courseId: null }], "math")).toBe(false);
  });

  it("opens live sessions covered by a course or individual-session purchase", () => {
    expect(canAccessLiveSession({
      courseId: "math",
      sessionId: "session-1",
      courseEntitlements: [{ courseId: "math" }],
      sessionEntitlements: [],
    })).toBe(true);
    expect(canAccessLiveSession({
      courseId: "math",
      sessionId: "session-1",
      courseEntitlements: [],
      sessionEntitlements: [{ liveSessionId: "session-1" }],
    })).toBe(true);
    expect(canAccessLiveSession({
      courseId: "math",
      sessionId: "session-1",
      courseEntitlements: [],
      sessionEntitlements: [{ liveSessionId: "session-2" }],
    })).toBe(false);
  });
});


