/* Engine: builds the frame list, draws the chrome, handles Next/Back, XP, progress, menu. Boots last. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var R = LAB.R, esc = LAB.esc, md = LAB.md, $ = LAB.$;
  var CFG = LAB.config || {};
  /* Measurement is optional: a blocked provider or an analytics error must never stop a lesson. */
  function measure(method) {
    try {
      var a = LAB.analytics;
      if (a && typeof a[method] === 'function') a[method].apply(a, Array.prototype.slice.call(arguments, 1));
    } catch (e) { /* the learning experience does not depend on measurement */ }
  }
  var KEY = CFG.storageKey || 'lab.v1';
  var PLAY_MS = 4600;                            /* how long Play all steps stays on one step */
  var TRACKS = (CFG.tracks && CFG.tracks.length) ? CFG.tracks : [
    { id: 'fast', level: 1, name: 'Fast track', text: 'The key ideas and the main exercises.' },
    { id: 'standard', level: 2, name: 'Standard track', text: 'Core topics, exercises and decisions.', rec: true },
    { id: 'all', level: 3, name: 'Everything', text: 'Every lesson, drill and follow-up.' }
  ];
  var DEFAULT_TRACK = CFG.defaultTrack || TRACKS[Math.min(1, TRACKS.length - 1)].id;

  var DEFAULTS = { frame: null, xp: 0, seen: {}, ans: {}, ticks: {}, grades: {}, awarded: {}, ev: {}, notes: {}, track: DEFAULT_TRACK, scale: 1, chosen: false, still: false };
  var saved = LAB.store.get(KEY, null) || {};
  var state = {};
  Object.keys(DEFAULTS).forEach(function (k) { state[k] = saved[k] !== undefined ? saved[k] : JSON.parse(JSON.stringify(DEFAULTS[k])); });

  var LEVEL = {};
  TRACKS.forEach(function (t) { LEVEL[t.id] = t.level; });
  if (!LEVEL[state.track]) state.track = DEFAULT_TRACK;
  function lvl() { return LEVEL[state.track] || 2; }

  /* the last place in each tutorial, so that the front page can offer it again. It stays in this browser. */
  function remember(f) {
    var sc = byId[f.scene] || f.sc || {}, ch = LAB.chapters[f.ch]; if (sc.type === 'welcome' || !ch) return;
    var list = LAB.store.get('dep.last.v1', []); if (!Array.isArray(list)) list = [];
    list = list.filter(function (x) { return x && x.c !== CFG.id; });
    list.unshift({ c: CFG.id, f: f.key, n: ch.n || 0, m: ch.title, at: Date.now() });
    LAB.store.set('dep.last.v1', list.slice(0, 6));
  }

  var A = (LAB.app = {
    state: state,
    local: {},
    gctl: null,
    gctlScene: null,
    save: function () { LAB.store.set(KEY, state); },
    say: function (text, mood) {
      var b = $('#bubble');
      b.innerHTML = md(text);
      LAB.coach.mood(mood || 'happy');
      LAB.coach.talk(Math.min(3200, 600 + text.length * 22));
    },
    sceneById: function (id) { return byId[id]; },
    award: function (key, pts) {
      if (state.awarded[key]) return false;
      state.awarded[key] = 1;
      state.xp += pts;
      A.save();
      updateStats();
      var p = $('#xp-pop');
      p.textContent = '+' + pts + ' XP';
      p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
      return true;
    },
    celebrate: function () {
      var cols = ['#F59E0B', '#2563EB', '#16A34A', '#DB2777', '#7C3AED', '#0EA5E9'];
      for (var i = 0; i < 46; i++) {
        var d = document.createElement('i');
        d.className = 'confetti';
        d.style.left = Math.random() * 100 + 'vw';
        d.style.background = cols[i % cols.length];
        d.style.animationDelay = (Math.random() * 0.5) + 's';
        d.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
        document.body.appendChild(d);
        (function (el) { setTimeout(function () { el.remove(); }, 2600); })(d);
      }
    },
    render: function (refresh) { renderFrame(!!refresh); },
    goScene: function (id) {
      for (var i = 0; i < frames.length; i++) if (frames[i].sc.id === id) { go(i); return; }
      /* not on this path: take the smallest path that has it, say so, then jump */
      var j = openOn(id + ':0'); if (j >= 0) go(j);
    },
    /* the practice tasks of the mission that holds this screen, on the path you chose. A decision has no wrong answer, so it is not a task. */
    tasks: function (id) {
      var ch = null; frames.forEach(function (f) { if (f.sc.id === id) ch = f.ch; });
      return frames.filter(function (f) { return f.ch === ch && f.i === 0 && isTask(f.sc); }).map(function (f) { return { id: f.sc.id, title: f.sc.title || DEFAULT_TITLE[f.sc.type] || 'Task' }; });
    },
    hasMock: function (qid) {
      for (var i = 0; i < frames.length; i++) if (frames[i].sc.type === 'mock' && frames[i].sc.qid === qid) return true;
      return false;
    },
    missionMinutes: function (ci) {
      var t = 0;
      for (var i = 0; i < frames.length; i++) if (frames[i].ch === ci) t += frames[i].sec;
      return Math.max(1, Math.round(t / 60));
    },
    setTrack: function (t) {
      var key = frames[idx] ? frames[idx].key : null;
      state.track = t; state.chosen = true; A.save();
      measure('path', t);
      buildFrames();
      var j = key ? findKey(key) : 0;
      idx = j >= 0 ? j : nearestAfter(key);
      renderFrame(false);
    },
    bindWidget: null,
    termCtl: null,
    timerId: null
  });

  var frames = [], idx = 0, byId = {}, lastScene = null, autoTimer = null, autoStep = false, note = null;

  /* ---------- frames ---------- */
  function secOf(sc, i) {
    var r = R[sc.type];
    if (sc.type === 'qa') return [70, 45, 25][i];
    if (sc.type === 'mock') return [95, 35][i];
    if (sc.type === 'incident') return [50, 40, 45][i];
    return (typeof r.sec === 'function' ? r.sec(sc) : r.sec) || 25;
  }
  function buildFrames() {
    frames = [];
    byId = {};
    /* boss-round numbering follows the questions that are in the chosen path */
    var mocks = [];
    LAB.chapters.forEach(function (ch) { ch.scenes.forEach(function (sc) { if (sc.type === 'mock' && (sc.t || 3) <= lvl()) mocks.push(sc); }); });
    mocks.forEach(function (sc, k) { sc.k = k + 1; sc.of = mocks.length; });
    LAB.chapters.forEach(function (ch) {
      ch.scenes.forEach(function (sc) {
        byId[sc.id] = sc;
        if ((sc.t || 3) > lvl()) return;
        var r = R[sc.type];
        var n = r.steps(sc);
        for (var i = 0; i < n; i++) frames.push({ ch: ch.index, sc: sc, i: i, n: n, key: sc.id + ':' + i, sec: secOf(sc, i) });
      });
    });
  }
  function findKey(key) {
    for (var i = 0; i < frames.length; i++) if (frames[i].key === key) return i;
    return -1;
  }
  function nearestAfter(key) {
    if (!key) return 0;
    var sid = key.split(':')[0], found = false;
    /* walk all scenes in order; return first included frame at or after the scene */
    for (var c = 0; c < LAB.chapters.length; c++) {
      var sc = LAB.chapters[c].scenes;
      for (var s = 0; s < sc.length; s++) {
        if (sc[s].id === sid) found = true;
        if (found) { var j = frames.findIndex(function (f) { return f.sc.id === sc[s].id; }); if (j >= 0) return j; }
      }
    }
    return frames.length - 1;
  }

  /* ---------- welcome screen (path choice) ---------- */
  R.welcome = {
    sec: 40,
    steps: function () { return 1; },
    say: function () { return (CFG.welcome && CFG.welcome.say) || 'Hi, I am Coach ' + ((CFG.coach && CFG.coach.name) || 'Sam') + '. I will walk you through this step by step. You only need the Next button. First, tell me which path fits you.'; },
    mood: function () { return 'cheer'; },
    hint: 'Pick a path. Then press Next.',
    render: function (box) {
      var W = CFG.welcome || {};
      var c = trackCounts();
      var rh = (CFG.rhythm || [
        { k: 'see', b: 'SEE', t: 'Watch the data move' },
        { k: 'try', b: 'TRY', t: 'Quizzes, bug hunts, exercises' },
        { k: 'say', b: 'SAY', t: 'Answer interview questions out loud' }
      ]).map(function (r) { return '<div class="rh ' + esc(r.k) + '"><b>' + esc(r.b) + '</b><span>' + esc(r.t) + '</span></div>'; }).join('');
      box.innerHTML = '<div class="welcome"><div class="w-title">' + (W.titleHtml || 'Welcome') + '</div>' +
        (W.sub ? '<p class="w-sub">' + esc(W.sub) + '</p>' : '') +
        '<div class="rhythm">' + rh + '</div>' +
        '<h2 class="qh">' + esc(W.question || 'How much time do you have?') + '</h2><div class="tracks">' +
        TRACKS.map(function (t) {
          return '<button type="button" class="track' + (state.track === t.id ? ' on' : '') + '" data-t="' + esc(t.id) + '"><b>About ' + c[t.id].text + '</b><span class="tname">' + esc(t.name) + (t.rec ? ' <i>recommended</i>' : '') + '</span><span>' + esc(t.text) + '</span></button>';
        }).join('') + '</div><p class="w-note">' + esc(W.note || 'Switch any time from the Map button. Progress saves in this browser.') + '</p>' +
        (about ? '<details class="about-more"><summary>About this course</summary><div class="about">' + about + '</div></details>' : '') + whatRan() + '</div>';
      Array.prototype.forEach.call(box.querySelectorAll('.track'), function (b) {
        b.onclick = function () { A.setTrack(b.getAttribute('data-t')); };
      });
    }
  };
  /* What was run for this course, what stood in, and what comes from documentation (shared/data/checked.js). */
  function day(d) { var p = d.split('-'); return +p[2] + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][p[1] - 1] + ' ' + p[0]; }
  function whatRan() {
    var k = (window.CHECKED || {})[CFG.id]; if (!k) return '';
    var n = { rec: 0, docs: 0 };
    LAB.chapters.forEach(function (ch) { ch.scenes.forEach(function (sc) { if (n[sc.src] != null) n[sc.src]++; }); });
    var row = function (t, v) { return v ? '<dt>' + t + '</dt><dd>' + esc(v) + '</dd>' : ''; };
    var d = k.docs;
    return '<details class="ran"><summary>What was run for this course, and what was not</summary><dl>' +
      row('Ran', k.ran + (k.on ? ' Recorded by ' + day(k.on) + '.' : '')) +
      row('Stood in', k.stand) +
      row('Did not run', k.not) +
      row('Screens', n.rec + n.docs ? n.rec + ' show recorded results' + (n.docs ? ' and ' + n.docs + ' come from documentation. Each one says which.' : '. Each one says so.') : '') +
      row('Checked with the vendor', d ? day(d.on) + ': ' + d.what + '. Not checked: ' + d.left + '.' : 'No review of the vendor pages is recorded. Before you rely on a price, a limit or a default, read the current page.') +
      '</dl></details>';
  }
  function trackCounts() {
    var tot = {};
    TRACKS.forEach(function (t) { tot[t.id] = 0; });
    LAB.chapters.forEach(function (ch) {
      ch.scenes.forEach(function (sc) {
        var r = R[sc.type], n = r.steps(sc), t = sc.t || 3;
        for (var i = 0; i < n; i++) {
          var sx = secOf(sc, i);
          TRACKS.forEach(function (tr) { if (t <= tr.level) tot[tr.id] += sx; });
        }
      });
    });
    function fmt(sec) { var m = Math.round(sec / 60 / 5) * 5; return m >= 120 ? (Math.round(m / 30) / 2) + ' hours' : m + ' minutes'; }
    var out = {};
    TRACKS.forEach(function (t) { out[t.id] = { text: fmt(tot[t.id]), min: Math.round(tot[t.id] / 60) }; });
    return out;
  }

  /* ---------- chrome ---------- */
  var SEG = { see: ['SEE', 'Watch'], try: ['TRY', 'Practice'], say: ['SAY', 'Interview'], meta: ['MISSION', ''] };
  var DEFAULT_TITLE = { quiz: 'Quick check', bug: 'Bug hunt', order: 'Put it in order', decide: 'Architecture decision', challenge: 'Coding round', incident: 'Incident drill', qa: 'Interview question', mock: 'Boss round', score: 'Your scorecard', recap: 'Mission recap', cheat: 'Cheat sheet', welcome: 'Welcome' };
  var LEVELS = CFG.levels || ['Rookie', 'Learner', 'Practitioner', 'Builder', 'Specialist', 'Senior', 'Expert'];

  function isTask(sc) { return ['quiz', 'bug', 'order', 'incident', 'challenge'].indexOf(sc.type) >= 0 || !!sc.task; }
  function completedMissions() {
    var n = 0;
    LAB.chapters.forEach(function (ch) {
      ch.scenes.forEach(function (sc) { if (sc.type === 'recap' && state.awarded['recap:' + sc.id]) n++; });
    });
    return n;
  }
  function minutesLeft() {
    var s = 0;
    for (var i = idx; i < frames.length; i++) s += frames[i].sec;
    return Math.max(1, Math.round(s / 60));
  }
  function updateStats() {
    $('#xp').textContent = state.xp;
    var done = completedMissions();
    $('#lvl').textContent = LEVELS[Math.min(done, LEVELS.length - 1)];
    if (frames.length) {
      $('#left').textContent = idx >= frames.length - 1 ? 'Done' : '~' + minutesLeft() + ' min left';
    }
  }
  function drawSegments() {
    var seen = state.seen, total = frames.length;
    var perCh = {};
    frames.forEach(function (f, i) { var c = perCh[f.ch] || (perCh[f.ch] = { n: 0, seen: 0, first: i }); c.n++; if (seen[f.key]) c.seen++; });
    var h = '';
    var strip = $('#segs'), narrow = strip.clientWidth < LAB.chapters.length * 28 || !!(window.matchMedia && window.matchMedia('(max-width: 980px)').matches);
    LAB.chapters.forEach(function (ch) {
      var c = perCh[ch.index]; if (!c) return;
      var cur = frames[idx] && frames[idx].ch === ch.index;
      /* where a piece would be too narrow to tap, the strip only shows how far you are. The Map does the jumping. */
      if (narrow) { h += '<span class="seg' + (cur ? ' cur' : '') + '" style="flex:' + c.n + '"><i style="width:' + Math.round(c.seen / c.n * 100) + '%"></i></span>'; return; }
      h += '<button type="button" class="seg' + (cur ? ' cur' : '') + '" style="flex:' + c.n + '" data-first="' + c.first + '" title="' + esc((ch.n ? 'Mission ' + ch.n + ': ' : '') + ch.title) + '"><i style="width:' + Math.round(c.seen / c.n * 100) + '%"></i></button>';
    });
    $('#segs').innerHTML = h;
    Array.prototype.forEach.call($('#segs').querySelectorAll('.seg'), function (b) { b.onclick = function () { go(+b.getAttribute('data-first')); }; });
  }

  /* ---------- render a frame ---------- */
  function renderFrame(refresh) {
    var f = frames[idx];
    if (!f) return;
    var sc = f.sc, r = R[sc.type];
    var sameScene = lastScene === sc.id;
    var held = refresh ? holdFocus() : null;
    if (!refresh) {
      if (!autoStep) stopAuto();                 /* any move that Play did not make itself gives the control back to you */
      if (note && note.scene && note.scene !== sc.id) { note = null; drawNote(); }
      clearInterval(A.timerId);
      if (A.termCtl) { A.termCtl.destroy(); A.termCtl = null; }
      A.bindWidget = null;
      Array.prototype.forEach.call(document.querySelectorAll('.confetti'), function (c) { c.remove(); });
    }
    var body = $('#stage-body');
    var keepDom = r.keep && sameScene;
    if (!refresh && !keepDom) { body.innerHTML = ''; body.classList.remove('dual', 'has-result'); A.gctl = null; A.gctlScene = null; }

    /* header of the stage */
    var segKey = sc.type === 'intro' ? 'meta' : sc.task ? 'try' : (r.seg || 'see');        /* a lab that you solve is a TRY screen */
    var ch = LAB.chapters[f.ch];
    var inCh = frames.filter(function (x) { return x.ch === f.ch; });
    var posIn = inCh.indexOf(f) + 1;
    var chip = $('#seg-chip');
    chip.className = 'seg-chip s-' + segKey;
    chip.textContent = SEG[segKey][0];
    var tc = $('#tier-chip');
    if (tc) {
      var tl = (CFG.tierLabels || {})[sc.t];
      tc.textContent = tl || '';
      tc.style.display = tl ? '' : 'none';
      tc.className = 'tier-chip tier-' + (sc.t || 3);
      /* optional second chip: where the content of this screen comes from (CFG.srcLabels, scene field src) */
      var srcChip = document.getElementById('src-chip');
      if (!srcChip) { srcChip = document.createElement('span'); srcChip.id = 'src-chip'; tc.parentNode.insertBefore(srcChip, tc.nextSibling); }
      var sl = (CFG.srcLabels || {})[sc.src];
      srcChip.textContent = sl || '';
      srcChip.style.display = sl ? '' : 'none';
      srcChip.className = 'src-chip src-' + (sc.src || 'none');
    }
    var title = sc.title || (sc.type === 'intro' ? 'Mission ' + sc.n + ': ' + sc.title : DEFAULT_TITLE[sc.type] || '');
    if (sc.type === 'intro') title = ch.n ? 'Mission ' + ch.n + ': ' + ch.title : ch.title;
    var head = $('#stage-title');
    head.textContent = title;
    if (sc.type === 'welcome' && courseName && courseName !== title) {       /* the heading of the first screen still names the course */
      var named = document.createElement('span');
      named.className = 'sr'; named.textContent = courseName + ': ';
      head.insertBefore(named, head.firstChild);
    }
    $('#crumb').textContent = ch.n ? 'Mission ' + ch.n + ' of ' + LAB.chapters.filter(function (c) { return c.n; }).length + '  ·  ' + ch.short : ch.short;

    r.render(body, sc, f.i, A, { same: keepDom || (refresh && r.keep) });
    /* scene field go: [text, address] leads to the same problem in another course */
    if (sc.go && !body.querySelector('.scene-go')) { var go = document.createElement('p'); go.className = 'scene-go'; go.innerHTML = '<a href="' + esc(sc.go[1]) + '">' + esc(sc.go[0]) + '</a>'; body.appendChild(go); }
    drawWords(sc, body);
    if (held) giveFocus(held);
    drawFoot(sc, ch);

    if (!refresh) {
      var said = r.say(sc, f.i);
      if (said) A.say(said, r.mood ? (r.mood(sc, f.i) || 'happy') : 'happy');
      var hint = typeof r.hint === 'function' ? r.hint(sc, f.i) : r.hint;
      $('#hint').textContent = hint || 'Press Next.';
      state.frame = f.key;
      remember(f);
      if (!state.seen[f.key]) { state.seen[f.key] = 1; A.award('seen:' + f.key, 1); }
      A.save();
      lastScene = sc.id;
      measure('frame', ch, sc, { index: idx + 1, total: frames.length, missionIndex: posIn, missionTotal: inCh.length });
      try { history.replaceState(null, '', '#' + f.key); } catch (e) { /* file:// in some browsers */ }
      window.scrollTo(0, 0);
    }

    /* footer */
    var last = idx >= frames.length - 1;
    var nl = r.nextLabel ? r.nextLabel(sc, f.i) : null;
    $('#next-label').textContent = last ? 'Finish' : (nl || 'Next');
    $('#back').disabled = idx === 0;
    $('#pos').textContent = 'Step ' + posIn + ' of ' + inCh.length;
    updateStats();
    drawSegments();
    drawPath();
    playLabel();
    drawStill();
  }

  /* ---------- navigation ---------- */
  function go(i) {
    if (i < 0 || i >= frames.length) return;
    idx = i;
    renderFrame(false);
  }
  function next() {
    var f = frames[idx];
    if (f && (f.sc.type === 'qa' || f.sc.type === 'mock') && f.i === 0) measure('interaction', 'interview-answer');
    if (f && (idx === frames.length - 1 || frames[idx + 1].ch !== f.ch)) measure('missionComplete', LAB.chapters[f.ch]);
    if (idx < frames.length - 1) go(idx + 1);
    else { measure('finished'); A.celebrate(); openMenu(); }
  }
  function back() { if (idx > 0) go(idx - 1); }

  /* Play all steps: the timer moves one screen at a time. It survives its own redraw (autoStep), stops on the last step of the diagram,
     and lets go as soon as you press Pause, Next, Back or the Map, change the path, follow a link, or leave the page. */
  function playLabel() {
    var b = document.querySelector('.btn-play'), f = frames[idx]; if (!b || !f) return;
    b.textContent = autoTimer ? 'Pause' : f.n > 1 && f.i === f.n - 1 ? 'Play again' : 'Play all steps';
  }
  function stopAuto() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    playLabel();
  }
  function stepAuto(i) { autoStep = true; try { go(i); } finally { autoStep = false; } }
  function toggleAuto() {
    if (autoTimer) { stopAuto(); return; }
    var f = frames[idx]; if (!f) return;
    if (f.i === f.n - 1) { if (f.n < 2) return; stepAuto(idx - f.i); }        /* at the end, start again from the first step */
    autoTimer = setInterval(function () {
      var cur = frames[idx];
      if (!cur || cur.i >= cur.n - 1) { stopAuto(); return; }
      stepAuto(idx + 1);
      if (frames[idx].i >= frames[idx].n - 1) stopAuto(); else playLabel();
    }, PLAY_MS);
    playLabel();
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') stopAuto(); });
  window.addEventListener('pagehide', stopAuto);

  /* ---------- which path you are on, and links from outside ---------- */
  /* movement that repeats can be stopped on every diagram, and the choice is saved. A device that asks for reduced motion never gets it. */
  function drawStill() {
    LAB.calm = !!state.still;
    document.documentElement.classList.toggle('calm', LAB.calm);
    var b = document.querySelector('.btn-still'); if (!b) return;
    var asked = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    b.hidden = !!asked; b.textContent = state.still ? 'Start the movement' : 'Stop the movement';
  }
  function trackOf(id) { return TRACKS.filter(function (t) { return t.id === id; })[0] || { id: id, name: id }; }
  /* the frame of an address such as qa-order:1. A screen that is not on your path opens on the smallest path that has it, and the page says so. */
  function openOn(key) {
    var j = findKey(key); if (j >= 0) return j;
    var sc = byId[String(key).split(':')[0]]; if (!sc) return -1;
    var j0 = findKey(sc.id + ':0'); if (j0 >= 0) return j0;
    var from = state.track, to = TRACKS.filter(function (t) { return t.level >= (sc.t || 3); }).sort(function (x, y) { return x.level - y.level; })[0];
    if (!to) return -1;
    state.track = to.id; A.save(); buildFrames();
    if (state.chosen) note = { kind: 'wide', from: from, to: to.id, scene: sc.id };
    drawNote();
    j = findKey(key); return j >= 0 ? j : findKey(sc.id + ':0');
  }
  function drawNote() {
    var box = document.getElementById('arrive');
    if (!box) { box = document.createElement('div'); box.id = 'arrive'; box.className = 'arrive'; box.setAttribute('role', 'status'); var col = $('.stagecol'); col.insertBefore(box, col.firstChild); }
    if (!note) { box.hidden = true; box.innerHTML = ''; return; }
    var a = trackOf(note.from), b = trackOf(note.to);
    box.hidden = false;
    box.innerHTML = note.kind === 'wide'
      ? '<p><b>You are now on: ' + esc(b.name) + '.</b> The screen that you opened is not part of: ' + esc(a.name) + '. Your progress is the same on both.</p><button type="button" class="btn-sm" data-n="' + esc(a.id) + '">Go back to: ' + esc(a.name) + '</button><button type="button" class="btn-sm" data-n="">Stay here</button>'
      : '<p><b>You are on: ' + esc(b.name) + '.</b> This link was made for: ' + esc(a.name) + '. You can switch now, and back again at any time. Your progress stays.</p><button type="button" class="btn-sm" data-n="' + esc(a.id) + '">Switch to: ' + esc(a.name) + '</button><button type="button" class="btn-sm" data-n="">Stay here</button>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-n]'), function (x) { x.onclick = function () { var t = x.getAttribute('data-n'); note = null; drawNote(); if (t) A.setTrack(t); $('#next').focus(); }; });
  }
  function drawPath() {
    var c = document.getElementById('path-chip');
    if (!c) { c = document.createElement('button'); c.type = 'button'; c.id = 'path-chip'; c.className = 'path-chip'; c.onclick = openMenu; var h = $('.stage-head'); h.insertBefore(c, h.querySelector('h1')); }
    c.textContent = 'Path: ' + trackOf(state.track).name.replace(/ path$/i, ''); c.title = 'Change the path. Your progress stays.';
  }

  /* ---------- the line under each screen ---------- */
  var REPO = 'https://github.com/abidaziz1/data-engineering-prep';
  function drawFoot(sc, ch) {
    var f = document.getElementById('stage-foot');
    if (!f) { f = document.createElement('div'); f.id = 'stage-foot'; f.className = 'stage-foot'; $('.stagecol').appendChild(f); }
    var id = (CFG.id || '') + '/' + sc.id, src = (CFG.srcLabels || {})[sc.src];
    /* The report names the lesson and nothing else: no answer, no query, no progress. */
    var u = REPO + '/issues/new?title=' + encodeURIComponent('Problem in ' + id) + '&body=' + encodeURIComponent('Lesson: ' + id + '\n\nWhat is wrong:\n\nWhat you expected:\n');
    f.innerHTML = '<a href="' + REPO + '/blob/HEAD/' + esc(CFG.id || '') + '/README.md" target="_blank" rel="noopener">How this lesson was checked' + (src ? ' (this screen: ' + esc(src.toLowerCase()) + ')' : '') + '</a><a href="' + esc(u) + '" target="_blank" rel="noopener">Report a problem</a><span>Lesson ' + esc(id) + '</span>';
  }

  /* ---------- the keyboard keeps its place ---------- */
  /* An answer redraws the screen. The control that you pressed is found again by its data attributes; when it is gone or switched off, the feedback takes the focus. */
  function holdFocus() {
    var el = document.activeElement, body = $('#stage-body');
    if (!el || el === document.body || !body.contains(el)) return null;
    var at = Array.prototype.filter.call(el.attributes, function (a) { return a.name.indexOf('data-') === 0; }).map(function (a) { return '[' + a.name + '="' + a.value.replace(/["\\]/g, '\\$&') + '"]'; }).join('');
    return { sel: el.id ? '#' + el.id : at ? el.tagName.toLowerCase() + at : '', tag: el.tagName };
  }
  function giveFocus(h) {
    var body = $('#stage-body'), now = document.activeElement;
    if (now && now !== document.body && body.contains(now)) return;
    var el = null; try { el = h.sel && body.querySelector(h.sel); } catch (e) { el = null; }
    if (!el || el.disabled) { el = body.querySelector('.fb .callout, .verdict .callout'); if (el) el.setAttribute('tabindex', '-1'); }
    if (el) el.focus({ preventScroll: true });
  }

  /* ---------- the words of this screen, explained where you are (LAB.words, see sales-report/js/words.js) ---------- */
  var openWords = {};
  function drawWords(sc, body) {
    var W = LAB.words, ids = W && W.on[sc.id]; if (!ids || body.querySelector('.words')) return;
    var d = document.createElement('details'); d.className = 'words'; d.open = !!openWords[sc.id];
    d.innerHTML = '<summary>Words on this screen: ' + ids.map(function (id) { return esc(W.list[id].w); }).join(', ') + '</summary><dl>' + ids.map(function (id) {
      var w = W.list[id], key = sc.id + '/' + id, on = !!openWords[key], n = 'word-' + id;
      return '<div><dt>' + esc(w.w) + '</dt><dd>' + LAB.md(w.s) + (w.rows ? ' <button type="button" class="btn-sm" data-word="' + id + '" aria-expanded="' + on + '" aria-controls="' + n + '">Show me with rows</button><div id="' + n + '"' + (on ? '' : ' hidden') + '><div class="tbl-wrap"><table class="tbl mono"><thead><tr>' +
        w.cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + w.rows.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + LAB.md(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div><p>' + LAB.md(w.end) + '</p></div>' : '') + '</dd></div>';
    }).join('') + '</dl>';
    d.addEventListener('toggle', function () { openWords[sc.id] = d.open; });
    Array.prototype.forEach.call(d.querySelectorAll('[data-word]'), function (b) { b.onclick = function () {
      var box = d.querySelector('#word-' + b.getAttribute('data-word')), on = box.hidden; box.hidden = !on; b.setAttribute('aria-expanded', String(on)); openWords[sc.id + '/' + b.getAttribute('data-word')] = on;
    }; });
    body.appendChild(d);
  }

  /* ---------- a box that scrolls can be reached with Tab, and only while it scrolls ---------- */
  function scrollers() {
    Array.prototype.forEach.call(document.querySelectorAll('.coachcol, #stage-body .tbl-wrap, #stage-body .graph-wrap'), function (e) {
      var o = getComputedStyle(e), on = (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(o.overflowY)) || (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(o.overflowX));
      if (on && !e.hasAttribute('tabindex')) { e.tabIndex = 0; e.setAttribute('data-scrolls', ''); if (!e.classList.contains('coachcol')) { e.setAttribute('role', 'group'); e.setAttribute('aria-label', (e.classList.contains('graph-wrap') ? 'Diagram' : 'Table') + ', scrolls sideways'); } }
      else if (!on && e.hasAttribute('data-scrolls') && e !== document.activeElement) ['tabindex', 'data-scrolls', 'role'].concat(e.classList.contains('coachcol') ? [] : 'aria-label').forEach(function (a) { e.removeAttribute(a); });
    });
  }
  function watchScrollers() {
    var due = 0, later = function () { if (!due) due = setTimeout(function () { due = 0; scrollers(); }, 120); };
    addEventListener('resize', later);
    if (window.MutationObserver) new MutationObserver(later).observe($('.coachcol').parentNode, { childList: true, subtree: true });
    later();
  }

  /* ---------- menu ---------- */
  function openMenu() {
    stopAuto();
    var perCh = {};
    frames.forEach(function (f, i) { var c = perCh[f.ch] || (perCh[f.ch] = { n: 0, seen: 0, first: i }); c.n++; if (state.seen[f.key]) c.seen++; });
    var tcounts = trackCounts();
    var h = '<div class="menu-card" role="dialog" aria-label="Mission map"><div class="menu-h"><h2>Mission map</h2><button type="button" class="btn-sm" data-m="close">Close</button></div>' +
      '<div class="menu-tools"><span>Path:</span>' + TRACKS.map(function (t) { return '<button type="button" class="tg' + (state.track === t.id ? ' on' : '') + '" data-m="track:' + esc(t.id) + '">' + esc(t.name) + ' (' + tcounts[t.id].text + ')</button>'; }).join('') + '</div><div class="mlist">';
    LAB.chapters.forEach(function (ch) {
      var c = perCh[ch.index]; if (!c) return;
      var pct = Math.round(c.seen / c.n * 100);
      h += '<button type="button" class="mrow' + (frames[idx] && frames[idx].ch === ch.index ? ' cur' : '') + '" data-first="' + c.first + '"><span class="mn">' + (ch.n || 'Go') + '</span><span class="mt"><b>' + esc(ch.title) + '</b><small>' + esc(ch.blurb || '') + '</small></span><span class="mmin">' + A.missionMinutes(ch.index) + ' min</span><span class="mp"><i style="width:' + pct + '%"></i></span><span class="mpc">' + pct + '%</span></button>';
    });
    var rt = window.EVID ? window.EVID.retry(state, function (id) { var x = byId[id]; return !x || x.type === 'decide'; }).filter(function (x) { return byId[x.id]; }) : [];
    h += '</div><h3 class="mh3">Try these again</h3>' + (rt.length ? '<ul class="evlist">' + rt.slice(0, 12).map(function (x) {
      var sx = byId[x.id];
      return '<li><button type="button" data-retry="' + esc(x.id) + '"><b>' + esc(sx.title || DEFAULT_TITLE[sx.type] || sx.id) + '</b><span class="evs ev-tried">' + (x.kind === 'say' ? 'You rated it: missed' : x.kind === 'code' ? 'Needs more practice' : 'Tried, not solved yet') + '</span></button></li>';
    }).join('') + '</ul>' + (rt.length > 12 ? '<p>And ' + (rt.length - 12) + ' more.</p>' : '') : '<p>Nothing is waiting. A task that you miss, a coding task marked "Needs more practice" and an answer that you rate as missed will appear here.</p>') + '<div class="menu-foot"><button type="button" class="btn-sm" data-m="reset">Reset all progress</button><a class="btn-sm" href="../shared/analytics.html" target="_blank" rel="noopener">Analytics and privacy</a></div></div>';
    var o = $('#overlay');
    o.innerHTML = h;
    o.classList.add('open');
    Array.prototype.forEach.call(o.querySelectorAll('.mrow'), function (b) { b.onclick = function () { closeMenu(); go(+b.getAttribute('data-first')); }; });
    Array.prototype.forEach.call(o.querySelectorAll('[data-retry]'), function (b) { b.onclick = function () { closeMenu(); A.goScene(b.getAttribute('data-retry')); }; });
    var firstBtn = o.querySelector('[data-m="close"]'); if (firstBtn) firstBtn.focus();
    o.onclick = function (e) {
      var m = e.target.getAttribute && e.target.getAttribute('data-m');
      if (e.target === o || m === 'close') closeMenu();
      if (m && m.indexOf('track:') === 0) { closeMenu(); A.setTrack(m.slice(6)); }
      if (m === 'reset') {
        if (confirm('Erase all progress, XP and answers in this browser?')) { LAB.store.del(KEY); location.hash = ''; location.reload(); }
      }
    };
  }
  function closeMenu() { var o = $('#overlay'); o.classList.remove('open'); o.innerHTML = ''; $('#menu-btn').focus({ preventScroll: true }); }

  /* ---------- text size ---------- */
  function applyScale() {
    document.documentElement.style.setProperty('--scale', state.scale);
  }
  function bump(d) {
    state.scale = Math.max(0.85, Math.min(1.4, Math.round((state.scale + d) * 100) / 100));
    applyScale(); A.save();
  }

  /* ---------- global events ---------- */
  /* Only a fixed activity category leaves the page; never answers, grades, question IDs or code. */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target : null;
    if (!el || !el.closest('#stage-body')) return;
    var f = frames[idx];
    if (!f) return;
    var type = f.sc.type, kind = null;
    if (el.closest('[data-act="copy"]')) kind = 'code-copy';
    else if (el.closest('[data-act="run"]')) kind = 'sql-run';
    else if (el.closest('[data-q="timer"]')) kind = 'interview-timer';
    else if (el.closest('.fu > summary')) {
      var detail = el.closest('details');
      if (!detail || !detail.open) kind = 'interview-followup';
    }
    else if (el.closest('.scorelist [data-go]')) kind = 'interview-review';
    else if (type === 'challenge' && el.closest('[data-c="hint"]')) kind = 'challenge-hint';
    else if (type === 'challenge' && el.closest('[data-c="sol"]')) kind = 'challenge-solution';
    else if (type === 'challenge' && el.closest('[data-sl="run"],[data-sl="pick"]')) kind = 'sql-run';
    else if (type === 'quiz' && el.closest('.opt[data-k]')) kind = 'quiz';
    else if (type === 'bug' && el.closest('.ln.clk[data-n]')) kind = 'bug';
    else if (type === 'order' && el.closest('.chip-btn[data-o]')) kind = 'order';
    else if ((type === 'decide' && el.closest('.dopt[data-k]')) || (type === 'incident' && el.closest('.opt[data-k]'))) kind = 'decision';
    else if (type === 'widget' && el.closest('button,select,input')) kind = 'lab';
    if (kind) measure('interaction', kind);
  }, true);
  document.addEventListener('change', function (e) {
    var f = frames[idx];
    if (f && f.sc.type === 'widget' && e.target && e.target.closest && e.target.closest('#stage-body')) measure('interaction', 'lab');
  }, true);
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t) return;
    var act = t.getAttribute('data-act');
    var f = frames[idx];
    if (act === 'run' && f) {
      A.local[f.sc.id + ':ran'] = true; renderFrame(true);
      var rs = document.querySelector('.result-slot .result');
      if (rs && rs.scrollIntoView) rs.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    else if (act === 'replay' && A.termCtl) A.termCtl.replay();
    else if (act === 'skip' && A.termCtl) A.termCtl.skip();
    else if (act === 'auto') toggleAuto();
    else if (act === 'still') { state.still = !state.still; A.save(); drawStill(); if (A.gctl && A.gctl.redraw) A.gctl.redraw(); }
    else if (A.bindWidget) A.bindWidget(act, t);
  });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ($('#overlay').classList.contains('open')) { if (e.key === 'Escape') closeMenu(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  });
  window.addEventListener('hashchange', function () {
    var j = openOn(decodeURIComponent(location.hash.slice(1)));
    if (j >= 0 && j !== idx) go(j);
  });

  function addSkip() {
    var m = $('#stage-body'), a = document.createElement('a');
    a.className = 'skip'; a.href = '#'; a.textContent = 'Skip to the lesson';
    m.setAttribute('tabindex', '-1');
    a.onclick = function (e) { e.preventDefault(); m.focus({ preventScroll: true }); $('.stage-head').scrollIntoView({ block: 'start' }); };      /* the address stays: it names the screen */
    document.body.insertBefore(a, document.body.firstChild);
  }

  /* ---------- boot ---------- */
  /* The page arrives with the course name in its heading and an "about" block in the lesson area (dev/build-pages.js writes both),
     so that it says what it is before this script runs. The first screen of the lesson keeps both. */
  var courseName = '', about = '';
  function keepAbout() {
    var h = $('#stage-title'), a = document.querySelector('#stage-body .about');
    courseName = h ? h.textContent.trim() : '';
    about = a ? a.innerHTML : '';
  }
  function boot() {
    keepAbout();
    document.documentElement.classList.remove('deep');
    LAB.coach.mount($('#coach-photo'));
    /* index.html?path=senior#qa-order:1 opens the tutorial on the path it names when no path was chosen yet. After that a link only ever widens the path,
       and the page says which path is active and offers the other one. */
    var want = /[?&]path=([\w-]+)/.exec(location.search), had = state.track;
    if (want && LEVEL[want[1]] && want[1] !== had) {
      var wide = LEVEL[want[1]] > lvl();
      if (state.chosen) note = wide ? { kind: 'wide', from: had, to: want[1] } : { kind: 'keep', from: want[1], to: had };
      if (!state.chosen || wide) { state.track = want[1]; A.save(); }
    }
    if (want && LEVEL[want[1]] && !state.chosen) { state.chosen = true; A.save(); }
    buildFrames();
    var start = decodeURIComponent((location.hash || '').slice(1)) || state.frame;
    var j = start ? openOn(start) : -1;
    idx = j >= 0 ? j : 0;
    applyScale();
    LAB.calm = !!state.still;
    addSkip();
    watchScrollers();
    $('#next').onclick = next;
    $('#back').onclick = back;
    $('#menu-btn').onclick = openMenu;
    $('#fs-down').onclick = function () { bump(-0.08); };
    $('#fs-up').onclick = function () { bump(0.08); };
    renderFrame(false);
    if (note) note.scene = frames[idx].sc.id;
    drawNote();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
