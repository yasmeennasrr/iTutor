"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CircleDollarSign, Clock3, WalletCards } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function TeacherEarningsPage() {
  const [courseCount, setCourseCount] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { void (async () => { if (!isSupabaseConfigured()) { setError("Connect Supabase to open earnings."); setLoading(false); return; } const db = createClient(); const { data: { user } } = await db.auth.getUser(); if (!user) { setError("Sign in with your teacher account to continue."); setLoading(false); return; } const { count, error: queryError } = await db.from("courses").select("id", { count: "exact", head: true }).eq("teacher_id", user.id); if (queryError) setError(queryError.message); else setCourseCount(count ?? 0); setLoading(false); })(); }, []);
  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content teacher-dashboard teacher-section-page">
    <div className="teacher-dashboard-heading"><div><span className="eyebrow"><CircleDollarSign size={14} /> TEACHER EARNINGS</span><h1>Earnings & payouts</h1><p className="application-intro">View your revenue and payout activity.</p></div><button className="primary-button" disabled title="Payouts are planned for a later release">Request payout <ArrowRight size={14} /></button></div>
    {error && <p className="form-error" role="alert">{error}</p>}{loading && <p role="status">Loading earnings…</p>}
    {!loading && !error && <><div className="teacher-dashboard-stats teacher-earnings-stats"><article className="teacher-stat-card teacher-stat-pink"><span className="teacher-stat-icon"><CircleDollarSign size={18} /></span><strong>—</strong><span>Total earnings</span></article><article className="teacher-stat-card teacher-stat-purple"><span className="teacher-stat-icon teacher-stat-blue"><Clock3 size={18} /></span><strong>—</strong><span>This month</span></article><article className="teacher-stat-card teacher-stat-blue"><span className="teacher-stat-icon teacher-stat-mint"><WalletCards size={18} /></span><strong>—</strong><span>Available for payout</span></article></div><section className="application-card teacher-analytics-card"><div className="section-heading"><div><div className="section-kicker">TRANSACTION HISTORY</div><h2>Simulated sales</h2></div><span className="analytics-period">{courseCount} {courseCount === 1 ? "course" : "courses"}</span></div><div className="empty-state">Earnings and payout totals aren’t connected yet. Payments are simulated in the MVP; teacher payout requests and earnings automation are part of a later release.</div></section><p className="analytics-data-note">No real money is collected or transferred through iLearn.</p></>}
  </section></main>;
}
