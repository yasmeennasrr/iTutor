"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Database, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type SeedResult = {
  success: boolean;
  alreadySeeded?: boolean;
  summary?: Record<string, number>;
  demoPassword?: string;
  demoLogins?: string[];
  error?: string;
};

export default function DemoDataPage() {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SeedResult | null>(null);

  useEffect(() => {
    void Promise.resolve().then(async () => {
      if (!isSupabaseConfigured()) { setError("Supabase is not connected."); setAdmin(false); return; }
      const db = createClient();
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) { setError("Sign in with the administrator account to load demo data."); setAdmin(false); return; }
      const { data: profile, error: profileError } = await db.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
      if (profileError || profile?.role !== "admin" || profile.account_status !== "active") {
        setError(profileError?.message || "Administrator access is required.");
        setAdmin(false);
        return;
      }
      setAdmin(true);
    });
  }, []);

  async function seed() {
    setBusy(true); setError("");
    const { data, error: invokeError } = await createClient().functions.invoke<SeedResult>("seed-demo-data", { body: {} });
    setBusy(false);
    if (invokeError) { setError(invokeError.message); return; }
    if (!data?.success) { setError(data?.error || "Could not load demo data."); return; }
    setResult(data);
  }

  async function copyAccounts() {
    if (!result?.demoLogins?.length || !result.demoPassword) return;
    const text = result.demoLogins.map((email) => email + "  |  " + result.demoPassword).join("\n");
    await navigator.clipboard.writeText(text);
  }

  return <main className="simple-page teacher-workspace-page">
    <section className="teacher-page-content teacher-dashboard teacher-section-page">
      <Link className="text-link" href="/admin/teachers"><ArrowLeft size={15} /> Back to administration</Link>
      <div className="teacher-dashboard-heading">
        <div><span className="eyebrow"><Database size={14} /> DEMO DATA</span><h1>Load professor test data</h1><p className="application-intro">Create fictional student and teacher accounts, populated courses, assessments, enrollments, and simulated payments.</p></div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {admin === null && <p role="status">Checking administrator access…</p>}
      {admin === false && <Link className="primary-button" href="/login?next=%2Fadmin%2Fdemo-data">Sign in</Link>}
      {admin && !result && <section className="application-card teacher-course-form">
        <h2>What will be added</h2>
        <ul>
          <li>12 fictional teacher accounts and 39 fictional student accounts.</li>
          <li>28 courses with lesson notes, empty video slots, quizzes, and live sessions.</li>
          <li>Three teacher applications awaiting human review and three flagged courses.</li>
          <li>Student enrollments, progress, reviews, support requests, and simulated paid purchases.</li>
          <li>Fictional profile portraits and sample credential documents clearly marked as demo content.</li>
        </ul>
        <p>Your existing admin, Yasmeen, and Omar accounts keep their current login details. The seed runs once and does not delete existing data.</p>
        <button className="primary-button" disabled={busy} onClick={() => void seed()}><ShieldCheck size={15} /> {busy ? "Loading demo data…" : "Load demo data"}</button>
      </section>}
      {result && <section className="application-card teacher-course-form" aria-live="polite">
        <h2>{result.alreadySeeded ? "Demo data is already loaded" : "Demo data loaded"}</h2>
        <div className="admin-stat-grid">
          {Object.entries(result.summary ?? {}).slice(0, 8).map(([label, value]) => <article key={label}><strong>{Number(value).toLocaleString()}</strong><span>{label.replaceAll(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}</span></article>)}
        </div>
        <h3>Fictional account sign-ins</h3>
        <p>These new demo accounts share the password <strong>{result.demoPassword}</strong>. This password is only for fictional demo accounts. Your existing accounts keep their own passwords.</p>
        <button className="secondary-button" onClick={() => void copyAccounts()}>Copy demo account list</button>
        <div className="admin-credential-list">{(result.demoLogins ?? []).map((email) => <div key={email}><span><strong>{email}</strong></span><span>Shared demo password</span></div>)}</div>
        <p className="application-intro">All payments, sessions, portraits, reviews, and credentials in this dataset are fictional. Sample videos are intentionally empty.</p>
        <Link className="primary-button" href="/admin/teachers">Open administration</Link>
      </section>}
    </section>
  </main>;
}
