/* Tests the coding rounds that run Python in the browser.

     node dev/python-rounds-test.js            everything
     node dev/python-rounds-test.js files      the part without a browser
     node dev/python-rounds-test.js answers    every ready answer and every shown solution, run in the real worker
     node dev/python-rounds-test.js page       what a learner does: types, runs, loses the connection, uses the keyboard and a phone

   The recorder (dev/capture_python.py) judged the answers on a computer. The browser has another build of Python, an older SQLite and a file system in memory,
   so "answers" runs them all again where your visitors run them, and compares each test with the recording. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), part = process.argv[2] || 'all';
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 60) console.log('FAIL', m); } };
const read = f => fs.readFileSync(path.join(root, f));

/* every course with its rounds in Python, and what the screen shows for them */
function courses() {
  return fs.readdirSync(root).filter(c => fs.existsSync(path.join(root, c, 'js', 'config.js'))).sort().map(name => {
    const d = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, 'dump-rounds.js'), name], { maxBuffer: 1 << 26 }));
    const practice = d.practice || {}, out = { name, scenes: d.rounds, paper: practice.paper || {}, rounds: {}, meta: null };
    if (practice.python) { const box = { LAB: {} }; new Function('LAB', read(path.join(name, practice.python)).toString())(box.LAB); out.rounds = box.LAB.practicePy.rounds; out.meta = box.LAB.practicePy.meta; }
    return out;
  }).filter(c => c.scenes.length);
}

function files(all) {
  let runs = 0, paper = 0;
  for (const c of all) {
    for (const s of c.scenes) {
      const here = !!c.rounds[s.id], why = c.paper[s.id];
      ok(here !== !!why, c.name + '/' + s.id + ' runs in the browser, or says why it stays on paper (one of the two)');
      if (why) { paper++; ok(/^This round stays on paper/.test(why), c.name + '/' + s.id + ' has a reason that starts the usual way'); continue; }
      const T = c.rounds[s.id]; if (!T) continue; runs++;
      const where = c.name + '/' + s.id;
      ok(T.ready.some(r => r.right) && T.ready.filter(r => !r.right).length >= 1, where + ' has a right and a wrong answer to choose');
      ok(T.cases.length >= 4 && T.cases.some(k => k.page) && T.cases.every(k => k.why), where + ' has at least 4 tests, one on the data of the page, and a reason for each');
      ok(fs.existsSync(path.join(root, c.name, 'verify', 'practice', s.id + '.py')), where + ' has its tests in verify/practice');
      ok(T.start.trim() === (s.starter || '').trim(), where + ': the start text in the box is the one of the screen (run dev/capture_python.py ' + c.name + ')');
    }
    for (const id of Object.keys(c.rounds).concat(Object.keys(c.paper))) ok(c.scenes.some(s => s.id === id), c.name + ': ' + id + ' is a round of the course');
  }
  const sum = f => crypto.createHash('sha256').update(f).digest('hex'), doc = read('shared/vendor/pyodide/README.md').toString(), rows = [...doc.matchAll(/\| (\S+?)(, unpacked)? \| `([0-9a-f]{64})` \|/g)];
  ok(rows.length === 5, 'the vendor README lists five fingerprints');
  for (const [, file, unpacked, want] of rows) {
    const data = read('shared/vendor/pyodide/' + file + (unpacked ? '.gz' : ''));
    ok(sum(unpacked ? zlib.gunzipSync(data) : data) === want, 'shared/vendor/pyodide/' + file + (unpacked || '') + ' is the file that the README names');
  }
  const bytes = +(/BYTES = (\d+)/.exec(read('shared/js/py-lab.js').toString()) || [])[1];
  ok(bytes === fs.statSync(path.join(root, 'shared/vendor/pyodide/pyodide.asm.wasm.gz')).size + fs.statSync(path.join(root, 'shared/vendor/pyodide/python_stdlib.zip')).size, 'BYTES in py-lab.js is the size of the two big files');
  console.log(runs + ' rounds run Python here, ' + paper + ' stay on paper.');
}

