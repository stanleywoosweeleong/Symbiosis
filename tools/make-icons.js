// Draws the app icon once (SVG) and renders every size the app needs.
// Run: node tools/make-icons.js   (uses the Playwright Chromium already on this machine)
// File names carry the app's name so they never clash with other apps on the same site.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, '..', 'icons');

// The plant: seedling above ground, roots, a rhizobia nodule, a fungal thread, nutrient dots.
const PLANT = `
  <path d="M256 230V118" stroke="#2f7d2b" stroke-width="20" stroke-linecap="round"/>
  <path d="M254 176C222 140 178 134 150 146c18 34 62 50 104 30z" fill="#5cb84a"/>
  <path d="M258 150c30-40 76-50 106-40-14 36-58 58-106 40z" fill="#6fcf5c"/>
  <g stroke="#f4e2c6" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M256 236v196" stroke-width="22"/>
    <path d="M256 282Q214 316 168 380" stroke-width="17"/>
    <path d="M256 300Q312 318 350 374" stroke-width="17"/>
    <path d="M206 330Q178 326 146 336M256 384Q232 406 224 446M334 348Q362 344 390 356" stroke-width="11"/>
  </g>
  <path d="M350 374c22 10 34 30 56 34s34 22 40 40" stroke="#fffaf0" stroke-width="7" stroke-linecap="round" fill="none" opacity=".85"/>
  <circle cx="300" cy="318" r="26" fill="#ff8fb1" stroke="#c94f7a" stroke-width="5"/>
  <circle cx="146" cy="276" r="14" fill="#b57cff"/>
  <circle cx="392" cy="290" r="14" fill="#ff8a1f"/>
  <path d="M176 446c0-12 12-26 12-26s12 14 12 26a12 12 0 0 1-24 0z" fill="#3fb6f2"/>`;
const SUN = `<circle cx="404" cy="96" r="40" fill="#ffd23f"/>`;

// mode: 'any' (rounded corners, transparent outside), 'square' (full bleed, no transparency: Apple rounds it),
// 'mask' (full bleed, plant shrunk into the central safe zone so any mask shape keeps it whole)
function svg(mode) {
  const k = mode === 'mask' ? .78 : 1, ground = 256 + (226 - 256) * k;
  const art = `<rect width="512" height="512" fill="#5a3620"/>
    <rect width="512" height="${ground}" fill="#9fd6f2"/>
    <rect y="${ground - 6}" width="512" height="16" fill="#3f8f3a"/>
    <g transform="translate(256 256) scale(${k}) translate(-256 -256)">${mode === 'mask' ? '' : SUN}${PLANT}</g>`;
  const body = mode === 'any'
    ? `<defs><clipPath id="r"><rect width="512" height="512" rx="112"/></clipPath></defs><g clip-path="url(#r)">${art}</g>`
    : art;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${body}</svg>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'root-symbiosis-icon.svg'), svg('any'));
  const b = await chromium.launch(), pg = await b.newPage();
  const jobs = [
    ['root-symbiosis-icon-512.png', 'any', 512], ['root-symbiosis-icon-192.png', 'any', 192],
    ['root-symbiosis-icon-maskable-512.png', 'mask', 512], ['root-symbiosis-icon-maskable-192.png', 'mask', 192],
    ['root-symbiosis-apple-touch-icon.png', 'square', 180], ['root-symbiosis-favicon-64.png', 'any', 64]];
  for (const [name, mode, size] of jobs) {
    await pg.setViewportSize({ width: size, height: size });
    await pg.setContent(`<html><body style="margin:0;background:transparent">${svg(mode).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await pg.screenshot({ path: path.join(OUT, name), omitBackground: mode === 'any', clip: { x: 0, y: 0, width: size, height: size } });
    console.log('wrote', name);
  }
  await b.close();
})();
