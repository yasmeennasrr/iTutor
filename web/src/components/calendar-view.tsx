"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, FileQuestion, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getLectureDeadline } from "@/lib/learning-rules";
import { getSafeMeetingUrl, isSessionFinished, meetingLinkLabel } from "@/lib/live-session";

type EventRow = {
  id: string; title: string; starts_at: string; ends_at: string; courseTitle: string;
  meetingUrl?: string; kind: "session" | "lecture" | "quiz"; finished: boolean;
};

function localDateKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function CalendarView() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [events, setEvents] = useState<EventRow[]>([]);
  const [selected, setSelected] = useState(() => localDateKey(new Date()));
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setMessage(""); setEvents([]);
      if (!isSupabaseConfigured()) { setMessage("Connect Supabase to view your calendar."); setLoading(false); return; }
      const db = createClient();
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) { if (!cancelled) { setMessage(authError?.message ?? "Sign in to view your calendar."); setLoading(false); } return; }
      const { data: grants, error: grantError } = await db.from("entitlements")
        .select("course_id,lecture_id,live_session_id,granted_at").eq("student_id", user.id).is("revoked_at", null);
      if (grantError) throw new Error(grantError.message);
      const courseIds = [...new Set((grants ?? []).map((g) => g.course_id).filter((id): id is string => Boolean(id)))];
      const lectureIds = [...new Set((grants ?? []).map((g) => g.lecture_id).filter((id): id is string => Boolean(id)))];
      const sessionIds = [...new Set((grants ?? []).map((g) => g.live_session_id).filter((id): id is string => Boolean(id)))];
      const from = new Date(month.getFullYear(), month.getMonth(), 1).toISOString();
      const to = new Date(month.getFullYear(), month.getMonth() + 1, 1).toISOString();
      const sessionDateFilter = `and(starts_at.gte.${from},starts_at.lt.${to})`;
      const empty = Promise.resolve({ data: [], error: null });
      const [cs, ss, cl, sl] = await Promise.all([
        courseIds.length ? db.from("live_sessions").select("id,title,starts_at,ends_at,course_id,status").in("status", ["scheduled", "completed"]).or(sessionDateFilter).in("course_id", courseIds) : empty,
        sessionIds.length ? db.from("live_sessions").select("id,title,starts_at,ends_at,course_id,status").in("status", ["scheduled", "completed"]).or(sessionDateFilter).in("id", sessionIds) : empty,
        courseIds.length ? db.from("lectures").select("id,title,course_id,completion_window_hours,published_at").eq("status", "published").in("course_id", courseIds) : empty,
        lectureIds.length ? db.from("lectures").select("id,title,course_id,completion_window_hours,published_at").eq("status", "published").in("id", lectureIds) : empty,
      ]);
      const firstError = cs.error ?? ss.error ?? cl.error ?? sl.error;
      if (firstError && !cancelled) setMessage("Some calendar items could not be loaded. Please retry.");
      const sessions = [...new Map([...(cs.data ?? []), ...(ss.data ?? [])].map((r) => [r.id, r])).values()];
      const lectures = [...new Map([...(cl.data ?? []), ...(sl.data ?? [])].map((r) => [r.id, r])).values()];
      const visibleCourses = [...new Set([...courseIds, ...sessions.map((r) => r.course_id), ...lectures.map((r) => r.course_id)])];
      const [courses, progress, quizzes, links] = await Promise.all([
        visibleCourses.length ? db.from("courses").select("id,title,starts_at,ends_at").in("id", visibleCourses) : empty,
        lectures.length ? db.from("learning_progress").select("lecture_id,completed_at").eq("student_id", user.id).in("lecture_id", lectures.map((r) => r.id)) : empty,
        visibleCourses.length ? db.from("quizzes").select("id,title,course_id,lecture_id,due_at").eq("published", true).not("due_at", "is", null).in("course_id", visibleCourses) : empty,
        sessions.some((r) => r.status === "scheduled") ? db.from("live_session_links").select("session_id,meeting_url").in("session_id", sessions.filter((r) => r.status === "scheduled").map((r) => r.id)) : empty,
      ]);
      const secondError = courses.error ?? progress.error ?? quizzes.error ?? links.error;
      if (secondError && !cancelled) setMessage("Some calendar details could not be loaded. Please retry.");
      const quizRows = quizzes.data ?? [];
      const attempts = quizRows.length ? await db.from("quiz_attempts").select("quiz_id,passed").eq("student_id", user.id).in("quiz_id", quizRows.map((r) => r.id)) : { data: [], error: null };
      if (attempts.error && !cancelled) setMessage("Some quiz completion details could not be loaded. Please retry.");
      const courseMap = new Map((courses.data ?? []).map((r) => [r.id, r]));
      const linkMap = new Map((links.data ?? []).map((r) => [r.session_id, getSafeMeetingUrl(r.meeting_url)]));
      const completed = new Set((progress.data ?? []).filter((r) => r.completed_at).map((r) => r.lecture_id));
      const passed = new Set((attempts.data ?? []).filter((r) => r.passed).map((r) => r.quiz_id));
      const result: EventRow[] = sessions.map((r) => ({
        ...r, courseTitle: courseMap.get(r.course_id)?.title ?? "Course", kind: "session",
        meetingUrl: r.status === "scheduled" ? linkMap.get(r.id) : undefined,
        finished: isSessionFinished(r.ends_at, r.status, Date.now()),
      }));
      const fromMs = new Date(from).getTime(), toMs = new Date(to).getTime();
      for (const lecture of lectures) {
        const course = courseMap.get(lecture.course_id);
        const grant = (grants ?? []).filter((g) => g.course_id === lecture.course_id || g.lecture_id === lecture.id)
          .sort((a, b) => new Date(a.granted_at).getTime() - new Date(b.granted_at).getTime())[0];
        if (!course || !grant) continue;
        const deadline = getLectureDeadline({ publishedAt: new Date(lecture.published_at ?? course.starts_at), subscriptionAt: new Date(grant.granted_at), normalWindowHours: lecture.completion_window_hours, courseEndsAt: new Date(course.ends_at) });
        if (deadline.getTime() < fromMs || deadline.getTime() >= toMs) continue;
        result.push({ id: `lecture-${lecture.id}`, title: lecture.title, starts_at: deadline.toISOString(), ends_at: deadline.toISOString(), courseTitle: course.title, kind: "lecture", finished: completed.has(lecture.id) });
      }
      for (const quiz of quizRows) {
        if (!quiz.due_at || new Date(quiz.due_at).getTime() < fromMs || new Date(quiz.due_at).getTime() >= toMs) continue;
        result.push({ id: `quiz-${quiz.id}`, title: quiz.title, starts_at: quiz.due_at, ends_at: quiz.due_at, courseTitle: courseMap.get(quiz.course_id)?.title ?? "Course", kind: "quiz", finished: passed.has(quiz.id) });
      }
      result.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
      if (!cancelled) { setEvents(result); setLoading(false); }
    }
    void load().catch((error: unknown) => {
      if (!cancelled) { setMessage(error instanceof Error ? error.message : "We couldn't load your calendar."); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [month, retryKey]);

  const days = useMemo(() => {
    const first = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
    return [...Array(first).fill(null), ...Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => i + 1)];
  }, [month]);
  const finished = (event: EventRow) => event.finished || (event.kind === "session" && new Date(event.ends_at).getTime() <= now);
  const selectedEvents = events.filter((event) => localDateKey(event.starts_at) === selected);
  function changeMonth(delta: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(next); setSelected(localDateKey(next));
  }

  return <section className="subpage">
    <div className="eyebrow"><CalendarDays size={14} /> YOUR SCHEDULE</div>
    <div className="subpage-heading"><div><h1>Calendar</h1><p>Your live sessions, lecture completion dates, and quiz deadlines.</p></div>
      <div className="calendar-month-control"><button className="secondary-button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={16} /></button><strong>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong><button className="secondary-button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={16} /></button></div>
    </div>
    {message && <p className="admin-notice" role="status">{message} <button className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Retry</button></p>}
    <div className="calendar-layout"><div className="calendar-panel">
      <div className="calendar-month-grid">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <strong key={day}>{day}</strong>)}{days.map((day, index) => {
        const iso = day ? `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
        const items = events.filter((event) => localDateKey(event.starts_at) === iso);
        return <button key={iso || `blank-${index}`} disabled={!day} className={`calendar-month-day ${selected === iso ? "selected" : ""}`} onClick={() => day && setSelected(iso)}>{day}<small className={items.length && items.every(finished) ? "event-finished" : ""}>{items.length ? `${items.length} item${items.length > 1 ? "s" : ""}` : ""}</small></button>;
      })}</div>
      <div className="calendar-agenda"><div className="agenda-date"><span>{new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span><span>{selectedEvents.length} item(s)</span></div>
        {loading ? <p>Loading calendar…</p> : selectedEvents.length ? selectedEvents.map((event) => <div className={`agenda-item ${finished(event) ? "calendar-event-finished" : ""}`} key={event.id}>
          <span className="agenda-time">{event.kind === "session" ? new Date(event.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "DUE"}</span>
          <span className={`agenda-line ${event.kind === "session" ? "violet-line" : event.kind === "lecture" ? "mint-line" : "peach-line"}`} />
          <span className="agenda-event"><strong>{event.title}</strong><small>{event.courseTitle} · {finished(event) ? "Finished" : event.kind === "session" ? "Live session" : event.kind === "lecture" ? "Lecture completion" : "Quiz deadline"}</small></span>
          {event.kind === "session" && (event.meetingUrl && !finished(event) ? <a className="meeting-link" href={event.meetingUrl} target="_blank" rel="noopener noreferrer"><Video size={15} /> {meetingLinkLabel(event.meetingUrl)}</a> : <span className="meeting-link meeting-link-disabled" aria-disabled="true"><Video size={15} /> {finished(event) ? "Session ended" : "Link unavailable"}</span>)}
          {event.kind === "quiz" && <FileQuestion size={15} />}
        </div>) : <p className="calendar-empty">No sessions or learning deadlines scheduled for this day.</p>}
      </div></div>
      <aside className="calendar-side"><div className="section-kicker">UPCOMING</div>{events.filter((event) => !finished(event) && new Date(event.starts_at).getTime() >= now).slice(0, 8).map((event) => <button className="deadline-item calendar-upcoming" key={event.id} onClick={() => setSelected(localDateKey(event.starts_at))}>
        <span className={`deadline-date ${event.kind !== "session" ? "peach-date" : ""}`}>{new Date(event.starts_at).getDate()}<br /><small>{new Date(event.starts_at).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}</small></span>
        <span><strong>{event.title}</strong><small>{event.courseTitle}</small></span>
      </button>)}{!loading && !events.some((event) => !finished(event) && new Date(event.starts_at).getTime() >= now) && <p className="calendar-empty">No upcoming items this month.</p>}</aside>
    </div>
  </section>;
}
