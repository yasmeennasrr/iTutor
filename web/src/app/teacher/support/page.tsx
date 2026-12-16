"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LifeBuoy, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type SupportRequest = { id: string; course_id: string; subject: string; message: string; status: "open" | "in_progress" | "resolved" | "closed"; created_at: string; courseTitle: string };

export default function TeacherSupportPage() {
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    if (!isSupabaseConfigured()) { setError("Connect Supabase before managing support requests."); setLoading(false); return; }
    const db = createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (!user || authError) { setError(authError?.message ?? "Sign in with your teacher account to continue."); setLoading(false); return; }
    const { data, error: queryError } = await db.from("support_requests").select("id,course_id,subject,message,status,created_at").eq("teacher_id", user.id).order("created_at", { ascending: false });
    if (queryError) { setError(queryError.message); setLoading(false); return; }
    const rows = (data ?? []) as Omit<SupportRequest, "courseTitle">[];
    const ids = [...new Set(rows.map((request) => request.course_id))];
    const courseResult = ids.length ? await db.from("courses").select("id,title").in("id", ids) : { data: [], error: null };
    if (courseResult.error) { setError(courseResult.error.message); setLoading(false); return; }
    const names = new Map((courseResult.data ?? []).map((course) => [course.id, course.title]));
    setRequests(rows.map((request) => ({ ...request, courseTitle: names.get(request.course_id) ?? "Course" })));
    setLoading(false);
  }

  useEffect(() => { void Promise.resolve().then(load); }, []);

  async function updateStatus(id: string, status: "in_progress" | "resolved") {
    setBusy(true); setError(""); setNotice("");
    const { error: updateError } = await createClient().from("support_requests").update({ status }).eq("id", id);
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    setNotice("Support request updated.");
    await load();
  }

  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content">
    <Link className="text-link" href="/teacher/courses"><ArrowLeft size={14} /> Back to My Courses</Link>
    <span className="eyebrow"><LifeBuoy size={14} /> TEACHER SUPPORT</span>
    <h1>Course support</h1>
    <p className="application-intro">Read and resolve questions students have sent about your courses.</p>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => void load()}>Try again</button></>}
    {loading && <p role="status">Loading course support requests…</p>}
    {!loading && !error && requests.length === 0 && <div className="teacher-support-empty">No student questions have been sent to you yet. <Link href="/teacher/courses">View My Courses <ArrowRight size={14} /></Link></div>}
    {!loading && requests.map((request) => <article className="teacher-support-card" key={request.id}>
      <div className="review-card-heading"><span className="status-icon"><ShieldCheck size={18} /></span><span><strong>{request.subject}</strong><small>{request.courseTitle} · {new Date(request.created_at).toLocaleString()}</small></span><span className="review-status">{request.status.replace("_", " ")}</span></div>
      <p className="teacher-support-message">{request.message}</p>
      {request.status !== "resolved" && request.status !== "closed" && <div className="review-actions"><button className="secondary-button" disabled={busy} onClick={() => void updateStatus(request.id, "in_progress")}>Mark in progress</button><button className="primary-button" disabled={busy} onClick={() => void updateStatus(request.id, "resolved")}>Resolve request</button></div>}
    </article>)}
  </section></main>;
}
