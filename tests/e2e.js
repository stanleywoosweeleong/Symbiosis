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
   11 the scenario wheel: fits beside the picture at every width, language and text size; a drag turns it
      without scrolling the page; a tap steps one
   14 leaving the app and coming back: the clock, picture, nutrient panel and fertiliser buttons still work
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
/* scripts are saved under the exact address the page asks for, js/<name>.js?v=<hash> */
var SHELL = ['index.html'].concat(HTML.match(/js\/[\w-]+\.js\?v=[0-9a-f]{10}/g), ['manifest.webmanifest', 'icons/root-symbiosis-icon-192.png', 'icons/root-symbiosis-icon-512.png',
  'icons/root-symbiosis-apple-touch-icon.png', 'og.png']);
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
  var errs = [], warns = []; page.on('pageerror', function(e){ errs.push(e.message); }); page.on('console', function(m){ if (/failed and was skipped/.test(m.text())) warns.push(m.text()); });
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

  /* the scenario wheel beside the picture on its right, as tall as the picture and covering none of it;
     its name right below the picture, ending under the wheel, whole and on screen */
  async function wheelFit(){
    return page.evaluate(function(){
      var sc = document.querySelector('#scene').getBoundingClientRect(), w = document.querySelector('#swheel').getBoundingClientRect(),
        l = document.querySelector('#scur'), lr = l.getBoundingClientRect(), bad = [];
      if (w.left < sc.right + 2 || w.top < sc.top - 1 || w.bottom > sc.bottom + 1 || w.right > window.innerWidth) bad.push('wheel not beside the picture on the right, or off screen');
      if (w.height < 80) bad.push('wheel only ' + Math.round(w.height) + 'px tall');
      if (w.width < 44) bad.push('wheel only ' + Math.round(w.width) + 'px wide');
      if (sc.width < 240) bad.push('picture only ' + Math.round(sc.width) + 'px wide');
      if (lr.top < sc.bottom - 0.5 || lr.top > sc.bottom + 16) bad.push('name not right below the picture (' + Math.round(lr.top - sc.bottom) + 'px)');
      if (lr.right < w.right - 1 || lr.left < 0 || lr.right > window.innerWidth) bad.push('name not under the wheel or off screen');
      if (l.scrollWidth > l.clientWidth + 1 || l.scrollHeight > l.clientHeight + 1) bad.push('name cut off');
      /* the name has its own strip across the picture and wheel; the keys sit below it, never overlap it, and the two keys sit close together */
      var ks = [].slice.call(document.querySelectorAll('#pkey li, #okey li')), pk = document.querySelectorAll('#pkey li'), ok = document.querySelector('#okey li');
      if (lr.left > sc.left + 1) bad.push('name strip does not start under the picture');
      if (ks.length && ks[0].getBoundingClientRect().top < lr.bottom - 0.5) bad.push('keys start beside the name instead of below it');
      ks.forEach(function(k){ var r = k.getBoundingClientRect();
        if (r.right > lr.left + 0.5 && r.left < lr.right - 0.5 && r.bottom > lr.top + 0.5 && r.top < lr.bottom - 0.5) bad.push('key "' + k.textContent + '" overlaps the name');
        if (r.right > window.innerWidth) bad.push('key "' + k.textContent + '" off screen'); });
      var pl = { top: Math.min(document.querySelector('#play').getBoundingClientRect().top, document.querySelector('#day').getBoundingClientRect().top) }, kb = Math.max.apply(null, ks.map(function(k){ return k.getBoundingClientRect().bottom; }).concat([lr.bottom]));
      if (pl.top - kb > 40) bad.push('empty space of ' + Math.round(pl.top - kb) + 'px between the key and the buttons');
      var wk = [].slice.call(document.querySelectorAll('#wkey li'));
      wk.forEach(function(k){ var r = k.getBoundingClientRect(); if (r.top < sc.top || r.bottom > sc.bottom + 0.5 || r.right > sc.right + 0.5) bad.push('warning "' + k.textContent + '" not inside the picture'); });
      if (pk.length && ok && ok.getBoundingClientRect().top - pk[pk.length - 1].getBoundingClientRect().bottom > 14) bad.push('gap between the two keys ' + Math.round(ok.getBoundingClientRect().top - pk[pk.length - 1].getBoundingClientRect().bottom) + 'px');
      return bad.length ? bad.join(', ') + ' [' + Math.round(sc.width) + 'px "' + l.textContent + '"]' : '';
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
      var vp = page.viewportSize(), cut = [], wfit = [], pt0 = 0;
      for (var wi = 0; wi < WIDTHS.length; wi++){
        await page.setViewportSize({ width: WIDTHS[wi], height: vp.height }); await page.waitForTimeout(120);
        for (var sk = 0; sk < ([360, 390, 440].indexOf(WIDTHS[wi]) >= 0 ? 16 : 1); sk += 1){ /* every scenario name, the longest included */
          await page.evaluate(function(k){ var w = document.querySelector('#swheel'); var e = new KeyboardEvent('keydown', { key: k ? 'ArrowUp' : 'Home', bubbles: true }); w.dispatchEvent(e); }, sk);
          await page.waitForFunction(function(n){ return document.querySelector('#swheel').getAttribute('aria-valuenow') === String(n); }, sk + 1, { timeout: 3000 }).catch(function(){});
          await page.waitForTimeout(sk ? 40 : 120);
          var wf = await wheelFit(); if (wf) wfit.push(WIDTHS[wi] + 'px #' + (sk + 1) + ': ' + wf);
          var pt = await page.evaluate(function(){ return Math.round(document.querySelector('#play').getBoundingClientRect().top + window.scrollY); });
          if (!sk) pt0 = pt; else if (Math.abs(pt - pt0) > 1) wfit.push(WIDTHS[wi] + 'px #' + (sk + 1) + ': buttons below the picture moved ' + (pt - pt0) + 'px when the scenario changed');
        }
        await page.waitForFunction(function(){ var h = document.querySelector('#brand h1'); return h.scrollWidth <= h.clientWidth; }, null, { timeout: 2000 }).catch(function(){});
        var lw = await layout(); if (lw.clipped || lw.lines > 1){ var again = await page.evaluate(function(){ var h = document.querySelector('#brand h1'); return h.scrollWidth + '/' + h.clientWidth + '/' + h.className; }); cut.push(WIDTHS[wi] + 'px "' + lw.title + '" ' + lw.dbg + ' refit ' + again); }
      }
      await page.setViewportSize(vp); await page.waitForTimeout(120);
      check(tag + 'title shown whole at 360 to 440 px', !cut.length, cut.join(' ; '));
      check('11 ' + L + ' text size ' + (s + 1) + ': scenario wheel beside the picture, name fits and nothing below moves at 360 to 440 px', !wfit.length, wfit.slice(0, 4).join(' ; '));
      await page.click('#fsbtn');
    }
  }
  /* now Malay at normal size; back to English for the rest */
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#langbtn')]);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#langbtn')]);
  check('6 cycled back to English', (await page.textContent('#langbtn')) === 'EN');

  /* 11. turning the scenario wheel */
  await page.evaluate(function(){ var w = document.querySelector('#swheel'); w.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); });
  await page.waitForTimeout(700);
  await page.locator('#swheel').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  var wb = await page.locator('#swheel').boundingBox(), y0 = await page.evaluate(function(){ return scrollY; });
  var cx = wb.x + wb.width / 2, cy = wb.y + wb.height / 2;
  await page.mouse.move(cx, cy + 30); await page.mouse.down();
  for (var st = 1; st <= 10; st++) await page.mouse.move(cx, cy + 30 - st * 9);
  await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(900);
  var after = await page.evaluate(function(){ return { n: +document.querySelector('#swheel').getAttribute('aria-valuenow'), y: scrollY, name: document.querySelector('#sname').textContent,
    first: document.querySelector('#slist button[data-i] b').textContent }; });
  check('11 sliding the wheel up moves on to a later scenario', after.n > 1 && after.name !== after.first, JSON.stringify(after));
  check('11 sliding the wheel does not scroll the page', Math.abs(after.y - y0) < 2, y0 + ' -> ' + after.y);
  var nBefore = after.n;
  await page.mouse.click(cx, wb.y + wb.height - 12); await page.waitForTimeout(800);
  var n2 = await page.evaluate(function(){ return +document.querySelector('#swheel').getAttribute('aria-valuenow'); });
  check('11 a tap on the lower half steps to the next scenario', n2 === Math.min(16, nBefore + 1), nBefore + ' -> ' + n2);
  await page.mouse.click(cx, wb.y + 12); await page.waitForTimeout(800);
  var n3 = await page.evaluate(function(){ return +document.querySelector('#swheel').getAttribute('aria-valuenow'); });
  check('11 a tap on the upper half steps back one', n3 === n2 - 1, n2 + ' -> ' + n3);
  var rr = await page.evaluate(function(){
    var li = [].slice.call(document.querySelectorAll('#runl li')), img = document.querySelector('#runl li:nth-child(2) img');
    var saved = []; try { saved = JSON.parse(localStorage.getItem('rsl-runs') || '[]'); } catch (e) {}
    var over = []; li.forEach(function(x){ [].slice.call(x.querySelectorAll('.rt > *, .tag')).forEach(function(e){ if (!e.hidden && e.getBoundingClientRect().right > x.getBoundingClientRect().right + 1) over.push(e.className + ':' + e.textContent); }); });
    return { cards: li.length, img: !!img && /^data:image\/jpeg/.test(img.src) && img.naturalWidth > 0, saved: saved.length, hint: document.querySelector('#rhint').hidden, over: over, log: !!document.querySelector('#log,#logit') };
  });
  check('13 the earlier run is kept by itself beside the run now playing, with a picture', rr.cards >= 2 && rr.img && rr.saved >= 1 && rr.hint, JSON.stringify(rr));
  check('13 run cards keep their text inside the card', !rr.over.length, rr.over.join(' ; '));
  check('13 no experiment log or log button left', !rr.log);
  if (run.engine === 'chromium'){ /* a real finger drag on Android, through the browser's touch input */
    var cdp = await ctx.newCDPSession(page), ty0 = await page.evaluate(function(){ return scrollY; });
    var tp = function(type, y){ return cdp.send('Input.dispatchTouchEvent', { type: type, touchPoints: type === 'touchEnd' ? [] : [{ x: cx, y: y }] }); };
    await tp('touchStart', cy + 30); for (var ts = 1; ts <= 10; ts++){ await tp('touchMove', cy + 30 - ts * 10); await page.waitForTimeout(16); }
    await page.waitForTimeout(150); await tp('touchEnd'); await page.waitForTimeout(900);
    var t4 = await page.evaluate(function(){ return { n: +document.querySelector('#swheel').getAttribute('aria-valuenow'), y: scrollY }; });
    check('11 Android finger drag turns the wheel and leaves the page still', t4.n > n3 && Math.abs(t4.y - ty0) < 2, n3 + ' -> ' + JSON.stringify(t4) + ' from y ' + ty0);
  }

  /* 12. microscope drawings: pinch or double-tap to zoom, a small reset button in the drawing's top-right corner,
     no row of zoom buttons, the drawing edge to edge on a phone; the CEC drawing runs and has no 3D model */
  await page.click('[data-m="hair"]'); await page.locator('#mcv').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  var mz = await page.evaluate(function(){ var c = document.querySelector('#mcv').getBoundingClientRect(), b = document.querySelector('#mreset').getBoundingClientRect();
    return { inCorner: b.right <= c.right + 0.5 && b.right >= c.right - 24 && b.top >= c.top - 0.5 && b.top <= c.top + 24 && b.width <= 52,
      row: !!document.querySelector('#mzin, #mzout, #mrv'), w: c.width, W: document.documentElement.clientWidth, ta: getComputedStyle(document.querySelector('#mcv')).touchAction }; });
  check('12 reset button sits in the drawing\'s top-right corner', mz.inCorner, JSON.stringify(mz));
  check('12 no row of zoom buttons under the drawing', !mz.row);
  check('12 drawing runs edge to edge on a phone', mz.w >= mz.W - 1, mz.w + ' of ' + mz.W);
  var ta = function(){ return page.evaluate(function(){ return document.querySelector('#mcv').style.touchAction; }); };
  var mb = await page.locator('#mcv').boundingBox();
  await page.mouse.dblclick(mb.x + mb.width * .3, mb.y + mb.height * .4); await page.waitForTimeout(200);
  check('12 double-tap zooms the drawing in', (await ta()) === 'none', await ta());
  await page.click('#mreset'); await page.waitForTimeout(150);
  check('12 reset button zooms back out', (await ta()) === 'pan-y', await ta());
  if (run.engine === 'chromium'){ /* a real two-finger pinch on Android */
    var cdp2 = await ctx.newCDPSession(page), py0 = await page.evaluate(function(){ return scrollY; }), mx0 = mb.x + mb.width / 2, my0 = mb.y + mb.height / 2;
    var pin = function(type, d){ return cdp2.send('Input.dispatchTouchEvent', { type: type, touchPoints: type === 'touchEnd' ? [] : [{ x: mx0 - d, y: my0, id: 1 }, { x: mx0 + d, y: my0, id: 2 }] }); };
    await pin('touchStart', 30); for (var pd = 1; pd <= 10; pd++){ await pin('touchMove', 30 + pd * 9); await page.waitForTimeout(16); }
    await pin('touchEnd'); await page.waitForTimeout(200);
    var py1 = await page.evaluate(function(){ return scrollY; });
    check('12 Android two-finger pinch zooms the drawing in and leaves the page still', (await ta()) === 'none' && Math.abs(py1 - py0) < 2, (await ta()) + ' y ' + py0 + ' -> ' + py1);
    await page.click('#mreset'); await page.waitForTimeout(150);
  }
  await page.click('[data-m="cec"]'); await page.waitForTimeout(600);
  var ce = await page.evaluate(function(){ return { vis: !document.querySelector('#mcv').hidden, h: document.querySelector('#mh').textContent, g: document.querySelector('#mguide h4').textContent }; });
  check('12 CEC drawing shown', ce.vis && /CEC/.test(ce.h), JSON.stringify(ce));
  await page.click('#m3d');
  var ce3 = await page.waitForFunction(function(){ return window.THREE && !document.querySelector('#m3').hidden && document.querySelector('#m3 canvas') && document.querySelector('#m3d').classList.contains('on'); }, null, { timeout: 10000 }).then(function(){ return true; }, function(){ return false; });
  await page.waitForTimeout(800);
  check('12 CEC has a 3D view that loads', ce3 && !errs.length, errs.slice(-2).join(' | '));
  await page.click('#m3d'); await page.waitForTimeout(200);
  await page.click('[data-m="hair"]'); await page.waitForTimeout(150);
  await page.click('#scur');
  check('11 tapping the scenario name opens the list of 16', await page.isVisible('#scenDlg') && (await page.locator('#slist button[data-i]').count()) === 16);
  await page.click('#scenX'); await page.waitForTimeout(300);

  /* 8. the 3D microscope: three.js comes from this site, then from the saved copy */
  var has3d = await page.evaluate(function(){ return !!document.querySelector('#m3'); });
  if (has3d){
    var got3 = await page.evaluate(function(){ return (typeof load3 === 'function') ? new Promise(function(r){ try { load3().then(function(){ r(!!window.THREE); }, function(){ r(false); }); } catch (e){ r(false); } }) : 'no load3'; });
    check('8 three.js loads from vendor/', got3 === true || got3 === 'no load3', got3);
    var saved3 = await page.waitForFunction(function(c){ return caches.open(c).then(function(x){ return x.match('./vendor/three.min.js?v=r128'); }).then(Boolean); }, CACHE, { timeout: 10000 }).then(function(){ return true; }, function(){ return false; });
    check('8 three.js kept for offline after first use', saved3 || got3 === 'no load3');
  }

  /* 9. sharing and install steps */
  var shareTxt = await page.inputValue('#shareTxt');
  check('9 share message carries the app link', shareTxt.indexOf('stanleywoosweeleong.github.io/Symbiosis/') >= 0, shareTxt);
  await page.fill('#shareTxt', 'Root lab test');
  var wa = await page.getAttribute('#shareWa', 'href');
  check('9 WhatsApp link follows the edited message', wa === 'https://wa.me/?text=' + encodeURIComponent('Root lab test'), wa);
  await page.click('#shareCopy'); await page.waitForTimeout(300);
  var hl = await page.evaluate(function(){ var c = document.getElementById('shareCopy'), w = document.getElementById('shareWa');
    return { copy: c.classList.contains('hl'), wa: w.classList.contains('hl'), status: document.getElementById('shareStatus').textContent,
      fill: getComputedStyle(c).backgroundColor, waFill: getComputedStyle(w).backgroundColor,
      fits: [c, w].every(function(b){ return b.scrollWidth <= b.clientWidth + 1; }) }; });
  check('9 Copy link: the tapped button is the filled one, WhatsApp goes back to an outline', hl.copy && !hl.wa && hl.fill !== hl.waFill && hl.status.length > 0, JSON.stringify(hl));
  check('9 share buttons: labels fit inside the buttons', hl.fits, JSON.stringify(hl));
  var steps = await page.evaluate(function(){ return typeof instSteps === 'function' ? instSteps().t : document.getElementById('insth').textContent; });
  if (run.engine === 'webkit'){
    check('9 iPhone: Install button shown', await page.isVisible('#instbtn'));
    await page.click('#instbtn');
    check('9 iPhone: Install opens the Add to Home Screen steps', (await page.textContent('#insth')) === run.install && /Add to Home Screen/.test(await page.textContent('#instol')), await page.textContent('#insth'));
    await page.click('#instX');
  }

  /* 14. leaving the app and coming back (as when the phone switches to WhatsApp): the page can lose its size
     for a moment, and the clock, the picture, the nutrient panel and the fertiliser buttons must all still work after */
  await page.evaluate(function(){ document.querySelector('#scene').scrollIntoView({ block: 'center' }); if (!S.run) document.querySelector('#play').click(); });
  await page.waitForTimeout(600);
  var e12 = errs.length;
  await page.evaluate(function(){ document.querySelector('#scene').style.display = 'none'; dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1200);
  await page.evaluate(function(){ document.querySelector('#scene').style.display = ''; dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1200);
  check('14 back in the app: no page errors', errs.length === e12, errs.slice(e12).join(' | '));
  var t12 = await page.evaluate('tick'); await page.waitForTimeout(1000);
  check('14 back in the app: the clock still runs', (await page.evaluate('tick')) > t12, t12);
  check('14 back in the app: the picture has its size again', await page.evaluate('cv.width > 0 && cv.height > 0'));
  await page.click('#play');
  var k12 = await page.evaluate("parts.filter(function(q){ return q.t == 'K' && !q.s; }).length");
  await page.click('#fertK');
  check('14 paused clock: a +K tap puts potassium in the soil at once', (await page.evaluate("parts.filter(function(q){ return q.t == 'K' && !q.s; }).length")) === k12 + 30, k12);
  check('14 paused clock: the granules are seen falling, with +K', await page.evaluate("drops.length > 0 && pops.some(function(o){ return o.txt == '+K'; })"));
  await page.waitForTimeout(1500);
  check('14 the granules finish falling', await page.evaluate('drops.length === 0'));
  check('14 the nutrient panel still shows its figures', await page.evaluate("[].every.call(document.querySelectorAll('#routes em'), function(e){ return /[0-9]/.test(e.textContent); }) && document.querySelectorAll('#routes em').length === 16"),
    (await page.evaluate("[].map.call(document.querySelectorAll('#routes em'), function(e){ return e.textContent; }).join(',')")) + ' ' + warns.join(' | '));
  check('14 no part of a frame failed', !warns.length, warns.join(' | '));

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
  await page.evaluate(function(){ localStorage.setItem('rsl-fs', 'big'); localStorage.setItem('rsl-runs', '{bad'); localStorage.setItem('rsl-lang', 'constructor'); });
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
