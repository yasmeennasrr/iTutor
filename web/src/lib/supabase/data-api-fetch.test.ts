import { describe, expect, it } from "vitest";
import { createDataApiFetch } from "./data-api-fetch";
import { functionFeaturePaths, getFeatureApiPath, tableFeaturePaths } from "./feature-routes";

describe("feature-specific API routing", () => {
  it("maps every supported database table to its named API route", () => {
    expect(Object.keys(tableFeaturePaths).sort()).toEqual([
      "courses", "entitlements", "lecture_assets", "lectures", "learning_progress",
      "live_session_links", "live_sessions", "notifications", "profiles", "purchases",
      "quiz_attempts", "quiz_questions", "quizzes", "reviews", "student_profiles",
      "support_requests", "teacher_profiles",
    ].sort());
    for (const [table, path] of Object.entries(tableFeaturePaths)) {
      expect(getFeatureApiPath("/rest/v1/" + table)).toBe(path);
    }
  });

  it("maps every supported database function to its named action route", () => {
    expect(Object.keys(functionFeaturePaths).sort()).toEqual([
      "admin_list_accounts", "admin_moderate_course", "admin_remove_review", "admin_set_account_status",
      "auto_verify_teacher_application", "create_simulated_purchase", "lecture_deadline",
      "mark_notification_read", "record_lecture_progress", "request_teacher_payout",
      "review_teacher_application", "save_quiz_question", "report_course_review",
      "simulate_payment", "simulate_refund", "submit_quiz_attempt",
      "teacher_earnings_snapshot", "update_teacher_bio",
    ].sort());
    for (const [fn, path] of Object.entries(functionFeaturePaths)) {
      expect(getFeatureApiPath("/rest/v1/rpc/" + fn)).toBe(path);
    }
  });

  it("preserves auth, method, query and body while routing a Supabase request to the API", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    const fetcher: typeof fetch = async (input, init) => {
      capturedUrl = input instanceof Request ? input.url : input.toString();
      capturedInit = init;
      return new Response("[]", { status: 200 });
    };
    const routedFetch = createDataApiFetch("https://project.supabase.co", fetcher);
    const response = await routedFetch(
      "https://project.supabase.co/rest/v1/courses?select=id,title&curriculum=eq.Cambridge%20IGCSE%20%2F%20A-Level",
      {
        method: "POST",
        headers: { authorization: "Bearer user-token", apikey: "publishable-key", "content-type": "application/json" },
        body: JSON.stringify({ title: "Biology", delivery_type: "recorded" }),
      },
    );

    expect(response.status).toBe(200);
    expect(capturedUrl).toBe("https://ilearn-api-omega.vercel.app/api/v1/courses/records?select=id,title&curriculum=eq.Cambridge%20IGCSE%20%2F%20A-Level");
    expect(capturedInit?.method).toBe("POST");
    expect(new Headers(capturedInit?.headers).get("authorization")).toBe("Bearer user-token");
    expect(new Headers(capturedInit?.headers).get("apikey")).toBe("publishable-key");
    expect(JSON.parse(new TextDecoder().decode(capturedInit?.body as ArrayBuffer))).toEqual({ title: "Biology", delivery_type: "recorded" });
  });

  it("leaves auth, storage, and non-Supabase requests on the original fetch", async () => {
    const calls: string[] = [];
    const fetcher: typeof fetch = async (input) => {
      calls.push(input instanceof Request ? input.url : input.toString());
      return new Response("ok", { status: 200 });
    };
    const routedFetch = createDataApiFetch("https://project.supabase.co", fetcher);
    await routedFetch("https://project.supabase.co/auth/v1/user");
    await routedFetch("https://project.supabase.co/storage/v1/object/course-content/file.pdf");
    await routedFetch("https://other.example/api");

    expect(calls).toEqual([
      "https://project.supabase.co/auth/v1/user",
      "https://project.supabase.co/storage/v1/object/course-content/file.pdf",
      "https://other.example/api",
    ]);
  });
});
