"use client";

import { FormEvent, useEffect, useState } from "react";
import { GraduationCap, Save, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isValidStudentName, studentCurricula, studentGrades, studentSubjects } from "@/lib/student-options";

export default function ProfileView({ onPreferencesSaved }: { onPreferencesSaved?: (preferences: { curriculum: string; grade: string; subjects: string[] }) => void }) {
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [grade, setGrade] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  async function load() {
    setLoading(true); setMessage("");
    if (!isSupabaseConfigured()) { setMessage("Connect Supabase to view and edit your profile."); setLoading(false); return; }
    try {
      const supabase = createClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) { setUserId(""); setMessage("Sign in to manage your profile."); return; }
      setUserId(auth.user.id); setEmail(auth.user.email ?? "");
      const [{ data: profile, error: profileError }, { data: preferences, error: preferencesError }] = await Promise.all([
        supabase.from("profiles").select("full_name,role,created_at").eq("id", auth.user.id).maybeSingle(),
        supabase.from("student_profiles").select("curriculum,grade,subjects").eq("user_id", auth.user.id).maybeSingle(),
      ]);
      if (profileError) throw profileError;
      if (preferencesError) throw preferencesError;
      setName(profile?.full_name ?? ""); setCurriculum(preferences?.curriculum ?? ""); setGrade(preferences?.grade ?? ""); setSubjects((preferences?.subjects ?? []).filter((item: string) => studentSubjects.includes(item as (typeof studentSubjects)[number])));
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load your profile."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void Promise.resolve().then(load); }, [retryKey]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const cleanName = name.trim();
    if (!isValidStudentName(cleanName)) { setBusy(false); setMessage("Enter a valid name using letters, spaces, apostrophes, or hyphens."); return; }
    if (!studentCurricula.includes(curriculum as (typeof studentCurricula)[number]) || !studentGrades.includes(grade as (typeof studentGrades)[number]) || subjects.length === 0) {
      setBusy(false); setMessage("Choose a curriculum, grade, and at least one subject from the available options."); return;
    }
    const supabase = createClient();
    const { error: nameError } = await supabase.from("profiles").update({ full_name: cleanName }).eq("id", userId);
    const { error: preferenceError } = await supabase.from("student_profiles").upsert({ user_id: userId, curriculum, grade, subjects });
    setBusy(false);
    if (nameError || preferenceError) { setMessage(nameError?.message ?? preferenceError?.message ?? "Unable to save."); return; }
    onPreferencesSaved?.({ curriculum, grade, subjects });
    setMessage("Profile saved.");
  }
  async function signOut() { const { error } = await createClient().auth.signOut({ scope: "local" }); if (error) { setMessage(error.message); return; } window.location.replace("/login?role=student&signedOut=1"); }
  function toggleSubject(subject: string) { setSubjects((current) => current.includes(subject) ? current.filter((item) => item !== subject) : [...current, subject]); }
  return <section className="subpage"><div className="eyebrow"><GraduationCap size={14} /> YOUR ACCOUNT</div><div className="subpage-heading"><div><h1>My profile</h1><p>Your account details and study preferences.</p></div></div>{loading ? <p>Loading profile…</p> : !userId ? <div className="empty-state">{message || "Sign in to manage your profile."}<p>{message && !message.includes("Sign in") && <button type="button" className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Retry</button>} <a href="/login" className="text-link">Go to login</a></p></div> : <form className="profile-settings profile-edit-form" onSubmit={save}><div className="large-profile"><span className="avatar avatar-student large-avatar">{name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "IL"}</span><div><h2>{name || "Student"}</h2><p>Student account · {email}</p></div></div><label>Full name<input autoComplete="name" required maxLength={120} pattern="[\p{L}\p{M}][\p{L}\p{M}'’ -]{1,119}" value={name} onChange={(event) => setName(event.target.value)} /></label><label>Email address<input disabled value={email} /></label><label>Curriculum<select required value={curriculum} onChange={(event) => setCurriculum(event.target.value)}><option value="" disabled>Choose curriculum</option>{studentCurricula.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label>Grade<select required value={grade} onChange={(event) => setGrade(event.target.value)}><option value="" disabled>Choose grade</option>{studentGrades.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><fieldset className="profile-subject-picker"><legend>Subjects</legend><div className="subject-chips">{studentSubjects.map((subject) => <button key={subject} type="button" aria-pressed={subjects.includes(subject)} className={`subject-chip ${subjects.includes(subject) ? "subject-chip-selected" : ""}`} onClick={() => toggleSubject(subject)}>{subjects.includes(subject) ? "✓ " : "+ "}{subject}</button>)}</div><small>Select at least one subject.</small></fieldset>{message && <p className={message === "Profile saved." ? "success-message" : "form-error"} role="status">{message}</p>}<div className="profile-form-actions"><button className="primary-button" disabled={busy}><Save size={15} /> {busy ? "Saving…" : "Save profile"}</button><button type="button" className="secondary-button" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button></div></form>}</section>;
}
