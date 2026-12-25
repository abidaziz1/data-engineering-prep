// End-to-end test of the 4 labs of the Dagster and Prefect course, in a real browser.
// It opens dagster-prefect/index.html, clicks every chip and every button of every lab, and compares what the page shows with the recording in dagster-prefect/js/real.js: the big numbers, their labels and
// colours, the boxes and cells and their verdicts, the states of every task, the text and the colour of each explanation, and the pills of the note.
// This file reads the recording as plain data and shares no code with dagster-prefect/js/widgets.js, so a lab that picks the wrong column, the wrong colour or a stale label fails here.
// The recording itself is checked by dagster-prefect/verify/verify_dp.py, which runs every program again and works the numbers out from the SQLite files that Dagster and Prefect wrote.
// No state may show an HTML tag, a backtick, an asterisk, "undefined" or "NaN" as text.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node dagster-prefect/verify/e2e_labs.js [selectlab backfilllab retrylab swallowlab]     (no name: all four)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const ONLY = process.argv.slice(2);

global.window = global; global.LAB = {};
(0, eval)(fs.readFileSync(path.join(root, 'dagster-prefect', 'js', 'real.js'), 'utf8'));
const R = global.LAB.real;
const T = k => R.tables[k].rows, C = k => R.counts[k];

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));
const many = (k, one, more) => k + ' ' + (k === 1 ? one : more);

