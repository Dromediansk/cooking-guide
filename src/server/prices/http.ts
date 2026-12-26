import { isAllowed } from "./robots";
import type { PriceSource, SourceContext } from "./types";

const AGENT = "JedalnicekBot";
const PAUSE_MS = 2000;
const TIMEOUT_MS = 30_000;

export interface HttpDeps {
  fetch: typeof fetch;
  sleep(ms: number): Promise<void>;
}
export const realHttp: HttpDeps = { fetch: (...args) => fetch(...args), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };

/**
 * One request at a time with a pause between them, and no retries.
 * Blocking (403, 429, connection reset) ends the source; the protection is never bypassed.
 */
export function politeGet(source: PriceSource, deps: HttpDeps, log: (m: string) => void): SourceContext["get"] {
  const robots = new Map<string, string>();
  let first = true;

  const request = async (url: string) => {
    if (!first) await deps.sleep(PAUSE_MS);
    first = false;
    return deps.fetch(url, { headers: { "User-Agent": `${AGENT}/0.1`, "Accept-Language": "sk" }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "follow" });
  };
  const robotsFor = async (origin: string) => {
    const known = robots.get(origin);
    if (known !== undefined) return known;
    let text: string;
    try {
      const response = await request(`${origin}/robots.txt`);
      // A missing file means there are no rules. A refusal is blocking.
      if (response.status >= 500 || [401, 403, 429].includes(response.status)) throw new Error(`HTTP ${response.status}`);
      text = response.ok ? await response.text() : "";
    } catch (error) {
      if (source.whenRobotsUnreadable === "stop") throw new Error(`robots.txt at ${origin} cannot be read, not downloading`, { cause: error });
      log(`robots.txt at ${origin} cannot be read, continuing as the brief requires`);
      text = "";
    }
    robots.set(origin, text);
    return text;
  };

  return async (url) => {
    const { origin, pathname, search } = new URL(url);
    if (!isAllowed(await robotsFor(origin), AGENT, pathname + search)) throw new Error(`robots.txt disallows ${pathname}`);
    const response = await request(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} at ${pathname}`);
    return response.text();
  };
}
