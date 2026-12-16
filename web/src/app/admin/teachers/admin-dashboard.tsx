"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Ban, BookOpen, CircleDollarSign, GraduationCap, LayoutDashboard, RotateCcw, Search, ShieldCheck, Star, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AdminAccountConfirmation } from "@/components/admin-account-confirmation";

type Tab = "Dashboard" | "Teachers" | "Courses" | "Reviews" | "Users" | "Payments";
type Application = { user_id: string; verification_status: string; bio: string; credentials: Array<{ kind?: string; label?: string; file_name?: string; object_path?: string; content_type?: string }> };
type Course = { id: string; teacher_id: string; title: string; subject: string; curriculum: string; grade: string; status: string; moderation_status: string; moderation_reason: string | null };
type Review = { id: string; course_id: string; student_id: string; rating: number; body: string; created_at: string; courseTitle?: string; studentName?: string };
type Purchase = { id: string; student_id: string; course_id: string | null; purchase_type: string; amount: number; currency: string; payment_status: string; created_at: string; courseTitle?: string };
type Account = { id: string; email: string; full_name: string; role: "student" | "teacher"; account_status: "active" | "suspended"; created_at: string; verification_status: string | null; bio: string | null; curriculum: string | null; grade: string | null; subjects: string[] | null };

const tabs: Array<{ label: Tab; icon: typeof LayoutDashboard }> = [
  { label: "Dashboard", icon: LayoutDashboard }, { label: "Teachers", icon: Users },
  { label: "Courses", icon: BookOpen }, { label: "Reviews", icon: Star }, { label: "Users", icon: Users }, { label: "Payments", icon: CircleDollarSign },
];

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("Dashboard");
  const [adminName, setAdminName] = useState("Admin");
  const [applications, setApplications] = useState<Application[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [confirmAccount, setConfirmAccount] = useState<Account | null>(null);
  const [accountRole, setAccountRole] = useState<"all" | "student" | "teacher">("all");
  const [courseView, setCourseView] = useState<"all" | "flagged">("all");
  const [courseCurriculum, setCourseCurriculum] = useState("");
  const [courseGrade, setCourseGrade] = useState("");
  const [courseSubject, setCourseSubject] = useState("");
  const [teacherNames, setTeacherNames] = useState<Map<string, string>>(new Map());
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [moderating, setModerating] = useState<Course | null>(null);
  const [courseAction, setCourseAction] = useState<"flag" | "unflag" | "remove">("flag");
  const [reason, setReason] = useState("");

  async function load() {
    setLoading(true);
    setMessage("");
    if (!isSupabaseConfigured()) { setAuthorized(false); setMessage("Connect Supabase to open administration."); setLoading(false); return; }
    const db = createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (!user) { setAuthorized(false); setNeedsSignIn(true); setMessage("Sign in with your administrator account to continue."); setLoading(false); return; }
    if (authError) { setAuthorized(false); setMessage(authError.message); setLoading(false); return; }
    const { data: profile, error: profileError } = await db.from("profiles").select("full_name,role").eq("id", user.id).maybeSingle();
    if (profileError || profile?.role !== "admin") { setAuthorized(false); setMessage(profileError?.message ?? "Administrator access is required."); setLoading(false); return; }
    setAuthorized(true);
    setAdminName(profile.full_name?.split(" ")[0] || "Admin");
    const results = await Promise.all([
      db.from("teacher_profiles").select("user_id,verification_status,bio,credentials").eq("verification_status", "under_review").order("created_at", { ascending: true }),
      db.from("courses").select("id,teacher_id,title,subject,curriculum,grade,status,moderation_status,moderation_reason").order("updated_at", { ascending: false }),
      db.from("reviews").select("id,course_id,student_id,rating,body,created_at").eq("moderation_status", "flagged").order("created_at", { ascending: true }),
      db.from("purchases").select("id,student_id,course_id,purchase_type,amount,currency,payment_status,created_at").in("payment_status", ["paid", "refunded"]).order("created_at", { ascending: false }).limit(100),
      db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
      db.rpc("admin_list_accounts", { p_search: null, p_role: null }),
    ]);
    const error = results.find((result) => result.error)?.error;
    if (error) { setMessage(error.message); setLoading(false); return; }
    const [teacherResult, courseResult, reviewResult, purchaseResult, studentCountResult, accountResult] = results;
    const applicationsData = (teacherResult.data ?? []) as Application[];
    const courseData = (courseResult.data ?? []) as Course[];
    const reviewData = (reviewResult.data ?? []) as Review[];
    const purchaseData = (purchaseResult.data ?? []) as Purchase[];
    const personIds = [...new Set([...applicationsData.map((row) => row.user_id), ...courseData.map((row) => row.teacher_id), ...reviewData.map((row) => row.student_id)])];
    const personResult = personIds.length ? await db.from("profiles").select("id,full_name").in("id", personIds) : { data: [], error: null };
    if (personResult.error) { setMessage(personResult.error.message); setLoading(false); return; }
    const allCourseIds = [...new Set([...reviewData.map((row) => row.course_id), ...purchaseData.map((row) => row.course_id).filter((id): id is string => Boolean(id))])];
    const courseResultNames = allCourseIds.length ? await db.from("courses").select("id,title").in("id", allCourseIds) : { data: [], error: null };
    if (courseResultNames.error) { setMessage(courseResultNames.error.message); setLoading(false); return; }
    const courseTitles = new Map((courseResultNames.data ?? []).map((row) => [row.id, row.title]));
    setApplications(applicationsData);
    setCourses(courseData);
    const personNames = new Map(((personResult.data ?? []) as Array<{ id: string; full_name: string }>).map((row) => [row.id, row.full_name || "User"]));
    setReviews(reviewData.map((row) => ({ ...row, courseTitle: courseTitles.get(row.course_id) ?? "Course", studentName: personNames.get(row.student_id) ?? "Student" })));
    setAccounts((accountResult.data ?? []) as Account[]);
    setPurchases(purchaseData.map((row) => ({ ...row, courseTitle: row.course_id ? courseTitles.get(row.course_id) ?? "Course" : row.purchase_type.replace("_", " ") })));
    setTeacherNames(new Map(((personResult.data ?? []) as Array<{ id: string; full_name: string }>).map((row) => [row.id, row.full_name || "Teacher"])));
    setStudentCount(studentCountResult.count ?? 0);
    setLoading(false);
  }

  const [studentCount, setStudentCount] = useState(0);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, []);

  const filteredCourses = useMemo(() => courses.filter((course) =>
    (courseView === "all" || course.moderation_status === "flagged")
    && (!courseCurriculum || course.curriculum === courseCurriculum)
    && (!courseGrade || course.grade === courseGrade)
    && (!courseSubject || course.subject === courseSubject)
    && `${course.title} ${teacherNames.get(course.teacher_id) ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())
  ), [courses, courseView, courseCurriculum, courseGrade, courseSubject, search, teacherNames]);
  const filteredAccounts = useMemo(() => accounts.filter((account) =>
    (accountRole === "all" || account.role === accountRole)
    && `${account.full_name} ${account.email} ${account.role} ${account.curriculum ?? ""} ${account.grade ?? ""} ${(account.subjects ?? []).join(" ")} ${account.bio ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())
  ), [accounts, accountRole, search]);
  const selectedAccount = filteredAccounts.find((account) => account.id === selectedAccountId) ?? null;
  const curricula = useMemo(() => [...new Set(courses.map((course) => course.curriculum))].sort(), [courses]);
  const grades = useMemo(() => [...new Set(courses.map((course) => course.grade))].sort(), [courses]);
  const subjects = useMemo(() => [...new Set(courses.map((course) => course.subject))].sort(), [courses]);
  async function reviewTeacher(userId: string, decision: "verified" | "rejected") {
    setTab("Teachers");
    setBusyId(userId);
    const { error } = await createClient().rpc("review_teacher_application", { p_teacher_id: userId, p_decision: decision });
    setBusyId("");
    if (error) {
      setMessage(error.message);
      return;
    }

    setApplications((current) => current.filter((application) => application.user_id !== userId));
    setAccounts((current) => current.map((account) => account.id === userId
      ? { ...account, verification_status: decision, role: decision === "verified" ? "teacher" : account.role }
      : account));
    setTab("Teachers");
    setMessage(decision === "verified" ? "Teacher verified successfully." : "Teacher rejected successfully.");
  }
  async function moderateCourse(action: "flag" | "unflag" | "remove") {
    if (!moderating) return;
    setBusyId(moderating.id);
    const { error } = await createClient().rpc("admin_moderate_course", { p_course_id: moderating.id, p_action: action, p_reason: reason.trim() || "Flag cleared by an administrator." });
    setBusyId("");
    if (error) { setMessage(error.message); return; }
    const successMessage = action === "remove" ? "Course removed from the student catalog. The teacher was notified." : action === "unflag" ? "Course unflagged. The teacher was notified." : "Course flagged. The teacher was notified.";
    setModerating(null); setReason(""); await load(); setMessage(successMessage);
  }
  async function removeReview(id: string) {
    if (!window.confirm("Remove this flagged review?")) return;
    setBusyId(id);
    const { error } = await createClient().rpc("admin_remove_review", { p_review_id: id });
    setBusyId("");
    if (error) { setMessage(error.message); return; }
    setReviews((current) => current.filter((review) => review.id !== id));
    setMessage("Review removed.");
  }
  async function refund(id: string) {
    setBusyId(id); const { error } = await createClient().rpc("simulate_refund", { p_purchase_id: id }); setBusyId("");
    if (error) setMessage(error.message); else { await load(); setMessage("Simulated refund completed and course access revoked."); }
  }
  async function updateAccountStatus(account: Account) {
    const nextStatus = account.account_status === "active" ? "suspended" : "active";
    setBusyId(account.id);
    const { error } = await createClient().rpc("admin_set_account_status", { p_user_id: account.id, p_status: nextStatus });
    setBusyId("");
    setConfirmAccount(null);
    if (error) setMessage(error.message);
    else {
      setAccounts((current) => current.map((row) => row.id === account.id ? { ...row, account_status: nextStatus } : row));
      setMessage(`${account.full_name || account.email}'s account ${nextStatus === "suspended" ? "banned" : "reactivated"}.`);
    }
  }
  async function openCredential(path?: string) {
    if (!path) return;
    const { data, error } = await createClient().storage.from("teacher-credentials").createSignedUrl(path, 60);
    if (error) setMessage(error.message); else if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  const totalRevenue = purchases.filter((purchase) => purchase.payment_status === "paid").reduce((sum, purchase) => sum + Number(purchase.amount), 0);
  const totalTeachers = accounts.filter((account) => account.role === "teacher" && account.verification_status === "verified").length;
  return <main className="admin-shell">
    <aside className="admin-sidebar"><Link href="/admin/teachers" className="brand"><span className="brand-mark"><ShieldCheck size={20} /></span><span>iLearn<span className="brand-dot">.</span></span></Link><div className="admin-nav">{tabs.map(({ label, icon: Icon }) => <button key={label} className={tab === label ? "admin-nav-item active" : "admin-nav-item"} onClick={() => { setTab(label); setSearch(""); }}><Icon size={16} />{label}</button>)}</div><div className="admin-sidebar-footer"><span className="admin-avatar">{adminName.slice(0, 1).toUpperCase()}</span><span><strong>{adminName}</strong><small>Administrator</small></span><Link href="/login" onClick={async (event) => { event.preventDefault(); await createClient().auth.signOut({ scope: "local" }); window.location.replace("/login?role=admin&signedOut=1"); }} aria-label="Sign out">Sign out</Link></div></aside>
    <section className="admin-main"><header className="admin-topbar"><div><span className="eyebrow"><ShieldCheck size={14} /> ADMIN WORKSPACE</span><h1>{tab === "Dashboard" ? `Welcome, ${adminName}!` : tab}</h1></div>{(tab === "Courses" || tab === "Users") && <label className="admin-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === "Courses" ? "Search courses or teachers…" : "Search by name or email…"} /></label>}</header>
      <p className="application-intro">{tab === "Dashboard" ? "Here’s an overview of iLearn and the items that need your attention." : tab === "Teachers" ? "Review applications that could not be automatically verified." : tab === "Courses" ? "Courses publish without admin approval. Flag issues or remove a course from the student catalog." : tab === "Reviews" ? "See student reviews reported to the platform." : tab === "Users" ? "Look up student and teacher accounts." : "Review simulated payments and issue refunds when needed."}</p>
      {message && <p className={authorized ? "admin-notice" : "form-error"} role="status">{message}</p>}
      {loading && <p role="status">Loading administration data…</p>}
      {!loading && authorized === false && <div className="form-error" role="alert"><p>{message || "Administrator access is required."}</p>{needsSignIn && <Link className="primary-button" href="/login?next=%2Fadmin%2Fteachers">Sign in</Link>}</div>}
      {authorized && !loading && <>
        {tab === "Dashboard" && <>
          <div className="admin-stat-grid"><article><Users /><strong>{totalTeachers}</strong><span>Teachers</span></article><article><BookOpen /><strong>{courses.length}</strong><span>Courses</span></article><article><GraduationCap /><strong>{studentCount}</strong><span>Students</span></article><article><CircleDollarSign /><strong>EGP {totalRevenue.toLocaleString("en-EG", { maximumFractionDigits: 0 })}</strong><span>Paid transactions shown</span></article></div>
          <section className="admin-panel"><h2>Needs attention</h2><button onClick={() => setTab("Teachers")}><span><Users size={16} />{applications.length} teacher applications need human review</span><b>→</b></button><button onClick={() => setTab("Courses")}><span><BookOpen size={16} />{courses.filter((course) => course.moderation_status !== "clear").length} flagged or removed courses</span><b>→</b></button><button onClick={() => setTab("Reviews")}><span><Star size={16} />{reviews.length} flagged student reviews to view</span><b>→</b></button><p className="admin-policy-note">Teachers and courses publish automatically when eligible. Admins handle exceptions and reports.</p></section>
        </>}
        {tab === "Teachers" && <section className="admin-panel"><h2>Teacher applications · human review</h2>{applications.length === 0 ? <div className="empty-state">No applications need human review.</div> : applications.map((application) => <article className="admin-record admin-teacher-record" key={application.user_id}><div className="admin-teacher-details"><strong>{teacherNames.get(application.user_id) ?? "Teacher application"}</strong><p>{application.bio || "No teaching introduction provided."}</p><div className="admin-credential-list">{(application.credentials ?? []).map((credential, index) => <div key={`${credential.kind ?? "credential"}-${index}`}><span><strong>{credential.label || credential.kind || "Credential"}</strong><small>{credential.file_name || "Document attached"}</small></span><button className="text-link" onClick={() => void openCredential(credential.object_path)}>View document</button></div>)}</div></div><div className="admin-actions"><button className="admin-decision-button admin-decision-reject" disabled={busyId === application.user_id} onClick={() => void reviewTeacher(application.user_id, "rejected")}><X size={14} /> Reject</button><button className="admin-decision-button admin-decision-verify" disabled={busyId === application.user_id} onClick={() => void reviewTeacher(application.user_id, "verified")}><BadgeCheck size={14} /> Verify</button></div></article>)}</section>}
        {tab === "Courses" && <section className="admin-panel"><h2>Course catalog</h2><div className="admin-course-tabs" role="group" aria-label="Course moderation filter"><button aria-pressed={courseView === "all"} onClick={() => setCourseView("all")}>All courses</button><button aria-pressed={courseView === "flagged"} onClick={() => setCourseView("flagged")}>Flagged courses ({courses.filter((course) => course.moderation_status === "flagged").length})</button></div><div className="admin-filter-row"><select className="admin-filter-select" aria-label="Filter courses by curriculum" value={courseCurriculum} onChange={(event) => setCourseCurriculum(event.target.value)}><option value="">All curricula</option>{curricula.map((value) => <option key={value} value={value}>{value}</option>)}</select><select className="admin-filter-select" aria-label="Filter courses by grade" value={courseGrade} onChange={(event) => setCourseGrade(event.target.value)}><option value="">All grades</option>{grades.map((value) => <option key={value} value={value}>{value}</option>)}</select><select className="admin-filter-select" aria-label="Filter courses by subject" value={courseSubject} onChange={(event) => setCourseSubject(event.target.value)}><option value="">All subjects</option>{subjects.map((value) => <option key={value} value={value}>{value}</option>)}</select><button className="text-link" onClick={() => { setCourseCurriculum(""); setCourseGrade(""); setCourseSubject(""); setSearch(""); }}>Clear filters</button></div>{filteredCourses.length === 0 ? <div className="empty-state">No courses match this search.</div> : filteredCourses.map((course) => <article className={`admin-record${course.moderation_status === "flagged" ? " admin-course-flagged" : ""}`} key={course.id}><div><strong>{course.title}</strong><small>{teacherNames.get(course.teacher_id) ?? "Teacher"} · {course.curriculum} · {course.grade} · {course.subject}</small><p>Status: {course.status}{course.moderation_status !== "clear" ? ` · ${course.moderation_status}: ${course.moderation_reason}` : ""}</p></div><div className="admin-actions">{course.moderation_status !== "removed" && <><button className="admin-modal-action" onClick={() => { setCourseAction(course.moderation_status === "flagged" ? "unflag" : "flag"); setModerating(course); setReason(""); }}>{course.moderation_status === "flagged" ? "Unflag" : "Flag"}</button><button className="admin-modal-action admin-modal-remove" onClick={() => { setCourseAction("remove"); setModerating(course); setReason(""); }}>Remove</button></>}</div></article>)}</section>}
        {tab === "Reviews" && <section className="admin-panel"><h2>Flagged reviews</h2>{reviews.length === 0 ? <div className="empty-state">No reviews have been flagged.</div> : reviews.map((row) => <article className="admin-record" key={row.id}><div><strong>{row.courseTitle} · {row.rating}/5</strong><small>{row.studentName} · {new Date(row.created_at).toLocaleString()}</small><p>{row.body || "No written comment."}</p></div><div className="admin-actions"><button className="admin-decision-button admin-decision-reject" disabled={busyId === row.id} onClick={() => void removeReview(row.id)}><X size={15} /> Remove review</button></div></article>)}</section>}
        {tab === "Users" && <section className="admin-panel"><h2>Student and teacher accounts</h2><div className="admin-account-filters" role="group" aria-label="Filter user accounts">{(["all", "student", "teacher"] as const).map((role) => <button key={role} className={accountRole === role ? "active" : ""} onClick={() => { setAccountRole(role); setSelectedAccountId(""); }}>{role === "all" ? "All accounts" : role === "student" ? "Students" : "Teachers"}<span>{role === "all" ? accounts.length : accounts.filter((account) => account.role === role).length}</span></button>)}</div><div className="admin-account-layout"><div className="admin-account-list">{filteredAccounts.length ? filteredAccounts.map((account) => <button key={account.id} className={selectedAccountId === account.id ? "admin-account-option active" : "admin-account-option"} onClick={() => setSelectedAccountId(account.id)}><span className="admin-avatar">{account.full_name?.slice(0, 1).toUpperCase() || "?"}</span><span><strong>{account.full_name || "Unnamed account"}</strong><small>{account.email}</small></span><span className="admin-account-role">{account.role}</span></button>) : <div className="empty-state">No accounts match this search.</div>}</div>{selectedAccount ? <aside className="admin-account-detail"><span className="eyebrow">{selectedAccount.role.toUpperCase()} ACCOUNT</span><h3>{selectedAccount.full_name || "Unnamed account"}</h3><p>{selectedAccount.email}</p><dl><div><dt>Account status</dt><dd>{selectedAccount.account_status === "suspended" ? "Banned" : "Active"}</dd></div><div><dt>Joined</dt><dd>{new Date(selectedAccount.created_at).toLocaleDateString()}</dd></div>{selectedAccount.role === "teacher" ? <><div><dt>Verification</dt><dd>{selectedAccount.verification_status?.replace("_", " ") ?? "Not submitted"}</dd></div><div><dt>Teaching introduction</dt><dd>{selectedAccount.bio || "No introduction provided."}</dd></div></> : <><div><dt>Curriculum</dt><dd>{selectedAccount.curriculum || "Not set"}</dd></div><div><dt>Grade</dt><dd>{selectedAccount.grade || "Not set"}</dd></div><div><dt>Subjects</dt><dd>{selectedAccount.subjects?.join(", ") || "Not set"}</dd></div></>}</dl><button className={selectedAccount.account_status === "active" ? "admin-decision-button admin-decision-reject admin-ban-button" : "admin-decision-button admin-decision-verify admin-ban-button"} disabled={busyId === selectedAccount.id} onClick={() => setConfirmAccount(selectedAccount)}>{selectedAccount.account_status === "active" ? <><Ban size={15} /> Ban account</> : <><RotateCcw size={15} /> Reactivate account</>}</button></aside> : <aside className="admin-account-detail admin-account-empty"><Users size={22} /><p>Select an account to view its details.</p></aside>}</div></section>}
        {tab === "Payments" && <section className="admin-panel"><h2>Simulated payments</h2>{purchases.length === 0 ? <div className="empty-state">Paid purchases will appear here after checkout.</div> : purchases.map((purchase) => <article className="admin-record" key={purchase.id}><div><strong>{purchase.courseTitle} · {purchase.currency} {Number(purchase.amount).toFixed(2)}</strong><small>{purchase.purchase_type.replace("_", " ")} · {new Date(purchase.created_at).toLocaleString()}</small><p>{purchase.payment_status === "paid" ? "Paid · " : ""}Student {purchase.student_id}</p></div>{purchase.payment_status === "paid" ? <button className="admin-decision-button admin-decision-reject" disabled={busyId === purchase.id} onClick={() => void refund(purchase.id)}><RotateCcw size={15} /> Issue simulated refund</button> : purchase.payment_status === "refunded" ? <span className="admin-refunded-badge"><BadgeCheck size={16} aria-hidden="true" /> Refunded</span> : null}</article>)}</section>}
      </>}
    </section>
    {moderating && <div className="admin-modal-backdrop" role="presentation"><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="course-action-title"><button className="admin-modal-close" onClick={() => setModerating(null)} aria-label="Close"><X size={18} /></button><h2 id="course-action-title">{courseAction === "remove" ? "Remove course" : courseAction === "unflag" ? "Unflag course" : "Flag course"}</h2><p>{moderating.title}</p><label>{courseAction === "unflag" ? "Reason (optional)" : "Reason for the teacher"}<textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={4} maxLength={1000} required rows={4} placeholder="Explain the issue found in this course" /></label><div className="admin-actions"><button className="admin-modal-action" onClick={() => setModerating(null)}>Cancel</button><button className={`admin-modal-action${courseAction === "remove" ? " admin-modal-remove" : ""}`} disabled={busyId === moderating.id || (reason.trim().length < 4 && (courseAction !== "unflag" || reason.trim().length > 0))} onClick={() => void moderateCourse(courseAction)}>{courseAction === "remove" ? "Remove from catalog" : courseAction === "unflag" ? "Unflag course" : "Flag course"}</button></div></section></div>}
    {confirmAccount && <AdminAccountConfirmation name={confirmAccount.full_name || confirmAccount.email} suspended={confirmAccount.account_status === "suspended"} busy={busyId === confirmAccount.id} onCancel={() => setConfirmAccount(null)} onConfirm={() => void updateAccountStatus(confirmAccount)} />}
  </main>;
}
