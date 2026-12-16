export function notificationDestination(href: string | null): string | null {
  if (!href || !href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return null;
  try {
    const url = new URL(href, "https://ilearn.invalid");
    return url.origin === "https://ilearn.invalid" ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}
