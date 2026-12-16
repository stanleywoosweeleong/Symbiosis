// Draws the app icon once (SVG) and renders every size the app needs.
// Run: node tools/make-icons.js   (uses the Playwright Chromium already on this machine)
// File names carry the app's name so they never clash with other apps on the same site.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, '..', 'icons');

// The trade at the heart of the app: a seedling above ground; below, its roots sit in a warm glow
// (the rhizosphere) and glowing fungal threads reach out and loop back to them. Along the threads come the
// app's own nutrient shapes (violet diamond N, orange circle P, red triangle K, blue drop water); golden
// sugar runs down the root; a pink nodule holds the rhizobia.
const DEFS = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6ee"/><stop offset="1" stop-color="#e4f4e2"/></linearGradient>
  <linearGradient id="soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e4124"/><stop offset="1" stop-color="#2a170b"/></linearGradient>
  <radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#c98a4b" stop-opacity=".55"/><stop offset="1" stop-color="#c98a4b" stop-opacity="0"/></radialGradient>
  <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c4"/><stop offset=".55" stop-color="#ffd84a"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>
  <linearGradient id="leafL" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fae43"/><stop offset="1" stop-color="#9ee07c"/></linearGradient>
  <linearGradient id="leafR" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3f9a3a"/><stop offset="1" stop-color="#a7e884"/></linearGradient>
  <linearGradient id="root" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbeed8"/><stop offset="1" stop-color="#e2c296"/></linearGradient>
  <radialGradient id="nod" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#ffd0df"/><stop offset=".6" stop-color="#ff86ab"/><stop offset="1" stop-color="#d2557f"/></radialGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#1a0d05" flood-opacity=".35"/></filter>
</defs>`;
const GROUND = 'M0 250Q256 196 512 250V512H0Z';
const SUN = `<circle cx="402" cy="98" r="66" fill="url(#sun)"/><circle cx="402" cy="98" r="30" fill="#ffe16a"/>`;
const PLANT = `
  <ellipse cx="256" cy="340" rx="170" ry="140" fill="url(#halo)"/>
  <g fill="#1d0f06" opacity=".35"><circle cx="70" cy="290" r="6"/><circle cx="452" cy="300" r="5"/><circle cx="120" cy="486" r="7"/><circle cx="400" cy="492" r="6"/><circle cx="330" cy="470" r="4"/></g>
  <g stroke="#d4fff0" stroke-width="5" stroke-linecap="round" fill="none" filter="url(#glow)" opacity=".95">
    <path d="M168 380C128 398 96 430 50 448"/><path d="M168 380C176 424 214 446 254 452"/>
    <path d="M348 392C390 410 424 446 470 456"/><path d="M348 392C328 430 292 450 254 452"/>
    <path d="M348 392C392 370 430 352 476 330"/><path d="M146 324C110 318 80 330 42 318"/>
    <path d="M96 432C92 456 98 476 112 496"/><path d="M418 434C430 458 426 478 410 498"/>
  </g>
  <g fill="#effff8" filter="url(#glow)"><circle cx="96" cy="432" r="5"/><circle cx="418" cy="434" r="5"/><circle cx="254" cy="452" r="6"/><circle cx="430" cy="350" r="4"/></g>
  <g stroke="url(#root)" stroke-linecap="round" stroke-linejoin="round" fill="none" filter="url(#soft)">
    <path d="M256 232C252 300 262 370 254 452" stroke-width="20"/>
    <path d="M255 284C222 298 192 328 168 380" stroke-width="13"/>
    <path d="M258 306C298 318 326 346 348 392" stroke-width="13"/>
    <path d="M204 318C186 326 166 328 146 324M300 330C316 326 330 328 344 334M256 392C240 404 232 420 230 438" stroke-width="7"/>
  </g>
  <circle cx="312" cy="330" r="19" fill="url(#nod)" stroke="#b9466e" stroke-width="3"/>
  <circle cx="306" cy="324" r="5" fill="#fff" opacity=".7"/>
  <g filter="url(#glow)">
    <rect x="248" y="262" width="14" height="14" rx="2" fill="#ffd23f" transform="rotate(8 255 269)"/>
    <rect x="249" y="360" width="13" height="13" rx="2" fill="#ffd23f" transform="rotate(-10 255 366)"/>
  </g>
  <path d="M112 418l15 17-15 17-15-17z" fill="#c69bff" stroke="#fff" stroke-width="2"/>
  <circle cx="426" cy="426" r="13" fill="#ff9a3c" stroke="#fff" stroke-width="2"/>
  <path d="M432 336l16 27h-32z" fill="#ff5c7a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
  <path d="M84 304c0-13 13-28 13-28s13 15 13 28a13 13 0 0 1-26 0z" fill="#58c4f5" stroke="#fff" stroke-width="2"/>
  <path d="M256 236V124" stroke="#2f7d2b" stroke-width="15" stroke-linecap="round"/>
  <path d="M252 164C222 120 166 112 130 134c22 44 82 60 122 30z" fill="url(#leafL)"/>
  <path d="M252 164C222 142 186 132 148 134" stroke="#2f7d2b" stroke-width="4" stroke-linecap="round" fill="none" opacity=".55"/>
  <path d="M260 142C290 92 352 76 392 98c-18 48-80 70-132 44z" fill="url(#leafR)"/>
  <path d="M260 142C298 118 340 104 378 100" stroke="#2f7d2b" stroke-width="4" stroke-linecap="round" fill="none" opacity=".55"/>`;

// mode: 'any' (rounded corners, transparent outside), 'square' (full bleed, no transparency: Apple rounds it),
// 'mask' (full bleed, plant shrunk into the central safe zone so any mask shape keeps it whole)
function svg(mode) {
  const k = mode === 'mask' ? .8 : 1;
  const art = `${DEFS}<rect width="512" height="512" fill="url(#sky)"/>
    <g transform="translate(256 256) scale(${k}) translate(-256 -256)">${SUN}</g>
    <path d="${GROUND}" fill="url(#soil)" transform="translate(0 ${(1 - k) * 40})"/>
    <path d="M0 250Q256 196 512 250" stroke="#4caf50" stroke-width="12" fill="none" transform="translate(0 ${(1 - k) * 40})"/>
    <g transform="translate(256 256) scale(${k}) translate(-256 -256)">${PLANT}</g>`;
  const body = mode === 'any'
    ? `<clipPath id="r"><rect width="512" height="512" rx="112"/></clipPath><g clip-path="url(#r)">${art}</g>`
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
