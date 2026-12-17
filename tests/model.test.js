/* Simulation checks, added after an outside code review. The real index.html runs in jsdom with a
   small hook that lets the test reach the simulation's own variables. Not part of the app.
   Run: node tests/model.test.js */
var P = require('./page-harness');
var fails = 0, n = 0;
function check(name, ok, extra){ n++; if (!ok){ fails++; console.log('FAIL ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : '')); } }

var HOOK = 'preset(0);renderRuns();';
if (P.HTML.indexOf(HOOK) < 0){ console.log('FAIL the test hook is missing from index.html'); process.exit(1); }
var EXPOSE = 'window.__sim={get P(){return P},get S(){return S},get tick(){return tick},get lv(){return lv},get act(){return act},get runs(){return runs},' +
  'get routes(){return routes},get ff(){return ff},PRESETS,SDEF,DAYL,step:()=>step(),preset:i=>preset(i),loop:t=>loop(t),reset:()=>reset(),setRun:v=>{S.run=v},setSpeed:v=>{S.speed=v},sizesByDay:()=>sizesByDay()};';
/* requestAnimationFrame does nothing here, so the test drives the frames itself */
var NORAF = '<script>window.requestAnimationFrame=function(){return 0};window.cancelAnimationFrame=function(){};</script>';
function open(store){
  var html = P.HTML.replace(HOOK, HOOK + EXPOSE).replace('<head>', '<head>' + NORAF);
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
var a1 = grow(0), a2 = grow(3), a3 = grow(0);
check('same scenario, same result', a1 === a3, a1 + ' vs ' + a3);
var w = p.w;
var withDrawings = grow(0, function(){
  w.draw();
  ['hairStep','arbStep','nodStep','xsStep','tipStep','aggStep','ceStep'].forEach(function(f){ if (typeof w[f] === 'function') try { w[f](); } catch (e){} });
});
check('microscope and scene drawings do not change the result', withDrawings === a1, withDrawings + ' vs ' + a1);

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

console.log((n - fails) + '/' + n + ' checks passed');
process.exit(fails ? 1 : 0);
})().catch(function(e){ console.log('FAIL crashed: ' + (e && e.stack || e)); process.exit(1); });
