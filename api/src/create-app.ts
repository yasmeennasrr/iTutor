import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import { ApiError, authenticatedDatabase, publicDatabase } from "./supabase.js";
import { functionRequestSchemas, tableBodySchema, tableQuerySchema } from "./request-schemas.js";

const courseFields = "id,title,description,subject,curriculum,grade,delivery_type,course_price,starts_at,ends_at,teacher_id,created_at";

function allowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000,https://ilearn-phi.vercel.app")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const featureApiRoutes = [
  { path: "/api/v1/account/profile", table: "profiles", methods: ["GET", "HEAD", "PATCH"] as const, name: "account profile", operation: "AccountProfile", tag: "Accounts", description: "Read or update the signed-in user's account profile." },
  { path: "/api/v1/courses/records", table: "courses", methods: ["GET", "HEAD", "POST", "PATCH"] as const, name: "course records", operation: "CourseRecords", tag: "Courses", description: "Read, create, or update course details permitted to the signed-in account." },
  { path: "/api/v1/enrollments", table: "entitlements", methods: ["GET", "HEAD"] as const, name: "course and session enrollments", operation: "Enrollments", tag: "Enrollments", description: "List course and live-session access permitted to the signed-in account." },
  { path: "/api/v1/course-resources", table: "lecture_assets", methods: ["GET", "HEAD", "POST"] as const, name: "lecture resources", operation: "CourseResources", tag: "Learning", description: "Read or attach video and resource metadata for lectures permitted to the signed-in account." },
  { path: "/api/v1/learning/lectures", table: "lectures", methods: ["GET", "HEAD", "POST", "PATCH", "DELETE"] as const, name: "course lectures", operation: "LearningLectures", tag: "Learning", description: "Read or manage lectures where the signed-in account has permission." },
  { path: "/api/v1/learning/progress", table: "learning_progress", methods: ["GET", "HEAD"] as const, name: "lecture progress", operation: "LearningProgress", tag: "Learning", description: "Read lecture progress. Use the save-lecture-progress action to record changes." },
  { path: "/api/v1/live-sessions/links", table: "live_session_links", methods: ["GET", "HEAD", "POST", "DELETE"] as const, name: "live-session meeting links", operation: "LiveSessionLinks", tag: "Live sessions", description: "Read or manage live-session meeting links permitted to the signed-in account." },
  { path: "/api/v1/live-sessions", table: "live_sessions", methods: ["GET", "HEAD", "POST", "PATCH", "DELETE"] as const, name: "live sessions", operation: "LiveSessions", tag: "Live sessions", description: "Read or manage scheduled sessions permitted to the signed-in account." },
  { path: "/api/v1/notifications", table: "notifications", methods: ["GET", "HEAD"] as const, name: "notifications", operation: "Notifications", tag: "Notifications", description: "List notifications for the signed-in account. Use mark-notification-read to mark one as read." },
  { path: "/api/v1/payments/records", table: "purchases", methods: ["GET", "HEAD"] as const, name: "payment records", operation: "PaymentRecords", tag: "Payments", description: "Read purchase, payment, and refund records permitted to the signed-in account." },
  { path: "/api/v1/quizzes/attempt-history", table: "quiz_attempts", methods: ["GET", "HEAD"] as const, name: "quiz attempt history", operation: "QuizAttemptHistory", tag: "Quizzes", description: "Read submitted quiz attempts permitted to the signed-in account." },
  { path: "/api/v1/quizzes/questions", table: "quiz_questions", methods: ["GET", "HEAD"] as const, name: "quiz questions", operation: "QuizQuestions", tag: "Quizzes", description: "Read quiz questions permitted to the signed-in account. Use save-quiz-question to create or update questions." },
  { path: "/api/v1/quizzes", table: "quizzes", methods: ["GET", "HEAD", "POST", "PATCH", "DELETE"] as const, name: "course quizzes", operation: "Quizzes", tag: "Quizzes", description: "Read or manage quizzes permitted to the signed-in account." },
  { path: "/api/v1/courses/reviews", table: "reviews", methods: ["GET", "HEAD", "POST", "PATCH"] as const, name: "course reviews", operation: "CourseReviews", tag: "Reviews", description: "Read or manage course reviews permitted to the signed-in account." },
  { path: "/api/v1/student/study-preferences", table: "student_profiles", methods: ["GET", "HEAD", "POST", "PATCH"] as const, name: "student study preferences", operation: "StudentStudyPreferences", tag: "Students", description: "Read or save curriculum, grade, and subject preferences for the signed-in student." },
  { path: "/api/v1/course-support/requests", table: "support_requests", methods: ["GET", "HEAD", "POST", "PATCH"] as const, name: "course support requests", operation: "CourseSupportRequests", tag: "Support", description: "Read or manage course-specific support requests permitted to the signed-in account." },
  { path: "/api/v1/teachers/profile", table: "teacher_profiles", methods: ["GET", "HEAD", "POST", "PATCH"] as const, name: "teacher profile and application", operation: "TeacherProfile", tag: "Teachers", description: "Read or manage teacher profile and application details permitted to the signed-in account." },
] as const;

