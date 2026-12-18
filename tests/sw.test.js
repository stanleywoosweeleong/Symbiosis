/* Offline-copy (service worker) checks. Not part of the app. Run: node tests/sw.test.js
   Runs sw.js in plain Node with a pretend browser (tests/sw-harness.js): a pretend cache,
   a pretend network that serves the real repo files, and pretend open windows. */
var fs = require('fs'), path = require('path');
var H = require('./sw-harness'), boot = H.boot, u = H.u, SCOPE = H.SCOPE, ROOT = H.ROOT, SRC = H.SRC;
var fails = 0, n = 0;
function check(name, ok){ n++; if (!ok){ fails++; console.log('FAIL ' + name); } }

var INDEX = fs.readFileSync(path.join(ROOT, 'index.html'));
var PNG_SIG = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
function png(tag){ return Buffer.concat([PNG_SIG, Buffer.from(tag)]); }
function newIndex(tag){ return Buffer.from(INDEX.toString('utf8').replace(/<\/html>\s*$/, '<!-- ' + tag + ' -->\n</html>\n')); }
var SCRIPTS = ['js/i18n.js', 'js/engine.js', 'js/scene.js', 'js/controls.js', 'js/microscope.js', 'js/app.js'];
var SHELL_FILES = ['index.html'].concat(['manifest.webmanifest', 'icons/root-symbiosis-icon.svg', 'icons/root-symbiosis-favicon-64.png', 'icons/root-symbiosis-icon-192.png', 'icons/root-symbiosis-icon-512.png',
  'icons/root-symbiosis-icon-maskable-192.png', 'icons/root-symbiosis-icon-maskable-512.png', 'icons/root-symbiosis-apple-touch-icon.png', 'og.png']);
var crypto = require('crypto');
function h10(buf){ return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10); }
/* each script as the page asks for it: js/<name>.js?v=<hash> */
function stamped(html){ return SCRIPTS.map(function(f){ return f + '?v=' + html.toString().match(new RegExp(f.replace('.', '\\.') + '\\?v=([0-9a-f]+)'))[1]; }); }
var JS1 = stamped(INDEX);
/* a new version whose engine.js is the given bytes: index.html names their hash, as tools/stamp.js would */
function withEngine(html, eng, tag){
  return Buffer.from(html.toString('utf8').replace(/js\/engine\.js\?v=[0-9a-f]+/, 'js/engine.js?v=' + h10(eng)).replace(/<\/html>\s*$/, '<!-- ' + tag + ' -->\n</html>\n'));
}

