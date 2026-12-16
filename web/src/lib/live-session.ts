export function getSafeMeetingUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !/\.(test|invalid|localhost|example)$/i.test(url.hostname) ? url.href : undefined;
  } catch { return undefined; }
}

export function meetingLinkLabel(value: string): string {
  try { return new URL(value).hostname === "meet.google.com" ? "Google Meet" : "Join meeting"; }
  catch { return "Join meeting"; }
}

export function isSessionFinished(endsAt: string, status: string, now: number): boolean {
  return status === "completed" || status === "cancelled" || new Date(endsAt).getTime() <= now;
}

export function isGoogleMeetUrl(value: string): boolean {
  const safe = getSafeMeetingUrl(value.trim());
  if (!safe) return false;
  const url = new URL(safe);
  return url.hostname === "meet.google.com" && /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i.test(url.pathname);
}