async function browsing(body) {
  const { chromium } = require('playwright'), { serve } = require('./server');
  const srv = await serve({}), browser = await chromium.launch(), errs = [];
  const open = async (course, o = {}) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: o.w || 1280, height: o.h || 900 }, reducedMotion: 'reduce' }, o.noWorker ? { serviceWorkers: 'block' } : {})), p = await ctx.newPage(); p.reqs = []; p.course = course;
    ctx.on('request', r => { if (!r.serviceWorker()) p.reqs.push(r.url()); });   /* the worker that saves pages asks for the same file on the page's behalf */ p.on('pageerror', e => errs.push(course + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !o.quiet) errs.push(course + ': ' + m.text()); });
    await p.addInitScript(k => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* no storage */ } }, 'dep.' + course + '.v1');
    p.at = async id => { await p.goto(srv.base + course + '/index.html#' + id + ':0'); await p.evaluate(h => { if (location.hash !== h) location.hash = h; }, '#' + id + ':0'); await p.waitForFunction(x => { const f = document.getElementById('stage-foot'); return f && f.innerText.endsWith('Lesson ' + x); }, course + '/' + id, { timeout: 15000 }); };
    p.lab = async id => { await p.at(id); await p.waitForSelector('.chal-lab[data-for="' + id + '"] .sl-edit', { state: 'attached', timeout: 15000 }); };
    p.st = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), 'dep.' + course + '.v1');
    p.py = async (text, limit) => { await p.fill('.sl-edit', text); await p.evaluate(() => { document.querySelector('.sl-out').innerHTML = ''; }); await p.click('[data-pl="run"]'); await p.waitForFunction(() => document.querySelector('.sl-out').textContent && !document.querySelector('[data-pl="run"]').disabled, null, { timeout: limit || 45000 }); return (await p.innerText('.sl-out')).replace(/\s+/g, ' '); };
    p.wide = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    return p;
  };
  try { await body(open, srv); } finally { await browser.close(); await srv.close(); }
  ok(!errs.length, 'no script error on any page: ' + errs.slice(0, 5).join(' | '));
}

async function answers(all) {
  const todo = all.filter(c => Object.keys(c.rounds).length), slowest = [];
  let count = 0;
  await browsing(async (open, srv) => {
    const lane = async () => {
      for (let c; (c = todo.shift());) {
        const p = await open(c.name), ids = c.scenes.map(s => s.id).filter(id => c.rounds[id]);
        await p.lab(ids[0]);
        for (const id of ids) {
          await p.lab(id);
          const T = c.rounds[id], scene = c.scenes.find(s => s.id === id);
          const texts = T.ready.map(r => r.code).concat([scene.sol, T.start]);
          for (let k = 0; k < texts.length; k++) {
            const r = T.ready[k], kind = r ? 'the ready answer "' + r.name + '"' : k === T.ready.length ? 'the shown solution' : 'the start text', where = c.name + '/' + id + ': ' + kind;
            const x = await p.evaluate(([code, rid]) => new Promise(done => {
              const T = LAB.practicePy.rounds[rid];
              LAB.PyLab.run(code, T, { state() { }, load() { }, slow() { }, done: (out, ms) => done({ out, ms, j: LAB.PyLab.judge(out) }), fail: why => done({ fail: why }) });
            }), [texts[k], id]);
            count++;
            if (x.fail) { ok(false, where + ' did not run: ' + x.fail); continue; }
            slowest.push([x.ms, where]);
            if (!r) { ok(k === T.ready.length ? x.j.ok : !x.j.ok, where + (k === T.ready.length ? ' passes' : ' does not pass') + ': ' + JSON.stringify(x.out).slice(0, 500)); continue; }
            ok(x.j.ok === !!r.right && !x.out.error && x.out.cases.length === T.cases.length, where + ' gets the recorded verdict: ' + JSON.stringify(x.out).slice(0, 500));
            x.out.cases.forEach((got, i) => {
              const was = r.got && r.got[i];
              let same = got.ok === !was;
              if (same && was) same = got.got === was.got && got.printed === was.printed && !got.none === !was.none && !got.kind === !was.kind && !got.skipped === !was.skipped && (got.error && got.error.type) === (was.error && was.error.type);
              ok(same && got.name === T.cases[i].name && got.want === T.cases[i].want, where + ', test "' + T.cases[i].name + '" is as recorded: ' + JSON.stringify([got, was]).slice(0, 500));
            });
          }
        }
        ok(p.reqs.every(u => u.startsWith(srv.origin)), c.name + ': nothing is loaded from another site');
        await p.context().close();
      }
    };
    await Promise.all([lane(), lane(), lane()]);
  });
  slowest.sort((a, b) => b[0] - a[0]);
  ok(slowest.length && slowest[0][0] < 8000, 'no answer takes more than 8 seconds here: ' + slowest[0]);
  console.log(count + ' runs in the worker. The slowest took ' + slowest[0][0] + ' ms: ' + slowest[0][1]);
}

