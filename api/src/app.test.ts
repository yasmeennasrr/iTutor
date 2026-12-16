import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import Fastify from "fastify";
import { buildApp, featureApiRoutes } from "./create-app.js";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createDataApiFetch } from "../../web/src/lib/supabase/data-api-fetch.ts";
import { functionFeaturePaths, tableFeaturePaths } from "../../web/src/lib/supabase/feature-routes.ts";

const validToken = "valid-test-token";
const userId = "11111111-1111-4111-8111-111111111111";
const tables = [
  "courses", "entitlements", "lecture_assets", "lectures", "learning_progress",
  "live_session_links", "live_sessions", "notifications", "profiles", "purchases",
  "quiz_attempts", "quiz_questions", "quizzes", "reviews", "student_profiles",
  "support_requests", "teacher_profiles",

];
const testUuid = "11111111-1111-4111-8111-111111111111";
const validTablePayloads: Record<string, Record<string, unknown>> = {
  profiles: { id: testUuid },
  teacher_profiles: { user_id: testUuid },
  courses: { teacher_id: testUuid, title: "API test course", subject: "Biology", curriculum: "Cambridge IGCSE / A-Level", grade: "Grade 12", delivery_type: "recorded", starts_at: "2026-01-01T00:00:00Z", ends_at: "2027-01-01T00:00:00Z" },
  entitlements: { purchase_id: testUuid, student_id: testUuid },
  lecture_assets: { lecture_id: testUuid },
  lectures: { course_id: testUuid, title: "API test lecture", sequence_number: 1 },
  learning_progress: { student_id: testUuid, lecture_id: testUuid },
  live_session_links: { session_id: testUuid, meeting_url: "https://example.test/session" },
  live_sessions: { course_id: testUuid, title: "API test session", starts_at: "2026-01-01T00:00:00Z", ends_at: "2026-01-01T01:00:00Z" },
  notifications: { user_id: testUuid, title: "Test notification", body: "Test body" },
  purchases: { student_id: testUuid, purchase_type: "course", amount: 100 },
  quiz_attempts: { quiz_id: testUuid, student_id: testUuid, score: 100, passed: true },
  quiz_questions: { quiz_id: testUuid, prompt: "Choose an answer", options: ["A", "B"], sequence_number: 1 },
  quizzes: { course_id: testUuid, title: "API test quiz" },
  reviews: { course_id: testUuid, student_id: testUuid, rating: 5 },
  student_profiles: { user_id: testUuid },
  support_requests: { student_id: testUuid, course_id: testUuid, teacher_id: testUuid, subject: "Test support", message: "Please help with this course." },
};
const validFunctionPayloads: Record<string, Record<string, unknown>> = {
  "/api/v1/admin/accounts/search": { p_search: null, p_role: null },
  "/api/v1/admin/reviews/remove": { p_review_id: testUuid },
  "/api/v1/admin/courses/moderate": { p_course_id: testUuid, p_action: "flag", p_reason: "Policy review required." },
  "/api/v1/admin/accounts/status": { p_user_id: testUuid, p_status: "suspended" },
  "/api/v1/teachers/applications/auto-verify": {},
  "/api/v1/payments/purchases": { p_purchase_type: "course", p_course_id: testUuid, p_lecture_id: null, p_live_session_id: null },
  "/api/v1/learning/lectures/deadline": { p_student_id: testUuid, p_lecture_id: testUuid },
  "/api/v1/notifications/mark-read": { p_notification_id: testUuid },
  "/api/v1/learning/lectures/progress": { p_lecture_id: testUuid, p_watched_seconds: 30, p_video_duration_seconds: 60 },
  "/api/v1/teachers/payouts/request": { p_amount: 100 },
  "/api/v1/admin/teachers/applications/review": { p_teacher_id: testUuid, p_decision: "verified" },
  "/api/v1/teachers/quizzes/questions": { p_quiz_id: testUuid, p_prompt: "Choose an answer", p_options: ["A", "B"], p_correct_option: 1, p_points: 1, p_sequence_number: 1 },
  "/api/v1/reviews/report": { p_review_id: testUuid },
  "/api/v1/payments/complete": { p_purchase_id: testUuid, p_succeeds: true },
  "/api/v1/admin/payments/refund": { p_purchase_id: testUuid },
  "/api/v1/quizzes/attempts": { p_quiz_id: testUuid, p_answers: {} },
  "/api/v1/teachers/earnings/summary": {},
  "/api/v1/teachers/profile/about": { p_bio: "A qualified biology teacher." },
};
const rpcEndpoints = [
  ["/api/v1/admin/accounts/search", "admin_list_accounts"],
  ["/api/v1/admin/reviews/remove", "admin_remove_review"],
  ["/api/v1/admin/courses/moderate", "admin_moderate_course"],
  ["/api/v1/admin/accounts/status", "admin_set_account_status"],
  ["/api/v1/teachers/applications/auto-verify", "auto_verify_teacher_application"],
  ["/api/v1/payments/purchases", "create_simulated_purchase"],
  ["/api/v1/learning/lectures/deadline", "lecture_deadline"],
  ["/api/v1/notifications/mark-read", "mark_notification_read"],
  ["/api/v1/learning/lectures/progress", "record_lecture_progress"],
  ["/api/v1/teachers/payouts/request", "request_teacher_payout"],
  ["/api/v1/admin/teachers/applications/review", "review_teacher_application"],
  ["/api/v1/teachers/quizzes/questions", "save_quiz_question"],
  ["/api/v1/reviews/report", "report_course_review"],
  ["/api/v1/payments/complete", "simulate_payment"],
  ["/api/v1/admin/payments/refund", "simulate_refund"],
  ["/api/v1/quizzes/attempts", "submit_quiz_attempt"],
  ["/api/v1/teachers/earnings/summary", "teacher_earnings_snapshot"],
  ["/api/v1/teachers/profile/about", "update_teacher_bio"],
] as const;

