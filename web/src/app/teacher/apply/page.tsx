"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, Check, Clock3, FileText, FileUp, GraduationCap, LoaderCircle, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type CredentialKind = "degree" | "certifications" | "experience" | "resume";
type CredentialFile = { kind: CredentialKind; label: string; file: File };
type Application = { verification_status: string; bio: string };

const credentialOptions: { kind: CredentialKind; label: string; description: string; required?: boolean }[] = [
  { kind: "degree", label: "Degree(s)", description: "Bachelor’s, Master’s, or PhD", required: true },
  { kind: "certifications", label: "Teaching certifications", description: "Optional" },
  { kind: "experience", label: "Work experience", description: "Schools or learning centers · Optional" },
  { kind: "resume", label: "CV / Resume", description: "Optional" },
];

const acceptedFiles = ".pdf,.png,.jpg,.jpeg,.doc,.docx";
const maxFileSize = 10 * 1024 * 1024;

export default function TeacherApplicationPage() {
  const router = useRouter();
  const [bio, setBio] = useState("");
  const [files, setFiles] = useState<Partial<Record<CredentialKind, File>>>({});
  const [application, setApplication] = useState<Application | null>(null);
  const [screen, setScreen] = useState<"credentials" | "review">("credentials");
  const [errorMessage, setErrorMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const verifyApplication = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setBusy(true);
    setErrorMessage("");
    const { data, error } = await createClient().rpc("auto_verify_teacher_application");
    setBusy(false);
    if (error) {
      setErrorMessage("We couldn’t complete the demo verification. Please try again.");
      return;
    }
    setApplication(data as Application);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      if (user.user_metadata?.signup_persona !== "teacher") {
        await supabase.auth.updateUser({ data: { signup_persona: "teacher" } });
      }
      const { data } = await supabase
        .from("teacher_profiles")
        .select("verification_status, bio")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled && data) {
        setApplication(data);
        setScreen("review");
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (screen !== "review" || application?.verification_status !== "pending") return;
    const timer = window.setTimeout(() => void verifyApplication(), 3000);
    return () => window.clearTimeout(timer);
  }, [application?.verification_status, screen, verifyApplication]);

  useEffect(() => {
    if (screen !== "review" || application?.verification_status !== "under_review") return;
    const timer = window.setInterval(async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("teacher_profiles").select("verification_status,bio").eq("user_id", user.id).maybeSingle();
      if (data) setApplication(data);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [application?.verification_status, screen]);

  useEffect(() => {
    if (screen !== "review" || application?.verification_status !== "verified") return;
    const timer = window.setTimeout(() => router.replace("/teacher/dashboard"), 1800);
    return () => window.clearTimeout(timer);
  }, [application?.verification_status, router, screen]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    if (!isSupabaseConfigured()) {
      setErrorMessage("Connect the Supabase project before submitting a teacher application.");
      return;
    }
    if (!files.degree) {
      setErrorMessage("Upload a degree document to continue.");
      return;
    }
    const selected: CredentialFile[] = credentialOptions.flatMap((option) => {
      const file = files[option.kind];
      return file ? [{ kind: option.kind, label: option.label, file }] : [];
    });
    const oversized = selected.find(({ file }) => file.size > maxFileSize);
    if (oversized) {
      setErrorMessage(`${oversized.file.name} is larger than the 10 MB file limit.`);
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (!user || userError) {
      setErrorMessage("Sign in before submitting your teacher application.");
      setBusy(false);
      return;
    }

    const uploadedPaths: string[] = [];
    const uploadedCredentials: { kind: CredentialKind; label: string; file_name: string; object_path: string; content_type: string }[] = [];
    for (const item of selected) {
      const safeName = item.file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
      const objectPath = `${user.id}/${item.kind}-${crypto.randomUUID()}-${safeName}`;
      const { error } = await supabase.storage.from("teacher-credentials").upload(objectPath, item.file, { contentType: item.file.type, upsert: false });
      if (error) {
        if (uploadedPaths.length) await supabase.storage.from("teacher-credentials").remove(uploadedPaths);
        setErrorMessage(`Could not upload ${item.file.name}. Please try again.`);
        setBusy(false);
        return;
      }
      uploadedPaths.push(objectPath);
      uploadedCredentials.push({ kind: item.kind, label: item.label, file_name: item.file.name, object_path: objectPath, content_type: item.file.type });
    }

    const { error } = await supabase.from("teacher_profiles").insert({
      user_id: user.id,
      bio: bio.trim(),
      credentials: uploadedCredentials,
    });
    if (error) {
      if (uploadedPaths.length) await supabase.storage.from("teacher-credentials").remove(uploadedPaths);
      setErrorMessage(error.code === "23505" ? "A teacher application already exists for this account. Reload the page to see its status." : error.message);
      setBusy(false);
      return;
    }
    setApplication({ verification_status: "pending", bio: bio.trim() });
    setScreen("review");
    setBusy(false);
  }

  const verified = application?.verification_status === "verified";
  const rejected = application?.verification_status === "rejected";
  const humanReview = application?.verification_status === "under_review";
  return <main className="simple-page teacher-application-page">
    <header className="simple-header"><Link className="brand" href="/"><span className="brand-mark"><GraduationCap size={22} /></span><span>iLearn<span className="brand-dot">.</span></span></Link></header>
    <section className={`application-card teacher-application-card ${screen === "review" ? "teacher-review-card" : ""}`}>
      <span className="eyebrow"><ShieldCheck size={14} /> TEACHER VERIFICATION</span>
      {screen === "credentials" ? <>
        <h1>Complete your application</h1>
        <p className="application-intro">Share your teaching background and credentials. Files are stored privately with your application.</p>
        <ol className="teacher-application-steps" aria-label="Application steps">
          <li className="step-complete"><span><Check size={14} /></span><small>Personal info</small></li><i />
          <li className="step-current"><span>2</span><small>Credentials</small></li><i />
          <li><span>3</span><small>Review</small></li>
        </ol>
        <form className="application-form teacher-application-form" onSubmit={submit}>
          <label>Teaching bio<textarea rows={3} required maxLength={1200} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Describe your teaching experience and subjects..." /></label>
          <div className="credential-upload-list">{credentialOptions.map((option) => {
            const selectedFile = files[option.kind];
            return <label className="credential-upload-row" htmlFor={`credential-${option.kind}`} key={option.kind}>
              <span className="credential-file-icon"><FileText size={18} /></span>
              <span className="credential-upload-copy"><strong>{option.label}{option.required && <em>Required</em>}</strong><small>{selectedFile ? selectedFile.name : option.description}</small></span>
              <span className="credential-upload-action"><FileUp size={14} /> {selectedFile ? "Change file" : "Upload file"}</span>
              <input id={`credential-${option.kind}`} className="credential-file-input" type="file" accept={acceptedFiles} required={option.required} onChange={(event) => {
                const file = event.target.files?.[0];
                setFiles((current) => ({ ...current, [option.kind]: file }));
              }} />
            </label>;
          })}</div>
          <p className="credential-file-help">PDF, Word, or image files · Up to 10 MB each</p>
          <div className="simulation-note"><ShieldCheck size={16} /><span><strong>MVP verification</strong><br />After you submit, the review screen will appear and your teacher account will be verified automatically.</span></div>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button className="primary-button teacher-application-submit" disabled={busy}>{busy ? "Submitting…" : "Continue to review"} <ArrowRight size={16} /></button>
        </form>
      </> : <div className="teacher-application-review" aria-live="polite">
        <span className={`teacher-review-icon ${verified ? "teacher-review-icon-done" : ""}`}>{verified ? <BadgeCheck size={32} /> : busy ? <LoaderCircle size={32} className="teacher-review-spinner" /> : <Clock3 size={32} />}</span>
        <h1>{verified ? "You’re verified!" : rejected ? "Application not approved" : humanReview ? "Application under review" : "Checking your application"}</h1>
        <p className="application-intro">{verified ? "Your teacher account is ready. We’re taking you to your dashboard." : rejected ? "Your teacher application was not approved. Contact support if you think this was a mistake." : humanReview ? "The automatic credential check could not verify your degree document. An administrator will review it." : "We’re checking your credentials now."}</p>
        <ol className="teacher-review-timeline" aria-label="Application status">
          <li className="timeline-complete"><span><Check size={15} /></span><strong>Application<br />submitted</strong></li><i className={verified ? "timeline-line-done" : ""} />
          <li className={verified ? "timeline-complete" : "timeline-current"}><span>{verified ? <Check size={15} /> : <Clock3 size={15} />}</span><strong>{verified ? "Verified" : rejected ? "Not approved" : humanReview ? "Admin review" : "Checking"}</strong></li><i className={verified ? "timeline-line-done" : ""} />
          <li className={verified ? "timeline-complete" : ""}><span>{verified ? <Check size={15} /> : "3"}</span><strong>Teacher<br />dashboard</strong></li>
        </ol>
        <div className={`teacher-review-note ${verified ? "teacher-review-note-done" : ""}`}><ShieldCheck size={18} /><span>{verified ? "Verification complete. Redirecting you now…" : rejected ? "Your application status has been updated." : humanReview ? "An administrator will review your application." : busy ? "Completing automatic verification…" : "Your application has been submitted successfully."}</span></div>
        {errorMessage && <div className="teacher-review-error"><p className="form-error" role="alert">{errorMessage}</p><button className="secondary-button" onClick={() => void verifyApplication()} disabled={busy}>Try verification again</button></div>}
      </div>}
    </section>
  </main>;
}
