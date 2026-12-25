/* Keeps a copy of what you open, so that it opens again without a connection.
   The network always comes first: while you are online you get the newest version, and a copy is used only when the network does not answer.
   To take this away from browsers that already have it, do not delete the file. See docs/OFFLINE.md. */
'use strict';
var PREFIX = 'dep-pages-', CACHE = PREFIX + '1', WAIT = 5000;
/* one copy for each file: what follows ? or # picks a screen, and "page/index.html" is "page/" */
function key(url) { return url.split('#')[0].split('?')[0].replace(/\/index\.html$/, '/'); }
function save(url, res) {
  if (res.status !== 200 || res.type !== 'basic') return Promise.resolve();
  /* a browser refuses a redirected answer for a page, so keep a plain one */
  if (res.redirected) res = new Response(res.body, { headers: res.headers });
  return caches.open(CACHE).then(function (c) { return c.put(key(url), res); }).catch(function () { /* the device is full: the page still works */ });
}
function saved(url) { return caches.open(CACHE).then(function (c) { return c.match(key(url), { ignoreVary: true }); }).catch(function () { return undefined; }); }
function missing() {
  var list = self.registration.scope + 'offline/';
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>No connection</title>' +
    '<body style="font:1.1rem/1.6 system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem"><h1>No connection</h1>' +
    '<p>This page is not saved on this device yet. Open it once while you are online, or keep it from the list.</p><p><a href="' + list + '">See what is saved on this device</a></p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
/* the page that lists what is saved has to open even if you never visited it */
var FIRST = ['offline/', 'offline/page.js', 'offline/offline.css', 'shared/data/offline.js', 'shared/js/offline.js', 'shared/css/hub.css', 'shared/css/pages.css'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(Promise.all(FIRST.map(function (f) {
    var url = self.registration.scope + f;
    return fetch(url).then(function (res) { return save(url, res); }).catch(function () { /* it is saved the next time */ });
  })));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n.indexOf(PREFIX) === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || r.url.indexOf(self.registration.scope) !== 0 || r.headers.has('range')) return;
  var net = fetch(r).then(function (res) {
    try { e.waitUntil(save(r.url, res.clone())); } catch (err) { /* the answer came after a copy was already used */ }
    return res;
  });
  e.respondWith(new Promise(function (resolve, reject) {
    var done = false;
    function give(res) { if (!done) { done = true; resolve(res); } }
    /* a network that says nothing for five seconds counts as gone, if there is a copy */
    var t = setTimeout(function () { saved(r.url).then(function (hit) { if (hit) give(hit); }); }, WAIT);
    net.then(function (res) { clearTimeout(t); give(res); }, function (err) {
      clearTimeout(t);
      saved(r.url).then(function (hit) { if (hit) give(hit); else if (r.mode === 'navigate') give(missing()); else if (!done) { done = true; reject(err); } });
    });
  }));
});
