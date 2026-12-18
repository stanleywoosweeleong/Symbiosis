/* Self-updating service worker.

   No version number to bump. The app opens instantly from the cache, then the
   page sends "check": index.html is re-fetched, and if it came back different
   every shell file is downloaded and checked first. Only then are they saved,
   index.html last. Each script is saved under the exact address index.html asks for (js/engine.js?v=<hash>) and only
   after its bytes are checked against that hash, so a page always gets the script version it was built with, never a
   newer or older one; the previous version's scripts are kept until a newer version replaces them. Cache Storage has no real transactions, so this is careful
   rather than atomic: if a write fails, the files already written are put back
   to their old copies where possible and the old index.html stays, so the app
   still opens. Only one update runs at a time, also across an installing and an
   active worker (Web Locks, where the browser has it). Every open window is then
   sent "updated" so it can show its "new version" toast. */
"use strict";

var CACHE_PREFIX = "symbiosis-";        /* unique to THIS app — see activate */
var CACHE = "symbiosis-shell";          /* fixed name; never changes between deploys */
var INDEX = "./index.html";

/* The scripts in js/ are not listed here: index.html names each one with ?v=<first 10 hex digits of its SHA-256>
   (tools/stamp.js writes them), and that full address is the one saved. See scriptsOf(). */
var SHELL = [
  INDEX,
  "./manifest.webmanifest",
  "./icons/root-symbiosis-icon.svg",
  "./icons/root-symbiosis-favicon-64.png",
  "./icons/root-symbiosis-icon-192.png",
  "./icons/root-symbiosis-icon-512.png",
  "./icons/root-symbiosis-icon-maskable-192.png",
  "./icons/root-symbiosis-icon-maskable-512.png",
  "./icons/root-symbiosis-apple-touch-icon.png",
  "./og.png"
];

/* Only this app's own folder and own cache: several apps share the
   stanleywoosweeleong.github.io origin, and a plain cache lookup would search all of them. */
var SCOPE = self.registration.scope;
function abs(u){ return new URL(u, SCOPE).href; }
var INDEX_URL = abs(INDEX);
var SHELL_URLS = SHELL.map(abs);
function fromCache(req){ return caches.open(CACHE).then(function(c){ return c.match(req); }); }

/* ---- the scripts, each pinned to its version ----
   The page loads js/<name>.js?v=<hash>. The cache keeps each script under that full address, so an older index.html
   can only ever be given the scripts it names, and a newer script can never answer an older page. */
var JS_DIR = abs("./js/");
var SCRIPT_TAG = /<script src="(js\/[\w-]+\.js\?v=[0-9a-f]{10})"><\/script>/g;
function isScript(url){ return url.indexOf(JS_DIR) === 0 && /^[\w-]+\.js\?v=[0-9a-f]{10}$/.test(url.slice(JS_DIR.length)); }
function isJs(url){ return url.indexOf(JS_DIR) === 0 && /\.js(\?|$)/.test(url.slice(JS_DIR.length)); }
/* the full addresses of the scripts an index.html loads, in order ([] if it names none) */
function scriptsOf(buf){
  var t = "", out = [], m;
  try { t = new TextDecoder("utf-8").decode(buf); } catch (err) { return out; }
  SCRIPT_TAG.lastIndex = 0;
  while ((m = SCRIPT_TAG.exec(t))) out.push(abs(m[1]));
  return out;
}
/* a script's bytes match the hash in its address. Without Web Crypto (very old browsers) the check is skipped. */
function hex(ab){ return Array.prototype.map.call(new Uint8Array(ab), function(b){ return (b < 16 ? "0" : "") + b.toString(16); }).join(""); }
function hashOk(url, buf){
  var s = typeof crypto !== "undefined" && crypto && crypto.subtle;
  if (!s || typeof s.digest !== "function") return Promise.resolve(true);
  var want = url.slice(url.lastIndexOf("?v=") + 3);
  return s.digest("SHA-256", buf).then(function(d){ return hex(d).slice(0, 10) === want; }, function(){ return false; });
}

