"use client";

import { createBrowserClient } from "@supabase/ssr";
import { API_BASE_URL } from "@/lib/api";
import { getSupabasePublicEnv } from "./env";

function createDataApiFetch(supabaseUrl: string): typeof fetch {
  const supabaseOrigin = new URL(supabaseUrl).origin;
  const browserFetch = globalThis.fetch.bind(globalThis);

  return async (input, init) => {
    const inputUrl = input instanceof Request ? input.url : input instanceof URL ? input.toString() : input;
    const source = new URL(inputUrl);
    if (source.origin !== supabaseOrigin || !source.pathname.startsWith("/rest/v1/")) {
      return browserFetch(input, init);
    }

    const request = new Request(input, init);
    const postgrestPath = source.pathname.slice("/rest/v1/".length);
    const [resource, resourceName] = postgrestPath.split("/");
    const rpcPaths: Record<string, string> = {
      admin_list_accounts: "/api/v1/admin/accounts/search",
      admin_moderate_course: "/api/v1/admin/courses/moderate",
      admin_set_account_status: "/api/v1/admin/accounts/status",
      auto_verify_teacher_application: "/api/v1/teachers/applications/auto-verify",
      create_simulated_purchase: "/api/v1/payments/purchases",
      lecture_deadline: "/api/v1/learning/lectures/deadline",
      mark_notification_read: "/api/v1/notifications/mark-read",
      record_lecture_progress: "/api/v1/learning/lectures/progress",
      request_teacher_payout: "/api/v1/teachers/payouts/request",
      review_teacher_application: "/api/v1/admin/teachers/applications/review",
      save_quiz_question: "/api/v1/teachers/quizzes/questions",
      report_course_review: "/api/v1/reviews/report",
      simulate_payment: "/api/v1/payments/complete",
      simulate_refund: "/api/v1/admin/payments/refund",
      submit_quiz_attempt: "/api/v1/quizzes/attempts",
      teacher_earnings_snapshot: "/api/v1/teachers/earnings/summary",
      update_teacher_bio: "/api/v1/teachers/profile/about",
    };
    const endpoint = resource === "rpc" && resourceName
      ? rpcPaths[resourceName] ?? `/api/v1/rpc/${encodeURIComponent(resourceName)}`
      : `/api/v1/data/${encodeURIComponent(resource)}`;
    const target = `${API_BASE_URL}${endpoint}${source.search}`;
    const headers = new Headers(request.headers);
    const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.clone().arrayBuffer();

    return browserFetch(target, {
      method: request.method,
      headers,
      body,
      signal: request.signal,
      credentials: "omit",
      redirect: "manual",
    });
  };
}

export function createClient() {
  const { url, key } = getSupabasePublicEnv();
  return createBrowserClient(url, key, { global: { fetch: createDataApiFetch(url) } });
}
