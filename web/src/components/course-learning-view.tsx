"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, LockKeyhole, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import CourseReviewForm from "@/components/course-review-form";
import { canAccessLiveSession } from "@/lib/learning-rules";
import { getSafeMeetingUrl, isSessionFinished, meetingLinkLabel } from "@/lib/live-session";

type Lesson = {
  id: string;
  title: string;
  description: string;
  sequence_number: number;
  completion_window_hours: number;
  ends_at: string;
  video_url?: string;
  watched_seconds: number;
  video_duration_seconds: number;
  completed_at?: string;
  deadline?: string;
  accessible: boolean;
};
type LiveSession = { id: string; title: string; starts_at: string; ends_at: string; status: string; meeting_url?: string };

export default function CourseLearningView({ courseId, onBack, onBuyLecture }: {
  courseId: string;
  onBack: () => void;
  onBuyLecture: (lectureId: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [isLiveOnly, setIsLiveOnly] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const saved = useRef(0);
  const selected = lessons.find((lesson) => lesson.id === selectedId && lesson.accessible) ?? lessons.find((lesson) => lesson.accessible);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage("");
    if (!isSupabaseConfigured()) { setMessage("Connect Supabase to open course content."); setLoading(false); return; }
    const db = createClient();
    const { data: authData, error: authError } = await db.auth.getUser();
    const user = authData.user;
    if (authError) { setAccess(false); setMessage(authError.message); setLoading(false); return; }
    if (!user) { setAccess(false); setMessage("Sign in to open your course."); setLoading(false); return; }
    const [courseResult, courseEntitlementResult, sessionResult] = await Promise.all([
      db.from("courses").select("title,subject,ends_at,delivery_type").eq("id", courseId).maybeSingle(),
      db.from("entitlements").select("id").eq("student_id", user.id).eq("course_id", courseId).is("revoked_at", null).limit(1),
      db.from("live_sessions").select("id,title,starts_at,ends_at,status").eq("course_id", courseId).in("status", ["scheduled", "completed"]).order("starts_at"),
    ]);
    const initialError = courseResult.error ?? courseEntitlementResult.error ?? sessionResult.error;
    if (initialError) { setAccess(false); setMessage(initialError.message); setLoading(false); return; }
    const c = courseResult.data;
    const sessionRows = sessionResult.data ?? [];
    const sessionIds = sessionRows.map((row) => row.id);
    const sessionAccessResult = sessionIds.length
      ? await db.from("entitlements").select("live_session_id").eq("student_id", user.id).is("revoked_at", null).in("live_session_id", sessionIds)
      : { data: [], error: null };
    if (sessionAccessResult.error) { setAccess(false); setMessage(sessionAccessResult.error.message); setLoading(false); return; }
    const courseAccess = Boolean(courseEntitlementResult.data?.length);
    const sessionAccess = sessionAccessResult.data ?? [];
    const entitledSessions = sessionRows.filter((session) => canAccessLiveSession({
      courseId,
      sessionId: session.id,
      courseEntitlements: [{ courseId: courseAccess ? courseId : null }],
      sessionEntitlements: sessionAccess.map((row) => ({ liveSessionId: row.live_session_id })),
    }));
    setTitle(c?.title ?? "Course");
    setSubject(c?.subject ?? "");
    setIsLiveOnly(c?.delivery_type === "live_only");
    const scheduledIds = entitledSessions.filter((session) => session.status === "scheduled").map((session) => session.id);
    const links = scheduledIds.length
      ? await db.from("live_session_links").select("session_id,meeting_url").in("session_id", scheduledIds)
      : { data: [], error: null };
    if (links.error) setMessage(links.error.message);
    const linkBySession = new Map((links.data ?? []).map((link) => [link.session_id, getSafeMeetingUrl(link.meeting_url)]));
    setLiveSessions(entitledSessions.map((session) => ({ ...session, meeting_url: linkBySession.get(session.id) })));
    if (c?.delivery_type === "live_only") {
      setAccess(courseAccess || entitledSessions.length > 0);
      setLessons([]);
      setLoading(false);
      return;
    }

    const { data: rows, error } = await db.from("lectures")
      .select("id,title,description,sequence_number,completion_window_hours,published_at,price")
      .eq("course_id", courseId).eq("status", "published").order("sequence_number");
    if (error) { setAccess(false); setMessage(error.message); setLoading(false); return; }
    const allRows = rows ?? [];
    const ids = allRows.map((row) => row.id);
    const lectureEntitlements = ids.length
      ? await db.from("entitlements").select("lecture_id").eq("student_id", user.id).is("revoked_at", null).in("lecture_id", ids)
      : { data: [], error: null };
    if (lectureEntitlements.error) { setAccess(false); setMessage(lectureEntitlements.error.message); setLoading(false); return; }
    const ownedLectureIds = new Set((lectureEntitlements.data ?? []).map((row) => row.lecture_id));
    const accessibleIds = new Set(allRows.filter((row) => courseAccess || ownedLectureIds.has(row.id)).map((row) => row.id));
    const accessibleLectureIds = [...accessibleIds];
    setAccess(courseAccess || accessibleLectureIds.length > 0 || entitledSessions.length > 0);
    const [assets, progress] = await Promise.all([
      accessibleLectureIds.length ? db.from("lecture_assets").select("lecture_id,video_url").in("lecture_id", accessibleLectureIds) : Promise.resolve({ data: [], error: null }),
      accessibleLectureIds.length ? db.from("learning_progress").select("lecture_id,watched_seconds,video_duration_seconds,completed_at").in("lecture_id", accessibleLectureIds) : Promise.resolve({ data: [], error: null }),
    ]);
    const contentError = assets.error ?? progress.error;
    if (contentError) { setAccess(false); setMessage(contentError.message); setLoading(false); return; }
    const deadlineRows = await Promise.all(accessibleLectureIds.map(async (id) => ({ id, result: await db.rpc("lecture_deadline", { p_student_id: user.id, p_lecture_id: id }) })));
    const deadlineError = deadlineRows.find((row) => row.result.error)?.result.error;
    if (deadlineError) { setAccess(false); setMessage(deadlineError.message); setLoading(false); return; }
    const signedVideoUrls = new Map((assets.data ?? []).map((asset) => [asset.lecture_id, asset.video_url]));
    for (const asset of assets.data ?? []) {
      if (!asset.video_url?.startsWith("storage://course-content/")) continue;
      const path = asset.video_url.slice("storage://course-content/".length);
      const { data, error: signedError } = await db.storage.from("course-content").createSignedUrl(path, 3600);
      if (signedError) { setAccess(false); setMessage(signedError.message); setLoading(false); return; }
      signedVideoUrls.set(asset.lecture_id, data.signedUrl);
    }
    const assetById = new Map((assets.data ?? []).map((asset) => [asset.lecture_id, { ...asset, video_url: signedVideoUrls.get(asset.lecture_id) }]));
    const progressById = new Map((progress.data ?? []).map((row) => [row.lecture_id, row]));
    const deadlineById = new Map(deadlineRows.map((row) => [row.id, row.result.data]));
    const nextLessons = allRows.map((row) => ({
      ...row,
      ...assetById.get(row.id),
      ...(progressById.get(row.id) ?? {}),
      deadline: deadlineById.get(row.id),
      ends_at: c?.ends_at ?? "",
      accessible: accessibleIds.has(row.id),
    })) as Lesson[];
    setLessons(nextLessons);
    setSelectedId((current) => accessibleIds.has(current) ? current : nextLessons.find((lesson) => lesson.accessible)?.id ?? "");
    setLoading(false);
  }, [courseId]);

  useEffect(() => { void Promise.resolve().then(load); }, [load, retryCount]);
  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    const initial = window.setTimeout(updateTime, 0);
    const interval = window.setInterval(updateTime, 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); };
  }, []);

  async function save(time: number, duration: number, force = false) {
    if (!selected || time <= 0 || duration <= 0 || (!force && time - saved.current < 15)) return;
    saved.current = time;
    const { error } = await createClient().rpc("record_lecture_progress", {
      p_lecture_id: selected.id,
      p_watched_seconds: Math.min(Math.floor(time), Math.floor(duration)),
      p_video_duration_seconds: Math.floor(duration),
    });
    if (error) setMessage(error.message);
    else setLessons((items) => items.map((item) => item.id === selected.id
      ? { ...item, watched_seconds: Math.max(item.watched_seconds, Math.floor(time)), video_duration_seconds: Math.floor(duration), completed_at: time / duration >= .75 ? item.completed_at ?? new Date().toISOString() : item.completed_at }
      : item));
  }

  if (loading) return <section className="subpage">Loading your course…</section>;
  if (!access && message) return <section className="subpage"><button className="text-link" onClick={onBack}><ArrowLeft size={15} /> Back to courses</button><h1>{title}</h1><p className="form-error" role="alert">{message}</p><button className="secondary-button" onClick={() => setRetryCount((count) => count + 1)}>Try again <ArrowRight size={15} /></button></section>;
  if (!access) return <section className="subpage"><button className="text-link" onClick={onBack}><ArrowLeft size={15} /> Back to courses</button><h1>{title}</h1><p>This account does not have course access. Find the course in Explore courses to purchase access.</p>{message && <p className="form-error">{message}</p>}</section>;
  const sessionList = <section className="live-session-section"><h2>Live sessions</h2><div className="live-session-list">{liveSessions.map((session) => {
    const startsAt = new Date(session.starts_at), endsAt = new Date(session.ends_at);
    const finished = isSessionFinished(session.ends_at, session.status, currentTime || Date.now());
    return <article className={`live-session-card ${finished ? "calendar-event-finished" : ""}`} key={session.id}>
      <div className="live-session-details"><span className="calendar-icon"><CalendarDays size={18} /></span><div><h2>{session.title}</h2><p><Clock3 size={14} /> {startsAt.toLocaleString()} – {endsAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p></div></div>
      {session.meeting_url && !finished
        ? <a className="meeting-link" href={session.meeting_url} target="_blank" rel="noopener noreferrer"><Video size={16} /> {meetingLinkLabel(session.meeting_url)} <ArrowRight size={14} /></a>
        : <span className="meeting-link meeting-link-disabled" aria-disabled="true"><Video size={16} /> {finished ? "Session ended" : "Link unavailable"}</span>}
    </article>;
  })}{!liveSessions.length && <div className="empty-state">No purchased live sessions are currently scheduled.</div>}</div></section>;
  if (isLiveOnly) return <section className="subpage learning-page-content"><button className="text-link" onClick={onBack}><ArrowLeft size={15} /> My learning</button><span className="eyebrow">{subject}</span><h1>{title}</h1><p>Join your purchased live sessions using the meeting links below.</p>{message && <p className="form-error" role="alert">{message}</p>}{sessionList}</section>;

  return <section className="subpage learning-page-content">
    <button className="text-link" onClick={onBack}><ArrowLeft size={15} /> My learning</button>
    <div className="learning-layout">
      <section className="learning-main">
        <span className="eyebrow">{subject}</span><h1>{title}</h1>{message && <p className="form-error" role="alert">{message}</p>}
        {selected ? <><div className="video-stage">{selected.video_url ? <video key={selected.id} controls playsInline src={selected.video_url} onLoadedMetadata={(event) => { event.currentTarget.currentTime = Math.min(selected.watched_seconds, event.currentTarget.duration || 0); saved.current = selected.watched_seconds; }} onTimeUpdate={(event) => void save(event.currentTarget.currentTime, event.currentTarget.duration)} onEnded={(event) => void save(event.currentTarget.duration, event.currentTarget.duration, true)} /> : <div className="video-empty">Video not added yet</div>}</div>
          <h2>{selected.sequence_number}. {selected.title}</h2><p>{selected.description}</p><p className="lesson-deadline"><Clock3 size={16} /> Complete by {selected.deadline ? new Date(selected.deadline).toLocaleString() : new Date(selected.ends_at).toLocaleString()} · 75% watched completes the lesson</p></>
          : <div className="empty-state">No lectures have been published for this course.</div>}
      </section>
      <aside className="learning-sidebar"><h2>Course lectures</h2>{lessons.map((lesson) => lesson.accessible
        ? <button className={`lesson-item ${selected?.id === lesson.id ? "lesson-item-active" : ""}`} key={lesson.id} onClick={() => { setSelectedId(lesson.id); saved.current = lesson.watched_seconds; }}><span className="lesson-status">{lesson.completed_at ? <Check size={15} /> : lesson.sequence_number}</span><span><strong>{lesson.title}</strong><small>{lesson.completed_at ? "Completed" : lesson.watched_seconds ? "In progress" : `${lesson.completion_window_hours}h to complete`}</small></span></button>
        : <div className="lesson-item lesson-item-locked" key={lesson.id}><span className="lesson-status"><LockKeyhole size={14} /></span><span><strong>{lesson.sequence_number}. {lesson.title}</strong><small>Not included in your access</small></span><button type="button" className="text-link" onClick={() => onBuyLecture(lesson.id)}>View purchase options</button></div>)}</aside>
    </div>
    {liveSessions.length > 0 && sessionList}
    <CourseReviewForm courseId={courseId} />
  </section>;
}
