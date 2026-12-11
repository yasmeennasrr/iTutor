"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, GraduationCap, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Application = { verification_status: string; bio: string };

export default function TeacherApplicationPage() {
  const [bio, setBio] = useState("");
  const [credentialType, setCredentialType] = useState("");
  const [institution, setInstitution] = useState("");
  const [credentialReference, setCredentialReference] = useState("");
  const [application, setApplication] = useState<Application | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("teacher_profiles")
        .select("verification_status, bio")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) setApplication(data);
    }
    void load();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (!isSupabaseConfigured()) {
      setErrorMessage("Connect the Supabase project before submitting a teacher application.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setErrorMessage("Sign in with a student account to apply.");
      setBusy(false);
      return;
    }
    const { error } = await supabase.from("teacher_profiles").insert({
      user_id: user.id,
      bio,
      credentials: [{ type: credentialType, institution, reference: credentialReference }],
    });
    setBusy(false);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    setApplication({ verification_status: "pending", bio });
  }

  const status = application?.verification_status;
  return <main className="simple-page"><header className="simple-header"><Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span>iLearn<span className="brand-dot">.</span></span></Link><Link className="text-link" href="/">Back to learning space</Link></header><section className="application-card"><span className="eyebrow"><ShieldCheck size={14} /> TEACHER VERIFICATION</span><h1>Share what you teach</h1><p className="application-intro">Teacher accounts are reviewed before they can publish courses. This helps students choose with confidence.</p>{status ? <div className="application-status"><span className="status-icon"><BadgeCheck size={22} /></span><div><strong>Application {status.replace("_", " ")}</strong><p>{status === "verified" ? "Your teacher account is active. You can now create and publish courses." : "An administrator will review your teaching information. You’ll be able to publish courses after approval."}</p></div></div> : <form className="application-form" onSubmit={submit}><label>Teaching bio<textarea rows={4} required maxLength={1200} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Describe your teaching experience and subjects..." /></label><div className="application-two-col"><label>Credential type<input required value={credentialType} onChange={(event) => setCredentialType(event.target.value)} placeholder="Degree, certificate, license" /></label><label>Institution<input required value={institution} onChange={(event) => setInstitution(event.target.value)} placeholder="Issuing institution" /></label></div><label>Credential reference<input required value={credentialReference} onChange={(event) => setCredentialReference(event.target.value)} placeholder="Certificate or reference number" /></label><div className="simulation-note"><ShieldCheck size={16} /><span><strong>Academic-project verification</strong><br />Credential matching is simulated; unclear cases go to an administrator for review.</span></div>{errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}<button className="primary-button" disabled={busy}>{busy ? "Submitting…" : "Submit for review"} <ArrowRight size={16} /></button></form>}</section></main>;
}

