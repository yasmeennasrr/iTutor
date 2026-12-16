"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowRight, FileQuestion, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isGoogleMeetUrl } from "@/lib/live-session";

type Course = { id: string; title: string; delivery_type: string; status: string };
type Lecture = { id: string; title: string; status: string; sequence_number: number };
type Session = { id: string; title: string; starts_at: string; ends_at: string; meeting_url?: string };
type QuizRow = { id: string; title: string; published: boolean; is_prerequisite: boolean; passing_score: number; retakes_allowed: number; due_at: string | null };
type QuizQuestionDraft = { prompt: string; options: string[]; correctOption: number };

export default function ManageCoursePage({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceFile, setResourceFile] = useState<File | null>(null);
  const [windowHours, setWindowHours] = useState("168");
  const [sessionTitle, setSessionTitle] = useState("");
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [editingSessionId, setEditingSessionId] = useState("");
  const [editMeetingUrl, setEditMeetingUrl] = useState("");
  const [sessionPrice, setSessionPrice] = useState("0");
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDueAt, setQuizDueAt] = useState("");
  const [quizLectureId, setQuizLectureId] = useState("");
  const [quizPassingScore, setQuizPassingScore] = useState("60");
  const [quizRetakes, setQuizRetakes] = useState("1");
  const [isPrerequisite, setIsPrerequisite] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>([{ prompt: "", options: ["", "", "", ""], correctOption: 0 }]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) { setError("Connect Supabase before managing course content."); setLoading(false); return; }
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Sign in with your teacher account."); setLoading(false); return; }
    const { data: c, error: ce } = await supabase.from("courses").select("id,title,delivery_type,status").eq("id", courseId).maybeSingle();
    if (ce) setError(ce.message);
    setCourse(c as Course | null);
    const [lr, sr, qr] = await Promise.all([
      supabase.from("lectures").select("id,title,status,sequence_number").eq("course_id", courseId).order("sequence_number"),
      supabase.from("live_sessions").select("id,title,starts_at,ends_at").eq("course_id", courseId).order("starts_at"),
      supabase.from("quizzes").select("id,title,published,is_prerequisite,passing_score,retakes_allowed,due_at").eq("course_id", courseId).order("created_at", { ascending: false }),
    ]);
    if (lr.error) setError(lr.error.message); else setLectures((lr.data ?? []) as Lecture[]);
    if (sr.error) setError(sr.error.message);
    else {
      const rows = (sr.data ?? []) as Session[];
      const links = rows.length ? await supabase.from("live_session_links").select("session_id,meeting_url").in("session_id", rows.map((row) => row.id)) : { data: [], error: null };
      if (links.error) setError(links.error.message);
      const urls = new Map((links.data ?? []).map((link) => [link.session_id, link.meeting_url]));
      setSessions(rows.map((row) => ({ ...row, meeting_url: urls.get(row.id) })));
    }
    if (qr.error) setError(qr.error.message); else setQuizzes((qr.data ?? []) as QuizRow[]);
    setLoading(false);
  }, [courseId]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  useEffect(() => {
    const update = () => setCurrentTime(Date.now());
    const initial = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, []);

  async function addLecture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    if (videoFile && videoUrl.trim()) { setBusy(false); setError("Choose either a video file or a video URL."); return; }
    if (resourceFile && resourceUrl.trim()) { setBusy(false); setError("Choose either a resource file or a resource link."); return; }
    if (resourceUrl && !/^https?:\/\//i.test(resourceUrl.trim())) { setBusy(false); setError("Add a complete HTTPS link for the course resource."); return; }
    if (videoFile && (videoFile.size > 100 * 1024 * 1024 || !["video/mp4", "video/quicktime", "video/webm"].includes(videoFile.type))) { setBusy(false); setError("Upload an MP4, MOV, or WebM video up to 100 MB."); return; }
    if (resourceFile && (resourceFile.size > 25 * 1024 * 1024 || !["application/pdf", "application/zip", "application/x-zip-compressed", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"].includes(resourceFile.type))) { setBusy(false); setError("Upload a PDF, PPT/PPTX, DOC/DOCX, TXT, or ZIP file up to 25 MB."); return; }
    const supabase = createClient();
    const sequence = lectures.reduce((max, row) => Math.max(max, row.sequence_number), 0) + 1;
    const { data, error: e } = await supabase.from("lectures").insert({
      course_id: courseId, title, description, sequence_number: sequence,
      completion_window_hours: Number(windowHours), published_at: null, status: "draft",
    }).select("id").single();
    if (e || !data) { setBusy(false); setError(e?.message ?? "Unable to create lecture."); return; }
    const lectureId = data.id;
    const uploadedPaths: string[] = [];
    async function upload(file: File, kind: string) {
      const safeName = file.name.normalize("NFKD").replace(/[^\w.-]+/g, "_").slice(-120) || "file";
      const path = `${lectureId}/${crypto.randomUUID()}-${kind}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("course-content").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      uploadedPaths.push(path);
      return `storage://course-content/${path}`;
    }
    let storedVideoUrl = videoUrl.trim() || null;
    let storedResourceUrl = resourceUrl.trim();
    try {
      if (videoFile) storedVideoUrl = await upload(videoFile, "video");
      if (resourceFile) storedResourceUrl = await upload(resourceFile, "resource");
    } catch (uploadError) {
      if (uploadedPaths.length) await supabase.storage.from("course-content").remove(uploadedPaths);
      await supabase.from("lectures").delete().eq("id", lectureId);
      setBusy(false); setError(uploadError instanceof Error ? uploadError.message : "Unable to upload course files."); return;
    }
    const materials = storedResourceUrl ? [{ title: resourceTitle.trim() || resourceFile?.name || "Course resource", url: storedResourceUrl }] : [];
    const { error: assetError } = await supabase.from("lecture_assets").insert({ lecture_id: lectureId, video_url: storedVideoUrl, materials });
    setBusy(false);
    if (assetError) { if (uploadedPaths.length) await supabase.storage.from("course-content").remove(uploadedPaths); await supabase.from("lectures").delete().eq("id", lectureId); setError(assetError.message); return; }
    setTitle(""); setDescription(""); setVideoUrl(""); setVideoFile(null); setResourceTitle(""); setResourceUrl(""); setResourceFile(null); setNotice("Lecture draft saved."); await load();
  }

  async function publishLecture(id: string) {
    setBusy(true); setError(""); setNotice("");
    const { error: e } = await createClient().from("lectures").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id);
    setBusy(false);
    if (e) setError(e.message); else { setNotice("Lecture published; the catch-up deadline now applies."); await load(); }
  }

  async function saveMeetingLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    if (!isGoogleMeetUrl(editMeetingUrl)) { setError("Enter a valid Google Meet session link."); return; }
    setBusy(true);
    const { error: linkError } = await createClient().from("live_session_links")
      .upsert({ session_id: editingSessionId, meeting_url: editMeetingUrl.trim() }, { onConflict: "session_id" });
    setBusy(false);
    if (linkError) { setError(linkError.message); return; }
    setSessions((rows) => rows.map((row) => row.id === editingSessionId ? { ...row, meeting_url: editMeetingUrl.trim() } : row));
    setEditingSessionId(""); setEditMeetingUrl(""); setNotice("Meeting link updated.");
  }

  async function addSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    if (!isGoogleMeetUrl(meetingUrl)) { setBusy(false); setError("Enter a valid Google Meet session link, such as https://meet.google.com/abc-defg-hij."); return; }
    const start = new Date(starts); const end = new Date(ends);
    if (!Number.isFinite(start.getTime()) || end <= start || start <= new Date() || Number(sessionPrice) < 0) {
      setBusy(false); setError("Use a future start date, a later end date, and a non-negative price."); return;
    }
    const supabase = createClient();
    const { data, error: e } = await supabase.from("live_sessions").insert({
      course_id: courseId, title: sessionTitle, starts_at: start.toISOString(), ends_at: end.toISOString(),
      session_price: Number(sessionPrice), status: "scheduled",
    }).select("id").single();
    if (e || !data) { setBusy(false); setError(e?.message ?? "Unable to schedule session."); return; }
    const { error: linkError } = await supabase.from("live_session_links").insert({ session_id: data.id, meeting_url: meetingUrl });
    if (linkError) { await supabase.from("live_sessions").delete().eq("id", data.id); setBusy(false); setError(linkError.message); return; }
    setBusy(false); setSessionTitle(""); setMeetingUrl(""); setNotice("Session added to the internal calendar."); await load();
  }

  async function createQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const invalidQuestion = quizQuestions.some((question) => !question.prompt.trim() || question.options.some((option) => !option.trim()));
    const passing = Number(quizPassingScore); const retakes = Number(quizRetakes);
    if (invalidQuestion || !Number.isFinite(passing) || passing < 0 || passing > 100 || !Number.isInteger(retakes) || retakes < 0 || quizQuestions.length === 0 || (isPrerequisite && !quizLectureId)) {
      setBusy(false); setError("Add complete questions, choose a lecture for a prerequisite, set a passing score from 0 to 100, and enter a non-negative whole number of retakes."); return;
    }
    const supabase = createClient();
    const { data: quiz, error: quizError } = await supabase.from("quizzes").insert({
      course_id: courseId, lecture_id: quizLectureId || null, title: quizTitle,
      passing_score: passing, retakes_allowed: retakes, is_prerequisite: isPrerequisite, published: false,
      due_at: quizDueAt ? new Date(quizDueAt).toISOString() : null,
    }).select("id").single();
    if (quizError || !quiz) { setBusy(false); setError(quizError?.message ?? "Unable to create quiz."); return; }
    for (const [index, question] of quizQuestions.entries()) {
      const { error: questionError } = await supabase.rpc("save_quiz_question", {
        p_quiz_id: quiz.id, p_prompt: question.prompt.trim(), p_options: question.options.map((option) => option.trim()),
        p_correct_option: question.correctOption, p_points: 1, p_sequence_number: index + 1, p_question_id: null,
      });
      if (questionError) {
        await supabase.from("quizzes").delete().eq("id", quiz.id);
        setBusy(false); setError(questionError.message); return;
      }
    }
    const { error: publishError } = await supabase.from("quizzes").update({ published: true }).eq("id", quiz.id);
    setBusy(false);
    if (publishError) { await supabase.from("quizzes").delete().eq("id", quiz.id); setError(publishError.message); return; }
    setQuizTitle(""); setQuizLectureId(""); setQuizDueAt(""); setIsPrerequisite(false); setQuizQuestions([{ prompt: "", options: ["", "", "", ""], correctOption: 0 }]);
    setNotice("Quiz published. Students with course access can now take it."); await load();
  }

  if (loading) return <main className="simple-page"><section className="teacher-page-content">Loading…</section></main>;
  if (!course) return <main className="simple-page"><section className="teacher-page-content"><p className="form-error">{error || "Course not found or access denied."}</p><Link href="/teacher/courses">Back to courses</Link></section></main>;
  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content"><Link className="text-link" href="/teacher/courses">← My courses</Link><span className="eyebrow">COURSE CONTENT · {course.status.toUpperCase()}</span><h1>{course.title}</h1><p className="application-intro">Add course content and publish lectures when ready.</p>{notice && <p className="admin-notice" role="status">{notice}</p>}{error && <p className="form-error" role="alert">{error}</p>}
    <div className="teacher-course-list"><h2>Lectures</h2>{lectures.length === 0 && <div className="empty-state">No lectures added yet.</div>}{lectures.map((row) => <article className="review-card" key={row.id}><strong>{row.sequence_number}. {row.title}</strong><p>{row.status}</p>{row.status === "draft" && <button className="primary-button" disabled={busy} onClick={() => void publishLecture(row.id)}>Publish lecture <ArrowRight size={14} /></button>}</article>)}</div>
    <div className="teacher-form-grid">
      <form className="application-card teacher-course-form" onSubmit={addLecture}><span className="eyebrow"><Plus size={14} /> RECORDED CONTENT</span><h2>Add a lecture</h2><label>Title<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label><label>Description<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></label><label>Upload video (MP4, MOV, WebM · up to 100 MB)<input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={(e) => { setVideoFile(e.target.files?.[0] ?? null); if (e.target.files?.length) setVideoUrl(""); }} /></label><label>Or use video URL<input type="url" value={videoUrl} onChange={(e) => { setVideoUrl(e.target.value); if (e.target.value) setVideoFile(null); }} placeholder="https://…" /></label><div className="teacher-resource-fields"><span className="section-kicker">OPTIONAL COURSE RESOURCE</span><label>Resource name<input maxLength={160} value={resourceTitle} onChange={(e) => setResourceTitle(e.target.value)} placeholder="Revision notes PDF" /></label><div className="teacher-upload-field"><span>Resource file · PDF, PPT, DOC, TXT, ZIP · up to 25 MB</span><label className="teacher-upload-button"><span>↑ Choose resource file</span><input type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.zip" onChange={(e) => { setResourceFile(e.target.files?.[0] ?? null); if (e.target.files?.length) setResourceUrl(""); }} /></label><small>{resourceFile?.name ?? "No file selected"}</small></div><label>Or use a shareable resource link<input type="url" value={resourceUrl} onChange={(e) => { setResourceUrl(e.target.value); if (e.target.value) setResourceFile(null); }} placeholder="https://…" /></label><small>Uploaded files are kept in private storage and shared only with enrolled students.</small></div><label>Normal completion window (hours)<input type="number" min="1" required value={windowHours} onChange={(e) => setWindowHours(e.target.value)} /></label><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save lecture draft"} <ArrowRight size={14} /></button></form>
      <form className="application-card teacher-course-form" onSubmit={addSession}><span className="eyebrow"><Plus size={14} /> LIVE CALENDAR</span><h2>Schedule a session</h2><label>Session title<input required value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} /></label><div className="application-two-col"><label>Starts<input type="datetime-local" required value={starts} onChange={(e) => setStarts(e.target.value)} /></label><label>Ends<input type="datetime-local" required value={ends} onChange={(e) => setEnds(e.target.value)} /></label></div><label>Google Meet link<input type="url" placeholder="https://meet.google.com/abc-defg-hij" required value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} /></label><label>Session price (EGP)<input type="number" min="0" step="0.01" required value={sessionPrice} onChange={(e) => setSessionPrice(e.target.value)} /></label><button className="primary-button" disabled={busy}>Add session <ArrowRight size={14} /></button></form>
    </div>
    <div className="teacher-course-list"><h2>Quizzes & exams</h2>{quizzes.length === 0 && <div className="empty-state">No quizzes have been created for this course.</div>}{quizzes.map((quiz) => <article className="review-card" key={quiz.id}><div className="review-card-heading"><span className="status-icon"><FileQuestion size={18} /></span><span><strong>{quiz.title}</strong><small>{quiz.is_prerequisite ? "Prerequisite exam" : "Practice quiz"} · Pass mark {quiz.passing_score}% · {quiz.retakes_allowed} retake(s){quiz.due_at ? ` · Due ${new Date(quiz.due_at).toLocaleString()}` : ""}</small></span><span className="review-status">{quiz.published ? "published" : "draft"}</span></div></article>)}</div>
    <form className="application-card teacher-course-form" onSubmit={createQuiz}><span className="eyebrow"><Plus size={14} /> ASSESSMENT SETUP</span><h2>Create a quiz or prerequisite exam</h2><label>Quiz title<input required maxLength={160} value={quizTitle} onChange={(event) => setQuizTitle(event.target.value)} /></label><label>Course content<select value={quizLectureId} onChange={(event) => setQuizLectureId(event.target.value)}><option value="">Course-wide quiz</option>{lectures.map((lecture) => <option key={lecture.id} value={lecture.id}>{lecture.sequence_number}. {lecture.title}</option>)}</select></label><div className="application-two-col"><label>Passing score (%)<input type="number" min="0" max="100" step="1" required value={quizPassingScore} onChange={(event) => setQuizPassingScore(event.target.value)} /></label><label>Allowed retakes<input type="number" min="0" step="1" required value={quizRetakes} onChange={(event) => setQuizRetakes(event.target.value)} /></label></div><label>Deadline (optional)<input type="datetime-local" value={quizDueAt} onChange={(event) => setQuizDueAt(event.target.value)} /></label><label className="quiz-prerequisite-toggle"><input type="checkbox" checked={isPrerequisite} onChange={(event) => setIsPrerequisite(event.target.checked)} /> Require this quiz before the selected lecture</label>{quizQuestions.map((question, questionIndex) => <fieldset className="quiz-author-question" key={questionIndex}><legend>Question {questionIndex + 1}</legend><label>Prompt<input required value={question.prompt} onChange={(event) => setQuizQuestions((current) => current.map((item, i) => i === questionIndex ? { ...item, prompt: event.target.value } : item))} /></label><div className="quiz-author-options">{question.options.map((option, optionIndex) => <label key={optionIndex}>Option {optionIndex + 1}<input required value={option} onChange={(event) => setQuizQuestions((current) => current.map((item, i) => i === questionIndex ? { ...item, options: item.options.map((value, j) => j === optionIndex ? event.target.value : value) } : item))} /></label>)}</div><label>Correct answer<select value={question.correctOption} onChange={(event) => setQuizQuestions((current) => current.map((item, i) => i === questionIndex ? { ...item, correctOption: Number(event.target.value) } : item))}>{question.options.map((option, optionIndex) => <option key={optionIndex} value={optionIndex}>Option {optionIndex + 1}{option ? `: ${option}` : ""}</option>)}</select></label></fieldset>)}<div className="review-actions"><button type="button" className="secondary-button" disabled={quizQuestions.length >= 10} onClick={() => setQuizQuestions((current) => [...current, { prompt: "", options: ["", "", "", ""], correctOption: 0 }])}>Add a question</button><button type="button" className="secondary-button" disabled={quizQuestions.length <= 1} onClick={() => setQuizQuestions((current) => current.slice(0, -1))}>Remove last question</button></div><button className="primary-button" disabled={busy}>{busy ? "Publishing quiz…" : "Publish quiz"} <ArrowRight size={14} /></button></form>
    {sessions.length > 0 && <div className="teacher-course-list"><h2>Scheduled sessions</h2>{sessions.map((row) => <article className="review-card" key={row.id}><strong>{row.title}</strong><p>{new Date(row.starts_at).toLocaleString()} – {new Date(row.ends_at).toLocaleTimeString()}</p>{new Date(row.ends_at).getTime() > currentTime && (editingSessionId === row.id ? <form className="meeting-edit-form" onSubmit={saveMeetingLink}><label>Google Meet link<input type="url" required value={editMeetingUrl} onChange={(event) => setEditMeetingUrl(event.target.value)} placeholder="https://meet.google.com/abc-defg-hij" /></label><div className="admin-actions"><button className="primary-button" disabled={busy}>Save link</button><button type="button" className="secondary-button" onClick={() => setEditingSessionId("")}>Cancel</button></div></form> : <button className="secondary-button" onClick={() => { setEditingSessionId(row.id); setEditMeetingUrl(isGoogleMeetUrl(row.meeting_url ?? "") ? row.meeting_url ?? "" : ""); }}>Edit Google Meet link</button>)}</article>)}</div>}
  </section></main>;
}
