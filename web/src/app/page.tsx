"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Check,

  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  FileQuestion,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import CalendarView from "@/components/calendar-view";
import AssessmentView from "@/components/assessment-view";
import ProfileView from "@/components/profile-view";
import CourseLearningView from "@/components/course-learning-view";
import LandingPage from "@/components/landing-page";
import ResourcesView from "@/components/resources-view";
import StudentInsightsView from "@/components/student-insights-view";
import { studentSubjects } from "@/lib/student-options";
import { getPublishedCourses } from "@/lib/api";
import { readStudentView, studentViewUrl, type StudentView } from "@/lib/student-navigation";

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
  curriculum?: string;
  grade?: string;
};
type NotificationItem = { id: string; title: string; body: string; href: string | null; read_at: string | null };
type StudentSupportRequest = { id: string; course_id: string; subject: string; message: string; status: string; created_at: string; courseTitle?: string };
type StudentPreferences = { curriculum: string; grade: string; subjects: string[] };

const courses: Course[] = [];

const navigation = [
  { label: "Overview", display: "Home", icon: LayoutDashboard },
  { label: "My learning", display: "My courses", icon: BookOpen },
  { label: "Explore courses", display: "Browse courses", icon: Compass },
  { label: "Calendar", icon: CalendarDays },
  { label: "Quizzes & exams", icon: FileQuestion },
  { label: "Resources", icon: BookOpen },
  { label: "Progress", icon: ArrowDownRight },
  { label: "Reviews", icon: Star },
];

