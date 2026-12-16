"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { GraduationCap, LockKeyhole, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { safeInternalRedirect } from "@/lib/safe-redirect";
import { apiRequest, ApiRequestError } from "@/lib/api";

export default function LoginForm({ persona }: { persona: "student" | "teacher" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (!isSupabaseConfigured()) {
      setErrorMessage("The Supabase project has not been connected yet.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      setErrorMessage(error.code === "user_banned" || /banned|disabled/i.test(error.message) ? "Account banned. Please contact iLearn support." : error.message);
      return;
    }

    let profile: { role: "student" | "teacher" | "admin"; teacher_verification_status: string | null } | null = null;
    if (data.session?.access_token) {
      try {
        profile = await apiRequest<{ role: "student" | "teacher" | "admin"; teacher_verification_status: string | null }>("/api/v1/me", { accessToken: data.session.access_token });
      } catch (error) {
        await supabase.auth.signOut();
        setBusy(false);
        setErrorMessage(error instanceof ApiRequestError && error.status === 403 ? "Account banned. Please contact iLearn support." : "We couldn’t load your account from the backend. Please try again.");
        return;
      }
    }
    setBusy(false);

    const requestedNext = new URL(window.location.href).searchParams.get("next");
    if (profile?.role === "admin") {
      router.replace("/admin/teachers");
      router.refresh();
      return;
    }
    const isTeacherPersona = persona === "teacher"
      || profile?.role === "teacher"
      || data.user?.user_metadata?.signup_persona === "teacher";
    const isVerifiedTeacher = profile?.role === "teacher" && profile.teacher_verification_status === "verified";
    const defaultDestination = isVerifiedTeacher
      ? "/teacher/dashboard"
      : isTeacherPersona ? "/teacher/apply" : "/";
    const destination = isTeacherPersona && !isVerifiedTeacher
      ? "/teacher/apply"
      : safeInternalRedirect(requestedNext, defaultDestination);
    router.replace(destination);
    router.refresh();
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span>iLearn<span className="brand-dot">.</span></span></Link>
        <span className="eyebrow auth-eyebrow">{persona === "teacher" ? "TEACHER SPACE" : "WELCOME BACK"}</span>
        <h1>{persona === "teacher" ? "Welcome back, teacher" : "Good to see you again"}</h1>
        <p className="auth-intro">{persona === "teacher" ? "Sign in to continue your teaching journey." : "Sign in to continue learning at your pace."}</p>
        <form className="auth-form" autoComplete="off" onSubmit={handleSubmit}>
          <label>Email address<span className="auth-input"><Mail size={16} /><input type="email" name="account-email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></span></label>
          <label>Password<span className="auth-input"><LockKeyhole size={16} /><input type="password" name="account-password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></span></label>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button className="primary-button auth-submit" disabled={busy}>{busy ? "Signing in…" : "Log in"} <span>→</span></button>
        </form>
        <p className="auth-switch">New to iLearn? <Link href={`/signup?role=${persona}`}>Create a {persona} account</Link></p>
        {persona === "student" && <p className="auth-switch teacher-signup-prompt">Want to become a teacher? <Link href="/signup?role=teacher">Apply to teach</Link></p>}
        <div className="auth-note"><LockKeyhole size={14} /> Your account is protected by secure sign-in.</div>
      </section>
      <aside className="auth-art"><span className="art-spark">✦</span><div className="book-stack"><i /><i /><i /></div><div className="art-orbit" /><span className="art-pencil">✎</span><h2>Every lesson<br />moves you forward.</h2><p>Build a learning routine that works for you.</p></aside>
    </main>
  );
}




