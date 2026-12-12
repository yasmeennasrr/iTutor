"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowRight, CircleDollarSign, Clock3, WalletCards } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Sale = { id: string; course_title: string; amount: number; currency: string; payment_status: string; purchase_type: string; created_at: string };
type Payout = { id: string; amount: number; status: string; requested_at: string; note: string | null };
type Snapshot = { total_earnings: number; this_month: number; available_for_payout: number; sales: Sale[]; payout_requests: Payout[] };
const money = (amount: number) => new Intl.NumberFormat("en-EG", { style: "currency", currency: "EGP", maximumFractionDigits: 2 }).format(amount);

export default function TeacherEarningsPage() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    if (!isSupabaseConfigured()) { setError("Connect Supabase to open earnings."); setLoading(false); return; }
    const { data, error: requestError } = await createClient().rpc("teacher_earnings_snapshot");
    if (requestError) setError(requestError.message);
    else setSnapshot(data as Snapshot);
    setLoading(false);
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  async function requestPayout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || Math.round(value * 100) !== value * 100 || value > (snapshot?.available_for_payout ?? 0)) {
      setBusy(false); setError("Enter an amount up to your available balance, with at most two decimal places."); return;
    }
    const { error: payoutError } = await createClient().rpc("request_teacher_payout", { p_amount: value });
    setBusy(false);
    if (payoutError) { setError(payoutError.message); return; }
    setAmount(""); setShowRequest(false); setNotice("Simulated payout request submitted. No money was transferred."); await load();
  }

  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content teacher-dashboard teacher-section-page">
    <div className="teacher-dashboard-heading"><div><span className="eyebrow"><CircleDollarSign size={14} /> TEACHER EARNINGS</span><h1>Earnings & payouts</h1><p className="application-intro">View simulated course sales and payout requests.</p></div><button className="primary-button" disabled={!snapshot?.available_for_payout || loading} onClick={() => setShowRequest((open) => !open)}>Request payout <ArrowRight size={14} /></button></div>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="admin-notice" role="status">{notice}</p>}{loading && <p role="status">Loading earnings…</p>}
    {!loading && snapshot && <><div className="teacher-dashboard-stats teacher-earnings-stats"><article className="teacher-stat-card teacher-stat-pink"><span className="teacher-stat-icon"><CircleDollarSign size={18} /></span><strong>{money(snapshot.total_earnings)}</strong><span>Total earnings</span></article><article className="teacher-stat-card teacher-stat-purple"><span className="teacher-stat-icon teacher-stat-blue"><Clock3 size={18} /></span><strong>{money(snapshot.this_month)}</strong><span>This month</span></article><article className="teacher-stat-card teacher-stat-blue"><span className="teacher-stat-icon teacher-stat-mint"><WalletCards size={18} /></span><strong>{money(snapshot.available_for_payout)}</strong><span>Available for payout</span></article></div>
      {showRequest && <form className="application-card teacher-course-form" onSubmit={requestPayout}><h2>Request a simulated payout</h2><p>Requests reserve this balance for administrator review. No payment provider or bank transfer is connected.</p><label>Amount (EGP)<input type="number" min="0.01" max={snapshot.available_for_payout} step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label><p>Available: {money(snapshot.available_for_payout)}</p><button className="primary-button" disabled={busy}>{busy ? "Submitting…" : "Submit request"} <ArrowRight size={14} /></button></form>}
      <section className="application-card teacher-analytics-card"><div className="section-heading"><div><div className="section-kicker">TRANSACTION HISTORY</div><h2>Simulated sales</h2></div><span className="analytics-period">{snapshot.sales.length} recent transactions</span></div>{snapshot.sales.length ? <div className="teacher-earnings-list">{snapshot.sales.map((sale) => <article className="analytics-course-row" key={sale.id}><span><strong>{sale.course_title}</strong><small>{sale.purchase_type.replaceAll("_", " ")} · {new Date(sale.created_at).toLocaleDateString()}</small></span><strong>{money(sale.amount)}</strong><span className="review-status">{sale.payment_status}</span></article>)}</div> : <div className="empty-state">No simulated sales have been recorded for your courses.</div>}</section>
      <section className="application-card teacher-analytics-card"><div className="section-heading"><div><div className="section-kicker">PAYOUT ACTIVITY</div><h2>Requests</h2></div></div>{snapshot.payout_requests.length ? <div className="teacher-earnings-list">{snapshot.payout_requests.map((payout) => <article className="analytics-course-row" key={payout.id}><span><strong>{money(payout.amount)}</strong><small>{new Date(payout.requested_at).toLocaleString()}{payout.note ? ` · ${payout.note}` : ""}</small></span><span className="review-status">{payout.status}</span></article>)}</div> : <div className="empty-state">No payout requests yet.</div>}</section>
      <p className="analytics-data-note">All sales and payout requests are simulated. No real money is collected or transferred through iLearn.</p></>}
  </section></main>;
}
