// Makes the home-screen icons and the link-preview image from public/crest.jpg.
// Run again if the crest changes:  node scripts/make-icons.mjs
import sharp from "sharp";

const PURPLE = "#330066";
const GOLD = "#F7B910";
const crest = "public/crest.jpg";

async function roundCrest(size) {
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`);
  return sharp(crest).resize(size, size, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}

async function icon(size, file, { padding = 0.14 } = {}) {
  const inner = Math.round(size * (1 - padding * 2));
  const ring = Math.round(size * 0.025);
  const bg = Buffer.from(
    `<svg width="${size}" height="${size}"><rect width="100%" height="100%" fill="${PURPLE}"/>` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${inner / 2 + ring}" fill="${GOLD}"/></svg>`,
  );
  await sharp(bg)
    .composite([{ input: await roundCrest(inner), gravity: "center" }])
    .png()
    .toFile(file);
  console.log("made", file);
}

await icon(192, "public/icon-192.png");
await icon(512, "public/icon-512.png");
await icon(180, "src/app/apple-icon.png"); // iPhone "Add to Home Screen"

// Link preview (GroupMe, iMessage, Instagram DMs): 1200×630
const W = 1200;
const H = 630;
const card = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${PURPLE}"/>
  <rect x="0" y="${H - 14}" width="${W}" height="14" fill="${GOLD}"/>
  <text x="470" y="250" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="${GOLD}" letter-spacing="4">DELTA SIGMA PI · RUTGERS</text>
  <text x="466" y="340" font-family="Segoe UI, Arial, sans-serif" font-size="84" font-weight="800" fill="#ffffff">Rho Tau</text>
  <text x="468" y="410" font-family="Segoe UI, Arial, sans-serif" font-size="46" font-weight="600" fill="#d9ccea">Chapter Hub</text>
</svg>`);
await sharp(card)
  .composite([{ input: await roundCrest(320), left: 100, top: 155 }])
  .png()
  .toFile("src/app/opengraph-image.png");
console.log("made src/app/opengraph-image.png");
