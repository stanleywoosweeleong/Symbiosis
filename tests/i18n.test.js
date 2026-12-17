/* Translation checks. Not part of the app. Run: node tests/i18n.test.js
   Chinese and Malay are word lists (DICT) keyed by the exact English text. If an English
   sentence is edited and its key isn't, the app quietly shows English there. This finds every
   English string written as tt('...'), every fixed text on the page, and checks both lists. */
var vm = require('vm');
var P = require('./page-harness');
var html = P.HTML;
var fails = 0, n = 0;
function check(name, ok, extra){ n++; if (!ok){ fails++; console.log('FAIL ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : '')); } }

var p = P.open({ store: { 'rsl-lang': 'en' } });
var DICT = p.w.DICT;
check('DICT has zh and ms', DICT && DICT.zh && DICT.ms);

/* read one JS string literal starting at i; returns [value, end] or null */
function lit(src, i){
  var q = src[i]; if (q !== "'" && q !== '"') return null;
  var j = i + 1, out = '';
  while (j < src.length && src[j] !== q){
    if (src[j] === '\\'){ out += src.slice(j, j + 2); j += 2; } else { out += src[j]; j++; }
  }
  if (j >= src.length) return null;
  return [vm.runInNewContext(q + out + q), j + 1];
}
function skipWs(src, i){ while (/\s/.test(src[i])) i++; return i; }

/* the code, without the word lists */
var a = html.indexOf('var DICT={'), b = html.indexOf('\n', a);
var code = html.slice(0, a) + html.slice(b);
var en = new Set(), re = /(?:^|[^A-Za-z0-9_$.])tt\(/g, m;
while ((m = re.exec(code))){ var r = lit(code, skipWs(code, m.index + m[0].length)); if (r) en.add(r[0]); }
check('found the tt() strings', en.size > 300, en.size);

/* names the code looks up through tt(variable): limiting factor, soil texture, guide headings */
['Sample','Prepare','Stain','Magnification','Look for','Safety','light','water','nitrogen','phosphorus',
 'potassium','iron','magnesium','sand','loam','clay'].forEach(function(k){ en.add(k); });

/* fixed text on the page (scripts removed), the way trDom() finds it */
var JSDOM = require('jsdom').JSDOM;
var d = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '')).window.document;
var W = d.createTreeWalker(d.body, 4), node, fixed = 0;
while ((node = W.nextNode())){
  if (node.parentElement.closest('template,style,[translate=no]')) continue;
  var s = node.nodeValue.replace(/\s+/g, ' ').trim();
  if (s && /[A-Za-z]{2}/.test(s)){ en.add(s); fixed++; }
}
d.querySelectorAll('[aria-label],[title],[alt]').forEach(function(e){
  if (e.closest('[translate=no]')) return;
  ['aria-label','title','alt'].forEach(function(at){ var v = e.getAttribute(at); if (v && /[A-Za-z]{2}/.test(v)){ en.add(v.trim()); fixed++; } });
});
check('found the fixed page text', fixed > 50, fixed);

/* proper names, units and codes that stay as they are */
var KEEP = /^(QR|Aa|EN|BM|WhatsApp|Woo Brothers|N|P|K|Fe|Mg|pH|PPFD|CO₂|mL|L)$/;
function needs(e){ return /[A-Za-z]{3,}/.test(e.replace(/<[^>]*>/g, '')) && !KEEP.test(e); }

['zh', 'ms'].forEach(function(lang){
  var miss = []; en.forEach(function(e){ if (needs(e) && DICT[lang][e] === undefined) miss.push(e); });
  check(lang + ': every English text has an entry', !miss.length, miss.length + ' missing: ' + miss.slice(0, 8).join(' | '));
  var empty = Object.keys(DICT[lang]).filter(function(k){ return !String(DICT[lang][k]).trim(); });
  check(lang + ': no empty entries', !empty.length, empty.slice(0, 5).join(' | '));
  Object.keys(DICT[lang]).forEach(function(k){
    var ph = (k.match(/\{\w\}/g) || []).sort().join(), got = (String(DICT[lang][k]).match(/\{\w\}/g) || []).sort().join();
    if (ph !== got) check(lang + ': placeholders kept in "' + k.slice(0, 60) + '"', false, got);
    var tk = (k.match(/<\/?[a-z]+/g) || []).sort().join(), tg = (String(DICT[lang][k]).match(/<\/?[a-z]+/g) || []).sort().join();
    if (tk !== tg) check(lang + ': html tags kept in "' + k.slice(0, 60) + '"', false, tg);
  });
  n++;
});

/* Stanley's wording rules for the Chinese */
var zhApp = Object.keys(DICT.zh).filter(function(k){ return /\bapps?\b|应用/i.test(DICT.zh[k]); });
check('zh: "app" is 软件, never "app" or 应用', !zhApp.length, zhApp.map(function(k){ return DICT.zh[k]; }).slice(0, 5).join(' | '));
var zhEn = Object.keys(DICT.zh).filter(function(k){ return needs(k) && DICT.zh[k] === k && !/^[A-Z][a-z]+ [a-z]+$/.test(k); });
check('zh: entries are translated, not copied English', zhEn.length < 25, zhEn.length + ': ' + zhEn.slice(0, 8).join(' | '));
var msMel = Object.keys(DICT.ms).filter(function(k){ return /Melayu/.test(DICT.ms[k]); });
check('ms: the language is called Malay / BM, not Melayu', !msMel.length, msMel.join(' | '));

/* every TL(中文, English, Malay) written with plain strings has all three */
var reT = /(?:^|[^A-Za-z0-9_$.])TL\(/g, tl = 0, bad = [];
while ((m = reT.exec(code))){
  var i = skipWs(code, m.index + m[0].length), parts = [];
  for (var k = 0; k < 3; k++){
    var r2 = lit(code, i); if (!r2) break; parts.push(r2[0]); i = skipWs(code, r2[1]);
    if (k < 2){ if (code[i] !== ',') break; i = skipWs(code, i + 1); }
  }
  if (!parts.length) continue;
  tl++;
  if (parts.length !== 3 || code[i] !== ')' || parts.some(function(x){ return !String(x).trim(); })) bad.push(parts.join(' / ').slice(0, 80));
  else if (/[\u4e00-\u9fff]/.test(parts[1]) || /[\u4e00-\u9fff]/.test(parts[2]) || !/[\u4e00-\u9fff]/.test(parts[0])) bad.push('order? ' + parts.join(' / ').slice(0, 80));
}
check('TL() calls found', tl > 5, tl);
check('every TL() has Chinese, English and Malay in that order', !bad.length, bad.slice(0, 5).join(' || '));

/* sensitive content Stanley keeps out of his apps */
var lower = html.toLowerCase();
['pig manure', 'chicken manure', 'poultry manure', '猪粪', '鸡粪', 'najis babi', 'tahi ayam', 'hydrated lime', 'wood ash'].forEach(function(w){
  check('no "' + w + '" in the app', lower.indexOf(w) < 0);
});

var stale = ['zh', 'ms'].map(function(l){ return Object.keys(DICT[l]).filter(function(k){ return !en.has(k); }).length; });
if (stale[0] || stale[1]) console.log('note: entries not found as a literal in the code (may be built from parts): zh ' + stale[0] + ', ms ' + stale[1]);
console.log((n - fails) + '/' + n + ' checks passed (' + en.size + ' English strings found)');
process.exit(fails ? 1 : 0);
