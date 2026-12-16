"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, LifeBuoy, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type SupportRequest = { id: string; course_id: string; subject: string; message: string; status: "open" | "in_progress" | "resolved" | "closed"; created_at: string; courseTitle: string };
type SupportFilter = "all" | "open" | "in_progress" | "resolved";
const filters: { value: SupportFilter; label: string }[] = [
  { value: "all", label: "All requests" }, { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" }, { value: "resolved", label: "Resolved" },
];

function matchesFilter(request: SupportRequest, filter: SupportFilter) {
  return filter === "all" || request.status === filter || (filter === "resolved" && request.status === "closed");
}

export default function TeacherSupportPage() {
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<SupportFilter>("all");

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

  const visibleRequests = requests.filter((request) => matchesFilter(request, filter));
  return <main className="simple-page teacher-workspace-page"><section className="teacher-support-page">
    <Link className="teacher-support-back" href="/teacher/courses"><ArrowLeft size={15} /> My courses</Link>
    <header className="teacher-support-header">
      <span className="teacher-support-header-icon"><LifeBuoy size={25} /></span>
      <div><h1>Course support</h1><p>Manage questions from students across your courses.</p></div>
    </header>
    <div className="teacher-support-filters" role="group" aria-label="Filter support requests">
      {filters.map((item) => <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
        {item.label} <span>{requests.filter((request) => matchesFilter(request, item.value)).length}</span>
      </button>)}
    </div>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => void load()}>Try again</button></>}
    {loading && <p role="status">Loading course support requests…</p>}
    {!loading && !error && visibleRequests.length === 0 && <div className="teacher-support-empty"><MessageCircle size={23} /><span>{filter === "all" ? "No student questions yet." : "No requests with this status."}</span><Link href="/teacher/courses">View my courses <ArrowRight size={14} /></Link></div>}
    <div className="teacher-support-list">{!loading && visibleRequests.map((request) => <article className="teacher-support-card" key={request.id}>
      <div className="teacher-support-card-head">
        <span className="teacher-support-card-icon"><MessageCircle size={19} /></span>
        <div className="teacher-support-card-title"><h2>{request.subject}</h2><span><BookOpen size={14} /> {request.courseTitle}</span></div>
        <span className={`teacher-support-status status-${request.status}`}>{request.status.replace("_", " ")}</span>
      </div>
      <p className="teacher-support-message">{request.message}</p>
      <div className="teacher-support-card-footer">
        <time dateTime={request.created_at}><Clock3 size={14} /> {new Date(request.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
        {request.status !== "resolved" && request.status !== "closed" && <div className="teacher-support-actions">
          {request.status === "open" && <button className="teacher-support-action secondary" disabled={busy} onClick={() => void updateStatus(request.id, "in_progress")}>Mark in progress</button>}
          <button className="teacher-support-action primary" disabled={busy} onClick={() => void updateStatus(request.id, "resolved")}><Check size={15} /> Resolve request</button>
        </div>}
      </div>
    </article>)}</div>
  </section></main>;
}
