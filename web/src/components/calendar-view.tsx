"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, FileQuestion } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { canAccessLiveSession } from "@/lib/learning-rules";

type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  course_id: string;
  courseTitle?: string;
  meetingUrl?: string;
  kind: "session" | "lecture" | "quiz";
};

function localDateKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function CalendarView() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [events, setEvents] = useState<EventRow[]>([]);
  const [selected, setSelected] = useState(() => localDateKey(new Date()));
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setMessage("");
      if (!isSupabaseConfigured()) { setMessage("Connect Supabase to view your calendar."); setLoading(false); return; }
      const supabase = createClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) { if (!cancelled) setMessage(authError.message); setEvents([]); setLoading(false); return; }
      if (!auth.user) { setMessage("Sign in to view your calendar."); setEvents([]); setLoading(false); return; }

      const { data: entitlements, error: entitlementsError } = await supabase.from("entitlements")
        .select("course_id,lecture_id,live_session_id").eq("student_id", auth.user.id).is("revoked_at", null);
      if (entitlementsError) { if (!cancelled) setMessage(entitlementsError.message); setEvents([]); setLoading(false); return; }
      const courseEntitlements = (entitlements ?? []).map((row) => ({ courseId: row.course_id }));
      const sessionEntitlements = (entitlements ?? []).map((row) => ({ liveSessionId: row.live_session_id }));
      const courseIds = [...new Set(courseEntitlements.map((row) => row.courseId).filter((id): id is string => Boolean(id)))];
      const sessionIds = [...new Set(sessionEntitlements.map((row) => row.liveSessionId).filter((id): id is string => Boolean(id)))];
      const lectureEntitlementIds = [...new Set((entitlements ?? []).map((row) => row.lecture_id).filter((id): id is string => Boolean(id)))];
      const from = new Date(month.getFullYear(), month.getMonth(), 1).toISOString();
      const to = new Date(month.getFullYear(), month.getMonth() + 1, 1).toISOString();

      const [courseSessions, individualSessions, courseLectures, individualLectures] = await Promise.all([
        courseIds.length ? supabase.from("live_sessions").select("id,title,starts_at,ends_at,course_id").eq("status", "scheduled").gte("starts_at", from).lt("starts_at", to).in("course_id", courseIds).order("starts_at") : Promise.resolve({ data: [], error: null }),
        sessionIds.length ? supabase.from("live_sessions").select("id,title,starts_at,ends_at,course_id").eq("status", "scheduled").gte("starts_at", from).lt("starts_at", to).in("id", sessionIds).order("starts_at") : Promise.resolve({ data: [], error: null }),
        courseIds.length ? supabase.from("lectures").select("id,title,course_id,completion_window_hours").eq("status", "published").in("course_id", courseIds) : Promise.resolve({ data: [], error: null }),
        lectureEntitlementIds.length ? supabase.from("lectures").select("id,title,course_id,completion_window_hours").eq("status", "published").in("id", lectureEntitlementIds) : Promise.resolve({ data: [], error: null }),
      ]);
      const queryError = courseSessions.error ?? individualSessions.error ?? courseLectures.error ?? individualLectures.error;
      if (queryError) { if (!cancelled) setMessage(queryError.message); setEvents([]); setLoading(false); return; }

      const sessionById = new Map([...(courseSessions.data ?? []), ...(individualSessions.data ?? [])].map((row) => [row.id, row]));
      const entitledSessions = [...sessionById.values()].filter((session) => canAccessLiveSession({
        courseId: session.course_id,
        sessionId: session.id,
        courseEntitlements,
        sessionEntitlements,
      }));
      const lectureById = new Map([...(courseLectures.data ?? []), ...(individualLectures.data ?? [])].map((row) => [row.id, row]));
      const lectureRows = [...lectureById.values()];
      const accessibleLectureIds = lectureRows.map((lecture) => lecture.id);
      const [progressResult, quizzesResult] = await Promise.all([
        accessibleLectureIds.length ? supabase.from("learning_progress").select("lecture_id,completed_at").eq("student_id", auth.user.id).in("lecture_id", accessibleLectureIds) : Promise.resolve({ data: [], error: null }),
        supabase.from("quizzes").select("id,title,course_id,lecture_id,due_at").eq("published", true).not("due_at", "is", null),
      ]);
      if (progressResult.error || quizzesResult.error) {
        if (!cancelled) setMessage(progressResult.error?.message ?? quizzesResult.error?.message ?? "We couldn't load your course deadlines.");
        setEvents([]); setLoading(false); return;
      }
      const completed = new Set((progressResult.data ?? []).filter((row) => row.completed_at).map((row) => row.lecture_id));
      const lectureDeadlines = await Promise.all(lectureRows.filter((lecture) => !completed.has(lecture.id)).map(async (lecture) => ({
        lecture,
        result: await supabase.rpc("lecture_deadline", { p_student_id: auth.user.id, p_lecture_id: lecture.id }),
      })));
      const deadlineError = lectureDeadlines.find((item) => item.result.error)?.result.error;
      if (deadlineError) { if (!cancelled) setMessage(deadlineError.message); setEvents([]); setLoading(false); return; }
      const courseIdsForNames = [...new Set([
        ...entitledSessions.map((session) => session.course_id),
        ...lectureRows.map((lecture) => lecture.course_id),
        ...(quizzesResult.data ?? []).map((quiz) => quiz.course_id),
      ])];
      const [courseNames, meetingLinks] = await Promise.all([
        courseIdsForNames.length ? supabase.from("courses").select("id,title").in("id", courseIdsForNames) : Promise.resolve({ data: [], error: null }),
        entitledSessions.length ? supabase.from("live_session_links").select("session_id,meeting_url").in("session_id", entitledSessions.map((session) => session.id)) : Promise.resolve({ data: [], error: null }),
      ]);
      if (courseNames.error || meetingLinks.error) {
        if (!cancelled) setMessage(courseNames.error?.message ?? meetingLinks.error?.message ?? "We couldn't load course or meeting details.");
        setEvents([]); setLoading(false); return;
      }
      const names = new Map((courseNames.data ?? []).map((row) => [row.id, row.title]));
      const meetings = new Map((meetingLinks.data ?? []).map((row) => [row.session_id, row.meeting_url]));
      const monthEvents: EventRow[] = entitledSessions.map((row) => ({
        ...row, courseTitle: names.get(row.course_id) ?? "Course", meetingUrl: meetings.get(row.id), kind: "session" as const,
      }));
      lectureDeadlines.forEach(({ lecture, result }) => {
        const dueAt = typeof result.data === "string" ? result.data : result.data ? String(result.data) : "";
        if (!dueAt || new Date(dueAt) < new Date(from) || new Date(dueAt) >= new Date(to)) return;
        monthEvents.push({
          id: `lecture-${lecture.id}`, title: lecture.title, starts_at: dueAt, ends_at: dueAt,
          course_id: lecture.course_id, courseTitle: names.get(lecture.course_id) ?? "Course", kind: "lecture",
        });
      });
      (quizzesResult.data ?? []).forEach((quiz) => {
        const dueAt = quiz.due_at;
        if (!dueAt || new Date(dueAt) < new Date(from) || new Date(dueAt) >= new Date(to)) return;
        monthEvents.push({
          id: `quiz-${quiz.id}`, title: quiz.title, starts_at: dueAt, ends_at: dueAt,
          course_id: quiz.course_id, courseTitle: names.get(quiz.course_id) ?? "Course", kind: "quiz",
        });
      });
      monthEvents.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
      if (!cancelled) setEvents(monthEvents);
      setLoading(false);
    }

    void load().catch((error: unknown) => {
      if (!cancelled) { setMessage(error instanceof Error ? error.message : "We couldn't load your calendar."); setEvents([]); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [month, retryKey]);

  const days = useMemo(() => {
    const firstWeekday = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(firstWeekday).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [month]);
  const selectedEvents = events.filter((event) => localDateKey(event.starts_at) === selected);
  function changeMonth(delta: number) { setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1)); }

  return <section className="subpage">
    <div className="eyebrow"><CalendarDays size={14} /> YOUR SCHEDULE</div>
    <div className="subpage-heading"><div><h1>Calendar</h1><p>Your live sessions, lecture completion dates, and quiz deadlines.</p></div><div className="calendar-month-control"><button className="secondary-button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={16} /></button><strong>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong><button className="secondary-button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={16} /></button></div></div>
    {message && <p className="admin-notice" role="status">{message} <button type="button" className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Retry</button></p>}
    <div className="calendar-layout">
      <div className="calendar-panel">
        <div className="calendar-month-grid">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <strong key={day}>{day}</strong>)}{days.map((day, index) => {
          const iso = day ? `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
          const count = events.filter((event) => localDateKey(event.starts_at) === iso).length;
          return <button key={iso || `blank-${index}`} disabled={!day} className={`calendar-month-day ${selected === iso ? "selected" : ""}`} onClick={() => day && setSelected(iso)}>{day}<small>{count ? `${count} item${count > 1 ? "s" : ""}` : ""}</small></button>;
        })}</div>
        <div className="calendar-agenda"><div className="agenda-date"><span>{new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span><span>{selectedEvents.length} item(s)</span></div>
          {loading ? <p>Loading calendar…</p> : selectedEvents.length ? selectedEvents.map((event) => <div className="agenda-item" key={event.id}>
            <span className="agenda-time">{event.kind === "session" ? new Date(event.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "DUE"}</span>
            <span className={`agenda-line ${event.kind === "session" ? "violet-line" : event.kind === "lecture" ? "mint-line" : "peach-line"}`} />
            <span className="agenda-event"><strong>{event.kind === "session" ? event.title : event.title}</strong><small>{event.kind === "session" ? `${event.courseTitle} · Ends ${new Date(event.ends_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : `${event.kind === "lecture" ? "Lecture completion" : "Quiz deadline"} · ${event.courseTitle} · ${new Date(event.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}</small></span>
            {event.kind === "session" && event.meetingUrl && new Date(event.starts_at) <= new Date() && new Date(event.ends_at) > new Date() && <a className="icon-button" href={event.meetingUrl} target="_blank" rel="noreferrer" aria-label="Join live session"><ArrowRight size={16} /></a>}
            {event.kind === "quiz" && <FileQuestion size={15} aria-label="Quiz" />}
          </div>) : <p className="calendar-empty">No sessions or learning deadlines scheduled for this day.</p>}
        </div>
      </div>
      <aside className="calendar-side"><div className="section-kicker">UPCOMING</div>{events.filter((event) => new Date(event.starts_at) >= new Date()).slice(0, 8).map((event) => <button className="deadline-item calendar-upcoming" key={event.id} onClick={() => setSelected(localDateKey(event.starts_at))}>
        <span className={`deadline-date ${event.kind !== "session" ? "peach-date" : ""}`}>{new Date(event.starts_at).getDate()}<br /><small>{new Date(event.starts_at).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}</small></span>
        <span><strong>{event.title}</strong><small>{event.kind === "session" ? `${event.courseTitle} · ${new Date(event.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : `${event.kind === "lecture" ? "Lecture due" : "Quiz due"} · ${event.courseTitle}`}</small></span>
      </button>)}{events.length === 0 && <p className="calendar-empty">Scheduled sessions and course deadlines will appear here.</p>}</aside>
    </div>
  </section>;
}
