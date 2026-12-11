import { Suspense } from "react";
import SignupForm from "@/components/signup-form";

async function SignupRoute({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return <SignupForm persona={role === "teacher" ? "teacher" : "student"} />;
}

export default function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  return <Suspense fallback={<main className="auth-page"><section className="auth-card" role="status">Loading sign-up…</section></main>}><SignupRoute searchParams={searchParams} /></Suspense>;
}
