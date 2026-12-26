// Creates .env.local from the running local Supabase. Does not overwrite an existing file.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

if (existsSync(".env.local") && !process.argv.includes("--force")) {
  console.log(".env.local already exists. To overwrite it, run: npm run db:env -- --force");
  process.exit(0);
}
let output;
try {
  output = execFileSync("npm", ["run", "-s", "db", "--", "status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
} catch {
  console.error("Local Supabase is not running. First run: npm run db:start");
  process.exit(1);
}
const status = Object.fromEntries([...output.matchAll(/^(\w+)="?(.*?)"?$/gm)].map((m) => [m[1], m[2]]));
writeFileSync(".env.local", `NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}
SUPABASE_SECRET_KEY=${status.SECRET_KEY}
SITE_URL=http://localhost:3200
PRICE_SOURCES=ceny-slovensko,lidl
CRON_SECRET=${randomBytes(32).toString("hex")}
DATABASE_URL=${status.DB_URL}
`);
console.log("Created .env.local");
