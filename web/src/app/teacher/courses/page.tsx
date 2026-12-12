"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, BookOpenCheck, Plus, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { studentCurricula, studentGrades, studentSubjects } from "@/lib/student-options";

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
type SupportRequest = { id: string; course_id: string; subject: string; message: string; status: "open" | "in_progress" | "resolved" | "closed"; created_at: string; courseTitle?: string };

export default function TeacherCoursesPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [role, setRole] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [grade, setGrade] = useState("");
  const [description, setDescription] = useState("");
  const [deliveryType, setDeliveryType] = useState<"recorded" | "live_only" | "hybrid">("recorded");
  const [price, setPrice] = useState("0");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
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
    if (courseError) {
      setLoadError(courseError.message);
      setLoading(false);
      return;
    }
    setCourses((data ?? []) as CourseRow[]);
    const { data: requests, error: requestError } = await supabase.from("support_requests")
      .select("id,course_id,subject,message,status,created_at")
      .eq("teacher_id", user.id)
      .order("created_at", { ascending: false });
    if (requestError) {
      setLoadError(requestError.message);
      setLoading(false);
      return;
    } else {
      const requestRows = (requests ?? []) as SupportRequest[];
      const ids = [...new Set(requestRows.map((request) => request.course_id))];
      const courseResult = ids.length ? await supabase.from("courses").select("id,title").in("id", ids) : { data: [], error: null };
      if (courseResult.error) {
        setLoadError(courseResult.error.message);
        setLoading(false);
        return;
      }
      const courseNames = courseResult.data;
      const names = new Map((courseNames ?? []).map((course) => [course.id, course.title]));
      setSupportRequests(requestRows.map((request) => ({ ...request, courseTitle: names.get(request.course_id) ?? "Course" })));
    }
    setLoading(false);
  }

  useEffect(() => { void Promise.resolve().then(load); }, []);

  async function createCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publishImmediately = submitter?.value === "publish";
    if (!isSupabaseConfigured()) {
      setError("Connect Supabase before creating a course.");
      return;
    }
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    const amount = Number(price);
    if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError("Enter a valid non-negative price and a course end date after its start date.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("Sign in with your teacher account to continue.");
      return;
    }
    const { data: createdCourse, error: insertError } = await supabase.from("courses").insert({
      teacher_id: user.id,
      title,
      subject,
      curriculum,
      grade,
      description,
      delivery_type: deliveryType,
      course_price: amount,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status: "draft",
    }).select("id").single();
    if (insertError) {
      setBusy(false);
      setError(insertError.message);
      return;
    }
    if (!createdCourse) { setBusy(false); setError("Course saved, but its content page could not be opened. Choose it from My courses."); await load(); return; }
    setTitle("");
    setSubject("");
    setCurriculum("");
    setGrade("");
    setDescription("");
    setPrice("0");
    setStartsAt("");
    setEndsAt("");
    if (publishImmediately) {
      const { error: publishError } = await supabase.from("courses").update({ status: "published" }).eq("id", createdCourse.id);
      setBusy(false);
      if (publishError) {
        setNotice("The course was saved as a draft.");
        setError("Add and publish the required course content, then publish it from your course list.");
        await load();
        return;
      }
      setNotice("Course published to the catalog.");
      await load();
      return;
    }
    setBusy(false);
    router.push(`/teacher/courses/${createdCourse.id}`);
  }

  async function publishCourse(courseId: string) {
    setError("");
    setNotice("");
    setBusy(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.from("courses").update({ status: "published" }).eq("id", courseId);
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setNotice("Course published to the catalog.");
    await load();
  }

  async function updateSupportStatus(requestId: string, status: SupportRequest["status"]) {
    setError(""); setNotice(""); setBusy(true);
    const { error: updateError } = await createClient().from("support_requests").update({ status }).eq("id", requestId);
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    setNotice("Support request updated.");
    await load();
  }

  return <main className="simple-page teacher-workspace-page">
    <section className="teacher-page-content">
      <span className="eyebrow"><ShieldCheck size={14} /> TEACHER WORKSPACE</span>
      <h1>Your courses</h1>
      <p className="application-intro">Create a course, then publish it for students after you finish preparing its content.</p>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}{loadError && <><p className="form-error" role="alert">{loadError}</p><button className="secondary-button" onClick={() => void load()}>Try again</button></>}{loading && <p role="status">Loading your teacher workspace…</p>}
      {!loading && role !== "teacher" && role !== "admin" && <div className="application-card"><h2>Teacher access required</h2><p>Submit your credentials first. An administrator must verify your teacher account before you can create or publish courses.</p><Link className="primary-button" href="/teacher/apply">Apply to teach <ArrowRight size={15} /></Link></div>}
      {(role === "teacher" || role === "admin") && <>
        <div className="teacher-course-list teacher-manage-courses">
          <div className="section-heading"><div><div className="section-kicker">YOUR CLASSROOM</div><h2>My courses</h2></div><a className="primary-button" href="#course-setup"><Plus size={14} /> Create course</a></div>
          <div className="teacher-course-filters" aria-label="Filter courses">{(["all", "published", "draft"] as const).map((filter) => <button type="button" key={filter} className={courseFilter === filter ? "selected" : ""} onClick={() => setCourseFilter(filter)}>{filter === "all" ? "All Courses" : filter === "published" ? "Published" : "Drafts"} ({filter === "all" ? courses.length : courses.filter((course) => course.status === filter).length})</button>)}</div>
          {!loading && !loadError && courses.length === 0 && <div className="empty-state">You haven’t created a course yet.</div>}
          {courses.filter((course) => courseFilter === "all" || course.status === courseFilter).map((course) => <article className="review-card" key={course.id}>
            <div className="review-card-heading"><span className="status-icon"><BookOpenCheck size={19} /></span><span><strong>{course.title}</strong><small>{course.curriculum} · {course.grade} · {course.subject} · {course.delivery_type.replace("_", " ")}</small></span><span className="review-status">{course.status}</span></div>
            <p>EGP {Number(course.course_price).toFixed(2)} · {new Date(course.starts_at).toLocaleDateString()} – {new Date(course.ends_at).toLocaleDateString()}</p><Link className="text-link" href={"/teacher/courses/" + course.id}>Manage content <ArrowRight size={14} /></Link>
            {course.status === "draft" && <button className="primary-button" disabled={busy} onClick={() => void publishCourse(course.id)}>Publish course <ArrowRight size={15} /></button>}
          </article>)}
        </div>
        <div className="teacher-course-list" id="support-requests">
          <h2>Course support requests</h2>
          {!loading && !loadError && !supportRequests.length && <div className="empty-state">No student questions have been sent to you yet.</div>}
          {supportRequests.map((request) => <article className="review-card" key={request.id}>
            <div className="review-card-heading"><span className="status-icon"><ShieldCheck size={18} /></span><span><strong>{request.subject}</strong><small>{request.courseTitle} · {new Date(request.created_at).toLocaleString()}</small></span><span className="review-status">{request.status.replace("_", " ")}</span></div>
            <p>{request.message}</p>
            {request.status !== "resolved" && request.status !== "closed" && <div className="review-actions"><button className="secondary-button" disabled={busy} onClick={() => void updateSupportStatus(request.id, "in_progress")}>Mark in progress</button><button className="primary-button" disabled={busy} onClick={() => void updateSupportStatus(request.id, "resolved")}>Resolve request</button></div>}
          </article>)}
        </div>
        <form id="course-setup" className="application-card teacher-course-form" onSubmit={createCourse}>
          <span className="eyebrow"><Plus size={14} /> COURSE SETUP</span>
          <h2>Create a course draft</h2>
          <label>Course title<input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <label>Description<textarea required maxLength={4000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <div className="application-two-col">
            <label>Subject<select required value={subject} onChange={(event) => setSubject(event.target.value)}><option value="" disabled>Select subject</option>{studentSubjects.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
            <label>Curriculum<select required value={curriculum} onChange={(event) => setCurriculum(event.target.value)}><option value="" disabled>Select curriculum</option>{studentCurricula.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
          </div>
          <div className="application-two-col">
            <label>Grade<select required value={grade} onChange={(event) => setGrade(event.target.value)}><option value="" disabled>Select grade</option>{studentGrades.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
            <label>Delivery type<select value={deliveryType} onChange={(event) => setDeliveryType(event.target.value as typeof deliveryType)}><option value="recorded">Recorded</option><option value="live_only">Live only</option><option value="hybrid">Hybrid</option></select></label>
          </div>
          <div className="application-two-col">
            <label>Full course price (EGP)<input type="number" min="0" step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} /></label>
            <span className="simulation-note">Payments are simulated for this MVP. No card details are collected.</span>
          </div>
          <div className="application-two-col">
            <label>Course starts<input type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
            <label>Course ends<input type="datetime-local" required value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label>
          </div>
          <p className="simulation-note">Publishing requires course content: a published lecture for recorded courses, a future session for live-only courses, and both for hybrid courses. If content is not ready yet, the course will be saved as a draft.</p>
          <div className="teacher-course-submit-actions">
            <button className="secondary-button" type="submit" name="courseAction" value="draft" disabled={busy}>{busy ? "Saving…" : "Save as draft"}</button>
            <button className="primary-button" type="submit" name="courseAction" value="publish" disabled={busy}>{busy ? "Saving…" : "Publish now"} <ArrowRight size={15} /></button>
          </div>
        </form>
      </>}
    </section>
  </main>;
}
