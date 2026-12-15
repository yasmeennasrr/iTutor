# iLearn

iLearn is a browser-based tutoring and revision platform. The MVP is being built as a Next.js web app with Supabase PostgreSQL and Vercel hosting. Teaching Assistants are deferred beyond the MVP.

## Frontend, API, and database

The project is being split into independently deployed services in this repository: `web/` is the Next.js frontend, `api/` is the TypeScript Fastify backend with Swagger documentation, and `supabase/` contains the PostgreSQL schema and migrations.

The Next.js app uses Supabase Auth for sign-in and session management. Browser database reads, writes, and RPC calls are routed through the Fastify API; the API verifies the user's session and forwards the request with that identity so PostgreSQL row-level security and constraints continue to apply. Course discovery and account profile also have documented domain endpoints. Course files use Supabase Storage with its existing authenticated storage policies.

The API is deployed separately and Swagger UI is served at `/docs`; OpenAPI JSON is at `/openapi.json`. Protected operations receive the signed-in user's token automatically from the app. Anyone can open the docs and try the public health and course endpoints without a token.

For local API development, copy `api/.env.example` to `api/.env`, set the Supabase URL and publishable key, then run `npm ci` and `npm run dev` from `api/`. The API uses the caller's Supabase access token and relies on database row-level security. It does not use a service-role key.

## Local setup

1. Install Node.js 24.
2. Copy `web/.env.example` to `web/.env.local`.
3. Add the Supabase project URL and publishable key.
4. Apply the SQL migrations in `supabase/migrations` to the Supabase project.
5. Run the web app:

```sh
cd web
npm ci
npm run dev
```

Open http://localhost:3000.

## First administrator and teacher test flow

A fresh project has no administrator, so teacher applications cannot be reviewed until the first administrator is bootstrapped.

1. Create a normal iLearn account for the person who will administer the project, then confirm its email.
2. Apply all migrations in `supabase/migrations`.
3. Open `supabase/bootstrap_first_admin.sql`, replace `REPLACE_WITH_CONFIRMED_ADMIN_EMAIL` with that account's confirmed email, and review the account address.
4. Run the script once in the Supabase SQL Editor as the project owner. The script temporarily disables only the role-guard trigger inside a transaction and restores it before committing.

The bootstrap script is a one-time owner operation. Never expose admin promotion through public signup or an application screen.

## Professor demo catalog

For a non-production Supabase project, run `supabase/demo_catalog.sql` in the SQL Editor as project owner after the first administrator is bootstrapped. It creates a published recorded Biology course with a prerequisite exam and practice quiz, plus a live-only Mathematics course with two upcoming sessions. It does not create student accounts, purchases, entitlements, or progress.

Then sign up and confirm a separate student account. Use that account to find both courses, try the simulated full-course checkout, test the individual live-session option, take the prerequisite and practice quizzes, and test the lesson player, calendar, support, review, and saved progress. The demo lecture uses a short public sample video to exercise playback; replace it with course media before launch. Demo sessions have no real meeting links.

To exercise teacher verification as well, use a separate student account to submit an application. The administrator can review it, after which that verified teacher can create and publish a course through the teacher workspace.

Do not run demo seed data in production. The script uses stable IDs and can be rerun to refresh the same two sample courses.

## Quality gate

GitHub Actions runs lint, TypeScript checks, business-rule tests, and a production build for pull requests. Configure the `iLearn Quality Gate` status check as required on `main` so a pull request cannot merge until CI passes.

## Vercel deployments

The GitHub Actions workflow can deploy a shareable Vercel preview for each same-repository pull request after the quality gate passes. It can also deploy production after a verified push to `main`.

1. Create a Vercel project for this repository and set its root directory to `web`.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the Vercel Preview and Production environments.
3. In GitHub Actions repository variables, set `VERCEL_DEPLOY_ENABLED` to `true`.
4. Add the GitHub Actions secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`.
5. Require the `iLearn Quality Gate` check on `main` and feature branches before merging. Share the preview URL printed in the GitHub Actions deployment run with the professor.

Apply the Supabase migrations before the first deployment. Bootstrap the first administrator and seed the demo catalog only in a non-production project, following the setup instructions above.

## MVP decisions preserved

- Student, teacher, and administrator roles; no TA persona in the MVP.
- Catch-up deadline = publication time + normal completion window + elapsed time since publication, capped at the course end.
- Video completion requires watching at least 75%.
- Prerequisite assessments require a pass and respect the teacher-configured retake count.
- Live-only courses support whole-course or individual-session purchases; a course purchase covers all included sessions.
- Payments and refunds are simulated.
- iLearn’s internal calendar is the source of truth.
- Course support requests are tied to the specific course and teacher.
