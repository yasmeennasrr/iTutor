export const VIDEO_COMPLETION_THRESHOLD = 0.75;

const HOUR_MS = 60 * 60 * 1000;

export function isVideoComplete(watchedSeconds: number, durationSeconds: number) {
  return (
    Number.isFinite(watchedSeconds) &&
    Number.isFinite(durationSeconds) &&
    durationSeconds > 0 &&
    watchedSeconds >= Math.ceil(durationSeconds * VIDEO_COMPLETION_THRESHOLD)
  );
}

export function getLectureDeadline(input: {
  publishedAt: Date;
  subscriptionAt: Date;
  normalWindowHours: number;
  courseEndsAt: Date;
}) {
  const { publishedAt, subscriptionAt, normalWindowHours, courseEndsAt } = input;
  if (normalWindowHours <= 0) throw new RangeError("Completion window must be positive.");

  const publishedMs = publishedAt.getTime();
  const subscriptionMs = subscriptionAt.getTime();
  const courseEndMs = courseEndsAt.getTime();
  if (![publishedMs, subscriptionMs, courseEndMs].every(Number.isFinite)) {
    throw new RangeError("Deadline dates must be valid.");
  }

  const elapsedBeforeSubscription = Math.max(0, subscriptionMs - publishedMs);
  const catchUpPeriod = normalWindowHours * HOUR_MS + elapsedBeforeSubscription;
  const calculatedDeadline = publishedMs + catchUpPeriod;
  return new Date(Math.min(calculatedDeadline, courseEndMs));
}

export function getMaximumQuizAttempts(retakesAllowed: number) {
  if (!Number.isInteger(retakesAllowed) || retakesAllowed < 0) {
    throw new RangeError("Retakes allowed must be a non-negative integer.");
  }
  return retakesAllowed + 1;
}

export function canAttemptQuiz(attemptsUsed: number, retakesAllowed: number) {
  return attemptsUsed < getMaximumQuizAttempts(retakesAllowed);
}

export function canAccessPrerequisiteContent(hasPassed: boolean) {
  return hasPassed;
}

export type DeliveryType = "recorded" | "live_only" | "hybrid";
export type PurchaseOption = "course" | "lecture" | "live_session";

export function getPurchaseOptions(deliveryType: DeliveryType): PurchaseOption[] {
  return deliveryType === "live_only"
    ? ["course", "live_session"]
    : ["course", "lecture"];
}

export function hasCourseEntitlement(entitlements: Array<{ courseId: string | null }>, courseId: string) {
  return entitlements.some((entitlement) => entitlement.courseId === courseId);
}

export function canAccessLiveSession(input: {
  courseId: string;
  sessionId: string;
  courseEntitlements: Array<{ courseId: string | null }>;
  sessionEntitlements: Array<{ liveSessionId: string | null }>;
}) {
  return (
    hasCourseEntitlement(input.courseEntitlements, input.courseId) ||
    input.sessionEntitlements.some((entitlement) => entitlement.liveSessionId === input.sessionId)
  );
}


