import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import { ApiError, authenticatedDatabase, publicDatabase } from "./supabase.js";

const courseFields = "id,title,description,subject,curriculum,grade,delivery_type,course_price,starts_at,ends_at,teacher_id,created_at";

function allowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000,https://ilearn-phi.vercel.app")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const featureApiRoutes = [
  { path: "/api/v1/account/profile", table: "profiles", methods: ["GET", "PATCH"] as const, name: "account profile", operation: "AccountProfile", tag: "Account", description: "Read or update the signed-in user's account profile." },
  { path: "/api/v1/student/study-preferences", table: "student_profiles", methods: ["GET", "POST", "PATCH"] as const, name: "student study preferences", operation: "StudentStudyPreferences", tag: "Student", description: "Read or save the student's curriculum, grade, and subject preferences." },
  { path: "/api/v1/student/enrollments", table: "entitlements", methods: ["GET"] as const, name: "student course and session enrollments", operation: "StudentEnrollments", tag: "Student", description: "List course and live-session access for the signed-in student." },
  { path: "/api/v1/student/learning-progress", table: "learning_progress", methods: ["GET"] as const, name: "student learning progress", operation: "StudentLearningProgress", tag: "Learning", description: "Read the signed-in student's lecture progress. Use the save-lecture-progress action to record progress." },
  { path: "/api/v1/student/calendar/sessions", table: "live_sessions", methods: ["GET"] as const, name: "student calendar sessions", operation: "StudentCalendarSessions", tag: "Calendar", description: "List scheduled live sessions available to the signed-in student." },
  { path: "/api/v1/student/notifications", table: "notifications", methods: ["GET"] as const, name: "student notifications", operation: "StudentNotifications", tag: "Notifications", description: "List notifications for the signed-in student." },
  { path: "/api/v1/student/payment-history", table: "purchases", methods: ["GET"] as const, name: "student payment history", operation: "StudentPaymentHistory", tag: "Payments", description: "Read purchase and payment records visible to the signed-in student." },
  { path: "/api/v1/student/quiz-attempts", table: "quiz_attempts", methods: ["GET"] as const, name: "student quiz attempts", operation: "StudentQuizAttempts", tag: "Assessments", description: "Read the signed-in student's submitted quiz attempts." },
  { path: "/api/v1/student/reviews", table: "reviews", methods: ["GET", "POST", "PATCH"] as const, name: "student course reviews", operation: "StudentCourseReviews", tag: "Reviews", description: "Read or submit the signed-in student's course reviews." },
  { path: "/api/v1/student/support-requests", table: "support_requests", methods: ["GET", "POST"] as const, name: "student course support requests", operation: "StudentSupportRequests", tag: "Support", description: "List or create course-specific support requests for the signed-in student." },
  { path: "/api/v1/teacher/profile", table: "teacher_profiles", methods: ["GET", "POST", "PATCH"] as const, name: "teacher profile and application", operation: "TeacherProfile", tag: "Teacher", description: "Read or update the signed-in teacher's profile and application details." },
  { path: "/api/v1/teacher/courses", table: "courses", methods: ["GET", "POST", "PATCH"] as const, name: "teacher courses", operation: "TeacherCourses", tag: "Teacher", description: "List, create, or update courses owned by the signed-in teacher." },
  { path: "/api/v1/teacher/lectures", table: "lectures", methods: ["GET", "POST", "PATCH", "DELETE"] as const, name: "teacher course lectures", operation: "TeacherLectures", tag: "Teacher", description: "Manage lectures in courses owned by the signed-in teacher." },
  { path: "/api/v1/teacher/course-resources", table: "lecture_assets", methods: ["GET", "POST"] as const, name: "teacher course resources", operation: "TeacherCourseResources", tag: "Teacher", description: "Read or attach lecture video and resource metadata for owned courses." },
  { path: "/api/v1/teacher/live-sessions", table: "live_sessions", methods: ["GET", "POST", "PATCH", "DELETE"] as const, name: "teacher live sessions", operation: "TeacherLiveSessions", tag: "Teacher", description: "Schedule and manage live sessions for courses owned by the signed-in teacher." },
  { path: "/api/v1/teacher/live-session-links", table: "live_session_links", methods: ["GET", "POST", "DELETE"] as const, name: "teacher live-session meeting links", operation: "TeacherLiveSessionLinks", tag: "Teacher", description: "Manage meeting links for live sessions owned by the signed-in teacher." },
  { path: "/api/v1/teacher/quizzes", table: "quizzes", methods: ["GET", "POST", "PATCH", "DELETE"] as const, name: "teacher course quizzes", operation: "TeacherQuizzes", tag: "Assessments", description: "Create and manage quizzes for courses owned by the signed-in teacher." },
  { path: "/api/v1/teacher/quiz-questions", table: "quiz_questions", methods: ["GET", "POST", "PATCH", "DELETE"] as const, name: "teacher quiz questions", operation: "TeacherQuizQuestions", tag: "Assessments", description: "Read or manage questions for quizzes owned by the signed-in teacher." },
  { path: "/api/v1/teacher/support-requests", table: "support_requests", methods: ["GET", "PATCH"] as const, name: "teacher student-support requests", operation: "TeacherSupportRequests", tag: "Support", description: "Review and update support requests for courses owned by the signed-in teacher." },
  { path: "/api/v1/admin/accounts", table: "profiles", methods: ["GET", "PATCH"] as const, name: "administrator account management", operation: "AdminAccounts", tag: "Administration", description: "Search accounts and change account status using administrator permissions." },
  { path: "/api/v1/admin/teacher-applications", table: "teacher_profiles", methods: ["GET", "PATCH"] as const, name: "administrator teacher-application review", operation: "AdminTeacherApplications", tag: "Administration", description: "View teacher applications awaiting administrator review." },
  { path: "/api/v1/admin/course-reports", table: "courses", methods: ["GET", "PATCH"] as const, name: "administrator course moderation", operation: "AdminCourseModeration", tag: "Administration", description: "Review course status and moderation details." },
  { path: "/api/v1/admin/reported-reviews", table: "reviews", methods: ["GET", "PATCH"] as const, name: "administrator reported reviews", operation: "AdminReportedReviews", tag: "Administration", description: "View reviews flagged for administrator attention." },
  { path: "/api/v1/admin/payments", table: "purchases", methods: ["GET"] as const, name: "administrator payment records", operation: "AdminPayments", tag: "Administration", description: "Review purchase, payment, and refund records." },
] as const;

