"use client";

import { FormEvent, useEffect, useState } from "react";
import { GraduationCap, Save, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function ProfileView() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [grade, setGrade] = useState("");
  const [subjects, setSubjects] = useState("");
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
      setName(profile?.full_name ?? ""); setCurriculum(preferences?.curriculum ?? ""); setGrade(preferences?.grade ?? ""); setSubjects((preferences?.subjects ?? []).join(", "));
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load your profile."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void Promise.resolve().then(load); }, [retryKey]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const supabase = createClient();
    const { error: nameError } = await supabase.from("profiles").update({ full_name: name.trim() }).eq("id", userId);
    const { error: preferenceError } = await supabase.from("student_profiles").upsert({ user_id: userId, curriculum: curriculum.trim() || null, grade: grade.trim() || null, subjects: subjects.split(",").map((item) => item.trim()).filter(Boolean) });
    setBusy(false);
    if (nameError || preferenceError) { setMessage(nameError?.message ?? preferenceError?.message ?? "Unable to save."); return; }
    setMessage("Profile saved.");
  }
  async function signOut() { await createClient().auth.signOut(); router.push("/login"); router.refresh(); }
  return <section className="subpage"><div className="eyebrow"><GraduationCap size={14} /> YOUR ACCOUNT</div><div className="subpage-heading"><div><h1>Student profile</h1><p>Your account details and study preferences.</p></div></div>{loading ? <p>Loading profile…</p> : !userId ? <div className="empty-state">{message || "Sign in to manage your profile."}<p>{message && !message.includes("Sign in") && <button type="button" className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Retry</button>} <a href="/login" className="text-link">Go to login</a></p></div> : <form className="profile-settings profile-edit-form" onSubmit={save}><div className="large-profile"><span className="avatar avatar-student large-avatar">{name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "IL"}</span><div><h2>{name || "Student"}</h2><p>Student account · {email}</p></div></div><label>Full name<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label><label>Email address<input disabled value={email} /></label><label>Curriculum<input maxLength={100} value={curriculum} onChange={(event) => setCurriculum(event.target.value)} placeholder="e.g. Cambridge International" /></label><label>Grade<input maxLength={40} value={grade} onChange={(event) => setGrade(event.target.value)} placeholder="e.g. Grade 12" /></label><label>Subjects<input maxLength={400} value={subjects} onChange={(event) => setSubjects(event.target.value)} placeholder="Separate subjects with commas" /></label>{message && <p className={message === "Profile saved." ? "success-message" : "form-error"} role="status">{message}</p>}<div className="profile-form-actions"><button className="primary-button" disabled={busy}><Save size={15} /> {busy ? "Saving…" : "Save profile"}</button><button type="button" className="secondary-button" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button></div></form>}</section>;
}
