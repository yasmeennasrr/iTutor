"use client";

import { useEffect, useState } from "react";
import { ArrowDownToLine, ExternalLink, FileText, GraduationCap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Resource = { id: string; title: string; url: string; course: string; lecture: string };

export default function ResourcesView() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true); setMessage("");
      if (!isSupabaseConfigured()) { setMessage("Connect Supabase to load your course resources."); setLoading(false); return; }
      const db = createClient();
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) { setMessage(authError.message); setLoading(false); return; }
      if (!user) { setMessage("Sign in to view resources from your courses."); setLoading(false); return; }
      const { data: entitlements, error: entitlementError } = await db.from("entitlements").select("course_id,lecture_id").eq("student_id", user.id).is("revoked_at", null);
      if (entitlementError) { setMessage(entitlementError.message); setLoading(false); return; }
      const courseIds = [...new Set((entitlements ?? []).map((item) => item.course_id).filter((id): id is string => Boolean(id)))];
      const lectureIds = [...new Set((entitlements ?? []).map((item) => item.lecture_id).filter((id): id is string => Boolean(id)))];
      const [courseLectures, entitledLectures] = await Promise.all([
        courseIds.length ? db.from("lectures").select("id,course_id,title").eq("status", "published").in("course_id", courseIds) : Promise.resolve({ data: [], error: null }),
        lectureIds.length ? db.from("lectures").select("id,course_id,title").eq("status", "published").in("id", lectureIds) : Promise.resolve({ data: [], error: null }),
      ]);
      const lectureError = courseLectures.error ?? entitledLectures.error;
      if (lectureError) { setMessage(lectureError.message); setLoading(false); return; }
      const lectures = [...new Map([...(courseLectures.data ?? []), ...(entitledLectures.data ?? [])].map((lecture) => [lecture.id, lecture])).values()];
      if (!lectures.length) { if (!cancelled) setResources([]); setLoading(false); return; }
      const ids = lectures.map((lecture) => lecture.id);
      const courseIdsForNames = [...new Set(lectures.map((lecture) => lecture.course_id))];
      const [assetResult, courseResult] = await Promise.all([
        db.from("lecture_assets").select("lecture_id,materials").in("lecture_id", ids),
        db.from("courses").select("id,title").in("id", courseIdsForNames),
      ]);
      const dataError = assetResult.error ?? courseResult.error;
      if (dataError) { setMessage(dataError.message); setLoading(false); return; }
      const courseNames = new Map((courseResult.data ?? []).map((course) => [course.id, course.title]));
      const lectureById = new Map(lectures.map((lecture) => [lecture.id, lecture]));
      const rows: Resource[] = [];
      for (const asset of assetResult.data ?? []) {
        const lecture = lectureById.get(asset.lecture_id);
        if (!lecture || !Array.isArray(asset.materials)) continue;
        for (const [index, material] of asset.materials.entries()) {
          const originalUrl = typeof material === "string" ? material : material.url;
          if (!originalUrl) continue;
          let url = originalUrl;
          if (originalUrl.startsWith("storage://course-content/")) {
            const path = originalUrl.slice("storage://course-content/".length);
            const { data, error: signingError } = await db.storage.from("course-content").createSignedUrl(path, 3600);
            if (signingError) { if (!cancelled) setMessage(signingError.message); setLoading(false); return; }
            url = data.signedUrl;
          } else if (!/^https?:\/\//i.test(originalUrl)) continue;
          rows.push({ id: `${asset.lecture_id}-${index}`, title: typeof material === "string" ? "Course resource" : material.title || material.name || "Course resource", url, course: courseNames.get(lecture.course_id) ?? "Course", lecture: lecture.title });
        }
      }
      if (!cancelled) setResources(rows);
      setLoading(false);
    }
    void load();
    return () => { cancelled = true; };
  }, [retryKey]);

  return <section className="subpage resource-page"><div className="eyebrow"><GraduationCap size={14} /> YOUR LEARNING LIBRARY</div><div className="subpage-heading"><div><h1>Course resources</h1><p>Materials shared with you by your course teachers.</p></div></div>{loading ? <p role="status">Loading course resources…</p> : message ? <div className="empty-state">{message}<p><button className="text-link" onClick={() => setRetryKey((key) => key + 1)}>Try again</button></p></div> : resources.length ? <div className="resource-list">{resources.map((resource) => <article className="resource-row" key={resource.id}><span className="resource-file-icon"><FileText size={19} /></span><span className="resource-copy"><strong>{resource.title}</strong><small>{resource.course} · {resource.lecture}</small></span><a className="secondary-button" href={resource.url} target="_blank" rel="noreferrer" aria-label={`Open ${resource.title}`}><ArrowDownToLine size={15} /> Open <ExternalLink size={13} /></a></article>)}</div> : <div className="resource-empty"><span className="resource-empty-icon"><FileText size={23} /></span><h2>No resources yet</h2><p>When a teacher adds notes or revision files to an enrolled course, they’ll appear here.</p></div>}</section>;
}
