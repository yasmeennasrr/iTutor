# iLearn

iLearn is a browser-based tutoring and revision platform. The MVP is being built as a Next.js web app with Supabase PostgreSQL and Vercel hosting. Teaching Assistants are deferred beyond the MVP.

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

## Quality gate

GitHub Actions runs lint, TypeScript checks, business-rule tests, and a production build for pull requests targeting `main`. Configure the `iLearn Quality Gate` status check as required on `main` so a pull request cannot merge until CI passes.

## MVP decisions preserved

- Student, teacher, and administrator roles; no TA persona in the MVP.
- Catch-up deadline = publication time + normal completion window + elapsed time since publication, capped at the course end.
- Video completion requires watching at least 75%.
- Prerequisite assessments require a pass and respect the teacher-configured retake count.
- Live-only courses support whole-course or individual-session purchases; a course purchase covers all included sessions.
- Payments and refunds are simulated.
- iLearn’s internal calendar is the source of truth.
- Course support requests are tied to the specific course and teacher.

