/** Presmerovanie po prihlásení smie viesť len v rámci appky. */
export function safeNext(value: unknown, fallback = "/dnes"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "http://appka.invalid");
    // Zachytí aj „//zly.sk“ a „/\zly.sk“, ktoré prehliadač číta ako iný server.
    return url.origin === "http://appka.invalid" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
