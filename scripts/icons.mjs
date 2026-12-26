// Vygeneruje ikony appky z jedného SVG: node scripts/icons.mjs
import { mkdirSync } from "node:fs";
import sharp from "sharp";

/** Miska s troma stĺpcami pary = tri jedlá dňa. `scale` necháva okraj pre orezanie ikon. */
const svg = (scale, radius) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
<rect width="24" height="24" rx="${radius}" fill="#8e1753"/>
<g transform="translate(12 12) scale(${scale}) translate(-12 -11.500)">
<path d="M3.500 11h17a8.500 8.500 0 0 1-17 0Z" fill="#fff"/><rect x="8.500" y="19" width="7" height="1.600" rx=".8" fill="#fff"/>
<g fill="none" stroke="#e5ab1a" stroke-width="1.700" stroke-linecap="round"><path d="M8 8.500V6.500M12 8.500V3.500M16 8.500V5.500"/></g></g></svg>`;
mkdirSync("public/ikony", { recursive: true });
const png = (file, size, scale, radius) => sharp(Buffer.from(svg(scale, radius)), { density: 1200 }).resize(size, size).png().toFile(file);
await Promise.all([
  png("public/ikony/192.png", 192, 0.78, 5), png("public/ikony/512.png", 512, 0.78, 5),
  png("public/ikony/512-maskable.png", 512, 0.6, 0), png("src/app/apple-icon.png", 180, 0.72, 0), png("src/app/icon.png", 64, 0.85, 5),
]);