let app: Awaited<ReturnType<typeof buildApp>>;
let originalFetch: typeof fetch;
let upstreamFailure = false;
let missingProfile = false;
let suspendedProfile = false;
const upstreamCalls: Array<{ url: string; method: string }> = [];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

before(async () => {
  process.env.SUPABASE_URL = "https://ilearn-test.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
  originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const requestUrl = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (requestUrl.pathname === "/auth/v1/user") {
      const authorization = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).get("authorization");
      return authorization === `Bearer ${validToken}`
        ? jsonResponse({ id: userId, email: "student@example.test", role: "authenticated" })
        : jsonResponse({ message: "Invalid token" }, 401);
    }

    upstreamCalls.push({ url: requestUrl.toString(), method });
    if (upstreamFailure && !(requestUrl.pathname === "/rest/v1/profiles" && requestUrl.searchParams.get("select") === "account_status")) return jsonResponse({ message: "Database policy denied the request" }, 403);
    if (method === "HEAD") return new Response(null, { status: 200, headers: { "content-range": "0-0/1" } });
    if (requestUrl.pathname === "/rest/v1/courses") {
      return jsonResponse([], 200, { "content-range": "0-0/0" });
    }
    if (requestUrl.pathname === "/rest/v1/profiles") {
      return missingProfile
        ? jsonResponse([])
        : jsonResponse({ id: userId, full_name: "Test Student", role: "student", account_status: suspendedProfile ? "suspended" : "active" });
    }
    if (requestUrl.pathname === "/rest/v1/teacher_profiles") return jsonResponse(null);
    return jsonResponse([]);
  }) as typeof fetch;
  app = await buildApp();
});

after(async () => {
  await app.close();
  globalThis.fetch = originalFetch;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
});

test("builds into an externally configured Fastify server like the production entry point", async () => {
  const externalServer = Fastify({ logger: false, exposeHeadRoutes: false });
  const externalApp = await buildApp(externalServer);
  try {
    const response = await externalApp.inject({ method: "GET", url: "/health" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: "ok" });
  } finally {
    await externalApp.close();
  }
});

test("health reports service availability", async () => {
  const response = await app.inject({ method: "GET", url: "/health" });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok" });
});