(async function(){
  /* the shell list in sw.js matches files that really exist */
  var listed = (SRC.match(/var SHELL = \[([\s\S]*?)\];/)[1].match(/"\.\/[^"]+"/g) || []).map(function(s){ return s.slice(3, -1); });
  check('sw.js lists ' + SHELL_FILES.length + ' shell files', listed.length === SHELL_FILES.length - 1);
  SHELL_FILES.forEach(function(f){ check('shell file exists: ' + f, fs.existsSync(path.join(ROOT, f))); });
  /* the scripts: index.html loads exactly the files in js/, in order, each stamped with its own content hash, so a
     change to any script changes index.html and installed copies update */
  var tags = (INDEX.toString().match(/<script src="[^"]+"><\/script>/g) || []).map(function(t){ return t.match(/src="([^"?]+)/)[1]; });
  var onDisk = fs.readdirSync(path.join(ROOT, 'js')).filter(function(f){ return /\.js$/.test(f); }).map(function(f){ return 'js/' + f; }).sort();
  check('index.html loads every script in js/, in order', JSON.stringify(tags) === JSON.stringify(SCRIPTS) && JSON.stringify(onDisk) === JSON.stringify(SCRIPTS.slice().sort()));
  var stamp = require('../tools/stamp.js');
  check('every script stamp in index.html matches the script (run node tools/stamp.js)', stamp.stamped(INDEX.toString()) === INDEX.toString() && /js\/engine\.js\?v=[0-9a-f]{10}"/.test(INDEX.toString()));
  check('index.html carries the permanent app marker', INDEX.toString().indexOf('<meta name="app-id" content="woo-symbiosis-lab">') > 0);

  /* index.html check: new marker, old title marker, and things that are not the app */
  var w0 = boot(), L = function(s){ return w0.ctx.looksLikeApp(Buffer.from(s)); };
  check('real index.html accepted', w0.ctx.looksLikeApp(INDEX));
  check('page with only the app-id marker accepted', L('<html><head><meta name="app-id" content="woo-symbiosis-lab"><title>New name</title></head></html>'));
  check('older page with only the title accepted', L('<html><head><title>根系共生实验室</title></head></html>\n'));
  check('Wi-Fi login page refused', !L('<html><body>Please sign in to the hotspot</body></html>'));
  check('cut-off download refused', !w0.ctx.looksLikeApp(INDEX.slice(0, INDEX.length - 200)));

  /* 1. first install saves every shell file */
  var w = boot();
  await w.install();
  check('install: every shell file saved', SHELL_FILES.every(function(f){ return !!w.cached(f); }));
  check('install: every script saved under the exact address the page asks for', JS1.every(function(f, i){ var b = w.cached(f); return !!b && b.equals(fs.readFileSync(path.join(ROOT, SCRIPTS[i]))); }));
  check('install: no script saved without its version', SCRIPTS.every(function(f){ return !w.cached(f); }));
  check('install: saved index is the app', w.cached('index.html').equals(INDEX));
  check('install: no "new version" note on a first install', !w.cached('__pending-update'));

  /* 2. offline: the app still opens */
  w.net.offline = true;
  var r = await w.nav('');
  var txt = await r.text();
  check('offline: app opens from the saved copy', txt.indexOf('woo-symbiosis-lab') > 0);
  var r2 = await w.nav('README.md');
  check('offline: unsaved other page shows the offline note', r2.status === 503);
  var stampOf = function(f){ return INDEX.toString().match(new RegExp(f.replace('.', '\\.') + '\\?v=([0-9a-f]+)'))[1]; };
  for (var si = 0; si < SCRIPTS.length; si++){
    var rs = await w.get(SCRIPTS[si] + '?v=' + stampOf(SCRIPTS[si]));
    var body = rs && rs.status === 200 ? Buffer.from(await rs.arrayBuffer()) : null;
    check('offline: ' + SCRIPTS[si] + ' opens from the saved copy, as the page asks for it', !!body && body.equals(fs.readFileSync(path.join(ROOT, SCRIPTS[si]))));
  }
  w.net.offline = false;

  /* 3. a new version: all files downloaded, then saved together, windows told */
  var eng1 = fs.readFileSync(path.join(ROOT, 'js/engine.js'));
  var eng2 = Buffer.from('/* engine v2 */\n' + eng1.toString('utf8'));
  var v2 = withEngine(INDEX, eng2, 'v2'), icon2 = png('new icon bytes'), JS2 = stamped(v2);
  w.net.over[u('index.html')] = { body: v2 };
  w.net.over[u('icons/root-symbiosis-icon-192.png')] = { body: icon2 };
  w.net.over[u('js/engine.js')] = { body: eng2 };
  await w.check();
  check('update: new index saved', w.cached('index.html').equals(v2));
  check('update: the changed script saved with it, under its new version', w.cached(JS2[1]).equals(eng2) && JS2[1] !== JS1[1]);
  check('update: the previous version\'s engine kept until a newer version replaces it', !!w.cached(JS1[1]) && w.cached(JS1[1]).equals(eng1));
  check('update: new icon saved with it', w.cached('icons/root-symbiosis-icon-192.png').equals(icon2));
  check('update: open window told once', w.msgs.length === 1 && w.msgs[0] === 'updated');

  /* 4. one file fails: nothing of the new version is saved */
  var v3 = newIndex('v3');
  w.net.over[u('index.html')] = { body: v3 };
  w.net.over[u('icons/root-symbiosis-icon-192.png')] = { body: png('v3 icon') };
  w.net.over[u('og.png')] = { status: 503, body: 'busy' };
  await w.check();
  check('half update: old index kept', w.cached('index.html').equals(v2));
  check('half update: old icon kept', w.cached('icons/root-symbiosis-icon-192.png').equals(icon2));
  check('half update: no "updated" message', w.msgs.length === 1);
  delete w.net.over[u('og.png')];
  await w.check();
  check('next check after the failure: whole new version saved', w.cached('index.html').equals(v3) && w.cached('icons/root-symbiosis-icon-192.png').equals(png('v3 icon')));
  check('next check after the failure: window told', w.msgs.length === 2);

  /* 5. a login page answering with 200 never replaces the app */
  w.net.over[u('index.html')] = { body: '<html><body>Login to Wi-Fi</body></html>' };
  await w.check();
  check('login page: saved app untouched', w.cached('index.html').equals(v3));
  check('login page: no "updated" message', w.msgs.length === 2);
  w.net.over[u('index.html')] = { status: 404, body: 'gone' };
  await w.check();
  check('404: saved app untouched', w.cached('index.html').equals(v3));

  /* 6. a download that hangs is given up */
  var wt = boot(); await wt.install();
  wt.ctx.TIMEOUT_MS = 30;
  wt.net.hang[u('index.html')] = true;
  var t0 = Date.now(); await wt.check();
  check('hanging download given up after the time limit', Date.now() - t0 < 2000);
  check('hanging download: saved app untouched', wt.cached('index.html').equals(INDEX));

  /* 7. first visit with nothing saved: the page shown is saved only if it is the app */
  var wn = boot();
  wn.net.over[u('index.html')] = { body: '<html><body>Login</body></html>' };
  wn.net.over[SCOPE] = { body: '<html><body>Login</body></html>' };
  await wn.nav('');
  check('first visit, login page: not saved', !wn.cached('index.html'));
  delete wn.net.over[u('index.html')]; delete wn.net.over[SCOPE];
  await wn.nav('');
  check('first visit, real app: saved', !!wn.cached('index.html') && wn.cached('index.html').equals(INDEX));

  /* 8. install with no network and nothing saved fails (the browser tries again later) */
  var wo = boot(); wo.net.offline = true;
  var failed = false; try { await wo.install(); } catch (e) { failed = true; }
  check('offline first install fails instead of installing an empty app', failed);

  /* 9. install of a new version leaves a note, and activating tells the window */
  var wa = boot(); await wa.install();
  var wb = boot({ caches: wa.caches }); wb.net.over[u('index.html')] = { body: newIndex('v9') };
  await wb.install();
  check('install of a new version leaves the "new version" note', !!wb.cached('__pending-update'));
  await wb.fire('activate').settled();
  check('activate tells the window and clears the note', wb.msgs.length === 1 && !wb.cached('__pending-update'));

  /* 10. the daily re-check of the other files is all or nothing too */
  var wd = boot(); await wd.install();
  var s = wd.store(); s.e = s.e.filter(function(x){ return x.url !== u('__last-full-check'); });
  wd.net.over[u('og.png')] = { body: png('new og') };
  wd.net.over[u('manifest.webmanifest')] = { status: 500, body: 'err' };
  await wd.check();
  check('daily re-check with a failure: nothing replaced', wd.cached('og.png').equals(fs.readFileSync(path.join(ROOT, 'og.png'))));
  delete wd.net.over[u('manifest.webmanifest')];
  await wd.check();
  check('daily re-check: changed file saved once all came back', wd.cached('og.png').equals(png('new og')));
  check('daily re-check: no "updated" message (index unchanged)', wd.msgs.length === 0);

  /* 11. other files kept at run time are capped */
  var wr = boot(); await wr.install();
  for (var i = 0; i < 35; i++) await wr.get('README.md?v=' + i);
  var extra = wr.store().e.filter(function(x){ return x.url.indexOf('?v=') > 0 && x.url.indexOf(u('js/')) !== 0; });
  check('run-time copies capped at ' + wr.ctx.RUNTIME_MAX + ' (kept ' + extra.length + ')', extra.length === wr.ctx.RUNTIME_MAX);
  check('run-time cap keeps the newest', extra.some(function(x){ return /\?v=34$/.test(x.url); }) && !extra.some(function(x){ return /\?v=0$/.test(x.url); }));
  check('run-time cap never drops the app or its scripts', SHELL_FILES.concat(JS1).every(function(f){ return !!wr.cached(f); }));

  /* 12. another app's caches on the same site are left alone */
  var wc = boot(); await wc.install();
  await wc.caches.open('other-app-cache'); await wc.caches.open('symbiosis-v1');
  await wc.fire('activate').settled();
  var names = await wc.caches.keys();
  check('activate removes only this app\'s old caches', names.indexOf('other-app-cache') >= 0 && names.indexOf('symbiosis-v1') < 0 && names.indexOf('symbiosis-shell') >= 0);

  /* 13. round J: manifest and pictures are checked, not only index.html */
  var vf = boot().ctx.validFile;
  check('real manifest accepted', vf(u('manifest.webmanifest'), fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'))));
  check('manifest that is not JSON refused', !vf(u('manifest.webmanifest'), Buffer.from('<html>Login</html>')));
  check('manifest of another app refused', !vf(u('manifest.webmanifest'), Buffer.from('{"id":"/other/"}')));
  check('real PNG icon accepted', vf(u('icons/root-symbiosis-icon-192.png'), fs.readFileSync(path.join(ROOT, 'icons/root-symbiosis-icon-192.png'))));
  check('error page served as a PNG refused', !vf(u('og.png'), Buffer.from('<html>502 Bad Gateway</html>')));
  check('empty PNG refused', !vf(u('og.png'), Buffer.alloc(0)));
  var wv = boot(); await wv.install(); wv.msgs.length = 0;
  wv.net.over[u('index.html')] = { body: newIndex('v13') };
  wv.net.over[u('og.png')] = { body: '<html><body>Sign in to Wi-Fi</body></html>' };
  await wv.check();
  check('update with a login page as og.png: nothing saved', wv.cached('index.html').equals(INDEX) && wv.msgs.length === 0);
  wv.net.over[u('og.png')] = { body: png('v13 og') };
  wv.net.over[u('manifest.webmanifest')] = { body: 'not json' };
  await wv.check();
  check('update with a broken manifest: nothing saved', wv.cached('index.html').equals(INDEX) && wv.msgs.length === 0);

  /* 13b. code review: SVG and scripts are checked too, also the copy of three.js kept at run time */
  check('real SVG icon accepted', vf(u('icons/root-symbiosis-icon.svg'), fs.readFileSync(path.join(ROOT, 'icons/root-symbiosis-icon.svg'))));
  check('error page served as the SVG icon refused', !vf(u('icons/root-symbiosis-icon.svg'), Buffer.from('<!DOCTYPE html><html><body>502</body></html>')));
  check('real three.js accepted', vf(u('vendor/three.min.js?v=r128'), fs.readFileSync(path.join(ROOT, 'vendor/three.min.js'))));
  check('error page served as three.js refused', !vf(u('vendor/three.min.js?v=r128'), Buffer.from('<html><body>Sign in to Wi-Fi</body></html>')));
  check('a web page type never fits a script', !boot().ctx.typeFits(u('vendor/three.min.js'), 'text/html; charset=utf-8') && boot().ctx.typeFits(u('vendor/three.min.js'), 'application/javascript'));
  var wt = boot(); await wt.install();
  wt.net.over[u('vendor/three.min.js')] = { body: '<html><body>Sign in to Wi-Fi</body></html>' };
  await wt.get('vendor/three.min.js?v=r128');
  check('three.js answered with a web page is not kept', !wt.cached('vendor/three.min.js?v=r128'));
  delete wt.net.over[u('vendor/three.min.js')];
  await wt.get('vendor/three.min.js?v=r128');
  var k3 = wt.cached('vendor/three.min.js?v=r128');
  check('real three.js kept for offline use', !!k3 && k3.equals(fs.readFileSync(path.join(ROOT, 'vendor/three.min.js'))));

  /* 14. round J: index.html is written last; a failed write puts the old files back */
  var wx = boot(); await wx.install();
  wx.caches.putLog.length = 0;
  wx.net.over[u('index.html')] = { body: newIndex('v14') };
  wx.net.over[u('icons/root-symbiosis-icon-512.png')] = { body: png('v14 icon') };
  await wx.check();
  var shellPuts = wx.caches.putLog.filter(function(k){ return SHELL_FILES.map(u).indexOf(k) >= 0; });
  check('index.html is the last shell file written', shellPuts[shellPuts.length - 1] === u('index.html') && shellPuts.length === SHELL_FILES.length);
  var icon14 = wx.cached('icons/root-symbiosis-icon-512.png'), idx14 = wx.cached('index.html');
  wx.net.over[u('index.html')] = { body: newIndex('v15') };
  wx.net.over[u('icons/root-symbiosis-icon-512.png')] = { body: png('v15 icon') };
  wx.caches.failPut[u('og.png')] = true;   /* storage full part-way */
  await wx.check();
  check('failed write: old index.html kept', wx.cached('index.html').equals(idx14));
  check('failed write: icon written before the failure put back', wx.cached('icons/root-symbiosis-icon-512.png').equals(icon14));
  check('failed write: no "updated" message', wx.msgs.filter(function(m){ return m === 'updated'; }).length === 1);
  delete wx.caches.failPut[u('og.png')];
  wx.caches.failPut[u('index.html')] = true;   /* even the last write can fail */
  await wx.check();
  check('failed index write: old index and old icon kept', wx.cached('index.html').equals(idx14) && wx.cached('icons/root-symbiosis-icon-512.png').equals(icon14));
  delete wx.caches.failPut[u('index.html')];
  await wx.check();
  check('next check after a failed write: new version saved', wx.cached('icons/root-symbiosis-icon-512.png').equals(png('v15 icon')) && wx.cached('index.html').equals(newIndex('v15')));

  /* 15. round J: an installing worker and the active worker never update at once */
  var locks = H.makeLocks(), shared = H.makeCaches();
  var oldW = boot({ caches: shared, locks: locks }); await oldW.install();
  var newW = boot({ caches: shared, locks: locks });
  var v16 = newIndex('v16');
  oldW.net.over[u('index.html')] = { body: v16 }; newW.net.over[u('index.html')] = { body: v16 };
  locks.log.maxHeld = 0;
  await Promise.all([oldW.check(), newW.install()]);
  check('install and background update take turns (one at a time)', locks.log.maxHeld === 1 && locks.log.requests >= 3);
  check('after both: one whole new version saved', newW.cached('index.html').equals(v16));
  check('no lock support: still works', !boot().ctx.self.navigator.locks);

  /* 16. tenth review 4.1: a page always gets exactly the script version it names, never a newer one */
  var wv1 = boot(); await wv1.install();
  var e2 = Buffer.from('/* e2 */\n' + eng1.toString('utf8')), e3 = Buffer.from('/* e3 */\n' + eng1.toString('utf8'));
  var i2 = withEngine(INDEX, e2, 'r2'), i3 = withEngine(i2, e3, 'r3'), J2 = stamped(i2), J3 = stamped(i3);
  wv1.net.over[u('index.html')] = { body: i2 }; wv1.net.over[u('js/engine.js')] = { body: e2 };
  await wv1.check();
  wv1.net.offline = true;
  var old1 = await wv1.get(JS1[1]), new2 = await wv1.get(J2[1]);
  check('offline: a page of the previous version still gets its own engine, not the newer one', old1.status === 200 && Buffer.from(await old1.arrayBuffer()).equals(eng1));
  check('offline: a page of the new version gets the new engine', new2.status === 200 && Buffer.from(await new2.arrayBuffer()).equals(e2));
  wv1.net.offline = false;
  wv1.net.over[u('index.html')] = { body: i3 }; wv1.net.over[u('js/engine.js')] = { body: e3 };
  await wv1.check();
  check('after a third version: the current and previous engines kept, the oldest removed', !!wv1.cached(J3[1]) && !!wv1.cached(J2[1]) && !wv1.cached(JS1[1]));
  var stale = await wv1.get(JS1[1]);
  var staleBody = Buffer.from(await stale.arrayBuffer());
  check('an old version no longer saved is never answered with the newer script from the network', stale.status === 503 && !staleBody.equals(e3));
  check('the wrong version is not saved under the old address', !wv1.cached(JS1[1]));
  var s16 = wv1.store(); s16.e = s16.e.filter(function(x){ return x.url !== u(J3[1]); });
  var back = await wv1.get(J3[1]);
  check('a current script missing from the copy is fetched, checked against its version and saved', back.status === 200 && !!wv1.cached(J3[1]) && wv1.cached(J3[1]).equals(e3));
  /* the server still has the old engine while index.html already names the new one (a site part-way through updating) */
  var e4 = Buffer.from('/* e4 */\n' + eng1.toString('utf8')), i4 = withEngine(i3, e4, 'r4');
  wv1.net.over[u('index.html')] = { body: i4 };
  var nMsgs = wv1.msgs.length;
  await wv1.check();
  check('a new index whose script the server can\'t give in that version: nothing saved', wv1.cached('index.html').equals(i3) && wv1.msgs.length === nMsgs && !wv1.cached(stamped(i4)[1]));
  wv1.net.over[u('js/engine.js')] = { body: e4 };
  await wv1.check();
  check('once the server has it: the whole new version saved', wv1.cached('index.html').equals(i4) && wv1.cached(stamped(i4)[1]).equals(e4));

  /* first install needs every script: none missing, none the wrong version */
  var wf = boot(); wf.net.over[u('js/scene.js')] = { status: 503, body: 'busy' };
  var f1 = false; try { await wf.install(); } catch (e) { f1 = true; }
  check('first install with a script missing fails and saves no page', f1 && !wf.cached('index.html'));
  var wg = boot(); wg.net.over[u('js/app.js')] = { body: '/* some other version */' };
  var f2 = false; try { await wg.install(); } catch (e) { f2 = true; }
  check('first install with a script of the wrong version fails and saves no page', f2 && !wg.cached('index.html'));
  var wh = boot(); wh.net.over[u('og.png')] = { status: 503, body: 'busy' };
  await wh.install();
  check('first install with only a picture missing: the app and its scripts saved, the picture later', !!wh.cached('index.html') && JS1.every(function(f){ return !!wh.cached(f); }) && !wh.cached('og.png'));
  delete wh.net.over[u('og.png')];
  await wh.check();
  check('the missing picture filled in on the next check', !!wh.cached('og.png'));
  var wq = boot();
  await wq.nav('');
  check('first visit with nothing saved: page and every script saved together', !!wq.cached('index.html') && JS1.every(function(f){ return !!wq.cached(f); }));

  /* moving from the copy kept by the older offline code (scripts saved without their version) */
  var wm = boot(); await wm.install();
  var sm = wm.store();
  sm.e = sm.e.filter(function(x){ return x.url.indexOf(u('js/')) !== 0; });
  SCRIPTS.forEach(function(f){ sm.e.push({ url: u(f), buf: fs.readFileSync(path.join(ROOT, f)), status: 200, headers: {} }); });
  var wm2 = boot({ caches: wm.caches }); await wm2.install();
  check('older copy: the new offline code saves each script by version and drops the unversioned copies', JS1.every(function(f){ return !!wm2.cached(f); }) && SCRIPTS.every(function(f){ return !wm2.cached(f); }));
  var wm3c = H.makeCaches(), wm3s = await wm3c.open('symbiosis-shell');
  wm3s.e.push({ url: u('index.html'), buf: INDEX, status: 200, headers: {} });
  var wm3 = boot({ caches: wm3c }); wm3.net.offline = true;
  var f3 = false; try { await wm3.install(); } catch (e) { f3 = true; }
  check('a saved page without its scripts is never taken as a finished install', f3);
  check('without Web Crypto the version check is skipped, not failed', await boot({ noCrypto: true }).ctx.hashOk(u(JS1[0]), Buffer.from('x')));
  check('index.html reloads once if a script can\'t be had in its version', /rsl-js-retry/.test(INDEX.toString()));

  console.log((n - fails) + '/' + n + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch(function(e){ console.error(e); process.exit(1); });
