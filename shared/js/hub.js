/* The front page: one clear way back for a returning learner, the search (find.js), the progress of each card, the three optional tasks and the drill questions that are due.
   It reads shared/data/library.js and what the tutorials saved in this browser. Nothing is sent anywhere. */
(function () {
  'use strict';
  var LIB = window.LIB, X = window.LIBX, E = window.EVID;
  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var KEY = /^[\w.-]{1,60}:\d{1,3}$/, ID = /^[\w.-]{1,60}$/;

  /* ---------- the search ---------- */
  var form = $('.finder');
  if (window.FIND && form) {
    form.hidden = false;
    window.FIND.mount({ input: $('#find'), out: $('#results'), status: $('#found'), clear: $('#find-clear'), src: 'shared/data/search.js', first: 'sales-report/index.html?path=junior#m1-see:0' });
    all('[data-try]').forEach(function (b) { b.addEventListener('click', function () { window.FIND.search(b.getAttribute('data-try')); $('#find').focus(); }); });
    /* words handed over by the "page not found" page. They arrive after #, which is never sent to a server, and leave the address at once. */
    var asked = /^#find=(.+)$/.exec(location.hash), words = '';
    if (asked) {
      try { words = decodeURIComponent(asked[1]).slice(0, 100).trim(); } catch (e) {}
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      if (words) { window.FIND.search(words); $('#find').focus(); }
    }
  }

  function has(c, scene) { return (';' + c.frames).indexOf(';' + scene + ',') >= 0; }
  function draw() {
    if (!X) return;
    var states = {}; LIB.courses.forEach(function (c) { var st = X.state(c); if (st) states[c.id] = st; });

    /* ---------- progress on each card ---------- */
    all('a.card.ready').forEach(function (card) {
      var old = $('.prog', card); if (old) old.remove();
      var c = LIB.courses.filter(function (x) { return x.href === card.getAttribute('href'); })[0], st = c && states[c.id]; if (!st) return;
      var pr = X.progress(c, st.track || c.defaultTrack, st); if (!pr.seen) return;
      var d = document.createElement('div'), n = E ? E.count(st) : null, solved = n ? n.help + n.solo : 0; d.className = 'prog';
      d.innerHTML = '<span class="bar" aria-hidden="true"><i style="width:' + pr.pct + '%"></i></span><span>' + (pr.pct >= X.DONE ? 'Viewed all of the ' + esc(pr.track.name.toLowerCase()) : 'Viewed ' + pr.pct + '% of the ' + esc(pr.track.name.toLowerCase())) + (solved ? ', solved ' + solved + (solved === 1 ? ' task' : ' tasks') : '') + '</span>';
      d.setAttribute('data-pct', String(pr.pct)); card.insertBefore(d, card.querySelector('.go'));
    });

    /* ---------- one clear way back ---------- */
    var box = $('#again'), last = read('dep.last.v1'), here = null, again = null;
    if (Array.isArray(last)) last.some(function (r) { var c = r && X.byId[r.c]; if (!c || !KEY.test(r.f) || !has(c, r.f.split(':')[0])) return false; here = { c: c, f: r.f, n: +r.n || 0, m: typeof r.m === 'string' ? r.m : '' }; return true; });
    if (!here) {                                                   /* a visit from before this list existed: the tutorial with the most screens seen */
      var best = 1; LIB.courses.forEach(function (c) { var st = states[c.id], k = st && st.seen ? Object.keys(st.seen).length : 0; if (k > best && KEY.test(st.frame) && has(c, st.frame.split(':')[0])) { best = k; here = { c: c, f: st.frame, n: +(/^m(\d+)/.exec(st.frame) || [])[1] || 0, m: '' }; } });
    }
    if (E) (here ? [here.c] : []).concat(LIB.courses).some(function (c) {
      var st = states[c.id]; if (!st) return false;
      var r = E.retry(st).filter(function (x) { return ID.test(x.id) && has(c, x.id) && !(here && here.c === c && here.f.split(':')[0] === x.id); })[0]; if (!r) return false;
      var t = ((st.ev || {})[r.id] || {}).t; again = { c: c, id: r.id, t: typeof t === 'string' ? t : r.kind === 'say' ? 'An interview question' : 'A task in mission ' + ((/^m(\d+)/.exec(r.id) || [])[1] || 1) }; return true;
    });
    function to(c, frame) { var st = states[c.id] || {}, t = X.track(c, st.track); return c.href + (t ? '?path=' + encodeURIComponent(t.id) : '') + '#' + frame; }
    box.hidden = !here && !again;
    box.innerHTML = (here ? '<a class="act main" href="' + esc(to(here.c, here.f)) + '"><b>Continue: ' + esc(here.c.short) + '</b><span>' + (here.n ? 'Mission ' + here.n + (here.m ? ': ' + esc(here.m) : '') : 'Where you stopped') + '</span></a>' : '') +
      (again ? '<a class="act" href="' + esc(to(again.c, again.id + ':0')) + '"><b>Try again: ' + esc(again.t) + '</b><span>' + esc(again.c.short) + ', not solved yet</span></a>' : '');

    /* ---------- the three optional tasks ---------- */
    all('[data-task]').forEach(function (li) {
      var k = li.getAttribute('data-task').split(' '), e = E && states[k[0]] ? E.of(states[k[0]], k[1]) : null, l = li.getAttribute('data-learn').split(' ');
      var old = $('.skip', li); if (old) old.remove();
      var s = document.createElement('span'); s.className = 'skip';
      var learn = '<a href="' + l[0] + '/index.html?path=junior#' + l[1] + ':0">' + li.getAttribute('data-skip') + '</a>';
      s.innerHTML = !e ? 'If you solve it, skip ' + learn + ' (' + li.getAttribute('data-why') + ').' : e.s === 'solo' ? '<b>Solved independently.</b> You can skip ' + learn + '.' : '<b>' + E.NAMES[e.s] + '.</b> ' + learn + ' is a good next step: ' + li.getAttribute('data-why') + '.';
      li.appendChild(s);
    });

    /* ---------- drill questions that are due ---------- */
    var go = $('#drill-go'), dr = read('dep.drill.v1');
    if (go && dr && dr.v === 1 && dr.items && typeof dr.items === 'object') {
      var today = X.today(), due = 0; Object.keys(dr.items).forEach(function (k) { var it = dr.items[k]; if (it && it.n && it.d <= today) due++; });
      if (due) go.textContent = due + ' question' + (due === 1 ? ' is' : 's are') + ' due today';
    }
  }
  draw();
  if (window.PROGRESS && $('#progress-box')) { window.PROGRESS.mount($('#progress-box')); window.PROGRESS.onchange = draw; }
  window.addEventListener('pageshow', function (e) { if (e.persisted) draw(); });

  /* a link to a closed part of the page opens it, and "Find a topic" puts the cursor in the box */
  all('a[href="#find"]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); $('#find').focus(); $('#search-h').scrollIntoView({ block: 'start' }); }); });
})();