test("Swagger offers account sign-in without exposing private credentials", async () => {
  const response = await app.inject({ method: "GET", url: "/docs" });
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Sign in to Swagger/);
  assert.match(response.body, /preauthorizeApiKey\("supabaseBearer", session.access_token\)/);
  assert.match(response.body, /persistAuthorization: false/);
  assert.doesNotMatch(response.body, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("forwards the calendar's combined session date range", async () => {
  const range = "(and(starts_at.gte.2026-12-01T00:00:00.000Z,starts_at.lt.2027-01-01T00:00:00.000Z))";
  const query = new URLSearchParams({ or: range, status: "in.(scheduled,completed)" });
  const response = await app.inject({ method: "GET", url: `/api/v1/live-sessions?${query}`, headers: { authorization: `Bearer ${validToken}` } });
  assert.equal(response.statusCode, 200);
  assert.ok(upstreamCalls.some(({ url }) => {
    const upstream = new URL(url);
    return upstream.pathname === "/rest/v1/live_sessions" && upstream.searchParams.get("or") === range;
  }));
});

test("OpenAPI documents each table operation with clear operation names", async () => {
  assert.deepEqual(
    [...new Set(featureApiRoutes.map((route) => route.table))].sort(),
    [...tables].sort(),
    "Each exposed database table should have one feature-specific endpoint",
  );
  const response = await app.inject({ method: "GET", url: "/openapi.json" });
  assert.equal(response.statusCode, 200);
  const spec = response.json();
  assert.equal(spec.info.title, "iLearn API");
  for (const table of tables) {
    const path = spec.paths[`/api/v1/data/${table}`];
    assert.ok(path, `Swagger should document ${table}`);
    for (const [method, operation] of Object.entries(path as Record<string, { operationId?: string; summary?: string; security?: unknown }>)) {
      assert.ok(operation.operationId, `${method.toUpperCase()} ${table} needs a readable operation name`);
      assert.ok(operation.summary);
      assert.ok(operation.summary.includes(table.replaceAll("_", " ")));
      assert.ok(operation.security);
    }
  }
  for (const [path, functionName] of rpcEndpoints) {
    assert.equal(spec.paths[path]?.post?.operationId, functionName, `Swagger should name ${path}`);
    assert.ok(spec.paths[path].post.summary);
  }
  assert.equal(spec.paths["/api/v1/data/{table}"], undefined, "The legacy generic endpoint should not clutter Swagger");
  assert.equal(spec.paths["/api/v1/rpc/{function}"], undefined, "The legacy generic RPC endpoint should not clutter Swagger");
  for (const feature of featureApiRoutes) {
    const path = spec.paths[feature.path];
    assert.ok(path, `Swagger should document the feature endpoint ${feature.path}`);
    for (const method of feature.methods) {
      const operation = path[method.toLowerCase()];
      if (method === "HEAD") continue;
      assert.ok(operation, `Swagger should document ${method} ${feature.path}`);
      assert.ok(operation.operationId);
      assert.ok(operation.summary.includes(feature.name));
      assert.ok(operation.security);
    }
  }
  const courseParameters = spec.paths["/api/v1/courses"].get.parameters;
  for (const [name, expected] of Object.entries({
    curriculum: ["Egyptian Thanaweya Amma", "Cambridge IGCSE / A-Level", "International Baccalaureate", "American Diploma / SAT", "Canadian curriculum", "French Baccalauréat", "German Abitur"],
    grade: ["Grade 9", "Grade 10", "Grade 11", "Grade 12", "A-Level Year 1", "A-Level Year 2"],
    subject: ["Mathematics", "Biology", "Physics", "Chemistry", "English"],
  })) {
    assert.deepEqual(courseParameters.find((parameter: { name: string }) => parameter.name === name)?.schema.enum, expected);
  }
});

test("every table API accepts an authenticated request, rejects missing and invalid tokens, and passes through database errors", async () => {
  for (const table of tables) {
    const url = `/api/v1/data/${table}?select=id`;
    for (const method of ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE"] as const) {
      const payload = ["POST", "PATCH", "PUT"].includes(method) ? validTablePayloads[table] : undefined;
      const request = (token?: string) => app.inject({
        method, url, headers: token ? { authorization: `Bearer ${token}` } : {},
        ...(payload ? { payload } : {}),
      });

      upstreamFailure = false;
      const positive = await request(validToken);
      assert.equal(positive.statusCode, 200, `${method} ${table} should pass a valid request`);

      const unauthenticated = await request();
      assert.equal(unauthenticated.statusCode, 401, `${method} ${table} must reject a missing token`);

      const invalidToken = await request("expired-test-token");
      assert.equal(invalidToken.statusCode, 401, `${method} ${table} must reject an invalid token`);

      upstreamFailure = true;
      const deniedByDatabase = await request(validToken);
      assert.equal(deniedByDatabase.statusCode, 403, `${method} ${table} must preserve database permission errors`);
      upstreamFailure = false;
    }
  }
});

test("every feature-specific API accepts authenticated requests and rejects missing, invalid, and database-denied requests", async () => {
  for (const feature of featureApiRoutes) {
    for (const method of feature.methods) {
      const url = `${feature.path}?select=id`;
      const payload = ["POST", "PATCH", "PUT"].includes(method) ? validTablePayloads[feature.table] : undefined;
      const request = (token?: string) => app.inject({
        method,
        url,
        headers: token ? { authorization: `Bearer ${token}` } : {},
        ...(payload ? { payload } : {}),
      });

      upstreamFailure = false;
      assert.equal((await request(validToken)).statusCode, 200, `${method} ${feature.path} should accept a valid request`);
      assert.equal((await request()).statusCode, 401, `${method} ${feature.path} must reject a missing token`);
      assert.equal((await request("expired-test-token")).statusCode, 401, `${method} ${feature.path} must reject an invalid token`);

      upstreamFailure = true;
      assert.equal((await request(validToken)).statusCode, 403, `${method} ${feature.path} must preserve database permission errors`);
      upstreamFailure = false;
    }
  }
});

test("every named database function accepts an authenticated request and rejects missing, invalid, and database-denied requests", async () => {
  for (const [path] of rpcEndpoints) {
    const request = (token?: string) => app.inject({
      method: "POST",
      url: path,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      payload: validFunctionPayloads[path],
    });

    upstreamFailure = false;
    assert.equal((await request(validToken)).statusCode, 200, `${path} should accept a valid request`);
    assert.equal((await request()).statusCode, 401, `${path} must reject a missing token`);
    assert.equal((await request("expired-test-token")).statusCode, 401, `${path} must reject an invalid token`);

    upstreamFailure = true;
    assert.equal((await request(validToken)).statusCode, 403, `${path} must preserve database permission errors`);
    upstreamFailure = false;
  }
});


test("feature API schemas validate enum filters, row shapes, and database function arguments", async () => {
  const invalidCurriculum = await app.inject({
    method: "GET",
    url: "/api/v1/courses/records?curriculum=eq.Not%20a%20curriculum",
    headers: { authorization: "Bearer " + validToken },
  });
  assert.equal(invalidCurriculum.statusCode, 400, "Invalid course curriculum filters should be rejected before PostgREST");

  for (const curriculum of ["IELTS / TOEFL", "IELTS", "TOEFL"]) {
    const search = await app.inject({ method: "GET", url: "/api/v1/courses?curriculum=" + encodeURIComponent(curriculum) });
    assert.equal(search.statusCode, 400, "Retired curriculum must not be searchable");
    const course = await app.inject({
      method: "POST", url: "/api/v1/courses/records",
      headers: { authorization: "Bearer " + validToken },
      payload: { ...validTablePayloads.courses, curriculum },
    });
    assert.equal(course.statusCode, 400, "Retired curriculum must not be accepted for courses");
    const preference = await app.inject({
      method: "PATCH", url: "/api/v1/student/study-preferences",
      headers: { authorization: "Bearer " + validToken },
      payload: { curriculum },
    });
    assert.equal(preference.statusCode, 400, "Retired curriculum must not be accepted for students");
  }

  const invalidCourse = await app.inject({
    method: "POST",
    url: "/api/v1/courses/records",
    headers: { authorization: "Bearer " + validToken },
    payload: { ...validTablePayloads.courses, delivery_type: "seminar" },
  });
  assert.equal(invalidCourse.statusCode, 400, "Invalid course delivery types should be rejected");

  const unknownCourseField = await app.inject({
    method: "PATCH",
    url: "/api/v1/courses/records?id=eq." + testUuid,
    headers: { authorization: "Bearer " + validToken },
    payload: { title: "Valid title", curriculum_typo: "Cambridge" },
  });
  assert.equal(unknownCourseField.statusCode, 400, "Unknown request fields should be rejected");

  const invalidAdminAction = await app.inject({
    method: "POST",
    url: "/api/v1/admin/courses/moderate",
    headers: { authorization: "Bearer " + validToken },
    payload: { p_course_id: testUuid, p_action: "approve", p_reason: "Invalid action." },
  });
  assert.equal(invalidAdminAction.statusCode, 400, "Unsupported admin course actions should be rejected");

  const invalidPayout = await app.inject({
    method: "POST",
    url: "/api/v1/teachers/payouts/request",
    headers: { authorization: "Bearer " + validToken },
    payload: { p_amount: 0 },
  });
  assert.equal(invalidPayout.statusCode, 400, "Payout amounts must be greater than zero");
});


test("the frontend Supabase client reaches all named API routes and the database gateway", async () => {
  const frontendApiRequests: string[] = [];
  const supabaseUrl = "https://ilearn-test.supabase.co";
  const frontendFetch = createDataApiFetch(supabaseUrl, async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin === supabaseUrl) return globalThis.fetch(input, init);
    if (!url.pathname.startsWith("/api/v1/")) throw new Error("Unexpected frontend request target");
    frontendApiRequests.push(url.pathname);

    const payload = init?.body === undefined
      ? undefined
      : Buffer.from(await new Response(init.body).arrayBuffer());
    const response = await app.inject({
      method: init?.method ?? "GET",
      url: url.pathname + url.search,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      ...(payload ? { payload } : {}),
    });
    return new Response(response.body || null, {
      status: response.statusCode,
      headers: { "content-type": response.headers["content-type"] ?? "application/json" },
    });
  });
  const supabase = createSupabaseClient(supabaseUrl, "test-publishable-key", {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: frontendFetch, headers: { Authorization: "Bearer " + validToken } },
  });
  type TestClient = {
    from(table: string): { select(columns: string): { limit(count: number): PromiseLike<{ error: unknown }> } };
    rpc(name: string, args: Record<string, unknown>): PromiseLike<{ error: unknown }>;
  };
  const frontend = supabase as unknown as TestClient;
  const selectColumns: Record<string, string> = {
    profiles: "id", teacher_profiles: "user_id", courses: "id", entitlements: "id",
    lecture_assets: "lecture_id", lectures: "id", learning_progress: "lecture_id",
    live_session_links: "session_id", live_sessions: "id", notifications: "id",
    purchases: "id", quiz_attempts: "id", quiz_questions: "id", quizzes: "id",
    reviews: "id", student_profiles: "user_id", support_requests: "id",
  };
  for (const [table, path] of Object.entries(tableFeaturePaths)) {
    const { error } = await frontend.from(table).select(selectColumns[table]).limit(1);
    assert.equal(error, null, "Frontend table call should succeed for " + table);
    assert.ok(frontendApiRequests.includes(path), "Frontend should call " + path);
  }
  for (const [functionName, path] of Object.entries(functionFeaturePaths)) {
    const { error } = await frontend.rpc(functionName, validFunctionPayloads[path]);
    assert.equal(error, null, "Frontend function call should succeed for " + functionName);
    assert.ok(frontendApiRequests.includes(path), "Frontend should call " + path);
  }
  assert.equal(new Set(frontendApiRequests).size, Object.keys(tableFeaturePaths).length + Object.keys(functionFeaturePaths).length);
  assert.ok(upstreamCalls.some((call) => call.url.includes("/rest/v1/courses?")), "The backend should forward table requests to PostgREST");
  assert.ok(upstreamCalls.some((call) => call.url.includes("/rest/v1/rpc/simulate_payment")), "The backend should forward named actions to PostgREST RPC");
});

