/** A redirect after sign-in may only lead within the app. */
export function safeNext(value: unknown, fallback = "/today"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "http://app.invalid");
    // Also catches "//evil.sk" and "/\evil.sk", which a browser reads as another server.
    return url.origin === "http://app.invalid" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