function sameBytes(a, b){
  if (a.byteLength !== b.byteLength) return false;
  var x = new Uint8Array(a), y = new Uint8Array(b);
  for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

/* A good index.html carries the app's permanent marker (or, in copies made
   before the marker existed, the app's title) and ends with </html>. A cut-off
   download, or a 200 page from a hotspot or Wi-Fi login screen, does neither,
   so it is never saved in place of the app. The marker never changes, so the
   title can. */
var APP_ID = '<meta name="app-id" content="woo-symbiosis-lab">';
var APP_TITLE = "根系共生实验室";
function looksLikeApp(buf){
  try {
    var t = new TextDecoder("utf-8").decode(buf);
    return (t.indexOf(APP_ID) >= 0 || t.indexOf(APP_TITLE) >= 0) && /<\/html>\s*$/i.test(t);
  } catch (err) { return false; }
}

/* Light checks that a downloaded shell file is what it says it is, so a login
   page or error page answering with 200 is never saved as the manifest or an
   icon: the manifest must be JSON with this app's id, a PNG must start with the
   PNG signature, an SVG must be an <svg> drawing, a script must not be a web page,
   index.html must look like the app (above). The same checks guard the files kept
   at run time, such as vendor/three.min.js. */
var MANIFEST_ID = "/Symbiosis/";
var PNG_SIG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
function validFile(url, buf){
  var bare = url.split(/[?#]/)[0];
  if (bare === INDEX_URL) return looksLikeApp(buf);
  if (/\.webmanifest$/.test(bare)){
    try { var m = JSON.parse(new TextDecoder("utf-8").decode(buf)); return !!m && m.id === MANIFEST_ID; }
    catch (err) { return false; }
  }
  if (/\.png$/i.test(bare)){
    var b = new Uint8Array(buf);
    if (b.length <= PNG_SIG.length) return false;
    for (var i = 0; i < PNG_SIG.length; i++) if (b[i] !== PNG_SIG[i]) return false;
    return true;
  }
  if (/\.(svg|js)$/i.test(bare)){
    try {
      var t = new TextDecoder("utf-8").decode(buf).replace(/^\uFEFF/, "").trim();
      if (!t || /^<!doctype html|^<html/i.test(t)) return false;
      if (/\.svg$/i.test(bare)) return /<svg[\s>]/i.test(t) && /<\/svg>$/i.test(t);
      return t.charAt(0) !== "<";
    } catch (err) { return false; }
  }
  return true;
}
/* the answer's own type must fit too: a web page sent with 200 for a script, a picture or the manifest is never kept */
function typeFits(url, type){
  var bare = url.split(/[?#]/)[0];
  return !/text\/html/i.test(type || "") || bare === INDEX_URL || bare === SCOPE || /\.html?$/i.test(bare);
}

/* Download one file past the HTTP cache. Resolves {url, buf, type}, or null on
   any error, a non-200 answer, or a file that fails validFile().
   Nothing is saved here. On a weak orchard signal a download can hang: after
   TIMEOUT_MS it is given up (browsers without AbortController just wait). */
var TIMEOUT_MS = 60000;
function download(url){
  var ctl = (typeof AbortController === "function") ? new AbortController() : null;
  var timer = ctl ? setTimeout(function(){ ctl.abort(); }, TIMEOUT_MS) : 0;
  var opts = ctl ? { cache: "no-cache", signal: ctl.signal } : { cache: "no-cache" };
  return fetch(url, opts).then(function(res){
    if (!res || res.status !== 200 || !typeFits(abs(url), res.headers.get("Content-Type"))) return null;
    return res.arrayBuffer().then(function(buf){
      if (!validFile(abs(url), buf)) return null;
      var it = { url: abs(url), buf: buf, type: res.headers.get("Content-Type") || "" };
      if (!isScript(it.url)) return it;
      /* the server only has its newest copy: if that is not the version asked for, it is not kept */
      return hashOk(it.url, buf).then(function(ok){ return ok ? it : null; });
    });
  }).catch(function(){ return null; }).then(function(x){ clearTimeout(timer); return x; });
}
/* Download every file; resolves the list only if all of them came back good. */
function downloadAll(urls){
  return Promise.all(urls.map(download)).then(function(list){
    return list.every(Boolean) ? list : null;
  });
}
/* The one way any app shell file is written to the cache. Every file is
   checked again here, so no path (install, update, first visit) can save a bad
   one. The other files are written first, one by one, and index.html last, so
   index.html is only replaced once everything it needs is in place. If a write
   fails (storage full, say), the files already written get their old copies
   back where possible (best effort, not a transaction) and index.html is not
   touched. Resolves true or false. */
function asResponse(it){
  return new Response(it.buf, { status: 200, headers: it.type ? { "Content-Type": it.type } : {} });
}
function save(items){
  for (var i = 0; i < items.length; i++)
    if (!validFile(items[i].url, items[i].buf)) return Promise.resolve(false);
  var ordered = items.filter(function(it){ return it.url !== INDEX_URL; })
    .concat(items.filter(function(it){ return it.url === INDEX_URL; }));
  return caches.open(CACHE).then(function(c){
    var old = [], done = [];
    /* keep the old copies first, for putting back */
    return ordered.reduce(function(p, it){
      return p.then(function(){ return c.match(it.url); }).then(function(r){
          return r ? r.arrayBuffer().then(function(buf){ return { url: it.url, buf: buf, type: r.headers.get("Content-Type") || "" }; }) : null;
        }).then(function(o){ old.push(o); });
    }, Promise.resolve()).then(function(){
      return ordered.reduce(function(p, it){
        return p.then(function(){ return c.put(it.url, asResponse(it)); }).then(function(){ done.push(it); });
      }, Promise.resolve());
    }).then(function(){ return true; }, function(){
      return Promise.all(done.map(function(it){
        var o = old[ordered.indexOf(it)];
        return (o ? c.put(o.url, asResponse(o)) : c.delete(it.url)).catch(function(){});
      })).then(function(){ return false; });
    });
  }).catch(function(){ return false; });
}

/* Only one update at a time. A new worker installing and the active worker
   answering "check" could otherwise write the same cache at once; Web Locks
   (one lock for this app, shared by every worker of the origin) makes the second
   wait for the first. Browsers without Web Locks run as before. Only taken at the
   top (install, "check", first-visit save), never inside another locked call. */
function locked(fn){
  var L = self.navigator && self.navigator.locks;
  if (L && typeof L.request === "function") return L.request("symbiosis-update", function(){ return fn(); });
  return fn();
}
function cachedBuf(url){
  return fromCache(url).then(function(r){ return r ? r.arrayBuffer() : null; }).catch(function(){ return null; });
}

var OTHERS = SHELL_URLS.filter(function(u){ return u !== INDEX_URL; });

/* When the other files were last all re-checked, kept as a tiny entry in our
   own cache (a service worker has no localStorage). Icons, the manifest and
   og.png can change without index.html changing, so they are re-checked about
   once a day as well. */
var DAY = 24 * 60 * 60 * 1000;
var STAMP = abs("./__last-full-check");
function lastFull(){
  return fromCache(STAMP).then(function(r){ return r ? r.text().then(Number) : 0; }).catch(function(){ return 0; });
}
function markFull(ok){
  return caches.open(CACHE).then(function(c){
    return ok ? c.put(STAMP, new Response(String(Date.now()))) : c.delete(STAMP);
  }).catch(function(){});
}

/* An install that brought a new index.html leaves this marker, so that once
   the new worker is active it can still tell open windows to offer a reload
   (the worker may be stopped between install and activate, so it is kept in
   the cache, not in a variable). */
var PENDING = abs("./__pending-update");
function setPending(){
  return caches.open(CACHE).then(function(c){ return c.put(PENDING, new Response("1")); }).catch(function(){});
}
function takePending(){
  return caches.open(CACHE).then(function(c){
    return c.match(PENDING).then(function(hit){ return hit ? c.delete(PENDING).then(function(){ return true; }) : false; });
  }).catch(function(){ return false; });
}
function tellWindows(){
  return self.clients.matchAll({ type: "window" }).then(function(list){
    list.forEach(function(c){ c.postMessage("updated"); });
  });
}

/* Bring the saved app up to date, all or nothing.
   Resolves "changed" (a new version was saved), "same" (no new version) or
   "fail" (nothing new could be saved; the saved copy stays as it was).
   A new index.html is only saved together with every script it names (each checked against its hash) and every other
   shell file, index.html written last (see save() for what happens if writing itself fails). The scripts of the
   version it replaces stay in the cache as the previous version; older ones are removed.
   With no saved app at all, the app is saved only if index.html and all of its scripts came back good (the icons and
   pictures can follow later), so an offline copy never has a page without its scripts. */
var PREV = abs("./__previous-scripts");
function getScripts(urls){
  return caches.open(CACHE).then(function(c){
    return Promise.all(urls.map(function(u){
      return c.match(u).then(function(hit){ return hit ? "have" : download(u); });
    }));
  }).then(function(list){
    if (!list.every(Boolean)) return null;
    return list.filter(function(x){ return x !== "have"; });
  });
}
/* keep the scripts of the current and the previous version only (and no copies saved without a version) */
function prune(keep){
  return caches.open(CACHE).then(function(c){
    return c.keys().then(function(keys){
      return Promise.all(keys.map(function(k){ return isJs(k.url) && keep.indexOf(k.url) < 0 ? c.delete(k) : null; }));
    });
  }).catch(function(){});
}
function prevScripts(){
  return fromCache(PREV).then(function(r){ return r ? r.text().then(function(t){ return JSON.parse(t); }) : []; })
    .catch(function(){ return []; });
}
function setPrev(list){
  return caches.open(CACHE).then(function(c){ return c.put(PREV, new Response(JSON.stringify(list))); }).catch(function(){});
}
function update(){
  return download(INDEX).then(function(ix){
    if (!ix) return "fail";
    var js = scriptsOf(ix.buf);
    if (!js.length) return "fail";
    return cachedBuf(INDEX_URL).then(function(old){
      var changed = !!old && !sameBytes(old, ix.buf);
      if (old && !changed){
        return fillMissing().then(function(){
          return prevScripts().then(function(p){ return prune(js.concat(p)); });
        }).then(lastFull).then(function(t){
          if (Date.now() - t <= DAY) return "same";
          return downloadAll(OTHERS).then(function(o){
            if (!o) return markFull(false).then(function(){ return "same"; });
            return save(o).then(markFull).then(function(){ return "same"; });
          });
        });
      }
      return getScripts(js).then(function(sc){
        if (!sc) return old ? markFull(false).then(function(){ return "fail"; }) : "fail";
        return downloadAll(OTHERS).then(function(o){
          if (!o && old) return markFull(false).then(function(){ return "fail"; });
          var oldJs = old ? scriptsOf(old) : [];
          return save(sc.concat(o || [], [ix])).then(function(ok){
            if (!ok) return markFull(false).then(function(){ return "fail"; });
            return setPrev(oldJs).then(function(){ return prune(js.concat(oldJs)); })
              .then(function(){ return markFull(!!o); })
              .then(function(){ return changed ? "changed" : "same"; });
          });
        });
      });
    });
  });
}
/* shell files and scripts of the saved index.html missing from the cache (e.g. after an install that lost one) */
function fillMissing(){
  return cachedBuf(INDEX_URL).then(function(ib){
    var want = OTHERS.concat(ib ? scriptsOf(ib) : []);
    return caches.open(CACHE).then(function(c){
      return Promise.all(want.map(function(u){
        return c.match(u).then(function(hit){ return hit ? null : download(u).then(function(x){ return x ? save([x]) : null; }); });
      }));
    });
  });
}
/* the saved app is whole: its index.html and every script it names are in the cache */
function complete(){
  return cachedBuf(INDEX_URL).then(function(ib){
    var js = ib ? scriptsOf(ib) : [];
    if (!js.length) return false;
    return caches.open(CACHE).then(function(c){
      return Promise.all(js.map(function(u){ return c.match(u); })).then(function(l){ return l.every(Boolean); });
    });
  }).catch(function(){ return false; });
}

/* Other pages and files fetched at run time (vendor/three.min.js for the 3D view, say) are kept too, but only the newest
   RUNTIME_MAX of them, so the cache can't grow without end (every ?query is a
   separate entry). */
var RUNTIME_MAX = 20;
var KEEP = SHELL_URLS.concat([STAMP, PENDING, PREV]);
function trim(c){
  return c.keys().then(function(keys){
    var extra = keys.filter(function(k){ return KEEP.indexOf(k.url) < 0 && !isJs(k.url); });
    var drop = extra.slice(0, Math.max(0, extra.length - RUNTIME_MAX));
    return Promise.all(drop.map(function(k){ return c.delete(k); }));
  });
}
/* store a run-time copy, once it passes the same checks as the shell files, and keep the event alive until it is written */
function keep(e, key, res){
  var url = typeof key === "string" ? key : key.url, type = res.headers.get("Content-Type") || "";
  if (!typeFits(url, type)) return;
  e.waitUntil(res.arrayBuffer().then(function(buf){
    if (!validFile(url, buf)) return;
    return caches.open(CACHE).then(function(c){
      return c.put(key, new Response(buf, { status: res.status, statusText: res.statusText, headers: res.headers })).then(function(){ return trim(c); });
    });
  }).catch(function(){}));
}

/* Small page shown when another page of this folder is opened offline and
   was never saved, instead of silently showing the app in its place. */
function offlinePage(){
  var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Offline</title></head><body style="font:20px/1.5 system-ui,sans-serif;background:#f3eee4;color:#161616;padding:1.5rem;max-width:32rem;margin:auto">' +
    '<p><b>这个页面没有存在手机里，要上网才能打开。</b></p>' +
    '<p><b>This page isn’t saved on this phone. Connect to the internet to open it.</b></p>' +
    '<p><b>Halaman ini tidak disimpan dalam telefon ini. Sambung ke internet untuk membukanya.</b></p>' +
    '<p><a href="./" style="color:#2e7a2a">根系共生实验室 · Root symbiosis lab · Makmal Simbiosis Akar</a></p></body></html>';
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

/* install: the whole app (index.html and every script it names, each the right version) must be in the cache before
   this worker is allowed to take over; if it can't be, installing fails and the browser keeps the worker it has (or
   none) and tries again on the next visit. Safe to take over at once because the cache name is stable. */
self.addEventListener("install", function(e){
  e.waitUntil(
    locked(function(){
      return update().then(function(st){
        return complete().then(function(ok){
          if (!ok) throw new Error("app not completely saved");
          if (st === "changed") return setPending();
        });
      });
    }).then(function(){ return self.skipWaiting(); })
  );
});

/* activate: delete only THIS app's other caches (e.g. old versioned ones).
   Cache Storage is shared by the whole origin — on <user>.github.io that is
   every project page — so never delete caches without our prefix. */
self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        return (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE) ? caches.delete(k) : null;
      }));
    }).then(function(){ return self.clients.claim(); })
      .then(takePending).then(function(had){ if (had) return tellWindows(); })
  );
});

