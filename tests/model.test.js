/* Simulation checks, added after an outside code review. The real index.html runs in jsdom with a
   small hook that lets the test reach the simulation's own variables. Not part of the app.
   Run: node tests/model.test.js */
var P = require('./page-harness');
var fails = 0, n = 0;
function check(name, ok, extra){ n++; if (!ok){ fails++; console.log('FAIL ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : '')); } }

var HOOK = 'preset(0);renderRuns();';
if (P.HTML.indexOf(HOOK) < 0){ console.log('FAIL the test hook is missing from index.html'); process.exit(1); }
var EXPOSE = 'window.__sim={get P(){return P},get S(){return S},get tick(){return tick},get lv(){return lv},get act(){return act},get runs(){return runs},' +
  'get routes(){return routes},get limA(){return limA},get omF(){return omF},saltC:()=>saltC(),get soilW(){return soilW},gc:()=>growthCalc(),get gLast(){return gLast},get ff(){return ff},PRESETS,SDEF,DAYL,step:()=>step(),preset:i=>preset(i),loop:t=>loop(t),reset:()=>reset(),setRun:v=>{S.run=v},setSpeed:v=>{S.speed=v},sizesByDay:()=>sizesByDay(),' +
  'psW:()=>psW(),leafQ:()=>leafQ(),netPS:(I,w)=>netPS(I,w),ppfd:()=>ppfd(),suff:()=>suff(),get parts(){return parts},get days(){return days},get hist(){return hist},CAP,MIS,startMis:m=>startMis(m),panel:()=>panel(),lossZones:(w)=>lossZones(PL(),w),get fertN(){return fertN},hookAddP:f=>{const o=addP;addP=(t,x,y)=>{const n=parts.length;o(t,x,y);f(parts.length===n+1)};return()=>{addP=o}},' +
  'bandCount:()=>{const c=new Array(NB).fill(0);for(const p of parts)if(p.t=="W"&&!p.s)c[bandOf(p.f||p.y)]++;return c},get wBand(){return wBand},rootSt:i=>rootSt(i),rootU:i=>rootU(i),get visN(){return visN},get visNod(){return visNod},nodes:()=>nodes,bandOf:y=>bandOf(y),SATL,lcurve:()=>lcurve(),okey:()=>okey(),' +
  'hookTP:f=>{const o=toPlant;toPlant=(p,path,src)=>{f(p,path,src);o(p,path,src)};return()=>{toPlant=o}},' +
  'runName:(i,c,r)=>runName(i,c,r),setPFix:v=>{pFix=v},dayF:()=>dayF(),wLocal:y=>wLocal(y),G,H,NB,fitPores:()=>fitPores(),maxNet:()=>maxNet(PL(),1),get pondW(){return pondW},get soilN(){return soilN},get soilA(){return soilA},get soilP(){return soilP},get soilK(){return soilK},refreshSoil:()=>refreshSoil(),sugarWhy:()=>sugarWhy(),drainV:()=>drainV(),TX:()=>TX(),PONDMAX,get pend(){return pend},wfps:()=>wfps(),wlF:()=>wlF(),burnF:()=>burnF(),saltF:()=>saltF(),get pFix(){return pFix},get reduce(){return reduce},drainFF:()=>{while(ff>0){step();ff--}rebuild()},mission:()=>mission(),lostN:()=>lostN(),limits:()=>limits(),grossPS:(I,w)=>grossPS(I,w,PL()),misStop:()=>misStop(),get done(){return done},runOK:x=>runOK(x),' +
  /* everything the model keeps: the plant's stores, every counter, the partners and the soil, particle by particle */
  'state:()=>{const r=v=>typeof v=="number"?+v.toFixed(9):v,o=x=>Object.keys(x).sort().map(k=>k+"="+r(x[k])).join(",");' +
  'return ["tick="+tick,o(P),o(routes),o(lv),"soil="+[soilN,soilA,soilP,soilK,soilW].join("/"),"soilW="+soilW,"pondW="+pondW,"omF="+r(omF),"pFix="+pFix,"crop="+S.crop,"limA="+o(limA),"pend="+JSON.stringify(pend),parts.map(p=>p.t+p.s+":"+r(p.x)+":"+r(p.y)+(p.f?":f"+r(p.f):"")).join(";")].join(" | ")}};';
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
check('partners get about a fifth or less of the sugar the leaves make', paid > 0.03 && paid <= 0.25, (paid * 100).toFixed(1) + '%');
var DRY = M.PRESETS.findIndex(function(x){ return x[1].dry; }), LIVE = 0;
// the subsoil still holds some water at first, so the gap opens as the plant uses it up
M.preset(DRY); M.drainFF(); days(M, 4); var dry = M.P.bio; M.preset(LIVE); M.drainFF(); days(M, 4); var live = M.P.bio;
check('Drought grows less than Living soil once the subsoil water runs low', dry < live - 5, dry.toFixed(1) + ' vs ' + live.toFixed(1));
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
for (var k = 0; k < 4 * M.DAYL; k++) M.step();
var lostAt3 = M.lostN() - M.act.l0;
for (var k = 0; k < M.DAYL; k++) M.step();
M.mission();
var msg = p.d.querySelector('#mbanner').textContent;
check('the challenge is judged at exactly four days, even if the banner updates later', !M.act && msg.indexOf(String(lostAt3) + ' ') >= 0, lostAt3 + ' :: ' + msg);
p.d.querySelector('#mis [data-mi="leak"]').click(); M.S.rain = 0.2;
for (var k = 0; k <= 4 * M.DAYL; k++) M.step();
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

/* 14. fourth review: a shade plant in strong light loses sugar to photoinhibition, and the app says so */
p = open(); M = p.M;
['clientWidth', 'clientHeight'].forEach(function(k, j){ Object.defineProperty(p.d.querySelector('#lrc'), k, { configurable: true, value: j ? 260 : 340 }); });
M.preset(FOREST); days(M, 1);
M.S.temp = 31; M.S.sun = 1; M.S.dn = false; M.S.rain = .5;
for (var k = 0; k < 40; k++) M.step();
check('shade plant at 31 °C in full sun has water and green leaves', M.suff().w > .95 && M.leafQ() > .95, M.suff().w + ' ' + M.leafQ());
check('and loses sugar', M.P.net < 0, M.P.net);
var LZ = M.lossZones(M.psW());
check('the chart finds two loss zones, dim and too bright', LZ.length === 2 && LZ[0][0] === 0 && LZ[1][1] >= 2000, JSON.stringify(LZ));
M.panel();
var msg = p.d.querySelector('#msg').textContent;
check('the message blames too much light, not thirst', /photoinhibition/.test(msg) && !/thirsty/.test(msg), msg);
check('the chart key names both compensation points', /below about [\d,]+ and above about [\d,]+/.test(p.d.querySelector('#lkey').textContent), p.d.querySelector('#lkey').textContent);

/* 15. rain and decay are never held back by how many particles are in the soil */
M.preset(3); M.S.rain = 1;
for (var k = 0; k < 1500; k++) M.parts.push({ t: 'K', x: 100 + (k % 700), y: 700, s: 0 });
var called = 0, kept = 0, unhook = M.hookAddP(function(ok){ called++; if (ok) kept++; });
days(M, 1);
unhook();
check('in soil crowded with fertiliser, every raindrop and every nutrient freed by decay arrives', called > 200 && kept === called, kept + ' of ' + called);

/* 16. the root rot challenge: no fertiliser, no day-night switch, and a broken rule beats a win on the same step */
p = open(); M = p.M;
ROT = M.MIS.find(function(m){ return m.id == 'rot'; });
M.startMis(ROT); M.step(); p.d.querySelector('#fertK').click(); M.step(); M.mission();
check('adding fertiliser ends the root rot challenge', !M.act && /Fertiliser was added/.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);
M.startMis(ROT); M.S.dn = !M.S.dn; M.step(); M.mission();
check('switching day and night ends it too', !M.act && /weather or the soil was changed/.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);
M.startMis(ROT); M.S.bact = true; M.S.myco = true;
for (var k = 0; k < M.DAYL + 5; k++) M.step();
M.lv.path = .1; M.S.rain = .1; M.step(); M.mission();
check('winning on the same step as lowering the rain counts as a loss', !/Challenge complete/.test(p.d.querySelector('#mbanner').textContent) && /weather or the soil/.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);

/* 17. the plant never grows past its maximum */
var overMax = 0;
for (var i = 0; i < M.PRESETS.length; i++){ M.preset(i); for (var k = 0; k < 8 * M.DAYL; k++){ var b0 = M.P.bio; M.step(); if (M.P.bio > b0 && M.P.bio > M.P.cap + 1e-9) overMax++; } }
check('in all 16 scenarios over 8 days, the plant never grows past its cap', overMax === 0, overMax);
M.preset(0); days(M, 8);
check('Living soil stops at exactly 100', M.P.bio === 100, M.P.bio);

/* 18. switching between 2D and 3D quickly: one download, and an old result never changes the view */
var held = [], ap2 = p.d.head.appendChild.bind(p.d.head);
p.d.head.appendChild = function(el){ if (el.tagName == 'SCRIPT' && /three/.test(el.src)){ held.push(el); return el; } return ap2(el); };
var b3 = p.d.querySelector('#m3d');
b3.click(); b3.click(); b3.click();
check('three quick taps start one download', held.length === 1, held.length);
b3.click(); /* back to 2D before the download ends */
held[0].onerror(new Error('blocked')); await sleep(20);
check('a download that fails after the switch back to 2D leaves no stale message', !p.d.querySelector('#mcv').hidden && p.d.querySelector('#m3msg').textContent === '', p.d.querySelector('#m3msg').textContent);
b3.click();
check('after a failed download, a new tap tries again', held.length === 2, held.length);
held[1].onerror(new Error('blocked')); await sleep(20);
check('and if that fails too, the 2D view says why', !p.d.querySelector('#mcv').hidden && /could not load/.test(p.d.querySelector('#m3msg').textContent));

/* 19. own sweep: the limit line names what really holds growth back, and light is never blamed while sugar piles up unused */
p = open(); M = p.M;
function limAfter(i, d){ M.preset(i); M.drainFF(); days(M, d); M.panel(); return M.limits().sort(function(a, b){ return a[1] - b[1]; })[0][0]; }
var byName = function(re){ return M.PRESETS.findIndex(function(x){ return re.test(x[0]); }); };
check('Downpour is held back by roots short of air', ['waterlogging', 'root damage'].indexOf(limAfter(byName(/^Downpour/), 5)) >= 0 && M.lv.anox > .2, M.lv.anox);
var dp = M.P.bio; limAfter(byName(/^Waterlogged clay/), 5);
check('loam drains better than clay, so Downpour grows more than Waterlogged clay', dp > M.P.bio + 3, dp + ' ' + M.P.bio);
check('Acid soil is held back by the acid', limAfter(byName(/^Acid soil/), 5) === 'acid soil');
check('Heatwave is held back by a sugar shortage', limAfter(byName(/^Heatwave/), 5) === 'sugar shortage');
check('the line under the size says the heat causes it', /sugar shortage \(too hot\)/.test(p.d.querySelector('#limit').textContent), p.d.querySelector('#limit').textContent);
// potassium trickles in from decaying organic matter, so a starved plant grows in small spurts: look on the days it is stuck
M.preset(byName(/^Low potassium/)); M.drainFF(); for (var kd = 0; kd < 10; kd++){ days(M, 1); M.panel(); if (/piles up unused/.test(p.d.querySelector('#btrend').textContent)) break; }
check('with a full sugar store, light counts as no limit at all', M.P.C >= 11 && M.limits()[0][1] > .999, M.P.C);
check('and the growth line says sugar piles up unused, held back by potassium', /piles up unused, held back by potassium/.test(p.d.querySelector('#btrend').textContent), p.d.querySelector('#btrend').textContent);
check('saved runs accept the new limits and a dead plant', ['waterlogging', 'fertiliser burn', 'acid soil', 'temperature', 'dead'].every(function(l){ return M.runOK({ b: 20, s: 0, img: 'data:image/jpeg;base64,AAAA', l: l, c: [] }); }));

/* 20. own sweep: a full-grown plant's leaves work as hard as before (only the full sugar store slows them) */
M.preset(0); M.P.bio = 50; var g50 = M.grossPS(800, 1); M.P.bio = 100; var g100 = M.grossPS(800, 1);
check('photosynthesis per leaf is the same at size 50 and size 100', g50 === g100, g50 + ' ' + g100);

/* 21. own sweep: the two challenges that could not be won */
var NIGHT = M.MIS.find(function(m){ return m.id == 'night'; }), SHADE = M.MIS.find(function(m){ return m.id == 'shade'; });
M.startMis(NIGHT);
check('Survive the night starts in Dusk with day and night on', M.PRESETS[NIGHT.s][0] === 'Dusk' && M.S.dn === true && M.P.bio < 30);
for (var k = 0; k < 2 * M.DAYL && M.act && !M.act.res; k++) M.step();
check('doing nothing at Dusk does not win it', M.act && !M.act.res);
M.S.sun = 1;
for (var k = 0; k < 3 * M.DAYL && M.act && !M.act.res; k++) M.step();
check('more light wins it within a few days', M.act && M.act.res === 1);
M.mission();
M.S.dn = true; M.startMis(SHADE);
check('Forest floor survivor turns day and night off, since no plant gains sugar at night', M.S.dn === false);
M.S.sun = .15; for (var k = 0; k < 3 * M.DAYL + 5 && M.act && !M.act.res; k++) M.step();
check('and can then be won in dim light', M.act && M.act.res === 1, M.act && M.act.good);

/* 22. own sweep: a challenge won on the last step is kept even if the scenario changes at once */
p = open(); M = p.M;
M.startMis(NIGHT); M.act.res = 1; M.misStop();
check('a win is saved, not thrown away, when the scenario changes on the same step', M.done.night === 1 && /"night":1/.test(p.w.localStorage.getItem('rsl-mis') || ''), p.w.localStorage.getItem('rsl-mis'));

/* 23. own sweep: a plant kept in the dark starves and dies instead of sitting at size 2 for ever */
M.startMis(SHADE); M.S.sun = 0; M.S.dn = false;
for (var k = 0; k < 120 * M.DAYL && !M.P.dead; k++) M.step();
check('in total darkness the plant dies', M.P.dead === true && M.P.bio === 2, M.P.bio);
var t0 = M.tick; M.step();
check('a dead plant stops the clock and the simulation pauses', M.tick === t0 && M.S.run === false);
M.panel();
check('the size line and the limit say it died', /has died/.test(p.d.querySelector('#btrend').textContent) && /died/.test(p.d.querySelector('#limit').textContent), p.d.querySelector('#btrend').textContent);
M.mission();
check('and the challenge ends with that reason', !M.act && /starved and died/.test(p.d.querySelector('#mbanner').textContent), p.d.querySelector('#mbanner').textContent);
p.d.querySelector('#reset').click();
check('Replant brings a living plant back', !M.P.dead && M.P.bio > 2);

/* 24. own sweep: potassium washed below the roots is counted and shown */
M.preset(byName(/^Downpour/)); M.S.tex = 'sand'; days(M, 6); M.panel();
check('potassium washed away is counted', M.routes.kleach > 0, M.routes.kleach);
check('and shown in the routes list', /K washed away/.test(p.d.querySelector('#routes').textContent));
/* 25. fifth review: growth and the limit line come from one growth sum */
p = open(); M = p.M;
M.preset(0); M.drainFF(); days(M, 1);
var gs = [], dbs = [];
for (var k = 0; k < 200; k++){ var b0 = M.P.bio; M.step(); if (!M.P.dead && M.P.C > 0){ gs.push(M.gLast); dbs.push(M.P.bio - b0); } }
var worst = 0; gs.forEach(function(g, i){ worst = Math.max(worst, Math.abs(g - dbs[i])); });
check('each step the plant grows exactly what the growth sum allows', gs.length > 50 && worst < 1e-9, worst);
var badLim = [];
[/^Soil without/, /^Drought/, /^Shade/, /^Low potassium/, /^Downpour/, /^Acid soil/, /^Over-limed/, /^Highland/, /^Heatwave/].forEach(function(re){
  M.preset(byName(re)); M.drainFF(); days(M, 3); M.panel();
  var L = M.limits().slice().sort(function(a, b){ return a[1] - b[1]; })[0], txt = p.d.querySelector('#limit').textContent;
  if (M.P.bio < 99.5 && (L[1] < .98 ? txt.indexOf(L[0]) !== 0 : !/as fast as it can/.test(txt))) badLim.push(M.PRESETS[byName(re)][0] + ': ' + txt + ' vs ' + L[0]);
});
check('the limit line names the term of the growth sum that cuts growth most', !badLim.length, badLim.join('; '));
M.preset(0); M.drainFF(); M.P.N = M.CAP.N * .2; days(M, .02); M.panel();
var badBar = [];
[/^Soil without/, /^Drought/, /^Shade/, /^Low potassium/, /^Downpour/, /^Acid soil/, /^Over-limed/, /^Heatwave/, /^Root rot/].forEach(function(re){
  M.preset(byName(re)); M.drainFF(); days(M, 4); M.panel();
  var rows = [].slice.call(p.d.querySelectorAll('#stores .row')).map(function(r){ return [r.classList.contains('low'), parseFloat(r.querySelector('em').textContent)]; });
  var marked = rows.filter(function(r){ return r[0]; }), lowest = Math.min.apply(null, rows.map(function(r){ return r[1]; }));
  if (M.P.bio < 99.5 && (marked.length !== 1 || marked[0][1] !== lowest)) badBar.push(M.PRESETS[byName(re)][0] + ': ' + JSON.stringify(rows));
});
check('the marked bar is the shortest bar, as the barrel picture says', !badBar.length, badBar.join('; '));
check('a low store that still covers growth is not named as the limit', M.gc().share.nitrogen === 1 && !/nitrogen/.test(p.d.querySelector('#limit').textContent), p.d.querySelector('#limit').textContent);
check('a saved run that was not held back reads as growing as fast as it can', M.runOK({ b: 20, s: 0, img: 'data:image/jpeg;base64,AAAA', l: 'none', c: [] }));

/* 26. fifth review: partners are paid from a budget tied to the sugar the leaves made, and every unit of sugar is accounted for */
M.preset(0); M.drainFF();
var r0 = JSON.parse(JSON.stringify(M.routes)), c0 = M.P.C, maxAlloc = 0;
for (var k = 0; k < 6 * M.DAYL; k++){ M.step(); maxAlloc = Math.max(maxAlloc, M.P.alloc - M.P.C); }
var R = M.routes, dG = R.Cgross - r0.Cgross;
check('partners get at most a fifth of the sugar made', (R.Cpaid - r0.Cpaid) <= .2 * dG + 1e-9 && (R.Cpaid - r0.Cpaid) > 0, (R.Cpaid - r0.Cpaid) / dG);
check('the budget for partners never exceeds the sugar in store', maxAlloc <= 1e-9, maxAlloc);
var bal = M.P.C - c0 - (dG - (R.Cresp - r0.Cresp) - (R.Cpaid - r0.Cpaid) - (R.Cgrow - r0.Cgrow) + (R.Cburn - r0.Cburn));
check('sugar in store = made - burned - paid - used for growth + body burned', Math.abs(bal) < 1e-6, bal);
M.preset(byName(/^Dusk/)); M.drainFF(); r0 = JSON.parse(JSON.stringify(M.routes)); c0 = M.P.C; days(M, 2); R = M.routes;
bal = M.P.C - c0 - ((R.Cgross - r0.Cgross) - (R.Cresp - r0.Cresp) - (R.Cpaid - r0.Cpaid) - (R.Cgrow - r0.Cgrow) + (R.Cburn - r0.Cburn));
check('the sugar account also balances while the plant burns its body', Math.abs(bal) < 1e-6 && R.Cburn > r0.Cburn, bal);
M.preset(0); M.drainFF(); days(M, 6); M.step();
check('with a full store, the sugar reported as made leaves out what could not be stored', M.P.C <= 12 && M.P.net <= 1e-9 + M.routes.Cgross, M.P.net);

/* 27. fifth review: organic matter is a reserve that runs down, and adding it refills it */
M.preset(0); M.drainFF(); days(M, 20);
var om20 = M.omF;
check('organic matter runs down as microbes feed on it', om20 < .95 && om20 > .5, om20);
M.panel();
check('and the routes list shows how much is left', /Organic matter left/.test(p.d.querySelector('#routes').textContent));
var omIn = p.d.querySelector('#om'); omIn.value = '65'; omIn.dispatchEvent(new p.w.Event('input'));
check('moving the organic matter slider adds a fresh reserve', M.omF === 1);

/* 28. fifth review: fertiliser burn follows the salt in the soil water, so the same fertiliser burns more in dry soil */
var HEAVY = byName(/^Heavy fertiliser/);
M.preset(HEAVY); M.S.rain = .05; days(M, 1.5); var dry = M.saltC();
M.preset(HEAVY); M.S.rain = .5; days(M, 1.5); var wet = M.saltC();
check('the same fertiliser is saltier in dry soil than in wet soil', dry > wet * 1.3, dry + ' ' + wet);
M.preset(0); M.drainFF();
check('Living soil has no salt burn', M.saltC() < .05, M.saltC());

/* 29. fifth review: long runs stay bounded, because phosphate is fixed onto soil minerals as in real soil */
M.preset(0); M.drainFF(); days(M, 40);
var nP = M.parts.filter(function(x){ return x.t === 'P'; }).length;
check('after 40 days free phosphate stays bounded', nP < 120, nP);
check('phosphate locked onto soil minerals is counted', M.routes.pfix > 20, M.routes.pfix);
check('and the whole soil stays a manageable size', M.parts.length < 900, M.parts.length);
/* 30. sixth review: the bars come only from the growth sum; light and temperature sit apart, under their own caption */
p = open(); M = p.M;
function rows(sel){ return Array.prototype.map.call(p.d.querySelectorAll(sel + ' .row'), function(r){ return { name: r.querySelector('span').textContent, v: parseFloat(r.querySelector('i span').style.width) / 100, low: r.classList.contains('low') }; }); }
var barBad = [];
[/^Living soil/, /^Soil without partners/, /^Drought/, /^Shade/, /^Low potassium/, /^Acid soil/, /^Waterlogged clay/, /^Heatwave/, /^Over-limed/].forEach(function(re){
  M.preset(byName(re)); M.drainFF(); days(M, 2); M.panel();
  var R = rows('#stores'), lowR = R.filter(function(r){ return r.low; });
  if (R.some(function(r){ return /^(Light for sugar|Right temperature)$/.test(r.name); })) barBad.push(re + ': light or temperature among the growth bars');
  if (M.P.bio < 99.5 && !/as fast as it can/.test(p.d.querySelector('#limit').textContent)){
    if (lowR.length !== 1) barBad.push(re + ': ' + lowR.length + ' marked bars');
    else if (R.some(function(r){ return r.v < lowR[0].v - 1e-6; })) barBad.push(re + ': a bar is shorter than the marked one');
  }
  var LV = M.limits(), sh = M.limA;
  ['water', 'nitrogen', 'phosphorus', 'potassium'].forEach(function(k){ var e = LV.find(function(x){ return x[0] === k; }); if (e && Math.abs(e[1] - (sh[k] == null ? 1 : sh[k])) > 1e-9) barBad.push(re + ': ' + k + ' is not the growth-sum share'); });
});
check('the marked bar is shown, is the only one marked and is the shortest; light and temperature are not growth bars', !barBad.length, barBad.join(' | '));
check('light and temperature have their own rows under their own caption', /Light and warmth for the leaves/.test(p.d.querySelector('#sugarR').textContent) && rows('#sugarR').length === 3);

/* 31. sixth review: stored sugar keeps growth going while light is low, and the panel says so */
// enough nutrients in the plant that only sugar decides (nutrients arrive in pulses, and this check is about the sugar store)
// and sugar in store beyond the partners' budget, which growth may not spend: a plant growing as fast as its sugar allows keeps none spare
M.preset(0); M.drainFF(); days(M, 1); M.S.sun = .12; M.P.N = Math.max(M.P.N, 3); M.P.Ph = Math.max(M.P.Ph, 1); M.P.K = Math.max(M.P.K, 2); M.P.C = Math.max(M.P.C, M.P.alloc + 4); var b0 = M.P.bio, c0 = M.P.C;
for (var k = 0; k < 60; k++) M.step(); M.panel();
check('with low light and sugar in store, the plant still grows for a while', M.P.bio > b0 && M.P.C < c0, b0 + ' ' + M.P.bio);
check('and the sugar panel explains it', /stored sugar keeps the plant growing|lives on this store/.test(p.d.querySelector('#sugarR').textContent), p.d.querySelector('#sugarR').textContent);

/* 32. sixth review: root damage stays on show after the pathogen is switched off, while damage remains */
M.preset(byName(/^Root rot/)); M.drainFF(); days(M, 2);
var path0 = M.lv.path; M.S.path = false; days(M, .25); M.panel();
check('root damage is still there after the pathogen goes', M.lv.path > .05 && M.lv.path < path0, M.lv.path);
check('and its bar is still shown', rows('#stores').some(function(r){ return r.name === 'Healthy roots'; }));

/* 33. sixth review: the soil counts are right straight after a scenario starts */
var cntBad = [];
[/^Heavy fertiliser/, /^Drought/, /^Low potassium/, /^Waterlogged clay/].forEach(function(re){
  M.preset(byName(re)); p.d.querySelector('#reset').click();
  var live = { N: 0, A: 0, P: 0, K: 0, W: 0 }; M.parts.forEach(function(x){ if (!x.s && live[x.t] != null) live[x.t]++; });
  if (M.soilW !== live.W) cntBad.push(re + ' water ' + M.soilW + ' vs ' + live.W);
  if (M.soilN !== live.N + live.A) cntBad.push(re + ' nitrogen ' + M.soilN + ' vs ' + (live.N + live.A));
  if (M.soilA !== live.A) cntBad.push(re + ' ammonium ' + M.soilA + ' vs ' + live.A);
  if (M.soilP !== live.P) cntBad.push(re + ' phosphate ' + M.soilP + ' vs ' + live.P);
  if (M.soilK !== live.K) cntBad.push(re + ' potassium ' + M.soilK + ' vs ' + live.K);
});
check('all five soil counts (nitrogen, ammonium, phosphate, potassium, water) match the soil right after a replant', !cntBad.length, cntBad.join(' | '));

/* 34. sixth review: a plant above its iron ceiling is told apart from one that reached it, and never shrunk */
M.preset(0); M.drainFF(); days(M, 3); M.S.ph = 8.2; var big = M.P.bio;
for (var k = 0; k < 4 * M.DAYL; k++) M.step(); M.panel();
check('raising the pH lowers the ceiling but does not shrink the plant', M.P.bio >= big - .5 && M.P.cap < M.P.bio - 1, big + ' ' + M.P.bio + ' cap ' + M.P.cap);
check('and the size line says it cannot grow more and what it can support', /cannot grow more/.test(p.d.querySelector('#btrend').textContent) && p.d.querySelector('#btrend').textContent.indexOf(String(Math.round(M.P.cap))) >= 0, p.d.querySelector('#btrend').textContent);

/* jsdom lays nothing out, so the light chart gets the size it has on a phone */
['clientWidth', 'clientHeight'].forEach(function(k, i){ Object.defineProperty(p.d.querySelector('#lrc'), k, { value: i ? 220 : 340, configurable: true }); });
/* 35. sixth review: the light chart marks the most the leaves can make and, when the store is full, the sugar made now */
M.preset(0); M.drainFF(); days(M, 6); M.step(); M.panel();
var lk = p.d.querySelector('#lkey').textContent;
check('the curve is labelled as the most the leaves can make', /the most it can make at each light level/.test(lk), lk);
check('with a full store, the chart says how much is made now', M.P.C >= 11.99 && /The sugar store is full, so the leaves make only \d+% of this now/.test(p.d.querySelector('#ppfd').textContent), p.d.querySelector('#ppfd').textContent);
var slow = Array.prototype.slice.call(p.d.querySelectorAll('#lkey li')).find(function(li){ return /store is full, so the leaves slow down/.test(li.textContent); });
check('and the key line for sugar made now is shown', slow && !slow.classList.contains('off'));

/* 36. sixth review: a plant that dies leaves no sugar or partner budget behind */
M.preset(byName(/^Dusk/)); M.S.sun = 0; M.S.dn = false;
for (var k = 0; k < 120 * M.DAYL && !M.P.dead; k++) M.step();
check('death clears the sugar store and the partner budget', M.P.dead && M.P.C === 0 && M.P.alloc === 0, M.P.C + ' ' + M.P.alloc);

/* 37. sixth review: waterlogging comes from water filling the soil's pores, and lingers after the rain stops */
M.preset(byName(/^Waterlogged clay/));
check('Waterlogged clay starts with its pores nearly full', M.wfps() > .9, M.wfps());
M.preset(0); M.drainFF();
check('Living soil has air in its pores', M.wfps() < .6 && M.wlF() === 0, M.wfps());
M.preset(byName(/^Waterlogged clay/)); M.drainFF(); M.S.rain = .1; days(M, 1);
var wf1 = M.wfps(); days(M, 4);
check('after the rain stops, clay stays waterlogged for a day and then drains', wf1 > .8 && M.wfps() < wf1 - .2, wf1 + ' ' + M.wfps());
M.preset(byName(/^Waterlogged clay/)); M.drainFF(); var s0 = M.P.bio; days(M, 8);
var wlBio = M.P.bio; M.preset(0); M.drainFF(); days(M, 8);
// a passing shower can fill the topsoil for a moment, so Living soil may see a trace of lack of air, never real harm
check('days without air kill roots: Waterlogged clay grows far less than Living soil', M.lv.anox < .02 && wlBio < 60 && M.P.bio > 95, wlBio + ' ' + M.P.bio + ' anox ' + M.lv.anox);
M.preset(byName(/^Waterlogged clay/)); M.drainFF(); days(M, 5); M.panel();
check('the picture key names the dying roots', /Roots dying for lack of air/.test(p.d.querySelector('#wkey').textContent), p.d.querySelector('#wkey').textContent);
check('and the soil panel shows the pores full of water', /Pores full of water/.test(p.d.querySelector('#soilnow').textContent) && /run short of air/.test(p.d.querySelector('#soilnow').textContent));

/* 38. nitrogen leak challenge: winnable by drying the soil, not by doing nothing */
var LEAK = M.MIS.find(function(m){ return m.id == 'leak'; });
M.startMis(LEAK); for (var k = 0; k < 4 * M.DAYL + 2 && M.act && !M.act.res; k++) M.step();
check('doing nothing in the nitrogen leak loses too much', M.act && typeof M.act.res === 'string', M.act && M.act.res);
M.startMis(LEAK); M.S.rain = .2; for (var k = 0; k < 4 * M.DAYL + 2 && M.act && !M.act.res; k++) M.step();
check('cutting the water wins it', M.act && M.act.res === 1, M.act && M.act.res);

/* 39. crop choice: only legumes grow nodules; the choice is kept */
var q = open({ 'rsl-crop': 'durian' }), Q = q.M;
check('a saved crop is used on opening', Q.S.crop === 'durian' && q.d.querySelector('#cr-durian').getAttribute('aria-pressed') === 'true');
check('a durian has no nodule partner, and the switch says legumes only', Q.S.rhiz === false && q.d.querySelector('#t-rhiz').disabled && /Legumes only/.test(q.d.querySelector('#t-rhiz').textContent));
days(Q, 2);
check('and no nitrogen comes from nodules', Q.routes.Nfix === 0, Q.routes.Nfix);
q.d.querySelector('#cr-legume').click();
check('picking Legume brings the nodules back', Q.S.crop === 'legume' && Q.S.rhiz === true && !q.d.querySelector('#t-rhiz').disabled && q.w.localStorage.getItem('rsl-crop') === 'legume');
q.d.querySelector('#cr-palm').click();
check('the inspect text follows the crop', /Durian, oil palm and chilli/.test(q.d.querySelector('#insp0').textContent), q.d.querySelector('#insp0').textContent);
check('a run of another crop says which crop', /Oil palm/.test(q.d.querySelector('#rnow .rn').textContent), q.d.querySelector('#rnow .rn').textContent);

/* 40. long runs: locked phosphate is slowly set free again, so the locked pool is not a one-way sink */
M.preset(0); M.drainFF(); days(M, 30);
check('over a month far more phosphate is locked than set free', M.routes.pfix > 20 && M.routes.prel < M.routes.pfix, M.routes.prel + ' of ' + M.routes.pfix);
M.preset(0); M.drainFF(); M.setPFix(400); var pr0 = M.routes.prel; days(M, 3);
check('some locked phosphate is set free again', M.routes.prel > pr0 && M.pFix < 400, (M.routes.prel - pr0) + ' set free, ' + M.pFix + ' left');

/* 41. run cards never show a scenario name that its own settings contradict */
p = open(); M = p.M;
M.preset(byName(/^Over-limed/)); p.w.runStart();
var ph = p.d.querySelector('#ph'); ph.value = '64'; ph.dispatchEvent(new p.w.Event('input')); M.panel(); p.w.nowRun();
var nm = p.d.querySelector('#rnow .rn').textContent;
check('a changed run is named as changed, without the old pH', /^Over-limed soil, changed/.test(nm) && !/8\.2/.test(nm), nm);
check('the name under the wheel says the same', /changed/.test(p.d.querySelector('#sname').textContent) && !/8\.2/.test(p.d.querySelector('#sname').textContent), p.d.querySelector('#sname').textContent);
M.preset(byName(/^Over-limed/)); M.preset(byName(/^Heavy fertiliser/));
check('picking one scenario after another never calls the new one changed', p.d.querySelector('#sname').textContent === 'Heavy fertiliser', p.d.querySelector('#sname').textContent);
p.d.querySelector('#cr-chilli').click(); var nmc = p.d.querySelector('#sname').textContent; p.d.querySelector('#reset').click();
check('nor does changing the crop or pressing Replant', !/changed/.test(nmc) && !/changed/.test(p.d.querySelector('#sname').textContent), nmc + ' / ' + p.d.querySelector('#sname').textContent);
p.d.querySelector('#cr-legume').click();
var nmBad = [];
[[/^Acid soil/, 'ph', '6.0'], [/^Highland farm/, 'temp', '25'], [/^Heatwave/, 'temp', '25']].forEach(function(c){
  M.preset(byName(c[0])); p.w.runStart(); M.S[c[1]] = +c[2]; p.w.nowRun();
  var t = p.d.querySelector('#rnow .rn').textContent; if (!/changed$/.test(t) || /\(/.test(t)) nmBad.push(t);
});
check('the same for pH 4.8, 15 °C and 35 °C', !nmBad.length, nmBad.join(' | '));
M.preset(byName(/^Over-limed/)); p.w.runStart(); p.w.nowRun();
check('an unchanged run keeps its own name', p.d.querySelector('#rnow .rn').textContent === 'Over-limed soil (pH 8.2)');
check('fertiliser added is not a change of settings', M.runName(0, [['fert', 'N']]) === 'Living soil');

/* 42. run cards: the green frame compares sizes at the same age, and every card shows its size at that age */
p.w.runs.length = 0;
p.w.runs.push({ s: 0, c: [], b: 84, d: 10, l: 'full', img: 'data:image/jpeg;base64,AAAA', z: [40, 45, 50, 60, 70, 75, 80, 82, 84, 84], cr: 'legume' });
M.preset(0); M.drainFF(); p.w.renderRuns();
var A = Math.min(10, Math.floor(M.tick / M.DAYL)), li = p.d.querySelectorAll('#runl > li');
var shown = Array.prototype.map.call(li, function(x){ var b = x.querySelector('.rbest'), c = x.querySelector('.rcmp'); return (!b.hidden ? b.textContent : '') + (!c.hidden ? c.textContent : ''); });
check('both cards show their size after the same number of days', shown.every(function(t){ return new RegExp('[Aa]fter ' + A + ' days: \\d+').test(t); }), shown.join(' | '));
var nowAt = Math.round(M.sizesByDay()[A - 1]), oldAt = 50;
check('the framed card is the bigger one at that age', (nowAt >= oldAt) === li[0].classList.contains('best') && (nowAt < oldAt) === li[1].classList.contains('best'), nowAt + ' vs ' + oldAt);

/* 44. each crop has its own sourced traits: durian slow and hurt by wet soil, oil palm hungry for potassium and coping
   better with waterlogging, chilli fast but burnt sooner by salt and hurt by wet soil; nodules on legumes only */
function cropRun(c, name, d){ var o = open({ 'rsl-crop': c }), X = o.M; X.preset(byName(name)); X.drainFF(); days(X, d); return { bio: X.P.bio, X: X, o: o }; }
var lgL = cropRun('legume', /^Living soil/, 2).bio, duL = cropRun('durian', /^Living soil/, 2).bio, chL = cropRun('chilli', /^Living soil/, 2).bio;
check('durian grows slower than a legume in living soil, and chilli faster', duL < lgL && chL > lgL, duL + ' ' + lgL + ' ' + chL);
var lgW = cropRun('legume', /^Waterlogged clay/, 8).bio, paW = cropRun('palm', /^Waterlogged clay/, 8).bio, chW = cropRun('chilli', /^Waterlogged clay/, 8).bio, duW = cropRun('durian', /^Waterlogged clay/, 8);
check('in waterlogged clay oil palm grows most, chilli and durian least', paW > lgW && chW < lgW && duW.bio < lgW, paW + ' ' + lgW + ' ' + chW + ' ' + duW.bio);
check('durian roots die back more in waterlogged soil than a legume would', duW.X.lv.anox > .9, duW.X.lv.anox);
var lgK = cropRun('legume', /^Low potassium/, 10), paK = cropRun('palm', /^Low potassium/, 10);
check('low potassium holds oil palm back harder than a legume', paK.bio < lgK.bio - 5 && paK.X.limA.potassium < .5, paK.bio + ' ' + lgK.bio + ' ' + paK.X.limA.potassium);
var lgF = open({ 'rsl-crop': 'legume' }), chF = open({ 'rsl-crop': 'chilli' });
[lgF, chF].forEach(function(o){ o.M.preset(byName(/^Heavy fertiliser/)); o.M.drainFF(); });
check('the same fertiliser salt burns chilli roots harder', chF.M.burnF() > lgF.M.burnF() && chF.M.saltF() > 0, chF.M.burnF() + ' ' + lgF.M.burnF());
var notes = ['legume', 'durian', 'palm', 'chilli'].map(function(c){ var o = open({ 'rsl-crop': c }); return o.d.querySelector('#cropNote span.on').textContent; });
check('each crop shows its own note under the crop buttons', notes.every(function(n){ return n.length > 30; }) && new Set(notes).size === 4 && /potassium/.test(notes[2]) && /salt/.test(notes[3]), notes.join(' | '));
var zhq = open({ 'rsl-crop': 'durian', 'rsl-lang': 'zh' });
check('and the note is translated', /榴莲/.test(zhq.d.querySelector('#cropNote span.on').textContent), zhq.d.querySelector('#cropNote span.on').textContent);
var rotD = cropRun('durian', /^Root rot/, 0), rotL = cropRun('legume', /^Root rot/, 0);
rotD.X.S.myco = rotD.X.S.bact = rotL.X.S.myco = rotL.X.S.bact = true; days(rotD.X, 6); days(rotL.X, 6);
check('root rot holds on harder in durian, but friendly microbes still push it below 20%', rotD.X.lv.path > rotL.X.lv.path && rotD.X.lv.path < .2, rotD.X.lv.path + ' ' + rotL.X.lv.path);

/* 45. seventh review */
p = open(); M = p.M;
// 3.1 Replant keeps a changed scenario's name: it compares with the scenario's own settings, not the start of the run
M.preset(byName(/^Over-limed/));
ph = p.d.querySelector('#ph'); ph.value = '64'; ph.dispatchEvent(new p.w.Event('input')); p.d.querySelector('#reset').click(); M.panel(); p.w.nowRun();
var nr = p.d.querySelector('#sname').textContent, nrc = p.d.querySelector('#rnow .rn').textContent;
check('Replant after moving the pH keeps the name "changed", never pH 8.2', M.S.ph === 6.4 && /changed/.test(nr) && !/8\.2/.test(nr) && /changed/.test(nrc) && !/8\.2/.test(nrc), nr + ' / ' + nrc);
ph.value = '82'; ph.dispatchEvent(new p.w.Event('input')); p.d.querySelector('#reset').click();
check('moving the pH back to 8.2 gives the scenario its own name again', p.d.querySelector('#sname').textContent === 'Over-limed soil (pH 8.2)', p.d.querySelector('#sname').textContent);
// 3.2 an empty sugar store is its own limit, and its cause is worked out separately
M.preset(byName(/^Drought/)); M.drainFF(); days(M, 3); M.panel();
var LD = M.limits(), sugE = LD.find(function(e){ return e[0] === 'sugar shortage'; });
check('Drought: the sugar entry is a sugar shortage, never "temperature" or "light"', sugE && !LD.some(function(e){ return e[0] === 'temperature' || e[0] === 'light'; }), LD.map(function(e){ return e[0]; }).join(','));
check('and its cause is the lack of water', M.sugarWhy() === 'water', M.sugarWhy());
M.preset(byName(/^Shade/)); M.drainFF(); days(M, 3); M.panel();
check('Shade: the sugar shortage is put down to too little light, on the line and on the bar', M.sugarWhy() === 'light' && /sugar shortage \(too little light\)/.test(p.d.querySelector('#limit').textContent) && /Sugar for growth: too little light/.test(p.d.querySelector('#stores').textContent), p.d.querySelector('#limit').textContent);
M.preset(byName(/^Over-limed/)); M.drainFF(); days(M, 2); M.S.ph = 6.5;
var cause = M.sugarWhy(); M.P.fe = M.P.mg = .2;
check('pale leaves are named as the cause when they cut sugar most', M.sugarWhy() === 'pale', cause + ' -> ' + M.sugarWhy());
// 3.3 nitrate moves only with soil water and leaves only with drainage
M.preset(0); M.drainFF(); M.S.rain = 0;
for (var k = M.parts.length - 1; k >= 0; k--) if (M.parts[k].t === 'W') M.parts.splice(k, 1);
M.refreshSoil();
var l0 = M.routes.leach, k0 = M.routes.kleach, nit = M.parts.filter(function(x){ return x.t === 'N' && !x.s; }).map(function(x){ return [x, x.y]; });
days(M, 1);
var moved = nit.filter(function(e){ return e[0].t === 'N' && !e[0].s && Math.abs(e[0].y - e[1]) > 1e-9; }).length;
check('with no soil water and no drainage, nothing is washed out', M.soilW === 0 && M.drainV() === 0 && M.routes.leach === l0 && M.routes.kleach === k0, M.routes.leach - l0);
check('and nitrate does not move at all in dry soil', moved === 0 && nit.length > 10, moved + ' of ' + nit.length);
M.preset(0); M.drainFF(); var below = M.drainV(); M.S.rain = 1; days(M, 1);
check('heavy rain drains the soil, and only then is nitrate washed out', M.drainV() > below && M.routes.leach > 0 && M.routes.drain > 0, below + ' ' + M.drainV() + ' ' + M.routes.leach);
// 3.5 pore water never passes the pores: the rest stands on the surface or runs off
M.preset(byName(/^Waterlogged clay/)); M.drainFF(); M.S.rain = 1;
var over = 0;
for (var k = 0; k < 2 * M.DAYL; k++){ M.step(); if (k % 15 === 0){ var w = M.parts.filter(function(x){ return x.t === 'W' && !x.s; }).length; if (w > M.TX().pore) over++; } }
check('in clay under heavy rain the soil water never passes its pores', over === 0, over);
check('and the extra water stands on the surface or runs off', M.pondW > 0 && M.routes.runoff > 0, M.pondW + ' ' + M.routes.runoff);
M.panel();
check('the soil panel shows the water standing on the surface', /Water standing on the surface/.test(p.d.querySelector('#soilnow').textContent));
check('the salt bar is a relative salt-stress bar, with no EC units', /Relative soil salt stress/.test(p.d.querySelector('#soilnow').textContent) && !/EC/.test(p.d.querySelector('#soilnow').textContent));
// 3.4 long, severe waterlogging kills roots and then the plant, sooner in durian than in oil palm
var du = open({ 'rsl-crop': 'durian' }), pa = open({ 'rsl-crop': 'palm' });
[du, pa].forEach(function(o){ o.M.preset(byName(/^Waterlogged clay/)); o.M.drainFF(); days(o.M, 12); o.M.panel(); });
check('durian left 12 days in waterlogged clay dies of drowned roots', du.M.P.dead && du.M.P.deadBy === 'roots' && /roots drowned/.test(du.d.querySelector('#btrend').textContent), du.M.P.rv + ' ' + du.M.P.dead);
check('oil palm, which copes with wet soil, is still alive with most roots living', !pa.M.P.dead && pa.M.P.rv > .7, pa.M.P.rv);
check('nothing in well-drained Living soil kills roots', (function(){ M.preset(0); M.drainFF(); days(M, 3); return M.P.rv === 1; })(), M.P.rv);
// 3.6 a full-size plant still shows stress that comes later
M.preset(0); M.drainFF(); days(M, 5); var full0 = p.d.querySelector('#limit').textContent; M.panel(); full0 = p.d.querySelector('#limit').textContent;
M.S.ph = 8.2; days(M, 4); M.panel(); p.w.nowRun();
var lt = p.d.querySelector('#limit').textContent, bt = p.d.querySelector('#btrend').textContent;
check('a full-size plant is called fully grown while it is well', /fully grown/.test(full0), full0);
check('after the pH goes up its pale leaves are shown, not "fully grown"', !/fully grown/i.test(lt) && !/Fully grown/.test(bt) && /iron|magnesium/.test(lt) && /pale/.test(bt), lt + ' / ' + bt);
check('and the run card names the stress, not "Fully grown"', !/Fully grown/.test(p.d.querySelector('#rnow .rl').textContent), p.d.querySelector('#rnow .rl').textContent);
// 3.7 growth uses the plant's water after this step's transpiration
check('growth is worked out from the water left after transpiration', /const GC=growthCalc\(suff\(\)\)/.test(P.HTML));


/* 46. eighth review */
p = open(); M = p.M;
var MIN = ['Nsoil', 'Nfun', 'Proot', 'Pfun', 'Kroot', 'Kfun'];
function minUp(){ return MIN.reduce(function(a, k){ return a + M.routes[k]; }, 0); }
function dryOut(){ M.S.rain = 0; for (var k = M.parts.length - 1; k >= 0; k--) if (M.parts[k].t === 'W' && !M.parts[k].s) M.parts.splice(k, 1); M.refreshSoil(); }
// 3.1 dissolved nutrients need soil water to reach roots and fungal threads
M.preset(0); M.drainFF(); dryOut(); days(M, .5); var u0 = minUp(), n0 = M.parts.filter(function(x){ return !x.s && /[NAPK]/.test(x.t); }).length; days(M, 1);
check('with no soil water at all, roots and fungi take up no nitrogen, phosphate or potassium', minUp() === u0 && n0 > 20, (minUp() - u0) + ' parcels from ' + n0);
M.preset(0); M.drainFF(); var u1 = minUp(); days(M, 1);
check('the same soil with water still feeds the plant', minUp() - u1 > 10, minUp() - u1);
// sweep: nodules fix no nitrogen in a plant with no water
M.preset(0); M.drainFF(); dryOut(); M.P.Wt = 0; var f0 = M.routes.Nfix; days(M, 1);
check('nodules fix no nitrogen while the plant has no water', M.routes.Nfix === f0 && M.P.Wt === 0, M.routes.Nfix - f0);
// 3.2 and 5: the plant's whole carbon (sugar plus body, two sugar units for each unit of size) stays accounted for, death included
var du = open({ 'rsl-crop': 'durian' }), D = du.M;
D.preset(byName(/^Waterlogged clay/)); D.drainFF();
var R = D.routes, c0 = D.P.C + 2 * D.P.bio, r0 = JSON.parse(JSON.stringify(R)), shrinkSeen = '';
for (var dd = 0; dd < 16 && !D.P.dead; dd++){ days(D, 1); D.panel(); var bt = du.d.querySelector('#btrend').textContent; if (/Shr|shrink/.test(bt) && !shrinkSeen) shrinkSeen = bt; }
var dC = D.P.C + 2 * D.P.bio - c0, flow = (R.Cgross - r0.Cgross) - (R.Cresp - r0.Cresp) - (R.Cpaid - r0.Cpaid) - (R.Cshed - r0.Cshed) - (R.Cdead - r0.Cdead);
check('durian dies of drowned roots in waterlogged clay', D.P.dead && D.P.deadBy === 'roots', D.P.rv);
check('and every unit of its carbon is accounted for, the sugar left at death included', Math.abs(dC - flow) < 1e-6 && R.Cdead > 0 && R.Cshed > 0 && D.P.C === 0, dC + ' vs ' + flow + ' dead ' + R.Cdead);
check('while it shrank, it said its drowned roots made it shed leaves, not that it burned sugar', /roots/.test(shrinkSeen) && !/burn/.test(shrinkSeen), shrinkSeen);
M.preset(0); M.drainFF(); days(M, 2); M.S.sun = 0; M.S.rain = .45; days(M, 1.2); M.panel();
check('a plant in the dark still says it shrinks because it burns more sugar than it makes', /burn/.test(p.d.querySelector('#btrend').textContent) && M.routes.Cburn > 0, p.d.querySelector('#btrend').textContent);
// 3.3 a new soil type never holds more water than its pores; the rest stands on the surface or runs off, and none is lost
M.preset(byName(/^Waterlogged clay/)); M.drainFF();
function wTot(){ return M.parts.filter(function(x){ return x.t === 'W' && !x.s; }).length + M.pondW + M.routes.runoff; }
var t0 = wTot(), clayW = M.soilW; p.d.querySelector('#tx-sand').click();
check('changing soaked clay to sand keeps the soil water within the sand pores at once', M.soilW <= M.TX().pore && clayW > M.TX().pore, clayW + ' -> ' + M.soilW + ' of ' + M.TX().pore);
check('and the water it cannot hold stands on the surface or runs off, none lost or made', wTot() === t0 && M.pondW > 0, t0 + ' ' + wTot());
var over = 0; for (var k = 0; k < M.DAYL; k++){ M.step(); if (M.parts.filter(function(x){ return x.t === 'W' && !x.s; }).length > M.TX().pore) over++; }
check('and it stays within the pores afterwards', over === 0, over);
// sweep: the water account closes: rain = change in soil, surface and in-flight water + taken up + drained + run off + evaporated
M.preset(0); M.drainFF(); M.S.rain = .9;
function wAcc(){ var R = M.routes; return M.parts.filter(function(x){ return x.t === 'W' && x.s < 2; }).length + M.pondW + R.Wroot + R.Wfun + R.drain + R.runoff + R.evap - R.rain; }
var a0 = wAcc(); days(M, 1); p.d.querySelector('#tx-clay').click(); days(M, 1); p.d.querySelector('#tx-sand').click(); days(M, 1);
check('the water account balances through rain, ponding, drainage, evaporation and soil changes', wAcc() === a0 && M.routes.rain > 0, a0 + ' ' + wAcc());
// sweep: rain wets the topsoil first, and the topsoil dries only by day
M.preset(0); M.drainFF(); dryOut(); M.S.rain = .6; days(M, .3); M.refreshSoil();
check('light rain on dry soil wets the top layer first, not the bottom', M.wLocal(M.G + 5) > M.TX().fc * .8 && M.wLocal(M.H - 5) === 0, M.wLocal(M.G + 5) + ' ' + M.wLocal(M.H - 5));
M.preset(byName(/^Day and night/)); M.drainFF(); M.S.rain = 0;
var guard = 0; while (M.dayF() > 0 && guard++ < M.DAYL) M.step(); var e0 = M.routes.evap, nightSteps = 0;
while (M.dayF() === 0 && nightSteps < M.DAYL){ M.step(); nightSteps++; }
check('no water evaporates from the soil at night', M.routes.evap === e0 && nightSteps > 50, (M.routes.evap - e0) + ' in ' + nightSteps);
// 3.4 when heat stops the leaves making any sugar, the cause is heat, not too much light
M.preset(0); M.drainFF(); M.S.temp = 40;
check('at 40 °C, with no light that helps, the sugar shortage is put down to heat', M.maxNet() <= 0 && M.sugarWhy() === 'heat', M.maxNet() + ' ' + M.sugarWhy());
// 4. only living roots take anything up, through their own surface or through their fungal partners
function upDay(rv){ M.preset(0); M.drainFF(); var R = M.routes, s0 = 0;
  // the plant's stores are kept empty, so it always has room and only its roots set the pace; the first half day lets what was already on its way arrive
  for (var k = 0; k < 1.5 * M.DAYL; k++){ M.P.rv = rv; M.P.N = M.P.Ph = M.P.K = 0; M.P.Wt = 3; M.step(); if (k === M.DAYL / 2) s0 = R.Nsoil + R.Nfun + R.Proot + R.Pfun + R.Kroot + R.Kfun + R.Wroot + R.Wfun; } return R.Nsoil + R.Nfun + R.Proot + R.Pfun + R.Kroot + R.Kfun + R.Wroot + R.Wfun - s0; }
var uAll = upDay(1), uFew = upDay(.04);
check('with 4% of its roots alive the plant takes up under a tenth of what a healthy root system does', uFew < uAll * .1 && uAll > 50, uFew + ' of ' + uAll);

/* 47. ninth review */
p = open(); M = p.M;
// 3.1 no soil layer ever holds more water than its own pores, under the heaviest rain and through soil changes
var du9 = open({ 'rsl-crop': 'durian' }), D9 = du9.M;
D9.preset(byName(/^Downpour/)); D9.drainFF(); D9.S.rain = 1;
var capL = D9.TX().pore / D9.NB, worstL = 0;
for (var k = 0; k < 3 * D9.DAYL; k++){ D9.step(); if (k % 5 === 0) worstL = Math.max(worstL, Math.max.apply(null, D9.bandCount()) / capL); }
check('in three days of heavy rain on durian, no soil layer holds more water than its own pores', worstL <= 1 + 1e-9 && worstL > .9, worstL.toFixed(3));
D9.preset(byName(/^Waterlogged clay/)); D9.drainFF();
var tw0 = D9.parts.filter(function(x){ return x.t === 'W' && !x.s; }).length + D9.pondW + D9.routes.runoff;
du9.d.querySelector('#tx-sand').click();
var sandCap = D9.TX().pore / D9.NB, bc = D9.bandCount();
check('changing soaked clay to sand fits every layer within the sand pores at once', Math.max.apply(null, bc) <= sandCap, bc.join(',') + ' cap ' + sandCap);
check('and the water moved between layers or to the surface is all still there', D9.parts.filter(function(x){ return x.t === 'W' && !x.s; }).length + D9.pondW + D9.routes.runoff === tw0);
var wl0 = 0; for (var k = 0; k < D9.DAYL; k++){ D9.step(); if (k % 5 === 0) wl0 = Math.max(wl0, Math.max.apply(null, D9.bandCount()) / sandCap); }
check('and every layer stays within its pores afterwards', wl0 <= 1 + 1e-9, wl0);
// 3.2 nodules fix nitrogen only on living roots, and little when their layer is full of water
M.preset(0); M.drainFF(); days(M, 1);
var nodH = M.visNod.map(function(n){ return M.rootU(n); }), rvLow = Math.min.apply(null, nodH) * .99;
check('the test plant has nodules', M.visNod.length > 3 && rvLow > .005, M.visNod.length + ' ' + rvLow);
// each step, the living share is set just below the shallowest nodule's root, counted on today's root system
// (new roots and nodules keep appearing as the plant grows, so a share fixed at the start would not stay below them)
var fx0 = M.routes.Nfix; for (var k = 0; k < M.DAYL; k++){
  var mnU = Math.min.apply(null, M.visNod.map(function(n){ return M.rootU(n); }).concat([1]));
  M.P.rv = M.visN.filter(function(i){ return M.rootU(i) < mnU; }).length / M.visN.length; M.P.N = 0; M.step(); }
check('with every nodule-bearing root dead (other roots still alive), nodules fix no nitrogen', M.routes.Nfix === fx0 && M.visN.some(function(i){ return M.rootSt(i) > 0; }), M.routes.Nfix - fx0);
function fixDay(sat){ M.preset(0); M.drainFF(); days(M, 1); var f0 = M.routes.Nfix;
  for (var k = 0; k < 2 * M.DAYL; k++){ M.P.N = 0; M.P.Wt = 10; if (sat) for (var b = 0; b < M.NB; b++) M.wBand[b] = Math.ceil(M.TX().pore / M.NB); M.step(); } return M.routes.Nfix - f0; }
var fxOk = fixDay(false), fxSat = fixDay(true);
check('nodules in water-filled soil, short of air, fix far less nitrogen', fxSat < fxOk * .4 && fxOk > 5, fxSat + ' vs ' + fxOk);
// 3.3 nutrients move by the moisture of their own layer: a dried-out topsoil holds them still over moist subsoil
function topMove(dryTop){ M.preset(0); M.drainFF(); M.S.rain = 0;
  var topY = M.G + (M.H - M.G) / M.NB;
  if (dryTop) for (var k = M.parts.length - 1; k >= 0; k--){ var q = M.parts[k]; if (q.t === 'W' && !q.s && (q.y < topY + 6 || q.f)) M.parts.splice(k, 1); }
  M.refreshSoil();
  var mine = []; for (var i = 0; i < 6; i++){ var o = { t: 'N', x: 200 + i * 110, y: M.G + 20, s: 0 }; M.parts.push(o); mine.push([o, o.x, o.y]); }
  for (var k = 0; k < 40; k++) M.step();
  var live = mine.filter(function(m){ return !m[0].s && M.parts.indexOf(m[0]) >= 0; });
  return { n: live.length, d: live.reduce(function(a, m){ return Math.max(a, Math.hypot(m[0].x - m[1], m[0].y - m[2])); }, 0), deep: M.wfps() }; }
var mvDry = topMove(true), mvWet = topMove(false);
check('nitrate in a dried-out topsoil stays where it is, though the soil below is moist', mvDry.n >= 4 && mvDry.d < 1 && mvDry.deep > .3, JSON.stringify(mvDry));
check('the same nitrate in moist topsoil drifts', mvWet.n >= 3 && mvWet.d > 1, JSON.stringify(mvWet));
// 3.4 one root state for the picture and the model: a root drawn dead takes nothing up, and roots short of air are named
var lw = open({ 'rsl-crop': 'legume' }), L9 = lw.M, deadTaken = 0, byState = [0, 0, 0];
L9.preset(byName(/^Waterlogged clay/)); L9.drainFF(); days(L9, 4);
var NS = L9.nodes(), unhook = L9.hookTP(function(q, path, src){ if (src !== 'root') return;
  var i = L9.visN.find(function(j){ return NS[j].x === path[0].x && NS[j].y === path[0].y; }); if (i == null) return; var s = L9.rootSt(i); byState[s]++; if (s === 0) deadTaken++; });
days(L9, 1); unhook(); L9.okey();
var st9 = [0, 0, 0]; L9.visN.forEach(function(i){ st9[L9.rootSt(i)]++; });
check('in waterlogged clay on day five, roots are dead, short of air and working, each by one rule', st9[0] > 0 && st9[1] > 0, st9.join('/'));
check('no root in the dead state takes anything up', deadTaken === 0 && byState[1] + byState[2] > 0, deadTaken + ' ' + byState.join('/'));
check('the picture key names roots short of air', /short of air/.test(lw.d.querySelector('#wkey').textContent), lw.d.querySelector('#wkey').textContent);
// 3.5 the light chart says a dead plant makes no sugar, while keeping the curve for reference
[du9, p].forEach(function(pg){ var X = pg.d.querySelector('#lrc'); ['clientWidth', 'clientHeight'].forEach(function(k, j){ Object.defineProperty(X, k, { configurable: true, value: j ? 260 : 340 }); }); });
D9.preset(byName(/^Waterlogged clay/)); D9.drainFF(); for (var dd = 0; dd < 20 && !D9.P.dead; dd++) days(D9, 1); D9.lcurve();
var lk = Array.prototype.slice.call(du9.d.querySelectorAll('#lkey li')), deadLi = lk.find(function(li){ return /plant has died/.test(li.textContent); });
check('after the plant dies, the light chart key shows that it makes no sugar now', D9.P.dead && deadLi && !deadLi.classList.contains('off'), deadLi ? deadLi.className : 'none');
check('and the light line says the curves are for a living plant', /has died, so its leaves make no sugar/.test(du9.d.querySelector('#ppfd').textContent), du9.d.querySelector('#ppfd').textContent);
M.preset(0); M.drainFF(); M.lcurve(); var lk0 = Array.prototype.slice.call(p.d.querySelectorAll('#lkey li')).find(function(li){ return /plant has died/.test(li.textContent); });
check('a living plant does not show the no-sugar mark', lk0 && lk0.classList.contains('off'));

/* 48. tenth review 4.2: P.rv is the share of the plant's root pieces that are alive, counted literally, and the same
   pieces are alive for uptake, nodules and the drawing */
function liveShare(m){ var a = 0; m.visN.forEach(function(i){ if (m.rootSt(i) > 0) a++; }); return { a: a, n: m.visN.length, s: a / m.visN.length }; }
var dz = open({ 'rsl-crop': 'durian' }), DZ = dz.M;
DZ.preset(byName(/^Waterlogged clay/)); DZ.drainFF(); days(DZ, 5);
var ls5 = liveShare(DZ);
check('waterlogged durian on day five: the living share of root pieces is the root viability', DZ.P.rv < 1 && Math.abs(ls5.s - DZ.P.rv) <= 1 / ls5.n, DZ.P.rv + ' vs ' + ls5.a + '/' + ls5.n);
var dead5 = [], live5 = [], N5 = DZ.nodes(); DZ.visN.forEach(function(i){ (DZ.rootSt(i) ? live5 : dead5).push(N5[i].y); });
var avg = function(l){ return l.reduce(function(a, b){ return a + b; }, 0) / l.length; };
check('and the dead pieces are the deeper ones', dead5.length > 0 && avg(dead5) > avg(live5), avg(dead5) + ' ' + avg(live5));
var rvOk = [1, .9, .685, .5, .2, 0].every(function(rv){ DZ.P.rv = rv; var q = liveShare(DZ); return Math.abs(q.s - rv) <= 1 / q.n; });
check('for any root viability from all alive to all dead, that share of the pieces is alive', rvOk);
DZ.P.rv = .5; var ls50 = liveShare(DZ), half = 0, NZ = DZ.nodes();
check('a seedling\'s shallow roots die too: with half the root system dead, half the pieces are drawn dead', Math.abs(ls50.s - .5) <= 1 / ls50.n, ls50.a + '/' + ls50.n);

/* 49. launch check: in Living soil the plant keeps paying its fungi while it grows fast, so phosphate never runs out
   (growth used to spend the partners' sugar, the fungi died back for a day and the leaves turned purple around day 4) */
var lp = open(), LM = lp.M, minMy = 1, minPs = 1, unpaid = 0, overBudget = 0;
LM.preset(0); LM.drainFF();
for (var k = 0; k < 8 * LM.DAYL && LM.P.bio < 99.5; k++){
  var paid0 = LM.routes.Cpaid; LM.step();
  if (LM.routes.Cpaid <= paid0) unpaid++;
  if (LM.P.alloc > LM.P.C + 1e-9) overBudget++;
  minMy = Math.min(minMy, LM.lv.myco); minPs = Math.min(minPs, LM.limA.phosphorus == null ? 1 : LM.limA.phosphorus);
}
check('Living soil: the fungi are paid every step while the plant grows', unpaid === 0, unpaid + ' unpaid steps');
check('Living soil: the fungi stay well established (no die-back while the plant grows fast)', minMy > .9, minMy);
check('Living soil: phosphorus never holds growth back, so the leaves stay green', minPs > .95, minPs);
check('the partner budget is never more than the sugar in store', overBudget === 0, overBudget);
LM.preset(byName(/^Soil without partners/)); LM.drainFF(); days(LM, 1);
check('Soil without partners is still held back by phosphorus (short, purple plant)', LM.limA.phosphorus < .5 && LM.P.bio < 50, LM.limA.phosphorus + ' ' + LM.P.bio);

/* 43. the whole state, now with the soil water, organic matter, averaged limits, locked phosphate, the crop and pending fertiliser */
check('the full state lists the new parts of the model', ['omF=', 'soilW=', 'pondW=', 'limA=', 'pFix=', 'crop=', 'pend=['].every(function(k){ return M.state().indexOf(k) >= 0; }), M.state().slice(0, 200));
console.log((n - fails) + '/' + n + ' checks passed');
process.exit(fails ? 1 : 0);
})().catch(function(e){ console.log('FAIL crashed: ' + (e && e.stack || e)); process.exit(1); });
