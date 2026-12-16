"use client";

import { FormEvent, useEffect, useState } from "react";
import { Flag, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Review = { id?: string; student_id?: string; rating: number; body: string; moderation_status: string; created_at: string };
export default function CourseReviewForm({ courseId, showCommunityReviews = true }: { courseId: string; showCommunityReviews?: boolean }) {
  const [userId, setUserId] = useState("");
  const [rating, setRating] = useState("5");
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [ownReview, setOwnReview] = useState<Review | null>(null);
  const [approved, setApproved] = useState<Review[]>([]);
  const [busy, setBusy] = useState(false);
  const [reportingId, setReportingId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setMessage("");
      try {
        if (!isSupabaseConfigured()) { setMessage("Connect Supabase to view and submit reviews."); return; }
        const db = createClient();
        const { data: auth, error: authError } = await db.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) { setUserId(""); setOwnReview(null); setApproved([]); return; }
        setUserId(auth.user.id);
        const ownReviewRequest = db.from("reviews").select("id,student_id,rating,body,moderation_status,created_at").eq("course_id", courseId).eq("student_id", auth.user.id).maybeSingle();
        const communityReviewsRequest = showCommunityReviews
          ? db.from("reviews").select("id,student_id,rating,body,moderation_status,created_at").eq("course_id", courseId).eq("moderation_status", "approved").order("created_at", { ascending: false }).limit(10)
          : Promise.resolve({ data: [] as Review[], error: null });
        const [mine, publicReviews] = await Promise.all([ownReviewRequest, communityReviewsRequest]);
        if (mine.error) throw mine.error;
        if (publicReviews.error) throw publicReviews.error;
        if (cancelled) return;
        if (mine.data) { setOwnReview(mine.data as Review); setRating(String(mine.data.rating)); setBody(mine.data.body); }
        else setOwnReview(null);
        setApproved(showCommunityReviews ? (publicReviews.data ?? []) as Review[] : []);
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "We couldn't load reviews.");
      } finally { if (!cancelled) setLoading(false); }
    }
    void load(); return () => { cancelled = true; };
  }, [courseId, retryKey, showCommunityReviews]);
  async function reportReview(reviewId: string) {
    setReportingId(reviewId); setMessage("");
    const { error } = await createClient().rpc("report_course_review", { p_review_id: reviewId });
    setReportingId("");
    if (error) { setMessage(error.message); return; }
    setApproved((rows) => rows.filter((review) => review.id !== reviewId));
    setMessage("Review reported and hidden from the course page.");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!userId) { setMessage("Sign in with an enrolled student account to leave a review."); return; }
    setBusy(true); setMessage("");
    const { data, error } = await createClient().from("reviews").insert({ course_id: courseId, student_id: userId, rating: Number(rating), body: body.trim(), moderation_status: "approved" }).select("id,student_id,rating,body,moderation_status,created_at").single();
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setOwnReview(data as Review);
    setMessage(data.moderation_status === "flagged" ? "Your review is awaiting moderation." : "Your review is now published.");
  }
  return <section className="course-reviews"><h2><Star size={17} /> Course reviews</h2>{loading ? <p>Loading reviews…</p> : <>{message && <p className={message.includes("published") || message.includes("awaiting moderation") ? "success-message" : "form-error"} role="status">{message} <button type="button" className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Retry</button></p>}{showCommunityReviews && (approved.length ? approved.map((review, index) => <article className="public-review" key={review.id ?? `${review.created_at}-${index}`}><strong>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</strong><p>{review.body || "No written comment."}</p><small>{new Date(review.created_at).toLocaleDateString()}</small>{userId && review.student_id !== userId && review.id && <button type="button" className="text-link" disabled={reportingId === review.id} onClick={() => void reportReview(review.id!)}><Flag size={13} /> {reportingId === review.id ? "Reporting…" : "Report review"}</button>}</article>) : !message && <p className="support-empty">No approved student reviews yet.</p>)}{ownReview ? <div className="review-submitted"><strong>Your review · {ownReview.rating}/5</strong>{ownReview.moderation_status !== "approved" && <p>{ownReview.moderation_status === "flagged" ? "Awaiting moderation" : "Review removed"}</p>}<p>{ownReview.body || "No written comment."}</p><small>{new Date(ownReview.created_at).toLocaleDateString()}</small></div> : <form className="course-review-form" onSubmit={submit}><h3>Share your course experience</h3><fieldset className="review-star-rating"><legend>Your rating</legend><div className="review-star-bar" role="group" aria-label="Choose a rating from one to five stars" onMouseLeave={() => setHoverRating(null)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHoverRating(null); }}>{[1, 2, 3, 4, 5].map((score) => <button key={score} type="button" className={`review-star-button ${score <= (hoverRating ?? Number(rating)) ? "is-active" : ""}`} aria-label={`${score} ${score === 1 ? "star" : "stars"}`} aria-pressed={Number(rating) === score} onMouseEnter={() => setHoverRating(score)} onFocus={() => setHoverRating(score)} onClick={() => setRating(String(score))}><Star size={27} fill={score <= (hoverRating ?? Number(rating)) ? "currentColor" : "none"} /></button>)}</div><span className="review-rating-value">{rating} out of 5 stars</span></fieldset><label>Comment<textarea maxLength={1600} rows={3} value={body} onChange={(event) => setBody(event.target.value)} placeholder="What helped you in this course?" /></label>{message && !message.includes("Connect Supabase") && <p className={message.includes("published") ? "success-message" : "form-error"} role="status">{message}</p>}<button className="primary-button" disabled={busy || !userId}>{busy ? "Submitting…" : "Submit review"}</button></form>}</>}</section>;
}