/* fetch:
   - the app's own page → the cached app, instantly; network only if nothing is
     cached, and then the whole app is saved in the background by update()
   - other pages in this folder → network, then a saved copy, then an offline note
   - scripts in js/ → the saved copy of exactly the version asked for; if it is not saved, the network copy only when
     its bytes match the version asked for, otherwise an error (the page then reloads once, see index.html)
   - other shell files → their saved copy
   - other same-origin files → cache first, then network (newest 20 kept)
   - cross-origin → left alone (API calls etc. are the page's business)
   Freshness is handled by the "check" message, not here. */
self.addEventListener("fetch", function(e){
  var req = e.request;
  if (req.method !== "GET") return;
  var url; try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.url.indexOf(SCOPE) !== 0) return;
  var bare = req.url.split(/[?#]/)[0];
  var appPage = (bare === SCOPE || bare === INDEX_URL);

  if (req.mode === "navigate" && !appPage){
    e.respondWith(
      fetch(req).then(function(res){
        if (res && res.ok && res.type === "basic") keep(e, bare, res.clone());
        return res;
      }).catch(function(){
        return fromCache(bare).then(function(hit){ return hit || offlinePage(); });
      })
    );
    return;
  }
  if (req.mode === "navigate"){
    e.respondWith(
      fromCache(INDEX_URL).then(function(hit){
        if (hit) return hit;
        return fetch(req).then(function(res){
          if (res && res.status === 200) e.waitUntil(locked(update).catch(function(){}));
          return res;
        }).catch(offlinePage);
      })
    );
    return;
  }
  if (isJs(req.url)){
    e.respondWith(scriptFor(e, req));
    return;
  }
  var shell = SHELL_URLS.indexOf(bare) >= 0;
  e.respondWith(
    (shell ? fromCache(bare) : fromCache(req)).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.status === 200 && res.type === "basic" && SHELL_URLS.indexOf(bare) < 0) keep(e, req, res.clone());
        return res;
      });
    })
  );
});