export default function Home() {
  const router = useRouter();
  const pathname = usePathname();
  const [studentView, setStudentView] = useState<StudentView>({ section: "Overview", learningId: "", previewId: "" });
  const activeNav = studentView.section;
  const learningCourseId = studentView.learningId;
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [studentPreferences, setStudentPreferences] = useState<StudentPreferences | null>(null);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [courseData, setCourseData] = useState<Course[]>(courses);
  const [catalogLoadError, setCatalogLoadError] = useState(() =>
    isSupabaseConfigured() ? "" : "Supabase is not connected, so course data cannot be loaded.",
  );
  const [activeCourseIds, setActiveCourseIds] = useState<string[] | null>(null);
  const [workspaceRefresh, setWorkspaceRefresh] = useState(0);
  const [progressPercent, setProgressPercent] = useState(0);
  const [studyHours, setStudyHours] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(0);
  const [profileName, setProfileName] = useState("Student");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [authResolved, setAuthResolved] = useState(() => !isSupabaseConfigured());
  const [accountRole, setAccountRole] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const activeCourse = courseData.find((course) => course.id === studentView.previewId) ?? null;
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function navigateStudentView(view: StudentView, checkout?: Record<string, string>) {
    const next = studentViewUrl(window.location.href, view, checkout);
    if (next !== window.location.pathname + window.location.search + window.location.hash) {
      window.history.pushState(null, "", next);
    }
    setStudentView(view);
  }

  function setActiveNav(section: string) {
    navigateStudentView({ section, learningId: "", previewId: "" });
  }

  function setLearningCourseId(learningId: string) {
    navigateStudentView({ section: activeNav, learningId, previewId: "" });
  }

  function setActiveCourse(course: Course | null) {
    navigateStudentView({ section: activeNav, learningId: "", previewId: course?.id ?? "" });
  }

  useEffect(() => {
    const syncView = () => setStudentView(readStudentView(window.location.href));
    syncView();
    window.addEventListener("popstate", syncView);
    return () => window.removeEventListener("popstate", syncView);
  }, []);

  useEffect(() => {
    if (!authResolved) return;
    if (isSignedIn && accountRole === "student" && pathname === "/") {
      router.replace("/student/dashboard" + window.location.search + window.location.hash);
    } else if (!isSignedIn && pathname === "/student/dashboard") {
      router.replace("/login?role=student");
    }
  }, [accountRole, authResolved, isSignedIn, pathname, router]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;

    async function loadWorkspace() {
      const supabase = createSupabaseClient();
      const courseProgressById = new Map<string, number>();
      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;
      if (!user) {
        if (!cancelled) setAuthResolved(true);
        return;
      }
      if (user) {
        if (!cancelled) setIsSignedIn(true);
        const { data: notificationRows } = await supabase.from("notifications").select("id,title,body,href,read_at").order("created_at", { ascending: false }).limit(5);
        if (!cancelled) setNotifications(notificationRows ?? []);
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", user.id)
          .maybeSingle();
        if (!cancelled && profile?.full_name) setProfileName(profile.full_name);
        if (!cancelled && profile?.role) setAccountRole(profile.role);
        if (profile?.role === "admin") {
          if (!cancelled) router.replace("/admin/teachers");
          return;
        }
        if (profile?.role === "teacher") {
          const { data: teacherProfile } = await supabase
            .from("teacher_profiles")
            .select("verification_status")
            .eq("user_id", user.id)
            .maybeSingle();
          if (!cancelled) router.replace(teacherProfile?.verification_status === "verified" ? "/teacher/dashboard" : "/teacher/apply");
          return;
        }
        if (user.user_metadata?.signup_persona === "teacher") { router.replace("/teacher/apply"); return; }
        if (!cancelled) setAuthResolved(true);

        const { data: preferences } = await supabase.from("student_profiles").select("curriculum,grade,subjects").eq("user_id", user.id).maybeSingle();
        if (!cancelled) {
          setStudentPreferences(preferences?.curriculum && preferences?.grade
            ? { curriculum: preferences.curriculum, grade: preferences.grade, subjects: preferences.subjects ?? [] }
            : null);
          setPreferencesLoaded(true);
        }

        const { data: entitlements } = await supabase
          .from("entitlements")
          .select("course_id, lecture_id, live_session_id")
          .is("revoked_at", null);
        const courseEntitlementIds = new Set<string>((entitlements ?? []).map((row: { course_id: string | null }) => row.course_id).filter((id): id is string => Boolean(id)));
        const courseIds = new Set(courseEntitlementIds);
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
        const { data: progressRows } = await supabase.from("learning_progress").select("lecture_id, watched_seconds, video_duration_seconds, completed_at");
        const { data: publishedLectures } = courseIds.size
          ? await supabase.from("lectures").select("id,course_id").eq("status", "published").in("course_id", [...courseIds])
          : { data: [] };
        const availableLectureIds = new Set(
          (publishedLectures ?? [])
            .filter((lecture) => courseEntitlementIds.has(lecture.course_id) || lectureIds.includes(lecture.id))
            .map((lecture) => lecture.id),
        );
        const completedLectureIds = new Set((progressRows ?? []).filter((row) => row.completed_at).map((row) => row.lecture_id));
        const accessibleLecturesByCourse = new Map<string, string[]>();
        (publishedLectures ?? []).forEach((lecture) => {
          if (!availableLectureIds.has(lecture.id)) return;
          const ids = accessibleLecturesByCourse.get(lecture.course_id) ?? [];
          ids.push(lecture.id);
          accessibleLecturesByCourse.set(lecture.course_id, ids);
        });
        accessibleLecturesByCourse.forEach((ids, courseId) => {
          const completed = ids.filter((id) => completedLectureIds.has(id)).length;
          courseProgressById.set(courseId, Math.round(completed * 100 / ids.length));
        });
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

      let catalog;
      try {
        const response = await getPublishedCourses();
        catalog = response.data;
      } catch {
        if (cancelled) return;
        setCourseData([]);
        setCatalogLoadError("We couldn’t load the course catalog from the backend. Check the connection and try again.");
        return;
      }
      if (cancelled) return;
      setCatalogLoadError("");
      const colorByIndex = ["violet", "mint", "peach"];
      setCourseData((catalog ?? []).map((row: { id: string; teacher_id: string; title: string; subject: string; curriculum: string; grade: string; delivery_type: "recorded" | "live_only" | "hybrid"; course_price: number }, index: number) => ({
        id: row.id,
        teacherId: row.teacher_id,
        deliveryType: row.delivery_type,
        price: Number(row.course_price),
        title: row.title,
        subject: row.subject,
        curriculum: row.curriculum,
        grade: row.grade,
        teacher: "Verified iLearn teacher",
        initials: "IL",
        color: colorByIndex[index % colorByIndex.length],
        progress: courseProgressById.get(row.id) ?? 0,
        next: row.delivery_type === "live_only" ? "See my upcoming sessions" : "Continue learning",
        lessons: row.delivery_type === "live_only" ? "Live course" : "Course available",
        rating: "New",
      })));
    }

    void loadWorkspace();
    return () => { cancelled = true; };
  }, [workspaceRefresh, router]);

  const visibleCourses = useMemo(() => {
    const source = activeNav === "Explore courses" || activeCourseIds === null
      ? courseData
      : courseData.filter((course) => activeCourseIds.includes(course.id));
    return source.filter((course) =>
      `${course.title} ${course.subject} ${course.teacher}`.toLowerCase().includes(query.toLowerCase())
      && (activeNav !== "Explore courses" || Boolean(studentPreferences && course.curriculum === studentPreferences.curriculum && course.grade === studentPreferences.grade))
      && (!subjectFilter || course.subject === subjectFilter),
    );
  }, [activeNav, activeCourseIds, courseData, query, studentPreferences, subjectFilter]);

  const pageTitle = activeNav === "Overview" ? "Home" : activeNav === "My learning" ? "My courses" : activeNav === "Explore courses" ? "Browse courses" : activeNav;
  const nextCourse = courseData.find((course) => activeCourseIds?.includes(course.id) && course.progress < 100);

  if (!authResolved) return <main className="auth-page"><p role="status">Loading your account…</p></main>;
  if (!isSignedIn) return pathname === "/" ? <LandingPage /> : <main className="auth-page"><p role="status">Opening sign-in…</p></main>;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <Link className="brand" href="/" aria-label="iLearn home">
          <span className="brand-mark"><GraduationCap size={22} strokeWidth={2.4} /></span>
          <span>iLearn<span className="brand-dot">.</span></span>
        </Link>

        <div className="workspace-label">LEARNING SPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(({ label, display, icon: Icon }) => (
            <button
              className={`nav-item ${activeNav === label ? "nav-item-active" : ""}`}
              key={label}
              onClick={() => {
                setActiveNav(label);
                setMobileMenuOpen(false);
              }}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{display ?? label}</span>
            </button>
          ))}
        </nav>

        <div className="workspace-label second-label">YOUR ACCOUNT</div>
        <nav className="primary-nav" aria-label="Account navigation">
          <button className="nav-item" onClick={() => setActiveNav("Support")}>
            <LifeBuoy size={18} strokeWidth={1.8} /><span>Course support</span>
          </button>
          <button className={`nav-item ${activeNav === "Profile" ? "nav-item-active" : ""}`} onClick={() => setActiveNav("Profile")}>
            <CircleHelp size={18} strokeWidth={1.8} /><span>Profile & settings</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button className="profile-row" onClick={() => setActiveNav("Profile")}>
            <span className="avatar avatar-student">{profileName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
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
            </label>
            <div className="notification-wrap">
              <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setShowNotifications(!showNotifications)}>
                <Bell size={19} /><span className="notification-dot" />
              </button>
              {showNotifications && (
                <div className="notification-popover">
                  <div className="popover-heading"><strong>Notifications</strong><span>{notifications.filter((item) => !item.read_at).length} unread</span></div>
                  {notifications.length ? notifications.map((item) => <button className={`notification-item notification-row ${item.read_at ? "" : "notification-unread"}`} key={item.id} onClick={async () => { const { error } = await createSupabaseClient().rpc("mark_notification_read", { p_notification_id: item.id }); if (error) return; setNotifications((rows) => rows.map((row) => row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row)); if (item.href) router.push(item.href); }}><span className="notification-icon calendar-icon"><Bell size={16} /></span><span><strong>{item.title}</strong><small>{item.body}</small></span></button>) : <p className="notification-empty">No notifications yet.</p>}
                </div>
              )}
            </div>
            <button className="avatar avatar-student top-avatar" onClick={() => setActiveNav("Profile")} aria-label="Open profile">{profileName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</button>{!isSignedIn && <><Link className="header-login" href="/login">Log in</Link><Link className="primary-button header-signup" href="/signup">Sign up</Link></>}{accountRole === "admin" && <Link className="header-login" href="/admin/teachers">Administration</Link>}{accountRole === "teacher" || accountRole === "admin" ? <Link className="header-login" href="/teacher/courses">Teacher workspace</Link> : <Link className="header-login" href="/teacher/apply">Teach on iLearn</Link>}
          </div>
        </header>

        <div className="page-content">
          {learningCourseId ? <CourseLearningView courseId={learningCourseId} onBack={() => { setLearningCourseId(""); setWorkspaceRefresh((current) => current + 1); }} onBuyLecture={(lectureId) => { const course = courseData.find((item) => item.id === learningCourseId); if (!course) return; navigateStudentView({ section: activeNav, learningId: "", previewId: course.id }, { checkoutCourse: course.id, checkoutType: "lecture", checkoutLecture: lectureId }); }} /> : activeNav === "Calendar" ? (
            <CalendarView />
          ) : activeNav === "Quizzes & exams" ? (
            <AssessmentView />
          ) : activeNav === "Resources" ? (
            <ResourcesView />
          ) : activeNav === "Progress" ? (
            <StudentInsightsView view="progress" />
          ) : activeNav === "Reviews" ? (
            <StudentInsightsView view="reviews" />
          ) : activeNav === "Support" ? (
            <SupportView courses={courseData.filter((course) => Boolean(course.teacherId) && Boolean(activeCourseIds?.includes(course.id)))} />
          ) : activeNav === "Profile" ? (
            <ProfileView onPreferencesSaved={(preferences) => { setStudentPreferences(preferences); setPreferencesLoaded(true); setSubjectFilter(""); }} />
          ) : (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow"><Sparkles size={14} /> YOUR PERSONAL LEARNING SPACE</div>
                  <h1>{activeNav === "Overview" ? <>Good morning, {profileName.split(" ")[0]} <span className="wave">✦</span></> : pageTitle}</h1>
                  <p className="welcome-subtitle">
                    {activeNav === "Explore courses"
                      ? "Find your next great class and keep moving forward."
                      : activeNav === "My learning"
                        ? "Pick up where you left off across your courses."
                        : "Small steps every day add up to something great."}
                  </p>
                </div>
                {activeNav === "Overview" && <button className="primary-button explore-button" onClick={() => setActiveNav("Explore courses")}><Compass size={17} /> Browse courses <ArrowRight size={16} /></button>}
              </section>

              {activeNav === "Overview" && <section className="student-dashboard-feature">
                <article className="continue-card">
                  <div className="continue-copy">
                    <div className="section-kicker">{nextCourse ? "PICK UP WHERE YOU LEFT OFF" : "YOUR NEXT STEP"}</div>
                    <h2>{nextCourse ? nextCourse.deliveryType === "live_only" ? "Your live sessions" : "Continue learning" : "Ready for a fresh start?"}</h2>
                    <p>{nextCourse ? `${nextCourse.title} · ${nextCourse.subject}` : "Explore courses from verified teachers and find a learning path that fits."}</p>
                    {nextCourse && <div className="lesson-progress"><span>{nextCourse.next}</span><div className="progress-track"><span style={{ width: `${nextCourse.progress}%` }} /></div><strong>{nextCourse.progress}%</strong></div>}
                    <button className="continue-button" onClick={() => nextCourse ? setLearningCourseId(nextCourse.id) : setActiveNav("Explore courses")}>{nextCourse ? nextCourse.deliveryType === "live_only" ? "View my sessions" : "Continue learning" : "Explore courses"} <ArrowRight size={15} /></button>
                  </div>
                  <div className="math-art" aria-hidden="true"><span className="math-spark spark-one">✦</span><span className="math-spark spark-two">↗</span><div className="math-board"><BookOpen size={34} /></div></div>
                </article>
                <article className="progress-summary-card"><div className="section-kicker">YOUR PROGRESS</div><div className="progress-ring" role="img" aria-label={`${progressPercent}% overall progress`} style={{ background: `conic-gradient(#39b878 ${progressPercent}%, #e7f3eb ${progressPercent}% 100%)` }}><span>{progressPercent}%</span></div><strong>Overall progress</strong><div className="progress-summary-stats"><span><b>{completedLessons}</b> lessons</span><span><b>{studyHours.toFixed(1)}h</b> study time</span></div><button className="text-link" onClick={() => setActiveNav("My learning")}>View my courses <ArrowRight size={14} /></button></article>
              </section>
              }

              <section className="courses-section">
                {catalogLoadError && <div className="form-error" role="alert">
                  <span>{catalogLoadError}</span>
                  <button className="text-link" onClick={() => window.location.reload()}>Try again</button>
                </div>}
                <div className="section-heading">
                  <div><div className="section-kicker">{activeNav === "Explore courses" ? "FIND YOUR NEXT CLASS" : "KEEP THE MOMENTUM"}</div><h2>{activeNav === "Explore courses" ? "Explore courses" : activeNav === "Overview" ? "My courses" : "My learning"}</h2></div>
                  <button className="text-link" onClick={() => setActiveNav(activeNav === "Explore courses" ? "My learning" : "Explore courses")}>{activeNav === "Explore courses" ? "My learning" : "Browse courses"} <ArrowRight size={15} /></button>
                </div>
                {activeNav === "Explore courses" && <div className="course-filter-row"><label><span>Your curriculum</span><span className="filter-static">{studentPreferences?.curriculum ?? (preferencesLoaded ? "Set in your profile" : "Loading…")}</span></label><label><span>Subject</span><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}><option value="">All subjects</option>{studentSubjects.map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label><span>Your grade</span><span className="filter-static">{studentPreferences?.grade ?? (preferencesLoaded ? "Set in your profile" : "Loading…")}</span></label>{subjectFilter && <button className="text-link" onClick={() => setSubjectFilter("")}>Clear subject</button>}</div>}
                {catalogLoadError && <p className="form-error" role="alert">{catalogLoadError} <button type="button" className="text-link" onClick={() => setWorkspaceRefresh((current) => current + 1)}>Try again <ArrowRight size={15} /></button></p>}
                <div className="course-grid">
                  {visibleCourses.map((course) => <CourseCard key={course.id} course={course} isEnrolled={activeCourseIds?.includes(course.id) ?? false} onOpen={() => setActiveCourse(course)} onContinue={() => setLearningCourseId(course.id)} />)}
                  {visibleCourses.length === 0 && <div className="empty-state" role="status">
                    {query.trim() ? <>
                      <strong>No courses match “{query.trim()}”.</strong>
                      <p>Try another search term.</p>
                      <button className="text-link" onClick={() => setQuery("")}>Clear search</button>
                    </> : activeNav === "Explore courses" ? <>
                      {!preferencesLoaded ? <><strong>Loading your study preferences…</strong></> : !studentPreferences ? <><strong>Add your curriculum and grade to your profile.</strong><p>We’ll use them to show courses for your study program.</p><button className="text-link" onClick={() => setActiveNav("Profile")}>Update profile</button></> : <><strong>No courses match your study preferences yet.</strong><p>Published courses for {studentPreferences.curriculum}, {studentPreferences.grade} will appear here when teachers make them available.</p></>}
                    </> : <>
                      <strong>You haven’t enrolled in a course yet.</strong>
                      <p>Explore the catalog and choose the course access that works for you.</p>
                      <button className="primary-button small-button" onClick={() => setActiveNav("Explore courses")}>Explore courses <ArrowRight size={14} /></button>
                    </>}
                  </div>}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {activeCourse && <CourseModal course={activeCourse} hasExistingAccess={activeCourseIds?.includes(activeCourse.id) ?? false} onPurchased={() => { setActiveCourseIds((current) => current?.includes(activeCourse.id) ? current : [...(current ?? []), activeCourse.id]); setWorkspaceRefresh((current) => current + 1); }} onClose={() => setActiveCourse(null)} onOpenCourse={() => setLearningCourseId(activeCourse.id)} />}
    </div>
  );
}

function CourseCard({ course, isEnrolled, onOpen, onContinue }: { course: Course; isEnrolled: boolean; onOpen: () => void; onContinue: () => void }) {
  const subject = course.subject.toLowerCase();
  const isMath = subject.includes("math");
  const isBiology = subject.includes("biology");
  return (
    <article className="course-card">
      <button className={`course-cover cover-${course.color}`} onClick={onOpen} aria-label={`Open ${course.title}`}>
        <span className="cover-chip">{course.grade ?? "COURSE"}</span>
        <span className="cover-symbol">{isMath ? "∫" : isBiology ? "◉" : "↗"}</span>
        <span className="cover-label">{isMath ? "MATHEMATICS" : isBiology ? "LIFE SCIENCE" : subject.split(" · ")[0].toUpperCase()}</span>
      </button>
      <div className="course-card-body">
        <div className="course-title-row"><div><span className="course-subject">{course.subject}{course.grade ? ` · ${course.grade}` : ""}</span><h3>{course.title}</h3></div><span className="rating"><Star size={13} fill="currentColor" /> {course.rating}</span></div>
        <div className="course-teacher"><span className="avatar avatar-small avatar-teacher">{course.initials}</span><span>{course.teacher}</span><span className="course-lessons">{course.lessons}</span></div>
        <div className="course-card-progress"><div className="progress-track"><span style={{ width: `${course.progress}%` }} /></div><span>{course.progress}%</span></div>
        <button className="course-next" onClick={isEnrolled ? onContinue : onOpen}><span><small>{isEnrolled ? "MY COURSE" : "COURSE ACCESS"}</small><strong>{isEnrolled ? course.deliveryType === "live_only" ? "View my sessions" : "Continue learning" : "View course & enroll"}</strong></span><span className="next-arrow"><ArrowRight size={17} /></span></button>
      </div>
    </article>
  );
}

function SupportView({ courses }: { courses: Course[] }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [courseId, setCourseId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [requests, setRequests] = useState<StudentSupportRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [retryHistory, setRetryHistory] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadRequests() {
      setLoadingRequests(true); setHistoryError("");
      if (!isSupabaseConfigured()) { setHistoryError("Connect Supabase to view your support history."); setLoadingRequests(false); return; }
      try {
      const supabase = createSupabaseClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) { if (!cancelled) setRequests([]); return; }
      const { data, error: requestError } = await supabase.from("support_requests").select("id,course_id,subject,message,status,created_at").eq("student_id", auth.user.id).order("created_at", { ascending: false });
      if (requestError) throw requestError;
      const rows = (data ?? []) as StudentSupportRequest[];
      const courseIds = [...new Set(rows.map((row) => row.course_id))];
      const { data: courseRows, error: courseError } = courseIds.length ? await supabase.from("courses").select("id,title").in("id", courseIds) : { data: [], error: null };
      if (courseError) throw courseError;
      const names = new Map((courseRows ?? []).map((row) => [row.id, row.title]));
      if (!cancelled) setRequests(rows.map((row) => ({ ...row, courseTitle: names.get(row.course_id) ?? "Course" })));
      } catch (loadError) {
        if (!cancelled) { setHistoryError(loadError instanceof Error ? loadError.message : "We couldn't load your support history."); setRequests([]); }
      } finally { if (!cancelled) setLoadingRequests(false); }
    }
    void loadRequests(); return () => { cancelled = true; };
  }, [retryHistory]);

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
    try {
      const supabase = createSupabaseClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) { setError("Sign in to send a course support request."); return; }
      const { error: insertError } = await supabase.from("support_requests").insert({
        student_id: auth.user.id,
        course_id: course.id,
        teacher_id: course.teacherId,
        subject,
        message,
      });
      if (insertError) throw insertError;
      setSent(true);
      const { data: saved, error: refreshError } = await supabase.from("support_requests").select("id,course_id,subject,message,status,created_at").eq("student_id", auth.user.id).order("created_at", { ascending: false });
      if (refreshError) { setHistoryError(refreshError.message); return; }
      setRequests((saved ?? []) as StudentSupportRequest[]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We couldn't send your support request.");
    } finally { setBusy(false); }
  }

  return <section className="subpage"><div className="eyebrow"><LifeBuoy size={14} /> WE’RE HERE TO HELP</div><div className="subpage-heading"><div><h1>Course support</h1><p>Questions go to the teacher responsible for that course.</p></div></div><div className="support-layout"><div className="support-card"><h2>Send a course question</h2><p>Choose a course so your message reaches the right teacher.</p>{sent ? <div className="success-message"><Check size={18} /> Your request was sent and linked to its course.</div> : <form onSubmit={submit}><label>Course<select required value={courseId} onChange={(event) => setCourseId(event.target.value)}><option value="" disabled>Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label><label>Subject<input required maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What do you need help with?" /></label><label>Message<textarea required maxLength={4000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Share a few details so your teacher can help..." /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy || courses.length === 0}>{busy ? "Sending…" : "Send request"} <ArrowRight size={15} /></button>{courses.length === 0 && <p className="support-empty">Enroll in a course before contacting its teacher.</p>}</form>}</div><div className="support-aside"><span className="support-illustration"><LifeBuoy size={30} /></span><h3>Help from your teacher</h3><p>Each request stays connected to its course, so your teacher has the context they need.</p></div></div><section className="support-history"><div className="support-history-heading"><span className="support-history-icon"><MessageCircle size={19} /></span><div><h2>Your requests</h2><p>Track questions you’ve sent to your course teachers.</p></div></div>
    {loadingRequests && <p role="status">Loading your requests…</p>}{historyError && <p className="form-error" role="alert">{historyError} <button type="button" className="text-link" onClick={() => setRetryHistory((count) => count + 1)}>Retry</button></p>}
    <div className="support-request-list">{requests.map((request) => <article className="support-request-card" key={request.id}><div className="support-request-heading"><div><span className="support-request-course"><BookOpen size={13} /> {request.courseTitle ?? courses.find((course) => course.id === request.course_id)?.title ?? "Course"}</span><h3>{request.subject}</h3></div><span className={`support-request-status ${request.status === "resolved" || request.status === "closed" ? "is-resolved" : ""}`}>{request.status.replace("_", " ")}</span></div><p>{request.message}</p><small><Clock3 size={13} /> {new Date(request.created_at).toLocaleString()}</small></article>)}</div>
    {!loadingRequests && !historyError && !requests.length && <div className="support-history-empty"><MessageCircle size={20} /><p>Your submitted questions and their status will appear here.</p></div>}</section></section>;
}

