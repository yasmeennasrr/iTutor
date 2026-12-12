"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Clock3, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Session = { id: string; course_id: string; title: string; starts_at: string; ends_at: string; status: string };
type Course = { id: string; title: string };
export default function TeacherSessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]); const [courses, setCourses] = useState<Course[]>([]); const [error, setError] = useState(""); const [loading, setLoading] = useState(true);
  useEffect(() => { void (async () => {
    if (!isSupabaseConfigured()) { setError("Connect Supabase to view your live-session calendar."); setLoading(false); return; }
    const db = createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) { setError("Sign in with your teacher account to continue."); setLoading(false); return; }
    const { data, error: courseError } = await db.from("courses").select("id,title").eq("teacher_id", user.id);
    if (courseError) { setError(courseError.message); setLoading(false); return; }
    const owned = (data ?? []) as Course[]; setCourses(owned);
    if (owned.length) { const { data: rows, error: sessionError } = await db.from("live_sessions").select("id,course_id,title,starts_at,ends_at,status").in("course_id", owned.map((course) => course.id)).order("starts_at"); if (sessionError) setError(sessionError.message); else setSessions((rows ?? []) as Session[]); }
    setLoading(false);
  })(); }, []);
  const courseNames = useMemo(() => new Map(courses.map((course) => [course.id, course.title])), [courses]);
  const upcoming = sessions.filter((session) => session.status === "scheduled" && new Date(session.starts_at) >= new Date());
  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content teacher-dashboard teacher-section-page">
    <div className="teacher-dashboard-heading"><div><span className="eyebrow"><CalendarDays size={14} /> LIVE SESSIONS</span><h1>Session calendar</h1><p className="application-intro">Keep your revision sessions organized in one place.</p></div><Link className="primary-button" href="/teacher/courses">Schedule a session <ArrowRight size={14} /></Link></div>
    {error && <p className="form-error" role="alert">{error}</p>}{loading && <p role="status">Loading your calendar…</p>}
    {!loading && !error && <><div className="teacher-calendar-summary"><div><CalendarDays size={18} /><span><strong>{upcoming.length}</strong><small>Upcoming sessions</small></span></div><div><Video size={18} /><span><strong>{sessions.filter((session) => session.status === "completed").length}</strong><small>Completed sessions</small></span></div><p>Session booking with centers can be added later. This calendar shows the live sessions you schedule for your courses.</p></div>
      <section className="application-card teacher-calendar-card"><div className="section-heading"><div><div className="section-kicker">YOUR SCHEDULE</div><h2>Upcoming and recent</h2></div></div>{sessions.length ? sessions.map((session) => <article className="teacher-session-row" key={session.id}><time dateTime={session.starts_at}><strong>{new Date(session.starts_at).toLocaleDateString(undefined, { day: "2-digit" })}</strong><small>{new Date(session.starts_at).toLocaleDateString(undefined, { month: "short" })}</small></time><span className="teacher-session-time"><strong>{session.title}</strong><small><Clock3 size={12} /> {new Date(session.starts_at).toLocaleString()} · {courseNames.get(session.course_id) ?? "Course"}</small></span><span className={`review-status ${session.status === "scheduled" ? "status-published" : ""}`}>{session.status}</span><Link className="text-link" href={`/teacher/courses/${session.course_id}`}>Manage <ArrowRight size={13} /></Link></article>) : <div className="empty-state">No live sessions yet. Open a course to schedule its first session.</div>}</section>
    </>}
  </section></main>;
}
