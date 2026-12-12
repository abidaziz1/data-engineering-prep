/* The front page: a finder for the tutorials, the progress of each card and the number of drill questions that are due.
   It reads shared/data/library.js and what the tutorials saved in this browser (dep.<id>.v1 and dep.drill.v1). Nothing is sent anywhere. */
(function () {
  'use strict';
  var LIB = window.LIB;
  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- the finder ---------- */
  var cards = all('a.card.ready'), box = $('#find'), found = $('#found'), bar = $('.finder'), jump = $('.jump');
  var grids = all('main .grid').filter(function (g) { return !g.classList.contains('plan'); });
  function headingOf(grid) {
    var h = grid.previousElementSibling;
    while (h && !/^H[23]$/.test(h.tagName)) h = h.previousElementSibling;
    return h;
  }
  var hay = cards.map(function (c) { return (c.textContent + ' ' + c.getAttribute('href')).toLowerCase().replace(/\s+/g, ' '); });
  function filter() {
    var words = box.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    cards.forEach(function (c, i) {
      var ok = words.every(function (w) { return hay[i].indexOf(w) >= 0; });
      c.hidden = !ok; if (ok) shown++;
    });
    grids.forEach(function (g) {
      var any = all('a.card.ready', g).some(function (c) { return !c.hidden; }), h = headingOf(g);
      g.hidden = !any;
      if (h) { h.hidden = !any; if (h.id === 'projects') { var n = h.nextElementSibling; if (n && n.classList.contains('note')) n.hidden = !any; } }
    });
    if (jump) jump.hidden = words.length > 0;
    found.textContent = !words.length ? '' : shown ? shown + ' of ' + cards.length + ' tutorials' : 'No tutorial matches. Try one short word, such as kafka or sql.';
  }
  if (box && bar) {
    bar.hidden = false;
    box.addEventListener('input', filter);
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { box.value = ''; filter(); } });
  }

  /* ---------- progress on each card ---------- */
  var X = window.LIBX;
  if (X) {
    var byHref = {};
    LIB.courses.forEach(function (c) { byHref[c.href] = c; });
    cards.forEach(function (card) {
      var c = byHref[card.getAttribute('href')], st = c && X.state(c);
      if (!st) return;
      var pr = X.progress(c, st.track || c.defaultTrack, st);
      if (!pr.seen) return;
      var d = document.createElement('div');
      d.className = 'prog';
      d.innerHTML = '<span class="bar" aria-hidden="true"><i style="width:' + pr.pct + '%"></i></span><span>' + (pr.pct >= X.DONE ? 'Finished the ' + pr.track.name.toLowerCase() : pr.pct + '% of the ' + pr.track.name.toLowerCase()) + '</span>';
      d.setAttribute('data-pct', String(pr.pct));
      card.insertBefore(d, card.querySelector('.go'));
    });
  }

  /* ---------- drill questions that are due ---------- */
  var go = $('#drill-go'), dr = read('dep.drill.v1');
  if (go && dr && dr.v === 1 && dr.items && typeof dr.items === 'object') {
    var d = new Date(), today = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000), due = 0;
    Object.keys(dr.items).forEach(function (k) { var it = dr.items[k]; if (it && it.n && it.d <= today) due++; });
    if (due) go.innerHTML = due + ' question' + (due === 1 ? ' is' : 's are') + ' due today &rarr;';
  }
})();
