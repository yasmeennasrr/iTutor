"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { canAccessLiveSession } from "@/lib/learning-rules";

type EventRow = { id: string; title: string; starts_at: string; ends_at: string; course_id: string; courseTitle?: string; meetingUrl?: string };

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
      setLoading(true); setMessage("");
      if (!isSupabaseConfigured()) { setMessage("Connect Supabase to view your live sessions."); setLoading(false); return; }
      const supabase = createClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) { if (!cancelled) setMessage(authError.message); setEvents([]); setLoading(false); return; }
      if (!auth.user) { setMessage("Sign in to view your calendar."); setEvents([]); setLoading(false); return; }
      const { data: entitlements, error: entitlementsError } = await supabase
        .from("entitlements")
        .select("course_id,live_session_id")
        .eq("student_id", auth.user.id)
        .is("revoked_at", null);
      if (entitlementsError) { if (!cancelled) setMessage(entitlementsError.message); setEvents([]); setLoading(false); return; }
      const courseEntitlements = (entitlements ?? []).map((row) => ({ courseId: row.course_id }));
      const sessionEntitlements = (entitlements ?? []).map((row) => ({ liveSessionId: row.live_session_id }));
      const courseIds = [...new Set(courseEntitlements.map((row) => row.courseId).filter((id): id is string => Boolean(id)))];
      const sessionIds = [...new Set(sessionEntitlements.map((row) => row.liveSessionId).filter((id): id is string => Boolean(id)))];
      if (courseIds.length === 0 && sessionIds.length === 0) {
        if (!cancelled) setEvents([]);
        setLoading(false);
        return;
      }
      const from = new Date(month.getFullYear(), month.getMonth(), 1).toISOString();
      const to = new Date(month.getFullYear(), month.getMonth() + 1, 1).toISOString();
      const [courseSessions, individualSessions] = await Promise.all([
        courseIds.length
          ? supabase.from("live_sessions").select("id,title,starts_at,ends_at,course_id").eq("status", "scheduled").gte("starts_at", from).lt("starts_at", to).in("course_id", courseIds).order("starts_at")
          : Promise.resolve({ data: [], error: null }),
        sessionIds.length
          ? supabase.from("live_sessions").select("id,title,starts_at,ends_at,course_id").eq("status", "scheduled").gte("starts_at", from).lt("starts_at", to).in("id", sessionIds).order("starts_at")
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (courseSessions.error || individualSessions.error) {
        if (!cancelled) setMessage(courseSessions.error?.message ?? individualSessions.error?.message ?? "We couldn't load your calendar.");
        setLoading(false);
        return;
      }
      const sessionsById = new Map([...(courseSessions.data ?? []), ...(individualSessions.data ?? [])].map((row) => [row.id, row]));
      const data = [...sessionsById.values()].filter((session) => canAccessLiveSession({
        courseId: session.course_id,
        sessionId: session.id,
        courseEntitlements,
        sessionEntitlements,
      }));
      const ids = [...new Set((data ?? []).map((row) => row.course_id))];
      const [coursesResult, linksResult] = await Promise.all([
        ids.length ? supabase.from("courses").select("id,title").in("id", ids) : Promise.resolve({ data: [], error: null }),
        data?.length ? supabase.from("live_session_links").select("session_id,meeting_url").in("session_id", data.map((row) => row.id)) : Promise.resolve({ data: [], error: null }),
      ]);
      if (coursesResult.error || linksResult.error) {
        if (!cancelled) setMessage(coursesResult.error?.message ?? linksResult.error?.message ?? "We couldn't load course or meeting details.");
        setLoading(false);
        return;
      }
      const courseNames = new Map((coursesResult.data ?? []).map((c) => [c.id, c.title]));
      const meetingUrls = new Map((linksResult.data ?? []).map((l) => [l.session_id, l.meeting_url]));
      if (!cancelled) setEvents((data ?? []).map((row) => ({ ...row, courseTitle: courseNames.get(row.course_id) ?? "Course", meetingUrl: meetingUrls.get(row.id) })));
      setLoading(false);
    }
    void load().catch((error: unknown) => {
      if (!cancelled) { setMessage(error instanceof Error ? error.message : "We couldn't load your calendar."); setEvents([]); setLoading(false); }
    }); return () => { cancelled = true; };
  }, [month, retryKey]);

  const days = useMemo(() => {
    const firstWeekday = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(firstWeekday).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [month]);
  const selectedEvents = events.filter((event) => localDateKey(event.starts_at) === selected);
  function changeMonth(delta: number) { setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1)); }

  return <section className="subpage"><div className="eyebrow"><CalendarDays size={14} /> YOUR SCHEDULE</div><div className="subpage-heading"><div><h1>Calendar</h1><p>Your enrolled live sessions and course meeting links.</p></div><div className="calendar-month-control"><button className="secondary-button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={16} /></button><strong>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong><button className="secondary-button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={16} /></button></div></div>{message && <p className="admin-notice" role="status">{message} <button type="button" className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Retry</button></p>}<div className="calendar-layout"><div className="calendar-panel"><div className="calendar-month-grid">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <strong key={day}>{day}</strong>)}{days.map((day, index) => { const iso = day ? `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const count = events.filter((event) => localDateKey(event.starts_at) === iso).length; return <button key={iso || `blank-${index}`} disabled={!day} className={`calendar-month-day ${selected === iso ? "selected" : ""}`} onClick={() => day && setSelected(iso)}>{day}<small>{count ? `${count} session${count > 1 ? "s" : ""}` : ""}</small></button>; })}</div><div className="calendar-agenda"><div className="agenda-date"><span>{new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span><span>{selectedEvents.length} sessions</span></div>{loading ? <p>Loading calendar…</p> : selectedEvents.length ? selectedEvents.map((event) => <div className="agenda-item" key={event.id}><span className="agenda-time">{new Date(event.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span><span className="agenda-line violet-line" /><span className="agenda-event"><strong>{event.title}</strong><small>{event.courseTitle} · {new Date(event.ends_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></span>{event.meetingUrl && new Date(event.starts_at) <= new Date() && new Date(event.ends_at) > new Date() && <a className="icon-button" href={event.meetingUrl} target="_blank" rel="noreferrer" aria-label="Join live session"><ArrowRight size={16} /></a>}</div>) : <p className="calendar-empty">No enrolled sessions scheduled for this day.</p>}</div></div><aside className="calendar-side"><div className="section-kicker">NEXT SESSIONS</div>{events.filter((event) => new Date(event.starts_at) >= new Date()).slice(0, 5).map((event) => <button className="deadline-item calendar-upcoming" key={event.id} onClick={() => setSelected(localDateKey(event.starts_at))}><span className="deadline-date">{new Date(event.starts_at).getDate()}<br /><small>{new Date(event.starts_at).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}</small></span><span><strong>{event.title}</strong><small>{event.courseTitle} · {new Date(event.starts_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></span></button>)}{events.length === 0 && <p className="calendar-empty">Upcoming enrolled sessions will appear here.</p>}</aside></div></section>;
}

