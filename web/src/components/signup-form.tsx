"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { GraduationCap, LockKeyhole, Mail, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function SignupForm({ persona }: { persona: "student" | "teacher" }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");
    if (!isSupabaseConfigured()) {
      setErrorMessage("The Supabase project has not been connected yet.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, signup_persona: persona },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${persona === "teacher" ? "/teacher/apply" : "/onboarding"}`,
      },
    });
    setBusy(false);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    if (data.session) {
      router.replace(persona === "teacher" ? "/teacher/apply" : "/onboarding");
      router.refresh();
      return;
    }
    setMessage(persona === "teacher"
      ? "Check your email to confirm your account, then sign in to submit your teacher application."
      : "Check your email to confirm your account, then sign in to finish onboarding.");
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span>iLearn<span className="brand-dot">.</span></span></Link>
        <span className="eyebrow auth-eyebrow">{persona === "teacher" ? "JOIN OUR TEACHING COMMUNITY" : "START YOUR JOURNEY"}</span>
        <h1>Create your {persona} account</h1>
        <p className="auth-intro">{persona === "teacher" ? "Start your application and share your expertise with students." : "One account for your courses, progress, and live classes."}</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Full name<span className="auth-input"><UserRound size={16} /><input autoComplete="name" required value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></span></label>
          <label>Email address<span className="auth-input"><Mail size={16} /><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></span></label>
          <label>Password<span className="auth-input"><LockKeyhole size={16} /><input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></span></label>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          {message && <p className="success-message" role="status">{message}</p>}
          <button className="primary-button auth-submit" disabled={busy}>{busy ? "Creating account…" : "Create account"} <span>→</span></button>
        </form>
        <p className="auth-switch">Already have an account? <Link href={`/login?role=${persona}&next=${encodeURIComponent(persona === "teacher" ? "/teacher/apply" : "/onboarding")}`}>Log in</Link></p>
        {persona === "student" ? <p className="auth-switch teacher-signup-prompt">Want to become a teacher? <Link href="/signup?role=teacher">Apply to teach</Link></p> : <p className="auth-switch">Joining as a student? <Link href="/signup?role=student">Create a student account</Link></p>}
        <div className="auth-note"><LockKeyhole size={14} /> Teacher accounts are reviewed before course publishing.</div>
      </section>
      <aside className="auth-art"><span className="art-spark">✦</span><div className="book-stack"><i /><i /><i /></div><div className="art-orbit" /><span className="art-pencil">✎</span><h2>Find the right course.<br />Find your momentum.</h2><p>Choose your learning path and take it one step at a time.</p></aside>
    </main>
  );
}


