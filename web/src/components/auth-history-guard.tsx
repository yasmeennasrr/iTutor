"use client";

import { useEffect } from "react";

export default function AuthHistoryGuard() {
  useEffect(() => {
    const isProtectedPage = () => {
      const path = window.location.pathname;
      return path === "/" || path === "/student/dashboard" || path.startsWith("/student/") || path === "/admin" || path.startsWith("/admin/")
        || path === "/teacher" || path.startsWith("/teacher/");
    };
    const hideCachedAccountPage = (event: PageTransitionEvent) => {
      if (event.persisted && isProtectedPage()) document.documentElement.style.visibility = "hidden";
    };
    const revalidateCachedAccountPage = (event: PageTransitionEvent) => {
      if (event.persisted && isProtectedPage()) window.location.reload();
    };

    window.addEventListener("pagehide", hideCachedAccountPage);
    window.addEventListener("pageshow", revalidateCachedAccountPage);
    return () => {
      window.removeEventListener("pagehide", hideCachedAccountPage);
      window.removeEventListener("pageshow", revalidateCachedAccountPage);
    };
  }, []);

  return null;
}
