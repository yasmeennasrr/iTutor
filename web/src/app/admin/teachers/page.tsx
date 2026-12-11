"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Clock3, ShieldCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Application = {
  user_id: string;
  verification_status: string;
  bio: string;
  credentials: Array<{ type?: string; institution?: string; reference?: string }>;
};

export default function AdminTeachersPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [notice, setNotice] = useState("");
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [busyId, setBusyId] = useState("");

  async function loadApplications() {
    if (!isSupabaseConfigured()) {
      setAuthorized(false);
      setNotice("Connect Supabase before reviewing teacher applications.");
      return;
    }
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setAuthorized(false);
      setNotice("Sign in with an administrator account.");
      return;
    }
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "admin") {
      setAuthorized(false);
      setNotice("Administrator access is required.");
      return;
    }
    setAuthorized(true);
    const { data, error } = await supabase
      .from("teacher_profiles")
      .select("user_id, verification_status, bio, credentials")
      .in("verification_status", ["pending", "under_review"])
      .order("created_at", { ascending: true });
    if (error) setNotice(error.message);
    else setApplications(data ?? []);
  }

  useEffect(() => { void Promise.resolve().then(loadApplications); }, []);

  async function review(userId: string, decision: "verified" | "rejected" | "under_review") {
    setBusyId(userId);
    setNotice("");
    const supabase = createClient();
    const { error } = await supabase.rpc("review_teacher_application", {
      p_teacher_id: userId,
      p_decision: decision,
    });
    setBusyId("");
    if (error) {
      setNotice(error.message);
      return;
    }
    setNotice(`Application ${decision.replace("_", " ")}.`);
    await loadApplications();
  }

  return <main className="simple-page"><header className="simple-header"><Link className="brand" href="/"><span className="brand-mark"><ShieldCheck size={21} /></span><span>iLearn<span className="brand-dot">.</span></span></Link><Link className="text-link" href="/"><ArrowLeft size={14} /> Back to dashboard</Link></header><section className="admin-page-content"><span className="eyebrow"><ShieldCheck size={14} /> ADMINISTRATION</span><h1>Teacher verification</h1><p className="application-intro">Review teaching credentials before granting course-publishing access.</p>{notice && <p className={authorized ? "admin-notice" : "form-error"} role="status">{notice}</p>}{authorized && applications.length === 0 && <div className="empty-state">No teacher applications need review.</div>}{authorized && applications.map((application) => { const credential = application.credentials?.[0] ?? {}; return <article className="review-card" key={application.user_id}><div className="review-card-heading"><span className="status-icon"><Clock3 size={20} /></span><span><strong>Teacher application</strong><small>{application.user_id}</small></span><span className="review-status">{application.verification_status.replace("_", " ")}</span></div><p>{application.bio}</p><div className="credential-summary"><strong>{credential.type || "Credential"}</strong><span>{credential.institution || "Institution not provided"}</span><small>Reference: {credential.reference || "—"}</small></div><div className="review-actions"><button className="secondary-button" disabled={busyId === application.user_id} onClick={() => void review(application.user_id, "under_review")}><Clock3 size={14} /> Mark under review</button><button className="reject-button" disabled={busyId === application.user_id} onClick={() => void review(application.user_id, "rejected")}><X size={14} /> Reject</button><button className="primary-button" disabled={busyId === application.user_id} onClick={() => void review(application.user_id, "verified")}><BadgeCheck size={14} /> Verify teacher</button></div></article>; })}</section></main>;
}


