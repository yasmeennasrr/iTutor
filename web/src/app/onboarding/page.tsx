"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, Atom, BookOpen, Globe2, GraduationCap, Landmark } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const curricula = ["Egyptian Thanaweya Amma", "Cambridge IGCSE / A-Level", "International Baccalaureate", "American Diploma / SAT", "Canadian curriculum", "French Baccalauréat", "German Abitur", "IELTS / TOEFL"];
const subjects = ["Mathematics", "Biology", "Physics", "Chemistry", "English"];
const curriculumIcons = [GraduationCap, BookOpen, Atom, Globe2, Landmark, Landmark, Landmark, Globe2];

export default function OnboardingPage() {
  const router = useRouter();
  const [curriculum, setCurriculum] = useState("");
  const [grade, setGrade] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function loadPreferences() {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login?next=/onboarding");
        return;
      }
      const { data } = await supabase.from("student_profiles").select("curriculum, grade, subjects").eq("user_id", user.id).maybeSingle();
      if (data) {
        setCurriculum(data.curriculum ?? "");
        setGrade(data.grade ?? "");
        setSelectedSubjects(data.subjects ?? []);
      }
    }
    void loadPreferences();
  }, [router]);

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (!isSupabaseConfigured()) {
      setErrorMessage("The Supabase project has not been connected yet.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login?next=/onboarding");
      return;
    }
    const { error } = await supabase.from("student_profiles").upsert({
      user_id: user.id,
      curriculum,
      grade,
      subjects: selectedSubjects,
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  function toggleSubject(subject: string) {
    setSelectedSubjects((current) =>
      current.includes(subject) ? current.filter((item) => item !== subject) : [...current, subject],
    );
  }

  return (
    <main className="onboarding-page">
      <header className="onboarding-header">
        <Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span>iLearn<span className="brand-dot">.</span></span></Link>
        <div className="onboarding-step"><span>1</span><i /><strong>Curriculum</strong><i /><span className="step-upcoming">2</span><strong>Grade</strong><i /><span className="step-upcoming">3</span><strong>Subjects</strong></div>
        <button className="text-link" type="button" onClick={() => router.push("/")}>Skip for now</button>
      </header>
      <section className="onboarding-card">
        <span className="eyebrow">A BETTER FIT, FROM THE START</span>
        <h1>Let’s personalize your learning</h1>
        <p>Tell us about your study program so we can show you the right courses.</p>
        <form className="onboarding-form-grid" onSubmit={savePreferences}>
          <fieldset className="curriculum-picker">
            <legend>1&nbsp; Select your curriculum</legend>
            <div className="curriculum-tiles">{curricula.map((item, index) => { const Icon = curriculumIcons[index]; return <button key={item} type="button" aria-pressed={curriculum === item} className={`curriculum-tile ${curriculum === item ? "curriculum-tile-selected" : ""}`} onClick={() => setCurriculum(item)}><Icon size={21} /><span>{item}</span></button>; })}</div>
          </fieldset>
          <div className="onboarding-secondary-fields">
            <label><span>2&nbsp; Choose your grade</span><select required value={grade} onChange={(event) => setGrade(event.target.value)}><option value="" disabled>Select grade</option>{["Grade 9", "Grade 10", "Grade 11", "Grade 12", "A-Level Year 1", "A-Level Year 2", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <fieldset><legend>3&nbsp; Choose your subjects</legend><div className="subject-chips">{subjects.map((subject) => <button key={subject} type="button" className={`subject-chip ${selectedSubjects.includes(subject) ? "subject-chip-selected" : ""}`} onClick={() => toggleSubject(subject)}>{selectedSubjects.includes(subject) ? "✓ " : "+ "}{subject}</button>)}</div></fieldset>
          </div>
          {errorMessage && <p className="form-error onboarding-error" role="alert">{errorMessage}</p>}
          <button className="primary-button onboarding-submit" disabled={busy || !curriculum || !grade || selectedSubjects.length === 0}>{busy ? "Saving…" : "Continue"} <ArrowRight size={16} /></button>
        </form>
      </section>
    </main>
  );
}



