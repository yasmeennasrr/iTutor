import { Suspense } from "react";
import LoginForm from "@/components/login-form";

async function LoginRoute({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return <LoginForm persona={role === "teacher" ? "teacher" : "student"} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  return <Suspense fallback={<main className="auth-page"><section className="auth-card" role="status">Loading sign-in…</section></main>}><LoginRoute searchParams={searchParams} /></Suspense>;
}
