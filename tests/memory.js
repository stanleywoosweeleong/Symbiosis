/* Memory check for the Root symbiosis lab, in headless Chromium (the only engine that reports its heap).
   Each round does what a long session does: runs the simulation at top speed for many days, picks every
   scenario and every crop, presses Replant, opens every microscope scene in 2D and in 3D, and leaves the
   app and comes back. After each round the memory is cleaned up (garbage collection) and measured.
   A leak shows as memory, event listeners, page elements or 3D objects that keep rising round after round;
   normal use settles after the first rounds. Run: node tests/memory.js */
var http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
var pw = require('playwright');
var ROOT = path.join(__dirname, '..');
var ROUNDS = 8, fails = 0, n = 0;
function check(name, ok, extra){ n++; if (!ok){ fails++; console.log('FAIL memory ' + name + (extra ? ' :: ' + extra : '')); } else console.log('ok   memory ' + name + (extra ? ' (' + extra + ')' : '')); }
var TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
var server = http.createServer(function(req, res){
  var p = decodeURIComponent(req.url.split('?')[0]);
  if (p.indexOf('/Symbiosis/') !== 0){ res.writeHead(404); return res.end(); }
  var f = path.join(ROOT, p.slice('/Symbiosis/'.length) || 'index.html');
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});
var COUNTS = "(function(){ var r = { parts: parts.length, pops: pops.length, drops: drops.length, pend: pend.length, hist: hist.length, days: days.length, runs: runs.length, mp: mp.length,"
  + " canvases: document.querySelectorAll('canvas').length, stored: (localStorage.getItem('" + "rsl-runs" + "') || '').length };"
  + " if (typeof T3 !== 'undefined' && T3){ var i = T3.R.info; r.geo = i.memory.geometries; r.tex = i.memory.textures; r.prog = i.programs ? i.programs.length : 0; r.p3 = T3.parts.length; var k = 0; T3.sc3.traverse(function(){ k++; }); r.obj3 = k; }"
  + " return r; })()";
