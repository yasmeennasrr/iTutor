import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import Fastify from "fastify";
import { ApiError, authenticatedDatabase, publicDatabase } from "./supabase.js";

const courseFields = "id,title,description,subject,curriculum,grade,delivery_type,course_price,starts_at,ends_at,teacher_id,created_at";

function allowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000,https://ilearn-phi.vercel.app")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export async function buildApp(app = Fastify({ logger: true, bodyLimit: 1_048_576 })) {

  app.setErrorHandler((error, _request, reply) => {
    const apiError = error instanceof ApiError ? error : null;
    const statusCode = apiError?.statusCode ?? 500;
    if (statusCode >= 500) app.log.error(error);
    return reply.code(statusCode).send({ error: apiError?.message ?? "The request could not be completed." });
  });

  await app.register(cors, {
    origin(origin, callback) {
      if (!origin || allowedOrigins().includes(origin)) return callback(null, true);
      return callback(new Error("Origin is not allowed."), false);
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "apikey"],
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

  app.get<{ Querystring: { curriculum?: string; grade?: string; subject?: string; limit?: number; offset?: number } }>("/api/v1/courses", {
    schema: {
      tags: ["Courses"],
      summary: "List published courses",
      querystring: {
        type: "object",
        properties: {
          curriculum: { type: "string", maxLength: 80 },
          grade: { type: "string", maxLength: 40 },
          subject: { type: "string", maxLength: 80 },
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
