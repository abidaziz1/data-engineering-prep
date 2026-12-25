/* What you have shown for each task, in plain states. The lessons, the front page, the drill and the tests all use this one file.

     Viewed                  you opened the screen
     Tried                   you answered, and it is not solved yet
     Solved with help        you needed another attempt, a hint or the solution
     Solved independently    right on the first attempt, with no hint
     Reviewed later          solved again on a later day, without help

   A tutorial saves this in its own object in the browser (dep.<id>.v1) under ev: { <screen id>: { s: 'tried' | 'help' | 'solo', d: day, r: day of the later review } }.
   Older saves have no ev. Their answers and grades are read as they are, so nobody loses anything. Nothing here is sent anywhere. */
(function (g) {
  'use strict';
  var E = {}, RANK = { tried: 1, help: 2, solo: 3 };
  E.NAMES = { viewed: 'Viewed', tried: 'Tried', help: 'Solved with help', solo: 'Solved independently', later: 'Reviewed later' };
  function plain(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  E.today = function () { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };

  /* the state of one task: { s, d, r } or null when it was never answered */
  E.of = function (st, id) {
    st = plain(st);
    var ev = plain(st.ev)[id]; if (ev && RANK[ev.s]) return ev;
    var c = plain(st.grades)['c:' + id]; if (c === 2) return { s: 'solo' }; if (c === 1) return { s: 'tried' };
    var a = plain(st.ans)[id]; if (!a) return null;
    if (a.ok) return { s: a.tries > 0 || a.help ? 'help' : 'solo' };
    return a.tries > 0 || a.done || (a.placed && a.placed.length) ? { s: 'tried' } : null;
  };
  E.solved = function (st, id) { var e = E.of(st, id); return !!e && e.s !== 'tried'; };

  /* write down an attempt. how: 'tried', 'help' or 'solo'. A state never goes down, and a clean answer on a later day counts as a review. */
  E.mark = function (st, id, how, day) {
    var ev = st.ev || (st.ev = {}), old = E.of(st, id), now = ev[id] || (ev[id] = old ? { s: old.s, d: old.d } : {});
    if (day === undefined) day = E.today();
    if (!old || RANK[how] > RANK[old.s]) {
      if (old && old.s === 'help' && how === 'solo') { if (old.d !== undefined && day > old.d) now.r = day; }     /* the same question again, minutes after you saw the answer, is not a new proof */
      else { now.s = how; now.d = day; }
    } else if (how === 'solo' && old.s === 'solo' && old.d !== undefined && day > old.d) now.r = day;
    if (now.d === undefined) now.d = day;
    return now;
  };

  /* how many tasks are in each state. Self-rated interview answers are counted apart, because nobody checked them. */
  E.count = function (st) {
    st = plain(st);
    var out = { viewed: Object.keys(plain(st.seen)).length, tried: 0, help: 0, solo: 0, later: 0, said: { 3: 0, 2: 0, 1: 0 } }, ids = {};
    Object.keys(plain(st.ans)).concat(Object.keys(plain(st.ev))).forEach(function (k) { ids[k] = 1; });
    Object.keys(plain(st.grades)).forEach(function (k) { if (k.indexOf('c:') === 0) ids[k.slice(2)] = 1; else if (k.indexOf('m:') === 0 && out.said[st.grades[k]] !== undefined) out.said[st.grades[k]]++; });
    Object.keys(ids).forEach(function (id) { var e = E.of(st, id); if (!e) return; out[e.s]++; if (e.r) out.later++; });
    return out;
  };

  /* what to try again: tasks that you answered and did not solve, coding tasks that you marked, and interview questions that you rated as missed.
     A decision has no wrong answer, so it is never in this list. */
  E.retry = function (st, isDecision) {
    st = plain(st);
    var list = [], seen = {};
    function add(id, kind) { if (!seen[id]) { seen[id] = 1; list.push({ id: id, kind: kind }); } }
    var gr = plain(st.grades);
    Object.keys(gr).forEach(function (k) {
      if (k.indexOf('c:') === 0 && gr[k] === 1) add(k.slice(2), 'code');
      if (k.indexOf('m:') === 0 && gr[k] === 1) add(k.slice(2), 'say');
    });
    Object.keys(plain(st.ans)).concat(Object.keys(plain(st.ev))).forEach(function (id) {
      var a = plain(st.ans)[id], e = E.of(st, id);
      if (!e || e.s !== 'tried' || (a && (a.sel != null || a.done)) || (isDecision && isDecision(id))) return;
      add(id, 'task');
    });
    return list;
  };

  /* one scale for every practice interview: clear counts 1, partly a half, missed 0. A question without a rating is left out and named apart. */
  E.POINTS = { 3: 1, 2: 0.5, 1: 0 };
  E.mock = function (grades) {
    var rated = grades.filter(function (x) { return E.POINTS[x] !== undefined; }), got = rated.reduce(function (s, x) { return s + E.POINTS[x]; }, 0);
    return { pct: rated.length ? Math.round(got / rated.length * 100) : null, rated: rated.length, open: grades.length - rated.length, got: got };
  };
  /* a sentence of evidence in place of a verdict. rows: [{ tag, g }] */
  E.words = function (rows) {
    function tags(gr) { var o = []; rows.forEach(function (r) { if (r.g === gr && r.tag && o.indexOf(r.tag) < 0) o.push(r.tag); }); return o; }
    function name(l) { l = l.slice(0, 2); return l.join(' and '); }
    var good = tags(3), part = tags(2), miss = tags(1), out = [];
    good = good.filter(function (t) { return miss.indexOf(t) < 0 && part.indexOf(t) < 0; });
    if (good.length) out.push('You explained ' + name(good) + ' clearly, by your own rating.');
    if (miss.length) out.push('Try one more question on ' + name(miss) + '.');
    else if (part.length) out.push('Next, fill the gaps in ' + name(part) + '.');
    if (!out.length) out.push(rows.some(function (r) { return r.g; }) ? 'You rated your answers. Come back in a few days and try them again.' : 'Nothing is rated yet. Answer a question out loud, turn the card and choose how it went.');
    return out.join(' ');
  };
  g.EVID = E;
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
