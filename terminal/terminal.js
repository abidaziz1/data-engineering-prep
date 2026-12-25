/* The practice terminal page: pick a job, type commands, see what they print. How far you got stays in this browser, under csb.shell.v1. */
(function () {
  'use strict';
  var TERM = window.TERM, SHELL = window.SHELL, EVID = window.EVID, KEY = 'dep.shell.v1';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plain(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function read() { var s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } s = plain(s); ['ev', 'help', 'hints'].forEach(function (k) { s[k] = plain(s[k]); }); return s; }
  var st = read();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* nothing is saved, and nothing breaks */ } }

  var world = TERM.world(), m, typed, at = 0, job = null;
  function fresh() { m = TERM.machine(SHELL, world); typed = []; at = 0; }
  function prompt() { return 'engineer@etl01:' + (m.cwd === TERM.HOME ? '~' : m.cwd.indexOf(TERM.HOME + '/') === 0 ? '~' + m.cwd.slice(TERM.HOME.length) : m.cwd) + '$'; }
  function state(id) { var e = EVID.of(st, id); return e ? e.s : ''; }
  function word(s) { return s === 'solo' ? 'Solved' : s === 'help' ? 'Solved with help' : s === 'tried' ? 'Tried' : 'Not tried'; }

  function picker() {
    $('jobs').innerHTML = TERM.jobs.map(function (j, i) {
      var s = state(j.id), on = job && job.id === j.id;
      return '<button type="button" class="jobbtn' + (on ? ' on' : '') + '" data-job="' + j.id + '"' + (on ? ' aria-current="true"' : '') + '><b>' + (i + 1) + '. ' + esc(j.title) + '</b><span class="cs cs-' + (s || 'none') + '">' + word(s) + '</span></button>';
    }).join('');
    Array.prototype.forEach.call($('jobs').querySelectorAll('[data-job]'), function (b) { b.onclick = function () { open(b.getAttribute('data-job'), true); }; });
  }

  function card() {
    var n = +st.hints[job.id] || 0;
    $('job').innerHTML = '<h2 id="job-h" tabindex="-1">' + esc(job.title) + '</h2><p class="task">' + esc(job.task) + '</p>' +
      '<div class="row">' + (n < job.hints.length ? '<button type="button" class="btn small" id="hint">' + (n ? 'One more hint' : 'Give me a hint') + '</button>' : '') +
      '<button type="button" class="btn small" id="answer">Show a command that works</button></div>' +
      job.hints.slice(0, n).map(function (t, i) { return '<p class="hintline" tabindex="-1"><b>Hint ' + (i + 1) + '.</b> ' + esc(t) + '</p>'; }).join('') + '<div id="shown"></div>';
    var h = $('hint');
    if (h) h.onclick = function () { st.hints[job.id] = n + 1; st.help[job.id] = 1; save(); card(); var l = $('job').querySelectorAll('.hintline'); l[l.length - 1].focus(); };
    $('answer').onclick = function () {
      st.help[job.id] = 1; save();
      $('shown').innerHTML = '<div class="answerbox" tabindex="-1"><p><b>One command that works.</b> Others do too.</p><pre tabindex="0" aria-label="A command that works"><code>' + esc(job.answer) + '</code></pre><button type="button" class="btn small" id="use">Put it on the line</button></div>';
      $('use').onclick = function () { $('line').value = job.answer; $('line').focus(); };
      $('shown').firstChild.focus();
    };
  }

  function print(html) {
    var s = $('screen'); s.insertAdjacentHTML('beforeend', html);
    while (s.children.length > 200) s.removeChild(s.firstChild);
    s.scrollTop = s.scrollHeight;
  }
  function note(html, kind) { $('result').className = 'note2 ' + (kind || ''); $('result').innerHTML = html; }

  /* is the job done? The same lines are typed on the machine of another day, and have to work there too */
  function judge(line, r) {
    var j = job, ok = j.accept(r.out, world.facts, m), holds = true;
    if (ok && j.other) {
      var w = TERM.other(j), b = TERM.machine(SHELL, w);
      typed.forEach(function (l) { b.run(l); });
      var rb = b.run(line);
      holds = j.accept(rb.out, w.facts, b);
    }
    var solved = ok && holds, e = EVID.mark(st, j.id, solved ? (st.help[j.id] ? 'help' : 'solo') : 'tried'); if (e) save();
    if (solved) {
      var i = TERM.jobs.indexOf(j), next = TERM.jobs[i + 1];
      note('<b>Job done.</b> ' + esc(j.lesson) + (j.other ? ' Your command also works on another day\'s files.' : '') + (next ? ' <button type="button" class="btn small primary" id="next">Next job: ' + esc(next.title) + '</button>' : ''), 'good');
      var nb = $('next'); if (nb) nb.onclick = function () { open(next.id, true); };
    } else if (ok) note('<b>Right answer for these files, and not yet a solution.</b> Typed on another day\'s files, your command gives a wrong answer. Make the command find the answer, instead of naming it.', 'almost');
    else note('');
    picker();
  }

  function run(line) {
    var before = prompt();
    if (line.trim() === 'clear') { $('screen').innerHTML = ''; note(''); return; }
    var r = m.run(line, { screen: true });
    print('<div class="turn"><div class="said"><span class="ps">' + esc(before) + '</span> ' + esc(line) + '</div>' + (r.out ? '<pre class="out">' + esc(r.out) + '</pre>' : '') + (r.err ? '<pre class="err">' + esc(r.err) + '</pre>' : '') + '</div>');
    $('ps').textContent = prompt();
    if (line.trim()) judge(line, r);
    if (line.trim()) typed.push(line);
    at = typed.length;
  }

  function open(id, focus) {
    job = TERM.jobs.filter(function (j) { return j.id === id; })[0] || TERM.jobs[0];
    st.open = job.id; save();
    if (location.hash !== '#' + job.id) history.replaceState(null, '', '#' + job.id);
    picker(); card(); note('');
    if (focus) $('job-h').focus();
  }

  var input = $('line');
  $('form').onsubmit = function (e) { e.preventDefault(); var v = input.value; input.value = ''; run(v); input.focus(); };
  input.onkeydown = function (e) {
    if (e.key === 'ArrowUp' && at > 0) { e.preventDefault(); input.value = typed[--at]; }
    else if (e.key === 'ArrowDown' && at < typed.length) { e.preventDefault(); input.value = typed[++at] || ''; }
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); $('screen').innerHTML = ''; }
  };
  /* a phone keyboard hides these signs two taps deep */
  Array.prototype.forEach.call(document.querySelectorAll('[data-sign]'), function (b) {
    b.onclick = function () {
      var s = b.getAttribute('data-sign'), a = input.selectionStart, z = input.selectionEnd;
      input.value = input.value.slice(0, a) + s + input.value.slice(z); input.focus(); input.setSelectionRange(a + s.length, a + s.length);
    };
  });
  $('reset').onclick = function () { fresh(); $('screen').innerHTML = ''; $('ps').textContent = prompt(); note('The files are as they were at the start.'); input.focus(); };
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (id !== job.id && TERM.jobs.some(function (j) { return j.id === id; })) open(id, true); });
  fresh();
  $('ps').textContent = prompt();
  print('<div class="turn"><pre class="out">You are engineer on etl01. Type help to see the commands, or cat notes.txt to look around.</pre></div>');
  open(location.hash.slice(1) || st.open);
})();