async function page(all) {
  const python = all.find(c => c.name === 'python'), sol = (c, id) => c.scenes.find(s => s.id === id).sol, wrong = (c, id) => c.rounds[id].ready.find(r => !r.right).code;
  const jobs = [];
  await browsing(async open => {
    /* a learner who types */
    jobs.push(async () => {
      const p = await open('python'); await p.at('m3-ch1'); await p.waitForSelector('.sl-edit');
      ok(!p.reqs.some(u => /vendor\/pyodide|py-worker/.test(u)), 'Python is not downloaded before the first Run');
      let t = await p.py(python.rounds['m3-ch1'].start); ok(/This is still the start text/.test(t), 'the start text gets a short answer and no download');
      ok(!p.reqs.some(u => /vendor\/pyodide/.test(u)), 'and still nothing is downloaded');
      t = await p.py(wrong(python, 'm3-ch1'), 90000); ok(/Not yet|wrong on/.test(t) && /ran in Python 3\.14/.test(t), 'a wrong answer says what is wrong: ' + t.slice(0, 200));
      ok(p.reqs.filter(u => /pyodide\.asm\.wasm\.gz/.test(u)).length === 1, 'the engine comes once, packed');
      /* The code of a learner needs no network and no storage, and py-worker.js takes both out of its reach once Python is loaded. */
      const reach = await p.evaluate(() => new Promise(done => LAB.PyLab.run('import js\nprint([getattr(js.self, n, None) for n in ("fetch", "XMLHttpRequest", "WebSocket", "EventSource", "caches", "indexedDB")])',
        { tests: '', script: false }, { state() { }, load() { }, slow() { }, done: out => done(out.printed), fail: why => done('did not run: ' + why) })));
      ok(reach.trim() === '[None, None, None, None, None, None]', 'the Python of a learner finds no way to the network or to storage: ' + reach);
      let s = await p.st(); ok(s.ans['m3-ch1'].tries === 1 && s.ev['m3-ch1'].s === 'tried', 'a wrong answer is saved as Tried');
      await p.click('#menu-btn'); ok(/Tried, not solved yet/.test(await p.innerText('[data-retry="m3-ch1"]')), 'and it is on the retry list'); await p.click('[data-m="close"]');
      t = await p.py('def x(:\n    pass'); ok(/SyntaxError/.test(t) && /Line 1/.test(t), 'a syntax error names the line');
      t = await p.py('def something_else():\n    return 1'); ok(/I cannot find your function/.test(t) || /Not yet/.test(t), 'a missing function is named');
      t = await p.py(sol(python, 'm3-ch1')); ok(/Solved\. Your code passes all/.test(t), 'the solution of the page passes when you type it');
      s = await p.st(); ok(s.ans['m3-ch1'].ok && s.ev['m3-ch1'].s === 'solo' && s.grades['c:m3-ch1'] === 2 && s.awarded['c:m3-ch1'], 'your own code without help counts as Solved independently: ' + JSON.stringify(s.ev['m3-ch1']));
      await p.reload(); await p.waitForSelector('.sl-edit'); ok((await p.inputValue('.sl-edit')).trim() === sol(python, 'm3-ch1').trim() && /You solved this one/.test(await p.innerText('.sl-out')), 'a reload keeps your code and the state');
      await p.click('[data-pl="again"]'); ok((await p.inputValue('.sl-edit')) === python.rounds['m3-ch1'].start && !(await p.st()).ans['m3-ch1'].ok, 'Clear brings the start text back');
      await p.context().close();
    });
    /* loops that do not end */
    jobs.push(async () => {
      const p = await open('python'); await p.lab('m3-ch1');
      const start = python.rounds['m3-ch1'].start, head = start.split('\n').find(l => /^def /.test(l));
      let from = Date.now(), t = await p.py(head + '\n    while True:\n        pass', 90000); ok(/I stopped your code after 4 seconds/.test(t), 'an endless loop is stopped after 4 seconds: ' + t.slice(0, 200));
      t = await p.py(head + '\n    while True:\n        try:\n            while True:\n                pass\n        except:\n            pass', 60000); ok(/I stopped your code after 15 seconds/.test(t), 'a loop that swallows every exception is stopped by the page: ' + t.slice(0, 200));
      from = Date.now(); t = await p.py(sol(python, 'm3-ch1'), 90000); ok(/Solved/.test(t), 'and the next Run works with a new Python (' + (Date.now() - from) + ' ms)');
      await p.context().close();
    });
    /* no engine, no typing */
    jobs.push(async () => {
      const p = await open('python', { quiet: true, noWorker: true }); await p.context().route('**/vendor/pyodide/**', r => r.abort()); await p.lab('m3-ch1');
      await p.fill('.sl-edit', sol(python, 'm3-ch1')); await p.click('[data-pl="run"]'); await p.waitForFunction(() => /Python did not load here/.test(document.querySelector('.sl-out').innerText), null, { timeout: 30000 });
      ok(await p.isVisible('.sl-ready') && !(await p.isVisible('.sl-own')), 'without the download the ready answers open');
      const T = python.rounds['m3-ch1'], k = T.ready.findIndex(r => !r.right), good = T.ready.findIndex(r => r.right);
      await p.click('[data-pl="pick"][data-k="' + k + '"]'); ok(/You chose:/.test(await p.innerText('.sl-out')) && /Nothing ran in your browser/.test(await p.innerText('.sl-out')), 'a ready answer shows its recorded results');
      await p.click('[data-pl="pick"][data-k="' + good + '"]'); const s = await p.st(); ok(s.ans['m3-ch1'].ok && s.ev['m3-ch1'].s === 'help', 'a chosen answer counts as Solved with help');
      await p.context().close();
    });
    /* a phone, and the keyboard */
    jobs.push(async () => {
      for (const [course, id, w] of [['python', 'm3-ch2', 390], ['table-formats', 'm8-ch', 320], ['system-design', 'm4-ch', 320], ['terraform', 'm5-ch', 390]]) {
        const c = all.find(x => x.name === course), p = await open(course, { w, h: 800 }); await p.lab(id);
        await p.click('[data-pl="ready"]'); await p.click('[data-pl="pick"][data-k="' + c.rounds[id].ready.findIndex(r => !r.right) + '"]');
        await p.evaluate(() => document.querySelectorAll('.sl-out details').forEach(d => { d.open = true; }));
        ok(await p.wide() <= 0, course + '/' + id + ' at ' + w + ' pixels has nothing wider than the screen: ' + await p.wide());
        if (course === 'system-design') ok(/With a crash before each call, and a restart/i.test(await p.innerText('.sl-out')) && /wrong when the process is killed/.test(await p.innerText('.sl-out')), 'the crash round has its own headings');
        await p.context().close();
      }
      const p = await open('python'); await p.lab('m3-ch1'); await p.focus('[data-pl="own"]'); await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
      ok(await p.evaluate(() => document.activeElement.className) === 'sl-edit', 'Tab reaches the box');
      await p.fill('.sl-edit', 'def a(x):'); await p.focus('.sl-edit'); await p.keyboard.press('End'); await p.keyboard.press('Enter'); ok((await p.inputValue('.sl-edit')) === 'def a(x):\n    ', 'Enter after a colon indents the next line');
      await p.keyboard.press('Backspace'); ok((await p.inputValue('.sl-edit')) === 'def a(x):\n', 'and Backspace takes the four spaces away');
      await p.fill('.sl-edit', sol(python, 'm3-ch1')); await p.focus('.sl-edit'); await p.keyboard.press('Control+Enter'); await p.waitForFunction(() => /Solved/.test(document.querySelector('.sl-out').innerText), null, { timeout: 90000 });
      ok(await p.evaluate(() => document.activeElement.className) === 'sl-out', 'Ctrl and Enter runs the code, and the focus moves to the result');
      await p.focus('.sl-edit'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.getAttribute('data-pl')) === 'run', 'Tab leaves the box');
      await p.context().close();
    });
    /* rounds on paper */
    jobs.push(async () => {
      for (const c of all) {
        const ids = Object.keys(c.paper); if (!ids.length || c.name === 'sql') continue;
        const p = await open(c.name);
        for (const id of ids) { await p.at(id); ok(await p.locator('.chal-lab').count() === 0 && (await p.innerText('.chal')).includes(c.paper[id].slice(0, 30)), c.name + '/' + id + ' says why it stays on paper'); }
        await p.context().close();
      }
    });
    await Promise.all(jobs.map(j => j().catch(e => ok(false, String(e && e.stack || e).slice(0, 700)))));
  });
}

(async () => {
  const all = courses();
  if (part === 'all' || part === 'files') files(all);
  if (part === 'all' || part === 'answers') await answers(all);
  if (part === 'all' || part === 'page') await page(all);
  console.log(n + ' checks, ' + bad + ' failed');
  process.exit(bad ? 1 : 0);
})();
