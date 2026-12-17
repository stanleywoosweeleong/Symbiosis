/* Page checks in a simulated browser (jsdom): the real index.html runs, and the test taps
   buttons the way a farmer or a student would. Not part of the app.
   Needs jsdom (npm install). Run: node tests/ui.test.js */
var fs = require('fs'), path = require('path');
var P = require('./page-harness');
var fails = 0, n = 0;
function check(name, ok, extra){ n++; if (!ok){ fails++; console.log('FAIL ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : '')); } }
function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
var LANGS = { zh: '中文', en: 'EN', ms: 'BM' };
var TITLES = { zh: '根系共生实验室', en: 'Root symbiosis lab', ms: 'Makmal Simbiosis Akar' };

(async function(){
  /* ---------- first launch ---------- */
  var p = open0();
  function open0(){ return P.open(); }
  check('first launch: no errors', !p.errs.length, p.errs.join(' | '));
  check('first launch shows the language picker', !p.$('#langpick').hidden);
  check('first launch is in Chinese', p.d.documentElement.lang === 'zh-Hans' && p.text('#langbtn') === '中文');
  var pick = p.$('#langpick');
  check('picker shows the app title', /根系共生实验室/.test(pick.textContent) && /Root symbiosis lab/.test(pick.textContent));
  check('picker has no "choose language" heading', !/选择语言|Choose language|Pilih bahasa/i.test(pick.textContent));
  check('picker offers 中文, English and Malay', ['zh','en','ms'].every(function(l){ return pick.querySelector('[data-lang="' + l + '"]'); }));
  check('picker says Malay, not Melayu', /Malay/.test(pick.textContent) && !/Melayu/.test(pick.textContent));
  check('page behind the picker is inert', p.$('main') ? p.$('main').inert === true : true);
  p.tap('#langpick [data-lang="ms"]');
  check('picking Malay saves it', p.w.localStorage.getItem('rsl-lang') === 'ms');
  p.close();

  var p0 = P.open();
  p0.tap('#langpick [data-lang="zh"]');
  check('picking the current language closes the picker', p0.$('#langpick').hidden && p0.w.localStorage.getItem('rsl-lang') === 'zh');
  p0.close();

  /* ---------- every language ---------- */
  for (var lang in LANGS){
    var q = P.open({ store: { 'rsl-lang': lang } });
    var tag = lang + ': ';
    await sleep(50);
    check(tag + 'no errors', !q.errs.length, q.errs.join(' | '));
    check(tag + 'picker stays closed', q.$('#langpick').hidden);
    check(tag + 'language button shows the current language', q.text('#langbtn') === LANGS[lang], q.text('#langbtn'));
    check(tag + 'title', q.text('#brand .tl') === TITLES[lang] && q.d.title === TITLES[lang], q.text('#brand .tl'));
    var clone = q.d.body.cloneNode(true); [].forEach.call(clone.querySelectorAll('script,style,template'), function(e){ e.remove(); });
    var body = clone.textContent;
    check(tag + 'no "undefined" or "NaN" on the page', !/undefined|NaN|\[object/.test(body), (body.match(/.{30}(undefined|NaN|\[object).{30}/) || [''])[0]);
    check(tag + 'no {placeholders} left', !/\{[a-c]\}/.test(body), (body.match(/.{30}\{[a-c]\}.{30}/) || [''])[0]);
    if (lang !== 'en'){
      var stay = ['Play', 'Pause', 'Reset', 'Next question', 'Share', 'Copy as table', 'Scenarios'].filter(function(w){
        return new RegExp('(^|[^A-Za-z])' + w + '([^A-Za-z]|$)').test(q.text('main') + q.text('header'));
      });
      check(tag + 'common buttons translated', !stay.length, stay.join(', '));
    }
    if (lang === 'zh'){
      check('zh: no "app" or 应用 in the page text', !/\bapps?\b|应用/i.test(q.text('main').replace(/WhatsApp/g, '')), (q.text('main').match(/.{20}(\bapps?\b|应用).{20}/i) || [''])[0]);
      check('zh: 软件 used in the share box', /软件/.test(q.text('#share')));
      var zc = q.d.body.cloneNode(true);
      [].forEach.call(zc.querySelectorAll('script,style,template,#sources .src,#langpick,[translate=no],svg,textarea'), function(e){ e.remove(); });
      var latin = (zc.textContent.match(/[A-Za-z]{4,}/g) || []).filter(function(x){ return !/^(WhatsApp|Woo|Brothers|woobrothers)$/.test(x); });
      check('zh: no English words left on the page (sources aside)', !latin.length, latin.slice(0, 10).join(', '));
    }
    /* switching cycles zh → en → ms and saves the pick */
    q.tap('#langbtn');
    var next = Object.keys(LANGS)[(Object.keys(LANGS).indexOf(lang) + 1) % 3];
    check(tag + 'language button moves to ' + next, q.w.localStorage.getItem('rsl-lang') === next);
    q.close();
  }

  /* ---------- text size ---------- */
  var a = P.open({ store: { 'rsl-lang': 'en' } });
  var html = a.d.documentElement;
  check('Aa button in the header', a.$('header #fsbtn') && a.text('#fsbtn') === 'Aa');
  a.tap('#fsbtn');
  check('Aa once: larger text', html.classList.contains('fs1') && a.w.localStorage.getItem('rsl-fs') === '1');
  a.tap('#fsbtn');
  check('Aa twice: largest text', html.classList.contains('fs2') && !html.classList.contains('fs1'));
  a.tap('#fsbtn');
  check('Aa three times: back to normal', !html.classList.contains('fs1') && !html.classList.contains('fs2') && a.w.localStorage.getItem('rsl-fs') === '0');
  a.close();
  var a2 = P.open({ store: { 'rsl-lang': 'en', 'rsl-fs': '2' } });
  check('text size remembered on reopening', a2.d.documentElement.classList.contains('fs2'));
  a2.close();
  var css = P.HTML.slice(P.HTML.indexOf('<style>'), P.HTML.indexOf('</style>'));
  var small = (css.match(/font-size:(?:calc\()?(\d+(?:\.\d+)?)px/g) || []).map(function(x){ return +x.match(/(\d+(?:\.\d+)?)px/)[1]; }).filter(function(v){ return v < 16; });
  check('no text set below 16px', !small.length, small.join(', '));
  var bodyFont = css.match(/body\{[^}]*font:(\d{3}) (?:calc\()?(\d+)px/);
  check('body text is 17px, medium weight', bodyFont && +bodyFont[2] >= 17 && +bodyFont[1] >= 500, bodyFont && bodyFont[0]);
  /* the header's Aa and language buttons stay one size, so the title never wraps */
  var fixed = (css.replace(/\.ibtn\.txt\{[^}]*\}/g, '').match(/font-size:\d+px/g) || []).concat(css.match(/font:(\d{3} )?\d+px/g) || []);
  check('every text size follows the Aa setting', !fixed.length && !/font-size:[\d.]+r?em/.test(css), fixed.slice(0, 5).join(', ') + ' ' + (css.match(/font-size:[\d.]+r?em/) || ''));

  /* ---------- page rules ---------- */
  var r = P.open({ store: { 'rsl-lang': 'en' } }), d = r.d;
  check('no dropdowns', !d.querySelectorAll('select').length);
  check('no number boxes (no spinner arrows)', !d.querySelectorAll('input[type=number]').length);
  var ph = [].filter.call(d.querySelectorAll('input,textarea'), function(e){ return e.getAttribute('placeholder'); });
  check('no placeholder figures in any box', !ph.length, ph.map(function(e){ return e.id; }).join(', '));
  check('app-id marker', (d.querySelector('meta[name="app-id"]') || {}).content === 'woo-symbiosis-lab');
  var man = JSON.parse(fs.readFileSync(path.join(P.ROOT, 'manifest.webmanifest'), 'utf8'));
  check('manifest has its own id', man.id === '/Symbiosis/', man.id);
  check('manifest start_url and scope stay in the app', man.scope === '/Symbiosis/' || man.scope === './', man.scope);
  check('manifest is Chinese first', man.lang === 'zh-Hans' && /根系共生/.test(man.name), man.name);
  ['og:title', 'og:description', 'og:image', 'og:url'].forEach(function(k){
    check('link preview tag ' + k, !!(d.querySelector('meta[property="' + k + '"]') || {}).content);
  });
  check('link preview image is in the repo', fs.existsSync(path.join(P.ROOT, 'og.png')));
  var bg = (css.match(/--bg:\s*(#[0-9a-f]{3,6})/i) || [])[1];
  check('paper-white background, not pure white', bg && !/^#f{3}(f{3})?$/i.test(bg) && /body\{[^}]*background:var\(--bg\)/.test(css), bg);
  check('no web fonts (works offline)', !/fonts\.googleapis|fonts\.gstatic/.test(P.HTML));
  check('three.js is kept in the repo', /vendor\/three\.min\.js/.test(P.HTML) && fs.existsSync(path.join(P.ROOT, 'vendor/three.min.js')) && !/cdnjs\.cloudflare/.test(P.HTML));

  /* ---------- share box ---------- */
  var share = d.getElementById('share');
  check('share box present', !!share);
  check('share box has the QR code', !!share.querySelector('svg[aria-label="QR"]'));
  var wa = d.getElementById('shareWa');
  check('WhatsApp is the filled button before any tap', wa.classList.contains('hl') && !d.getElementById('shareCopy').classList.contains('hl'));
  check('WhatsApp link carries the app address', /^https:\/\/wa\.me\/\?text=/.test(wa.href) && decodeURIComponent(wa.href).indexOf('https://stanleywoosweeleong.github.io/Symbiosis/') > 0, wa.href);
  r.$('#shareTxt').value = 'Hello farmers';
  r.$('#shareTxt').dispatchEvent(new r.w.Event('input', { bubbles: true }));
  check('editing the message changes the WhatsApp link', decodeURIComponent(wa.href).indexOf('Hello farmers') > 0);
  check('Woo Brothers in the share box', /Woo Brothers/.test(share.textContent) && !!share.querySelector('a[href^="https://woobrothers.my"]'));
  check('install button and steps', !!d.getElementById('instbtn') && !!d.getElementById('instDlg'));
  r.w.navigator.clipboard = { writeText: function(){ return Promise.resolve(); } };
  r.tap('#shareCopy'); await sleep(20);
  check('copy link says it copied', /copied/i.test(r.text('#shareStatus')), r.text('#shareStatus'));
  check('the tapped copy button fills and shows a tick', r.$('#shareCopy').classList.contains('hl') && /✓/.test(r.$('#shareCopy').textContent) && !wa.classList.contains('hl'), r.$('#shareCopy').className + ' ' + wa.className);
  wa.addEventListener('click', function(e){ e.preventDefault(); });
  r.tap('#shareWa'); await sleep(20);
  check('tapping WhatsApp moves the highlight back to it', wa.classList.contains('hl') && !r.$('#shareCopy').classList.contains('hl') && !/✓/.test(r.$('#shareCopy').textContent));

  /* ---------- simulation, scenarios, quiz, recent runs ---------- */
  var before = r.errs.length;
  r.tap('#play'); await sleep(200); r.tap('#play');
  r.tap('#scur');
  check('tapping the scenario name opens the list', !r.$('#scenDlg').hidden);
  r.tap('#slist button[data-i="3"]');
  check('picking a scenario names it on the button', r.text('#sname').trim().length > 2 && r.text('#sname') !== 'Choose a scenario', r.text('#sname'));
  check('scenario button says what it does', /Change scenario/.test(r.$('#scur').getAttribute('aria-label')), r.$('#scur').getAttribute('aria-label'));
  /* the scenario wheel beside the picture, on its right */
  var wh = r.$('#swheel');
  check('no scenario button above the scene', !d.querySelector('#scur + .scene-wrap') && !d.querySelector('.spick') && !/Change/.test(r.text('#scur')));
  check('wheel sits beside the scene, the name right below it', !!d.querySelector('.scene-wrap .swbox #swheel') && !!d.querySelector('.scene-wrap + .under #scur #sname'));
  check('wheel is a slider numbered 1 to 16', wh.getAttribute('role') === 'slider' && wh.getAttribute('aria-valuemax') === '16' && d.querySelectorAll('#swdrum span').length === 16 && wh.tabIndex === 0);
  var listNums = [].map.call(d.querySelectorAll('#slist button[data-i]'), function(b){ return b.dataset.i; });
  var nowName = r.text('#sname'), nowNum = +wh.getAttribute('aria-valuenow');
  check('wheel number matches the scenario in the list order', d.querySelector('#slist button[data-i]:nth-child(1)') !== null && r.$('#slist button[data-i="' + listNums[nowNum - 1] + '"] b').textContent === nowName, nowNum + ' ' + nowName);
  function key(k){ wh.dispatchEvent(new r.w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
  key('ArrowUp'); await sleep(900);
  check('wheel up one: next scenario in the list', +wh.getAttribute('aria-valuenow') === nowNum + 1 && r.text('#sname') === r.$('#slist button[data-i="' + listNums[nowNum] + '"] b').textContent, wh.getAttribute('aria-valuenow') + ' ' + r.text('#sname'));
  check('wheel tells screen readers the name', wh.getAttribute('aria-valuetext').indexOf(r.text('#sname')) === 0, wh.getAttribute('aria-valuetext'));
  key('End'); await sleep(900);
  check('wheel to the end: scenario 16', wh.getAttribute('aria-valuenow') === '16' && r.text('#sname') === r.$('#slist button[data-i="' + listNums[15] + '"] b').textContent, r.text('#sname'));
  key('ArrowUp'); await sleep(900);
  check('wheel stops at 16', wh.getAttribute('aria-valuenow') === '16');
  key('Home'); await sleep(900);
  check('wheel back to 1', wh.getAttribute('aria-valuenow') === '1' && r.text('#sname') === r.$('#slist button[data-i="' + listNums[0] + '"] b').textContent, r.text('#sname'));
  r.tap('#slist button[data-i="' + listNums[6] + '"]');
  check('a pick from the list turns the wheel to its number', wh.getAttribute('aria-valuenow') === '7', wh.getAttribute('aria-valuenow'));
  r.tap('#reset');
  var btns = d.querySelectorAll('#slist button[data-i]');
  check('scenario list filled', btns.length >= 8, btns.length);
  for (var i = 0; i < btns.length; i++) btns[i].click();
  check('every scenario opens without errors', r.errs.length === before, r.errs.slice(before).join(' | '));
  var qn = 0;
  while (r.$('#qo button') && qn < 30){
    r.$('#qo button').click(); qn++;
    if (r.$('#qnext').hidden) break;
    r.tap('#qnext');
  }
  check('quiz runs to the end', /score|Strong|Good|questions/i.test(r.text('#quiz')) && qn >= 6, qn);
  check('quiz runs without errors', r.errs.length === before, r.errs.slice(before).join(' | '));
  r.tap('#qrestart');
  check('quiz restarts', !!r.$('#qo button'));
  check('no experiment log section any more', !r.$('#log') && !r.$('#logit'));
  check('recent runs: the run now playing is shown', !!r.$('#rnow') && /\d/.test(r.text('#rnow .rb')));
  check('no errors in the whole run', !r.errs.length, r.errs.join(' | '));
  r.close();

  /* ---------- broken saved data ---------- */
  var b = P.open({ store: { 'rsl-lang': 'xx', 'rsl-fs': 'big', 'rsl-runs': '{not json' } });
  check('broken saved data: page still opens', !b.errs.length, b.errs.join(' | '));
  check('broken saved language: picker opens', !b.$('#langpick').hidden);
  b.close();

  console.log((n - fails) + '/' + n + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch(function(e){ console.log('FAIL crashed: ' + (e && e.stack || e)); process.exit(1); });
