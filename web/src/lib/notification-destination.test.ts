import { describe, expect, it } from "vitest";
import { notificationDestination } from "./notification-destination";

describe("notification destinations", () => {
  it("opens teacher support and course pages", () => {
    expect(notificationDestination("/teacher/support")).toBe("/teacher/support");
    expect(notificationDestination("/teacher/courses/123")).toBe("/teacher/courses/123");
  });
  it("rejects external and malformed destinations", () => {
    for (const value of [null, "", "https://example.com", "//example.com", "/\\example.com", "javascript:alert(1)"]) {
      expect(notificationDestination(value)).toBeNull();
    }
  });
});
