import { describe, expect, it } from "vitest";
import { safeInternalRedirect } from "./safe-redirect";

describe("safeInternalRedirect", () => {
  it("preserves internal destinations and their query strings", () => {
    expect(safeInternalRedirect("/onboarding", "/")).toBe("/onboarding");
    expect(safeInternalRedirect("/?checkoutCourse=course-1&checkoutType=live_session", "/")).toBe(
      "/?checkoutCourse=course-1&checkoutType=live_session",
    );
  });

  it("uses the fallback for external or malformed destinations", () => {
    expect(safeInternalRedirect("https://example.com", "/onboarding")).toBe("/onboarding");
    expect(safeInternalRedirect("//example.com/path", "/onboarding")).toBe("/onboarding");
    expect(safeInternalRedirect("/\\\\example.com", "/onboarding")).toBe("/onboarding");
    expect(safeInternalRedirect(null, "/onboarding")).toBe("/onboarding");
  });
});