export async function buildApp(app = Fastify({ logger: true, bodyLimit: 1_048_576, exposeHeadRoutes: false, ajv: { customOptions: { removeAdditional: false } } })) {

  app.setErrorHandler((error, _request, reply) => {
    const apiError = error instanceof ApiError ? error : null;
    const frameworkStatus = error instanceof Error && "statusCode" in error ? error.statusCode : undefined;
    const isClientError = typeof frameworkStatus === "number" && frameworkStatus >= 400 && frameworkStatus < 500;
    const statusCode = apiError?.statusCode ?? (isClientError ? frameworkStatus : 500);
    if (statusCode >= 500) app.log.error(error);
    return reply.code(statusCode).send({
      error: apiError?.message ?? (statusCode < 500 && error instanceof Error ? error.message : "The request could not be completed."),
    });
  });

  await app.register(cors, {
    origin(origin, callback) {
      if (!origin || allowedOrigins().includes(origin)) return callback(null, true);
      try {
        const parsed = new URL(origin);
        const isProjectPreview = parsed.protocol === "https:"
          && parsed.hostname.startsWith("ilearn-")
          && parsed.hostname.endsWith("-yasmeennasr-5163s-projects.vercel.app");
        if (isProjectPreview) return callback(null, true);
      } catch {
        // Reject invalid origins below.
      }
      return callback(new Error("Origin is not allowed."), false);
    },
    methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "HEAD", "OPTIONS"],
    allowedHeaders: ["Accept", "Accept-Profile", "Authorization", "Content-Profile", "Content-Type", "If-Match", "If-None-Match", "Prefer", "Range", "X-Client-Info", "X-Supabase-Api-Version", "apikey"],
    exposedHeaders: ["Content-Range", "ETag", "Location", "Preference-Applied"],
  });

  await app.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: {
        title: "iLearn API",
        description: "The authenticated application API for iLearn. Data access is constrained by the signed-in user's Supabase permissions.",
        version: "1.0.0",
      },
      tags: [
        { name: "System", description: "Service health" },
        { name: "Courses", description: "Published course discovery and course records" },
        { name: "Accounts", description: "Current signed-in account profiles" },
        { name: "Enrollments", description: "Course and live-session access" },
        { name: "Learning", description: "Lectures, resources, and student progress" },
        { name: "Live sessions", description: "Scheduled sessions and meeting links" },
        { name: "Notifications", description: "Account notifications" },
        { name: "Payments", description: "Purchases, payments, refunds, and teacher payouts" },
        { name: "Quizzes", description: "Quizzes, questions, and attempts" },
        { name: "Reviews", description: "Course reviews and reports" },
        { name: "Students", description: "Student curriculum, grade, and subject preferences" },
        { name: "Support", description: "Course-specific student support requests" },
        { name: "Teachers", description: "Teacher profiles, applications, and course management" },
        { name: "Administration", description: "Administrator account, course, and teacher application actions" },
        { name: "Teacher verification", description: "Teacher application checks and reviews" },
        { name: "Teacher profile", description: "Teacher profile updates" },
      ],
      components: {
        securitySchemes: {
          supabaseBearer: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "Paste the access token returned by Supabase Auth." },
        },
      },
    },
  });

  app.get("/health", {
    schema: {
      tags: ["System"],
      summary: "Check API availability",
      response: { 200: { type: "object", properties: { status: { type: "string", example: "ok" } }, required: ["status"] } },
    },
  }, async () => ({ status: "ok" }));

  app.get("/openapi.json", { schema: { hide: true } }, async () => app.swagger());
  const allowedTables = new Set([
    "courses", "entitlements", "lecture_assets", "lectures", "learning_progress",
    "live_session_links", "live_sessions", "notifications", "profiles", "purchases",
    "quiz_attempts", "quiz_questions", "quizzes", "reviews", "student_profiles",
    "support_requests", "teacher_profiles",
  ]);
  const allowedFunctions = new Set([
    "admin_list_accounts", "admin_moderate_course", "admin_remove_review", "admin_set_account_status",
    "auto_verify_teacher_application", "create_simulated_purchase",
    "lecture_deadline", "mark_notification_read", "record_lecture_progress",
    "request_teacher_payout", "review_teacher_application", "save_quiz_question",
    "report_course_review", "simulate_payment", "simulate_refund", "submit_quiz_attempt",
    "teacher_earnings_snapshot", "update_teacher_bio",
  ]);

  async function proxyPostgrest(request: FastifyRequest, reply: FastifyReply, resource: string, isRpc: boolean) {
    const permitted = isRpc ? allowedFunctions.has(resource) : allowedTables.has(resource);
    if (!permitted) throw new ApiError(404, "This data resource is not available through the API.");

    const authorization = request.headers.authorization;
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new ApiError(401, "Sign in to access this data.");
    await authenticatedDatabase(request);

    const databaseUrl = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!databaseUrl || !publishableKey) throw new ApiError(503, "The API database connection is not configured.");

    const upstreamPath = isRpc ? `rest/v1/rpc/${resource}` : `rest/v1/${resource}`;
    const incomingUrl = new URL(request.raw.url ?? request.url, "http://localhost");
    const upstreamUrl = `${databaseUrl.replace(/\/$/, "")}/${upstreamPath}${incomingUrl.search}`;
    const headers = new Headers();
    for (const name of ["accept", "accept-profile", "content-profile", "content-type", "if-match", "if-none-match", "prefer", "range", "x-client-info", "x-supabase-api-version"]) {
      const value = request.headers[name];
      if (typeof value === "string") headers.set(name, value);
    }
    headers.set("apikey", publishableKey);
    headers.set("authorization", `Bearer ${token}`);

    const method = request.method;
    const body = ["GET", "HEAD"].includes(method) || request.body === undefined
      ? undefined
      : typeof request.body === "string" ? request.body : JSON.stringify(request.body);

    let upstream: Response;
    try {
      upstream = await fetch(upstreamUrl, { method, headers, body });
    } catch (error) {
      request.log.error(error);
      throw new ApiError(502, "The database service could not be reached.");
    }

    for (const name of ["content-type", "content-range", "etag", "location", "preference-applied", "cache-control"]) {
      const value = upstream.headers.get(name);
      if (value) reply.header(name, value);
    }
    const responseBody = method === "HEAD" || upstream.status === 204 ? undefined : await upstream.text();
    return reply.code(upstream.status).send(responseBody);
  }

  const tableOperations = [
    { method: "GET", operation: "list", verb: "List" },
    { method: "HEAD", operation: "check", verb: "Check" },
    { method: "POST", operation: "create", verb: "Create" },
    { method: "PATCH", operation: "update", verb: "Update" },
    { method: "PUT", operation: "replace", verb: "Replace" },
    { method: "DELETE", operation: "delete", verb: "Delete" },
  ] as const;

  // Publish a concrete, discoverable path for every permitted table operation.
  for (const table of allowedTables) {
    const displayName = table.replaceAll("_", " ");
    const path = `/api/v1/data/${table}`;
    for (const operation of tableOperations) {
      app.route({
        method: operation.method,
        url: path,
        schema: {
          tags: ["Data"],
          operationId: `${operation.operation}${table.split("_").map((part) => part[0].toUpperCase() + part.slice(1)).join("")}`,
          summary: `${operation.verb} ${displayName} records`,
          description: `Access the ${displayName} table as the signed-in user. PostgreSQL row-level security and database constraints are enforced.`,
          security: [{ supabaseBearer: [] }],
          querystring: tableQuerySchema(table),
          ...(tableBodySchema(table, operation.method) ? { body: tableBodySchema(table, operation.method) } : {}),
        },
        handler: async (request, reply) => proxyPostgrest(request, reply, table, false),
      });
    }
  }

  // Keep the generic endpoints available for older app builds, but use the named paths above in Swagger.
  app.route<{ Params: { table: string } }>({
    method: ["GET", "POST", "PATCH", "PUT", "DELETE", "HEAD"],
    url: "/api/v1/data/:table",
    schema: { hide: true },
    handler: async (request, reply) => proxyPostgrest(request, reply, request.params.table, false),
  });

  const operationNames = {
    GET: "list",
    HEAD: "check",
    POST: "create",
    PATCH: "update",
    PUT: "replace",
    DELETE: "delete",
  } as const;
  for (const feature of featureApiRoutes) {
    for (const method of feature.methods) {
      app.route({
        method,
        url: feature.path,
        schema: {
          tags: [feature.tag],
          operationId: `${operationNames[method]}${feature.operation}`,
          summary: `${operationNames[method][0].toUpperCase()}${operationNames[method].slice(1)} ${feature.name}`,
          description: `${feature.description} Database row-level security and constraints apply.`,
          security: [{ supabaseBearer: [] }],
          querystring: tableQuerySchema(feature.table),
          ...(tableBodySchema(feature.table, method) ? { body: tableBodySchema(feature.table, method) } : {}),
        },
        handler: async (request, reply) => proxyPostgrest(request, reply, feature.table, false),
      });
    }
  }

  const namedFunctions = [
    { name: "admin_list_accounts", path: "/api/v1/admin/accounts/search", tag: "Administration", summary: "Search student and teacher accounts" },
    { name: "admin_remove_review", path: "/api/v1/admin/reviews/remove", tag: "Administration", summary: "Remove a flagged review" },
    { name: "admin_moderate_course", path: "/api/v1/admin/courses/moderate", tag: "Administration", summary: "Flag or remove a course" },
    { name: "admin_set_account_status", path: "/api/v1/admin/accounts/status", tag: "Administration", summary: "Ban or reactivate an account" },
    { name: "auto_verify_teacher_application", path: "/api/v1/teachers/applications/auto-verify", tag: "Teacher verification", summary: "Check a teacher application automatically" },
    { name: "create_simulated_purchase", path: "/api/v1/payments/purchases", tag: "Payments", summary: "Create a course or lecture purchase" },
    { name: "lecture_deadline", path: "/api/v1/learning/lectures/deadline", tag: "Learning", summary: "Get a lecture completion deadline" },
    { name: "mark_notification_read", path: "/api/v1/notifications/mark-read", tag: "Notifications", summary: "Mark a notification as read" },
    { name: "record_lecture_progress", path: "/api/v1/learning/lectures/progress", tag: "Learning", summary: "Save lecture watching progress" },
    { name: "request_teacher_payout", path: "/api/v1/teachers/payouts/request", tag: "Payments", summary: "Request an available teacher payout" },
    { name: "review_teacher_application", path: "/api/v1/admin/teachers/applications/review", tag: "Administration", summary: "Record an administrator's teacher review" },
    { name: "save_quiz_question", path: "/api/v1/teachers/quizzes/questions", tag: "Quizzes", summary: "Create or update a quiz question" },
    { name: "report_course_review", path: "/api/v1/reviews/report", tag: "Reviews", summary: "Flag a course review for administrator attention" },
    { name: "simulate_payment", path: "/api/v1/payments/complete", tag: "Payments", summary: "Complete a course or lecture payment" },
    { name: "simulate_refund", path: "/api/v1/admin/payments/refund", tag: "Payments", summary: "Issue a refund for a purchase" },
    { name: "submit_quiz_attempt", path: "/api/v1/quizzes/attempts", tag: "Quizzes", summary: "Submit answers for a quiz attempt" },
    { name: "teacher_earnings_snapshot", path: "/api/v1/teachers/earnings/summary", tag: "Payments", summary: "View the teacher earnings summary" },
    { name: "update_teacher_bio", path: "/api/v1/teachers/profile/about", tag: "Teacher profile", summary: "Update the teacher profile introduction" },
  ] as const;

  for (const fn of namedFunctions) {
    app.post(fn.path, {
      schema: {
        tags: [fn.tag],
        operationId: fn.name,
        summary: fn.summary,
        description: "Runs with the signed-in account's database permissions. Database rules and row-level security still apply.",
        security: [{ supabaseBearer: [] }],
        body: functionRequestSchemas[fn.name],
      },
    }, async (request, reply) => proxyPostgrest(request, reply, fn.name, true));
  }

  // Backward compatibility for previously deployed clients; omitted from professor-facing docs.
  app.route<{ Params: { function: string } }>({
    method: ["POST"],
    url: "/api/v1/rpc/:function",
    schema: { hide: true },
    handler: async (request, reply) => proxyPostgrest(request, reply, request.params.function, true),
  });


  app.get<{ Querystring: { curriculum?: string; grade?: string; subject?: string; limit?: number; offset?: number } }>("/api/v1/courses", {
    schema: {
      tags: ["Courses"],
      summary: "List published courses",
      querystring: {
        type: "object",
        properties: {
          curriculum: { type: "string", enum: ["Egyptian Thanaweya Amma", "Cambridge IGCSE / A-Level", "International Baccalaureate", "American Diploma / SAT", "Canadian curriculum", "French Baccalauréat", "German Abitur"] },
          grade: { type: "string", enum: ["Grade 9", "Grade 10", "Grade 11", "Grade 12", "A-Level Year 1", "A-Level Year 2"] },
          subject: { type: "string", enum: ["Mathematics", "Biology", "Physics", "Chemistry", "English"] },
          limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
          offset: { type: "integer", minimum: 0, default: 0 },
        },
      },
      response: {
        200: {
          type: "object",
          properties: {
            data: { type: "array", items: { type: "object", additionalProperties: true } },
            count: { type: "integer" },
            limit: { type: "integer" },
            offset: { type: "integer" },
          },
          required: ["data", "count", "limit", "offset"],
        },
      },
    },
  }, async (request) => {
    const limit = Math.min(Math.max(Number(request.query.limit ?? 20), 1), 50);
    const offset = Math.max(Number(request.query.offset ?? 0), 0);
    let query = publicDatabase().from("courses").select(courseFields, { count: "exact" }).eq("status", "published");
    if (request.query.curriculum) query = query.eq("curriculum", request.query.curriculum);
    if (request.query.grade) query = query.eq("grade", request.query.grade);
    if (request.query.subject) query = query.eq("subject", request.query.subject);
    const { data, error, count } = await query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
    if (error) throw new ApiError(500, "Published courses could not be loaded.");
    return { data: data ?? [], count: count ?? 0, limit, offset };
  });

  app.get("/api/v1/me", {
    schema: {
      tags: ["Account"],
      summary: "Get the current account profile",
      security: [{ supabaseBearer: [] }],
      response: {
        200: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            full_name: { type: "string" },
            role: { type: "string", enum: ["student", "teacher", "admin"] },
            account_status: { type: "string", enum: ["active", "suspended"] },
            teacher_verification_status: { type: ["string", "null"], enum: ["pending", "under_review", "verified", "rejected", "suspended", null] },
          },
          required: ["id", "full_name", "role", "account_status", "teacher_verification_status"],
        },
      },
    },
  }, async (request) => {
    const { db, user } = await authenticatedDatabase(request);
    const { data, error } = await db.from("profiles").select("id,full_name,role,account_status").eq("id", user.id).maybeSingle();
    if (error) throw new ApiError(500, "The account profile could not be loaded.");
    if (!data) throw new ApiError(404, "The account profile was not found.");
    const { data: teacherProfile, error: teacherError } = await db
      .from("teacher_profiles")
      .select("verification_status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (teacherError) throw new ApiError(500, "The teacher verification status could not be loaded.");
    return { ...data, teacher_verification_status: teacherProfile?.verification_status ?? null };
  });

  app.get("/docs", { schema: { hide: true } }, async (_request, reply) => reply.type("text/html; charset=utf-8").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>iLearn API Documentation</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.32.6/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5.32.6/swagger-ui-bundle.js"></script>
    <script>
      window.onload = () => window.ui = SwaggerUIBundle({ url: "/openapi.json", dom_id: "#swagger-ui", deepLinking: true });
    </script>
  </body>
</html>`));

  return app;
}
