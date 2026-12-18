/* Opens the real index.html in jsdom (a simulated browser) for the page tests.
   jsdom has no drawing, so canvases get a stand-in that accepts every call;
   ResizeObserver, IntersectionObserver and matchMedia get small stand-ins too.
   Not part of the app. */
var fs = require('fs'), path = require('path');
var jsdom = require('jsdom'), JSDOM = jsdom.JSDOM;
var ROOT = path.join(__dirname, '..');
/* index.html loads its scripts from js/; jsdom here gets them inline, each still its own classic script, so they
   share one global scope exactly as in a browser. PAGE is index.html as served; HTML is the same with the scripts inlined. */
var PAGE = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
var SCRIPTS = [];
var HTML = PAGE.replace(/<script src="(js\/[\w-]+\.js)\?v=[0-9a-f]+"><\/script>/g, function(m, rel){
  SCRIPTS.push(rel); return '<script>\n' + fs.readFileSync(path.join(ROOT, rel), 'utf8') + '</script>'; });
var SCOPE = 'https://example.test/Symbiosis/';

function ctx2d(){
  var grad = { addColorStop: function(){} };
  var target = { measureText: function(s){ return { width: String(s).length * 8 }; },
    createLinearGradient: function(){ return grad; }, createRadialGradient: function(){ return grad; },
    getImageData: function(){ return { data: new Uint8ClampedArray(4) }; }, setLineDash: function(){}, getLineDash: function(){ return []; } };
  return new Proxy(target, { get: function(t, k){ return k in t ? t[k] : function(){}; }, set: function(t, k, v){ t[k] = v; return true; } });
}

function open(opt){
  opt = opt || {};
  var errs = [];
  var vc = new jsdom.VirtualConsole();
  vc.on('jsdomError', function(e){ errs.push(String(e.message)); });
  vc.on('error', function(m){ errs.push('console.error: ' + m); });
  var dom = new JSDOM(opt.html || HTML, { virtualConsole: vc, runScripts: 'dangerously', url: SCOPE + (opt.hash || ''), pretendToBeVisual: true,
    beforeParse: function(w){
      w.addEventListener('error', function(e){ errs.push(String(e.message || e.error)); });
      w.scrollTo = function(){};
      w.HTMLElement.prototype.scrollIntoView = function(){};
      w.HTMLCanvasElement.prototype.getContext = function(){ return ctx2d(); };
      /* jsdom has no canvas pixels: a run card's thumbnail (saved once a run is over 2 s old, so it depends on how fast
         the test machine is) would otherwise report "not implemented" */
      w.HTMLCanvasElement.prototype.toDataURL = function(){ return 'data:image/jpeg;base64,'; };
      w.ResizeObserver = function(cb){ this.observe = function(){}; this.disconnect = function(){}; };
      w.IntersectionObserver = function(cb){ this.observe = function(){}; this.disconnect = function(){}; };
      w.matchMedia = function(q){ return { matches: false, media: q, addEventListener: function(){}, addListener: function(){} }; };
      if (opt.store) Object.keys(opt.store).forEach(function(k){ w.localStorage.setItem(k, opt.store[k]); });
      w.location.reload = function(){ };
    } });
  var w = dom.window, d = w.document;
  function $(s){ return d.querySelector(s); }
  return { dom: dom, w: w, d: d, $: $, errs: errs,
    tap: function(sel){ var el = $(sel); if (!el) throw new Error('no element ' + sel); el.click(); },
    text: function(sel){ var el = $(sel); return el ? el.textContent : ''; },
    close: function(){ w.close(); } };
}
module.exports = { open: open, HTML: HTML, PAGE: PAGE, SCRIPTS: SCRIPTS, ROOT: ROOT, SCOPE: SCOPE };
