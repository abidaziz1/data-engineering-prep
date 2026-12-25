# Working without a connection

## What a visitor gets

- Every page that you open is saved on your device. It opens again without a connection.
- `offline/index.html` keeps whole courses and practice pages that you have not opened yet.
- SQL and Python run in the browser, so they work offline once their course is saved. The Python engine is about 7 MB and every Python course shares it.
- Visit counting is off without a connection.

## How it works

`sw.js` at the root is a service worker. The network comes first: while you are online you get the newest files, and the worker updates the saved copy as it goes. A copy is used when the network fails, or when it says nothing for 5 seconds.

Opened from a folder (`file://`), none of this runs. The files are on your device already.

## When you change the site

Run this after you add, remove or rename a file that a page loads:

```
node dev/build-offline.js
```

A file that only a worker asks for is easy to miss: add it to `SQL` or `PYTHON` in `dev/build-offline.js`.

`node dev/offline-test.js` fails when the list is out of date or a page does not load `shared/js/offline.js`. `node dev/offline-test.js --walk` opens every screen and fails when a screen asks for a file that the list leaves out.

## How to take it away again

Deleting `sw.js` is not enough. A browser that already has the worker keeps it when the file disappears. Replace `sw.js` with this, publish, and leave it there for a few weeks:

```js
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) { return Promise.all(names.filter(function (n) { return n.indexOf('dep-pages-') === 0; }).map(function (n) { return caches.delete(n); })); })
    .then(function () { return self.registration.unregister(); }));
});
```

Also remove the `register` call in `shared/js/offline.js`, or the next visit installs the worker again.
