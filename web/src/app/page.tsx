"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Check,

  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  FileQuestion,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  MoreHorizontal,
  Search,
  Sparkles,
  Star,
  Video,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Course = {
  id: string;
  title: string;
  subject: string;
  teacher: string;
  initials: string;
  color: string;
  progress: number;
  next: string;
  lessons: string;
  rating: string;
  teacherId?: string;
  deliveryType?: "recorded" | "live_only" | "hybrid";
  price?: number;
};

const courses: Course[] = [];

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "My learning", icon: BookOpen },
  { label: "Explore courses", icon: Compass },
  { label: "Calendar", icon: CalendarDays },
  { label: "Quizzes & exams", icon: FileQuestion },
];

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [query, setQuery] = useState("");
  const [courseData, setCourseData] = useState<Course[]>(courses);
  const [activeCourseIds, setActiveCourseIds] = useState<string[] | null>(null);
  const [progressPercent, setProgressPercent] = useState(0);
  const [studyHours, setStudyHours] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(0);
  const [profileName, setProfileName] = useState("Student");
  const [activeCourse, setActiveCourse] = useState<Course | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;

    async function loadWorkspace() {
      const supabase = createSupabaseClient();
      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", user.id)
          .maybeSingle();
        if (!cancelled && profile?.full_name) setProfileName(profile.full_name);

        const { data: entitlements } = await supabase
          .from("entitlements")
          .select("course_id, lecture_id, live_session_id")
          .is("revoked_at", null);
        const courseIds = new Set<string>((entitlements ?? []).map((row: { course_id: string | null }) => row.course_id).filter((id): id is string => Boolean(id)));
        const lectureIds = (entitlements ?? []).map((row: { lecture_id: string | null }) => row.lecture_id).filter((id): id is string => Boolean(id));
        const sessionIds = (entitlements ?? []).map((row: { live_session_id: string | null }) => row.live_session_id).filter((id): id is string => Boolean(id));

        if (lectureIds.length) {
          const { data } = await supabase.from("lectures").select("course_id").in("id", lectureIds);
          (data ?? []).forEach((row: { course_id: string }) => courseIds.add(row.course_id));
        }
        if (sessionIds.length) {
          const { data } = await supabase.from("live_sessions").select("course_id").in("id", sessionIds);
          (data ?? []).forEach((row: { course_id: string }) => courseIds.add(row.course_id));
        }
        const { data: progressRows } = await supabase.from("learning_progress").select("watched_seconds, video_duration_seconds, completed_at");
        if (!cancelled) {
          setActiveCourseIds([...courseIds]);
          const rows = progressRows ?? [];
          const duration = rows.reduce((total, row) => total + Number(row.video_duration_seconds), 0);
          const watched = rows.reduce((total, row) => total + Number(row.watched_seconds), 0);
          setProgressPercent(duration ? Math.min(100, Math.round(watched * 100 / duration)) : 0);
          setStudyHours(Math.round(watched / 360) / 10);
          setCompletedLessons(rows.filter((row) => row.completed_at).length);
        }
      } else if (!cancelled) {
        setActiveCourseIds([]);
        setProgressPercent(0);
        setStudyHours(0);
        setCompletedLessons(0);
      }

      const { data: catalog, error } = await supabase
        .from("courses")
        .select("id, teacher_id, title, subject, curriculum, grade, delivery_type, course_price")
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        setCourseData([]);
        return;
      }
      const colorByIndex = ["violet", "mint", "peach"];
      setCourseData((catalog ?? []).map((row: { id: string; teacher_id: string; title: string; subject: string; grade: string; delivery_type: "recorded" | "live_only" | "hybrid"; course_price: number }, index: number) => ({
        id: row.id,
        teacherId: row.teacher_id,
        deliveryType: row.delivery_type,
        price: Number(row.course_price),
        title: row.title,
        subject: `${row.subject} · ${row.grade}`,
        teacher: "Verified iLearn teacher",
        initials: "IL",
        color: colorByIndex[index % colorByIndex.length],
        progress: 0,
        next: row.delivery_type === "live_only" ? "See upcoming sessions" : "Start the first lesson",
        lessons: row.delivery_type === "live_only" ? "Live course" : "Course available",
        rating: "New",
      })));
    }

    void loadWorkspace();
    return () => { cancelled = true; };
  }, []);

  const visibleCourses = useMemo(() => {
    const source = activeNav === "Explore courses" || activeCourseIds === null
      ? courseData
      : courseData.filter((course) => activeCourseIds.includes(course.id));
    return source.filter((course) =>
      `${course.title} ${course.subject} ${course.teacher}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  }, [activeNav, activeCourseIds, courseData, query]);

  const pageTitle = activeNav === "Overview" ? "Your learning space" : activeNav;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <Link className="brand" href="/" aria-label="iLearn home">
          <span className="brand-mark"><GraduationCap size={22} strokeWidth={2.4} /></span>
          <span>iLearn<span className="brand-dot">.</span></span>
        </Link>

        <div className="workspace-label">LEARNING SPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              className={`nav-item ${activeNav === label ? "nav-item-active" : ""}`}
              key={label}
              onClick={() => {
                setActiveNav(label);
                setMobileMenuOpen(false);
              }}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "Calendar" && <span className="nav-count">2</span>}
            </button>
          ))}
        </nav>

        <div className="workspace-label second-label">YOUR ACCOUNT</div>
        <nav className="primary-nav" aria-label="Account navigation">
          <button className="nav-item" onClick={() => setActiveNav("Support")}>
            <LifeBuoy size={18} strokeWidth={1.8} /><span>Course support</span>
          </button>
          <button className="nav-item" onClick={() => setActiveNav("Profile")}>
            <CircleHelp size={18} strokeWidth={1.8} /><span>Help center</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="streak-card">
            <div className="streak-icon"><Zap size={18} fill="currentColor" /></div>
            <div>
              <strong>4 day streak</strong>
              <p>You’re building a great habit.</p>
            </div>
            <ArrowDownRight size={16} className="streak-arrow" />
          </div>
          <button className="profile-row" onClick={() => setActiveNav("Profile")}>
            <span className="avatar avatar-student">AY</span>
            <span className="profile-copy"><strong>{profileName}</strong><small>Student account</small></span>
            <MoreHorizontal size={18} className="muted" />
          </button>
        </div>
      </aside>

      {mobileMenuOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" aria-label="Open menu" onClick={() => setMobileMenuOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div>
          <div className="topbar-actions">
            <label className="search-box">
              <Search size={17} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search courses..." />
              <kbd>⌘ K</kbd>
            </label>
            <div className="notification-wrap">
              <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setShowNotifications(!showNotifications)}>
                <Bell size={19} /><span className="notification-dot" />
              </button>
              {showNotifications && (
                <div className="notification-popover">
                  <div className="popover-heading"><strong>Notifications</strong><span>2 new</span></div>
                  <div className="notification-item"><span className="notification-icon calendar-icon"><Video size={16} /></span><span><strong>Live class in 30 minutes</strong><small>Pure Mathematics · 4:00 PM</small></span></div>
                  <div className="notification-item"><span className="notification-icon quiz-icon"><Check size={16} /></span><span><strong>Your quiz is ready</strong><small>Cell Biology · 8 questions</small></span></div>
                </div>
              )}
            </div>
            <button className="avatar avatar-student top-avatar" onClick={() => setActiveNav("Profile")} aria-label="Open profile">AY</button><Link className="header-login" href="/login">Log in</Link><Link className="primary-button header-signup" href="/signup">Sign up</Link><Link className="header-login" href="/teacher/courses">Teacher workspace</Link>
          </div>
        </header>

        <div className="page-content">
          {activeNav === "Calendar" ? (
            <CalendarView />
          ) : activeNav === "Quizzes & exams" ? (
            <AssessmentView />
          ) : activeNav === "Support" ? (
            <SupportView courses={courseData.filter((course) => Boolean(course.teacherId))} />
          ) : activeNav === "Profile" ? (
            <ProfileView />
          ) : (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow"><Sparkles size={14} /> YOUR PERSONAL LEARNING SPACE</div>
                  <h1>{activeNav === "Overview" ? <>Good morning, {profileName.split(" ")[0]} <span className="wave">✦</span></> : activeNav}</h1>
                  <p className="welcome-subtitle">
                    {activeNav === "Explore courses"
                      ? "Find your next great class and keep moving forward."
                      : activeNav === "My learning"
                        ? "Pick up where you left off across your courses."
                        : "Small steps every day add up to something great."}
                  </p>
                </div>
                <button className="primary-button explore-button" onClick={() => setActiveNav("Explore courses")}>
                  <Compass size={17} /> Explore courses <ArrowRight size={16} />
                </button>
              </section>

              <section className="stats-grid" aria-label="Learning summary">
                <StatCard label="Active courses" value={String(activeCourseIds?.length ?? 0)} note="Courses with current access" icon={<BookOpen size={18} />} tone="lavender" />
                <StatCard label="Learning progress" value={progressPercent + "%"} note="From saved lesson progress" icon={<ArrowDownRight size={18} />} tone="mint" />
                <StatCard label="Study time" value={studyHours.toFixed(1) + "h"} note="Saved video watch time" icon={<Clock3 size={18} />} tone="peach" />
                <StatCard label="Lessons completed" value={String(completedLessons)} note="At least 75% watched" icon={<Check size={18} />} tone="blue" />
              </section>

              <section className="feature-grid">
                <article className="continue-card">
                  <div className="continue-copy">
                    <div className="section-kicker">YOUR NEXT STEP</div>
                    <h2>Choose a course to begin</h2>
                    <p>Explore published courses, check the schedule, and enroll with iLearn’s simulated checkout.</p>
                    <button className="continue-button" onClick={() => setActiveNav("Explore courses")}><Compass size={15} /> Explore courses <ArrowRight size={15} /></button>
                  </div>
                  <div className="math-art" aria-hidden="true"><span className="math-spark spark-one">✦</span><span className="math-spark spark-two">↗</span><div className="math-board"><BookOpen size={34} /></div></div>
                </article>
                <article className="session-card">
                  <div className="session-card-top"><span className="section-kicker">LIVE LEARNING</span></div>
                  <h3>Classes on your calendar</h3>
                  <p className="session-topic">Upcoming sessions from courses you’ve enrolled in appear here.</p>
                  <div className="session-divider" />
                  <button className="join-button" onClick={() => setActiveNav("Calendar")}>Open calendar <ArrowRight size={14} /></button>
                </article>
              </section>

              <section className="courses-section">
                <div className="section-heading">
                  <div><div className="section-kicker">{activeNav === "Explore courses" ? "FIND YOUR NEXT CLASS" : "KEEP THE MOMENTUM"}</div><h2>{activeNav === "Explore courses" ? "Explore courses" : "Your courses"}</h2></div>
                  <button className="text-link" onClick={() => setActiveNav(activeNav === "Explore courses" ? "My learning" : "Explore courses")}>{activeNav === "Explore courses" ? "My learning" : "View all courses"} <ArrowRight size={15} /></button>
                </div>
                <div className="course-grid">
                  {visibleCourses.map((course) => <CourseCard key={course.id} course={course} onOpen={() => setActiveCourse(course)} />)}
                  {visibleCourses.length === 0 && <div className="empty-state">No courses match “{query}”. Try another search.</div>}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {activeCourse && <CourseModal course={activeCourse} onClose={() => setActiveCourse(null)} />}
    </div>
  );
}

function StatCard({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: React.ReactNode; tone: string }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></article>;
}

function CourseCard({ course, onOpen }: { course: Course; onOpen: () => void }) {
  return (
    <article className="course-card">
      <button className={`course-cover cover-${course.color}`} onClick={onOpen} aria-label={`Open ${course.title}`}>
        <span className="cover-chip">{course.subject.split(" · ")[1]}</span>
        <span className="cover-symbol">{course.id === "math" ? "∫" : course.id === "biology" ? "◉" : "↗"}</span>
        <span className="cover-label">{course.id === "math" ? "MATHEMATICS" : course.id === "biology" ? "LIFE SCIENCE" : "PHYSICS"}</span>
      </button>
      <div className="course-card-body">
        <div className="course-title-row"><div><span className="course-subject">{course.subject}</span><h3>{course.title}</h3></div><span className="rating"><Star size={13} fill="currentColor" /> {course.rating}</span></div>
        <div className="course-teacher"><span className="avatar avatar-small avatar-teacher">{course.initials}</span><span>{course.teacher}</span><span className="course-lessons">{course.lessons}</span></div>
        <div className="course-card-progress"><div className="progress-track"><span style={{ width: `${course.progress}%` }} /></div><span>{course.progress}%</span></div>
        <button className="course-next" onClick={onOpen}><span><small>NEXT LESSON</small><strong>{course.next}</strong></span><span className="next-arrow"><ArrowRight size={17} /></span></button>
      </div>
    </article>
  );
}

function CalendarView() {
  const [selectedDay, setSelectedDay] = useState(11);
  return <section className="subpage"><div className="eyebrow"><CalendarDays size={14} /> YOUR SCHEDULE</div><div className="subpage-heading"><div><h1>Calendar</h1><p>Keep your classes and study goals in sync.</p></div><button className="secondary-button"><ChevronLeft size={16} /> December 2026 <ChevronRight size={16} /></button></div><div className="calendar-layout"><div className="calendar-panel"><div className="calendar-week"><button className={`calendar-day ${selectedDay === 7 ? "selected" : ""}`} onClick={() => setSelectedDay(7)}><small>MON</small><strong>7</strong></button><button className={`calendar-day ${selectedDay === 8 ? "selected" : ""}`} onClick={() => setSelectedDay(8)}><small>TUE</small><strong>8</strong></button><button className={`calendar-day ${selectedDay === 9 ? "selected" : ""}`} onClick={() => setSelectedDay(9)}><small>WED</small><strong>9</strong></button><button className={`calendar-day ${selectedDay === 10 ? "selected" : ""}`} onClick={() => setSelectedDay(10)}><small>THU</small><strong>10</strong></button><button className={`calendar-day ${selectedDay === 11 ? "selected" : ""}`} onClick={() => setSelectedDay(11)}><small>FRI</small><strong>11</strong></button><button className={`calendar-day ${selectedDay === 12 ? "selected" : ""}`} onClick={() => setSelectedDay(12)}><small>SAT</small><strong>12</strong></button><button className={`calendar-day ${selectedDay === 13 ? "selected" : ""}`} onClick={() => setSelectedDay(13)}><small>SUN</small><strong>13</strong></button></div><div className="calendar-agenda"><div className="agenda-date"><span>Today, December 11</span><span>2 events</span></div><div className="agenda-item"><span className="agenda-time">4:00 PM</span><span className="agenda-line violet-line" /><span className="agenda-event"><strong>Applications of integration</strong><small>Pure Mathematics · Live class</small></span><button className="icon-button"><ArrowRight size={16} /></button></div><div className="agenda-item"><span className="agenda-time">6:30 PM</span><span className="agenda-line mint-line" /><span className="agenda-event"><strong>Cell division review</strong><small>Cell Biology · Study reminder</small></span><button className="icon-button"><ArrowRight size={16} /></button></div></div></div><aside className="calendar-side"><div className="section-kicker">UPCOMING DEADLINES</div><div className="deadline-item"><span className="deadline-date">14<br /><small>DEC</small></span><span><strong>Mechanics quiz</strong><small>Mechanics & Motion</small></span></div><div className="deadline-item"><span className="deadline-date peach-date">17<br /><small>DEC</small></span><span><strong>Cell Biology exam</strong><small>Cell Biology</small></span></div><button className="text-link">See all deadlines <ArrowRight size={15} /></button></aside></div></section>;
}

function AssessmentView() {
  return <section className="subpage"><div className="eyebrow"><FileQuestion size={14} /> CHECK YOUR UNDERSTANDING</div><div className="subpage-heading"><div><h1>Quizzes & exams</h1><p>Review your results and keep practicing.</p></div></div><div className="assessment-list"><AssessmentRow title="Mechanics: Forces & motion" course="Mechanics & Motion" status="Due in 3 days" score="" tone="peach" /><AssessmentRow title="Cell structure checkpoint" course="Cell Biology" status="Completed Dec 9" score="88%" tone="mint" /><AssessmentRow title="Integration techniques" course="Pure Mathematics" status="Completed Dec 6" score="92%" tone="violet" /></div></section>;
}

function AssessmentRow({ title, course, status, score, tone }: { title: string; course: string; status: string; score: string; tone: string }) {
  return <article className="assessment-row"><span className={`assessment-icon ${tone}`}><FileQuestion size={19} /></span><span className="assessment-title"><strong>{title}</strong><small>{course}</small></span><span className="assessment-status">{status}</span>{score ? <span className="assessment-score">{score}</span> : <button className="primary-button small-button">Start quiz <ArrowRight size={14} /></button>}</article>;
}

function SupportView({ courses }: { courses: Course[] }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [courseId, setCourseId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!isSupabaseConfigured()) {
      setError("The Supabase project has not been connected yet.");
      return;
    }
    const course = courses.find((item) => item.id === courseId);
    if (!course?.teacherId) {
      setError("Choose a live course from the catalog.");
      return;
    }
    setBusy(true);
    const supabase = createSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("Sign in to send a course support request.");
      return;
    }
    const { error: insertError } = await supabase.from("support_requests").insert({
      student_id: user.id,
      course_id: course.id,
      teacher_id: course.teacherId,
      subject,
      message,
    });
    setBusy(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setSent(true);
  }

  return <section className="subpage"><div className="eyebrow"><LifeBuoy size={14} /> WE’RE HERE TO HELP</div><div className="subpage-heading"><div><h1>Course support</h1><p>Questions go to the teacher responsible for that course.</p></div></div><div className="support-layout"><div className="support-card"><h2>Send a course question</h2><p>Choose a course so your message reaches the right teacher.</p>{sent ? <div className="success-message"><Check size={18} /> Your request was sent and linked to its course.</div> : <form onSubmit={submit}><label>Course<select required value={courseId} onChange={(event) => setCourseId(event.target.value)}><option value="" disabled>Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label><label>Subject<input required maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What do you need help with?" /></label><label>Message<textarea required maxLength={4000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Share a few details so your teacher can help..." /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy || courses.length === 0}>{busy ? "Sending…" : "Send request"} <ArrowRight size={15} /></button>{courses.length === 0 && <p className="support-empty">There are no live courses to contact yet.</p>}</form>}</div><div className="support-aside"><span className="support-illustration"><LifeBuoy size={30} /></span><h3>Help from your teacher</h3><p>Each request stays connected to its course, so your teacher has the context they need.</p></div></div></section>;
}

function ProfileView() {
  return <section className="subpage"><div className="eyebrow"><GraduationCap size={14} /> YOUR ACCOUNT</div><div className="subpage-heading"><div><h1>Student profile</h1><p>Your learning preferences and account details.</p></div></div><div className="profile-settings"><div className="large-profile"><span className="avatar avatar-student large-avatar">AY</span><div><h2>Aya Youssef</h2><p>Student · Joined September 2026</p></div></div><div className="settings-row"><span><strong>Email address</strong><small>aya.youssef@example.com</small></span><button className="secondary-button">Edit</button></div><div className="settings-row"><span><strong>Curriculum</strong><small>Cambridge International A-Level</small></span><button className="secondary-button">Edit</button></div><div className="settings-row"><span><strong>Subjects</strong><small>Mathematics, Biology, Physics</small></span><button className="secondary-button">Edit</button></div></div></section>;
}

function CourseModal({ course, onClose }: { course: Course; onClose: () => void }) {
  const router = useRouter();
  const [sessions, setSessions] = useState<Array<{ id: string; title: string; starts_at: string; session_price: number }>>([]);
  const [selectedSession, setSelectedSession] = useState("");
  const [purchaseType, setPurchaseType] = useState<"course" | "live_session">("course");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured() || course.deliveryType !== "live_only") return;
    const supabase = createSupabaseClient();
    void Promise.resolve().then(async () => {
      const { data } = await supabase.from("live_sessions").select("id, title, starts_at, session_price").eq("course_id", course.id).eq("status", "scheduled").order("starts_at");
      const upcoming = (data ?? []).filter((session) => new Date(session.starts_at).getTime() > Date.now());
      setSessions(upcoming);
      if (upcoming[0]) setSelectedSession(upcoming[0].id);
    });
  }, [course.deliveryType, course.id]);

  async function purchase() {
    setError("");
    setNotice("");
    if (!isSupabaseConfigured()) {
      setError("The Supabase project has not been connected yet.");
      return;
    }
    const supabase = createSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login?next=" + encodeURIComponent(window.location.pathname));
      return;
    }
    if (!course.teacherId || !course.deliveryType) {
      setError("This sample course is not connected to the live catalog.");
      return;
    }
    setBusy(true);
    const { data: purchaseData, error: purchaseError } = await supabase.rpc("create_simulated_purchase", {
      p_purchase_type: purchaseType,
      p_course_id: purchaseType === "course" ? course.id : null,
      p_lecture_id: null,
      p_live_session_id: purchaseType === "live_session" ? selectedSession : null,
    });
    if (purchaseError || !purchaseData) {
      setBusy(false);
      setError(purchaseError?.message ?? "Unable to start checkout.");
      return;
    }
    const { data: paidData, error: paymentError } = await supabase.rpc("simulate_payment", {
      p_purchase_id: purchaseData.id,
      p_succeeds: true,
    });
    setBusy(false);
    if (paymentError) {
      setError(paymentError.message);
      return;
    }
    if (paidData?.payment_status !== "paid") {
      setError("The simulated payment did not complete. Try again.");
      return;
    }
    setNotice("Purchase complete. Your learning access is ready.");
    window.setTimeout(() => window.location.reload(), 900);
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="course-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button><div className={"modal-cover cover-" + course.color}><span className="cover-symbol">{course.subject.charAt(0)}</span></div><span className="course-subject">{course.subject}</span><h2 id="modal-title">{course.title}</h2><p className="modal-teacher">Taught by {course.teacher}</p><p className="modal-description">{course.deliveryType === "live_only" ? "Choose full-course access or reserve one upcoming session." : "Continue with full-course access."}</p>{course.deliveryType === "live_only" && <div className="purchase-options"><label className={"purchase-option " + (purchaseType === "course" ? "purchase-option-selected" : "")}><input type="radio" name="purchase" checked={purchaseType === "course"} onChange={() => setPurchaseType("course")} /><span><strong>Full course</strong><small>Access all included sessions</small></span><b>EGP {(course.price ?? 0).toFixed(2)}</b></label><label className={"purchase-option " + (purchaseType === "live_session" ? "purchase-option-selected" : "")}><input type="radio" name="purchase" checked={purchaseType === "live_session"} onChange={() => setPurchaseType("live_session")} /><span><strong>Single session</strong><small>Choose one upcoming session</small></span></label>{purchaseType === "live_session" && <select aria-label="Upcoming session" required value={selectedSession} onChange={(event) => setSelectedSession(event.target.value)}><option value="">Choose a session</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.title} · {new Date(session.starts_at).toLocaleString()} · EGP {Number(session.session_price).toFixed(2)}</option>)}</select>}</div>}{course.deliveryType !== "live_only" && <div className="purchase-total"><span>Full course</span><strong>EGP {(course.price ?? 0).toFixed(2)}</strong></div>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="success-message" role="status"><Check size={16} />{notice}</p>}<button className="primary-button modal-action" disabled={busy || (purchaseType === "live_session" && !selectedSession)} onClick={() => void purchase()}>{busy ? "Processing…" : "Continue to simulated checkout"} <ArrowRight size={15} /></button><p className="simulation-note">Demo checkout: no real payment details are collected.</p></section></div>;
}