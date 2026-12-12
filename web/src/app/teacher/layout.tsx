"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BookOpenCheck, ChartNoAxesCombined, CircleDollarSign, GraduationCap, LayoutDashboard, CalendarDays, UserRound, UsersRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const sections = [
  { label: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
  { label: "My Courses", href: "/teacher/courses", icon: BookOpenCheck },
  { label: "Create Course", href: "/teacher/courses", icon: GraduationCap },
  { label: "Support", href: "/teacher/courses", icon: UsersRound },
  { label: "Earnings", href: "/teacher/earnings", icon: CircleDollarSign },
  { label: "Analytics", href: "/teacher/analytics", icon: ChartNoAxesCombined },
  { label: "Live Sessions", href: "/teacher/sessions", icon: CalendarDays },
  { label: "Profile", href: "/teacher/profile", icon: UserRound },
];

export default function TeacherLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (pathname === "/teacher/apply" || !isSupabaseConfigured()) return;
    let cancelled = false;
    void (async () => {
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) return;
      const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (profile?.role !== "teacher") return;
      const { data: teacher } = await db.from("teacher_profiles").select("verification_status").eq("user_id", user.id).maybeSingle();
      if (!cancelled && teacher?.verification_status !== "verified") router.replace("/teacher/apply");
    })();
    return () => { cancelled = true; };
  }, [pathname, router]);
  if (pathname === "/teacher/apply") return children;
  return <div className="teacher-workspace-layout">
    <aside className="teacher-sidebar">
      <Link className="brand teacher-brand" href="/teacher/dashboard"><span className="brand-mark"><GraduationCap size={21} /></span><span>iLearn<span className="brand-dot">.</span></span></Link>
      <span className="teacher-nav-caption">TEACHER WORKSPACE</span>
      <nav className="teacher-side-nav" aria-label="Teacher workspace">
        {sections.map(({ label, href, icon: Icon }) => {
          const active = href === "/teacher/courses"
            ? pathname === href && label === "My Courses"
            : pathname === href || (href !== "/teacher/dashboard" && pathname.startsWith(`${href}/`));
          return <Link key={label} className={`teacher-side-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined} href={href}><Icon size={16} />{label}</Link>;
        })}
      </nav>
      <div className="teacher-sidebar-bottom"><div className="teacher-verified-note"><span>✓</span><div><strong>Teacher workspace</strong><small>Your account tools</small></div></div><Link className="teacher-profile-shortcut" href="/teacher/profile"><span className="teacher-avatar">T</span><span><strong>Teacher profile</strong><small>View accreditation</small></span></Link></div>
    </aside>
    <div className="teacher-workspace-main"><header className="teacher-workspace-topbar"><nav aria-label="Site navigation"><Link href="/teacher/courses">Courses</Link><Link href="/teacher/profile">Teachers</Link><Link href="/teacher/courses">Curricula</Link></nav><span className="teacher-workspace-actions"><span className="teacher-notification-dot" aria-hidden="true" /><Link href="/teacher/profile" aria-label="Teacher profile" className="teacher-avatar">T</Link></span></header>{children}</div>
  </div>;
}
