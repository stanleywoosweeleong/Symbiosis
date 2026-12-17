/* Simulation checks, added after an outside code review. The real index.html runs in jsdom with a
   small hook that lets the test reach the simulation's own variables. Not part of the app.
   Run: node tests/model.test.js */
var P = require('./page-harness');
var fails = 0, n = 0;
function check(name, ok, extra){ n++; if (!ok){ fails++; console.log('FAIL ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : '')); } }

var HOOK = 'preset(0);renderRuns();';
if (P.HTML.indexOf(HOOK) < 0){ console.log('FAIL the test hook is missing from index.html'); process.exit(1); }
var EXPOSE = 'window.__sim={get P(){return P},get S(){return S},get tick(){return tick},get lv(){return lv},get act(){return act},get runs(){return runs},' +
  'get routes(){return routes},get ff(){return ff},PRESETS,SDEF,DAYL,step:()=>step(),preset:i=>preset(i),loop:t=>loop(t),reset:()=>reset(),setRun:v=>{S.run=v},setSpeed:v=>{S.speed=v},sizesByDay:()=>sizesByDay(),' +
  'psW:()=>psW(),leafQ:()=>leafQ(),netPS:(I,w)=>netPS(I,w),ppfd:()=>ppfd(),suff:()=>suff(),get parts(){return parts},get days(){return days},get hist(){return hist},CAP,MIS,startMis:m=>startMis(m),panel:()=>panel(),' +
  'get pend(){return pend},get reduce(){return reduce},drainFF:()=>{while(ff>0){step();ff--}rebuild()},mission:()=>mission(),lostN:()=>lostN(),' +
  /* everything the model keeps: the plant's stores, every counter, the partners and the soil, particle by particle */
  'state:()=>{const r=v=>typeof v=="number"?+v.toFixed(9):v,o=x=>Object.keys(x).sort().map(k=>k+"="+r(x[k])).join(",");' +
  'return ["tick="+tick,o(P),o(routes),o(lv),"soil="+[soilN,soilA,soilP,soilK].join("/"),"pend="+pend.length,parts.map(p=>p.t+p.s+":"+r(p.x)+":"+r(p.y)).join(";")].join(" | ")}};';
/* requestAnimationFrame does nothing here, so the test drives the frames itself */
var NORAF = '<script>window.requestAnimationFrame=function(){return 0};window.cancelAnimationFrame=function(){};' +
  'HTMLCanvasElement.prototype.toDataURL=function(){return "data:image/jpeg;base64,AAAA"};</script>';
/* a phone set to reduce motion */
var REDUCED = '<script>window.matchMedia=function(q){return{matches:/reduced-motion: reduce/.test(q),media:q,addEventListener:function(){},removeEventListener:function(){},addListener:function(){},removeListener:function(){}}};</script>';
function open(store, reduced){
  var html = P.HTML.replace(HOOK, HOOK + EXPOSE).replace('<head>', '<head>' + NORAF + (reduced ? REDUCED : ''));
  var p = P.open({ html: html, store: Object.assign({ 'rsl-lang': 'en' }, store || {}) });
  p.M = p.w.__sim; return p;
}
function days(M, d){ for (var k = 0; k < d * M.DAYL; k++) M.step(); }

function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
(async function(){
var p = open(), M = p.M;
check('page opens without errors', !p.errs.length, p.errs.join(' | '));

/* 1. picking a scenario resets every setting, the plant type included */
var FOREST = M.PRESETS.findIndex(function(x){ return x[1].plant === 'shade'; });
check('Forest floor uses the shade plant', FOREST >= 0);
var bad = [];
for (var i = 0; i < M.PRESETS.length; i++){
  if (i === FOREST) continue;
  M.preset(FOREST); M.preset(i);
  var want = Object.assign({}, M.SDEF, M.PRESETS[i][1]);
  Object.keys(M.SDEF).forEach(function(k){ if (M.S[k] !== want[k]) bad.push(M.PRESETS[i][0] + ': ' + k + '=' + M.S[k]); });
}
check('from Forest floor, all 15 other scenarios start with their own settings (sun plant)', !bad.length, bad.join(' | '));

/* 2. the same scenario always grows the same way, and drawings never change it */
function grow(i, extra){ M.preset(i); for (var d = 0; d < 3; d++){ for (var k = 0; k < M.DAYL; k++){ M.step(); if (extra && k % 40 == 0) extra(); } } return M.P.bio; }
var a1 = grow(0), s1 = M.state(), a2 = grow(3), a3 = grow(0), s3 = M.state();
check('same scenario, same result', a1 === a3, a1 + ' vs ' + a3);
check('same scenario, same whole state (stores, uptake and fixation counters, sugar spent, soil pools, every particle)', s1 === s3);
var w = p.w;
var withDrawings = grow(0, function(){
  w.draw();
  ['hairStep','arbStep','nodStep','xsStep','tipStep','aggStep','ceStep'].forEach(function(f){ if (typeof w[f] === 'function') try { w[f](); } catch (e){} });
});
check('microscope and scene drawings do not change the result', withDrawings === a1 && M.state() === s1, withDrawings + ' vs ' + a1);

/* 3. speed is set by time, not by how often the screen redraws */
function ticksFor(hz, speed){
  M.preset(0); M.setRun(true); M.setSpeed(speed);
  var t0 = 100000;
  while (M.ff > 0) M.loop(t0 += 16); /* the scenario's quick first two days */
  var start = M.tick;
  for (var t = 1; t <= hz * 2; t++) M.loop(t0 + t * 1000 / hz); /* two seconds */
  return M.tick - start;
}
var t60 = ticksFor(60, 1), t120 = ticksFor(120, 1), t90 = ticksFor(90, 1), t30 = ticksFor(30, 3);
check('1x: about 120 steps in two seconds at 60 Hz', Math.abs(t60 - 120) <= 3, t60);
check('1x: the same at 120 Hz', Math.abs(t120 - t60) <= 3, t60 + ' vs ' + t120);
check('1x: the same at 90 Hz', Math.abs(t90 - t60) <= 3, t60 + ' vs ' + t90);
check('3x at 30 Hz is three times 1x', Math.abs(t30 - 3 * t60) <= 6, t30);
M.setSpeed(1);

/* 4. the science fixes */
M.preset(0); days(M, 3);
var paid = M.routes.Cpaid / M.routes.Cgross;
check('partners get about a fifth or less of the sugar the leaves make', paid > 0.05 && paid <= 0.25, (paid * 100).toFixed(1) + '%');
var DRY = M.PRESETS.findIndex(function(x){ return x[1].dry; }), LIVE = 0;
M.preset(DRY); days(M, 2); var dry = M.P.bio; M.preset(LIVE); days(M, 2); var live = M.P.bio;
check('Drought grows less than Living soil', dry < live - 5, dry.toFixed(1) + ' vs ' + live.toFixed(1));
var ROT = M.PRESETS.findIndex(function(x){ return x[1].path; });
M.preset(ROT); days(M, 3); var wetRot = M.lv.path;
M.preset(ROT); M.S.rain = 0.05; days(M, 3); var dryRot = M.lv.path;
check('root rot spreads less in dry soil', dryRot < wetRot - 0.2, dryRot.toFixed(2) + ' vs ' + wetRot.toFixed(2));
var CLAY = M.PRESETS.findIndex(function(x){ return x[1].tex === 'clay'; });
M.preset(CLAY); days(M, 3); var wet = M.P.bio; M.preset(LIVE); days(M, 3);
check('waterlogged roots grow less than in Living soil', wet < M.P.bio, wet.toFixed(1) + ' vs ' + M.P.bio.toFixed(1));

/* 4b. fertiliser enters the soil through the simulation, whatever the screen does */
function fertRun(drawEvery){
  M.preset(0); M.drainFF(); M.setRun(true);
  p.d.querySelector('#fertN').click(); p.d.querySelector('#fertP').click(); p.d.querySelector('#fertK').click();
  for (var k = 1; k <= M.DAYL; k++){ M.step(); if (drawEvery && k % drawEvery == 0) w.draw(); }
  return M.state();
}
var f1 = fertRun(1), f6 = fertRun(6), f0 = fertRun(0);
check('fertiliser: drawing every step, every 6 steps or never gives the same model state', f1 === f6 && f6 === f0);
check('fertiliser lands within a day', M.pend.length === 0 && M.routes.Pfun + M.routes.Proot > 0);
var rp = open(null, true);
check('reduced motion page opens without errors', rp.M.reduce === true && !rp.errs.length, rp.errs.join(' | '));
rp.M.preset(0); rp.M.drainFF(); rp.M.setRun(true);
rp.d.querySelector('#fertN').click(); rp.d.querySelector('#fertP').click(); rp.d.querySelector('#fertK').click();
for (var k = 1; k <= rp.M.DAYL; k++){ rp.M.step(); if (k % 3 == 0) rp.w.draw(); }
check('fertiliser: reduced motion gives the same model state as full motion', rp.M.state() === f1);

/* 4c. a dry plant does not grow */
M.preset(2); M.drainFF(); M.P.Wt = 0; var b0 = M.P.bio; M.step();
check('with no water left, the plant does not grow', M.P.bio <= b0, b0 + ' -> ' + M.P.bio);

/* 4d. Replant starts the scenario's own soil again (dry topsoil, poor potassium, extra fertiliser) */
var rbad = [];
for (var i = 0; i < M.PRESETS.length; i++){
  M.preset(i); M.drainFF(); var want3 = M.state();
  p.d.querySelector('#reset').click(); days(M, 3);
  if (M.state() !== want3) rbad.push(M.PRESETS[i][0]);
}
check('for all 16 scenarios, Replant grows exactly like picking the scenario', !rbad.length, rbad.join(', '));

/* 4e. a challenge starts after the scenario's quick first days, the same with or without motion */
p.d.querySelector('#mis [data-mi="leak"]').click();
var ca = { t0: M.act.t0, l0: M.act.l0, st: M.state() };
rp.d.querySelector('#mis [data-mi="leak"]').click();
check('nitrogen leak challenge: the same starting point with or without motion', rp.M.act.t0 === ca.t0 && rp.M.act.l0 === ca.l0 && rp.M.state() === ca.st, ca.t0 + '/' + rp.M.act.t0);
check('nitrogen leak challenge: nothing counted as lost before it starts', M.lostN() - M.act.l0 === 0 && M.ff === 0);
check('nitrogen leak challenge: a new seedling, with the clock stopped until the player is ready', M.tick === 0 && !M.S.run && /press Play/.test(p.d.querySelector('#mbanner').textContent));
/* 4f. the outcome is decided on the exact tick, not when the screen next updates */
for (var k = 0; k < 3 * M.DAYL; k++) M.step();
var lostAt3 = M.lostN() - M.act.l0;
for (var k = 0; k < M.DAYL; k++) M.step();
M.mission();
var msg = p.d.querySelector('#mbanner').textContent;
check('the challenge is judged at exactly three days, even if the banner updates later', !M.act && msg.indexOf(String(lostAt3) + ' ') >= 0, lostAt3 + ' :: ' + msg);
p.d.querySelector('#mis [data-mi="leak"]').click(); M.S.rain = 0.2;
for (var k = 0; k <= 3 * M.DAYL; k++) M.step();
M.mission();
check('the nitrogen leak can be plugged by draining the clay (less rain)', /complete/i.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);
rp.close(); M.setRun(false);

/* 5. challenges end when the scenario changes or the plant is replanted */
p.d.querySelector('#mis [data-mi="iron"]').click();
check('challenge starts', !!M.act && M.act.id === 'iron');
M.preset(0);
check('changing scenario stops the challenge', !M.act && /stopped/i.test(p.d.querySelector('#mbanner').textContent));
p.d.querySelector('#mis [data-mi="leak"]').click();
p.d.querySelector('#reset').click();
check('replanting stops the challenge', !M.act);
p.d.querySelector('#mis [data-mi="night"]').click();
for (var d = 0; d < 2 * M.DAYL; d++){ M.S.dn = !(d % 120 < 60 && d > 200); M.step(); }
check('turning day–night off partway through a day does not win "Survive the night"', !(M.act && M.act.won));
/* 5b. keyboard and pop-ups */
var kb = p.d.querySelectorAll('#okey button[data-show]');
check('picture key entries are buttons that work from the keyboard', kb.length === 5);
kb[1].click();
check('a key entry shows what that thing does', /fung/i.test(p.d.querySelector('#inspect h3').textContent), p.d.querySelector('#inspect h3').textContent);
p.d.querySelector('#scur').click();
check('a pop-up puts the bottom section bar behind it', p.d.querySelector('#bnav').inert === true);
p.d.querySelector('#scenX').click(); await sleep(100);
check('closing it gives the bar back', p.d.querySelector('#bnav').inert === false);
check('no errors so far', !p.errs.length, p.errs.join(' | '));
p.close();

/* 6. saved data of the wrong shape is ignored */
var junk = open({ 'rsl-mis': 'null', 'rsl-runs': JSON.stringify([
  { s: 0, b: 40, d: 3, l: 'light', img: 'data:image/jpeg;base64,AAAA" onerror="alert(1)' , c: [] },
  { s: 0, b: 40, d: 3, l: 'light', img: 'data:image/jpeg;base64,AAAA' },
  { s: 2, b: 'big', d: 3, l: 'light', img: 'data:image/jpeg;base64,AAAA', c: [] },
  { s: 1, b: 30, d: 4, l: 'water', img: 'data:image/jpeg;base64,AAAA', c: [['sun', 0.5]] }
]) });
check('wrong-shaped saved data: page opens without errors', !junk.errs.length, junk.errs.join(' | '));
check('only the well-formed saved run is kept', junk.M.runs.length === 1 && junk.M.runs[0].b === 30, JSON.stringify(junk.M.runs.map(function(r){ return r.b; })));
check('no saved text becomes page code', !junk.d.querySelector('#runl [onerror]'));
junk.d.querySelector('#mis [data-mi="grow"]').click();
check('challenges work after a null save', !junk.errs.length && !!junk.M.act, junk.errs.join(' | '));
junk.close();

/* 7. comparing runs: an older run gets no head start */
var c = open({ 'rsl-runs': JSON.stringify([
  { s: 1, b: 95, d: 20, l: 'full', img: 'data:image/jpeg;base64,AAAA', c: [], z: [20, 22, 24, 26, 28, 30, 90, 95] }
]) });
c.M.preset(0); days(c.M, 0); /* Living soil opens 1 day in; let it reach day 3 */
for (var k = 0; k < 2 * c.M.DAYL; k++) c.M.step();
c.w.nowRun();
var best = c.d.querySelector('#runl .best .rbest');
check('the frame goes to the run that was bigger at the same age', !!best && c.d.querySelector('#runl li.best').id === 'rnow', best ? best.textContent : 'no frame');
check('the frame says at which age they were compared', !!best && /after \d+ days?/.test(best.textContent), best ? best.textContent : '');
c.close();


p = open(); M = p.M;
/* 8. third review: a store never passes its limit, counting what is already on its way up */
var over = [];
for (var i = 0; i < M.PRESETS.length; i++){
  M.preset(i);
  for (var k = 0; k < 8 * M.DAYL; k++){
    M.step();
    var inT = { N: 0, P: 0, K: 0, W: 0 };
    M.parts.forEach(function(q){ if (q.s == 1 && !q.cmn && q.t != 'S') inT[q.t == 'A' ? 'N' : q.t]++; });
    var st = { N: M.P.N + inT.N, P: M.P.Ph + inT.P, K: M.P.K + inT.K, W: M.P.Wt + inT.W };
    Object.keys(st).forEach(function(t){ if (st[t] > M.CAP[t] + 1e-9) over.push(M.PRESETS[i][0] + ' ' + t + ' ' + st[t].toFixed(2)); });
    if (over.length) break;
  }
  if (over.length) break;
}
check('in all 16 scenarios over 8 days, each store plus what is on its way stays within its limit', !over.length, over.slice(0, 3).join(' | '));

/* 9. the light chart, the plant and the panel use the same sugar sums */
var OL = M.PRESETS.findIndex(function(x){ return /Over-limed/.test(x[0]); });
M.preset(OL); days(M, 2);
check('over-limed soil has pale leaves by day 3', M.leafQ() < .9, M.leafQ());
var lo = 0, hi = 2000, wv = M.suff().w;
for (var it = 0; it < 40; it++){ var mid = (lo + hi) / 2; M.S.sun = Math.sqrt(mid / 2000); if (M.netPS(M.ppfd(), M.psW()) < 0) lo = mid; else hi = mid; }
M.S.sun = Math.sqrt(lo * .97 / 2000); M.S.dn = false;
var Iw = M.ppfd();
check('at this light, water alone would give a gain but pale leaves give a loss', M.netPS(Iw, wv) > 0 && M.netPS(Iw, M.psW()) < 0);
M.step();
check('the plant itself makes a net loss here', M.P.net < 0, M.P.net);
['clientWidth', 'clientHeight'].forEach(function(k, j){ Object.defineProperty(p.d.querySelector('#lrc'), k, { configurable: true, value: j ? 260 : 340 }); });
M.panel();
check('the light chart reports the same net loss', /net loss/.test(p.d.querySelector('#ppfd').textContent), p.d.querySelector('#ppfd').textContent);
check('and names pale leaves as the reason', /Pale leaves/.test(p.d.querySelector('#ppfd').textContent));

/* 10. run comparison keeps one size a day for 60 days, beyond the chart's 30 */
M.preset(0); days(M, 39);
var z = M.sizesByDay();
check('after 40 days the comparison has 40 daily sizes, none missing', z.length === 40 && z.every(function(v){ return typeof v === 'number'; }), z.length + ' ' + z.filter(function(v){ return v == null; }).length);
check('the chart history still keeps 30 days', M.hist.length === 240, M.hist.length);
check('the latest daily size matches the chart at that moment', z[39] === Math.round(M.hist[M.hist.length - 1 - (M.tick % M.DAYL) / 60 | 0][0]), z[39]);

/* 11. fertiliser is never dropped without a word */
M.preset(0);
while (M.parts.length < 1480) M.parts.push({ t: 'K', x: 400, y: 600, s: 0 });
var before = M.parts.length + M.pend.length;
p.d.querySelector('#fertN').click();
check('a fertiliser button that would overfill the soil adds nothing', M.parts.length + M.pend.length === before, (M.parts.length + M.pend.length) + ' vs ' + before);
check('and says the soil is full', /already holds all the fertiliser/.test(p.d.querySelector('#msg').textContent), p.d.querySelector('#msg').textContent);
M.preset(0);
var pb = M.pend.length; p.d.querySelector('#fertP').click(); var added = M.pend.length - pb, p0 = M.parts.length;
for (var k = 0; k < 80; k++) M.step();
check('otherwise every granule that falls lands', added === 30 && M.pend.length === 0, added + ' ' + M.pend.length);

/* 12. root rot: only the microbes may change */
var ROT = M.MIS.find(function(m){ return m.id == 'rot'; });
M.startMis(ROT); M.S.rain = .1; M.step(); M.mission();
check('lowering the rain ends the root rot challenge', !M.act && /only the microbes may change/.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);
M.startMis(ROT); M.S.bact = true; M.S.myco = true;
for (var k = 0; k < 4 * M.DAYL && M.act && !M.act.res; k++) M.step();
M.mission();
check('switching on friendly microbes alone wins it', /Challenge complete/.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);

/* 13. if the 3D view cannot load, the 2D view comes back with the reason showing */
var ap = p.d.head.appendChild.bind(p.d.head);
p.d.head.appendChild = function(el){ if (el.tagName == 'SCRIPT' && /three/.test(el.src)){ setTimeout(function(){ el.onerror(new Error('blocked')); }, 0); return el; } return ap(el); };
p.d.querySelector('#m3d').click();
await sleep(30);
check('a failed 3D load shows the 2D view with its message', !p.d.querySelector('#mcv').hidden && /could not load/.test(p.d.querySelector('#m3msg').textContent), p.d.querySelector('#m3msg').textContent);
console.log((n - fails) + '/' + n + ' checks passed');
process.exit(fails ? 1 : 0);
})().catch(function(e){ console.log('FAIL crashed: ' + (e && e.stack || e)); process.exit(1); });
