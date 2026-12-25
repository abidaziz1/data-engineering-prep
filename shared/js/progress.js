/* Your progress lives in this browser and nowhere else. This file saves it to a file that you keep, and loads such a file again, for example on a new computer.
   The file holds what the lessons saved: screens, answers, ratings, your SQL drafts and your notes. It holds no name, no address and no password.
     PROGRESS.collect()      what is saved here, ready for a file      PROGRESS.read(text)     checks a file: { ok, why, at, data }
     PROGRESS.add(data)      adds a file; nothing you finished is lost PROGRESS.replace(data)  puts it in place of what is here
     PROGRESS.mount(box)     the panel on the front page */
(function (g) {
  'use strict';
  var P = {}, APP = 'data-engineering-prep', V = 1, MAX = 6e6;
  function store() { try { return g.localStorage; } catch (e) { return null; } }
  function plain(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function ids() { return (g.LIB ? g.LIB.courses : []).map(function (c) { return c.key; }).concat(['dep.drill.v1', 'dep.last.v1', 'dep.desk.v1', 'dep.shell.v1']); }
  function mine(k) { return ids().indexOf(k) >= 0; }
  P.works = function () { try { g.localStorage.setItem('dep.test', '1'); g.localStorage.removeItem('dep.test'); return true; } catch (e) { return false; } };
  P.here = function () { var s = store(), d = {}; if (s) ids().forEach(function (k) { try { var v = JSON.parse(s.getItem(k)); if (v && typeof v === 'object') d[k] = v; } catch (e) { /* not ours, or refused */ } }); return d; };
  P.collect = function () { return { app: APP, v: V, at: new Date().toISOString(), data: P.here() }; };

  /* A file can come from anywhere. Only plain values get through, with no odd keys and no endless depth. Text that you wrote yourself (SQL drafts, notes) may hold any sign:
     the lessons print it as text. All other text is short and has no markup. */
  function safe(x, path) {
    var free = path[1] === 'notes' || path[1] === 'ans' && path[path.length - 1] === 'sql' || path[0] === 'dep.desk.v1' && (path[1] === 'sql' || path[1] === 'draft');
    if (x === null || typeof x === 'boolean') return x;
    if (typeof x === 'number') return isFinite(x) ? x : 0;
    if (typeof x === 'string') return free ? x.slice(0, 20000) : x.length <= 300 && !/[<>"\u0000]/.test(x) ? x : undefined;
    if (typeof x !== 'object' || path.length > 7) return undefined;
    if (Array.isArray(x)) return x.slice(0, 5000).map(function (y) { return safe(y, path.concat('#')); }).filter(function (z) { return z !== undefined; });
    var out = {}; Object.keys(x).slice(0, 20000).forEach(function (k) { if (k.length > 200 || /[<>"\u0000]/.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') return; var z = safe(x[k], path.concat(k)); if (z !== undefined) out[k] = z; });
    return out;
  }
  P.read = function (text) {
    var f, d = {}, n = 0;
    if (typeof text !== 'string' || text.length > MAX) return { ok: false, why: 'This file is too large to be a progress file.' };
    try { f = JSON.parse(text); } catch (e) { return { ok: false, why: 'This is not a progress file from this site.' }; }
    if (!plain(f) || f.app !== APP || !plain(f.data) || typeof f.v !== 'number') return { ok: false, why: 'This is not a progress file from this site.' };
    if (f.v > V) return { ok: false, why: 'This file comes from a newer version of the site. Open the newest version, then load it again.' };
    Object.keys(f.data).forEach(function (k) { if (!mine(k) || !(k === 'dep.last.v1' ? Array.isArray(f.data[k]) : plain(f.data[k]))) return; d[k] = safe(f.data[k], [k]); n++; });
    if (!n) return { ok: false, why: 'The file is fine, but it holds no progress.' };
    var at = new Date(f.at); return { ok: true, at: isNaN(at) ? null : at, data: d };
  };

  var RANK = { tried: 1, help: 2, solo: 3 };
  function join(a, b) {
    if (a === undefined || a === null) return b; if (b === undefined || b === null) return a;
    if (Array.isArray(a) && Array.isArray(b)) { var seen = {}; return a.concat(b).filter(function (x) { var k = JSON.stringify(x); if (seen[k]) return false; seen[k] = 1; return true; }); }
    if (plain(a) && plain(b)) { var o = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { o[k] = join(a[k], b[k]); }); return o; }
    if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
    if (typeof a === 'boolean' && typeof b === 'boolean') return a || b;
    return a === '' ? b : a;
  }
  P.join = function (k, a, b) {
    if (a === undefined) return b; if (b === undefined) return a;
    if (k === 'dep.last.v1') { var s = {}; return a.concat(b).filter(function (r) { return r && r.at; }).sort(function (x, y) { return y.at - x.at; }).filter(function (r) { if (s[r.c]) return false; s[r.c] = 1; return true; }).slice(0, 6); }
    var o = join(a, b);
    ['track', 'scale', 'still', 'frame', 'prefs'].forEach(function (x) { if (a[x] !== undefined && a[x] !== null) o[x] = a[x]; });       /* how you like the pages belongs to this device */
    if (plain(a.ans) && plain(b.ans)) Object.keys(o.ans).forEach(function (q) { var x = a.ans[q], y = b.ans[q]; if (x && y) o.ans[q] = y.ok && !x.ok ? Object.assign({}, y, x.sql ? { sql: x.sql } : {}) : x; });      /* one whole answer, never half of each */
    if (plain(a.ev) && plain(b.ev)) Object.keys(o.ev).forEach(function (q) { var x = a.ev[q], y = b.ev[q]; if (x && y) { o.ev[q] = (RANK[y.s] || 0) > (RANK[x.s] || 0) ? y : x; if (x.r || y.r) o.ev[q] = Object.assign({}, o.ev[q], { r: Math.max(x.r || 0, y.r || 0) }); } });
    if (plain(a.items) && plain(b.items)) Object.keys(o.items).forEach(function (q) { var x = a.items[q], y = b.items[q]; if (x && y) o.items[q] = (y.n || 0) > (x.n || 0) ? y : x; });
    return o;
  };
  function put(d) { var s = store(), n = 0; if (s) Object.keys(d).forEach(function (k) { if (mine(k)) try { s.setItem(k, JSON.stringify(d[k])); n++; } catch (e) { /* full or refused */ } }); return n; }
  P.add = function (d) { var h = P.here(), o = {}; Object.keys(d).forEach(function (k) { o[k] = P.join(k, h[k], d[k]); }); return put(o); };
  P.replace = function (d) { var s = store(); if (s) Object.keys(P.here()).forEach(function (k) { try { s.removeItem(k); } catch (e) { /* refused */ } }); return put(d); };

  /* in words: "2 tutorials started, 5 tasks solved" */
  P.words = function (d) {
    var out = [], n = 0, solved = 0, alone = 0;
    function say(x, one, many) { if (x) out.push(x + ' ' + (x === 1 ? one : many)); }
    (g.LIB ? g.LIB.courses : []).forEach(function (c) { var st = d[c.key]; if (!plain(st)) return; if (plain(st.seen) && Object.keys(st.seen).length > 1) n++; if (g.EVID) { var e = g.EVID.count(st); solved += e.help + e.solo; alone += e.solo; } });
    ['dep.desk.v1', 'dep.shell.v1'].forEach(function (k) { if (g.EVID && plain(d[k])) { var x = g.EVID.count(d[k]); solved += x.help + x.solo; alone += x.solo; } });
    say(n, 'tutorial started', 'tutorials started'); if (solved) out.push(solved + (solved === 1 ? ' task' : ' tasks') + ' solved, ' + alone + ' independently');
    say(Object.keys((d['dep.drill.v1'] || {}).items || {}).length, 'interview question answered', 'interview questions answered');
    return out.length < 2 ? out.join('') : out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1];
  };

  P.mount = function (box) {
    var doc = g.document, works = P.works();
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function draw(note) {
      var w = P.words(P.here());
      box.innerHTML = '<h2 id="progress">Your progress</h2>' + (!works
        ? '<p><b>This browser does not let the site save anything.</b> Every lesson still works. The site will not remember where you were. A private window or a strict privacy setting is the usual reason.</p>'
        : '<p>' + (w ? '<b>Saved in this browser:</b> ' + esc(w) + '.' : 'Nothing is saved yet. The site remembers what you do, in this browser only. You need no account.') + ' Browsers can delete it, for example when you clear your browsing data. A file is a safe copy, and it moves your progress to another computer or phone.</p>' +
          '<p class="row"><button type="button" class="btn small" id="p-save"' + (w ? '' : ' disabled') + '>Save my progress to a file</button> <button type="button" class="btn small" id="p-load">Load a file</button><input type="file" id="p-file" accept="application/json,.json" aria-label="Progress file" hidden></p>') +
        '<div id="p-out" role="status">' + (note ? '<p><b>' + esc(note) + '</b></p>' : '') + '</div>';
      if (!works) return;
      var out = box.querySelector('#p-out'), file = box.querySelector('#p-file'), loadB = box.querySelector('#p-load');
      box.querySelector('#p-save').onclick = function () {
        var b = new Blob([JSON.stringify(P.collect(), null, 1)], { type: 'application/json' }), a = doc.createElement('a');
        a.href = URL.createObjectURL(b); a.download = 'data-engineering-prep-progress.json'; doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        out.innerHTML = '<p>Your browser saved the file <b>data-engineering-prep-progress.json</b>. It holds your answers, SQL drafts and notes, so share it only with people who may read them.</p>';
      };
      loadB.onclick = function () { file.value = ''; file.click(); };
      file.onchange = function () {
        var f = file.files[0]; if (!f) return; if (f.size > MAX) { bad('This file is too large to be a progress file.'); return; }
        var r = new FileReader(); r.onerror = function () { bad('The browser could not read this file. Try again.'); }; r.onload = function () { ask(P.read(String(r.result))); }; r.readAsText(f);
      };
      function bad(s) { out.innerHTML = '<p class="msg err">' + esc(s) + ' Nothing has changed.</p>'; }
      function ask(r) {
        if (!r.ok) { bad(r.why); return; }
        var ws = P.words(r.data);
        out.innerHTML = '<div class="msg"><p tabindex="-1" id="p-ask"><b>This file</b>' + (r.at ? ' is from ' + esc(r.at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })) + ' and' : '') + ' holds ' + (ws ? esc(ws) : 'only settings') + '.</p>' +
          '<p class="row"><button type="button" class="btn small primary" id="p-add">Add it to what is here</button> <button type="button" class="btn small" id="p-rep">Replace what is here</button> <button type="button" class="btn small" id="p-no">Cancel</button></p></div>';
        out.querySelector('#p-ask').focus();
        out.querySelector('#p-add').onclick = function () { P.add(r.data); done('Added. Nothing that you finished here was lost.'); };
        out.querySelector('#p-rep').onclick = function () { P.replace(r.data); done('Replaced. This browser now holds the progress of the file.'); };
        out.querySelector('#p-no').onclick = function () { out.innerHTML = '<p>Nothing has changed.</p>'; loadB.focus(); };
      }
      function done(s) { draw(s); box.querySelector('#p-load').focus(); if (P.onchange) P.onchange(); }
    }
    draw();
  };
  g.PROGRESS = P;
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
