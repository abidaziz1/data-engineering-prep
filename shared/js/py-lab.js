/* Python that runs in the browser: the coding rounds in Python (R.challenge in render2.js).

   A course records its rounds first (dev/capture_python.py): the start text, the tests, what each test expects, and a few answers to choose from with what they gave.
   Your code is judged by what it does on the data of the page and on changed data. How you write it does not matter.

   Two ways to work:
     your own Python   Pyodide in a worker (py-worker.js), about 6 MB. It loads on the first Run, and the browser keeps it. Limits: 4 seconds for one test, 15 seconds for a Run.
     ready answers     choose one and see its recorded results. No download and no typing. This is also what you get when Python cannot load.
   Your code is saved in this browser with your progress. It is never sent and never counted.

   LAB.PyLab.mount(box, s, A, task, opts) draws one round. A task is one entry of LAB.practicePy.rounds: { start, says, tests, script, cases: [{ name, call, want, why, data, page }],
   ready: [{ name, code, right, got }] }. */
(function () {
  var LAB = (window.LAB = window.LAB || {}), esc = LAB.esc, md = LAB.md;
  var HERE = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var MAX_MS = 15000, SLOW_MS = 12000, BYTES = 6087977;                     /* BYTES: the two big files. dev/practice-test.js compares it with the folder */
  var L = (LAB.PyLab = { MAX_MS: MAX_MS, BYTES: BYTES });

  /* ---------- the engine ---------- */
  var worker = null, version = null, waiting = null, count = 0;
  function stop() { if (worker) worker.terminate(); worker = null; version = null; }
  L.version = function () { return version; };
  L.run = function (code, task, on) {
    /* on: { state(text), load(percent), slow(), done(out, ms, version), fail(kind) }. One Run at a time. A new Run ends the old one, and a download that is under way goes on. */
    if (waiting) { clearTimeout(waiting.t); clearTimeout(waiting.s); if (version) stop(); waiting = null; }
    var job = waiting = { id: ++count, on: on };
    function send() {
      on.state('Running your code.');
      job.t = setTimeout(function () { if (waiting === job) { waiting = null; stop(); on.fail('time'); } }, MAX_MS);
      worker.postMessage({ id: job.id, code: code, tests: task.tests, script: !!task.script });
    }
    function broken() { if (waiting === job) { clearTimeout(job.t); clearTimeout(job.s); waiting = null; } stop(); on.fail('engine'); }
    if (!version) {
      on.state('Loading Python, about 6 MB. This happens once.'); on.load(0);
      job.s = setTimeout(function () { if (waiting === job && !version) on.slow(); }, SLOW_MS);
    }
    if (!worker) { try { worker = new Worker(new URL('py-worker.js', HERE).href, { type: 'module' }); } catch (e) { worker = null; broken(); return; } }
    worker.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); broken(); };
    worker.onmessage = function (m) {
      var d = m.data;
      if (d.load) { if (waiting === job) on.load(Math.min(99, Math.round(d.load / BYTES * 100))); return; }
      if (d.failed) return broken();
      if (d.ready) { version = d.ready; clearTimeout(job.s); if (waiting === job) { on.load(100); send(); } return; }
      if (!waiting || d.id !== waiting.id) return;
      clearTimeout(waiting.t); var w = waiting; waiting = null;
      if (d.broken) { stop(); w.on.fail('broken'); return; }
      w.on.done(d.out, d.ms, version);
    };
    if (version) send();
  };
  L.stop = function () { if (waiting) { clearTimeout(waiting.t); clearTimeout(waiting.s); waiting = null; } stop(); };

  /* ---------- errors in plain words. Everything here returns HTML ---------- */
  /* names that people use before they import them, and where they live */
  var FROM = {}, MODULES = ('asyncio bisect calendar collections contextlib copy csv dataclasses datetime decimal enum fractions functools glob gzip hashlib heapq io itertools json logging math operator os pathlib ' +
    'pprint random re shutil sqlite3 statistics string sys tempfile textwrap time tomllib traceback typing uuid zipfile zlib zoneinfo').split(' ');
  [['collections', 'defaultdict Counter deque OrderedDict namedtuple ChainMap'], ['datetime', 'timedelta timezone date'], ['zoneinfo', 'ZoneInfo'], ['decimal', 'Decimal InvalidOperation ROUND_HALF_UP ROUND_HALF_EVEN'],
    ['pathlib', 'Path'], ['itertools', 'batched chain groupby islice accumulate pairwise product count'], ['dataclasses', 'dataclass field asdict'], ['functools', 'partial reduce lru_cache cache wraps'],
    ['heapq', 'heappush heappop heapreplace heappushpop heapify nlargest nsmallest'], ['operator', 'itemgetter attrgetter'], ['collections.abc', 'Iterator Iterable Mapping Callable'], ['typing', 'Any NamedTuple Protocol TypedDict'], ['contextlib', 'contextmanager closing']
  ].forEach(function (p) { p[1].split(' ').forEach(function (n) { FROM[n] = p[0]; }); });
  function word(re, text) { var m = re.exec(text || ''); return m ? m[1] : ''; }
  L.help = function (e) {
    var m = e.message || '', t = e.type, at = e.line ? '<p>Line ' + e.line + (e.text ? ': <code>' + esc(e.text) + '</code>' : '') + '</p>' : '', n;
    var says = t === 'TooLong' ? 'I stopped your code after 4 seconds.' : t === 'Missing' ? 'I cannot find your function.' : 'Python says: ' + esc(t + (m ? ': ' + m : ''));
    var tip = 'Read the line that is named here. Then follow the values back, one line at a time. <code>print</code> shows you a value on the way.';
    if (t === 'TooLong') tip = md('The data is tiny, so this is almost always a loop that never ends. What has to change in each round so that it stops?');
    else if (t === 'Missing') tip = md('The tests call a function with the name `' + m + '`. Keep the first line of the start text as it is.');
    else if (t === 'TabError') tip = 'Some lines start with a tab and others with spaces. Use spaces only.';
    else if (t === 'IndentationError') tip = /unexpected indent/.test(m) ? 'This line starts further to the right than the line above it. Remove the extra spaces.' : /unindent/.test(m) ? 'The spaces in front of this line fit no line above it. Count them.' : md('Python needs four spaces in front of the lines that belong to a `def`, `for` or `if`. The button Indent puts them there.');
    else if (t === 'SyntaxError') tip = /expected ':'/.test(m) ? md('A line with `def`, `if`, `for`, `while`, `try` or `with` ends with a colon.') : /never closed|does not match|unmatched/.test(m) ? 'Count the brackets. Each open one needs its partner.' :
      /unterminated/.test(m) ? 'A text has a quote at the start and none at the end.' : /meant '=='/.test(m) ? md('`=` gives a value to a name. To compare two values, write `==`.') : 'Python could not read this line. The mistake is often at the end of the line before it.';
    else if (t === 'NameError' || t === 'UnboundLocalError') {
      n = word(/name '([^']+)'/, m) || word(/variable '([^']+)'/, m);
      tip = MODULES.indexOf(n) >= 0 ? md('Put `import ' + n + '` at the top.') + (n === 'datetime' ? ' ' + md('For the class of the same name, write `from datetime import datetime`.') : '') : FROM[n] ? md('Put `from ' + FROM[n] + ' import ' + n + '` at the top.') :
        t === 'UnboundLocalError' ? 'The function reads this name before it has a value. Give it a value before the loop or the <code>if</code>.' : 'No line gives this name a value. Look for a typing mistake.';
    } else if (t === 'ModuleNotFoundError') tip = md('This page has Python and its standard library. `' + (word(/named '([^']+)'/, m) || 'This package') + '` is not in it, and the task works without it.');
    else if (t === 'RecursionError') tip = 'The function calls itself and never stops. Which input ends it?';
    else if (t === 'TypeError' && /positional argument|keyword argument|multiple values/.test(m)) tip = md('A call and a `def` line do not fit. Compare the values in the call with the names in the `def` line. The tests call your function the way the start text writes it.');
    else if (/'NoneType' object/.test(m)) tip = md('Something here is `None`. Usual reasons: a function without `return`, or a `get` that found nothing.');
    else if (t === 'TypeError' && /unsupported operand|can only concatenate|not supported between|must be str/.test(m)) tip = md('Two kinds of values meet here, for example a text and a number. Convert one of them first.');
    else if (t === 'KeyError') tip = md('The dict has no such key in this test. Look at the data. `d.get(key)` gives `None` in place of an error.');
    else if (t === 'IndexError') tip = 'The list is shorter than the code expects. What happens with an empty list?';
    else if (t === 'ZeroDivisionError') tip = 'This test has nothing to count. Check for that before you divide.';
    return [says, at + '<p>' + tip + '</p>'];
  };
  /* one remark about a wrong value that shows a well-known slip */
  L.remark = function (c) {
    if (c.none) return md(c.printed ? 'Your function printed something and returned `None`. The tests read the value that comes back, so write `return` where you wrote `print`.' : 'Your function returned `None`. Is there a `return` on every way through it?');
    if (c.kind) return md('The values are right, and the brackets are not. `[ ]` is a list, `( )` is a tuple and `{ }` is a dict or a set.');
    if (c.slept) return md('Your code called `time.sleep`. The test cannot see that. Call the `sleep` that the function gets.');
    return '';
  };

  L.judge = function (out) {
    var page = out.cases.filter(function (c) { return c.page; }), more = out.cases.filter(function (c) { return !c.page; });
    function good(c) { return c.ok; }
    return { error: out.error, printed: out.printed, page: page, more: more, all: out.cases, here: !out.error && page.every(good), ok: !out.error && out.cases.length > 0 && out.cases.every(good), wrong: out.cases.filter(function (c) { return !c.ok && !c.skipped; }).length };
  };
  /* the recorded results of a ready answer, in the same shape as a Run */
  L.recorded = function (task, r) {
    return { error: null, printed: '', cases: task.cases.map(function (c, i) {
      var o = {}, g = r.got && r.got[i]; Object.keys(c).forEach(function (k) { o[k] = c[k]; });
      o.ok = !g; if (g) Object.keys(g).forEach(function (k) { o[k] = g[k]; }); else o.got = c.want;
      return o;
    }) };
  };

  /* code or a value in a box. A long line wraps and goes on further in than it began, so the indentation stays readable on a phone.
     With the other value, the lines that only this one has are marked. */
  function pre(text, other) {
    var mine = text.split('\n'), its = other === undefined ? null : other.split('\n'), mark = its && mine.length + its.length > 2;
    return '<pre class="sl-pre pl-code" tabindex="0">' + mine.map(function (l) {
      var pad = /^ */.exec(l)[0].length, body = '\u00a0'.repeat(pad) + esc(l.slice(pad)).replace(/([.(\[])/g, '$1<wbr>');     /* the indentation stays with the first word */
      return '<span style="--in:' + pad + '">' + (mark && its.indexOf(l) < 0 ? '<mark>' + body + '</mark>' : body || '<br>') + '</span>';
    }).join('') + '</pre>';
  }
  L.pre = pre;
  L.mount = function (box, s, A, T, opts) {
    opts = opts || {};
    var M = LAB.practicePy.meta, ID = 'pl-' + s.id, a = A.state.ans[s.id] || (A.state.ans[s.id] = { tries: 0, ok: false });
    var loc = A.local['pl:' + s.id] || (A.local['pl:' + s.id] = { mode: a.ready ? 'ready' : 'own' }), code = a.code != null ? a.code : T.start;
    function mark(how) { if (window.EVID) window.EVID.mark(A.state, s.id, how); A.save(); }
    function rows(text) { return Math.min(45, Math.max(8, text.split('\n').length + 1)); }
    box.innerHTML = '<div class="pylab"><div class="sl-mode" role="group" aria-label="How do you want to work?"><button type="button" class="tg" data-pl="own">Write Python</button><button type="button" class="tg" data-pl="ready">Choose an answer, no typing</button></div>' +
      '<div class="sl-own"><label class="sl-label" for="' + ID + '">Your code</label>' +
      '<textarea id="' + ID + '" class="sl-edit" rows="' + rows(code) + '" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-describedby="' + ID + '-d">' + esc(code) + '</textarea>' +
      '<p class="sl-d" id="' + ID + '-d">Runs in Python 3.14 inside your browser. Nothing you type leaves this page. Tab moves out of the box. Ctrl and Enter runs the code.</p>' +
      (T.says ? '<p class="sl-d">' + md(T.says) + '</p>' : '') +
      '<div class="sl-btns"><button type="button" class="btn-run" data-pl="run">Run my code</button><button type="button" class="btn-sm" data-pl="in" aria-label="Indent the line by four spaces">Indent</button><button type="button" class="btn-sm" data-pl="out" aria-label="Unindent the line by four spaces">Unindent</button><button type="button" class="btn-sm" data-pl="reset">Reset the text</button></div>' +
      '<p class="sl-d pl-size">The first Run loads Python, about 6 MB. Your browser keeps it for the other rounds.</p></div>' +
      '<div class="sl-ready"><p class="sl-d">Read each answer and choose one. Its results were recorded on Python ' + esc(M.python) + '. A chosen answer counts as Solved with help.</p><div class="sl-list">' +
      LAB.shuffle(T.ready, 'ready:' + s.id).map(function (p) { return '<div class="sl-item"><div class="sl-name">' + esc(p[0].name) + '</div>' + pre(p[0].code) + '<button type="button" class="btn-sm" data-pl="pick" data-k="' + p[1] + '">Try this answer<span class="sr"> (' + esc(p[0].name) + ')</span></button></div>'; }).join('') + '</div></div>' +
      '<p class="sl-state" role="status" aria-live="polite"></p><progress class="pl-bar" max="100" value="0" aria-label="Python loads" hidden></progress><div class="sl-out" tabindex="-1"></div></div>';
    var $ = function (q) { return box.querySelector(q); }, edit = $('.sl-edit'), out = $('.sl-out'), st = $('.sl-state'), bar = $('.pl-bar');

    function mode(m) {
      loc.mode = m; $('.sl-own').hidden = m !== 'own'; $('.sl-ready').hidden = m !== 'ready';
      Array.prototype.forEach.call(box.querySelectorAll('.sl-mode .tg'), function (b) { var on = b.getAttribute('data-pl') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    function problem(p) { return '<div class="callout bad"><b>' + p[0] + '</b> ' + p[1] + '</div>'; }
    /* one test: what was called, what came back, what was expected, and why */
    function test(c, open) {
      if (c.skipped) return '<li class="skip"><b>Not run</b> ' + esc(c.name) + '</li>';
      var note = c.ok ? '' : L.remark(c);
      return '<li class="' + (c.ok ? 'ok' : 'no') + '"><details' + (open ? ' open' : '') + '><summary><b>' + (c.ok ? 'Right' : 'Wrong') + '</b> ' + esc(c.name) + '</summary><div class="pl-in"><h4>The test calls</h4>' + pre(c.call) +
        (c.ok ? '<h4>Your answer, as expected</h4>' + pre(c.got) : c.error ? problem(L.help(c.error)) + '<h4>Expected</h4>' + pre(c.want) : '<div class="sl-pair"><div><h4>Your answer</h4>' + pre(c.got, c.want) + '</div><div><h4>Expected</h4>' + pre(c.want, c.got) + '</div></div>') +
        (note ? '<p>' + note + '</p>' : '') + (c.ok ? '' : '<p>' + md(c.why) + '</p>') + (c.printed ? '<h4>Printed during this test</h4>' + pre(c.printed) : '') +
        (c.data ? '<details class="pl-data"><summary>Show me the data</summary>' + pre(c.data) + '</details>' : '') + '</div></details></li>';
    }
    function list(cases, first) { return '<ul class="sl-sets pl-tests">' + cases.map(function (c) { return test(c, c === first); }).join('') + '</ul>'; }
    function paint(j, where) {
      var h, first = j.all.filter(function (c) { return !c.ok; })[0], H = T.headings || ['On the data of this page', 'On changed data'];
      if (j.error) h = problem(L.help(j.error));
      else {
        h = '<div class="callout ' + (j.ok ? 'good"><b>Solved. Your code passes all ' + j.all.length + ' tests.</b> ' + md(s.why || 'Open the solution below and compare the two.') :
          j.here ? 'warn"><b>' + (T.headings ? esc(H[2]) + '</b> Read the first wrong test and change the code.' : 'Right on the data of this page, wrong on ' + (j.wrong === 1 ? 'one changed input' : j.wrong + ' changed inputs') + '.</b> Tomorrow the data is different. Read the first wrong test and change the code.') :
          'bad"><b>Not yet. ' + (j.all.length - j.all.filter(function (c) { return !c.ok; }).length) + ' of ' + j.all.length + ' tests are right.</b> Read the first wrong test and change one thing.') + '</div>' +
          '<div class="sl-h">' + esc(H[0]) + '</div>' + list(j.page, first) + '<div class="sl-h">' + esc(H[1]) + '</div>' + list(j.more, first);
      }
      if (j.printed) h += '<div class="sl-h">Your code printed</div>' + pre(j.printed);
      out.innerHTML = h + '<p class="sl-d">' + where + '</p>' + (j.ok ? againRow() : '');
      bindAgain();
    }
    function againRow() { return '<div class="againrow"><button type="button" class="btn-sm" data-pl="again">Clear my answer and try again</button></div>'; }
    function bindAgain() {
      var b = out.querySelector('[data-pl="again"]');
      if (b) b.onclick = function () { A.state.ans[s.id] = { tries: 0, ok: false }; delete A.local['pl:' + s.id]; A.save(); if (opts.again) opts.again(); else A.render(true); var e = document.getElementById(ID); if (e) e.focus(); };
    }
    function settle(j, helped) {
      if (j.ok && !a.ok) {
        helped = helped || a.help; mark(helped ? 'help' : 'solo'); a.ok = true;          /* write the state first: mark() reads an answer without a state as an older save */
        A.award('c:' + s.id, helped ? 10 : 25);
        if (opts.solved) opts.solved(helped);
        A.say(helped ? 'That one holds. Come back tomorrow and write it without help.' : 'Your own code, and it holds on every test. ' + (s.cheer || ''), 'cheer');
      } else if (!j.ok) { a.tries++; if (!a.ok) mark('tried'); A.say(j.error ? 'Read the number of the line first, then the message.' : j.here ? 'Close. It is right on this page and wrong on changed data.' : 'Compare your answer with the expected one, then change one thing.', 'think'); }
      A.save();
    }
    function show() { out.focus({ preventScroll: true }); if (out.scrollIntoView) out.scrollIntoView({ block: 'nearest', behavior: LAB.calm || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth' }); }
    function trim(t) { return t.replace(/\s+$/, '').replace(/[ \t]+\n/g, '\n'); }

    function go() {
      var text = edit.value.replace(/\u00a0/g, ' '); a.code = edit.value; a.ready = false; A.save();          /* a phone may type a wide space */
      if (!text.trim() || trim(text) === trim(T.start)) {
        out.innerHTML = problem([text.trim() ? 'This is still the start text.' : 'The box is empty.', text.trim() ? md('Write your code in place of `...`, then press Run.') : 'Reset the text brings the first lines back.']); st.textContent = ''; show(); return;
      }
      var btn = $('[data-pl="run"]'); btn.disabled = true; $('.pl-size').hidden = true;
      function free() { btn.disabled = false; st.textContent = ''; bar.hidden = true; }
      function live() { return box.contains(st); }
      L.run(text, T, {
        state: function (t) { if (live()) st.textContent = t; },
        load: function (p) { if (live()) { bar.hidden = p >= 100; bar.value = p; } },
        slow: function () { if (live()) st.textContent = 'Python is still loading. On a slow connection you can press "Choose an answer, no typing" now.'; },
        fail: function (kind) {
          if (!live()) return; free();
          if (kind === 'time') { a.tries++; if (!a.ok) mark('tried'); out.innerHTML = problem(['I stopped your code after ' + MAX_MS / 1000 + ' seconds.', 'The data is tiny, so something here never ends. Look at the loops first.']); show(); return; }
          if (kind === 'broken') { out.innerHTML = problem(['Python stopped working.', 'Your code may have replaced something that Python itself needs. Press Run to start a new Python.']); show(); return; }
          mode('ready'); out.innerHTML = problem(['Python did not load here.', 'That can happen when the page is opened as a file, in an older browser, or with no connection. Choose a ready answer in place of typing. Your own code is saved in the box.']); show();
        },
        done: function (res, ms, v) {
          if (!live()) return; free();
          var j = L.judge(res); settle(j, false); paint(j, 'Your code ran in Python ' + esc(v) + ', in this browser, in ' + (ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' seconds') + '. The expected answers were recorded on Python ' + esc(M.python) + '.'); show();
        }
      });
    }
    function pick(k) {
      var r = T.ready[k], j = L.judge(L.recorded(T, r));
      a.ready = true; a.help = true; settle(j, true);
      paint(j, 'You chose: ' + esc(r.name) + '. These results were recorded on ' + esc(M.date) + '. Nothing ran in your browser.'); show();
    }

    /* ---------- the box ---------- */
    function changed() { a.code = edit.value; edit.rows = rows(edit.value); clearTimeout(loc.t); loc.t = setTimeout(function () { A.save(); }, 400); }
    /* insertText keeps Ctrl+Z working. setRangeText is for browsers without it. */
    function put(text, from, to) {
      edit.focus(); edit.setSelectionRange(from, to);
      var done = false; try { done = text ? document.execCommand('insertText', false, text) : from === to || document.execCommand('delete'); } catch (e) { }
      if (!done) { edit.setRangeText(text, from, to, 'end'); changed(); }
    }
    function shift(inward) {
      var v = edit.value, p = edit.selectionStart, q = edit.selectionEnd, from = v.lastIndexOf('\n', p - 1) + 1, end = v.indexOf('\n', q > p && v.charAt(q - 1) === '\n' ? q - 1 : q); if (end < 0) end = v.length;
      var old = v.slice(from, end), now = old.split('\n').map(function (l) { return inward ? (l || p === q ? '    ' + l : l) : l.replace(/^ {1,4}/, ''); }).join('\n');
      if (now === old) { edit.focus(); return; }
      put(now, from, end);
      if (p === q) edit.setSelectionRange(Math.max(from, p + now.length - old.length), Math.max(from, p + now.length - old.length)); else edit.setSelectionRange(from, from + now.length);
    }
    edit.oninput = changed;
    edit.onkeydown = function (e) {
      var ctrl = e.ctrlKey || e.metaKey, p = edit.selectionStart, line = edit.value.slice(edit.value.lastIndexOf('\n', p - 1) + 1, p);
      if (e.key === 'Enter' && ctrl) { e.preventDefault(); go(); }
      else if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing) {                /* the next line starts below this one, and one step further in after a colon */
        var pad = /^ */.exec(line)[0] + (/:\s*(#.*)?$/.test(line) ? '    ' : '');
        if (pad) { e.preventDefault(); put('\n' + pad, p, edit.selectionEnd); }
      } else if (e.key === 'Backspace' && p === edit.selectionEnd && !ctrl && !e.altKey && line.length > 1 && /^ +$/.test(line)) { e.preventDefault(); put('', p - ((line.length - 1) % 4 + 1), p); }
      else if (ctrl && (e.key === ']' || e.key === '[')) { e.preventDefault(); shift(e.key === ']'); }
    };
    Array.prototype.forEach.call(box.querySelectorAll('[data-pl]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-pl');
        if (k === 'own' || k === 'ready') mode(k);
        else if (k === 'run') go();
        else if (k === 'in' || k === 'out') shift(k === 'in');
        else if (k === 'reset') { edit.value = T.start; edit.rows = rows(T.start); delete a.code; A.save(); out.innerHTML = ''; st.textContent = 'The first text is back.'; edit.focus(); }
        else if (k === 'pick') pick(+b.getAttribute('data-k'));
      };
    });
    if (version) $('.pl-size').hidden = true;
    mode(loc.mode);
    if (a.ok) { out.innerHTML = '<div class="callout good"><b>You solved this one.</b> Run your code again to see the tests, or clear it and start over.</div>' + againRow(); bindAgain(); }
  };
})();
