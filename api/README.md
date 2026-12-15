# iLearn API

This service provides the HTTP API used by the iLearn frontend and the Swagger interface used to inspect and try its endpoints.

## Local development

1. Install Node.js 24.
2. Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm ci` and `npm run dev`.

The API listens at `http://localhost:4000`. Swagger UI is at `/docs`; the OpenAPI JSON is at `/openapi.json`.

## Initial endpoints

- `GET /health`: service health.
- `GET /api/v1/courses`: published course catalog with optional curriculum, grade, and subject filters.
- `GET /api/v1/me`: the signed-in user's profile. Swagger's Authorize control accepts a Supabase Auth access token.

Authenticated requests are verified with Supabase Auth. Database queries use the caller's access token, so the existing PostgreSQL row-level security policies continue to apply. The API never uses the Supabase service-role key.

The existing frontend has not yet been migrated to these endpoints. Features will move from direct Supabase access in small, reviewable steps while preserving the current app behavior.
