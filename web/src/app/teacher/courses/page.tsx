"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpenCheck, CalendarDays, CircleDollarSign, Plus, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type CourseRow = {
  id: string;
  title: string;
  subject: string;
  curriculum: string;
  grade: string;
  delivery_type: "recorded" | "live_only" | "hybrid";
  status: "draft" | "published" | "archived";
  course_price: number;
  starts_at: string;
  ends_at: string;
};

export default function TeacherCoursesPage() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [courseFilter, setCourseFilter] = useState<"all" | "published" | "draft">("all");

  async function load() {
    setLoading(true);
    setLoadError("");
    if (!isSupabaseConfigured()) {
      setLoadError("Connect Supabase before managing courses.");
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    const user = authData.user;
    if (authError) {
      setLoadError(authError.message);
      setLoading(false);
      return;
    }
    if (!user) {
      setError("Sign in with your teacher account to continue.");
      setLoading(false);
      return;
    }
    const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError) {
      setLoadError(profileError.message);
      setLoading(false);
      return;
    }
    setRole(profile?.role ?? "");
    if (profile?.role !== "teacher" && profile?.role !== "admin") {
      setLoading(false);
      return;
    }
    const { data, error: courseError } = await supabase.from("courses")
      .select("id, title, subject, curriculum, grade, delivery_type, status, course_price, starts_at, ends_at")
      .eq("teacher_id", user.id)
      .order("created_at", { ascending: false });
    if (courseError) setLoadError(courseError.message);
    else setCourses((data ?? []) as CourseRow[]);
    setLoading(false);
  }

  useEffect(() => { void Promise.resolve().then(load); }, []);

  async function publishCourse(courseId: string) {
    setError("");
    setNotice("");
    setBusy(true);
    const { error: updateError } = await createClient().from("courses").update({ status: "published" }).eq("id", courseId);
    setBusy(false);
    if (updateError) {
      setError(updateError.message || "Add the required course content before publishing this course.");
      return;
    }
    setNotice("Course published to the catalog.");
    await load();
  }

  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content">
    <span className="eyebrow"><ShieldCheck size={14} /> TEACHER WORKSPACE</span>
    <h1>My courses</h1>
    <p className="application-intro">Manage your published courses and drafts, or create a new course.</p>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {loadError && <><p className="form-error" role="alert">{loadError}</p><button className="secondary-button" onClick={() => void load()}>Try again</button></>}
    {loading && <p role="status">Loading your courses…</p>}
    {!loading && role !== "teacher" && role !== "admin" && <div className="application-card"><h2>Teacher access required</h2><p>Submit your credentials first. An administrator must verify your teacher account before you can create or publish courses.</p><Link className="primary-button" href="/teacher/apply">Apply to teach <ArrowRight size={15} /></Link></div>}
    {(role === "teacher" || role === "admin") && <div className="teacher-course-list teacher-manage-courses">
      <div className="section-heading"><div><div className="section-kicker">YOUR CLASSROOM</div><h2>Course library</h2></div><Link className="primary-button" href="/teacher/create-course"><Plus size={14} /> Create course</Link></div>
      <div className="teacher-course-filters" aria-label="Filter courses">{(["all", "published", "draft"] as const).map((filter) => <button type="button" key={filter} className={courseFilter === filter ? "selected" : ""} onClick={() => setCourseFilter(filter)}>{filter === "all" ? "All Courses" : filter === "published" ? "Published" : "Drafts"} ({filter === "all" ? courses.length : courses.filter((course) => course.status === filter).length})</button>)}</div>
      {!loading && !loadError && courses.length === 0 && <div className="empty-state">You haven’t created a course yet. <Link href="/teacher/create-course">Create your first course</Link>.</div>}
      <div className="teacher-library-grid">{courses.filter((course) => courseFilter === "all" || course.status === courseFilter).map((course, index) => <article className="teacher-library-card" key={course.id}><div className={`teacher-library-cover tone-${index % 3}`}><BookOpenCheck size={28} /><span>{course.subject}</span></div>
        <div className="review-card-heading"><span className="status-icon"><BookOpenCheck size={19} /></span><span><strong>{course.title}</strong><small>{course.curriculum} · {course.grade} · {course.subject} · {course.delivery_type.replace("_", " ")}</small></span><span className="review-status">{course.status}</span></div>
        <div className="teacher-library-meta"><span><CircleDollarSign size={15} /> EGP {Number(course.course_price).toFixed(2)}</span><span><CalendarDays size={15} /> {new Date(course.starts_at).toLocaleDateString()} – {new Date(course.ends_at).toLocaleDateString()}</span></div><Link className="teacher-library-link" href={"/teacher/courses/" + course.id}>Manage content <ArrowRight size={14} /></Link>
        {course.status === "draft" && <button className="primary-button" disabled={busy} onClick={() => void publishCourse(course.id)}>Publish course <ArrowRight size={15} /></button>}
      </article>)}</div>
    </div>}
  </section></main>;
}
