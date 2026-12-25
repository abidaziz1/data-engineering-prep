/* The page where you keep courses on this device. The list of files is shared/data/offline.js, written by dev/build-offline.js. */
(function () {
  'use strict';
  var L = window.OFFLINE_LIST, O = window.OFFLINE, busy = false;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mb(bytes) { return bytes < 950000 ? Math.max(1, Math.round(bytes / 1000)) + ' KB' : (bytes / 1e6).toFixed(1) + ' MB'; }
  function files(item) { return item.files.map(function (f) { return L.files[f]; }); }
  function sum(list) { var seen = {}, n = 0; list.forEach(function (item) { item.files.forEach(function (f) { if (!seen[f]) { seen[f] = 1; n += L.sizes[f]; } }); }); return n; }
  function say(text) { $('state').textContent = text; }
  if (!O.can) {
    say(location.protocol === 'file:' ? 'You opened the site from files on this device, so it already works without a connection.' : 'This browser does not let the site save pages. A private window is the usual reason.');
    return;
  }
  var all = L.items, byId = {};
  all.forEach(function (x) { byId[x.id] = x; });

  /* looking must not create the store that "remove all" has just removed */
  function have() { return caches.has(O.cache).then(function (yes) { return yes ? caches.open(O.cache).then(function (c) { return c.keys(); }) : []; }).then(function (reqs) { var set = {}; reqs.forEach(function (r) { set[r.url] = 1; }); return set; }); }
  function url(file) { return O.root + file; }
  function count(item, set) { return files(item).filter(function (f) { return set[O.key(url(f))]; }).length; }
  /* The files in an item's own folder that no other item asks for. Styles, fonts and data that two items share say nothing about either. */
  var used = {};
  all.forEach(function (item) { item.files.forEach(function (f) { used[f] = (used[f] || 0) + 1; }); });
  function alone(item) { return item.files.filter(function (f) { return used[f] === 1 && item.own.some(function (p) { return L.files[f].indexOf(p) === 0; }); }).map(function (f) { return O.key(url(L.files[f])); }); }
  function started(item, set) { return item.own.length ? alone(item).some(function (u) { return set[u]; }) : count(item, set) > 0; }

  function row(item) {
    return '<li data-id="' + item.id + '"><span class="what"><b>' + esc(item.title) + '</b><small>about ' + mb(sum([item])) + (item.note ? ', ' + esc(item.note) : '') + '</small></span>' +
      '<span class="how">Checking</span><button type="button" class="btn small" data-do="keep" aria-label="Keep ' + esc(item.title) + '">Keep</button>' +
      (item.own.length ? '<button type="button" class="btn small" data-do="drop" aria-label="Remove ' + esc(item.title) + '" hidden>Remove</button>' : '') + '</li>';
  }
  $('tools').innerHTML = all.filter(function (x) { return x.group === 'tools'; }).map(row).join('');
  $('courses').innerHTML = all.filter(function (x) { return x.group === 'courses'; }).map(row).join('');
  $('all').textContent = 'Keep everything (about ' + mb(sum(all)) + ')';

  function show() {
    return have().then(function (set) {
      var kept = 0;
      all.forEach(function (item) {
        var li = document.querySelector('li[data-id="' + item.id + '"]'), n = count(item, set), full = n === item.files.length;
        var how = li.querySelector('.how'), drop = li.querySelector('[data-do="drop"]');
        var some = !full && started(item, set);
        how.textContent = full ? 'Saved' : some ? 'Partly saved' : 'Not saved';
        how.className = 'how ' + (full ? 'yes' : some ? 'part' : '');
        li.querySelector('[data-do="keep"]').hidden = full;
        if (drop) drop.hidden = !(item.own.length && (full || some));
        if (full) kept++;
      });
      return kept;
    });
  }

  /* six files at a time; answers how many failed */
  function fetchAll(list, what) {
    var queue = list.slice(), done = 0, failed = 0;
    say('Saving ' + what + ': 0 of ' + list.length + ' files');
    function next() {
      var f = queue.shift(); if (f === undefined) return Promise.resolve();
      return O.put(url(f)).then(function (ok) { done++; if (!ok) failed++; say('Saving ' + what + ': ' + done + ' of ' + list.length + ' files'); return next(); });
    }
    return Promise.all([0, 1, 2, 3, 4, 5].map(next)).then(function () { return failed; });
  }
  function keep(items, what) {
    var seen = {}, list = [];
    items.forEach(function (i) { files(i).forEach(function (f) { if (!seen[f]) { seen[f] = 1; list.push(f); } }); });
    return fetchAll(list, what).then(function (failed) {
      return show().then(function () { say(failed ? 'Could not save ' + failed + (failed === 1 ? ' file' : ' files') + '. Check the connection, or free some space, and press Keep again.' : 'Saved: ' + what + '.'); });
    });
  }
  /* takes away what is in the item's folder, except the files that another saved item needs */
  function drop(item) {
    return have().then(function (set) {
      var needed = {};
      all.forEach(function (o) { if (o !== item && count(o, set) === o.files.length) files(o).forEach(function (f) { needed[O.key(url(f))] = 1; }); });
      return caches.open(O.cache).then(function (c) {
        var gone = Object.keys(set).filter(function (k) { return !needed[k] && item.own.some(function (p) { return k.indexOf(url(p)) === 0; }); });
        return Promise.all(gone.map(function (k) { return c.delete(k); }));
      });
    }).then(show).then(function () { say('Removed: ' + item.title + '.'); });
  }
  function wipe() {
    return caches.keys().then(function (names) { return Promise.all(names.filter(function (n) { return n.indexOf(O.prefix) === 0; }).map(function (n) { return caches.delete(n); })); })
      .then(show).then(function () { say('All saved pages are removed. Your progress is still here.'); });
  }
  function once(job) { if (busy) return; busy = true; document.body.classList.add('busy'); var end = function () { busy = false; document.body.classList.remove('busy'); }; job().then(end, function () { end(); say('That did not work. Try again.'); }); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-do]'); if (!b) return;
    var item = byId[b.closest('li').getAttribute('data-id')], li = b.closest('li');
    once(function () {
      var job = b.getAttribute('data-do') === 'keep' ? keep([item], item.title) : drop(item);
      /* the button that was pressed goes away, so the keyboard moves to the one that took its place */
      return job.then(function () { var other = li.querySelector('button[data-do]:not([hidden])'); if (other && document.activeElement === document.body) other.focus(); });
    });
  });
  $('all').onclick = function () { once(function () { return keep(all, 'everything'); }); };
  $('wipe').onclick = function () { once(wipe); };
  $('list').hidden = false;
  show();
})();
