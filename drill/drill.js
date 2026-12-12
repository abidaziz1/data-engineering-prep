/* Interview drill. It reads shared/data/library.js (the tutorials) and drill/data/<tutorial>.js (their questions); both are written by dev/build-library.js.
   Progress is one object in localStorage ('dep.drill.v1'): for each question s (the run of clean answers), d (the day it is due), l (the last grade) and n (the number of tries).
   A question you nail comes back after 2, 4, 8, 16 and then 32 days. A question you answer in part comes back tomorrow, and a question you miss comes back today.
   Nothing here is sent anywhere. */
(function () {
  'use strict';
  var LAB = window.LAB, LIB = window.LIB;
  var root = document.getElementById('drill');
  if (!LAB || !LIB || !root) { if (root) root.innerHTML = '<p class="msg err">The drill could not load shared/data/library.js.</p>'; return; }
  var esc = LAB.esc, md = LAB.md, mdb = LAB.mdBlock, $ = function (s, r) { return (r || document).querySelector(s); };

  var KEY = 'dep.drill.v1';
  var AFTER = [0, 2, 4, 8, 16, 32];                     /* days until a question returns after this many clean answers in a row */
  var LEVELS = [
    { id: 1, name: 'Junior', text: 'What a junior data engineer is asked.' },
    { id: 2, name: 'Senior', text: 'Adds design, trade-offs and running it in production.' },
    { id: 3, name: 'Everything', text: 'Adds the finer follow-up points.' }
  ];
  var MODES = [
    { id: 'spaced', name: 'Today\'s set', text: 'Questions that are due first, then new ones.' },
    { id: 'random', name: 'Random mix', text: 'Any question from your tutorials, in a random order.' },
    { id: 'weak', name: 'Weak spots', text: 'Only questions you graded Missed or Partly.' }
  ];
  var SIZES = [5, 10, 20, 30];
  var BY = {};
  LIB.courses.forEach(function (c) { BY[c.id] = c; });

  var seed = (/[?&]seed=([\w-]+)/.exec(location.search) || [])[1] || String(Date.now());
  var sessionNo = 0, run = null, timer = null;

  /* ---------- progress in this browser ---------- */
  function read() {
    var s = LAB.store.get(KEY, null);
    if (!s || s.v !== 1 || !s.items || typeof s.items !== 'object' || Array.isArray(s.items)) s = { v: 1, items: {}, prefs: {} };
    var p = s.prefs = (s.prefs && typeof s.prefs === 'object') ? s.prefs : {};
    p.sel = Array.isArray(p.sel) ? p.sel.filter(function (id) { return BY[id]; }) : [];
    if ([1, 2, 3].indexOf(p.level) < 0) p.level = 2;
    if (!MODES.some(function (m) { return m.id === p.mode; })) p.mode = 'spaced';
    if (SIZES.indexOf(p.size) < 0) p.size = 10;
    return s;
  }
  var store = read();
  function save() { LAB.store.set(KEY, store); }
  function today() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function courseOf(key) { return key.slice(0, key.indexOf('/')); }
  function shortName(c) { return c.short || c.title; }
  function lvlName(t) { return t === 1 ? 'Junior' : t === 2 ? 'Senior' : 'Extra'; }

  /* ---------- the questions of the chosen tutorials ---------- */
  function loadQuestions(ids) {
    window.LIBQ = window.LIBQ || {};
    return Promise.all(ids.map(function (id) {
      if (window.LIBQ[id]) return Promise.resolve();
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'data/' + id + '.js';
        s.onload = function () { window.LIBQ[id] ? resolve() : reject(new Error('The questions of ' + id + ' are empty.')); };
        s.onerror = function () { reject(new Error('Could not load the questions of ' + shortName(BY[id]) + '. Check your connection and try again.')); };
        document.head.appendChild(s);
      });
    }));
  }

  /* a link to the question inside its tutorial; it widens the path of the tutorial only when the question is not on the path that the learner uses */
  function linkTo(w) {
    var c = BY[w.c], st = LAB.store.get(c.key, null), tid = st && st.track ? st.track : c.defaultTrack, cur = 2;
    c.tracks.forEach(function (t) { if (t.id === tid) cur = t.level; });
    var qs = '';
    if (w.q.t > cur) {
      var need = c.tracks.filter(function (t) { return t.level >= w.q.t; }).sort(function (a, b) { return a.level - b.level; })[0];
      if (need) qs = '?path=' + encodeURIComponent(need.id);
    }
    return '../' + c.id + '/index.html' + qs + '#' + encodeURIComponent(w.q.id) + ':1';
  }

  /* ---------- setup ---------- */
  function counts() {
    var p = store.prefs, td = today(), answered = 0, nailed = 0, due = 0;
    Object.keys(store.items).forEach(function (k) {
      var it = store.items[k];
      if (!it || !it.n) return;
      answered++; if (it.l === 3) nailed++;
      if (it.d <= td && p.sel.indexOf(courseOf(k)) >= 0) due++;
    });
    var inScope = 0;
    p.sel.forEach(function (id) { inScope += BY[id].byLevel[p.level] || 0; });
    return { answered: answered, nailed: nailed, due: due, inScope: inScope };
  }
  function statsHtml() {
    var c = counts();
    return '<div class="st due"><b>' + fmt(c.due) + '</b><span>due now in your tutorials</span></div>' +
      '<div class="st"><b>' + fmt(c.answered) + '</b><span>questions answered so far</span></div>' +
      '<div class="st"><b>' + (c.answered ? Math.round(c.nailed / c.answered * 100) + '%' : 'none yet') + '</b><span>nailed on the last try</span></div>' +
      '<div class="st"><b>' + fmt(c.inScope) + '</b><span>questions in your choice</span></div>';
  }
  function groupsHtml() {
    var p = store.prefs;
    return LIB.groups.map(function (g) {
      var cs = LIB.courses.filter(function (c) { return c.group === g.id; });
      if (!cs.length) return '';
      return '<div class="groupbox"><h3>' + esc(g.title) + '<button type="button" data-a="grp" data-g="' + esc(g.id) + '">All of these</button></h3><div class="chips">' +
        cs.map(function (c) {
          return '<button type="button" class="cb" data-c="' + esc(c.id) + '" aria-pressed="' + (p.sel.indexOf(c.id) >= 0 ? 'true' : 'false') + '">' + esc(shortName(c)) + '<small>' + c.byLevel[p.level] + '</small></button>';
        }).join('') + '</div></div>';
    }).join('');
  }
  function radios(items, cur, attr, label) {
    return '<div class="opts" role="radiogroup" aria-label="' + esc(label) + '">' + items.map(function (o) {
      return '<button type="button" class="opt" role="radio" aria-checked="' + (o.id === cur ? 'true' : 'false') + '" data-' + attr + '="' + esc(o.id) + '"><b>' + esc(o.name) + '</b><span>' + esc(o.text) + '</span></button>';
    }).join('') + '</div>';
  }
  function viewSetup(note) {
    stopTimer(); run = null;
    var p = store.prefs, total = LIB.courses.reduce(function (s, c) { return s + c.questions; }, 0);
    root.innerHTML =
      '<div class="pagehead"><h1>Interview drill</h1><p>' + fmt(total) + ' questions from ' + LIB.courses.length + ' tutorials. Say each answer out loud, check the model answer, then grade yourself. ' +
      'A question you miss comes back today. One you nail comes back after 2, 4, 8, 16 and then 32 days. Your progress stays in this browser.</p></div>' +
      '<div class="stats" id="dstats" aria-label="Your drill so far">' + statsHtml() + '</div>' +
      '<div class="panel"><h2>1. Choose the tutorials</h2><p class="hint">The number on each button is how many questions it has at the level you choose below.</p>' +
      '<div class="row"><button type="button" class="btn small" data-a="all">Every tutorial</button><button type="button" class="btn small" data-a="started">The ones I started</button><button type="button" class="btn small" data-a="none">Clear</button></div>' +
      '<div id="groups">' + groupsHtml() + '</div></div>' +
      '<div class="panel"><h2>2. Choose a level</h2>' + radios(LEVELS, p.level, 'l', 'Level') + '</div>' +
      '<div class="panel"><h2>3. Choose how to pick the questions</h2>' + radios(MODES, p.mode, 'm', 'How to pick the questions') + '</div>' +
      '<div class="panel"><h2>4. How many questions</h2><div class="row"><label for="size">Questions in this set:</label><select class="sel" id="size">' +
      SIZES.map(function (n) { return '<option value="' + n + '"' + (n === p.size ? ' selected' : '') + '>' + n + ' (about ' + Math.round(n * 1.5) + ' minutes)</option>'; }).join('') + '</select></div></div>' +
      '<div class="row"><button type="button" class="btn primary" id="start">Start the drill</button><span id="startinfo" role="status"></span></div>' +
      '<div id="setupmsg" class="msg' + (note && note.err ? ' err' : '') + '" role="status"' + (note ? '' : ' hidden') + '>' + (note ? esc(note.text) : '') + '</div>' +
      '<p class="keys">While you answer: <kbd>Space</kbd> shows the model answer, <kbd>T</kbd> starts the timer, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> grade yourself.</p>' +
      '<p><button type="button" class="btn small" data-a="reset">Erase my drill progress</button></p>';
  }
  function refreshSetup() {
    $('#dstats').innerHTML = statsHtml();
    $('#groups').innerHTML = groupsHtml();
  }
  function note(text, err) {
    var m = $('#setupmsg'); if (!m) return;
    m.textContent = text; m.hidden = !text; m.className = 'msg' + (err ? ' err' : '');
  }
  function startedIds() {
    return LIB.courses.filter(function (c) {
      var st = LAB.store.get(c.key, null);
      return st && st.seen && typeof st.seen === 'object' && Object.keys(st.seen).length > 0;
    }).map(function (c) { return c.id; });
  }

  /* ---------- building a set ---------- */
  function shuffled(arr, tag) {
    return LAB.shuffle(arr.map(function (_, i) { return i; }), seed + ':' + sessionNo + ':' + tag).map(function (pair) { return arr[pair[0]]; });
  }
  function build() {
    var p = store.prefs, td = today(), pool = [];
    p.sel.forEach(function (cid) {
      (window.LIBQ[cid] || []).forEach(function (q) { if (q.t <= p.level) pool.push({ c: cid, q: q, k: cid + '/' + q.id, again: false }); });
    });
    sessionNo++;
    var it = function (w) { return store.items[w.k]; };
    var tried = function (w) { return it(w) && it(w).n > 0; };
    var picked;
    if (p.mode === 'weak') {
      picked = pool.filter(function (w) { return tried(w) && it(w).l < 3; })
        .sort(function (a, b) { return (it(a).l - it(b).l) || (it(a).d - it(b).d); });
    } else if (p.mode === 'random') {
      picked = shuffled(pool, 'r');
    } else {
      var due = pool.filter(function (w) { return tried(w) && it(w).d <= td; }).sort(function (a, b) { return (it(a).d - it(b).d) || (it(a).l - it(b).l); });
      var fresh = shuffled(pool.filter(function (w) { return !tried(w); }), 'n');
      var later = pool.filter(function (w) { return tried(w) && it(w).d > td; }).sort(function (a, b) { return it(a).d - it(b).d; });
      picked = due.concat(fresh, later);
    }
    return picked.slice(0, p.size);
  }
  function begin() {
    var p = store.prefs;
    if (!p.sel.length) { note('Choose at least one tutorial first.', true); return; }
    $('#start').disabled = true; $('#startinfo').textContent = ' Loading the questions...';
    loadQuestions(p.sel).then(function () {
      var queue = build();
      if (!queue.length) {
        viewSetup({ text: p.mode === 'weak' ? 'You have no Missed or Partly questions in these tutorials at this level yet. Use Today\'s set first, then come back here.' : 'There are no questions for this choice. Pick another level or more tutorials.', err: true });
        return;
      }
      run = { queue: queue, i: 0, step: 0, results: [], ticks: {}, mode: 'short' };
      viewQuestion();
    }).catch(function (e) {
      $('#start').disabled = false; $('#startinfo').textContent = '';
      note(e.message, true);
    });
  }

  /* ---------- one question ---------- */
  function chips(w) {
    return '<div class="chipline"><span class="tag course">' + esc(shortName(BY[w.c])) + '</span>' + (w.q.tag ? '<span class="tag">' + esc(w.q.tag) + '</span>' : '') +
      '<span class="tag lvl">' + lvlName(w.q.t) + '</span>' + (w.again ? '<span class="tag again">second try</span>' : '') + '</div>';
  }
  function runbar() {
    var n = run.queue.length;
    return '<div class="runbar"><span class="count">Question ' + (run.i + 1) + ' of ' + n + '</span><span class="bar"><i style="width:' + Math.round(run.i / n * 100) + '%"></i></span>' +
      '<button type="button" class="btn small" data-a="stop">Stop</button></div>';
  }
  function viewQuestion() {
    stopTimer();
    var w = run.queue[run.i];
    if (!w) { viewSummary(); return; }
    var q = w.q, secs = q.secs || 60, h;
    run.step = 0; run.mode = 'short';
    h = runbar() + '<div class="qcard">' + chips(w) +
      '<h2 class="qtext" id="qt" tabindex="-1">&ldquo;' + md(q.q) + '&rdquo;</h2>' +
      '<div class="think"><b>Your turn.</b> Say your answer out loud. Aim for about ' + secs + ' seconds, and try to cover ' + q.pts.length + ' things.' +
      '<div class="timer"><button type="button" class="btn small" data-a="timer">Start ' + secs + '-second timer</button><span class="tbar"><i></i></span><span class="tout" role="timer"></span></div></div>' +
      '<div class="row" style="margin-top:1rem"><button type="button" class="btn primary" data-a="reveal">Show the model answer</button><button type="button" class="btn small" data-a="skip">Skip this one</button></div>' +
      '<p class="keys"><kbd>Space</kbd> shows the answer, <kbd>T</kbd> starts the timer.</p></div>';
    root.innerHTML = h;
    focusHeading('#qt');
  }
  function viewAnswer() {
    stopTimer();
    var w = run.queue[run.i], q = w.q, it = store.items[w.k] || { s: 0 }, ticks = run.ticks[w.k] || (run.ticks[w.k] = {});
    run.step = 1;
    var cnt = Object.keys(ticks).filter(function (k) { return ticks[k]; }).length;
    var nextDays = AFTER[Math.min(5, (it.s || 0) + 1)];
    var h = runbar() + '<div class="qcard">' + chips(w) +
      '<p class="qmini" id="qt" tabindex="-1">&ldquo;' + md(q.q) + '&rdquo;</p>';
    if (q.long) {
      h += '<div class="tabs"><button type="button" class="btn small" data-a="mode" data-v="short" aria-pressed="' + (run.mode === 'short') + '">' + esc(q.shortLabel || '60-second answer') + '</button>' +
        '<button type="button" class="btn small" data-a="mode" data-v="long" aria-pressed="' + (run.mode === 'long') + '">2-minute answer</button></div>';
    }
    h += '<div class="answer" id="ans">' + mdb(run.mode === 'long' && q.long ? q.long : q.short) + '</div>' +
      '<div class="pts-h">Did you cover these? <span id="cnt">' + cnt + ' of ' + q.pts.length + '</span></div>' +
      q.pts.map(function (pt, k) { return '<label class="chk' + (ticks[k] ? ' on' : '') + '"><input type="checkbox" data-pt="' + k + '"' + (ticks[k] ? ' checked' : '') + '><span>' + md(pt) + '</span></label>'; }).join('');
    if (q.fu && q.fu.length) {
      h += '<div class="pts-h">Likely follow-ups</div>' + q.fu.map(function (f) { return '<details class="fu"><summary>' + md(f[0]) + '</summary><div>' + mdb(f[1]) + '</div></details>'; }).join('');
    }
    if (q.trap) h += '<div class="callout warn"><b>Common mistake.</b> ' + md(q.trap) + '</div>';
    if (q.real) h += '<div class="callout tip"><b>Make it yours.</b> ' + md(q.real) + '</div>';
    h += '<div class="pts-h">How did it go? Be harsh. Nobody is watching.</div>' +
      '<div class="grade"><button type="button" class="g1" data-g="1">Missed<small>comes back today</small></button>' +
      '<button type="button" class="g2" data-g="2">Partly<small>comes back tomorrow</small></button>' +
      '<button type="button" class="g3" data-g="3">Nailed it<small>comes back in ' + (w.again ? 1 : nextDays) + (nextDays === 1 || w.again ? ' day' : ' days') + '</small></button></div>' +
      '<p class="keys"><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> grade it. <a href="' + esc(linkTo(w)) + '" target="_blank" rel="noopener">Open this question in the tutorial</a></p></div>';
    root.innerHTML = h;
    focusHeading('#qt');
  }
  function refocus(sel) { var e = $(sel); if (e && e.focus) e.focus(); }
  function focusHeading(sel) { var e = $(sel); if (e && e.focus) { try { e.focus({ preventScroll: false }); } catch (x) { e.focus(); } } }

  function grade(g) {
    var w = run.queue[run.i], td = today();
    var it = store.items[w.k] || (store.items[w.k] = { s: 0, d: td, l: 0, n: 0 });
    it.n++; it.l = g;
    if (w.again) {
      it.d = g === 3 ? td + 1 : td;                      /* a second try on the same day does not move the question up or down */
    } else if (g === 3) {
      it.s = Math.min(5, (it.s || 0) + 1); it.d = td + AFTER[it.s];
    } else if (g === 2) {
      it.d = td + 1;
    } else {
      it.s = 0; it.d = td;
    }
    save();
    run.results.push({ w: w, g: g });
    if (g === 1 && !w.again) run.queue.push({ c: w.c, q: w.q, k: w.k, again: true });     /* a missed question returns at the end of this set, once */
    run.i++;
    viewQuestion();
  }

  /* ---------- the end of a set ---------- */
  function viewSummary() {
    stopTimer();
    var res = run.results, td = today();
    var tally = { 1: 0, 2: 0, 3: 0 }, perCourse = {}, weak = {};
    res.forEach(function (r) {
      tally[r.g]++;
      var c = perCourse[r.w.c] || (perCourse[r.w.c] = { 1: 0, 2: 0, 3: 0 });
      c[r.g]++;
      if (r.g < 3) weak[r.w.k] = r; else delete weak[r.w.k];
    });
    var weakList = Object.keys(weak).map(function (k) { return weak[k]; });
    var dueTomorrow = 0, dueNow = 0;
    Object.keys(store.items).forEach(function (k) {
      var it = store.items[k];
      if (!it || !it.n || store.prefs.sel.indexOf(courseOf(k)) < 0) return;
      if (it.d <= td) dueNow++; else if (it.d === td + 1) dueTomorrow++;
    });
    var h = '<div class="pagehead"><h1>' + (res.length ? 'Set finished' : 'Set stopped') + '</h1><p>' +
      (res.length ? 'You graded ' + res.length + ' answers. ' : 'You did not grade any question. ') +
      fmt(dueNow) + ' question' + (dueNow === 1 ? ' is' : 's are') + ' due now and ' + fmt(dueTomorrow) + ' tomorrow in your tutorials.</p></div>' +
      '<div class="sumgrid stats"><div class="st g1"><b>' + tally[1] + '</b><span>Missed</span></div><div class="st g2"><b>' + tally[2] + '</b><span>Partly</span></div><div class="st g3"><b>' + tally[3] + '</b><span>Nailed it</span></div></div>';
    var cids = Object.keys(perCourse);
    if (cids.length) {
      h += '<div class="panel"><h2>By tutorial</h2><div class="bycourse">' + cids.map(function (id) {
        var c = perCourse[id], n = c[1] + c[2] + c[3];
        return '<div><span>' + esc(shortName(BY[id])) + '</span><span class="meter" aria-hidden="true"><i class="a" style="width:' + c[3] / n * 100 + '%"></i><i class="b" style="width:' + c[2] / n * 100 + '%"></i><i class="c" style="width:' + c[1] / n * 100 + '%"></i></span><span>' + c[3] + ' of ' + n + '</span></div>';
      }).join('') + '</div></div>';
    }
    if (weakList.length) {
      h += '<div class="panel"><h2>Go back to these</h2><p class="hint">Each link opens the question inside its tutorial, on the screen with the model answer. The lessons before it explain the idea.</p><ul class="review">' +
        weakList.map(function (r) {
          return '<li><b>' + md(r.w.q.q) + '</b><span>' + esc(shortName(BY[r.w.c])) + ', ' + esc(r.w.q.tag || '') + ', ' + (r.g === 1 ? 'missed' : 'answered in part') + '. </span><a href="' + esc(linkTo(r.w)) + '" target="_blank" rel="noopener">Open in the tutorial</a></li>';
        }).join('') + '</ul></div>';
    }
    h += '<div class="row"><button type="button" class="btn primary" data-a="again">Another set</button><button type="button" class="btn" data-a="setup">Change my choices</button></div>';
    root.innerHTML = h;
    var hd = $('h1'); if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
  }

  /* ---------- the timer ---------- */
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() {
    stopTimer();
    var w = run && run.queue[run.i]; if (!w || run.step !== 0) return;
    var secs = w.q.secs || 60, t0 = Date.now(), bar = $('.tbar i'), out = $('.tout');
    bar.className = ''; bar.style.width = '0';
    function tick() {
      var e = (Date.now() - t0) / 1000, left = secs - e;
      bar.style.width = Math.min(100, e / secs * 100) + '%';
      if (left > 0) { out.textContent = Math.ceil(left) + ' seconds left'; return; }
      out.textContent = 'Time is up. Finish your sentence.'; bar.className = 'late'; stopTimer();
    }
    tick(); timer = setInterval(tick, 250);
  }

  /* ---------- events ---------- */
  root.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('button') : null;
    if (!el || !root.contains(el)) return;
    var a = el.getAttribute('data-a'), p = store.prefs;
    if (el.hasAttribute('data-c')) {
      var id = el.getAttribute('data-c'), i = p.sel.indexOf(id);
      if (i >= 0) p.sel.splice(i, 1); else p.sel.push(id);
      save(); refreshSetup(); refocus('[data-c="' + id + '"]'); return;
    }
    if (el.hasAttribute('data-l')) { p.level = +el.getAttribute('data-l'); save(); viewSetup(); refocus('[data-l="' + p.level + '"]'); return; }
    if (el.hasAttribute('data-m')) { p.mode = el.getAttribute('data-m'); save(); viewSetup(); refocus('[data-m="' + p.mode + '"]'); return; }
    if (el.hasAttribute('data-g')) { if (run && run.step === 1) grade(+el.getAttribute('data-g')); return; }
    if (a === 'grp') {
      var g = el.getAttribute('data-g');
      LIB.courses.forEach(function (c) { if (c.group === g && p.sel.indexOf(c.id) < 0) p.sel.push(c.id); });
      save(); refreshSetup();
    } else if (a === 'all') { p.sel = LIB.courses.map(function (c) { return c.id; }); save(); refreshSetup(); }
    else if (a === 'none') { p.sel = []; save(); refreshSetup(); }
    else if (a === 'started') {
      var s = startedIds();
      if (!s.length) { note('You have not started a tutorial in this browser yet.', true); return; }
      p.sel = s; save(); refreshSetup(); note('');
    }
    else if (a === 'reset') {
      if (confirm('Erase the drill progress (grades and due dates) in this browser? Your progress in the tutorials stays.')) { LAB.store.del(KEY); store = read(); viewSetup(); }
    }
    else if (a === 'reveal') viewAnswer();
    else if (a === 'skip') { run.i++; viewQuestion(); }
    else if (a === 'timer') startTimer();
    else if (a === 'stop') { run.results.length ? viewSummary() : viewSetup(); }
    else if (a === 'mode') { run.mode = el.getAttribute('data-v'); viewAnswer(); }
    else if (a === 'again') { begin2(); }
    else if (a === 'setup') viewSetup();
    else if (el.id === 'start') begin();
  });
  function begin2() {
    var queue = build();
    if (!queue.length) { viewSetup({ text: 'There are no more questions for this choice.', err: true }); return; }
    run = { queue: queue, i: 0, step: 0, results: [], ticks: {}, mode: 'short' };
    viewQuestion();
  }
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'size') { store.prefs.size = +t.value; save(); return; }
    if (t.hasAttribute && t.hasAttribute('data-pt') && run) {
      var w = run.queue[run.i], ticks = run.ticks[w.k] || (run.ticks[w.k] = {});
      ticks[t.getAttribute('data-pt')] = t.checked;
      var lab = t.closest('.chk'); if (lab) lab.classList.toggle('on', t.checked);
      var cnt = Object.keys(ticks).filter(function (k) { return ticks[k]; }).length;
      $('#cnt').textContent = cnt + ' of ' + w.q.pts.length;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!run || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target && e.target.tagName;
    if ((tag === 'INPUT' && e.target.type !== 'checkbox') || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'SUMMARY') return;     /* a ticked box still lets 1, 2 and 3 grade the answer */
    var onButton = tag === 'BUTTON' || tag === 'A';
    var k = e.key;
    if (run.step === 0) {
      if ((k === ' ' || k === 'Enter') && !onButton) { e.preventDefault(); viewAnswer(); }
      else if (k === 't' || k === 'T') { startTimer(); }
    } else if (run.step === 1) {
      if (k === '1' || k === '2' || k === '3') { e.preventDefault(); grade(+k); }
    }
  });

  /* ---------- start ---------- */
  /* the first visit starts with the tutorials that every interview touches, or with the ones you started */
  if (!store.prefs.sel.length) {
    var began = startedIds();
    store.prefs.sel = began.length ? began : ['sql', 'python'].filter(function (id) { return BY[id]; });
  }
  viewSetup();
})();
