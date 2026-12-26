// Downloads missing photos from content/photos.json and crops them: npm run content:photos
// To regenerate a photo, first delete it from public/meals.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import sharp from "sharp";

/** On a 429 response, waits as long as the server asks and tries again. */
async function download(url, attempt = 1) {
  const response = await fetch(url, { headers: { "User-Agent": "open-licence-image-download/1.0" }, signal: AbortSignal.timeout(60_000) });
  if (response.status !== 429 || attempt === 5) return response;
  const seconds = (Number(response.headers.get("retry-after")) || 0) + attempt * 5;
  console.log(`The server asks us to slow down, waiting ${seconds} s.`);
  await wait(seconds * 1000);
  return download(url, attempt + 1);
}

mkdirSync("public/meals", { recursive: true });
let failed = 0;
for (const { mealId, file, crop } of JSON.parse(readFileSync("content/photos.json", "utf8"))) {
  const target = `public/meals/${mealId}.webp`;
  if (existsSync(target)) continue;
  const response = await download(file);
  if (response.ok) {
    await sharp(Buffer.from(await response.arrayBuffer())).rotate().resize(960, 600, { fit: "cover", position: crop }).webp({ quality: 76 }).toFile(target);
    console.log(target);
  } else {
    failed++;
    console.error(`${mealId}: the server responded with ${response.status}`);
  }
  await wait(1000);
}
if (failed > 0) {
  console.error(`Failed to download: ${failed}. Try again in a while; finished ones are skipped.`);
  process.exitCode = 1;
}
