/* The search on the front page. It knows missions, labs, incidents, coding rounds and the everyday words for problems (shared/data/search.js, loaded on first use).
   Everything happens in this browser. What you type is not sent, not saved and not put in the address of the page.
     FIND.run(text) -> { exact, topic, list, fixed }     FIND.mount({ input, out, status, clear, base })
   Order: the exact name of a tutorial or a mission, then the topic for your words, then missions, labs, incidents and projects. */
(function (g) {
  'use strict';
  var F = {}, D = null;
  var STOP = {}; 'a an the is are am was were be been being my your our their his her its it this that these those i we you he she they to of on for and or with from by as so if then than there here do does did done have has had can could should would will what why how when where which who me us at into about after before while please help need want get got im ive show find learn see understand explain tell give problem issue error something thing very really just also some any all'.split(' ').forEach(function (w) { STOP[w] = 1; });
  function stem(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/(ss|us|is)$/.test(w)) return w;
    if (/(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
    if (/s$/.test(w)) w = w.slice(0, -1);
    if (/ing$/.test(w) && w.length > 5) w = w.slice(0, -3); else if (/ed$/.test(w) && w.length > 4) w = w.slice(0, -2);
    if (/([bdglmnprt])\1$/.test(w) && !/(ll|ss)$/.test(w)) w = w.slice(0, -1);
    return w.length > 4 ? w.replace(/e$/, '') : w;
  }
  function raw(s) { return String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  function words(s, all) { var w = raw(s).split(' ').filter(Boolean), k = w.filter(function (x) { return !STOP[x]; }); return (all || !k.length ? w : k).map(stem); }
  function uniq(a) { var s = {}; return a.filter(function (x) { return s['_' + x] ? false : (s['_' + x] = 1); }); }
  F.words = words;

  function prepare() {
    var X = g.FINDX, L = g.LIB; if (D || !X || !L) return D;
    var docs = [], df = {}, vocab = {};
    function add(kind, title, more, o) { var t = uniq(words(title)), m = uniq(words(more)); o.kind = kind; o.title = title; o.tw = t; o.mw = m; uniq(t.concat(m)).forEach(function (w) { df['_' + w] = (df['_' + w] || 0) + 1; vocab[w] = 1; }); docs.push(o); }
    L.courses.forEach(function (c, i) {
      var pj = /^project-/.test(c.id);
      add(pj ? 'Project' : 'Tutorial', c.title, [c.short, c.id.replace(/-/g, ' ')].concat(X.a[i]).join(' '), { c: i, names: [c.short, c.title, c.id.replace(/-/g, ' ')].concat(X.a[i]).map(function (s) { return raw(s); }), lead: raw(c.short) });
    });
    X.m.forEach(function (m) { add('Mission', m[4], m[5] + ' ' + m[6], { c: m[0], s: m[1], lv: m[2], n: m[3], what: m[5], min: m[7] }); });
    X.x.forEach(function (x) { add(x[3], x[4], x[5], { c: x[0], s: x[1], lv: x[2], what: x[5], min: x[6], n: +(/^m(\d+)/.exec(x[1]) || [])[1] || 0 }); });
    var topics = X.t.map(function (t) { var p = [t[0]].concat(t[2]).map(function (w) { return uniq(words(w)); }); p.forEach(function (a) { a.forEach(function (w) { vocab[w] = 1; }); }); return { t: t[0], ask: t[1], p: p, ways: t[3] }; });
    X.a.forEach(function (a) { a.forEach(function (s) { words(s).forEach(function (w) { vocab[w] = 1; }); }); });
    D = { docs: docs, df: df, n: docs.length, vocab: Object.keys(vocab), has: vocab, topics: topics };
    return D;
  }
  F.ready = function () { return !!prepare(); };

  /* how far apart two words are, when one letter is wrong, missing, extra or swapped */
  function far(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 9;
    var p2, p = [], c, i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      c = [i]; var low = i;
      for (j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); low = Math.min(low, c[j]); }
      if (low > max) return 9; p2 = p; p = c;
    }
    return p[b.length];
  }
  function known(w) { return D.has[w] || D.vocab.some(function (v) { return v.length > w.length && w.length > 2 && v.indexOf(w) === 0; }); }
  function repair(w) {
    if (w.length < 4 || /\d/.test(w) || known(w)) return w;
    var max = w.length > 7 ? 2 : 1, best = null, bd = max + 1;
    D.vocab.forEach(function (v) { if (v.length < 3 || v[0] !== w[0] && max < 2) return; var d = far(w, v, max); if (d < bd || d === bd && best && (D.df['_' + v] || 0) > (D.df['_' + best] || 0)) { bd = d; best = v; } });
    return best || w;
  }
  function hit(list, w, last) { for (var i = 0; i < list.length; i++) if (list[i] === w) return 1; if (w.length > 3 || last && w.length > 1) for (i = 0; i < list.length; i++) if (list[i].indexOf(w) === 0) return 0.7; return 0; }

  /* words that sit in almost every question say little about the topic */
  var WEAK = {}; ['table', 'data', 'row', 'column', 'number', 'job', 'query', 'file', 'database', 'report', 'code', 'last', 'night', 'today', 'new'].forEach(function (w) { WEAK[stem(w)] = 1; });
  function topicScore(t, q) {
    var best = 0, all = q.reduce(function (s, w) { return s + (WEAK[w] ? 0.35 : 1); }, 0);
    t.p.forEach(function (p) {
      var qh = 0, ph = {}; q.forEach(function (w, i) { var h = 0; p.forEach(function (x, k) { var v = x === w ? 1 : (w.length > 3 || i === q.length - 1 && w.length > 2) && x.indexOf(w) === 0 ? 0.75 : 0; if (v > h) { h = v; ph[k] = 1; } }); qh += h * (WEAK[w] ? 0.35 : 1); });
      var inP = Object.keys(ph).length / p.length, inQ = qh / all, s = p.length === 1 && q.length > 1 ? inQ * 0.9 : (inP + inQ) / 2;
      if (p.length > 1 && inP < 0.5) s = 0;
      if (s > best) best = s;
    });
    return best;
  }

  F.run = function (text) {
    if (!prepare()) return null;
    var typed = raw(text), q0 = uniq(words(text)); if (!typed) return { exact: [], topic: null, list: [], fixed: '' };
    var q = q0.map(repair), fixed = q.some(function (w, i) { return w !== q0[i]; }), exact = [], list = [];
    var top = D.topics.map(function (t) { return { t: t, s: topicScore(t, q) }; }).filter(function (x) { return x.s >= 0.62; }).sort(function (a, b) { return b.s - a.s; })[0];
    D.docs.forEach(function (d, at) {
      if (d.names) { var i = d.names.indexOf(typed); if (i >= 0) { exact.push({ d: d, s: i < 3 ? 3 : 2 }); return; } }
      else if (d.kind === 'Mission' && raw(d.title) === typed) { exact.push({ d: d, s: 1 }); return; }
      var s = 0, got = 0, inT = 0;
      q.forEach(function (w, i) {
        var idf = 1 + Math.log(D.n / (1 + (D.df['_' + w] || 0))), a = hit(d.tw, w, i === q.length - 1), b = a ? 0 : hit(d.mw, w, i === q.length - 1);
        if (a || b) got++; if (a) inT++;
        s += idf * (a * 10 + b * 4);
      });
      if (!got || got / q.length < (q.length > 2 ? 0.6 : 1)) return;
      s = s * (got / q.length) + inT / Math.max(1, d.tw.length) * 12 + ({ Tutorial: 10, Mission: 14, Lab: 6, 'Coding round': 0, Incident: 2, Project: 0 }[d.kind] || 0) - (d.lv || 1) * 1.5;
      list.push({ d: d, s: s, i: at });
    });
    exact.sort(function (a, b) { return b.s - a.s; }); list.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    /* no more than three from one tutorial, so that one course does not fill the page */
    var per = {}, used = {}; if (top) top.t.ways.forEach(function (w) { if (typeof w[0] === 'number') used[w[0] + w[1]] = 1; });
    list = list.filter(function (x) { if (x.d.s && used[x.d.c + x.d.s]) return false; per[x.d.c] = (per[x.d.c] || 0) + 1; return per[x.d.c] <= 3; });
    return { exact: exact.slice(0, 3).map(function (x) { return x.d; }), topic: top ? top.t : null, list: list.slice(0, 24).map(function (x) { return x.d; }), fixed: fixed ? q.join(' ') : '' };
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function trackFor(c, lv) { var t = c.tracks.filter(function (x) { return x.level >= lv; }).sort(function (a, b) { return a.level - b.level; })[0] || c.tracks[c.tracks.length - 1]; return t.id; }
  function link(c, s, lv) { return c.href + (s ? '?path=' + encodeURIComponent(trackFor(c, lv || 1)) + '#' + encodeURIComponent(s) + ':0' : ''); }
  function mins(n) { return n > 1 ? 'about ' + n + ' minutes' : 'about 1 minute'; }
  function level(lv) { return lv > 1 ? 'Goes deeper' : 'For everyone'; }
  function setup(c) { return /^project-/.test(c.id) ? 'Read it here. A local run is optional.' : 'Nothing to install'; }
  function item(o) {
    return '<li class="res"><div class="res-k">' + esc(o.k) + '</div><a href="' + esc(o.href) + '">' + esc(o.t) + '</a>' + (o.p ? '<p>' + esc(o.p) + '</p>' : '') + '<ul class="res-m">' + o.m.filter(Boolean).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></li>';
  }
  function docItem(d) {
    var c = g.LIB.courses[d.c];
    if (d.names) { var tr = c.tracks[0]; return item({ k: d.kind === 'Project' ? 'Project' : 'Whole tutorial', href: c.href, t: c.title, p: d.kind === 'Project' ? 'A complete pipeline. Walk through it here, or run it on your computer.' : c.chapters - 1 + ' missions, with labs and interview questions.', m: [tr.name + ', about ' + g.LIBX.hours(tr.sec), setup(c)] }); }
    return item({ k: d.kind + ' in ' + c.short + (d.kind !== 'Mission' && d.n ? ', mission ' + d.n : ''), href: link(c, d.s, d.lv), t: d.kind === 'Mission' ? 'Mission ' + d.n + ': ' + d.title : d.title, p: d.what, m: [mins(d.min), level(d.lv), setup(c)] });
  }
  function wayItem(w) {
    if (typeof w[0] === 'string') return item({ k: 'Page', href: w[0], t: w[5], p: w[6], m: ['Nothing to install'] });
    var c = g.LIB.courses[w[0]], pj = w[1] === 'welcome';
    return item({ k: c.short + (w[3] ? ', mission ' + w[3] : ''), href: pj ? c.href : link(c, w[1], w[2]), t: w[5] || w[6], p: w[5] ? w[6] : '', m: [pj ? c.tracks[0].name + ', about ' + g.LIBX.hours(c.tracks[0].sec) : mins(w[4]), level(w[2]), setup(c)] });
  }
  var SIGNS = ['The number is too high', 'Rows are missing', 'The job failed', 'It is slow', 'It costs too much', 'Old numbers'];
  function signs() { return '<div class="signs">' + SIGNS.map(function (s) { return '<button type="button" class="sign" data-sign="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>'; }

  F.mount = function (o) {
    var input = o.input, out = o.out, status = o.status, clear = o.clear, loading = false, failed = false, timer = 0, more = false, lastText = '';
    function load(then) {
      if (g.FINDX) return then(); if (loading) return; loading = true;
      var s = document.createElement('script'); s.src = o.src; s.onload = function () { loading = false; then(); }; s.onerror = function () { loading = false; failed = true; s.remove(); then(); };
      document.head.appendChild(s);
    }
    function draw() {
      var text = input.value.trim(); clear.hidden = !input.value; out.hidden = !text;
      if (text !== lastText) { more = false; lastText = text; }
      if (!text) { out.innerHTML = ''; status.textContent = ''; return; }
      if (!g.FINDX) {
        if (!failed) { status.textContent = 'Loading the search ...'; return load(draw); }
        failed = false; status.textContent = 'The search did not load. The topics below still work.'; out.innerHTML = '<p class="msg">The search list did not load. Check the connection and type again, or choose a topic below.</p>'; return;
      }
      var r = F.run(text), h = '', n = 0, L = r.list, show = more ? L.length : r.topic || r.exact.length ? 4 : 7;
      if (r.fixed) h += '<p class="fixed">No lesson uses that spelling. These results are for a word that is close to it.</p>';
      if (r.exact.length) { h += '<ul class="reslist">' + r.exact.map(docItem).join('') + '</ul>'; n += r.exact.length; }
      if (r.topic) { h += '<section class="ways"><h3>' + esc(r.topic.t) + '</h3>' + (r.topic.ask ? '<p class="ask">' + esc(r.topic.ask) + '</p>' : '') + '<ul class="reslist">' + r.topic.ways.map(wayItem).join('') + '</ul></section>'; n += r.topic.ways.length; }
      if (L.length) { h += (n ? '<h3 class="also">More lessons with these words</h3>' : '') + '<ul class="reslist">' + L.slice(0, show).map(docItem).join('') + '</ul>'; if (L.length > show) h += '<button type="button" class="btn small" data-more="1">Show ' + (L.length - show) + ' more</button>'; }
      if (!n && !L.length) h = '<div class="none"><h3>No lesson matches these words</h3><p>Try one short word, such as <b>join</b> or <b>late</b>. Or choose what you see:</p>' + signs() + '<p>Not sure? <a href="' + esc(o.first) + '">Try the five-minute lesson</a>. It needs no words at all.</p></div>';
      n += L.length; out.innerHTML = h;
      status.textContent = n ? n + (n === 1 ? ' result' : ' results') : 'No results';
    }
    input.addEventListener('focus', function () { load(function () { if (input.value.trim()) draw(); }); }, { once: true });
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(draw, 120); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && input.value) { e.preventDefault(); reset(); } });
    if (input.form) input.form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); draw(); var a = out.querySelector('a'); if (a) a.focus(); });
    function reset() { input.value = ''; draw(); input.focus(); }
    clear.addEventListener('click', reset);
    out.addEventListener('click', function (e) {
      var s = e.target.closest('[data-sign]'), m = e.target.closest('[data-more]');
      if (s) { input.value = s.getAttribute('data-sign'); draw(); var a = out.querySelector('a'); if (a) a.focus(); }
      if (m) { var k = out.querySelectorAll('.reslist:last-of-type > li').length; more = true; draw(); var li = out.querySelectorAll('.reslist:last-of-type > li')[k]; if (li) li.querySelector('a').focus(); }
    });
    F.search = function (t) { input.value = t; load(draw); draw(); };
    if (input.value.trim()) draw();                       /* the browser kept the words after Back */
  };
  g.FIND = F;
  if (typeof module !== 'undefined' && module.exports) module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
