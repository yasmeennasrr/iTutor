"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Bell, BookOpenCheck, CalendarDays, CircleHelp, GraduationCap, Plus, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Course = { id: string; title: string; subject: string; status: "draft" | "published" | "archived"; delivery_type: string; created_at: string };
type SupportRequest = { id: string; course_id: string; subject: string; status: string; created_at: string };
type TeacherNotice = { id: string; title: string; body: string; href: string | null; read_at: string | null; created_at: string };

export default function TeacherDashboardPage() {
  const [name, setName] = useState("Teacher");
  const [courses, setCourses] = useState<Course[]>([]);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [notices, setNotices] = useState<TeacherNotice[]>([]);
  const [courseNames, setCourseNames] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!isSupabaseConfigured()) { setError("Connect Supabase to open your teacher dashboard."); setLoading(false); return; }
      const db = createClient();
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) { setError(authError.message); setLoading(false); return; }
      if (!user) { setError("Sign in with your teacher account to continue."); setLoading(false); return; }
      const [{ data: profile, error: profileError }, { data: courseRows, error: courseError }, { data: supportRows, error: supportError }, { data: noticeRows, error: noticeError }] = await Promise.all([
        db.from("profiles").select("full_name,role").eq("id", user.id).maybeSingle(),
        db.from("courses").select("id,title,subject,status,delivery_type,created_at").eq("teacher_id", user.id).order("created_at", { ascending: false }),
        db.from("support_requests").select("id,course_id,subject,status,created_at").eq("teacher_id", user.id).order("created_at", { ascending: false }).limit(5),
        db.from("notifications").select("id,title,body,href,read_at,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
      ]);
      if (cancelled) return;
      const loadError = profileError ?? courseError ?? supportError ?? noticeError;
      if (loadError) setError(loadError.message);
      setRole(profile?.role ?? "");
      setName(profile?.full_name?.split(" ")[0] || "Teacher");
      const ownCourses = (courseRows ?? []) as Course[];
      const support = (supportRows ?? []) as SupportRequest[];
      setCourses(ownCourses);
      setRequests(support);
      setNotices((noticeRows ?? []) as TeacherNotice[]);
      setCourseNames(new Map(ownCourses.map((course) => [course.id, course.title])));
      setLoading(false);
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  const openRequests = requests.filter((request) => request.status === "open" || request.status === "in_progress").length;
  async function openNotice(notice: TeacherNotice) {
    const db = createClient();
    const { error: readError } = await db.rpc("mark_notification_read", { p_notification_id: notice.id });
    if (readError) { setError(readError.message); return; }
    setNotices((current) => current.map((row) => row.id === notice.id ? { ...row, read_at: new Date().toISOString() } : row));
    if (notice.href) window.location.assign(notice.href);
  }
  return <main className="simple-page">
    <section className="teacher-page-content teacher-dashboard">
      <div className="teacher-dashboard-heading"><div><span className="eyebrow"><ShieldCheck size={14} /> TEACHER WORKSPACE</span><h1>Good morning, {name}! <span className="wave">👋</span></h1><p className="application-intro">Here’s what’s happening with your courses.</p></div><Link className="primary-button" href="/teacher/courses#course-setup"><Plus size={16} /> Create course</Link></div>
      {error && <p className="form-error" role="alert">{error} {error.startsWith("Sign in") && <Link href="/login?role=teacher">Log in</Link>}</p>}
      {!loading && role !== "teacher" && role !== "admin" && <div className="application-card"><h2>Teacher access required</h2><p>Submit your credentials first. An administrator must verify your account before you can publish courses.</p><Link className="primary-button" href="/teacher/apply">Apply to teach <ArrowRight size={15} /></Link></div>}
      {(role === "teacher" || role === "admin") && <>
        <section className="teacher-dashboard-stats" aria-label="Course summary">
          <article className="teacher-stat-card teacher-stat-purple"><span className="teacher-stat-icon"><BookOpenCheck size={18} /></span><strong>{loading ? "—" : courses.length}</strong><span>Courses</span></article>
          <article className="teacher-stat-card teacher-stat-blue"><span className="teacher-stat-icon teacher-stat-mint"><GraduationCap size={18} /></span><strong>{loading ? "—" : courses.filter((course) => course.status === "published").length}</strong><span>Published courses</span></article>
          <article className="teacher-stat-card teacher-stat-peach"><span className="teacher-stat-icon teacher-stat-peach"><CalendarDays size={18} /></span><strong>{loading ? "—" : courses.filter((course) => course.status === "draft").length}</strong><span>Draft courses</span></article>
          <article className="teacher-stat-card teacher-stat-pink"><span className="teacher-stat-icon teacher-stat-blue"><CircleHelp size={18} /></span><strong>{loading ? "—" : openRequests}</strong><span>Open student questions</span></article>
        </section>
        {notices.length > 0 && <section className="application-card teacher-dashboard-activity"><div className="section-kicker">PLATFORM NOTICES</div><h2>Updates from iLearn</h2>{notices.map((notice) => <button className="teacher-question teacher-notice-button" key={notice.id} onClick={() => void openNotice(notice)}><span className="teacher-question-icon"><Bell size={16} /></span><span><strong>{notice.title}</strong><small>{notice.body} · {new Date(notice.created_at).toLocaleDateString()}</small></span>{!notice.read_at && <span className="review-status">New</span>}</button>)}</section>}
        <div className="teacher-dashboard-panels">
          <section className="application-card teacher-dashboard-courses"><div className="section-heading"><div><div className="section-kicker">YOUR CLASSROOM</div><h2>Recent courses</h2></div><Link className="text-link" href="/teacher/courses">View all <ArrowRight size={14} /></Link></div>
            {loading ? <p role="status">Loading courses…</p> : courses.length ? courses.slice(0, 4).map((course) => <article className="teacher-dashboard-course" key={course.id}><span className="teacher-course-mark"><BookOpenCheck size={17} /></span><span><strong>{course.title}</strong><small>{course.subject} · {course.delivery_type.replace("_", " ")}</small></span><span className={`review-status ${course.status === "published" ? "status-published" : ""}`}>{course.status}</span><Link className="text-link" href={`/teacher/courses/${course.id}`}>Manage <ArrowRight size={13} /></Link></article>) : <div className="empty-state">You haven’t created a course yet. Start with a course draft.</div>}
          </section>
          <section className="application-card teacher-dashboard-activity"><div className="section-kicker">STUDENT SUPPORT</div><h2>Recent questions</h2>{loading ? <p role="status">Loading support requests…</p> : requests.length ? requests.slice(0, 4).map((request) => <article className="teacher-question" key={request.id}><span className="teacher-question-icon"><CircleHelp size={16} /></span><span><strong>{request.subject}</strong><small>{courseNames.get(request.course_id) ?? "Course"} · {new Date(request.created_at).toLocaleDateString()}</small></span><span className="review-status">{request.status.replace("_", " ")}</span></article>) : <div className="teacher-quiet-state">No student questions yet. Course specific support appears here.</div>}
            <Link className="secondary-button teacher-dashboard-link" href="/teacher/courses">Open course management <ArrowRight size={14} /></Link>
          </section>
        </div>
      </>}
    </section>
  </main>;
}
