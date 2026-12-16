import { describe, expect, it } from "vitest";
import { getSafeMeetingUrl, isGoogleMeetUrl, isSessionFinished, meetingLinkLabel } from "./live-session";

describe("live session links and completion", () => {
  it("only permits secure links without embedded credentials", () => {
    expect(getSafeMeetingUrl("https://meet.google.com/abc-defg-hij")).toBe("https://meet.google.com/abc-defg-hij");
    for (const value of ["javascript:alert(1)", "http://example.com", "https://user:pass@example.com", "https://meet.example.test/session", "", null]) expect(getSafeMeetingUrl(value)).toBeUndefined();
  });
  it("validates actual Google Meet links", () => {
    expect(isGoogleMeetUrl("https://meet.google.com/abc-defg-hij")).toBe(true);
    expect(isGoogleMeetUrl("https://meet.google.com.evil.org/abc-defg-hij")).toBe(false);
    expect(isGoogleMeetUrl("https://meet.google.com/new")).toBe(false);
  });
  it("labels Google Meet links", () => {
    expect(meetingLinkLabel("https://meet.google.com/abc-defg-hij")).toBe("Google Meet");
    expect(meetingLinkLabel("https://example.com/meeting")).toBe("Join meeting");
  });
  it("disables finished and cancelled sessions while keeping upcoming sessions available", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(isSessionFinished("2026-12-16T13:00:00Z", "scheduled", now)).toBe(false);
    expect(isSessionFinished("2026-12-16T12:00:00Z", "scheduled", now)).toBe(true);
    expect(isSessionFinished("2026-12-17T12:00:00Z", "completed", now)).toBe(true);
    expect(isSessionFinished("2026-12-17T12:00:00Z", "cancelled", now)).toBe(true);
  });
});
