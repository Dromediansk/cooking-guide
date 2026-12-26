// Stiahne chýbajúce fotky z content/photos.json a oreže ich: npm run content:photos
// Fotku, ktorú chceš vyrobiť nanovo, najprv zmaž z public/jedla.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import sharp from "sharp";

/** Pri odpovedi 429 počká, koľko si server vyžiada, a skúsi to znova. */
async function download(url, attempt = 1) {
  const response = await fetch(url, { headers: { "User-Agent": "open-licence-image-download/1.0" }, signal: AbortSignal.timeout(60_000) });
  if (response.status !== 429 || attempt === 5) return response;
  const seconds = (Number(response.headers.get("retry-after")) || 0) + attempt * 5;
  console.log(`Server žiada spomaliť, čakám ${seconds} s.`);
  await wait(seconds * 1000);
  return download(url, attempt + 1);
}

mkdirSync("public/jedla", { recursive: true });
let failed = 0;
for (const { mealId, file, crop } of JSON.parse(readFileSync("content/photos.json", "utf8"))) {
  const target = `public/jedla/${mealId}.webp`;
  if (existsSync(target)) continue;
  const response = await download(file);
  if (response.ok) {
    await sharp(Buffer.from(await response.arrayBuffer())).rotate().resize(960, 600, { fit: "cover", position: crop }).webp({ quality: 76 }).toFile(target);
    console.log(target);
  } else {
    failed++;
    console.error(`${mealId}: server odpovedal ${response.status}`);
  }
  await wait(1000);
}
if (failed > 0) {
  console.error(`Nestiahlo sa: ${failed}. Skús to o chvíľu znova, hotové sa preskočia.`);
  process.exitCode = 1;
}
