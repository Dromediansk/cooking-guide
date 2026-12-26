import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

const call = (authorization?: string) => GET(new Request("http://x.test/api/cron/prices", { headers: authorization ? { authorization } : {} }));
afterEach(() => vi.unstubAllEnvs());

it("nothing runs without the secret or with a wrong one", async () => {
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "tajne");
  expect((await call()).status).toBe(401);
  expect((await call("Bearer ine")).status).toBe(401);
});
it("ends with a clear message when the database key is missing", async () => {
  vi.stubEnv("CRON_SECRET", "tajne");
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  expect((await call("Bearer tajne")).status).toBe(503);
});