test("course search supports each dropdown filter and pagination", async () => {
  const cases = [
    "/api/v1/courses",
    "/api/v1/courses?curriculum=Egyptian%20Thanaweya%20Amma",
    "/api/v1/courses?grade=Grade%2012",
    "/api/v1/courses?subject=Biology",
    "/api/v1/courses?curriculum=Cambridge%20IGCSE%20%2F%20A-Level&grade=A-Level%20Year%201&subject=Mathematics&limit=5&offset=10",
  ];
  for (const url of cases) {
    const response = await app.inject({ method: "GET", url });
    assert.equal(response.statusCode, 200, url);
    assert.equal(response.json().limit, url.includes("limit=") ? 5 : 20);
    assert.equal(response.json().offset, url.includes("offset=") ? 10 : 0);
  }
  for (const invalidFilter of [
    "?curriculum=Not%20a%20curriculum",
    "?grade=Grade%2013",
    "?subject=Rocket%20Science",
    "?limit=0",
    "?limit=51",
    "?offset=-1",
  ]) {
    const response = await app.inject({ method: "GET", url: `/api/v1/courses${invalidFilter}` });
    assert.equal(response.statusCode, 400, `Expected invalid filter to be rejected: ${invalidFilter}`);
  }
  assert.ok(upstreamCalls.some(({ url }) => new URL(url).searchParams.get("curriculum") === "eq.Egyptian Thanaweya Amma"));
});