/* a script: the saved copy of exactly that address; otherwise the network's copy, kept only if it is the version
   asked for. A wrong version is never handed to the page: it gets a 503 instead, and index.html reloads once. */
function wrongVersion(){
  return new Response("/* this version of the script is not available */", { status: 503, headers: { "Content-Type": "text/javascript" } });
}
function scriptFor(e, req){
  return fromCache(req.url).then(function(hit){
    if (hit) return hit;
    return fetch(req).then(function(res){
      if (!res || res.status !== 200 || !isScript(req.url)) return res;
      return res.clone().arrayBuffer().then(function(buf){
        if (!validFile(req.url, buf)) return wrongVersion();
        return hashOk(req.url, buf).then(function(ok){
          if (!ok) return wrongVersion();
          if (res.type === "basic") e.waitUntil(locked(function(){ return save([{ url: req.url, buf: buf, type: res.headers.get("Content-Type") || "" }]); }));
          return res;
        });
      });
    });
  });
}

/* "check" from a page: see update(). Several open windows can ask at once;
   they all share one run. */
var running = null;
function check(){
  return locked(update).then(function(st){ if (st === "changed") return tellWindows(); });
}
self.addEventListener("message", function(e){
  if (e.data !== "check") return;
  if (!running){
    running = check().then(function(){ running = null; }, function(){ running = null; });
  }
  e.waitUntil(running);
});