export async function buildApp(app = Fastify({ logger: true, bodyLimit: 1_048_576, exposeHeadRoutes: false })) {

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
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "HEAD", "OPTIONS"],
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
        { name: "Courses", description: "Published course discovery" },
        { name: "Account", description: "Current signed-in account" },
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
    "admin_list_accounts", "admin_moderate_course", "admin_set_account_status",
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
          querystring: { type: "object", additionalProperties: true },
          ...(operation.method === "POST" || operation.method === "PATCH" || operation.method === "PUT"
            ? { body: { type: "object", additionalProperties: true } }
            : {}),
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
          querystring: { type: "object", additionalProperties: true },
          ...(method === "POST" || method === "PATCH" || method === "PUT"
            ? { body: { type: "object", additionalProperties: true } }
            : {}),
        },
        handler: async (request, reply) => proxyPostgrest(request, reply, feature.table, false),
      });
    }
  }

  const namedFunctions = [
    { name: "admin_list_accounts", path: "/api/v1/admin/accounts/search", tag: "Administration", summary: "Search student and teacher accounts" },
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
        body: { type: "object", additionalProperties: true },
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
          curriculum: { type: "string", enum: ["Egyptian Thanaweya Amma", "Cambridge IGCSE / A-Level", "International Baccalaureate", "American Diploma / SAT", "Canadian curriculum", "French Baccalauréat", "German Abitur", "IELTS / TOEFL"] },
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
