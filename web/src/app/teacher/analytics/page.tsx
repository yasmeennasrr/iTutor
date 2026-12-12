"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpenCheck, ChartNoAxesCombined, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Course = { id: string; title: string; subject: string; status: string };
type Review = { rating: number; course_id: string };

export default function TeacherAnalyticsPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [lectureCount, setLectureCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => { void (async () => {
    if (!isSupabaseConfigured()) { setError("Connect Supabase to view course analytics."); setLoading(false); return; }
    const db = createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) { setError("Sign in with your teacher account to continue."); setLoading(false); return; }
    const { data, error: courseError } = await db.from("courses").select("id,title,subject,status").eq("teacher_id", user.id).order("created_at", { ascending: false });
    if (courseError) { setError(courseError.message); setLoading(false); return; }
    const own = (data ?? []) as Course[]; setCourses(own);
    if (own.length) {
      const ids = own.map((course) => course.id);
      const [lectureResult, reviewResult] = await Promise.all([
        db.from("lectures").select("id,status").in("course_id", ids),
        db.from("reviews").select("rating,course_id").in("course_id", ids).eq("moderation_status", "approved"),
      ]);
      if (lectureResult.error) setError(lectureResult.error.message); else setLectureCount(lectureResult.data?.length ?? 0);
      if (reviewResult.error) setError(reviewResult.error.message); else setReviews((reviewResult.data ?? []) as Review[]);
    }
    setLoading(false);
  })(); }, []);
  const average = reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : null;
  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content teacher-dashboard teacher-section-page">
    <div className="teacher-dashboard-heading"><div><span className="eyebrow"><ChartNoAxesCombined size={14} /> PERFORMANCE</span><h1>Course analytics</h1><p className="application-intro">Track the health of your course library and student feedback.</p></div><Link className="secondary-button" href="/teacher/courses">Your courses <ArrowRight size={14} /></Link></div>
    {error && <p className="form-error" role="alert">{error}</p>}{loading && <p role="status">Loading course analytics…</p>}
    {!loading && !error && <><div className="teacher-dashboard-stats teacher-analytics-stats"><article className="teacher-stat-card teacher-stat-purple"><span className="teacher-stat-icon"><BookOpenCheck size={18} /></span><strong>{courses.length}</strong><span>Total courses</span></article><article className="teacher-stat-card teacher-stat-blue"><span className="teacher-stat-icon teacher-stat-mint"><ChartNoAxesCombined size={18} /></span><strong>{courses.filter((course) => course.status === "published").length}</strong><span>Published courses</span></article><article className="teacher-stat-card teacher-stat-peach"><span className="teacher-stat-icon teacher-stat-blue"><BookOpenCheck size={18} /></span><strong>{lectureCount}</strong><span>Lectures created</span></article><article className="teacher-stat-card teacher-stat-pink"><span className="teacher-stat-icon teacher-stat-peach"><Star size={18} /></span><strong>{average === null ? "—" : average.toFixed(1)}</strong><span>{reviews.length ? `${reviews.length} approved reviews` : "No approved reviews yet"}</span></article></div>
      <section className="application-card teacher-analytics-card"><div className="section-heading"><div><div className="section-kicker">COURSE PERFORMANCE</div><h2>Published content</h2></div><span className="analytics-period">All time</span></div>{courses.filter((course) => course.status === "published").length ? courses.filter((course) => course.status === "published").map((course) => <article className="analytics-course-row" key={course.id}><span><strong>{course.title}</strong><small>{course.subject}</small></span><span className="review-status status-published">Published</span><Link className="text-link" href={`/teacher/courses/${course.id}`}>Open <ArrowRight size={13} /></Link></article>) : <div className="empty-state">Publish a course to start tracking its performance.</div>}</section>
      <p className="analytics-data-note">Student enrollment and completion metrics will appear here as learners use your published courses.</p></>}
  </section></main>;
}
