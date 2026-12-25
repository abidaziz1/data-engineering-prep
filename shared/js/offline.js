/* Saves what you open, so that it opens again without a connection (sw.js). offline/index.html keeps whole courses.
   It does nothing when the site is opened from files on your device: that works without a connection already. */
(function () {
  'use strict';
  var me = document.currentScript, ROOT = me ? new URL('../../', me.src).href : '';
  var O = window.OFFLINE = { cache: 'dep-pages-1', prefix: 'dep-pages-', root: ROOT };
  O.can = !!(ROOT && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator && window.caches);
  O.key = function (url) { return url.split('#')[0].split('?')[0].replace(/\/index\.html$/, '/'); };
  /* fetch one file and keep it; answers true when it is kept */
  O.put = function (url, mode) {
    return fetch(url, { cache: mode || 'no-cache' }).then(function (res) {
      if (res.status !== 200) return false;
      return caches.open(O.cache).then(function (c) { return c.put(O.key(url), res); }).then(function () { return true; });
    }).catch(function () { return false; });
  };
  if (!O.can) return;
  window.addEventListener('load', function () {
    var first = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register(ROOT + 'sw.js').then(function () {
      if (!first) return;
      /* the worker was not there while this page loaded, so keep what the page used */
      return navigator.serviceWorker.ready.then(function () {
        var urls = [location.href].concat(performance.getEntriesByType('resource').map(function (e) { return e.name; }));
        urls.filter(function (u, i) { return u.indexOf(ROOT) === 0 && urls.indexOf(u) === i; }).forEach(function (u) { O.put(u, 'force-cache'); });
      });
    }).catch(function () { /* refused, for example in a private window: the site works as before */ });
  });
})();
