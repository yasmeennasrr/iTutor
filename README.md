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

## MVP decisions preserved

- Student, teacher, and administrator roles; no TA persona in the MVP.
- Catch-up deadline = publication time + normal completion window + elapsed time since publication, capped at the course end.
- Video completion requires watching at least 75%.
- Prerequisite assessments require a pass and respect the teacher-configured retake count.
- Live-only courses support whole-course or individual-session purchases; a course purchase covers all included sessions.
- Payments and refunds are simulated.
- iLearn’s internal calendar is the source of truth.
- Course support requests are tied to the specific course and teacher.
