"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { studentCurricula, studentGrades, studentSubjects } from "@/lib/student-options";

export default function TeacherCreateCoursePage() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [grade, setGrade] = useState("");
  const [description, setDescription] = useState("");
  const [deliveryType, setDeliveryType] = useState<"recorded" | "live_only" | "hybrid">("recorded");
  const [price, setPrice] = useState("0");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  async function createCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const publishImmediately = submitter instanceof HTMLButtonElement && submitter.value === "publish";
    if (!isSupabaseConfigured()) { setError("Connect Supabase before creating a course."); return; }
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
    if (!user) { setBusy(false); setError("Sign in with your teacher account to continue."); return; }
    const { data: course, error: insertError } = await supabase.from("courses").insert({
      teacher_id: user.id, title, subject, curriculum, grade, description,
      delivery_type: deliveryType, course_price: amount,
      starts_at: start.toISOString(), ends_at: end.toISOString(), status: "draft",
    }).select("id").single();
    if (insertError || !course) { setBusy(false); setError(insertError?.message ?? "Could not save this course."); return; }
    if (publishImmediately) {
      const { error: publishError } = await supabase.from("courses").update({ status: "published" }).eq("id", course.id);
      setBusy(false);
      if (publishError) {
        setNotice("The course was saved as a draft because its required content is not ready yet.");
        return;
      }
      window.location.assign("/teacher/courses");
      return;
    }
    window.location.assign(`/teacher/courses/${course.id}`);
  }

  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content">
    <Link className="text-link" href="/teacher/courses"><ArrowLeft size={14} /> Back to My Courses</Link>
    <span className="eyebrow"><ShieldCheck size={14} /> COURSE SETUP</span>
    <h1>Create a course</h1>
    <p className="application-intro">Add course details, then save it as a draft or publish it when its content is ready.</p>
    {notice && <p className="admin-notice" role="status">{notice} <Link href="/teacher/courses">Go to My Courses to manage it.</Link></p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <form className="application-card teacher-course-form" onSubmit={(event) => void createCourse(event)}>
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
      <p className="simulation-note">Publishing requires a published lecture for recorded courses, a future session for live-only courses, and both for hybrid courses. Without that content, the course remains a draft.</p>
      <div className="teacher-course-submit-actions">
        <button className="secondary-button" type="submit" name="courseAction" value="draft" disabled={busy}>{busy ? "Saving…" : "Save as draft"}</button>
        <button className="primary-button" type="submit" name="courseAction" value="publish" disabled={busy}>{busy ? "Saving…" : "Publish now"} <ArrowRight size={15} /></button>
      </div>
    </form>
  </section></main>;
}
