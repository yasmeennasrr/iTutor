"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, FileQuestion, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Quiz = { id: string; course_id: string; title: string; passing_score: number; retakes_allowed: number; due_at: string | null; courseTitle?: string; attempts: Array<{ score: number; passed: boolean }> };
type Question = { id: string; prompt: string; options: string[]; sequence_number: number };

export default function AssessmentView() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selected, setSelected] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [questionRetry, setQuestionRetry] = useState<Quiz | null>(null);
  const [questionError, setQuestionError] = useState(false);

  useEffect(() => { void load(); }, [retryCount]);
  async function load() {
    setLoading(true);
    setLoadError("");
    setMessage("");
    if (!isSupabaseConfigured()) { setMessage("Connect Supabase to load quizzes and attempts."); setLoading(false); return; }
    const supabase = createClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError) { setLoadError(authError.message); setLoading(false); return; }
    if (!auth.user) { setMessage("Sign in to view quizzes."); setLoading(false); return; }
    const { data, error } = await supabase.from("quizzes").select("id,course_id,title,passing_score,retakes_allowed,due_at").eq("published", true).order("created_at", { ascending: false });
    if (error) { setLoadError(error.message); setLoading(false); return; }
    const ids = (data ?? []).map((quiz) => quiz.id);
    const courseIds = [...new Set((data ?? []).map((quiz) => quiz.course_id))];
    const [courseResult, attemptResult] = await Promise.all([
      courseIds.length ? supabase.from("courses").select("id,title").in("id", courseIds) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("quiz_attempts").select("quiz_id,score,passed,attempted_at").eq("student_id", auth.user.id).in("quiz_id", ids).order("attempted_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    ]);
    if (courseResult.error || attemptResult.error) {
      setLoadError(courseResult.error?.message ?? attemptResult.error?.message ?? "Unable to load quiz results.");
      setLoading(false);
      return;
    }
    const names = new Map((courseResult.data ?? []).map((course) => [course.id, course.title]));
    const attempts = new Map<string, Array<{ score: number; passed: boolean }>>();
    (attemptResult.data ?? []).forEach((attempt) => attempts.set(attempt.quiz_id, [...(attempts.get(attempt.quiz_id) ?? []), { score: Number(attempt.score), passed: attempt.passed }]));
    setQuizzes((data ?? []).map((quiz) => ({ ...quiz, courseTitle: names.get(quiz.course_id) ?? "Course", attempts: attempts.get(quiz.id) ?? [] })));
    setLoading(false);
  }
  async function start(quiz: Quiz) {
    setMessage("");
    setQuestionRetry(quiz);
    setQuestionError(false);
    const { data, error } = await createClient().from("quiz_questions").select("id,prompt,options,sequence_number").eq("quiz_id", quiz.id).order("sequence_number");
    if (error) { setMessage(error.message); setQuestionError(true); return; }
    if (!data?.length) { setMessage("This quiz has no questions yet. Ask the teacher to finish setting it up."); return; }
    setMessage(""); setAnswers({}); setResult(null); setQuestions(data as Question[]); setSelected(quiz);
  }
  async function submit() {
    if (!selected || Object.keys(answers).length !== questions.length) { setMessage("Answer every question before submitting."); return; }
    setBusy(true); setMessage("");
    const { data, error } = await createClient().rpc("submit_quiz_attempt", { p_quiz_id: selected.id, p_answers: answers });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setResult({ score: Number(data.score), passed: data.passed });
    setSelected({ ...selected, attempts: [{ score: Number(data.score), passed: data.passed }, ...selected.attempts] });
    await load();
  }
  if (selected) return <section className="subpage"><button className="text-link" onClick={() => { setSelected(null); setResult(null); }}><ArrowLeft size={15} /> All quizzes</button><div className="eyebrow"><FileQuestion size={14} /> {selected.courseTitle}</div><h1>{selected.title}</h1><p>Pass mark {selected.passing_score}% · {Math.max(0, selected.retakes_allowed + 1 - selected.attempts.length)} attempt(s) remaining</p>{result && <p className={result.passed ? "success-message" : "admin-notice"} role="status"><Check size={17} /> Score: {result.score}% · {result.passed ? "Passed" : "Not passed"}</p>}<div className="assessment-list">{questions.map((question, index) => <fieldset className="quiz-question" key={question.id}><legend>{index + 1}. {question.prompt}</legend>{(question.options as string[]).map((option, optionIndex) => <label className="quiz-answer" key={optionIndex}><input type="radio" name={question.id} checked={answers[question.id] === optionIndex} disabled={Boolean(result)} onChange={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} />{option}</label>)}</fieldset>)}</div>{!result && <button className="primary-button" disabled={busy} onClick={() => void submit()}>{busy ? "Submitting…" : "Submit answers"} <ArrowRight size={15} /></button>}{message && <p className="form-error" role="alert">{message}</p>}</section>;
  return <section className="subpage"><div className="eyebrow"><FileQuestion size={14} /> CHECK YOUR UNDERSTANDING</div><div className="subpage-heading"><div><h1>Quizzes & exams</h1><p>Take published quizzes and review your saved results.</p></div></div>{message && <p className="admin-notice" role="status">{message}</p>}{message === "Sign in to view quizzes." && <Link className="primary-button" href="/login">Log in to continue <ArrowRight size={15} /></Link>}{loadError && <><p className="form-error" role="alert">{loadError}</p><button className="secondary-button" onClick={() => setRetryCount((count) => count + 1)}>Try again <ArrowRight size={15} /></button></>}{questionError && questionRetry && <button className="secondary-button" onClick={() => void start(questionRetry)}>Retry loading quiz questions <ArrowRight size={15} /></button>}{loading && <p role="status">Loading quizzes…</p>}<div className="assessment-list">{quizzes.map((quiz, index) => { const attempts = quiz.attempts.length; const remaining = Math.max(0, quiz.retakes_allowed + 1 - attempts); const latest = quiz.attempts[0]; return <article className="assessment-row" key={quiz.id}><span className={`assessment-icon ${["peach", "mint", "violet"][index % 3]}`}><FileQuestion size={19} /></span><span className="assessment-title"><strong>{quiz.title}</strong><small>{quiz.courseTitle} · {attempts} attempt(s) · {remaining} remaining{quiz.due_at ? ` · Due ${new Date(quiz.due_at).toLocaleString()}` : ""}</small></span>{latest ? <span className="assessment-score">{latest.score}% {latest.passed ? "· Passed" : "· Retry"}</span> : <span className="assessment-status">Not started</span>}<button className="primary-button small-button" disabled={!remaining || loading} onClick={() => void start(quiz)}>{remaining ? "Start quiz" : "No attempts left"} <ArrowRight size={14} /></button></article>; })}{!loading && !loadError && !message && !quizzes.length && <div className="empty-state">No published quizzes are available in your enrolled courses yet.</div>}</div></section>;
}
