"use client";

import { useEffect, useState } from "react";
import { BookOpenCheck, Clock3, GraduationCap, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import CourseReviewForm from "@/components/course-review-form";

type CourseProgress = { id: string; title: string; subject: string; completed: number; total: number; watched: number };

export default function StudentInsightsView({ view }: { view: "progress" | "reviews" }) {
  const [courses, setCourses] = useState<CourseProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setMessage("");
      if (!isSupabaseConfigured()) { setMessage("Connect Supabase to load your learning record."); setLoading(false); return; }
      const db = createClient();
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) { setMessage(authError.message); setLoading(false); return; }
      if (!user) { setMessage("Sign in to view your learning record."); setLoading(false); return; }
      const { data: entitlements, error: entitlementError } = await db.from("entitlements").select("course_id,lecture_id,live_session_id").eq("student_id", user.id).is("revoked_at", null);
      if (entitlementError) { setMessage(entitlementError.message); setLoading(false); return; }
      const courseIds = [...new Set((entitlements ?? []).map((item) => item.course_id).filter((id): id is string => Boolean(id)))];
      const lectureIds = [...new Set((entitlements ?? []).map((item) => item.lecture_id).filter((id): id is string => Boolean(id)))];
      const liveSessionIds = [...new Set((entitlements ?? []).map((item) => item.live_session_id).filter((id): id is string => Boolean(id)))];
      const [courseLectures, entitledLectures, entitledSessions] = await Promise.all([
        courseIds.length ? db.from("lectures").select("id,course_id").eq("status", "published").in("course_id", courseIds) : Promise.resolve({ data: [], error: null }),
        lectureIds.length ? db.from("lectures").select("id,course_id").eq("status", "published").in("id", lectureIds) : Promise.resolve({ data: [], error: null }),
        liveSessionIds.length ? db.from("live_sessions").select("course_id").in("id", liveSessionIds) : Promise.resolve({ data: [], error: null }),
      ]);
      const lectureError = courseLectures.error ?? entitledLectures.error ?? entitledSessions.error;
      if (lectureError) { setMessage(lectureError.message); setLoading(false); return; }
      const lectures = [...new Map([...(courseLectures.data ?? []), ...(entitledLectures.data ?? [])].map((lecture) => [lecture.id, lecture])).values()];
      const ids = lectures.map((lecture) => lecture.id);
      const visibleCourseIds = [...new Set([...courseIds, ...lectures.map((lecture) => lecture.course_id), ...(entitledSessions.data ?? []).map((session) => session.course_id)])];
      const [progressResult, courseResult] = await Promise.all([
        ids.length ? db.from("learning_progress").select("lecture_id,watched_seconds,completed_at").eq("student_id", user.id).in("lecture_id", ids) : Promise.resolve({ data: [], error: null }),
        visibleCourseIds.length ? db.from("courses").select("id,title,subject").in("id", visibleCourseIds) : Promise.resolve({ data: [], error: null }),
      ]);
      const dataError = progressResult.error ?? courseResult.error;
      if (dataError) { setMessage(dataError.message); setLoading(false); return; }
      const progress = new Map((progressResult.data ?? []).map((row) => [row.lecture_id, row]));
      const summaries = new Map<string, CourseProgress>();
      (courseResult.data ?? []).forEach((course) => summaries.set(course.id, { id: course.id, title: course.title, subject: course.subject, completed: 0, total: 0, watched: 0 }));
      lectures.forEach((lecture) => {
        const summary = summaries.get(lecture.course_id);
        if (!summary) return;
        summary.total += 1;
        const row = progress.get(lecture.id);
        if (row?.completed_at) summary.completed += 1;
        if (row) summary.watched += Number(row.watched_seconds);
      });
      if (!cancelled) setCourses([...summaries.values()]);
      setLoading(false);
    }
    void load();
    return () => { cancelled = true; };
  }, [retryKey]);

  const completed = courses.reduce((total, course) => total + course.completed, 0);
  const lessonCount = courses.reduce((total, course) => total + course.total, 0);
  const watched = courses.reduce((total, course) => total + course.watched, 0);
  const title = view === "progress" ? "My progress" : "Reviews";
  return <section className="subpage student-insights"><div className="eyebrow">{view === "progress" ? <BookOpenCheck size={14} /> : <Star size={14} />} {view === "progress" ? "YOUR LEARNING JOURNEY" : "YOUR COURSE FEEDBACK"}</div><div className="subpage-heading"><div><h1>{title}</h1><p>{view === "progress" ? "Track completed lessons and time spent learning." : "Read course feedback and share your own experience."}</p></div></div>
    {view === "progress" && !loading && !message && <div className="insight-stats"><article><span><BookOpenCheck size={17} /></span><small>Lessons completed</small><strong>{completed} / {lessonCount}</strong></article><article><span><Clock3 size={17} /></span><small>Time watched</small><strong>{Math.round(watched / 360) / 10}h</strong></article><article><span><GraduationCap size={17} /></span><small>Active courses</small><strong>{courses.length}</strong></article></div>}
    {loading ? <p role="status">Loading your learning record…</p> : message ? <div className="empty-state">{message}<p><button className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Try again</button></p></div> : !courses.length ? <div className="resource-empty"><span className="resource-empty-icon">{view === "progress" ? <BookOpenCheck size={23} /> : <Star size={23} />}</span><h2>{view === "progress" ? "Your progress starts here" : "No enrolled courses yet"}</h2><p>Enroll in a course to see your learning record and leave a review.</p></div> : view === "progress" ? <div className="progress-course-list">{courses.map((course) => { const percent = course.total ? Math.round(course.completed * 100 / course.total) : 0; return <article className="progress-course-card" key={course.id}><div className="progress-course-heading"><span className="resource-file-icon"><BookOpenCheck size={18} /></span><span><strong>{course.title}</strong><small>{course.subject}</small></span><b>{percent}%</b></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div><small>{course.completed} of {course.total} lessons completed · {Math.round(course.watched / 60)} min watched</small></article>; })}</div> : <div className="review-course-list">{courses.map((course) => <article className="review-course-card" key={course.id}><div><strong>{course.title}</strong><small>{course.subject}</small></div><CourseReviewForm courseId={course.id} showCommunityReviews={false} /></article>)}</div>}
  </section>;
}
