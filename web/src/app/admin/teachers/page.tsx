"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Clock3, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Application = {
  user_id: string;
  verification_status: string;
  bio: string;
  credentials: Array<{ type?: string; institution?: string; reference?: string }>;
};
type ReviewRow = { id: string; course_id: string; student_id: string; rating: number; body: string; moderation_status: string; created_at: string; courseTitle?: string };
type PurchaseRow = { id: string; student_id: string; course_id: string | null; purchase_type: string; amount: number; currency: string; payment_status: string; created_at: string; courseTitle?: string };

export default function AdminTeachersPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [notice, setNotice] = useState("");
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [busyId, setBusyId] = useState("");
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  async function loadApplications() {
    setLoading(true);
    setLoadError("");
    if (!isSupabaseConfigured()) {
      setAuthorized(false);
      setNotice("Connect Supabase before reviewing teacher applications.");
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const user = authData.user;
    if (authError) {
      setAuthorized(false);
      setNotice(authError.message);
      setLoading(false);
      return;
    }
    if (!user) {
      setAuthorized(false);
      setNotice("Sign in with an administrator account.");
      setLoading(false);
      return;
    }
    const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError) {
      setAuthorized(false);
      setNotice(profileError.message);
      setLoading(false);
      return;
    }
    if (profile?.role !== "admin") {
      setAuthorized(false);
      setNotice("Administrator access is required.");
      setLoading(false);
      return;
    }
    setAuthorized(true);
    const { data, error } = await supabase
      .from("teacher_profiles")
      .select("user_id, verification_status, bio, credentials")
      .in("verification_status", ["pending", "under_review"])
      .order("created_at", { ascending: true });
    if (error) {
      setLoadError(error.message);
      setLoading(false);
      return;
    }
    setApplications(data ?? []);
    const [reviewResult, purchaseResult] = await Promise.all([
      supabase.from("reviews").select("id,course_id,student_id,rating,body,moderation_status,created_at").eq("moderation_status", "pending").order("created_at", { ascending: true }),
      supabase.from("purchases").select("id,student_id,course_id,purchase_type,amount,currency,payment_status,created_at").in("payment_status", ["paid", "refunded"]).order("created_at", { ascending: false }).limit(100),
    ]);
    if (reviewResult.error || purchaseResult.error) {
      setLoadError(reviewResult.error?.message ?? purchaseResult.error?.message ?? "Unable to load admin records.");
      setLoading(false);
      return;
    }
    const allCourseIds = [...new Set([...(reviewResult.data ?? []).map((row) => row.course_id), ...(purchaseResult.data ?? []).map((row) => row.course_id).filter((id): id is string => Boolean(id))])];
    const courseResult = allCourseIds.length ? await supabase.from("courses").select("id,title").in("id", allCourseIds) : { data: [], error: null };
    if (courseResult.error) {
      setLoadError(courseResult.error.message);
      setLoading(false);
      return;
    }
    const courseRows = courseResult.data;
    const names = new Map((courseRows ?? []).map((row) => [row.id, row.title]));
    setReviews(((reviewResult.data ?? []) as ReviewRow[]).map((row) => ({ ...row, courseTitle: names.get(row.course_id) ?? "Course" })));
    setPurchases(((purchaseResult.data ?? []) as PurchaseRow[]).map((row) => ({ ...row, courseTitle: row.course_id ? names.get(row.course_id) ?? "Course" : row.purchase_type.replace("_", " ") })));
    setLoading(false);
  }

  useEffect(() => { void Promise.resolve().then(loadApplications); }, []);

  async function review(userId: string, decision: "verified" | "rejected" | "under_review") {
    setBusyId(userId);
    setNotice("");
    const supabase = createClient();
    const { error } = await supabase.rpc("review_teacher_application", {
      p_teacher_id: userId,
      p_decision: decision,
    });
    setBusyId("");
    if (error) {
      setNotice(error.message);
      return;
    }
    setNotice(`Application ${decision.replace("_", " ")}.`);
    await loadApplications();
  }

  async function moderateReview(reviewId: string, decision: "approved" | "rejected") {
    setBusyId(reviewId); setNotice("");
    const { error } = await createClient().from("reviews").update({ moderation_status: decision }).eq("id", reviewId);
    setBusyId("");
    if (error) { setNotice(error.message); return; }
    setNotice(`Review ${decision}.`); await loadApplications();
  }

  async function refund(purchaseId: string) {
    setBusyId(purchaseId); setNotice("");
    const { error } = await createClient().rpc("simulate_refund", { p_purchase_id: purchaseId });
    setBusyId("");
    if (error) { setNotice(error.message); return; }
    setNotice("Simulated refund completed and course access revoked."); await loadApplications();
  }

  return <main className="simple-page"><header className="simple-header"><Link className="brand" href="/"><span className="brand-mark"><ShieldCheck size={21} /></span><span>iLearn<span className="brand-dot">.</span></span></Link><Link className="text-link" href="/"><ArrowLeft size={14} /> Back to dashboard</Link></header><section className="admin-page-content"><span className="eyebrow"><ShieldCheck size={14} /> ADMINISTRATION</span><h1>Administration</h1><p className="application-intro">Review teacher applications, student reviews, and simulated purchase refunds.</p>{notice && <p className={authorized ? "admin-notice" : "form-error"} role="status">{notice}</p>}{loadError && <><p className="form-error" role="alert">{loadError}</p><button className="secondary-button" onClick={() => void loadApplications()}>Try again</button></>}{loading && <p role="status">Loading administration records…</p>}{authorized && !loading && !loadError && <><h2 className="admin-section-title">Teacher verification</h2>{applications.length === 0 && <div className="empty-state">No teacher applications need review.</div>}{applications.map((application) => { const credential = application.credentials?.[0] ?? {}; return <article className="review-card" key={application.user_id}><div className="review-card-heading"><span className="status-icon"><Clock3 size={20} /></span><span><strong>Teacher application</strong><small>{application.user_id}</small></span><span className="review-status">{application.verification_status.replace("_", " ")}</span></div><p>{application.bio}</p><div className="credential-summary"><strong>{credential.type || "Credential"}</strong><span>{credential.institution || "Institution not provided"}</span><small>Reference: {credential.reference || "—"}</small></div><div className="review-actions"><button className="secondary-button" disabled={busyId === application.user_id} onClick={() => void review(application.user_id, "under_review")}><Clock3 size={14} /> Mark under review</button><button className="reject-button" disabled={busyId === application.user_id} onClick={() => void review(application.user_id, "rejected")}><X size={14} /> Reject</button><button className="primary-button" disabled={busyId === application.user_id} onClick={() => void review(application.user_id, "verified")}><BadgeCheck size={14} /> Verify teacher</button></div></article>; })}
      <h2 className="admin-section-title">Student reviews</h2>{reviews.length === 0 && <div className="empty-state">No reviews are waiting for moderation.</div>}{reviews.map((row) => <article className="review-card" key={row.id}><div className="review-card-heading"><span className="status-icon"><BadgeCheck size={18} /></span><span><strong>{row.courseTitle} · {row.rating}/5 stars</strong><small>Student {row.student_id} · {new Date(row.created_at).toLocaleString()}</small></span><span className="review-status">pending</span></div><p>{row.body || "No written comment."}</p><div className="review-actions"><button className="reject-button" disabled={busyId === row.id} onClick={() => void moderateReview(row.id, "rejected")}><X size={14} /> Reject review</button><button className="primary-button" disabled={busyId === row.id} onClick={() => void moderateReview(row.id, "approved")}><BadgeCheck size={14} /> Approve review</button></div></article>)}
      <h2 className="admin-section-title">Simulated purchases</h2>{purchases.length === 0 && <div className="empty-state">Paid purchases will appear here after a student checks out.</div>}{purchases.map((purchase) => <article className="review-card" key={purchase.id}><div className="review-card-heading"><span className="status-icon"><Clock3 size={18} /></span><span><strong>{purchase.courseTitle} · EGP {Number(purchase.amount).toFixed(2)}</strong><small>{purchase.purchase_type.replace("_", " ")} · {new Date(purchase.created_at).toLocaleString()}</small></span><span className="review-status">{purchase.payment_status}</span></div><p>Student {purchase.student_id}</p>{purchase.payment_status === "paid" && <button className="reject-button" disabled={busyId === purchase.id} onClick={() => void refund(purchase.id)}>Issue simulated refund and revoke access</button>}</article>)}</>}</section></main>;
}


