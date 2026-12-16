export const tableFeaturePaths = {
  profiles: "/api/v1/account/profile",
  courses: "/api/v1/courses/records",
  entitlements: "/api/v1/enrollments",
  lecture_assets: "/api/v1/course-resources",
  lectures: "/api/v1/learning/lectures",
  learning_progress: "/api/v1/learning/progress",
  live_session_links: "/api/v1/live-sessions/links",
  live_sessions: "/api/v1/live-sessions",
  notifications: "/api/v1/notifications",
  purchases: "/api/v1/payments/records",
  quiz_attempts: "/api/v1/quizzes/attempt-history",
  quiz_questions: "/api/v1/quizzes/questions",
  quizzes: "/api/v1/quizzes",
  reviews: "/api/v1/courses/reviews",
  student_profiles: "/api/v1/student/study-preferences",
  support_requests: "/api/v1/course-support/requests",
  teacher_profiles: "/api/v1/teachers/profile",
} as const;

export const functionFeaturePaths = {
  admin_list_accounts: "/api/v1/admin/accounts/search",
  admin_remove_review: "/api/v1/admin/reviews/remove",
  admin_moderate_course: "/api/v1/admin/courses/moderate",
  admin_set_account_status: "/api/v1/admin/accounts/status",
  auto_verify_teacher_application: "/api/v1/teachers/applications/auto-verify",
  create_simulated_purchase: "/api/v1/payments/purchases",
  lecture_deadline: "/api/v1/learning/lectures/deadline",
  mark_notification_read: "/api/v1/notifications/mark-read",
  record_lecture_progress: "/api/v1/learning/lectures/progress",
  request_teacher_payout: "/api/v1/teachers/payouts/request",
  review_teacher_application: "/api/v1/admin/teachers/applications/review",
  save_quiz_question: "/api/v1/teachers/quizzes/questions",
  report_course_review: "/api/v1/reviews/report",
  simulate_payment: "/api/v1/payments/complete",
  simulate_refund: "/api/v1/admin/payments/refund",
  submit_quiz_attempt: "/api/v1/quizzes/attempts",
  teacher_earnings_snapshot: "/api/v1/teachers/earnings/summary",
  update_teacher_bio: "/api/v1/teachers/profile/about",
} as const;

export function getFeatureApiPath(pathname: string): string | null {
  if (!pathname.startsWith("/rest/v1/")) return null;
  const [resource, resourceName] = pathname.slice("/rest/v1/".length).split("/");
  if (resource === "rpc" && resourceName) {
    return functionFeaturePaths[resourceName as keyof typeof functionFeaturePaths]
      ?? "/api/v1/rpc/" + encodeURIComponent(resourceName);
  }
  return tableFeaturePaths[resource as keyof typeof tableFeaturePaths]
    ?? "/api/v1/data/" + encodeURIComponent(resource);
}
