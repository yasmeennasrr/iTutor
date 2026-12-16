# iLearn API

This service provides the HTTP API used by the iLearn frontend and the Swagger interface used to inspect and try its endpoints.

## Local development

1. Install Node.js 24.
2. Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm ci` and `npm run dev`.

The API listens at `http://localhost:4000`. Swagger UI is at `/docs`; the OpenAPI JSON is at `/openapi.json`.

## Endpoints

- `GET /health`: service health.
- `GET /api/v1/courses`: public published-course catalog with curriculum, grade, and subject filters.
- `GET /api/v1/me`: current profile and teacher verification status (requires sign-in).
- `/api/v1/data/{table}`: authenticated reads and writes for the allowlisted application tables.
- `POST /api/v1/rpc/{function}`: authenticated calls to allowlisted application database functions.

Swagger UI is at `/docs`. It can be opened without an account; health and published-course routes are public. Use the iLearn sign-in form on the Swagger page to authorize protected routes with an existing account. The token stays in the page session. The web app attaches its current user's token automatically.

All database gateway requests are verified with Supabase Auth and forwarded with the caller's identity, so PostgreSQL row-level security and database constraints remain in effect. The API does not use a service-role key. Course file uploads and downloads use Supabase Storage's own authenticated policies.
