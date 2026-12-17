/* Real-browser checks through Playwright, on a pretend Android phone (Chromium, Pixel)
   and a pretend iPhone (WebKit, the engine of Safari). Not part of the app.
   Runs in the GitHub test run (.github/workflows/test.yml). To run it yourself:
   npm install && npx playwright install chromium webkit && node tests/e2e.js
   (add "chromium" or "webkit" at the end to run one phone only).
   Serves the repo on a local address under /Symbiosis/, like GitHub Pages, and checks:
    1 first visit: language picker, then the app saved for offline
    2 reopen with no network            3 reopen after closing the browser, offline
    4 a new version: the "new version" toast, and the reload shows it
    5 an update cut off part-way keeps the whole old version
    6 all three languages: header on one line, title never cut off, nothing wider than the screen
    7 the larger-text button at every size, in every language
    8 the 3D microscope loads three.js from the saved copy
    9 sharing and install steps        10 broken saved data
   On the iPhone run, "no network" means the server stops answering, because WebKit under
   Playwright refuses every page load in its own offline mode. */
var http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
var pw = require('playwright');
var ROOT = path.join(__dirname, '..');
var fails = 0, n = 0, TAG = '';
function check(name, ok, extra){ n++; name = TAG + name; if (!ok){ fails++; console.log('FAIL ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : '')); } else console.log('ok   ' + name); }

var TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
var override = {}, broken = {}, down = false;
var server = http.createServer(function(req, res){
  var p = decodeURIComponent(req.url.split('?')[0]);
  if (p.indexOf('/Symbiosis/') !== 0){ res.writeHead(404); return res.end(); }
  var rel = p.slice('/Symbiosis/'.length) || 'index.html';
  if (down || broken[rel]){ req.socket.destroy(); return; }
  if (override[rel] !== undefined){ res.writeHead(200, { 'Content-Type': TYPES[path.extname(rel)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); return res.end(override[rel]); }
  var f = path.join(ROOT, rel);
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()){ res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});
var HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
function version(tag){ return HTML.replace(/<\/html>\s*$/, '<!-- e2e ' + tag + ' -->\n</html>\n'); }
var SHELL = ['index.html', 'manifest.webmanifest', 'icons/root-symbiosis-icon-192.png', 'icons/root-symbiosis-icon-512.png',
  'icons/root-symbiosis-apple-touch-icon.png', 'og.png'];
var CACHE = 'symbiosis-shell';

function phone(name){ var d = Object.assign({}, pw.devices[name]); delete d.defaultBrowserType; return d; }
var RUNS = [
  { tag: 'Android ', engine: 'chromium', opts: phone(pw.devices['Pixel 7'] ? 'Pixel 7' : 'Pixel 5'), install: 'Install on Android' },
  { tag: 'iPhone ', engine: 'webkit', opts: phone(pw.devices['iPhone 14'] ? 'iPhone 14' : 'iPhone 13'), install: 'Install on iPhone or iPad' }
];

async function suite(run, BASE){
  TAG = run.tag; override = {}; broken = {}; down = false;
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'symbiosis-e2e-'));
  var engine = pw[run.engine];
  var ctx = await engine.launchPersistentContext(dir, run.opts);
  var page = ctx.pages()[0] || await ctx.newPage();
  var errs = []; page.on('pageerror', function(e){ errs.push(e.message); });
  async function savedIndexHas(tag){
    return page.evaluate(function(a){ return caches.open(a[0]).then(function(c){ return c.match('./index.html'); })
      .then(function(r){ return r ? r.text() : ''; }).then(function(s){ return s.indexOf(a[1]) >= 0; }); }, [CACHE, tag]);
  }
  async function noNetwork(on){ if (run.engine === 'webkit') down = on; else await ctx.setOffline(on); }
  async function reopenOffline(){
    await noNetwork(true);
    return page.reload().then(function(){ return true; }, function(){
      return page.goto(BASE).then(function(){ return true; }, function(e2){ return String(e2.message).split('\n')[0]; });
    });
  }
  async function askForUpdate(){
    var toast = false;
    for (var t = 0; t < 5 && !toast; t++){
      await page.evaluate(function(){ return navigator.serviceWorker.ready.then(function(r){ r.active.postMessage('check'); }); });
      toast = await page.waitForSelector('#toast:not([hidden])', { timeout: 6000 }).then(function(){ return true; }, function(){ return false; });
    }
    return toast;
  }
  async function pickLang(l){
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }).catch(function(){}), page.click('#langpick [data-lang="' + l + '"]')]);
  }
  /* widest element past the right edge, and the header's title height in lines */
  async function layout(){
    return page.evaluate(function(){
      var W = window.innerWidth, worst = [];
      document.querySelectorAll('body *').forEach(function(el){
        if (el.closest('#langpick,#toast,dialog,[hidden]')) return;
        var r = el.getBoundingClientRect(); if (r.width && r.right > W + 1) worst.push([r.right, el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + ' "' + (el.textContent || '').trim().slice(0, 30) + '"']); });
      worst.sort(function(a, b){ return b[0] - a[0]; });
      var h1 = document.querySelector('#brand h1'), vis = [].filter.call(h1.children, function(s){ return getComputedStyle(s).display !== 'none'; })[0] || h1;
      var lh = parseFloat(getComputedStyle(vis).lineHeight) || parseFloat(getComputedStyle(vis).fontSize) * 1.3;
      var hdr = document.querySelector('header').getBoundingClientRect();
      var btns = ['#fsbtn', '#langbtn', '#themeBtn'].map(function(s){ var r = document.querySelector(s).getBoundingClientRect(); return r.right <= W + 1 && r.width > 0; });
      return { sw: document.documentElement.scrollWidth, W: W, worst: worst.slice(0, 3).map(function(x){ return Math.round(x[0]) + ' ' + x[1]; }).join(' ; '),
        lines: Math.round(vis.getBoundingClientRect().height / lh), title: vis.textContent, clipped: h1.scrollWidth > h1.clientWidth, dbg: [W, h1.scrollWidth, h1.clientWidth, h1.className, Math.round(document.querySelector('.topbar').getBoundingClientRect().width)].join('/'), hdr: Math.round(hdr.height), btns: btns.every(Boolean),
        bodyPx: parseFloat(getComputedStyle(document.querySelector('.intro p') || document.body).fontSize) };
    });
  }

  /* 1. first visit online */
  await page.goto(BASE);
  check('1 first visit: language picker shown', await page.isVisible('#langpick'));
  check('1 first visit: picker shows the title', /根系共生实验室/.test(await page.textContent('#langpick')));
  await pickLang('zh');
  check('1 Chinese picked: picker closed', !(await page.isVisible('#langpick')));
  await page.evaluate(function(){ return navigator.serviceWorker.ready.then(function(){ return true; }); });
  var allSaved = await page.waitForFunction(function(a){
    return caches.open(a[0]).then(function(c){ return Promise.all(a[1].map(function(f){ return c.match('./' + f); })); })
      .then(function(list){ return list.every(Boolean); });
  }, [CACHE, SHELL], { timeout: 30000 }).then(function(){ return true; }, function(){ return false; });
  check('1 first visit: app files saved for offline', allSaved);

  /* 6 + 7. every language, every text size: header on one line, nothing wider than the screen */
  var order = [['zh', '中文'], ['en', 'EN'], ['ms', 'BM']];
  var WIDTHS = [360, 375, 390, 402, 430, 440];
  for (var i = 0; i < order.length; i++){
    if (i){ await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#langbtn')]); }
    var L = order[i][0];
    check('6 ' + L + ': button shows ' + order[i][1], (await page.textContent('#langbtn')) === order[i][1]);
    var main = await page.textContent('main');
    check('6 ' + L + ': no "undefined" on the page', !/undefined|NaN|\[object/.test(main));
    for (var s = 0; s < 3; s++){
      var lay = await layout();
      var tag = '7 ' + L + ' text size ' + (s + 1) + ': ';
      check(tag + 'nothing wider than the screen', lay.sw <= lay.W + 1, lay.sw + '>' + lay.W + ' [' + lay.worst + ']');
      check(tag + 'title on one line, header buttons on screen', lay.lines <= 1 && lay.btns, lay.title + ' lines ' + lay.lines + ' header ' + lay.hdr + 'px');
      if (s === 0) check(tag + 'body text at least 17px', lay.bodyPx >= 17, lay.bodyPx);
      /* the title never ends in "..." on phones from 360 to 440 wide (iPhone SE to Pro Max) */
      var vp = page.viewportSize(), cut = [];
      for (var wi = 0; wi < WIDTHS.length; wi++){
        await page.setViewportSize({ width: WIDTHS[wi], height: vp.height }); await page.waitForTimeout(120);
        await page.waitForFunction(function(){ var h = document.querySelector('#brand h1'); return h.scrollWidth <= h.clientWidth; }, null, { timeout: 2000 }).catch(function(){});
        var lw = await layout(); if (lw.clipped || lw.lines > 1){ var again = await page.evaluate(function(){ var h = document.querySelector('#brand h1'); return h.scrollWidth + '/' + h.clientWidth + '/' + h.className; }); cut.push(WIDTHS[wi] + 'px "' + lw.title + '" ' + lw.dbg + ' refit ' + again); }
      }
      await page.setViewportSize(vp); await page.waitForTimeout(120);
      check(tag + 'title shown whole at 360 to 440 px', !cut.length, cut.join(' ; '));
      await page.click('#fsbtn');
    }
  }
  /* now Malay at normal size; back to English for the rest */
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#langbtn')]);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#langbtn')]);
  check('6 cycled back to English', (await page.textContent('#langbtn')) === 'EN');

  /* 8. the 3D microscope: three.js comes from this site, then from the saved copy */
  var has3d = await page.evaluate(function(){ return !!document.querySelector('#m3'); });
  if (has3d){
    var got3 = await page.evaluate(function(){ return (typeof load3 === 'function') ? new Promise(function(r){ try { load3().then(function(){ r(!!window.THREE); }, function(){ r(false); }); } catch (e){ r(false); } }) : 'no load3'; });
    check('8 three.js loads from vendor/', got3 === true || got3 === 'no load3', got3);
    var saved3 = await page.waitForFunction(function(c){ return caches.open(c).then(function(x){ return x.match('./vendor/three.min.js'); }).then(Boolean); }, CACHE, { timeout: 10000 }).then(function(){ return true; }, function(){ return false; });
    check('8 three.js kept for offline after first use', saved3 || got3 === 'no load3');
  }

  /* 9. sharing and install steps */
  var shareTxt = await page.inputValue('#shareTxt');
  check('9 share message carries the app link', shareTxt.indexOf('stanleywoosweeleong.github.io/Symbiosis/') >= 0, shareTxt);
  await page.fill('#shareTxt', 'Root lab test');
  var wa = await page.getAttribute('#shareWa', 'href');
  check('9 WhatsApp link follows the edited message', wa === 'https://wa.me/?text=' + encodeURIComponent('Root lab test'), wa);
  var steps = await page.evaluate(function(){ return typeof instSteps === 'function' ? instSteps().t : document.getElementById('insth').textContent; });
  if (run.engine === 'webkit'){
    check('9 iPhone: Install button shown', await page.isVisible('#instbtn'));
    await page.click('#instbtn');
    check('9 iPhone: Install opens the Add to Home Screen steps', (await page.textContent('#insth')) === run.install && /Add to Home Screen/.test(await page.textContent('#instol')), await page.textContent('#insth'));
    await page.click('#instX');
  }

  /* 2. reopen with no network */
  var ctl = await page.evaluate(function(){ return !!navigator.serviceWorker.controller; });
  check('2 the offline copy is in charge of this page', ctl);
  var off2 = await reopenOffline();
  check('2 offline reopen: the app opens in English', off2 === true && (await page.textContent('#langbtn')) === 'EN', off2);
  if (off2 === true){
    await page.click('#play'); await page.waitForTimeout(800); await page.click('#play');
    check('2 offline: the simulation runs', /\d/.test(await page.textContent('#day')), await page.textContent('#day'));
  }
  await noNetwork(false);
  if (off2 !== true) await page.goto(BASE);

  /* 4. a new version arrives */
  await page.waitForTimeout(1500);
  override['index.html'] = version('version 2');
  var toast = await askForUpdate();
  check('4 new version: toast shown', toast);
  if (toast){ await Promise.all([page.waitForNavigation({ waitUntil: 'load' }).catch(function(){}), page.click('#toastgo')]); }
  check('4 reload shows the new version', await page.evaluate(function(){ return document.documentElement.outerHTML.indexOf('e2e version 2') >= 0; }));

  /* 5. an update cut off part-way */
  override['index.html'] = version('version 3');
  broken['og.png'] = true;
  await page.evaluate(function(){ return navigator.serviceWorker.ready.then(function(r){ r.active.postMessage('check'); }); });
  await page.waitForTimeout(4000);
  check('5 cut-off update: no toast', !(await page.isVisible('#toast')));
  check('5 cut-off update: saved app is still the whole old version', await savedIndexHas('e2e version 2') && !(await savedIndexHas('e2e version 3')));
  var off5 = await reopenOffline();
  check('5 cut-off update: app still opens offline', off5 === true && await page.isVisible('#brand'), off5);
  await noNetwork(false);
  if (off5 !== true) await page.goto(BASE);
  delete broken['og.png'];
  check('5 next check with a good connection: new version offered', (await askForUpdate()) && await savedIndexHas('e2e version 3'));
  override['index.html'] = '<html><body>Please log in to the Wi-Fi</body></html>';
  await page.evaluate(function(){ return navigator.serviceWorker.ready.then(function(r){ r.active.postMessage('check'); }); });
  await page.waitForTimeout(1500);
  check('login page answering 200 never saved', await savedIndexHas('e2e version 3'));
  delete override['index.html'];

  /* 10. broken saved data */
  await page.evaluate(function(){ localStorage.setItem('rsl-fs', 'big'); localStorage.setItem('rsl-log', '{bad'); localStorage.setItem('rsl-lang', 'constructor'); });
  await page.reload();
  check('10 broken saved data: picker shown, page works', await page.isVisible('#langpick') && await page.isVisible('#brand'));
  await pickLang('en');
  check('no page errors', errs.length === 0, errs.join(' | '));

  /* 3. close the browser, then open the app again with no network */
  await ctx.close();
  ctx = await engine.launchPersistentContext(dir, run.opts);
  page = ctx.pages()[0] || await ctx.newPage();
  await noNetwork(true);
  var opened = await page.goto(BASE).then(function(){ return true; }, function(e){ return String(e.message).split('\n')[0]; });
  check('3 browser closed and reopened offline: the app opens in English', opened === true && await page.isVisible('#brand') && (await page.textContent('#langbtn')) === 'EN', opened);
  await ctx.close();
}

(async function(){
  await new Promise(function(r){ server.listen(0, '127.0.0.1', r); });
  var BASE = 'http://127.0.0.1:' + server.address().port + '/Symbiosis/';
  var only = process.argv[2];
  for (var i = 0; i < RUNS.length; i++){
    if (only && RUNS[i].engine !== only) continue;
    try { await suite(RUNS[i], BASE); }
    catch (e){ n++; fails++; console.log('FAIL ' + RUNS[i].tag + 'stopped: ' + String(e && e.stack || e).slice(0, 600)); }
  }
  server.close();
  console.log((n - fails) + '/' + n + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch(function(e){ console.error(e); try { server.close(); } catch (x) {} process.exit(1); });
