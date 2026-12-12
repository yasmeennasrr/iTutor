"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Clock3 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import CourseReviewForm from "@/components/course-review-form";

type Lesson = { id: string; title: string; description: string; sequence_number: number; completion_window_hours: number; ends_at: string; video_url?: string; watched_seconds: number; video_duration_seconds: number; completed_at?: string; deadline?: string };
export default function CourseLearningView({ courseId, onBack }: { courseId: string; onBack: () => void }) {
  const [title, setTitle] = useState(""); const [subject, setSubject] = useState(""); const [lessons, setLessons] = useState<Lesson[]>([]); const [selectedId, setSelectedId] = useState(""); const [message, setMessage] = useState(""); const [loading, setLoading] = useState(true); const [access, setAccess] = useState(false); const saved = useRef(0);
  const selected = lessons.find((lesson) => lesson.id === selectedId) ?? lessons[0];
  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) { setMessage("Connect Supabase to open course content."); setLoading(false); return; }
    const db = createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) { setMessage("Sign in to open your course."); setLoading(false); return; }
    const [{ data: c }, { data: entitlement }, { data: sessionRows }] = await Promise.all([
      db.from("courses").select("title,subject,ends_at").eq("id", courseId).maybeSingle(),
      db.from("entitlements").select("id").eq("student_id", user.id).eq("course_id", courseId).is("revoked_at", null).limit(1),
      db.from("live_sessions").select("id").eq("course_id", courseId).eq("status", "scheduled"),
    ]);
    const sessionIds = (sessionRows ?? []).map((row) => row.id);
    const { data: sessionAccess } = sessionIds.length ? await db.from("entitlements").select("id").eq("student_id", user.id).is("revoked_at", null).in("live_session_id", sessionIds).limit(1) : { data: [] };
    const courseAccess = Boolean(entitlement?.length);
    setTitle(c?.title ?? "Course"); setSubject(c?.subject ?? ""); setAccess(courseAccess || Boolean(sessionAccess?.length));
    if (!courseAccess) { setLoading(false); return; }
    const { data: rows, error } = await db.from("lectures").select("id,title,description,sequence_number,completion_window_hours,published_at").eq("course_id", courseId).eq("status", "published").order("sequence_number");
    if (error) setMessage(error.message);
    const ids = (rows ?? []).map((row) => row.id);
    const [assets, progress] = await Promise.all([
      ids.length ? db.from("lecture_assets").select("lecture_id,video_url").in("lecture_id", ids) : Promise.resolve({ data: [] }),
      ids.length ? db.from("learning_progress").select("lecture_id,watched_seconds,video_duration_seconds,completed_at").in("lecture_id", ids) : Promise.resolve({ data: [] }),
    ]);
    const deadlineRows = await Promise.all(ids.map(async (id) => ({ id, result: await db.rpc("lecture_deadline", { p_student_id: user.id, p_lecture_id: id }) })));
    const am = new Map((assets.data ?? []).map((r) => [r.lecture_id, r])); const pm = new Map((progress.data ?? []).map((r) => [r.lecture_id, r])); const dm = new Map(deadlineRows.map((r) => [r.id, r.result.data]));
    setLessons((rows ?? []).map((row) => ({ ...row, ...am.get(row.id), ...(pm.get(row.id) ?? {}), deadline: dm.get(row.id), ends_at: c?.ends_at ?? "" })) as Lesson[]); setLoading(false);
  }, [courseId]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  async function save(time: number, duration: number, force = false) {
    if (!selected || time <= 0 || duration <= 0 || (!force && time - saved.current < 15)) return;
    saved.current = time; const { error } = await createClient().rpc("record_lecture_progress", { p_lecture_id: selected.id, p_watched_seconds: Math.min(Math.floor(time), Math.floor(duration)), p_video_duration_seconds: Math.floor(duration) });
    if (error) setMessage(error.message); else setLessons((items) => items.map((item) => item.id === selected.id ? { ...item, watched_seconds: Math.max(item.watched_seconds, Math.floor(time)), video_duration_seconds: Math.floor(duration), completed_at: time / duration >= .75 ? item.completed_at ?? new Date().toISOString() : item.completed_at } : item));
  }
  if (loading) return <section className="subpage">Loading your course…</section>;
  if (!access) return <section className="subpage"><button className="text-link" onClick={onBack}><ArrowLeft size={15} /> Back to courses</button><h1>{title}</h1><p>This account does not have course access. Find the course in Explore courses to purchase access.</p>{message && <p className="form-error">{message}</p>}</section>;
  return <section className="subpage learning-page-content"><button className="text-link" onClick={onBack}><ArrowLeft size={15} /> My learning</button><div className="learning-layout"><section className="learning-main"><span className="eyebrow">{subject}</span><h1>{title}</h1>{message && <p className="form-error" role="alert">{message}</p>}{selected ? <><div className="video-stage">{selected.video_url ? <video key={selected.id} controls playsInline src={selected.video_url} onLoadedMetadata={(e) => { e.currentTarget.currentTime = Math.min(selected.watched_seconds, e.currentTarget.duration || 0); saved.current = selected.watched_seconds; }} onTimeUpdate={(e) => void save(e.currentTarget.currentTime, e.currentTarget.duration)} onEnded={(e) => void save(e.currentTarget.duration, e.currentTarget.duration, true)} /> : <div className="video-empty">Video not added yet</div>}</div><h2>{selected.sequence_number}. {selected.title}</h2><p>{selected.description}</p><p className="lesson-deadline"><Clock3 size={16} /> Complete by {selected.deadline ? new Date(selected.deadline).toLocaleString() : new Date(selected.ends_at).toLocaleString()} · 75% watched completes the lesson</p></> : <div className="empty-state">No lessons have been published for this course.</div>}</section><aside className="learning-sidebar"><h2>Course content</h2>{lessons.map((lesson) => <button className={`lesson-item ${selected?.id === lesson.id ? "lesson-item-active" : ""}`} key={lesson.id} onClick={() => { setSelectedId(lesson.id); saved.current = lesson.watched_seconds; }}><span className="lesson-status">{lesson.completed_at ? <Check size={15} /> : lesson.sequence_number}</span><span><strong>{lesson.title}</strong><small>{lesson.completed_at ? "Completed" : lesson.watched_seconds ? "In progress" : `${lesson.completion_window_hours}h to complete`}</small></span></button>)}</aside></div><CourseReviewForm courseId={courseId} /></section>;
}
