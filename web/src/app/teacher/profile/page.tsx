"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, GraduationCap, PencilLine, School, ShieldCheck, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function TeacherProfilePage() {
  const [name, setName] = useState(""); const [bio, setBio] = useState(""); const [savedName, setSavedName] = useState(""); const [savedBio, setSavedBio] = useState(""); const [verification, setVerification] = useState(""); const [rating, setRating] = useState<number | null>(null); const [reviewCount, setReviewCount] = useState(0); const [editing, setEditing] = useState(false); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  useEffect(() => { void (async () => {
    if (!isSupabaseConfigured()) { setError("Connect Supabase to view your teacher profile."); setLoading(false); return; }
    const db = createClient(); const { data: { user } } = await db.auth.getUser();
    if (!user) { setError("Sign in with your teacher account to continue."); setLoading(false); return; }
    const [{ data: profile, error: profileError }, { data: teacher, error: teacherError }, { data: ownedCourses }] = await Promise.all([
      db.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
      db.from("teacher_profiles").select("bio,verification_status").eq("user_id", user.id).maybeSingle(),
      db.from("courses").select("id").eq("teacher_id", user.id),
    ]);
    if (profileError || teacherError) { setError(profileError?.message ?? teacherError?.message ?? "Unable to load your profile."); setLoading(false); return; }
    setName(profile?.full_name ?? ""); setSavedName(profile?.full_name ?? ""); setBio(teacher?.bio ?? ""); setSavedBio(teacher?.bio ?? ""); setVerification(teacher?.verification_status ?? "pending");
    const ids = (ownedCourses ?? []).map((course) => course.id);
    if (ids.length) { const { data: reviewRows } = await db.from("reviews").select("rating").in("course_id", ids).eq("moderation_status", "approved"); const ratings = (reviewRows ?? []).map((item) => Number(item.rating)).filter(Number.isFinite); if (ratings.length) setRating(ratings.reduce((total, item) => total + item, 0) / ratings.length); setReviewCount(ratings.length); }
    setLoading(false);
  })(); }, []);
  async function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setError(""); setNotice(""); const db = createClient(); const { data: { user } } = await db.auth.getUser(); if (!user) { setError("Sign in again to edit your profile."); setBusy(false); return; } const { error: nameError } = await db.from("profiles").update({ full_name: name.trim() }).eq("id", user.id); const { error: bioError } = nameError ? { error: null } : await db.rpc("update_teacher_bio", { p_bio: bio.trim() }); setBusy(false); const saveError = nameError ?? bioError; if (saveError) { setError(saveError.message); return; } setSavedName(name.trim()); setSavedBio(bio.trim()); setEditing(false); setNotice("Teacher profile updated."); }
  return <main className="simple-page teacher-workspace-page"><section className="teacher-page-content teacher-dashboard teacher-section-page">
    <div className="teacher-dashboard-heading"><div><span className="eyebrow"><ShieldCheck size={14} /> TEACHER PROFILE</span><h1>My accreditation page</h1><p className="application-intro">This is the profile students can use to learn about their teacher.</p></div><button className="secondary-button" onClick={() => { setEditing((value) => !value); setName(savedName); setBio(savedBio); }}><PencilLine size={14} /> {editing ? "Cancel edit" : "Edit profile"}</button></div>
    {loading && <p role="status">Loading your teacher profile…</p>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="admin-notice" role="status">{notice}</p>}
    {!loading && !error && <><section className="application-card teacher-public-profile"><div className="teacher-profile-cover"><span className="teacher-profile-avatar"><GraduationCap size={34} /></span><div><h2>{savedName || "Teacher"}</h2><span className="teacher-verified-badge"><BadgeCheck size={14} /> {verification === "verified" ? "Verified Teacher" : verification.replace("_", " ")}</span><p><Star size={14} fill="currentColor" /> {rating === null ? "No ratings yet" : rating.toFixed(1)} <small>({reviewCount} {reviewCount === 1 ? "review" : "reviews"})</small></p></div></div>
      {editing ? <form className="teacher-course-form teacher-profile-edit" onSubmit={(event) => void save(event)}><label>Display name<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label><label>About me<textarea required rows={5} maxLength={1200} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Describe your teaching experience and subjects…" /></label><p>Your verification documents stay private and aren’t shown on this public profile.</p><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save profile"} <ArrowRight size={14} /></button></form> : <div className="teacher-profile-details"><article><h3><School size={17} /> About me</h3><p>{bio || "Add your teaching introduction in the teacher application."}</p></article><article><h3><GraduationCap size={17} /> Accreditation</h3><p>{verification === "verified" ? "Teacher credentials verified" : "Verification is still in progress."}</p><Link href="/teacher/apply" className="text-link">View application <ArrowRight size={13} /></Link></article><article><h3><Star size={17} /> Student feedback</h3><p>{reviewCount ? `${reviewCount} approved course reviews` : "Reviews will appear after students complete and review your courses."}</p></article></div>}</section><p className="teacher-profile-privacy">Credentials are kept in private storage. Only your verification status and teaching introduction are shown here.</p></>}
  </section></main>;
}