function CourseModal({ course, hasExistingAccess, onPurchased, onClose, onOpenCourse }: { course: Course; hasExistingAccess: boolean; onPurchased: () => void; onClose: () => void; onOpenCourse: () => void }) {
  const router = useRouter();
  const [sessions, setSessions] = useState<Array<{ id: string; title: string; starts_at: string; session_price: number }>>([]);
  const [selectedSession, setSelectedSession] = useState("");
  const [purchaseType, setPurchaseType] = useState<"course" | "lecture" | "live_session">("course");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [hasAccess, setHasAccess] = useState(hasExistingAccess);
  const [courseEnrolled, setCourseEnrolled] = useState(false);
  const [accessResolved, setAccessResolved] = useState(() => !isSupabaseConfigured());
  const [lectures, setLectures] = useState<Array<{ id: string; title: string; sequence_number: number; price: number }>>([]);
  const [ownedLectureIds, setOwnedLectureIds] = useState<string[]>([]);
  const [selectedLecture, setSelectedLecture] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseClient();
    void Promise.resolve().then(async () => {
      const { data: sessionRows } = course.deliveryType === "live_only"
        ? await supabase.from("live_sessions").select("id,title,starts_at,session_price").eq("course_id", course.id).eq("status", "scheduled").order("starts_at")
        : { data: [] };
      const upcoming = (sessionRows ?? []).filter((session) => new Date(session.starts_at).getTime() > Date.now());
      setSessions(upcoming);
      const { data: lectureRows } = course.deliveryType !== "live_only"
        ? await supabase.from("lectures").select("id,title,sequence_number,price").eq("course_id", course.id).eq("status", "published").order("sequence_number")
        : { data: [] };
      setLectures((lectureRows ?? []).map((row) => ({ ...row, price: Number(row.price) })));
      const params = new URLSearchParams(window.location.search);
      const requestedSession = params.get("checkoutSession");
      const sessionChoice = requestedSession && upcoming.some((session) => session.id === requestedSession) ? requestedSession : upcoming[0]?.id;
      if (sessionChoice) setSelectedSession(sessionChoice);
      if (params.get("checkoutType") === "live_session" && course.deliveryType === "live_only") setPurchaseType("live_session");
      const lectureChoice = params.get("checkoutLecture");
      if (lectureChoice && (lectureRows ?? []).some((lecture) => lecture.id === lectureChoice)) {
        setPurchaseType("lecture");
        setSelectedLecture(lectureChoice);
      } else if ((lectureRows ?? []).length) {
        setSelectedLecture((current) => current || (lectureRows ?? [])[0].id);
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: accessRows } = await supabase.from("entitlements").select("course_id,lecture_id,live_session_id").eq("student_id", user.id).is("revoked_at", null);
        const ownsCourse = (accessRows ?? []).some((row) => row.course_id === course.id);
        const ownedIds = (accessRows ?? []).map((row) => row.lecture_id).filter((id): id is string => Boolean(id && (lectureRows ?? []).some((lecture) => lecture.id === id)));
        const ownsSession = (accessRows ?? []).some((row) => upcoming.some((session) => session.id === row.live_session_id));
        setCourseEnrolled(ownsCourse);
        setOwnedLectureIds(ownedIds);
        if (ownsCourse || ownedIds.length || ownsSession) setHasAccess(true);
      }
      setAccessResolved(true);
    });
  }, [course.deliveryType, course.id]);

  async function purchase() {
    setError("");
    setNotice("");
    if (!isSupabaseConfigured()) { setError("The course catalog is not available right now."); return; }
    if (purchaseType === "lecture" && !selectedLecture) { setError("Choose a lecture first."); return; }
    const supabase = createSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      const returnTo = new URL(window.location.pathname, window.location.origin);
      returnTo.searchParams.set("checkoutCourse", course.id);
      returnTo.searchParams.set("checkoutType", purchaseType);
      if (purchaseType === "live_session" && selectedSession) returnTo.searchParams.set("checkoutSession", selectedSession);
      if (purchaseType === "lecture" && selectedLecture) returnTo.searchParams.set("checkoutLecture", selectedLecture);
      router.push("/login?next=" + encodeURIComponent(returnTo.pathname + returnTo.search));
      return;
    }
    if (!course.teacherId || !course.deliveryType) { setError("This course is not available for purchase right now."); return; }
    setBusy(true);
    const { data: purchaseData, error: purchaseError } = await supabase.rpc("create_simulated_purchase", {
      p_purchase_type: purchaseType,
      p_course_id: purchaseType === "course" ? course.id : null,
      p_lecture_id: purchaseType === "lecture" ? selectedLecture : null,
      p_live_session_id: purchaseType === "live_session" ? selectedSession : null,
    });
    if (purchaseError || !purchaseData) { setBusy(false); setError(purchaseError?.message ?? "Unable to start checkout."); return; }
    const { data: paidData, error: paymentError } = await supabase.rpc("simulate_payment", { p_purchase_id: purchaseData.id, p_succeeds: true });
    setBusy(false);
    if (paymentError) { setError(paymentError.message); return; }
    if (paidData?.payment_status !== "paid") { setError("The payment could not be completed. Try again."); return; }
    setNotice("Purchase complete. Your learning access is ready.");
    setHasAccess(true);
    if (purchaseType === "course") setCourseEnrolled(true);
    if (purchaseType === "lecture" && selectedLecture) setOwnedLectureIds((ids) => [...new Set([...ids, selectedLecture])]);
    onPurchased();
  }

  const liveOnly = course.deliveryType === "live_only";
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="course-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <button className="modal-close icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button>
      <div className={"modal-cover cover-" + course.color}><span className="cover-symbol">{course.subject.charAt(0)}</span></div>
      <span className="course-subject">{course.subject}</span><h2 id="modal-title">{course.title}</h2><p className="modal-teacher">Taught by {course.teacher}</p>
      <p className="modal-description">{liveOnly ? "Choose access to all scheduled sessions or select one session." : "Choose full course access to unlock every lecture, or purchase lectures individually."}</p>
      {courseEnrolled && !liveOnly && <div className="purchase-total"><span>Course access</span><strong>Enrolled · all lectures included</strong></div>}
      {liveOnly && accessResolved && !courseEnrolled && <div className="purchase-options">
        <label className={"purchase-option " + (purchaseType === "course" ? "purchase-option-selected" : "")}><input type="radio" name="purchase" checked={purchaseType === "course"} onChange={() => setPurchaseType("course")} /><span><strong>Full course</strong><small>Access all included sessions</small></span><b>EGP {(course.price ?? 0).toFixed(2)}</b></label>
        <label className={"purchase-option " + (purchaseType === "live_session" ? "purchase-option-selected" : "")}><input type="radio" name="purchase" checked={purchaseType === "live_session"} onChange={() => setPurchaseType("live_session")} /><span><strong>One session</strong><small>Choose a scheduled session</small></span></label>
        {purchaseType === "live_session" && <select aria-label="Upcoming session" required value={selectedSession} onChange={(event) => setSelectedSession(event.target.value)}><option value="">Choose a session</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.title} · {new Date(session.starts_at).toLocaleString()} · EGP {Number(session.session_price).toFixed(2)}</option>)}</select>}
      </div>}
      {!liveOnly && courseEnrolled && accessResolved && <div className="purchase-options"><div className="section-kicker">COURSE LECTURES</div>{lectures.map((lecture) => <div className="purchase-option" key={lecture.id}><span><strong>{lecture.sequence_number}. {lecture.title}</strong><small>Included with your course</small></span><b>Included</b></div>)}</div>}
      {!liveOnly && accessResolved && !courseEnrolled && <div className="purchase-options">
        <label className={"purchase-option " + (purchaseType === "course" ? "purchase-option-selected" : "")}><input type="radio" name="recorded-purchase" checked={purchaseType === "course"} onChange={() => setPurchaseType("course")} /><span><strong>Whole course</strong><small>All {lectures.length} published lectures</small></span><b>EGP {(course.price ?? 0).toFixed(2)}</b></label>
        <div className="section-kicker">CHOOSE AN INDIVIDUAL LECTURE</div>
        {lectures.map((lecture) => {
          const owned = ownedLectureIds.includes(lecture.id);
          return <label className={"purchase-option " + (purchaseType === "lecture" && selectedLecture === lecture.id ? "purchase-option-selected" : "")} key={lecture.id}>
            <input type="radio" name="recorded-purchase" checked={owned || (purchaseType === "lecture" && selectedLecture === lecture.id)} disabled={owned} onChange={() => { setPurchaseType("lecture"); setSelectedLecture(lecture.id); }} />
            <span><strong>{lecture.sequence_number}. {lecture.title}</strong><small>{owned ? "In your learning space" : "Single lecture access"}</small></span><b>{owned ? "Owned" : "EGP " + lecture.price.toFixed(2)}</b>
          </label>;
        })}
        {!lectures.length && <p className="calendar-empty">Published lectures will appear here when available.</p>}
      </div>}
      {liveOnly && courseEnrolled && accessResolved && <div className="purchase-total"><span>Course access</span><strong>Enrolled · all sessions included</strong></div>}
      {!accessResolved && <p className="calendar-empty">Checking your course access…</p>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="success-message" role="status"><Check size={16} />{notice}</p>}
      {hasAccess && <button className="secondary-button modal-action" onClick={onOpenCourse}>Open course <ArrowRight size={15} /></button>}
      {accessResolved && !courseEnrolled && <button className="primary-button modal-action" disabled={busy || (purchaseType === "live_session" && !selectedSession) || (purchaseType === "lecture" && (!selectedLecture || ownedLectureIds.includes(selectedLecture)))} onClick={() => void purchase()}>{busy ? "Processing…" : purchaseType === "course" ? "Buy full course" : purchaseType === "lecture" ? "Buy this lecture" : "Complete purchase"} <ArrowRight size={15} /></button>}
    </section>
  </div>;
}