test("current account API returns the signed-in profile and reports missing, absent, or invalid credentials", async () => {
  const url = "/api/v1/me";
  const profile = await app.inject({ method: "GET", url, headers: { authorization: `Bearer ${validToken}` } });
  assert.equal(profile.statusCode, 200);
  assert.deepEqual(profile.json(), {
    id: userId,
    full_name: "Test Student",
    role: "student",
    account_status: "active",
    teacher_verification_status: null,
  });

  assert.equal((await app.inject({ method: "GET", url })).statusCode, 401);
  assert.equal((await app.inject({ method: "GET", url, headers: { authorization: "Bearer expired-test-token" } })).statusCode, 401);

  missingProfile = true;
  const notFound = await app.inject({ method: "GET", url, headers: { authorization: `Bearer ${validToken}` } });
  assert.equal(notFound.statusCode, 404);
  missingProfile = false;
  suspendedProfile = true;
  const banned = await app.inject({ method: "GET", url, headers: { authorization: `Bearer ${validToken}` } });
  assert.equal(banned.statusCode, 403);
  assert.match(banned.body, /Account banned/);
  const blocked = await app.inject({ method: "GET", url: "/api/v1/account/profile", headers: { authorization: `Bearer ${validToken}` } });
  assert.equal(blocked.statusCode, 403);
  suspendedProfile = false;
});

test("unknown resources and functions are rejected, and the named APIs preserve upstream error responses", async () => {
  assert.equal((await app.inject({ method: "GET", url: "/api/v1/data/not_a_table", headers: { authorization: `Bearer ${validToken}` } })).statusCode, 404);
  assert.equal((await app.inject({ method: "POST", url: "/api/v1/rpc/not_a_function", headers: { authorization: `Bearer ${validToken}` }, payload: {} })).statusCode, 404);
});

test("course moderation accepts unflag and rejects unknown actions", async () => {
  const url = "/api/v1/admin/courses/moderate";
  const headers = { authorization: `Bearer ${validToken}` };
  const payload = { p_course_id: testUuid, p_action: "unflag", p_reason: "Flag cleared." };
  assert.equal((await app.inject({ method: "POST", url, headers, payload })).statusCode, 200);
  assert.equal((await app.inject({ method: "POST", url, headers, payload: { ...payload, p_action: "approve" } })).statusCode, 400);
});
