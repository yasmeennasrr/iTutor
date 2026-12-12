"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Course = { id: string; title: string; delivery_type: string; status: string };
type Lecture = { id: string; title: string; status: string; sequence_number: number };
type Session = { id: string; title: string; starts_at: string; ends_at: string };

export default function ManageCoursePage({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [windowHours, setWindowHours] = useState("168");
  const [sessionTitle, setSessionTitle] = useState("");
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [sessionPrice, setSessionPrice] = useState("0");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) { setError("Connect Supabase before managing course content."); setLoading(false); return; }
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Sign in with your teacher account."); setLoading(false); return; }
    const { data: c, error: ce } = await supabase.from("courses").select("id,title,delivery_type,status").eq("id", courseId).maybeSingle();
    if (ce) setError(ce.message);
    setCourse(c as Course | null);
    const [lr, sr] = await Promise.all([
      supabase.from("lectures").select("id,title,status,sequence_number").eq("course_id", courseId).order("sequence_number"),
      supabase.from("live_sessions").select("id,title,starts_at,ends_at").eq("course_id", courseId).order("starts_at"),
    ]);
    if (lr.error) setError(lr.error.message); else setLectures((lr.data ?? []) as Lecture[]);
    if (sr.error) setError(sr.error.message); else setSessions((sr.data ?? []) as Session[]);
    setLoading(false);
  }, [courseId]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  async function addLecture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const supabase = createClient();
    const sequence = lectures.reduce((max, row) => Math.max(max, row.sequence_number), 0) + 1;
    const { data, error: e } = await supabase.from("lectures").insert({
      course_id: courseId, title, description, sequence_number: sequence,
      completion_window_hours: Number(windowHours), published_at: null, status: "draft",
    }).select("id").single();
    if (e || !data) { setBusy(false); setError(e?.message ?? "Unable to create lecture."); return; }
    const { error: assetError } = await supabase.from("lecture_assets").insert({ lecture_id: data.id, video_url: videoUrl || null, materials: [] });
    setBusy(false);
    if (assetError) { setError(assetError.message); return; }
    setTitle(""); setDescription(""); setVideoUrl(""); setNotice("Lecture draft saved."); await load();
  }

  async function publishLecture(id: string) {
    setBusy(true); setError(""); setNotice("");
    const { error: e } = await createClient().from("lectures").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id);
    setBusy(false);
    if (e) setError(e.message); else { setNotice("Lecture published; the catch-up deadline now applies."); await load(); }
  }

  async function addSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const start = new Date(starts); const end = new Date(ends);
    if (!Number.isFinite(start.getTime()) || end <= start || start <= new Date() || Number(sessionPrice) < 0) {
      setBusy(false); setError("Use a future start date, a later end date, and a non-negative price."); return;
    }
    const supabase = createClient();
    const { data, error: e } = await supabase.from("live_sessions").insert({
      course_id: courseId, title: sessionTitle, starts_at: start.toISOString(), ends_at: end.toISOString(),
      session_price: Number(sessionPrice), status: "scheduled",
    }).select("id").single();
    if (e || !data) { setBusy(false); setError(e?.message ?? "Unable to schedule session."); return; }
    const { error: linkError } = await supabase.from("live_session_links").insert({ session_id: data.id, meeting_url: meetingUrl });
    if (linkError) { await supabase.from("live_sessions").delete().eq("id", data.id); setBusy(false); setError(linkError.message); return; }
    setBusy(false); setSessionTitle(""); setMeetingUrl(""); setNotice("Session added to the internal calendar."); await load();
  }

  if (loading) return <main className="simple-page"><section className="teacher-page-content">Loading…</section></main>;
  if (!course) return <main className="simple-page"><section className="teacher-page-content"><p className="form-error">{error || "Course not found or access denied."}</p><Link href="/teacher/courses">Back to courses</Link></section></main>;
  return <main className="simple-page"><header className="simple-header"><Link className="brand" href="/"><span className="brand-mark"><BookOpen size={20} /></span><span>iLearn<span className="brand-dot">.</span></span></Link><Link className="text-link" href="/teacher/courses"><ArrowLeft size={14} /> Your courses</Link></header><section className="teacher-page-content"><span className="eyebrow">COURSE CONTENT · {course.status.toUpperCase()}</span><h1>{course.title}</h1><p className="application-intro">Add course content and publish lectures when ready.</p>{notice && <p className="admin-notice" role="status">{notice}</p>}{error && <p className="form-error" role="alert">{error}</p>}
    <div className="teacher-course-list"><h2>Lectures</h2>{lectures.length === 0 && <div className="empty-state">No lectures added yet.</div>}{lectures.map((row) => <article className="review-card" key={row.id}><strong>{row.sequence_number}. {row.title}</strong><p>{row.status}</p>{row.status === "draft" && <button className="primary-button" disabled={busy} onClick={() => void publishLecture(row.id)}>Publish lecture <ArrowRight size={14} /></button>}</article>)}</div>
    <div className="teacher-form-grid">
      <form className="application-card teacher-course-form" onSubmit={addLecture}><span className="eyebrow"><Plus size={14} /> RECORDED CONTENT</span><h2>Add a lecture</h2><label>Title<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label><label>Description<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></label><label>Video URL<input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://…" /></label><label>Normal completion window (hours)<input type="number" min="1" required value={windowHours} onChange={(e) => setWindowHours(e.target.value)} /></label><button className="primary-button" disabled={busy}>Save lecture draft <ArrowRight size={14} /></button></form>
      <form className="application-card teacher-course-form" onSubmit={addSession}><span className="eyebrow"><Plus size={14} /> LIVE CALENDAR</span><h2>Schedule a session</h2><label>Session title<input required value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} /></label><div className="application-two-col"><label>Starts<input type="datetime-local" required value={starts} onChange={(e) => setStarts(e.target.value)} /></label><label>Ends<input type="datetime-local" required value={ends} onChange={(e) => setEnds(e.target.value)} /></label></div><label>Meeting URL<input type="url" required value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} /></label><label>Session price (EGP)<input type="number" min="0" step="0.01" required value={sessionPrice} onChange={(e) => setSessionPrice(e.target.value)} /></label><button className="primary-button" disabled={busy}>Add session <ArrowRight size={14} /></button></form>
    </div>
    {sessions.length > 0 && <div className="teacher-course-list"><h2>Scheduled sessions</h2>{sessions.map((row) => <article className="review-card" key={row.id}><strong>{row.title}</strong><p>{new Date(row.starts_at).toLocaleString()} – {new Date(row.ends_at).toLocaleTimeString()}</p></article>)}</div>}
  </section></main>;
}