(async () => {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('dep.dagster-prefect.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/dagster-prefect/index.html'); await page.waitForTimeout(300);

  const sceneOf = kind => page.evaluate(k => { let f = null; LAB.chapters.forEach(c => c.scenes.forEach(s => { if (s.type === 'widget' && s.kind === k) f = s.id; })); return f; }, kind);
  const open = async kind => { const id = await sceneOf(kind); ok(!!id, 'the course has a lab of kind ' + kind); await page.evaluate(k => { location.hash = k + ':0'; }, id); await page.waitForTimeout(150); };
  const pick = async (act, v) => { await page.click('[data-act="' + act + '"][data-v="' + v + '"]'); await page.waitForTimeout(8); };
  const press = async act => { await page.click('[data-act="' + act + '"]'); await page.waitForTimeout(8); };
  const bigs = () => page.$$eval('.lab .big', els => els.map(e => [e.querySelector('b').textContent, e.querySelector('span').textContent, [...e.classList].filter(c => !['big', 'long', 'mid', 'xlong'].includes(c)).join(' ')]));
  const chipOn = act => page.$$eval('[data-act="' + act + '"].on', els => els.map(e => e.getAttribute('data-v')));
  const chipTexts = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.innerText.trim()));
  const chipValues = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.getAttribute('data-v')));
  const disabled = act => page.$eval('[data-act="' + act + '"]', e => e.disabled);
  const callouts = () => page.$$eval('.lab .callout', els => els.map(e => [e.className.replace('callout', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
  const pills = () => page.$$eval('.lab .lab-note .pill', els => els.map(e => e.innerText.trim().toLowerCase()));       // the style sheet prints them in capitals
  const noteText = () => page.$$eval('.lab .lab-note', els => els.map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
  const bubble = () => page.$eval('#bubble', e => e.innerText.replace(/\s+/g, ' ').trim());
  const noRaw = async where => {
    const t = await page.$eval('.lab', el => el.innerText) + ' ' + await bubble();
    ok(!/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/.test(t), where + ' shows no raw markup, undefined or NaN: ' + (t.match(/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/) || [''])[0]);
  };
  const section = async (name, fn) => {
    if (ONLY.length && !ONLY.includes(name)) return;
    try { await fn(); } catch (e) { fail++; console.log('FAIL:', name, 'threw', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); }
  };
  const sayAll = (text, words, where) => words.forEach(w => ok(text.includes(w), where + ': the text says "' + w + '": ' + text.slice(0, 400)));

  // ---- lab 1: what runs when you select one asset ----------------------------------------------------------------------------------------------------------------------
  await section('selectlab', async () => {
    await open('selectlab');
    // the graph, read from the project file in the recording: the arguments of each @dg.asset function that are not the context and not the resource
    const SRC = R.files['dg_assets.py'], UP = {};
    for (const m of SRC.matchAll(/^@dg\.asset\([^\n]*\)\ndef (\w+)\(([^)]*)\):/gm)) UP[m[1]] = m[2].split(',').map(a => a.trim()).filter(a => a && !/: *(dg\.AssetExecutionContext|Warehouse)$/.test(a)).map(a => a.split(':')[0]);
    const NAMES = Object.keys(UP);
    eq(NAMES, ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim', 'daily_revenue', 'revenue_report'], 'select lab: the six assets of dg_assets.py');
    eq(UP.daily_revenue, ['clean_orders', 'store_dim'], 'select lab: daily_revenue reads clean_orders and store_dim');
    const above = (a, seen = new Set()) => { UP[a].forEach(u => { if (!seen.has(u)) { seen.add(u); above(u, seen); } }); return seen; };         // what a reads, and what that reads
    const below = a => new Set(NAMES.filter(x => above(x).has(a)));                                                                         // what reads a, and what reads that
    const inside = (a, op) => new Set([a, ...(op === 'upstream' || op === 'both' ? above(a) : []), ...(op === 'downstream' || op === 'both' ? below(a) : [])]);
    const OPS = [['only', a => a], ['downstream', a => a + '*'], ['upstream', a => '*' + a], ['both', a => '*' + a + '*']];
    const HOW = { only: 'only this asset', downstream: 'this asset and everything after it', upstream: 'this asset and everything before it', both: 'everything before it and everything after it' };
    const REC = T('dg.select'), CNT = C('dg_select');
    eq(REC.length, CNT.runs, 'select lab: the recording holds ' + CNT.runs + ' runs');
    eq(await chipTexts('sl-inst'), ['Empty: nothing ran before', 'Warm: the whole graph ran before'], 'select lab: the two instances');
    eq(await chipTexts('sl-a'), NAMES, 'select lab: the six assets');
    eq(await chipTexts('sl-op'), OPS.map(o => o[1]('clean_orders')), 'select lab: the four selections of the picked asset');
    eq([await chipOn('sl-inst'), await chipOn('sl-a'), await chipOn('sl-op')], [['empty'], ['clean_orders'], ['only']], 'select lab: it opens on the empty instance, clean_orders, only that asset');
    sayAll(await bubble(), ['Dagster ran this graph ' + CNT.runs + ' times', CNT.failures + ' of the runs failed'], 'select lab, the coach');
    let states = 0, failed = 0;
    for (const inst of ['empty', 'warm']) for (const a of NAMES) for (const [op, fmt] of OPS) {
      await pick('sl-inst', inst); await pick('sl-a', a); await pick('sl-op', op);
      const sel = fmt(a), S = inside(a, op), where = 'select lab, ' + inst + ' ' + sel;
      const rec = REC.filter(r => r[0] === inst && r[1] === sel);
      eq(rec.length, 1, where + ': the recording has this run once');
      const [, , status, ran, error, operator] = rec[0];
      eq(operator, op, where + ': the recording names the operator');
      // the assets that the selection picks are the assets that ran, or the ones that the failure kept from running
      ok(ran.every(x => S.has(x)), where + ': every asset that ran is inside the selection');
      const needs = new Set(); S.forEach(x => UP[x].forEach(u => { if (!S.has(u)) needs.add(u); }));
      const outside = x => UP[x].filter(u => !S.has(u));
      const cold = inst === 'empty';
      const verdicts = NAMES.map(x => {
        if (ran.includes(x)) return ['ran', 'ran'];
        if (S.has(x)) return outside(x).length && cold ? ['broke', 'no input'] : ['broke', 'never started'];
        if (needs.has(x)) return cold ? ['broke', 'nothing in storage'] : ['good', 'read from storage'];
        return ['idle', 'not in this run'];
      });
      const boxes = await page.$$eval('.lab .abox', els => els.map(e => [e.className.replace('abox', '').trim(), e.querySelector('b').textContent, e.querySelector('small').textContent, e.querySelector('.verdict').textContent]));
      eq(boxes, NAMES.map((x, k) => [verdicts[k][0], x, (x === a ? 'picked. ' : '') + (UP[x].length ? 'reads ' + UP[x].join(' and ') : 'reads no asset'), verdicts[k][1]]), where + ': the six boxes and their verdicts');
      eq(await page.$eval('.lab > p.lab-note', e => e.innerText.replace(/\s+/g, ' ').trim()), sel + ' selects ' + HOW[op] + '.', where + ': the sentence that says what the selection picks');
      eq(await bigs(), [[status, 'the run', status === 'SUCCESS' ? 'good' : 'bad'], [ran.length + ' of ' + NAMES.length, 'assets that ran', ran.length === 0 ? 'bad' : ''], [error || 'none', 'error', error ? 'bad' : 'good']], where + ': the three numbers');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      if (status === 'FAILURE') {
        failed++;
        const x = NAMES.filter(y => S.has(y) && outside(y).length)[0], u = outside(x)[0];
        eq(co[0][0], 'warn', where + ': the colour of the explanation');
        sayAll(co[0][1], ['The step of ' + x + ' needs the stored output of ' + u, u + ' is not in the selection and never ran on this instance, so storage holds nothing and the step fails with ' + error,
          ran.length ? ran.length + ' of the assets ran before the failure' : 'No asset ran'], where);
        ok(cold && needs.size > 0, where + ': a failed run is on the empty instance and reads an asset outside the selection');
      } else if (!cold) {
        eq(co[0][0], 'tip', where + ': the colour of the explanation');
        sayAll(co[0][1], ['loaded from storage, from the last full run', 'Only the selected assets ran: ' + ran.length], where);
      } else {
        eq(co[0][0], 'tip', where + ': the colour of the explanation');
        sayAll(co[0][1], ['The selection holds every asset that its members read, so the empty instance was enough', 'Nothing was loaded from storage'], where);
        ok(needs.size === 0 && ran.length === S.size, where + ': a run on the empty instance that worked had every input inside the selection, and every selected asset ran');
      }
      eq([await chipOn('sl-inst'), await chipOn('sl-a'), await chipOn('sl-op')], [[inst], [a], [op]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 48, 'select lab: all 48 states were tried');
    eq(failed, CNT.failures, 'select lab: the states that failed are the ' + CNT.failures + ' failed runs of the recording');
    eq(await pills(), ['recorded', 'computed'], 'select lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['dg_select.py', 'There are ' + CNT.runs + ' rows'], 'select lab, the note');
  });

  // ---- lab 2: a backfill with one bad day -------------------------------------------------------------------------------------------------------------------------------
  await section('backfilllab', async () => {
    await open('backfilllab');
    const CNT = C('dg_lab'), REC = T('dg.lab').map(r => ({ outage: r[0], bad: r[1], stage: r[2], day: r[3], status: r[4], attempts: r[5], runs: r[6], missing: r[7] }));
    const DAYS = REC.filter(r => r.stage === 'backfill' && r.outage === CNT.outages[0] && r.bad === CNT.bad_days[0]).map(r => r.day);
    const MD = d => d.slice(5), TRIES = 3;
    eq(DAYS.length, 7, 'backfill lab: seven days');
    eq(REC.length, CNT.rows, 'backfill lab: the recording holds ' + CNT.rows + ' runs');
    eq(await chipTexts('bl-o'), CNT.outages.map(o => o + ' calls'), 'backfill lab: the outages');
    eq(await chipTexts('bl-b'), CNT.bad_days.map(MD), 'backfill lab: the bad days');
    eq([await chipOn('bl-o'), await chipOn('bl-b')], [['3'], [CNT.bad_days[1]]], 'backfill lab: it opens on 3 failed calls and March 4');
    sayAll(await bubble(), ['The partner API fails some calls in a row on one day', 'Every result is a real run of Dagster'], 'backfill lab, the coach');
    let states = 0;
    for (const o of CNT.outages) for (const b of CNT.bad_days) {
      const rows = REC.filter(r => r.outage === o && r.bad === b), back = rows.filter(r => r.stage === 'backfill'), rep = rows.filter(r => r.stage !== 'backfill');
      eq(back.map(r => r.day), DAYS, 'backfill lab, ' + o + ' calls on ' + b + ': one backfill run for each day');
      eq(rep.map(r => r.stage), rep.map((r, k) => 'repair ' + (k + 1)), 'backfill lab, ' + o + ' calls on ' + b + ': the repair runs are numbered from 1');
      const badBack = back.filter(r => r.day === b)[0];
      await pick('bl-o', o); await pick('bl-b', b);
      for (let p = 0; p <= rep.length; p++) {
        if (p > 0) await press('bl-press');
        const where = 'backfill lab, ' + o + ' calls on ' + b + ', ' + p + ' repair' + (p === 1 ? '' : 's');
        const last = p ? rep[p - 1] : back[back.length - 1], done = last.missing === '', missing = done ? 0 : last.missing.split(',').length;
        const used = badBack.attempts + rep.slice(0, p).reduce((t, r) => t + r.attempts, 0);
        const cells = await page.$$eval('.lab .dcell', els => els.map(e => [e.className.replace('dcell', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
        eq(cells, DAYS.map(d => {
          const r = d === b && p ? rep[p - 1] : back.filter(x => x.day === d)[0];
          return [r.status === 'SUCCESS' ? 'ok' : 'fail', MD(d) + ' ' + many(r.attempts, 'attempt', 'attempts') + (r.status === 'SUCCESS' ? ', worked' : ', failed')];
        }), where + ': the seven days');
        eq(cells.filter(c => c[0] === 'ok').length, DAYS.length - missing, where + ': the days that worked are the days that the recording does not list as missing');
        eq(await bigs(), [[(DAYS.length - missing) + ' of ' + DAYS.length, 'partitions of daily_revenue', done ? 'good' : 'bad'], [String(last.runs), 'runs in the instance', ''], [String(used), 'attempts on ' + MD(b), used > TRIES ? 'warn' : '']], where + ': the three numbers');
        eq([await disabled('bl-press'), await disabled('bl-reset')], [done, p === 0], where + ': the buttons Repair and Start again are on or off');
        const co = await callouts();
        eq(co.length, 1, where + ': one explanation'); eq(co[0][0], o < TRIES ? 'tip' : done ? 'tip' : 'warn', where + ': the colour of the explanation');
        if (o < TRIES) sayAll(co[0][1], ['The API failed ' + o + ' calls in a row on ' + b, 'the third call worked inside the same run', 'No run failed, and there is nothing to repair', 'The price was ' + badBack.attempts + ' attempts on one day'], where);
        else if (!p) sayAll(co[0][1], ['The run of ' + b + ' made ' + TRIES + ' attempts, and all of them hit the outage', 'The other six days ran and succeeded, so the instance holds ' + (DAYS.length - 1) + ' of ' + DAYS.length + ' partitions'], where);
        else if (!done) sayAll(co[0][1], ['Repair run ' + p + ' made ' + TRIES + ' more attempts and failed again', 'the API is still down'], where);
        else sayAll(co[0][1], ['Repair run ' + p + ' worked', 'All ' + DAYS.length + ' partitions exist after ' + last.runs + ' runs: ' + DAYS.length + ' for the backfill and ' + p + ' repair', 'Only ' + b + ' ran again'], where);
        eq([await chipOn('bl-o'), await chipOn('bl-b')], [[String(o)], [b]], where + ': the chips are selected');
        await noRaw(where); states++;
      }
      eq(rep.length, Math.floor(o / TRIES), 'backfill lab, ' + o + ' calls on ' + b + ': one repair run for each full set of ' + TRIES + ' attempts that the outage uses up');
    }
    // each way to start the repairs again is tried alone: another bad day, another outage, and the button Start again
    const bigsOf = (o, b, p) => {
      const rows = REC.filter(r => r.outage === o && r.bad === b), back = rows.filter(r => r.stage === 'backfill'), rep = rows.filter(r => r.stage !== 'backfill');
      const last = p ? rep[p - 1] : back[back.length - 1], done = last.missing === '', missing = done ? 0 : last.missing.split(',').length;
      const used = back.filter(r => r.day === b)[0].attempts + rep.slice(0, p).reduce((t, r) => t + r.attempts, 0);
      return [[(DAYS.length - missing) + ' of ' + DAYS.length, 'partitions of daily_revenue', done ? 'good' : 'bad'], [String(last.runs), 'runs in the instance', ''], [String(used), 'attempts on ' + MD(b), used > TRIES ? 'warn' : '']];
    };
    const [B0, B1, B2] = CNT.bad_days;
    await pick('bl-o', 3); await pick('bl-b', B0); await press('bl-press');
    eq(await bigs(), bigsOf(3, B0, 1), 'backfill lab: one repair on 3 calls and ' + B0);
    await pick('bl-b', B2);
    eq(await bigs(), bigsOf(3, B2, 0), 'backfill lab: another bad day starts the repairs again');
    await pick('bl-b', B1); await press('bl-press');
    eq(await bigs(), bigsOf(3, B1, 1), 'backfill lab: one repair on 3 calls and ' + B1);
    await pick('bl-o', 5);
    eq(await bigs(), bigsOf(5, B1, 0), 'backfill lab: another outage starts the repairs again');
    await pick('bl-o', 8); await pick('bl-b', B0); await press('bl-press');
    eq(await bigs(), bigsOf(8, B0, 1), 'backfill lab: the first repair of 8 calls');
    eq([await disabled('bl-press'), await disabled('bl-reset')], [false, false], 'backfill lab: after the first repair of 8 calls both buttons are on');
    await press('bl-reset');
    eq(await bigs(), bigsOf(8, B0, 0), 'backfill lab: Start again goes back to the seven runs of the backfill');
    eq([await disabled('bl-press'), await disabled('bl-reset')], [false, true], 'backfill lab: after Start again Repair is on and Start again is off');
    await noRaw('backfill lab after Start again');
    eq(states, REC.filter(r => r.stage !== 'backfill').length + CNT.cases, 'backfill lab: every case was tried with every repair that it needs (' + CNT.cases + ' cases and the repair runs)');
    eq(await pills(), ['recorded', 'computed'], 'backfill lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['dg_lab_backfill.py', CNT.cases + ' cases, ' + CNT.rows + ' runs'], 'backfill lab, the note');
  });

  // ---- lab 3: retries against failed calls ------------------------------------------------------------------------------------------------------------------------------
  await section('retrylab', async () => {
    await open('retrylab');
    const REC = T('pf.lab_retry').map(r => ({ f: r[0], r: r[1], flow: r[2], task: r[3], runs: r[4], states: r[5] }));
    const FAILS = [...new Set(REC.map(x => x.f))], RETR = [...new Set(REC.map(x => x.r))];
    eq([FAILS, RETR, REC.length], [[0, 1, 2, 3, 4], [0, 1, 2, 3], 20], 'retry lab: the recording holds 5 numbers of failed calls and 4 numbers of retries, 20 runs');
    eq(await chipTexts('rt-f'), FAILS.map(k => k + (k === 1 ? ' call' : ' calls')), 'retry lab: the failed calls');
    eq(await chipTexts('rt-r'), RETR.map(k => 'retries=' + k), 'retry lab: the retries');
    eq([await chipOn('rt-f'), await chipOn('rt-r')], [['2'], ['1']], 'retry lab: it opens on 2 failed calls and retries=1');
    sayAll(await bubble(), ['The partner API fails some calls in a row, and the task has some retries', 'Every result is a real flow run: 20 of them'], 'retry lab, the coach');
    let states = 0;
    for (const f of FAILS) for (const r of RETR) {
      await pick('rt-f', f); await pick('rt-r', r);
      const x = REC.filter(y => y.f === f && y.r === r)[0], where = 'retry lab, ' + f + ' failed calls, retries=' + r, good = x.flow === 'Completed', hist = x.states.split(' > ');
      eq(await page.$$eval('.lab .states .st', els => els.map(e => e.textContent)), hist, where + ': the states that Prefect wrote');
      eq(await page.$$eval('.lab .states .st', els => els.map(e => e.className.replace('st', '').trim())), hist, where + ': each state has the style of its name');
      eq(await page.$$eval('.lab .states .arrow', els => els.map(e => e.textContent)), hist.slice(1).map(() => '>'), where + ': one arrow between two states');
      eq(hist.filter(s => s === 'Retrying').length, Math.min(f, r), where + ': one Retrying state for each retry that was used');
      eq(x.runs, Math.min(f, r) + 1, where + ': the runs of the task are the retries that were used, plus 1');
      eq([x.task, x.flow], good ? ['Completed', 'Completed'] : ['Failed', 'Failed'], where + ': the task and the flow end the same way');
      eq(good, f <= r, where + ': the flow completes when the failed calls do not exceed the retries');
      const cells = await page.$$eval('.lab .dcell', els => els.map(e => [e.className.replace('dcell', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
      const want = []; for (let a = 1; a <= r + 1; a++) { const made = a <= x.runs, worked = made && good && a === x.runs; want.push([!made ? 'todo' : worked ? 'ok' : 'fail', 'attempt ' + a + ' ' + (!made ? 'not used' : worked ? 'worked' : 'failed')]); }
      eq(cells, want, where + ': the attempts');
      eq(await bigs(), [[x.task, 'final state of the task', good ? 'good' : 'bad'], [String(x.runs), x.runs === 1 ? 'run of the task' : 'runs of the task', ''], [x.flow, 'state of the flow', good ? 'good' : 'bad']], where + ': the three numbers');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      if (f === 0) { eq(co[0][0], 'tip', where + ': the colour of the explanation'); sayAll(co[0][1], ['The first call worked, so no Retrying state was written', 'A retry that is not used costs nothing'], where); }
      else if (r === 0) { eq(co[0][0], 'warn', where + ': the colour of the explanation'); sayAll(co[0][1], ['With retries=0 the first failure is final: Pending > Running > Failed, one run, and the flow ends Failed'], where); }
      else if (good) { eq(co[0][0], 'tip', where + ': the colour of the explanation'); sayAll(co[0][1], ['The API failed ' + f + (f === 1 ? ' call' : ' calls') + ' and the task allows ' + r + ', so attempt ' + (f + 1) + ' worked', 'The history holds ' + f + ' Retrying ' + (f === 1 ? 'state' : 'states') + ', one for each retry that was used'], where); }
      else { eq(co[0][0], 'warn', where + ': the colour of the explanation'); sayAll(co[0][1], ['The API failed more calls than the task could retry', 'The task made ' + (r + 1) + ' attempts, used all ' + r + (r === 1 ? ' retry' : ' retries') + ' and ended Failed, and so did the flow'], where); }
      eq([await chipOn('rt-f'), await chipOn('rt-r')], [[String(f)], [String(r)]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 20, 'retry lab: all 20 states were tried');
    eq(await pills(), ['recorded', 'computed'], 'retry lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['pf_lab_retry.py', 'Prefect ' + R.meta.prefect, '20 runs', 'The delay between attempts was 0 seconds'], 'retry lab, the note');
  });

  // ---- lab 4: seven flows, one failing task ---------------------------------------------------------------------------------------------------------------------------
  await section('swallowlab', async () => {
    await open('swallowlab');
    const REC = T('pf.swallow').map(r => ({ flow: r[0], flowState: r[1], taskState: r[2] })), N = REC.length;
    const CODE = R.files['pf_swallow.py'].split('\n\n\n'), SNIP = {};
    REC.forEach(r => { SNIP[r.flow] = CODE.filter(b => b.startsWith("@flow(flow_run_name='" + r.flow + "')"))[0].replace(/\n+$/, ''); });
    eq(N, 7, 'swallow lab: the recording holds seven flows');
    eq(REC.map(r => r.flow), ['call-and-let-it-raise', 'call-in-try-except', 'submit-and-forget', 'submit-and-wait', 'submit-and-read-result', 'return-the-state', 'return-its-name'], 'swallow lab: the seven flows');
    ok(REC.every(r => r.taskState === 'Failed'), 'swallow lab: the task run of every flow ended Failed');
    const COMPLETED = REC.filter(r => r.flowState === 'Completed').length;
    // one phrase of the reason that the page gives for each flow (the reasons come from the documentation of Prefect, so the test holds them as text)
    const WHY_KEY = { 'call-and-let-it-raise': 'nothing caught the error, so the flow raised it too', 'call-in-try-except': 'The except block caught the error and returned None',
      'submit-and-forget': 'Nothing reads its result, so the flow never sees the error', 'submit-and-wait': 'wait() waits for the final state and does not raise',
      'submit-and-read-result': 'result() raises the error of the task', 'return-the-state': 'a state that a flow returns becomes the state of the flow', 'return-its-name': 'A text is only a value' };
    eq(Object.keys(WHY_KEY), REC.map(r => r.flow), 'swallow lab: a reason for each of the seven flows');
    eq(COMPLETED, 4, 'swallow lab: four flows ended Completed although their task failed');
    const judged = async (picks, where) => {
      // picks: for each flow the state that the learner says, or null
      const right = REC.filter((r, k) => picks[k] === r.flowState).length, done = picks.filter(Boolean).length;
      eq(await bigs(), [[done + ' of ' + N, 'flows judged', ''], [String(right), 'guessed right', done && right === done ? 'good' : '']], where + ': the two numbers');
      eq(await page.$$eval('.swc h4', els => els.map(e => e.textContent)), REC.map((r, k) => (k + 1) + '. ' + r.flow), where + ': the title of each card');
      eq(await page.$$eval('.swc pre', els => els.map(e => e.innerText.trim())), REC.map(r => SNIP[r.flow]), where + ': the code on each card is the code of pf_swallow.py that ran');
      const res = await page.$$eval('.swc', els => els.map(e => { const s = e.querySelector('.sw-res'); return s ? [s.className.replace('sw-res', '').trim(), s.innerText.replace(/\s+/g, ' ').trim(), s.querySelector('span').innerText.replace(/\s+/g, ' ').trim()] : null; }));
      REC.forEach((r, k) => {
        if (!picks[k]) { eq(res[k], null, where + ': ' + r.flow + ' has no answer yet'); return; }
        const g = picks[k], good = g === r.flowState;
        eq(res[k] && res[k][0], good ? 'good' : 'bad', where + ': ' + r.flow + ' is marked right or wrong');
        sayAll(res[k] ? res[k][1] : '', [(good ? 'Right. ' : 'Not quite. ') + 'You said ' + g + '. The flow ended ' + r.flowState + ', and its task run ended ' + r.taskState], where + ', ' + r.flow);
        // the reason: the sentence that belongs to this flow, and no claim about the other state
        const why = res[k] ? res[k][2] : '';
        sayAll(why, [WHY_KEY[r.flow]], where + ', the reason of ' + r.flow);
        ok(!(r.flowState === 'Failed' ? /ended Completed|ends Completed/ : /ended Failed|ends Failed/).test(why), where + ', the reason of ' + r.flow + ' does not say that the flow ended in the other state: ' + why);
      });
      const co = await callouts();
      if (done === N) {
        eq(co.length, 1, where + ': one explanation'); eq(co[0][0], 'warn', where + ': the colour of the explanation');
        sayAll(co[0][1], ['In all ' + N + ' flows the task run ended Failed', 'Only ' + (N - COMPLETED) + ' flows ended Failed', COMPLETED + ' ended Completed', 'shows ' + COMPLETED + ' green runs for a day that has no data'], where);
      } else eq(co.length, 0, where + ': no explanation before all seven flows are judged');
      eq(await disabled('sw-reset'), done === 0, where + ': Start again is on or off');
      await noRaw(where);
    };
    sayAll(await bubble(), ['The task fetch fails on every call, and it has no retries', 'Seven flows call it in seven ways'], 'swallow lab, the coach');
    await judged(REC.map(() => null), 'swallow lab, no answers');
    eq(await chipValues('sw-g'), REC.flatMap((r, k) => [k + ':Completed', k + ':Failed']), 'swallow lab: two buttons for each flow');
    // everything right, one flow at a time
    const picks = REC.map(() => null);
    for (let k = 0; k < N; k++) { await pick('sw-g', k + ':' + REC[k].flowState); picks[k] = REC[k].flowState; await judged(picks, 'swallow lab, ' + (k + 1) + ' right'); }
    await press('sw-reset'); await judged(REC.map(() => null), 'swallow lab, after Start again');
    // everything wrong
    const wrong = REC.map(r => r.flowState === 'Completed' ? 'Failed' : 'Completed'), now = REC.map(() => null);
    for (let k = 0; k < N; k++) { await pick('sw-g', k + ':' + wrong[k]); now[k] = wrong[k]; await judged(now, 'swallow lab, ' + (k + 1) + ' wrong'); }
    await press('sw-reset');
    // the four flows that hid the failure, guessed Failed, and the rest right
    const mixed = REC.map((r, k) => k % 2 ? r.flowState : wrong[k]);
    await pick('sw-g', '0:' + mixed[0]); await pick('sw-g', '1:' + mixed[1]); await judged(mixed.map((g, k) => k < 2 ? g : null), 'swallow lab, two answers, one wrong');
    await press('sw-reset');
    eq(await pills(), ['recorded', 'documentation'], 'swallow lab: the note says which part is recorded and which is documentation');
    sayAll(await noteText(), ['pf_swallow.py', 'seven flow runs with Prefect ' + R.meta.prefect, 'The reasons come from the documentation of Prefect'], 'swallow lab, the note');
  });

  ok(errs.length === 0, 'no page error and no console error: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail ? ('e2e_labs: ' + fail + ' FAILED, ' + pass + ' passed') : ('e2e_labs: all ' + pass + ' checks passed'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
