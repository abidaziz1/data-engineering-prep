// End-to-end test of the 8 labs of the table formats course, in a real browser.
// It opens table-formats/index.html, clicks every chip and every version cell of every lab, and compares what the page shows with the recording in table-formats/js/real.js: the big numbers,
// their labels and colours, every file box and its verdict, every table cell, the commits of the log, the colour and the text of each explanation, the error messages, and the pills of the note.
// This file reads the recording as plain data and shares no code with table-formats/js/widgets.js, so a lab that picks the wrong column, the wrong colour or a stale label fails here.
// The recording itself is checked by table-formats/verify/verify_tf.py, which works the numbers out again from the files that the programs wrote.
// No state may show an HTML tag, a backtick, an asterisk, "undefined" or "NaN" as text.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node table-formats/verify/e2e_labs.js [folderlab pointerlab replaylab rowlab evolvelab healthlab eraselab racelab]     (no name: all eight)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const ONLY = process.argv.slice(2);

global.window = global; global.LAB = {};
(0, eval)(fs.readFileSync(path.join(root, 'table-formats', 'js', 'real.js'), 'utf8'));
const R = global.LAB.real;
const T = k => R.tables[k].rows, C = k => R.counts[k];

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));
const n = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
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
  await page.addInitScript(() => { try { localStorage.setItem('dep.table-formats.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/table-formats/index.html'); await page.waitForTimeout(300);

  const sceneOf = kind => page.evaluate(k => { let f = null; LAB.chapters.forEach(c => c.scenes.forEach(s => { if (s.type === 'widget' && s.kind === k) f = s.id; })); return f; }, kind);
  const open = async kind => { const id = await sceneOf(kind); ok(!!id, 'the course has a lab of kind ' + kind); await page.evaluate(k => { location.hash = k + ':0'; }, id); await page.waitForTimeout(150); };
  const pick = async (act, v) => { await page.click('[data-act="' + act + '"][data-v="' + v + '"]'); await page.waitForTimeout(8); };
  const bigs = () => page.$$eval('.lab .big', els => els.map(e => [e.querySelector('b').textContent, e.querySelector('span').textContent, [...e.classList].filter(c => c !== 'big' && c !== 'long' && c !== 'mid').join(' ')]));
  const chipOn = act => page.$$eval('[data-act="' + act + '"].on', els => els.map(e => e.getAttribute('data-v')));
  const chipTexts = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.innerText.trim()));
  const chipValues = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.getAttribute('data-v')));
  const callouts = () => page.$$eval('.lab .callout', els => els.map(e => [e.className.replace('callout', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
  const pres = () => page.$$eval('.lab .lab-pre', els => els.map(e => e.innerText.trim()));
  const tables = () => page.$$eval('.lab .tbl', ts => ts.map(t => [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(td => td.innerText.trim()))));
  const heads = () => page.$$eval('.lab .tbl', ts => ts.map(t => [...t.querySelectorAll('thead th')].map(th => th.innerText.trim())));
  const rowCls = () => page.$$eval('.lab .tbl tbody tr', rs => rs.map(r => r.className.trim()));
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

  // ---- lab 1: what goes wrong in a plain folder ---------------------------------------------------------------------------------------------------------------------
  await section('folderlab', async () => {
    await open('folderlab');
    const P = C('plain'), HALF = ['after file 1', 'after file 2', 'after file 3'];
    const SC = [['half', 'A reader arrives while the job writes'], ['inplace', 'Fix one row by rewriting the file'], ['beside', 'Fix one row by writing a new file first'],
      ['rename', 'A column is renamed in the new files'], ['writers', 'Two jobs write the same day']];
    eq(await chipTexts('fl-sc'), SC.map(s => s[1]), 'folder lab: the five problems');
    eq(await chipOn('fl-sc'), ['half'], 'folder lab: it opens on the reader that arrives while the job writes');
    eq(await chipTexts('fl-m'), HALF, 'folder lab: the three moments');
    sayAll(await bubble(), ['A folder of Parquet files has no rules', 'Every result is what DuckDB printed'], 'folder lab, the coach');
    let states = 0;
    for (const [key] of SC) {
      for (const m of key === 'half' ? [0, 1, 2] : [null]) {
        await pick('fl-sc', key); if (m !== null) await pick('fl-m', HALF[m]);
        const where = 'folder lab, ' + key + (m !== null ? ', ' + HALF[m] : '');
        const co = await callouts(), pr = await pres();
        eq(co.length, 1, where + ': one explanation'); eq(co[0][0], 'tip', where + ': the colour of the explanation');
        if (key === 'half') {
          const seen = P.half[m], done = P.half_done;
          eq(await bigs(), [[n(seen), 'rows that the reader counts', ''], [n(done), 'rows when the job is done', 'good'], [n(done - seen), 'rows that are missing', m === 2 ? 'good' : 'bad']], where + ': the three numbers, their labels and their colours');
          sayAll(co[0][1], ['The job writes one file for each day, ' + n(P.per_day) + ' rows each', 'gets ' + n(P.half[0]) + ', ' + n(P.half[1]) + ' or ' + n(P.half[2])], where);
          eq(pr, [], where + ': no error message');
          eq(await chipOn('fl-m'), [HALF[m]], where + ': the moment is selected');
        } else if (key === 'inplace') {
          eq(await bigs(), [['fails', 'a reader that arrives halfway', 'bad'], [n(P.in_place_after), 'rows for day 1 after the write', 'good']], where + ': the two numbers');
          eq(pr, [P.in_place_error.split("'lake/orders_plain/").join("'")], where + ': the error message of DuckDB, without the name of the scratch folder');
          sayAll(co[0][1], ['Writing over the file takes time', 'a file with no end'], where);
        } else if (key === 'beside') {
          eq(await bigs(), [[n(P.beside_between), 'rows that a reader counts for day 1, between the new file and the delete', 'bad'], [n(P.per_day), 'rows that day 1 has', 'good'], [n(P.beside_after), 'rows after the old file is gone', 'good']], where + ': the three numbers');
          sayAll(co[0][1], ['it still shows ' + n(P.beside_between) + ' rows for a day with ' + n(P.per_day)], where);
        } else if (key === 'rename') {
          eq(await bigs(), [['fails', 'a plain read of the folder', 'bad'], [n(P.rename_sum), 'the sum of total_cents with union_by_name', 'warn'], [n(P.rename_real), 'the real total', 'good']], where + ': the three numbers');
          eq(pr, [P.rename_error.split('"lake/orders_plain/').join('"')], where + ': the error message of DuckDB, without the name of the scratch folder');
          sayAll(co[0][1], ['it gives ' + n(P.rename_sum) + ' where the right answer is ' + n(P.rename_real), 'nobody gets an error'], where);
        } else {
          eq(await bigs(), [[n(P.writers_each), 'rows that each job wrote', ''], [n(P.writers_rows), 'rows that the folder holds for the day', 'bad'], ['none', 'errors that either job saw', 'warn']], where + ': the three numbers');
          sayAll(co[0][1], ['Both jobs wrote a file named part-0.parquet', 'Half of the day is gone'], where);
        }
        eq(await chipOn('fl-sc'), [key], where + ': the problem is selected');
        await noRaw(where); states++;
      }
    }
    eq(states, 7, 'folder lab: all 7 states were tried');
    eq(await pills(), ['recorded', 'documentation'], 'folder lab: the note says which part is recorded and which is documentation');
    sayAll(await noteText(), ['plain_folder.py', 'A table format adds a commit that lists all the files of a change at once'], 'folder lab, the note');
  });

  // ---- lab 2: which files does a filter open? -------------------------------------------------------------------------------------------------------------------------
  await section('pointerlab', async () => {
    await open('pointerlab');
    const B = T('ice_tour.bounds'), M = T('ice_tour.manifests');              // day, order min and max, customer min and max, store min and max, time min and max
    const FILTERS = [
      ['ordered_at on 2026-03-02', b => b[8] >= '2026-03-02 00:00' && b[7] < '2026-03-03 00:00', b => 'ordered_at from ' + b[7] + ' to ' + b[8]],
      ['order_id = 75', b => b[1] <= 75 && 75 <= b[2], b => 'order_id from ' + b[1] + ' to ' + b[2]],
      ['order_id between 40 and 60', b => b[1] <= 60 && 40 <= b[2], b => 'order_id from ' + b[1] + ' to ' + b[2]],
      ['customer_id = 7', b => b[3] <= 7 && 7 <= b[4], b => 'customer_id from ' + b[3] + ' to ' + b[4]],
      ['store_id = 3', b => b[5] <= 3 && 3 <= b[6], b => 'store_id from ' + b[5] + ' to ' + b[6]]];
    eq(await chipTexts('pl-fmt'), ['Iceberg', 'Delta Lake'], 'pointer lab: the two formats');
    eq(await chipTexts('pl-f'), FILTERS.map(f => f[0]), 'pointer lab: the five filters');
    eq([await chipOn('pl-fmt'), await chipOn('pl-f')], [['iceberg'], ['1']], 'pointer lab: it opens on Iceberg and order_id = 75');
    sayAll(await bubble(), ['The three files of the Brewline orders have a smallest and a largest value for every column', 'Pick a filter and see what it saves'], 'pointer lab, the coach');
    let states = 0;
    for (const fmt of ['iceberg', 'delta']) for (let fi = 0; fi < FILTERS.length; fi++) {
      await pick('pl-fmt', fmt); await pick('pl-f', fi);
      const [name, test, why] = FILTERS[fi], where = 'pointer lab, ' + fmt + ', ' + name;
      const hits = B.map(test), k = hits.filter(Boolean).length, total = B.length;
      const rec = T(fmt === 'iceberg' ? 'ice_tour.plan' : 'delta_tour.plan').find(r => r[0] === name);
      if (rec) eq([k, total], [rec[1], rec[2]], where + ': the files that this file works out from the bounds are the files that the program printed');
      const boxes = await page.$$eval('.lab .fbox', els => els.map(e => [e.className.replace('fbox', '').trim(), e.querySelector('b').textContent, [...e.querySelectorAll('small')].map(s => s.textContent), e.querySelector('.verdict').textContent]));
      eq(boxes, B.map((b, ix) => [hits[ix] ? 'open' : 'skip', 'day ' + b[0], ['50 rows', why(b)], hits[ix] ? 'open' : 'skip']), where + ': the three files, their ranges and their verdicts');
      const day2 = M.filter(m => m[4] <= '2026-03-02' && m[5] >= '2026-03-02').length, manifests = name === 'ordered_at on 2026-03-02' ? day2 : M.length;
      eq(await bigs(), [[k + ' of ' + total, 'data files opened', k === total ? 'bad' : 'good'], [n(k * 50) + ' of ' + n(total * 50), 'rows read', ''],
        fmt === 'iceberg' ? [manifests + ' of ' + M.length, 'manifests opened', ''] : [String(total), 'log files that the reader opens, one for each commit', '']], where + ': the three numbers, their labels and their colours');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], k === total ? 'warn' : 'tip', where + ': the colour of the explanation');
      if (k === total) sayAll(co[0][1], ['range that fits the filter, so the reader opens all ' + total, 'help only when the files hold different ranges'], where);
      else sayAll(co[0][1], ['The reader opens ' + k + ' of ' + total + ' files and never touches the others', 'before it opens a Parquet file'], where);
      eq(await pills(), (rec ? ['recorded'] : []).concat(!rec || fmt === 'iceberg' ? ['computed'] : []), where + ': the pills of the note');
      const note = await noteText();
      if (rec) sayAll(note, ['The plan of this filter on this table is ' + rec[1] + ' of ' + rec[2] + ' files', fmt === 'iceberg' ? 'iceberg_tour.py' : 'delta_tour.py'], where + ', the note');
      else sayAll(note, ['This filter was not part of the recording'], where + ', the note');
      eq([await chipOn('pl-fmt'), await chipOn('pl-f')], [[fmt], [String(fi)]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 10, 'pointer lab: all 10 states were tried');
  });

  // ---- lab 3: replay the Delta log ------------------------------------------------------------------------------------------------------------------------------------
  await section('replaylab', async () => {
    await open('replaylab');
    const V = T('replay.versions'), F = {}; T('replay.files').forEach(r => { F[r[0]] = r; });                      // label, path, day, records, order min and max
    const RC = C('replay'), CP = RC.checkpoint;
    eq(V.length, RC.versions, 'replay lab: the recording holds the ten versions');
    eq(await chipTexts('rp-cp'), ['Replay from the first commit', 'Start from the checkpoint of version ' + CP], 'replay lab: the two ways to read');
    eq(await chipValues('rp-v'), V.map(r => String(r[0])), 'replay lab: one cell for each version');
    eq([await chipOn('rp-cp')], [['off']], 'replay lab: it opens with the checkpoint off');
    sayAll(await bubble(), ['A Delta table is its log', 'The checkpoint saves the reader from replaying the old commits'], 'replay lab, the coach');
    let states = 0;
    for (const cp of [false, true]) for (const row of V) {
      const [v, op, adds, rem, live, rows] = row;
      await pick('rp-cp', cp ? 'on' : 'off'); await pick('rp-v', v);
      const useCp = cp && v >= CP, read = useCp ? v - CP : v + 1, where = 'replay lab, version ' + v + ', checkpoint ' + (cp ? 'on' : 'off');
      const cells = await page.$$eval('.lab .vcell', els => els.map(e => [e.getAttribute('data-v'), e.className.replace('vcell', '').trim().split(/\s+/).sort(), e.querySelector('small').textContent]));
      eq(cells, V.map(x => [String(x[0]), [x[0] > v ? 'skip' : useCp && x[0] === CP ? 'cp' : useCp && x[0] < CP ? 'skip' : 'read'].concat(x[0] === v ? ['on'] : []).sort(), x[1]]), where + ': the cells of the strip: which commits the reader reads, skips or replaces by the checkpoint');
      const acts = await page.$$eval('.lab .acts li', els => els.map(e => [e.className.trim(), e.textContent.trim()]));
      const wantActs = adds.map(l => ['add', 'add ' + l + ' | ' + F[l][2] + ' | ' + F[l][3] + ' records | order_id from ' + F[l][4] + ' to ' + F[l][5]])
        .concat(rem.map(l => ['rem', 'remove ' + l + ' | ' + F[l][2] + ' | ' + F[l][3] + ' records']));
      eq(acts, wantActs.length ? wantActs : [['', 'no action']], where + ': the actions of the commit');
      eq(await page.$eval('.lab h4.lab-h', e => e.textContent), 'Commit ' + v + ' (' + op + ')', where + ': the title of the commit');
      const boxes = await page.$$eval('.lab .fbox.live', els => els.map(e => [e.querySelector('b').textContent, ...[...e.querySelectorAll('small')].map(s => s.textContent)]));
      eq(boxes, live.map(l => [l, F[l][2], F[l][3] + ' records']), where + ': the live files');
      eq(live.reduce((s, l) => s + F[l][3], 0), rows, where + ': the records of the live files add up to the rows of the version');
      eq(await bigs(), [[String(live.length), 'live files', ''], [n(rows), 'rows, from the statistics', ''], [(useCp ? '1 checkpoint + ' : '') + many(read, 'commit', 'commits'), 'files that a reader opens', useCp ? 'good' : read > 6 ? 'warn' : '']], where + ': the three numbers, their labels and their colours');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation'); eq(co[0][0], 'tip', where + ': the colour of the explanation');
      if (useCp) sayAll(co[0][1], ['The checkpoint of version ' + CP + ' holds the whole state at that point: ' + RC.checkpoint_adds + ' add actions', 'then only the commits after it'], where);
      else if (v >= CP) sayAll(co[0][1], ['Without the checkpoint the reader opens ' + (v + 1) + ' commit files'], where);
      else sayAll(co[0][1], ['This version is before the checkpoint, so every reader replays from the first commit'], where);
      eq([await chipOn('rp-cp'), await chipOn('rp-v')], [[cp ? 'on' : 'off'], [String(v)]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 20, 'replay lab: all 20 states were tried');
    eq(await pills(), ['recorded', 'computed'], 'replay lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['replay_log.py', 'all ' + RC.compared + ' versions', RC.differences + ' differences'], 'replay lab, the note');
  });

  // ---- lab 4: change rows --------------------------------------------------------------------------------------------------------------------------------------------------
  await section('rowlab', async () => {
    await open('rowlab');
    const I = C('ice_rows'), D = C('delta_rows');
    const OPS = [['delete', 'Delete order 5'], ['update', 'Set 9 orders to SHIPPED'], ['merge', 'Merge 15 rows: 9 known, 6 new'], ['dropday', 'Drop one whole day']];
    eq(await chipTexts('rw-fmt'), ['Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'], 'row lab: the two formats');
    eq(await chipTexts('rw-op'), OPS.map(o => o[1]), 'row lab: the four changes');
    eq([await chipOn('rw-fmt'), await chipOn('rw-op')], [['delta'], ['delete']], 'row lab: it opens on Delta Lake and the delete of order 5');
    sayAll(await bubble(), ['A change to rows is a commit that swaps files', 'how many versions or snapshots it made'], 'row lab, the coach');
    const WANT = {
      iceberg: {
        delete: ['1 snapshot (' + I.delete.operation + ')', I.delete.files_deleted, I.delete.files_added, I.delete.rows, ['The old file held ' + I.delete.records_deleted + ' records and the new file holds ' + I.delete.records_added, 'The new snapshot lists ' + I.delete.manifests + ' manifests']],
        update: null,
        merge: [I.upsert.snapshots + ' snapshots in ' + many(I.upsert.commits, 'commit', 'commits') + ' (' + I.upsert.operations.join(', ') + ')', 'see the log', 'see the log', I.upsert.rows, ['One call of upsert updated ' + I.upsert.updated + ' rows and inserted ' + I.upsert.inserted]],
        dropday: ['1 snapshot (' + I.drop_day.operation + ')', I.drop_day.files_deleted, I.drop_day.files_added, I.drop_day.rows, ['The whole file of the day is dropped from the list: ' + I.drop_day.records_deleted + ' records, and no file is written']]
      },
      delta: {
        delete: ['1 version (DELETE, version ' + D.delete.version + ')', D.delete.removes, D.delete.adds, D.delete.rows, ['The new file holds ' + D.delete.copied + ' copied rows', 'The deleted row count is ' + D.delete.deleted]],
        update: ['1 version (UPDATE, version ' + D.update.version + ')', 1, 1, D.delete.rows, ['The command changed ' + D.update.updated + ' rows and copied ' + D.update.copied + ' rows that it did not change, into one new file']],
        merge: ['1 version (' + D.merge.operation + ')', 'see the log', 'see the log', D.merge.rows, ['One merge updated ' + D.merge.updated + ' rows and inserted ' + D.merge.inserted + ', in ' + many(D.merge.versions, 'version', 'versions')]],
        dropday: ['1 version (DELETE, version ' + D.drop_day.version + ')', D.drop_day.removes, D.drop_day.adds, D.drop_day.rows, ['The commit removes the file of the day from the table', 'The file stays on disk, so an old version can still read it']]
      }
    };
    let states = 0;
    for (const fmt of ['iceberg', 'delta']) for (const [op] of OPS) {
      await pick('rw-fmt', fmt); await pick('rw-op', op);
      const w = WANT[fmt][op], where = 'row lab, ' + fmt + ', ' + op, co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      if (w === null) {
        eq(await bigs(), [], where + ': no numbers for a change that did not run');
        eq(co[0][0], 'warn', where + ': the colour of the explanation');
        sayAll(co[0][1], ['Not recorded', 'PyIceberg 0.12 has no update call that rewrites rows by a condition', 'Apache Spark has UPDATE for Iceberg tables (documentation)'], where);
      } else {
        const [made, removed, added, rows, say] = w;
        eq(await bigs(), [[made, 'what the commit made', ''], [String(removed), 'data files removed from the list', ''], [String(added), 'data files added to the list', ''], [n(rows), 'rows in the table now', 'good']], where + ': the four numbers, their labels and their colours');
        eq(co[0][0], 'tip', where + ': the colour of the explanation');
        sayAll(co[0][1], say, where);
      }
      eq(await pills(), ['recorded', 'documentation'], where + ': the pills of the note');
      sayAll(await noteText(), [fmt === 'iceberg' ? 'iceberg_rows.py' : 'delta_rows.py', 'copy on write only'], where + ', the note');
      eq([await chipOn('rw-fmt'), await chipOn('rw-op')], [[fmt], [op]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 8, 'row lab: all 8 states were tried');
  });

  // ---- lab 5: change the schema -----------------------------------------------------------------------------------------------------------------------------------------
  await section('evolvelab', async () => {
    await open('evolvelab');
    const E = C('ice_evolve'), DE = C('delta_evolve'), PL = C('plain'), COLS = {}; T('ice_evolve.columns').forEach(r => { COLS[r[0]] = r[1].split(', ').map(x => { const i = x.indexOf(' '); return [x.slice(0, i), x.slice(i + 1)]; }); });
    const CH = [['add column', 'Add a column', 'start'], ['rename', 'Rename a column', 'add column'], ['drop and add', 'Drop a column and add one with the same name', 'rename']];
    eq(await chipTexts('ev-fmt'), ['Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'], 'evolve lab: the two formats');
    eq(await chipTexts('ev-ch'), CH.map(c => c[1]), 'evolve lab: the three changes');
    eq([await chipOn('ev-fmt'), await chipOn('ev-ch')], [['iceberg'], ['rename']], 'evolve lab: it opens on Iceberg and the rename');
    sayAll(await bubble(), ['A column in an Iceberg table is a number', 'what a reader found in the old files'], 'evolve lab, the coach');
    let states = 0;
    for (const fmt of ['iceberg', 'delta']) for (const [ch, , prev] of CH) {
      await pick('ev-fmt', fmt); await pick('ev-ch', ch);
      const where = 'evolve lab, ' + fmt + ', ' + ch, co = await callouts();
      if (fmt === 'iceberg') {
        const before = COLS[prev], after = COLS[ch];
        eq(await tables(), [before, after], where + ': the columns before and after, by id');
        eq(await heads(), [['id', 'name'], ['id', 'name']], where + ': the headings of the two tables');
        eq((await rowCls()).slice(before.length), after.map(a => before.some(b => b[0] === a[0] && b[1] === a[1]) ? '' : 'new'), where + ': the new or changed columns are marked');
        const rows = ch === 'add column' ? [[n(E.add.rows), 'rows read', ''], [n(E.add.nulls), 'rows where the new column is null', ''], [String(E.add.files), 'data files, the same files', 'good']]
          : ch === 'rename' ? [[n(E.rename.sum), 'the sum of amount_cents over the old files', 'good'], [E.rename.same_files ? 'same' : 'rewritten', 'the data files', ''], [E.rename.old_file_name, 'id 6 in the file of day 1', '']]
            : [[String(E.drop_add.filled), 'rows of ' + n(E.drop_add.rows) + ' where the new column holds a value', 'bad'], ['id 8', 'the id of the new column, not 7', ''], ['gone', 'the old values of the dropped column', '']];
        eq(await bigs(), rows, where + ': the three numbers, their labels and their colours');
        eq(co.length, ch === 'rename' ? 2 : 1, where + ': the explanations');
        eq(co[0][0], 'tip', where + ': the colour of the explanation');
        if (ch === 'add column') sayAll(co[0][1], ['the reader returns null for every old row', 'Nothing was rewritten'], where);
        if (ch === 'rename') {
          sayAll(co[0][1], ['The schema now says that id 6 is ' + E.rename.schema_name, 'still calls id 6 ' + E.rename.old_file_name, 'a file written later calls it ' + E.append.new_file_name, 'no file is rewritten'], where);
          eq(co[1][0], 'warn', where + ': the colour of the comparison with the plain folder');
          sayAll(co[1][1], ['the same kind of rename gave ' + n(PL.rename_sum) + ' with union_by_name where the real total was ' + n(PL.rename_real), 'with no error'], where);
        }
        if (ch === 'drop and add') sayAll(co[0][1], ['A new column gets a new id', 'under id 7', 'The values do not come back'], where);
        // the ids of the table and the numbers of the callouts come from the same recording
        eq(after.filter(c => c[1] === (ch === 'add column' ? 'channel' : ch === 'rename' ? 'amount_cents' : 'channel')).map(c => c[0]), [ch === 'add column' ? '7' : ch === 'rename' ? '6' : '8'], where + ': the id of the changed column');
        eq(await pills(), ['recorded'], where + ': the pills of the note');
        sayAll(await noteText(), ['iceberg_evolve.py'], where + ', the note');
      } else if (ch === 'add column') {
        eq(await tables(), [], where + ': no table');
        eq(await bigs(), [['version ' + DE.merge_schema.version, 'the commit: ' + DE.merge_schema.actions, ''], [n(DE.merge_schema.nulls), 'rows where the new column is null', ''], [n(DE.merge_schema.filled), 'rows where it holds a value', '']], where + ': the three numbers');
        eq(co.length, 1, where + ': one explanation'); eq(co[0][0], 'tip', where + ': the colour of the explanation');
        sayAll(co[0][1], ['schema_mode="merge"', 'a metaData action with the new schema and an add action for the new file', 'The 3 old files stay live and are not touched'], where);
        eq(await pills(), ['recorded'], where + ': the pills of the note');
        sayAll(await noteText(), ['delta_evolve.py'], where + ', the note');
      } else {
        eq(await bigs(), [], where + ': no numbers for a change that did not run');
        eq(co.length, 1, where + ': one explanation'); eq(co[0][0], 'warn', where + ': the colour of the explanation');
        sayAll(co[0][1], ['Not recorded', 'delta-rs 1.7 has no call that renames or drops a column', 'column mapping', '(documentation)'], where);
        sayAll(await noteText(), ['delta_evolve.py'], where + ', the note');
      }
      eq([await chipOn('ev-fmt'), await chipOn('ev-ch')], [[fmt], [ch]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 6, 'evolve lab: all 6 states were tried');
  });

  // ---- lab 6: the life of a table with many small writes -----------------------------------------------------------------------------------------------------------
  await section('healthlab', async () => {
    await open('healthlab');
    const I = C('ice_health'), D = C('delta_health');
    const STAGES = { iceberg: [['stream', '60 small appends'], ['rewrite', 'After the rewrite'], ['expire', 'After expiring snapshots'], ['cleanup', 'After deleting orphans']], delta: [['stream', '60 small appends'], ['compact', 'After OPTIMIZE'], ['vacuum', 'After VACUUM']] };
    // listed, on disk, opened by the one day query, history, time travel, and what the explanation says
    const WANT = {
      iceberg: {
        stream: [I.stream.files, I.stream.disk['data files'], I.stream.opens + ' of ' + I.stream.files, I.stream.snapshots + ' snapshots', 'works', ['Every append added one file, one manifest and one manifest list', 'A file holds ' + I.stream.rows_per_file + ' rows', 'the files hold ' + n(I.stream.bytes) + ' bytes']],
        rewrite: [I.rewrite.files, I.rewrite.disk['data files'], I.rewrite.opens + ' of ' + I.rewrite.files, I.rewrite.snapshots + ' snapshots', 'works', ['two snapshots in one commit: ' + I.rewrite.last_two.join(' and '), 'The ' + I.stream.files + ' small files are still on disk', 'still found ' + I.rewrite.time_travel + ' rows']],
        expire: [I.rewrite.files, I.expire.disk['data files'], I.expire.opens + ' of ' + I.expire.of, I.expire.left + ' snapshot', 'fails', ['It deleted no file', I.expire.unlisted + ' files on disk are listed by no snapshot', I.expire.unlisted_data + ' of them data files']],
        cleanup: [I.rewrite.files, I.cleanup.disk['data files'], I.cleanup.opens + ' of ' + I.cleanup.of, I.expire.left + ' snapshot', 'fails', [I.cleanup.disk['data files'] + ' data files, ' + I.cleanup.disk.manifests + ' manifest and ' + I.cleanup.disk['manifest lists'] + ' manifest list remain', 'The ' + I.cleanup.disk['metadata files'] + ' older metadata files stay']]
      },
      delta: {
        stream: [D.stream.files, D.stream.disk['data files'], D.stream.opens + ' of ' + D.stream.files, D.stream.versions + ' versions', 'works', ['Every append added one data file and one log file', 'A file holds ' + D.stream.rows_per_file + ' rows', 'the files hold ' + n(D.stream.bytes) + ' bytes']],
        compact: [D.compact.live, D.compact.disk['data files'], D.compact.opens + ' of ' + D.compact.live, (D.compact.version + 1) + ' versions', 'works', ['OPTIMIZE removed ' + D.compact.removed + ' files and added ' + D.compact.added + ' in version ' + D.compact.version, 'A read of version ' + D.compact.time_travel_version + ' still found ' + D.compact.time_travel + ' rows']],
        vacuum: [D.compact.live, D.vacuum.disk['data files'], D.vacuum.opens + ' of ' + D.compact.live, D.vacuum.disk['log files'] + ' versions', 'fails', ['VACUUM deleted ' + D.vacuum.deleted + ' files', 'gains ' + D.vacuum.commits.join(' and '), 'Time travel to version ' + D.vacuum.time_travel_version + ' fails with ' + D.vacuum.time_travel_error]]
      }
    };
    eq(await chipTexts('hl-fmt'), ['Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'], 'health lab: the two formats');
    eq(await chipTexts('hl-k'), STAGES.iceberg.map(s => s[1]), 'health lab: the four stages of the Iceberg table');
    eq([await chipOn('hl-fmt'), await chipOn('hl-k')], [['iceberg'], ['stream']], 'health lab: it opens on Iceberg and the 60 small appends');
    sayAll(await bubble(), ['A table that gets one tiny write at a time grows files and versions', 'the files that one day query opens'], 'health lab, the coach');
    let states = 0;
    for (const fmt of ['iceberg', 'delta']) {
      await pick('hl-fmt', fmt);
      eq(await chipTexts('hl-k'), STAGES[fmt].map(s => s[1]), 'health lab, ' + fmt + ': the stages');
      for (const [k] of STAGES[fmt]) {
        await pick('hl-k', k);
        const [listed, disk, opens, history, travel, say] = WANT[fmt][k], where = 'health lab, ' + fmt + ', ' + k;
        eq(await bigs(), [[String(listed), 'data files that the table lists', ''], [String(disk), 'data files on disk', disk > listed ? 'warn' : 'good'], [opens, 'files that a one day query opens', listed > 10 ? 'bad' : 'good'],
          [history, 'in the history', ''], [travel, 'time travel to an old version', travel === 'works' ? '' : 'warn']], where + ': the five numbers, their labels and their colours');
        const co = await callouts();
        eq(co.length, 1, where + ': one explanation'); eq(co[0][0], 'tip', where + ': the colour of the explanation');
        sayAll(co[0][1], say, where);
        eq(await pills(), fmt === 'iceberg' ? ['recorded', 'computed', 'documentation'] : ['recorded', 'computed'], where + ': the pills of the note');
        sayAll(await noteText(), [fmt === 'iceberg' ? 'iceberg_health.py' : 'delta_health.py', 'the programs counted the files on disk with plain Python', fmt === 'iceberg' ? 'rewrite_data_files (documentation)' : 'after the compaction, and failed after the vacuum'], where + ', the note');
        eq([await chipOn('hl-fmt'), await chipOn('hl-k')], [[fmt], [k]], where + ': the chips are selected');
        await noRaw(where); states++;
      }
    }
    eq(states, 7, 'health lab: all 7 states were tried');
    // a format that has no such stage falls back to the first one
    await pick('hl-fmt', 'iceberg'); await pick('hl-k', 'cleanup'); await pick('hl-fmt', 'delta');
    eq(await chipOn('hl-k'), ['stream'], 'health lab: from the last Iceberg stage to Delta Lake the lab goes back to the first stage');
  });

  // ---- lab 7: is the customer really gone? --------------------------------------------------------------------------------------------------------------------------
  await section('eraselab', async () => {
    await open('eraselab');
    const E = { iceberg: C('ice_health').erase, delta: C('delta_health').erase };
    const STAGES = [['before', 'Before the delete'], ['delete', 'After the delete'], ['clean', 'After the cleanup']];
    eq(await chipTexts('er-fmt'), ['Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'], 'erase lab: the two formats');
    eq(await chipTexts('er-k'), STAGES.map(s => s[1]), 'erase lab: the three stages');
    eq([await chipOn('er-fmt'), await chipOn('er-k')], [['iceberg'], ['before']], 'erase lab: it opens on Iceberg and before the delete');
    sayAll(await bubble(), ['A customer asks to be forgotten', 'Customer 7 has orders on every day'], 'erase lab, the coach');
    let states = 0;
    for (const fmt of ['iceberg', 'delta']) for (const [k] of STAGES) {
      await pick('er-fmt', fmt); await pick('er-k', k);
      const e = E[fmt], where = 'erase lab, ' + fmt + ', ' + k;
      const files = fmt === 'iceberg' ? e.files_deleted : e.files_removed, afterRows = fmt === 'iceberg' ? e.after_cleanup_rows : e.after_vacuum_rows;
      const seen = await page.$$eval('.lab .seen > div', els => els.map(d => [d.className, d.firstChild.textContent, d.querySelector('b').textContent]));
      const want = k === 'before' ? [['yes', 'The table', e.had + ' orders'], ['yes', 'Time travel to before the delete', 'same table'], ['yes', 'A plain read of the Parquet files', e.had + ' orders']]
        : k === 'delete' ? [['no', 'The table', '0 orders'], ['yes', 'Time travel to before the delete', fmt === 'iceberg' ? e.time_travel + ' orders' : e.time_travel + ' rows, the table before the delete'], ['yes', 'A plain read of the Parquet files', e.disk_rows + ' orders in ' + e.disk_files + ' files']]
          : [['no', 'The table', '0 orders'], ['no', 'Time travel to before the delete', 'fails (' + e.after_error + ')'], ['no', 'A plain read of the Parquet files', afterRows + ' orders']];
      eq(seen, want, where + ': who can still see the orders of customer 7');
      eq(await bigs(), [], where + ': no big numbers');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation'); eq(co[0][0], k === 'clean' ? 'tip' : 'warn', where + ': the colour of the explanation');
      if (k === 'before') sayAll(co[0][1], ['Customer 7 has ' + e.had + ' orders, spread over 3 data files', 'the table of 300 rows'], where);
      else if (k === 'delete') sayAll(co[0][1], ['The delete rewrote ' + files + ' files and the table reads ' + e.rows_after + ' rows', 'time travel and a plain read find all ' + e.had + ' of them'], where);
      else sayAll(co[0][1], [fmt === 'iceberg' ? 'expire_snapshots and a walk over the folder' : 'VACUUM with a retention of 0 hours', 'does a plain read find 0', 'The table still reads ' + e.rows_after + ' rows', 'The way back is gone, on purpose'], where);
      eq(await pills(), ['recorded', 'documentation'], where + ': the pills of the note');
      sayAll(await noteText(), [fmt === 'iceberg' ? 'iceberg_health.py' : 'delta_health.py', 'opened the Parquet files with DuckDB and ignored the table metadata', 'Ask your privacy team'], where + ', the note');
      eq([await chipOn('er-fmt'), await chipOn('er-k')], [[fmt], [k]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 6, 'erase lab: all 6 states were tried');
  });

  // ---- lab 8: two writers -------------------------------------------------------------------------------------------------------------------------------------------------------
  await section('racelab', async () => {
    await open('racelab');
    const I = C('ice_race'), D = C('delta_race'), NEVER = {}; T('delta_race.files').forEach(r => { NEVER[r[0]] = r[3]; });
    const files = k => k === 0 ? 'none' : many(k, 'data file', 'data files');
    const SC = [['append', 'Two appends'], ['other', 'Two deletes, in different files'], ['same', 'Two deletes, in the same file'], ['da', 'A delete and an append'], ['upd', 'Two updates of the same rows'],
      ['schema', 'Two schema changes'], ['stale', 'The second writer tries again with no reload']];
    const NOT = { iceberg: 'The Iceberg program ran appends, deletes and schema changes. A delete with an append, and two updates, were not part of it.',
      delta: 'The Delta program ran appends, deletes, a delete with an append and updates. A schema change from two writers was not part of it.' };
    // [good?, head, rows, left on disk, message, what the explanation says]; null = not recorded
    const WANT = {
      iceberg: {
        append: [true, 'accepted after ' + many(I.appends.retried, 'retry', 'retries'), I.appends.rows, I.appends.unlisted, I.appends.message, ['The second writer was refused ' + many(I.appends.refused, 'time', 'times') + ' because the table had moved on', 'an append cannot clash with an append']],
        other: [true, 'accepted after 1 retry', I.deletes_other.rows, I.deletes_other.unlisted, I.deletes_other.message, ['Orders 5 and 75 live in different files', 'so the second try was accepted']],
        same: [false, 'failed after 1 retry', I.deletes_same.rows, I.deletes_same.unlisted, I.deletes_same.error, ['Orders 6 and 7 live in the same file', 'PyIceberg stopped', 'no snapshot lists it']],
        da: null, upd: null,
        schema: [false, 'failed', null, 'not counted', I.schema.error, ['Both writers started from schema ' + I.schema.object_schema_id, 'The first made schema ' + I.schema.catalog_schema_id, 'the columns are ' + I.schema.columns]],
        stale: [false, 'failed ' + I.schema.same_object_failed + ' more times', null, 'not counted', I.schema.error, ['so did ' + I.schema.same_object_failed + ' more tries on the same table object', 'the schema id was ' + I.schema.object_schema_id, 'the catalog said ' + I.schema.catalog_schema_id]]
      },
      delta: {
        append: [true, 'accepted', D.appends.rows, 'none', 'the log: ' + D.appends.log, ['Both writers loaded version ' + D.appends.loaded + ' and appended 50 orders', 'the second commit took the next version number']],
        other: [true, 'accepted', D.deletes_other.rows, files(NEVER['deletes in different files']), '', ['Orders 5 and 75 live in different files']],
        same: [false, 'failed', D.deletes_same.rows, files(NEVER['deletes in the same file']), D.deletes_same.error, ['Orders 6 and 7 live in the same file', 'The file that the second writer wrote stays on disk']],
        da: [true, 'accepted', null, 'not counted', '', ['The delete and the append did not clash']],
        upd: [false, 'failed, then worked after a reload', null, files(NEVER['updates']), D.updates.error, ['Two updates of rows in the same file', 'the log shows ' + D.retry.log]],
        schema: null,
        stale: [false, 'failed ' + D.stale.failed + ' of ' + D.stale.tries + ' tries', null, files(D.stale.left) + ' more', D.updates.error, ['was at version ' + D.stale.object_version + ' and the log was at version ' + D.stale.log_version, 'All ' + D.stale.tries + ' tries on that object failed', 'as version ' + D.stale.after_reload]]
      }
    };
    eq(await chipTexts('rc-fmt'), ['Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'], 'race lab: the two formats');
    eq(await chipTexts('rc-k'), SC.map(s => s[1]), 'race lab: the seven pairs of writers');
    eq([await chipOn('rc-fmt'), await chipOn('rc-k')], [['iceberg'], ['same']], 'race lab: it opens on Iceberg and the two deletes in the same file');
    sayAll(await bubble(), ['Two writers read the same version of a table and both want to commit', 'what the loser leaves on disk'], 'race lab, the coach');
    let states = 0;
    for (const fmt of ['iceberg', 'delta']) for (const [k] of SC) {
      await pick('rc-fmt', fmt); await pick('rc-k', k);
      const w = WANT[fmt][k], where = 'race lab, ' + fmt + ', ' + k, co = await callouts(), pr = await pres();
      eq(co.length, 1, where + ': one explanation');
      if (w === null) {
        eq(await bigs(), [], where + ': no numbers for a pair that did not run');
        eq(pr, [], where + ': no message');
        eq(co[0][0], 'warn', where + ': the colour of the explanation');
        sayAll(co[0][1], ['Not recorded for ' + (fmt === 'iceberg' ? 'Iceberg' : 'Delta Lake'), NOT[fmt]], where);
      } else {
        const [good, head, rows, left, msg, say] = w;
        eq(await bigs(), [[head, 'the second writer', good ? 'good' : 'bad']].concat(rows === null ? [] : [[n(rows), 'rows in the table afterwards', '']]).concat([[left, 'left on disk and listed by no commit', left === 'none' || left === 'not counted' ? '' : 'warn']]),
          where + ': the numbers, their labels and their colours');
        eq(pr, msg ? [msg] : [], where + ': the message that the writer got');
        eq(co[0][0], good ? 'tip' : 'warn', where + ': the colour of the explanation');
        sayAll(co[0][1], say, where);
      }
      eq(await pills(), ['recorded', 'documentation'], where + ': the pills of the note');
      sayAll(await noteText(), [fmt === 'iceberg' ? 'iceberg_race.py' : 'delta_race.py', 'two table handles in one Python process', 'on an object store the commit uses the store or a catalog'], where + ', the note');
      eq([await chipOn('rc-fmt'), await chipOn('rc-k')], [[fmt], [k]], where + ': the chips are selected');
      await noRaw(where); states++;
    }
    eq(states, 14, 'race lab: all 14 states were tried');
  });

  ok(errs.length === 0, 'no console error or page error in the whole run: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail ? fail + ' FAILED, ' + pass + ' passed' : 'all ' + pass + ' checks passed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('crashed:', e); process.exit(2); });