(async function(){
  await new Promise(function(r){ server.listen(0, '127.0.0.1', r); });
  var BASE = 'http://127.0.0.1:' + server.address().port + '/Symbiosis/';
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'symbiosis-mem-'));
  var ctx = await pw.chromium.launchPersistentContext(dir, (function(){ var d = Object.assign({}, pw.devices['Pixel 7'] || pw.devices['Pixel 5']); delete d.defaultBrowserType; return d; })());
  var page = ctx.pages()[0] || await ctx.newPage();
  var errs = [], cons = {}; page.on('pageerror', function(e){ errs.push(e.message); });
  page.on('console', function(m){ if (/GL Driver Message/.test(m.text())) return; /* the test machine's software graphics, not the app */ var k = m.type() + ': ' + m.text().slice(0, 120); cons[k] = (cons[k] || 0) + 1; });
  var cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(BASE); await page.waitForTimeout(800);
  if (await page.isVisible('#langpick [data-lang="zh"]')) await page.click('#langpick [data-lang="zh"]');
  await page.waitForTimeout(500);
  var MS = await page.evaluate('Object.keys(MTX)'), CR = await page.evaluate('CROPS'), NP = await page.evaluate('PRESETS.length');
  console.log('microscope scenes ' + MS.join(',') + '; crops ' + CR.join(',') + '; scenarios ' + NP);

  async function sample(){
    for (var g = 0; g < 3; g++){ await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(150); }
    var h = await cdp.send('Runtime.getHeapUsage'), m = (await cdp.send('Performance.getMetrics')).metrics, M = {};
    m.forEach(function(x){ M[x.name] = x.value; });
    /* every live object of a kind, on the page or cut off from it, as the browser counts them */
    async function live(proto){
      var p = await cdp.send('Runtime.evaluate', { expression: proto, objectGroup: 'mem' });
      if (!p.result.objectId) return null;
      var a = await cdp.send('Runtime.queryObjects', { prototypeObjectId: p.result.objectId, objectGroup: 'mem' });
      var c = await cdp.send('Runtime.callFunctionOn', { objectId: a.objects.objectId, functionDeclaration: 'function(){ return this.length; }', returnByValue: true });
      return c.result.value;
    }
    var L = { canvasEls: await live('HTMLCanvasElement.prototype'), imgEls: await live('HTMLImageElement.prototype'),
      shapes3: await live('window.THREE ? THREE.BufferGeometry.prototype : undefined'), objects3: await live('window.THREE ? THREE.Object3D.prototype : undefined'),
      textures3: await live('window.THREE ? THREE.Texture.prototype : undefined'), materials3: await live('window.THREE ? THREE.Material.prototype : undefined') };
    await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'mem' });
    return Object.assign(L, { heapMB: +(h.usedSize / 1048576).toFixed(2), listeners: M.JSEventListeners, nodes: M.Nodes }, await page.evaluate(COUNTS));
  }
  async function frames(ms){ await page.waitForTimeout(ms); }
  async function round(){
    /* 1. a long run at top speed: about 15 simulated days, drawn as it goes */
    await page.evaluate(function(){ document.querySelector('#scene').scrollIntoView({ block: 'center' }); S.speed = 6; if (!S.run) document.querySelector('#play').click(); });
    for (var k = 0; k < 6; k++){ await page.evaluate('for (var i = 0; i < 300; i++) step()'); await frames(250); }
    await page.click('#fertN'); await page.click('#fertP'); await page.click('#fertK'); await frames(400);
    /* 2. every scenario, with its fast-forward, and a moment of drawing */
    for (var i = 0; i < NP; i++){ await page.evaluate(function(i){ preset(i); while (ff > 0){ step(); ff--; } }, i); await frames(80); }
    /* 3. every crop, then Replant a few times */
    for (var c = 0; c < CR.length; c++){ await page.click('#cr-' + CR[c]); await frames(80); }
    for (var r = 0; r < 3; r++){ await page.click('#reset'); await frames(80); }
    /* 4. every microscope scene, in 2D and then in 3D */
    await page.evaluate(function(){ document.querySelector('#micro').scrollIntoView({ block: 'center' }); });
    for (var s = 0; s < MS.length; s++){ await page.evaluate(function(k){ openMicro(k); }, MS[s]); await frames(300); }
    await page.click('#m3d');
    await page.waitForFunction(function(){ return !!(window.THREE && typeof T3 !== 'undefined' && T3 && T3.g); }, null, { timeout: 20000 });
    for (s = 0; s < MS.length; s++){ await page.evaluate(function(k){ openMicro(k); }, MS[s]); await frames(400); }
    await page.click('#m3d'); await frames(200);
    /* 5. leave the app and come back three times, as when switching to WhatsApp */
    for (var w = 0; w < 3; w++){
      await page.evaluate(function(){ document.querySelector('#scene').style.display = 'none'; dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); document.dispatchEvent(new Event('visibilitychange')); });
      await frames(300);
      await page.evaluate(function(){ document.querySelector('#scene').style.display = ''; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); document.dispatchEvent(new Event('visibilitychange')); });
      await frames(300);
    }
  }


  /* where the memory goes: objects by kind, from two heap snapshots */
  async function snap(){
    var chunks = []; var on = function(e){ chunks.push(e.chunk); };
    cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
    for (var g = 0; g < 3; g++) await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
    var H = JSON.parse(chunks.join('')), F = H.snapshot.meta.node_fields, T = H.snapshot.meta.node_types[0], N = H.nodes, S = H.strings, W = F.length;
    var it = F.indexOf('type'), iname = F.indexOf('name'), isz = F.indexOf('self_size'), out = {};
    for (var j = 0; j < N.length; j += W){ var k = T[N[j + it]] + ':' + String(S[N[j + iname]]).slice(0, 60); var o = out[k] || (out[k] = [0, 0]); o[0]++; o[1] += N[j + isz]; }
    var iid = F.indexOf('id'), ids = new Set(); for (var j2 = 0; j2 < N.length; j2 += W) ids.add(N[j2 + iid]);
    return { agg: out, ids: ids, H: H };
  }
  /* the shortest chain of references that keeps a new object alive, from the page's roots */
  function why(B, A, names){
    var H = B.H, F = H.snapshot.meta.node_fields, W = F.length, N = H.nodes, E = H.edges, S = H.strings, EF = H.snapshot.meta.edge_fields, EW = EF.length;
    var ET = H.snapshot.meta.edge_types[0], NT = H.snapshot.meta.node_types[0];
    var iec = F.indexOf('edge_count'), iname = F.indexOf('name'), iid = F.indexOf('id'), it = F.indexOf('type');
    var ety = EF.indexOf('type'), en = EF.indexOf('name_or_index'), eto = EF.indexOf('to_node'), nn = N.length / W;
    var first = new Int32Array(nn + 1), e = 0; for (var i = 0; i < nn; i++){ first[i] = e; e += N[i * W + iec] * EW; } first[nn] = e;
    var par = new Int32Array(nn).fill(-1), pe = new Int32Array(nn).fill(-1), q = [0]; par[0] = 0;
    for (var h = 0; h < q.length; h++){ var v = q[h]; for (var x = first[v]; x < first[v + 1]; x += EW){ var t = ET[E[x + ety]]; if (t === 'weak') continue; var to = E[x + eto] / W; if (par[to] < 0){ par[to] = v; pe[to] = x; q.push(to); } } }
    var label = function(i){ return NT[N[i * W + it]] + ':' + String(S[N[i * W + iname]]).slice(0, 40); };
    names.forEach(function(nm){ var shown = 0;
      for (var i = 0; i < nn && shown < 2; i++){ if (String(S[N[i * W + iname]]) !== nm || A.ids.has(N[i * W + iid]) || par[i] < 0) continue; shown++;
        var path = [], c = i, guard = 0; while (c !== 0 && guard++ < 40){ var x = pe[c], t = ET[E[x + ety]], nmx = (t === 'element' || t === 'hidden') ? '[' + E[x + en] + ']' : String(S[E[x + en]]); path.unshift(nmx + ' -> ' + label(c)); c = par[c]; }
        console.log('  kept alive: ' + nm + '\n    ' + path.slice(-14).join('\n    ')); } });
  }
  async function domKinds(){ return page.evaluate(function(){ var m = {}; document.querySelectorAll('*').forEach(function(e){ var p = e.parentElement, k = e.tagName + ' in ' + (p ? (p.id ? '#' + p.id : p.tagName + (p.className ? '.' + String(p.className).split(' ')[0] : '')) : '-'); m[k] = (m[k] || 0) + 1; }); return m; }); }
  function diff(a, b, sz){ return Object.keys(b).map(function(k){ var x = a[k] || (sz ? [0, 0] : 0), y = b[k]; return sz ? [k, y[0] - x[0], y[1] - x[1]] : [k, y - x]; })
    .filter(function(r){ return r[1] > 0 || (sz && r[2] > 0); }).sort(function(p, q){ return sz ? q[2] - p[2] : q[1] - p[1]; }).slice(0, 25); }
  var S0 = await sample(), rows = [S0], snapA, domA;
  console.log('start  ' + JSON.stringify(S0));
  for (var q = 1; q <= ROUNDS; q++){ await round(); var x = await sample(); rows.push(x); console.log('round ' + q + ' ' + JSON.stringify(x)); if (q === 2){ snapA = await snap(); domA = await domKinds(); } }
  if (process.env.MEMDIAG || rows[ROUNDS].heapMB - rows[2].heapMB > 2){ var snapB = await snap(), domB = await domKinds();
    console.log('grew since round 2 (kind, count, bytes):'); diff(snapA.agg, snapB.agg, true).forEach(function(r){ console.log('  ' + r.join('  ')); });
    why(snapB, snapA, ['HTMLCanvasElement', 'CanvasRenderingContext2D', 'mn', 'Float32Array']);
    console.log('page elements added since round 2:'); diff(domA, domB, false).forEach(function(r){ console.log('  ' + r.join('  ')); }); }

  /* judge from round 2 on, after the one-time costs (3D library, its shaders, first pictures) */
  var a = rows[2], b = rows[ROUNDS], low = function(k){ return Math.min(rows[ROUNDS][k], rows[ROUNDS - 1][k], rows[ROUNDS - 2][k]); };
  /* the heap also holds the browser's own compiled code and timing records, which wander by about a megabyte,
     so it gets a loose limit; the exact object counts below are what catch a leak */
  check('heap levels off: ' + a.heapMB + ' MB after round 2, ' + low('heapMB') + ' MB at the lowest of the last three rounds', low('heapMB') <= a.heapMB + 1.5);
  check('no drawing surfaces pile up, on the page or cut off from it', low('canvasEls') <= a.canvasEls + 2, a.canvasEls + ' -> ' + low('canvasEls'));
  check('no run pictures pile up', low('imgEls') <= a.imgEls + 2, a.imgEls + ' -> ' + low('imgEls'));
  check('no old 3D objects, shapes, materials or pictures stay in memory', low('objects3') <= a.objects3 + 15 && low('shapes3') <= a.shapes3 + 10 && low('materials3') <= a.materials3 + 10 && low('textures3') <= a.textures3 + 3,
    ['objects3', 'shapes3', 'materials3', 'textures3'].map(function(k){ return k + ' ' + a[k] + ' -> ' + low(k); }).join(', '));
  check('event listeners stay the same', b.listeners <= a.listeners + 2, a.listeners + ' -> ' + b.listeners);
  /* the browser frees removed page elements in its own time, so the lowest of the last three rounds is used */
  var nl = Math.min(rows[ROUNDS].nodes, rows[ROUNDS - 1].nodes, rows[ROUNDS - 2].nodes);
  check('page elements stay the same', nl <= a.nodes * 1.02 + 20, a.nodes + ' -> ' + nl);
  check('canvases stay the same', b.canvases === a.canvases, a.canvases + ' -> ' + b.canvases);
  check('3D shapes and pictures in the graphics card stay the same', b.geo <= a.geo + 5 && b.tex <= a.tex + 2, 'shapes ' + a.geo + ' -> ' + b.geo + ', pictures ' + a.tex + ' -> ' + b.tex);
  check('3D scene objects stay the same', b.obj3 <= a.obj3 * 1.1 + 10, a.obj3 + ' -> ' + b.obj3);
  check('simulation lists stay bounded', b.hist <= 240 && b.days <= 60 && b.runs <= 3 && b.parts < 3000 && b.pops <= 120, JSON.stringify({ hist: b.hist, days: b.days, runs: b.runs, parts: b.parts, pops: b.pops }));
  check('no page errors', !errs.length, errs.join(' | '));
  check('nothing written to the console (a logged object stays in memory)', !Object.keys(cons).length, Object.keys(cons).map(function(k){ return cons[k] + 'x ' + k; }).join(' | '));
  await ctx.close(); server.close();
  console.log((n - fails) + '/' + n + ' memory checks passed');
  process.exit(fails ? 1 : 0);
})().catch(function(e){ console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
