import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import Fastify from "fastify";
import { buildApp, featureApiRoutes } from "./create-app.js";

const validToken = "valid-test-token";
const userId = "11111111-1111-4111-8111-111111111111";
const tables = [
  "courses", "entitlements", "lecture_assets", "lectures", "learning_progress",
  "live_session_links", "live_sessions", "notifications", "profiles", "purchases",
  "quiz_attempts", "quiz_questions", "quizzes", "reviews", "student_profiles",
  "support_requests", "teacher_profiles",
];
const rpcEndpoints = [
  ["/api/v1/admin/accounts/search", "admin_list_accounts"],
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
    if (upstreamFailure) return jsonResponse({ message: "Database policy denied the request" }, 403);
    if (method === "HEAD") return new Response(null, { status: 200, headers: { "content-range": "0-0/1" } });
    if (requestUrl.pathname === "/rest/v1/courses") {
      return jsonResponse([], 200, { "content-range": "0-0/0" });
    }
    if (requestUrl.pathname === "/rest/v1/profiles") {
      return missingProfile
        ? jsonResponse([])
        : jsonResponse({ id: userId, full_name: "Test Student", role: "student", account_status: "active" });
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
      assert.ok(operation, `Swagger should document ${method} ${feature.path}`);
      assert.ok(operation.operationId);
      assert.ok(operation.summary.includes(feature.name));
      assert.ok(operation.security);
    }
  }
  const courseParameters = spec.paths["/api/v1/courses"].get.parameters;
  for (const [name, expected] of Object.entries({
    curriculum: ["Egyptian Thanaweya Amma", "Cambridge IGCSE / A-Level", "International Baccalaureate", "American Diploma / SAT", "Canadian curriculum", "French Baccalauréat", "German Abitur", "IELTS / TOEFL"],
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
      const payload = ["POST", "PATCH", "PUT"].includes(method) ? { title: "API test" } : undefined;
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
      const payload = ["POST", "PATCH", "PUT"].includes(method) ? { test: true } : undefined;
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
      payload: { test: true },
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
});

test("unknown resources and functions are rejected, and the named APIs preserve upstream error responses", async () => {
  assert.equal((await app.inject({ method: "GET", url: "/api/v1/data/not_a_table", headers: { authorization: `Bearer ${validToken}` } })).statusCode, 404);
  assert.equal((await app.inject({ method: "POST", url: "/api/v1/rpc/not_a_function", headers: { authorization: `Bearer ${validToken}` }, payload: {} })).statusCode, 404);
});
