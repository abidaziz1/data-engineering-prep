// End-to-end test of the 9 labs of the data migration course, in a real browser.
// It opens migration/index.html, clicks every chip of every lab, and compares what the page shows with the recording in migration/js/real.js: the big numbers, their labels and their colours,
// every bar and its width, every table cell and the colour of each row, the colour of each explanation and the numbers that it quotes, the note under the lab and the words of the coach.
// This file reads the recording as plain data and shares no code with migration/js/widgets.js, so a lab that picks the wrong column, the wrong colour or a stale label fails here.
// The recording itself is checked by migration/verify/verify_migration.py, which works the numbers out again in plain Python.
// No state may show an HTML tag, a backtick, an asterisk, "undefined" or "NaN" as text.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node migration/verify/e2e_labs.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

global.window = global; global.LAB = {};
(0, eval)(fs.readFileSync(path.join(root, 'migration', 'js', 'real.js'), 'utf8'));
const R = global.LAB.real;
const T = k => R.tables[k].rows, C = k => R.counts[k];
const colOf = (k, name) => { const i = R.tables[k].cols.indexOf(name); if (i < 0) throw new Error('no column ' + name + ' in ' + k); return i; };
const obj = (k, first) => { const t = R.tables[k], r = t.rows.find(x => String(x[0]) === String(first)); if (!r) throw new Error('no row ' + first + ' in ' + k); const o = {}; t.cols.forEach((c, i) => { o[c] = r[i]; }); return o; };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));
const n = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const money = v => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const one = v => String(Number(v.toFixed(1)));                                       // 47.0 prints as 47, 4.1 as 4.1

const TR = C('traps'), LD = C('load'), LG = C('legacy'), TGT = C('target'), CU = C('cutover'), EX = C('extract');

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
  await page.addInitScript(() => { try { localStorage.setItem('dep.migration.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/migration/index.html'); await page.waitForTimeout(300);

  const sceneOf = kind => page.evaluate(k => { let f = null; LAB.chapters.forEach(c => c.scenes.forEach(s => { if (s.type === 'widget' && s.kind === k) f = s.id; })); return f; }, kind);
  const open = async kind => { const id = await sceneOf(kind); ok(!!id, 'the course has a lab of kind ' + kind); await page.evaluate(k => { location.hash = k + ':0'; }, id); await page.waitForTimeout(150); };
  const pick = async (act, v) => { await page.click('[data-act="' + act + '"][data-v="' + v + '"]'); await page.waitForTimeout(12); };
  const bigs = () => page.$$eval('.lab .big', els => els.map(e => [e.querySelector('b').textContent, e.querySelector('span').textContent, [...e.classList].filter(c => c !== 'big' && c !== 'long').join(' ')]));
  const chipOn = act => page.$$eval('[data-act="' + act + '"].on', els => els.map(e => e.getAttribute('data-v')));
  const chipTexts = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.innerText.trim()));
  const callouts = () => page.$$eval('.lab .callout', els => els.map(e => [e.className.replace('callout', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
  const lanes = () => page.$$eval('.lab .lane', els => els.map(l => [l.querySelector('.lane-n').textContent, l.querySelector('.lane-v').textContent, l.querySelector('i').className.trim(), l.querySelector('i').getAttribute('style')]));
  const tables = () => page.$$eval('.lab .tbl', ts => ts.map(t => [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(td => td.innerText.trim()))));
  const heads = () => page.$$eval('.lab .tbl', ts => ts.map(t => [...t.querySelectorAll('thead th')].map(th => th.innerText.trim())));
  const rowCls = () => page.$$eval('.lab .tbl tbody tr', rs => rs.map(r => r.className.trim()));
  const pills = () => page.$$eval('.lab .lab-note .pill', els => els.map(e => e.innerText.trim().toLowerCase()));       // the style sheet prints them in capitals
  const notes = () => page.$$eval('.lab .lab-note', els => els.map(e => e.innerText.replace(/\s+/g, ' ').trim()));
  const noteText = async () => { const a = await notes(); return a[a.length - 1]; };
  const bubble = () => page.$eval('#bubble', e => e.innerText.replace(/\s+/g, ' ').trim());
  const noRaw = async where => {
    const t = await page.$eval('.lab', el => el.innerText) + ' ' + await bubble();
    ok(!/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/.test(t), where + ' shows no raw markup, undefined or NaN: ' + (t.match(/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/) || [''])[0]);
  };
  const width = l => +/width:([\d.]+)%/.exec(l[3])[1];
  const inBar = (v, max) => v === 0 ? 0 : Math.max(1, Math.min(100, v / max * 100));         // a bar with a value is at least 1% wide, and a bar with none is empty
  const section = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL:', name, 'threw', String(e.message).split('\n')[0]); } };
  const sayAll = (text, words, where) => words.forEach(w => ok(text.includes(w), where + ': the text says "' + w + '": ' + text.slice(0, 260)));

  // ---- lab 1: read it with the defaults, or read it right ---------------------------------------------------------------------------------------------------------
  await section('read lab', async () => {
    await open('readlab');
    const RH = obj('reconcile.hashes', 'orders'), rows = LG.orders_rows;
    const sum = T('reconcile.totals').find(r => r[0] === 'orders' && r[1] === 'sum of total')[2];
    const hour = T('traps.hour'), duck = hour.filter(r => r[2] === r[4]).length, py = hour.filter(r => r[3] === r[4]).length;
    const mapped = hour.filter(r => TGT.hour.some(h => h[0] === r[0] && h[1] === r[4])).length;
    const line = /Line: (\d+)/.exec(TR.default_error['orders.dat'])[1], ig = TR.ignore_errors['orders.dat'], DEC = TR.decimal, K = TR.key_text, E = TR.empty;
    const MODE = { stops: ['stops with an error', '', 'warn'], silent: ['keeps going, and is wrong', 'bad', 'bad'], right: ['reads it right', 'good', 'good'] };
    const RL = [
      { k: 'encoding', chip: 'text encoding', ways: [
        { chip: 'read_csv with its defaults', v: 'stops', big: [['line ' + line, 'where orders.dat stops', '']], say: [TR.default_error['orders.dat'], 'BrewDesk wrote ISO-8859-1', 'This is the good kind of failure'] },
        { chip: 'read_csv with ignore_errors', v: 'silent', big: [[n(ig.table) + ' of ' + n(ig.on_file), 'rows in the table, rows in the file', 'bad'], [n(ig.on_file), 'count(*) on the file says', ''], [n(ig.on_file - ig.table), 'orders gone, and nothing said so', 'bad']], say: ['count(*) on the file still says ' + n(ig.on_file), 'the table made from the file holds ' + n(ig.table), n(ig.on_file - ig.table) + ' orders are gone and no line says so'] },
        { chip: 'read_csv with encoding latin-1', v: 'right', big: [[n(TR.latin1['orders.dat']), 'rows read, as many as the control file says', 'good']], say: ['Say what BrewDesk wrote', 'all ' + n(TR.latin1['orders.dat']) + ' rows read'] }
      ] },
      { k: 'dates', chip: 'day and month', ways: [
        { chip: 'strptime, month first', v: 'stops', big: [['13.09.2025', 'the first value that cannot be a month', '']], say: [TR.strptime_error, TR.strptime_silent.text + ' reads as ' + TR.strptime_silent.reads, '9 January instead of 1 September'] },
        { chip: 'try_strptime, month first', v: 'silent', big: [[n(TR.try_strptime_null) + ' of ' + n(rows), 'times that became NULL', 'bad'], [n(TR.day_le_12.swapped), 'times that read as another date', 'bad'], [n(TR.day_le_12.n - TR.day_le_12.swapped), 'times that read right by luck (day = month)', '']], say: [n(TR.try_strptime_null) + ' of ' + n(rows) + ' times became NULL', 'Of the ' + n(TR.day_le_12.n) + ' that read, ' + n(TR.day_le_12.swapped) + ' are another date', 'only ' + (TR.day_le_12.n - TR.day_le_12.swapped) + ' are right'] },
        { chip: 'day first, in Europe/Berlin', v: 'right', big: [[n(rows), 'times read', ''], [RH.changed + ' of ' + n(RH.rows), 'loaded orders that differ from the independent reader', 'good']], say: ['Europe/Berlin', 'agrees on all ' + n(RH.rows) + ' loaded orders', '(changed ' + RH.changed + ')'] }
      ] },
      { k: 'money', chip: 'decimal comma', ways: [
        { chip: 'replace the comma with a dot', v: 'silent', big: [[n(DEC.nulls), 'totals that became NULL', 'bad'], ['1.468,90', 'is an example: it becomes 1.468.90', '']], say: ['It works for 135,30', 'becomes 1.468.90', n(DEC.nulls) + ' of ' + n(rows) + ' totals', 'A plain CAST would stop'] },
        { chip: 'remove the comma', v: 'silent', big: [[n(DEC.wrong), 'totals that read wrong', 'bad'], [DEC.example_reads, DEC.example + ' reads as', 'bad'], [DEC.cents_reads, '12,50 reads as', 'bad']], say: ['reads 12,50 as ' + DEC.cents_reads, DEC.example + ' as ' + DEC.example_reads, 'every one of the ' + n(rows) + ' totals is off'] },
        { chip: 'drop the dot, then the comma becomes a dot', v: 'right', big: [[n(rows), 'totals read', ''], [money(sum), 'sum of the loaded totals, files and table', 'good']], say: ['One expression', 'The sum of the ' + n(RH.rows) + ' loaded totals is ' + money(sum) + ' in the files and in the table'] }
      ] },
      { k: 'pad', chip: 'padded text', ways: [
        { chip: "STORE = 'WEB'", v: 'silent', big: [[n(TR.padding.raw), 'orders found', 'bad']], say: ['with a trailing blank', 'The comparison finds ' + TR.padding.raw + ' orders'] },
        { chip: "trim(STORE) = 'WEB'", v: 'right', big: [[n(TR.padding.trimmed), 'WEB orders found', 'good']], say: ['The same filter now finds ' + n(TR.padding.trimmed) + ' orders'] }
      ] },
      { k: 'key', chip: 'a key as text', ways: [
        { chip: 'join on the text', v: 'silent', big: [[n(K.text), 'orders that find a customer', 'bad'], [n(K.numbers - K.text), 'orders lost without a word', 'bad']], say: ['000149', n(K.numbers - K.text) + ' order rows write it without them', n(K.text) + ' orders find a customer instead of ' + n(K.numbers)] },
        { chip: 'cast both sides to a number', v: 'right', big: [[n(K.numbers), 'orders that find a customer', 'good'], [n(K.rows - K.numbers), 'orders with a customer that does not exist', '']], say: [n(K.numbers) + ' of ' + n(K.rows) + ' order rows find a customer', 'The other ' + (K.rows - K.numbers) + ' point to a customer that does not exist', 'unknown customer'] }
      ] },
      { k: 'empty', chip: 'empty email', ways: [
        { chip: 'read_csv defaults, then count(EMAIL)', v: 'silent', big: [[n(E.count_email), 'customers with an email, says the count', 'bad'], [n(E.true), 'customers who really have one', 'good']], say: ['the ' + E.blank + ' blank emails are not counted', 'the ' + E.na + ' customers with it are counted', 'says ' + E.count_email + ', and ' + E.true + ' customers have an address'] },
        { chip: "mapping rule: '' and N/A mean no email", v: 'right', big: [[n(E.true), 'customers with an email, in the files and in the table', 'good']], say: ['The files say ' + E.true + ' and the table says ' + E.true] }
      ] },
      { k: 'hour', chip: 'the repeated hour', ways: [
        { chip: 'DuckDB AT TIME ZONE', v: 'silent', big: [[duck + ' of ' + hour.length, 'orders at the right instant', 'bad'], [TR.two_libraries.duckdb, 'what 02:30:00 becomes (UTC)', '']], say: ['02:30:00 on 26 October 2025 happened twice', 'DuckDB takes the second one: ' + TR.two_libraries.duckdb + ' UTC', 'right for the ' + duck + ' orders written after the clocks went back', 'one hour late for the other ' + (hour.length - duck)] },
        { chip: 'Python zoneinfo, fold=0', v: 'silent', big: [[py + ' of ' + hour.length, 'orders at the right instant', 'bad'], [TR.two_libraries.fold0, 'what 02:30:00 becomes (UTC)', '']], say: ['Python takes the first one: ' + TR.two_libraries.fold0 + ' UTC', 'right for the ' + py + ' orders written before the clocks went back', 'one hour early for the other ' + (hour.length - py), 'Each library gets 3 of 6 wrong'] },
        { chip: 'the mapping: the order number says which pass', v: 'right', big: [[mapped + ' of ' + hour.length, 'orders at the right instant', 'good']], say: ['Order numbers only go up', 'summer time (UTC+2)', 'winter time (UTC+1)', 'All ' + mapped + ' orders match the instant that BrewDesk wrote'] }
      ] }
    ];
    ok(RH.changed === 0 && RH.missing === 0 && RH.extra === 0 && duck === 3 && py === 3 && mapped === 6 && line === '11', 'the recording holds what the lab quotes (no change on the orders, 3 + 3 + 6 in the repeated hour, a stop on line 11)');
    eq(await chipTexts('rl-k'), RL.map(c => c.chip), 'read lab: the chips name the seven things to look at');
    eq(await chipOn('rl-k'), ['encoding'], 'read lab: it opens on the encoding');
    eq(await chipOn('rl-w'), ['0'], 'read lab: it opens on the first way to read');
    sayAll(await bubble(), ['BrewDesk wrote text', 'Some readings stop with an error', 'keep going and hand you the wrong number'], 'read lab, the coach');
    let ways = 0;
    for (const c of RL) {
      await pick('rl-k', c.k);
      eq(await chipOn('rl-k'), [c.k], 'read lab, ' + c.k + ': it is selected');
      eq(await chipOn('rl-w'), ['0'], 'read lab, ' + c.k + ': a new thing to look at starts on its first way');
      eq(await chipTexts('rl-w'), c.ways.map(w => w.chip), 'read lab, ' + c.k + ': the ways to read it');
      for (let j = 0; j < c.ways.length; j++) {
        await pick('rl-w', String(j));
        const w = c.ways[j], where = 'read lab, ' + c.k + ', ' + w.chip, md = MODE[w.v];
        eq(await chipOn('rl-w'), [String(j)], where + ': it is selected');
        eq(await bigs(), [[md[0], 'what happens', md[1]]].concat(w.big), where + ': the numbers, their labels and their colours');
        const co = await callouts();
        eq(co.length, 1, where + ': one explanation');
        eq(co[0][0], md[2], where + ': the colour of the explanation');
        sayAll(co[0][1], w.say, where);
        await noRaw(where); ways++;
      }
    }
    eq(ways, 18, 'read lab: all 18 ways were tried');
    await pick('rl-k', 'money'); await pick('rl-w', '2'); await pick('rl-k', 'pad');
    eq(await chipOn('rl-w'), ['0'], 'read lab: going from the third way of one thing to another thing starts on its first way');
    eq(await pills(), ['recorded'], 'read lab: the note says that the output is recorded');
    sayAll(await noteText(), ['traps.py', 'DuckDB ' + R.meta.duckdb, 'Python ' + R.meta.python, 'Every number was counted from the files'], 'read lab, the note');
  });

  // ---- lab 2: follow the rows through the ledger ------------------------------------------------------------------------------------------------------------------
  await section('ledger lab', async () => {
    await open('ledgerlab');
    const B = T('load.batches'), LO = T('load.left_out');
    const map = R.files['mapping.yaml'], first = +/first_order:\s*(\d+)/.exec(map)[1], size = +/size:\s*(\d+)/.exec(map)[1];
    const left = (t, why) => LO.find(r => r[0] === t && r[1] === why)[2];
    const TABLES = [['customers', 'customers'], ['orders', 'orders'], ['order_lines', 'order lines']];
    eq(await chipTexts('lg-t'), TABLES.map(x => x[1]), 'ledger lab: the table chips');
    eq([await chipOn('lg-t'), await chipOn('lg-b')], [['orders'], ['all']], 'ledger lab: it opens on all batches of the orders');
    sayAll(await bubble(), ['Every row that BrewDesk sent ends in one place of the ledger'], 'ledger lab, the coach');
    let states = 0;
    for (const [t, label] of TABLES) {
      await pick('lg-t', t);
      const bs = B.filter(r => r[1] === t), batches = ['all'].concat(bs.map(r => String(r[0])));
      eq(await chipOn('lg-t'), [t], 'ledger lab, ' + label + ': it is selected');
      eq(await chipTexts('lg-b'), batches.map(b => b === 'all' ? 'all batches' : 'batch ' + b), 'ledger lab, ' + label + ': one chip for all batches and one for each batch');
      eq(await chipOn('lg-b'), ['all'], 'ledger lab, ' + label + ': a new table starts on all batches');
      for (const b of batches) {
        await pick('lg-b', b);
        const where = 'ledger lab, ' + label + ', ' + (b === 'all' ? 'all batches' : 'batch ' + b);
        const sel = b === 'all' ? null : bs.find(r => String(r[0]) === b);
        const r = sel ? { read: sel[2], loaded: sel[3], dup: sel[4], filtered: sel[5], rejected: sel[6] } : { read: LD[t].read, loaded: LD[t].loaded, dup: LD[t].duplicate, filtered: LD[t].filtered, rejected: LD[t].rejected };
        if (!sel) { const sums = k => bs.reduce((a, x) => a + x[k], 0); eq([sums(2), sums(3), sums(4), sums(5), sums(6)], [r.read, r.loaded, r.dup, r.filtered, r.rejected], where + ': the counts of all batches add up to the totals of the table'); }
        eq(r.read, r.loaded + r.dup + r.filtered + r.rejected, where + ': every row read is loaded, an older copy, left behind or rejected');
        eq(await bigs(), [[n(r.read), 'rows read', ''], [n(r.loaded), 'loaded', 'good'], [n(r.dup), 'an older copy of the same key', ''], [n(r.filtered), 'left behind by a decision', ''], [n(r.rejected), 'rejected, with a reason', r.rejected ? 'bad' : '']], where + ': the numbers, their labels and their colours');
        const L = await lanes();
        eq(L.map(l => [l[0], l[1], l[2]]), [['loaded', n(r.loaded) + ' of ' + n(r.read), 'good'], ['older copy', n(r.dup) + ' of ' + n(r.read), ''], ['left behind', n(r.filtered) + ' of ' + n(r.read), ''], ['rejected', n(r.rejected) + ' of ' + n(r.read), 'bad']], where + ': the bars, their texts and their colours');
        [r.loaded, r.dup, r.filtered, r.rejected].forEach((v, k) => ok(Math.abs(width(L[k]) - inBar(v, r.read)) < 0.01, where + ': bar ' + (k + 1) + ' is in proportion to the rows read (a value of 0 is empty): ' + width(L[k])));
        const co = await callouts();
        eq(co.length, 1, where + ': one explanation');
        eq(co[0][0], r.rejected ? 'warn' : 'good', where + ': the colour of the explanation');
        if (b !== 'all') {
          const lo = first + (+b - 1) * size;
          if (t === 'customers') sayAll(co[0][1], ['Batch 0 holds the ' + n(r.read) + ' customers, which load first, because an order needs its customer'], where);
          else sayAll(co[0][1], ['Batch ' + b + ' holds the order numbers ' + lo + ' to ' + (lo + size - 1) + (t === 'orders' ? '' : ' and their lines'), n(r.read) + ' rows read, ' + n(r.loaded) + ' loaded, and ' + n(r.read - r.loaded) + ' left out'], where);
        } else if (t === 'customers') sayAll(co[0][1], ['All ' + n(r.read) + ' customers loaded', 'Nothing was left out'], where);
        else if (t === 'orders') {
          eq(left('orders', 'unknown customer') + left('orders', 'cannot read status'), r.rejected, where + ': the two reasons for a rejected order add up to the rejected orders');
          sayAll(co[0][1], ['Of ' + n(r.read) + ' rows, ' + n(left('orders', 'an older copy of the same key')) + ' are an older copy of an order that BrewDesk wrote twice', n(left('orders', 'deleted in BrewDesk')) + ' were deleted in BrewDesk', n(r.rejected) + ' were rejected: ' + n(left('orders', 'unknown customer')) + ' point to a customer that does not exist', n(left('orders', 'cannot read status')) + ' have a status that is not A, S, O or R', 'The parts add up to ' + n(r.read), 'accounted for ' + LD.orders.accounted], where);
        } else {
          eq(left('order_lines', 'its order was rejected') + left('order_lines', 'no order with this number') + left('order_lines', 'cannot read qty'), r.rejected, where + ': the three reasons for a rejected line add up to the rejected lines');
          sayAll(co[0][1], [n(left('order_lines', 'its order was deleted in BrewDesk')) + ' stay behind with a deleted order', n(left('order_lines', 'its order was rejected')) + ' because their order was rejected', n(left('order_lines', 'no order with this number')) + ' because no order has their number', n(left('order_lines', 'cannot read qty')) + ' because the quantity is not a number', 'Together with the ' + n(r.loaded) + ' loaded lines that is ' + n(r.read)], where);
        }
        if (b === 'all' && t !== 'customers') {
          const lo = LO.filter(x => x[0] === t);
          eq(await heads(), [['why a row was left out', 'rows']], where + ': the columns of the table of reasons');
          eq(await tables(), [lo.map(x => [x[1], n(x[2])])], where + ': one row for each reason, in the order of the recording');
        } else eq(await tables(), [], where + ': no table of reasons for a customer or a single batch');
        await noRaw(where); states++;
      }
    }
    eq(states, 2 + 7 + 7, 'ledger lab: 16 states were tried');
    await pick('lg-t', 'orders'); await pick('lg-b', '3'); await pick('lg-t', 'order_lines');
    eq(await chipOn('lg-b'), ['all'], 'ledger lab: going from batch 3 of one table to another table starts on all batches');
    eq(await pills(), ['recorded'], 'ledger lab: the note says that the output is recorded');
    sayAll(await noteText(), ['migrate.py', 'DuckDB ' + R.meta.duckdb, 'one row per source row'], 'ledger lab, the note');
  });

  // ---- lab 3: three loads, one failure, one rerun ------------------------------------------------------------------------------------------------------------------
  await section('restart lab', async () => {
    await open('restartlab');
    const KINDS = [['append', 'append, no transaction'], ['replace', 'replace, one transaction per batch'], ['resume', 'replace and resume']], lines = LD.order_lines.loaded;
    eq(await chipTexts('rs-k'), KINDS.map(x => x[1]), 'restart lab: the three ways to build the load');
    eq(await chipOn('rs-k'), ['append'], 'restart lab: it opens on the append');
    sayAll(await bubble(), ['The connection to the warehouse dropped in batch 4'], 'restart lab, the coach');
    for (const [k, label] of KINDS) {
      await pick('rs-k', k);
      const r = obj('restart.states', k), where = 'restart lab, ' + label;
      const clean = r['orders after the rerun'] === r['different orders'] && r['lines after the rerun'] === lines && r.customers === r['different customers'];
      eq(r['different orders'], LD.orders.loaded, where + ': the recording holds the distinct orders of a clean load');
      eq(clean, k !== 'append', where + ': only the append run ends with duplicates');
      eq(await chipOn('rs-k'), [k], where + ': it is selected');
      eq(await bigs(), [[n(r['orders after the failure']) + ' / ' + n(r['lines after the failure']), 'orders / lines after the failure', ''], [n(r['orders after the rerun']) + ' / ' + n(r['lines after the rerun']), 'orders / lines after the rerun', clean ? 'good' : 'bad'], [n(r.customers), 'customer rows after the rerun (' + n(r['different customers']) + ' different)', r.customers === r['different customers'] ? 'good' : 'bad']], where + ': the numbers, their labels and their colours');
      const L = await lanes(), mx = Math.max(r['lines after the rerun'], lines);
      eq(L.map(l => [l[0], l[1], l[2]]), [['orders in the table', n(r['orders after the rerun']) + ' rows', clean ? 'good' : 'bad'], ['different orders', n(r['different orders']) + ' orders', 'good'], ['lines in the table', n(r['lines after the rerun']) + ' rows', clean ? 'good' : 'bad'], ['lines that belong there', n(lines) + ' rows', 'good']], where + ': the bars, their texts and their colours');
      [r['orders after the rerun'], r['different orders'], r['lines after the rerun'], lines].forEach((v, i) => ok(Math.abs(width(L[i]) - inBar(v, i < 2 ? r['orders after the rerun'] : mx)) < 0.01, where + ': bar ' + (i + 1) + ' is in proportion: ' + width(L[i])));
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], clean ? 'good' : 'bad', where + ': the colour of the explanation');
      const b4 = B4();
      if (k === 'append') sayAll(co[0][1], ['Batch 4 wrote its ' + n(b4) + ' orders and the connection dropped before its lines', 'nothing was rolled back', n(r['orders after the rerun']) + ' order rows for ' + n(r['different orders']) + ' different orders', n(r['lines after the rerun']) + ' lines where ' + n(lines) + ' belong', n(r.customers) + ' customer rows for ' + n(r['different customers']) + ' customers', 'accounted for yes'], where);
      else if (k === 'replace') sayAll(co[0][1], ['one transaction', 'rolled batch 4 back', 'the tables hold the three finished batches: ' + n(r['orders after the failure']) + ' orders', n(r['orders after the rerun']) + ' orders, ' + n(r['lines after the rerun']) + ' lines, ' + n(r.customers) + ' customers'], where);
      else sayAll(co[0][1], ['skips batches 0 to 3', 'skipped, done in an earlier run', 'runs batches 4 to 6', n(r['orders after the rerun']) + ' orders, ' + n(r['lines after the rerun']) + ' lines, ' + n(r.customers) + ' customers'], where);
      await noRaw(where);
    }
    function B4() { return T('load.batches').find(x => x[0] === 4 && x[1] === 'orders')[3]; }
    eq(await pills(), ['recorded'], 'restart lab: the note says that the output is recorded');
    sayAll(await noteText(), ['migrate.py --fail-at 4', 'DuckDB ' + R.meta.duckdb, 'Each run started from an empty database'], 'restart lab, the note');
  });

  // ---- lab 4: nine wrong loads, five checks ------------------------------------------------------------------------------------------------------------------------
  await section('matrix lab', async () => {
    await open('matrixlab');
    const CHECKS = ['counts', 'totals', 'groups', 'hashes reusing the mapping', 'hashes from the files'];
    const M = R.tables.matrix, F = T('matrix.findings'), faults = M.rows.map(r => r[0]).filter(k => k !== 'good');
    eq(M.cols.slice(1), CHECKS, 'the recording holds the five checks, in the order of the lab');
    eq(faults.length, 9, 'the recording holds nine faults');
    const good = obj('matrix', 'good'); eq(CHECKS.map(c => good[c]), [0, 0, 0, 0, 0], 'a correct load raises no finding in any check');
    const DESC = { amount_naive: 'a thousands separator makes the value NULL', date_fallback: 'so 01.09 becomes 9 January', no_trim: 'Padded text is loaded as it is', email_empty: 'and N/A as an email', status_map: 'The status R (refunded) is mapped to cancelled', local_as_utc: 'The local time is stored as if it were UTC', lost_batch: 'Batch 4 is never loaded', double_batch: 'Batch 3 is loaded twice', swap_totals: 'swap their totals' };
    const said = (k, c) => { const f = F.find(x => x[0] === k && x[1] === c); return f ? f[2] : null; };
    eq(await chipTexts('mx-k'), faults.map(k => k.replace(/_/g, ' ')), 'matrix lab: one chip for each fault');
    eq(await chipOn('mx-k'), ['swap_totals'], 'matrix lab: it opens on the fault that every count misses');
    sayAll(await bubble(), ['I made nine faults on purpose', 'five checks'], 'matrix lab, the coach');
    const SAY = {
      amount_naive: k => ['Every row loaded, so the counts agree', 'The totals found it: ' + said(k, 'totals'), 'The hash check that reuses the mapping says nothing', 'found ' + n(obj('matrix', k)['hashes from the files']) + ' rows'],
      date_fallback: k => ['The first order time gave it away: ' + said(k, 'totals'), 'the hash from the files found ' + n(obj('matrix', k)['hashes from the files']) + ' orders'],
      no_trim: k => ['Only the groups saw it: ' + said(k, 'groups'), 'found ' + n(obj('matrix', k)['hashes from the files']) + ' rows', 'Two of the five checks saw a fault that touches every row'],
      email_empty: k => ['One total saw it: ' + said(k, 'totals'), 'names the ' + obj('matrix', k)['hashes from the files'] + ' customers'],
      status_map: k => ['The number of different statuses went from 4 to 3 (' + said(k, 'totals') + ')', 'where the ' + obj('matrix', k)['hashes from the files'] + ' orders went'],
      local_as_utc: k => ['so the first order time is wrong: ' + said(k, 'totals'), 'finds all ' + n(obj('matrix', k)['hashes from the files']) + ' orders'],
      lost_batch: k => ['the fault that every check sees', said(k, 'counts'), 'This is the easy one'],
      double_batch: k => ['seen by every check too: ' + said(k, 'counts'), 'the ledger said ' + n(LD.orders.loaded) + ' loaded', 'and the table has more'],
      swap_totals: k => ['every count, every sum and every group is the same', 'sees the ' + obj('matrix', k)['hashes from the files'] + ' orders', 'It is also the only fault that the hash which reuses the mapping sees']
    };
    const seenBy = {};
    for (const k of faults) {
      await pick('mx-k', k);
      const m = obj('matrix', k), tg = obj('faults.targets', k), where = 'matrix lab, ' + k.replace(/_/g, ' ');
      const seen = CHECKS.filter(c => m[c] > 0).length; seenBy[k] = seen;
      CHECKS.forEach(c => eq(m[c] > 0, said(k, c) !== null, where + ': the recording holds a finding for the check "' + c + '" exactly when it saw something'));
      eq(await chipOn('mx-k'), [k], where + ': it is selected');
      eq(await bigs(), [[seen + ' of 5', 'checks that saw it', seen === 5 ? 'good' : seen <= 1 ? 'bad' : ''], [n(tg['rows not in the good target']), 'rows in the table that a correct load does not hold', ''], [n(tg['rows only in the good target']), 'rows of a correct load that the table does not hold', '']], where + ': the numbers, their labels and their colours');
      const nt = await notes();
      ok(nt.length === 2 && nt[0].includes(DESC[k]), where + ': the first note says what the fault does ("' + DESC[k] + '"): ' + nt[0]);
      eq(await heads(), [['check', 'result', 'what it said']], where + ': the columns');
      eq(await tables(), [CHECKS.map(c => [c, m[c] > 0 ? 'sees it (' + n(m[c]) + (c.startsWith('hashes') ? (m[c] === 1 ? ' row' : ' rows') : (m[c] === 1 ? ' finding' : ' findings')) + ')' : 'blind', said(k, c) || 'no difference'])], where + ': one row for each check, with what it said');
      eq(await rowCls(), CHECKS.map(c => m[c] > 0 ? '' : 'dup'), where + ': the checks that stayed blind are marked');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], seen <= 1 ? 'bad' : seen < 5 ? 'warn' : 'good', where + ': the colour of the explanation');
      sayAll(co[0][1], SAY[k](k), where);
      await noRaw(where);
    }
    eq(seenBy, { amount_naive: 3, date_fallback: 3, no_trim: 2, email_empty: 2, status_map: 3, local_as_utc: 3, lost_batch: 5, double_batch: 5, swap_totals: 2 }, 'matrix lab: how many checks saw each fault');
    const sumOf = c => faults.filter(k => obj('matrix', k)[c] > 0).length;
    const final = await noteText();
    sayAll(final, ['matrix.py', 'DuckDB ' + R.meta.duckdb, 'the counts saw ' + sumOf('counts'), 'the totals ' + sumOf('totals'), 'the groups ' + sumOf('groups'), 'the hash that reuses the mapping ' + sumOf('hashes reusing the mapping'), 'the hash from the files ' + sumOf('hashes from the files')], 'matrix lab, the note');
    eq(await pills(), ['recorded'], 'matrix lab: the note says that the output is recorded');
  });

  // ---- lab 5: find the changed orders with a few queries ------------------------------------------------------------------------------------------------------------
  await section('bucket lab', async () => {
    await open('bucketlab');
    const bt = R.tables['reconcile.bucket'], code = R.files['reconcile.py'], fan = /def bucket_diff\(a, b, lo, hi, fanout=(\d+), leaf=(\d+)/.exec(code);
    const rows = bt.rows.map(r => ({ changed: r[0], found: r[1], queries: r[2], pulled: r[3], of: r[4] }));
    eq(rows.map(r => r.changed), [1, 3, 12, 120], 'the recording holds four sizes of change');
    eq(await chipTexts('bk-k'), ['1', '3', '12', '120'], 'bucket lab: one chip for each number of changed orders');
    eq(await chipOn('bk-k'), ['12'], 'bucket lab: it opens on 12 changed orders');
    sayAll(await bubble(), ['A full comparison pulls every row of both sides', 'A bucket diff compares one hash per bucket'], 'bucket lab, the coach');
    for (const r of rows) {
      await pick('bk-k', String(r.changed));
      const share = r.pulled / r.of, where = 'bucket lab, ' + r.changed + ' changed';
      eq(r.found, r.changed, where + ': the diff found every changed order');
      eq(await chipOn('bk-k'), [String(r.changed)], where + ': it is selected');
      eq(await bigs(), [[r.found + ' of ' + r.changed, 'changed orders found', 'good'], [n(r.queries), 'queries (' + n(r.queries / 2) + ' on each side)', ''], [n(r.pulled), 'rows pulled of ' + n(r.of), share > 0.3 ? 'bad' : 'good'], [one(share * 100) + '%', 'of a full comparison', '']], where + ': the numbers, their labels and their colours');
      const L = await lanes();
      eq(L.map(l => [l[0], l[1], l[2]]), [['bucket diff', n(r.pulled) + ' rows', share > 0.3 ? 'bad' : 'good'], ['full comparison', n(r.of) + ' rows', '']], where + ': the bars, their texts and their colours');
      ok(Math.abs(width(L[0]) - inBar(r.pulled, r.of)) < 0.01 && width(L[1]) === 100, where + ': the bars are in proportion: ' + width(L[0]) + ' and ' + width(L[1]));
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], share > 0.3 ? 'warn' : 'good', where + ': the colour of the explanation');
      if (r.changed <= 3) sayAll(co[0][1], ['With ' + r.changed + ' changed order' + (r.changed === 1 ? '' : 's') + ' the diff asked ' + n(r.queries) + ' questions and pulled ' + n(r.pulled) + ' rows of ' + n(r.of), 'until only a few keys are left'], where);
      else if (r.changed < 100) sayAll(co[0][1], [r.changed + ' changed orders spread evenly over the key range', n(r.queries) + ' queries and ' + n(r.pulled) + ' rows', 'Still a small share of a full comparison'], where);
      else sayAll(co[0][1], ['With ' + r.changed + ' changed orders, which is ' + one(r.changed / (r.of / 2) * 100) + '% of the table', 'pulled ' + n(r.pulled) + ' rows, ' + Math.round(share * 100) + '% of a full comparison, with ' + n(r.queries) + ' queries', 'past a few percent a full comparison is simpler'], where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'bucket lab: the note says that the output is recorded');
    sayAll(await noteText(), ['reconcile.py', 'DuckDB ' + R.meta.duckdb, 'A range is split in ' + fan[1], 'a bucket of ' + fan[2] + ' keys or fewer is pulled', 'the total of ' + rows[rows.length - 1].changed + ' orders was changed by one cent'], 'bucket lab, the note');
  });

  // ---- lab 6: five ways to apply the same change file -------------------------------------------------------------------------------------------------------------
  await section('catch-up lab', async () => {
    await open('catchlab');
    const WAYS = [['naive', 'one statement per row, in file order'], ['rounds', 'rounds 1, 2, 3 with MERGE'], ['reversed', 'rounds in the order 3, 1, 2'], ['unguarded', 'the same, without the watermark'], ['again', 'round 3 again, and the whole file again']];
    const RO = T('cutover.rounds'), RV = T('cutover.reversed'), N = CU.naive, U = CU.unguarded['312'], U1 = CU.unguarded['123'], A = CU.again;
    eq(await chipTexts('ct-k'), WAYS.map(x => x[1]), 'catch-up lab: the five ways');
    eq(await chipOn('ct-k'), ['naive'], 'catch-up lab: it opens on the statement per row');
    sayAll(await bubble(), ['BrewDesk wrote ' + CU.rows + ' change rows for ' + CU.events + ' events after the export', CU.out_of_order + ' of them arrive after a row with a higher sequence number'], 'catch-up lab, the coach');
    const left = RV[1][2] + RV[2][2];
    eq([N.differences, N.extra + N.twice + N.status + N.total, N.orders - N.want, U.differences, left, CU.final.differences, CU.reversed.differences], [16, 16, 12, 16, 16, 0, 0], 'the recording holds the numbers that the lab quotes');
    const E = {
      naive: { bigs: [[n(N.orders) + ' of ' + n(N.want), 'order rows after the last event', 'bad'], [n(N.differences), 'differences from BrewDesk', 'bad'], [String(CU.naive_lost), 'updates that found no row', ''], [String(CU.naive_hit), 'inserts that met an order with this number', '']], heads: ['difference', 'orders'], rows: [['an order number that is in the table twice', String(N.twice)], ['an order that should not be in the table', String(N.extra)], ['a wrong status', String(N.status)], ['a wrong total', String(N.total)], ['an order that is missing', String(N.missing)]], cls: [N.twice, N.extra, N.status, N.total, N.missing].map(v => v ? 'dup' : ''), kind: 'bad', say: [CU.late_inserts + ' inserts come after a later change of their order', CU.replayed + ' rows were sent twice', 'So ' + CU.naive_lost + ' updates found no row to change', CU.naive_hit + ' inserts met an order with the same number', n(N.orders) + ' order rows for ' + n(N.want) + ' orders'] },
      rounds: { bigs: [[RO.map(x => n(x[7])).join(' / '), 'orders still different, after round 1 / 2 / 3', 'good'], [n(CU.final.orders) + ' of ' + n(CU.final.want), 'order rows at the end', 'good'], [String(CU.final.differences), 'differences from BrewDesk', 'good']], heads: ['round', 'file rows', 'orders with an event', 'inserted', 'updated', 'deleted', 'still different'], rows: RO.map(x => [String(x[0]), x[1] + ' to ' + x[2], String(x[3]), String(x[4]), String(x[5]), String(x[6]), String(x[7])]), cls: RO.map(() => ''), kind: 'good', say: ['After round 1 the table is ' + RO[0][7] + ' orders away from BrewDesk, after round 2 ' + RO[1][7] + ', after round 3 ' + RO[2][7], 'with one MERGE', 'the highest seq'] },
      reversed: { bigs: [[String(CU.reversed.differences), 'differences from BrewDesk at the end', 'good'], [n(left), 'orders left alone, because a newer event was already applied', '']], heads: ['round (run in this order)', 'orders with an event', 'left alone', 'inserted', 'updated', 'deleted'], rows: RV.map(x => x.map(String)), cls: RV.map(x => x[2] ? 'dup' : ''), kind: 'good', say: ['Round 3 ran first, then 1, then 2', 'In round 1 the job left ' + RV[1][2] + ' orders alone and in round 2 ' + RV[2][2], 'The final table has ' + CU.reversed.differences + ' differences'] },
      unguarded: { bigs: [[n(U.orders) + ' of ' + n(U.want), 'order rows at the end', 'bad'], [String(U.differences), 'differences from BrewDesk', 'bad'], [String(U.extra), 'deleted orders that came back', 'bad'], [U.status + ' / ' + U.total, 'wrong status / wrong total', 'bad']], heads: ['rounds run in this order', 'differences from BrewDesk'], rows: [['1, 2, 3 without the watermark', String(U1.differences)], ['3, 1, 2 without the watermark', String(U.differences)], ['3, 1, 2 with the watermark', String(CU.reversed.differences)]], cls: [U1.differences, U.differences, CU.reversed.differences].map(v => v ? 'dup' : ''), kind: 'bad', say: [U.differences + ' orders are wrong, ' + U.extra + ' of them deleted orders that came back, ' + U.status + ' with a wrong status and ' + U.total + ' with a wrong total', 'They are the ' + left + ' orders that the job with a watermark left alone', 'which is why nobody notices'] },
      again: { bigs: [[A[0][0] + ' / ' + A[0][1] + ' / ' + A[0][2], 'inserted / updated / deleted when round 3 runs again', 'good'], [A[1][0] + ' / ' + A[1][1] + ' / ' + A[1][2], 'the same, for the whole file again', 'good'], [A[0][3] + ' of ' + A[0][4], 'orders left alone in round 3', ''], [A[1][3] + ' of ' + A[1][4], 'orders left alone for the whole file', '']], heads: null, rows: null, cls: null, kind: 'good', say: ['all ' + A[0][3] + ' of its orders are left alone', 'all ' + A[1][3] + ' are left alone', 'The table of watermarks holds ' + CU.watermarks[0] + ' orders, ' + CU.watermarks[1] + ' of them deleted'] }
    };
    for (const [k, label] of WAYS) {
      await pick('ct-k', k);
      const e = E[k], where = 'catch-up lab, ' + label;
      eq(await chipOn('ct-k'), [k], where + ': it is selected');
      eq(await bigs(), e.bigs, where + ': the numbers, their labels and their colours');
      if (e.heads) {
        eq(await heads(), [e.heads], where + ': the columns');
        eq(await tables(), [e.rows], where + ': the rows');
        eq(await rowCls(), e.cls, where + ': the rows that hold a difference are marked');
      } else eq(await tables(), [], where + ': no table');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], e.kind, where + ': the colour of the explanation');
      sayAll(co[0][1], e.say, where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'catch-up lab: the note says that the output is recorded');
    sayAll(await noteText(), ['cutover.py', 'DuckDB ' + R.meta.duckdb, 'answer key that the generator keeps'], 'catch-up lab, the note');
  });

  // ---- lab 7: which day is a day? ---------------------------------------------------------------------------------------------------------------------------------------
  await section('day lab', async () => {
    await open('daylab');
    const D = T('cutover.dual'), report = R.text['legacy.report'].trim().split('\n').slice(1).map(l => l.split('|'));
    eq(D.map(r => [r[0], String(r[1]), money(r[2])]), report.map(r => [r[0], r[1], money(r[2])]), 'the BrewDesk columns of the dual run are the lines of report_legacy.txt');
    eq(await chipTexts('dd-k'), ['UTC', 'Europe/Berlin'], 'day lab: the two ways to cut a day');
    eq(await chipOn('dd-k'), ['utc'], 'day lab: it opens on UTC');
    sayAll(await bubble(), ['During the dual run both systems report revenue for the same seven days'], 'day lab, the coach');
    for (const k of ['utc', 'berlin']) {
      await pick('dd-k', k);
      const utc = k === 'utc', where = 'day lab, ' + (utc ? 'UTC' : 'Berlin'), off = D.filter(r => r[utc ? 7 : 8] === 'DIFFERENT').length;
      eq(off, utc ? CU.dual[0] : CU.dual[2], where + ': the recording holds the count of days that differ');
      eq(await chipOn('dd-k'), [k], where + ': it is selected');
      eq(await bigs(), [[off + ' of ' + D.length, 'days that differ from the BrewDesk report', off ? 'bad' : 'good']], where + ': the number, its label and its colour');
      eq(await heads(), [['day', 'BrewDesk report', 'warehouse', 'verdict']], where + ': the columns');
      eq(await tables(), [D.map(r => [r[0], r[1] + ' orders, ' + money(r[2]), (utc ? r[3] : r[5]) + ' orders, ' + money(utc ? r[4] : r[6]), r[utc ? 7 : 8]])], where + ': one row for each day');
      eq(await rowCls(), D.map(r => r[utc ? 7 : 8] === 'DIFFERENT' ? 'dup' : ''), where + ': the days that differ are marked');
      const co = await callouts(), f = D[0];
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], utc ? 'bad' : 'good', where + ': the colour of the explanation');
      if (utc) sayAll(co[0][1], ['Berlin is one hour ahead of UTC in winter', 'On ' + f[0] + ' BrewDesk reports ' + f[1] + ' orders and ' + money(f[2]), 'the UTC day holds ' + f[3] + ' orders and ' + money(f[4]), CU.dual[0] + ' of ' + CU.dual[1] + ' days differ', 'The question is wrong, and the data is not'], where);
      else sayAll(co[0][1], ['all ' + D.length + ' days match', 'The warehouse keeps UTC instants'], where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'day lab: the note says that the output is recorded');
    sayAll(await noteText(), ['cutover.py', 'report_legacy.txt', 'DuckDB ' + R.meta.duckdb, '1 to 7 December'], 'day lab, the note');
  });

  // ---- lab 8: four changes in the export, and the gate that stops each one -----------------------------------------------------------------------------------------
  await section('drift lab', async () => {
    await open('driftlab');
    const KEYS = ['column', 'rename', 'point', 'iso'], NAME = { column: 'a new column', rename: 'a column renamed', point: 'a decimal point', iso: 'a new time format' };
    const U = obj('drift', 'unchanged'), limit = C('drift').limit, norm = Number(U['worst batch rejects (%)']).toFixed(1);
    eq(await chipTexts('dr-k'), KEYS.map(k => NAME[k]), 'drift lab: the four changes');
    eq(await chipOn('dr-k'), ['column'], 'drift lab: it opens on the new column');
    sayAll(await bubble(), ['BrewDesk changed its export after the mapping was signed'], 'drift lab, the coach');
    const gate2 = o => o['load anyway'] === 'stops' ? 'stops it' : 'passes it';
    const gate3 = o => o['load anyway'] === 'stops' ? 'not reached' : o['first batch above the limit'] === '-' ? 'passes it' : 'stops at batch ' + o['first batch above the limit'];
    const KIND = { column: 'tip', rename: 'tip', point: 'bad', iso: 'bad' };
    const SAY = {
      column: o => ['A new column LOYALTY at the end of customers.dat', 'The rows are all there (300 of 300)', 'the warehouse is the same, ' + o['rows that differ'] + ' rows differ', 'a question for the owners'],
      rename: o => ['TOTAL is called AMOUNT', 'exit code ' + o['exit code'] + ' and rolls back', n(o['rows missing']) + ' rows (' + n(U.orders) + ' orders and ' + n(U['order lines']) + ' order lines) never arrive', 'Binder Error'],
      point: o => ['complete with exit code 0 and the usual ' + norm + '% of rejected rows', 'all ' + n(o['rows that differ']) + ' orders get a total 100 times too big', 'the sum is ' + money(o['sum of the totals']) + ' instead of ' + money(U['sum of the totals']), 'the check reads 141,173,770 where BrewDesk says 1,411,737.70'],
      iso: o => ['2025-09-01 00:00:00', 'completes with exit code ' + o['exit code'] + ' and loads ' + o.orders + ' orders', 'It rejects ' + n(o['orders rejected for it']) + ' of them with the reason ' + o['most common reason for a rejected order'], 'the worst batch rejects ' + o['worst batch rejects (%)'] + '% of its rows', 'a limit of ' + limit + '% stops this run at batch ' + o['first batch above the limit']]
    };
    for (const k of KEYS) {
      await pick('dr-k', k);
      const o = obj('drift', k), where = 'drift lab, ' + NAME[k], stops = o['load anyway'] === 'stops', harm = o['rows that differ'] + o['rows missing'] > 0;
      eq(await chipOn('dr-k'), [k], where + ': it is selected');
      eq(await bigs(), [
        [o['extract check'], 'extract check' + (o['what the check says'] === '-' ? '' : ': ' + o['what the check says']), o['extract check'] === 'rejected' ? 'good' : 'bad'],
        [stops ? 'stops' : 'completes', 'the load, if it runs anyway (exit code ' + o['exit code'] + ')', stops ? 'good' : harm ? 'bad' : ''],
        [n(o['rows that differ']) + ' / ' + n(o['rows missing']), 'wrong rows / right rows that are missing', harm ? 'bad' : 'good'],
        [stops ? 'not reached' : Number(o['worst batch rejects (%)']).toFixed(1) + '%', 'the worst batch rejects (normal: ' + norm + '%)', !stops && o['first batch above the limit'] !== '-' ? 'bad' : '']
      ], where + ': the numbers, their labels and their colours');
      eq(await heads(), [['change', 'gate 1: extract check', 'gate 2: the load', 'gate 3: limit of ' + limit + '% per batch']], where + ': the columns');
      eq(await tables(), [KEYS.map(x => { const p = obj('drift', x); return [NAME[x], p['extract check'] === 'rejected' ? 'stops it' : 'passes it', gate2(p), gate3(p)]; })], where + ': one row for each change and one column for each gate');
      eq(await rowCls(), KEYS.map(x => x === k ? 'trk' : ''), where + ': the chosen change is marked');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], KIND[k], where + ': the colour of the explanation');
      sayAll(co[0][1], SAY[k](o), where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'drift lab: the note says that the output is recorded');
    sayAll(await noteText(), ['drift.py', 'DuckDB ' + R.meta.duckdb, 'a wrong row is in the new warehouse and not in that one', 'a missing row is in that one and not in the new one', 'The limit of ' + limit + '% is an example', norm + '%'], 'drift lab, the note');
  });

  // ---- lab 9: how long does the copy take? ----------------------------------------------------------------------------------------------------------------------------
  await section('move lab', async () => {
    await open('movelab');
    const SIZES = [['brewline', 'Brewline, 3 months'], ['m10', '10 million orders'], ['b1', '1 billion orders'], ['arch', '100 TB of files']], LINKS = [100, 1000, 10000], EFFS = [50, 70, 90];
    const bpo = (EX.orders_bytes + EX.lines_bytes) / LG.orders_rows;                                  // bytes of text for an order with its lines
    const bytes = { brewline: EX.orders_bytes + EX.lines_bytes, m10: 1e7 * bpo, b1: 1e9 * bpo, arch: 1e14 };
    const sizeText = b => b < 1e6 ? n(Math.round(b / 1e3)) + ' kB' : b < 1e9 ? (b / 1e6).toFixed(1) + ' MB' : b < 1e10 ? (b / 1e9).toFixed(1) + ' GB' : b < 1e12 ? (b / 1e9).toFixed(0) + ' GB' : (b / 1e12).toFixed(0) + ' TB';
    const durText = s => s < 1 ? 'under a second' : s < 1.5 ? '1 second' : s < 120 ? Math.round(s) + ' seconds' : s < 7200 ? Math.round(s / 60) + ' minutes' : s < 172800 ? (s / 3600).toFixed(1) + ' hours' : (s / 86400).toFixed(1) + ' days';
    const linkText = x => x >= 1000 ? (x / 1000) + ' Gbit/s' : x + ' Mbit/s';
    eq(Math.round(bpo), 155, 'an order with its lines is about 155 bytes of text in the extract');
    eq(await chipTexts('mv-s'), SIZES.map(x => x[1]), 'move lab: the four sizes');
    eq(await chipTexts('mv-l'), LINKS.map(linkText), 'move lab: the three links');
    eq(await chipTexts('mv-e'), EFFS.map(x => x + '%'), 'move lab: the three shares of the link');
    eq([await chipOn('mv-s'), await chipOn('mv-l'), await chipOn('mv-e')], [['m10'], ['1000'], ['70']], 'move lab: it opens on 10 million orders, 1 Gbit/s and 70%');
    sayAll(await bubble(), ['How long does the copy take?', 'where your time goes'], 'move lab, the coach');
    const spot = { 'brewline/100/50': ['466 kB', 'under a second'], 'm10/100/50': ['1.5 GB', '4 minutes'], 'm10/1000/70': ['1.5 GB', '18 seconds'], 'b1/1000/70': ['155 GB', '30 minutes'], 'arch/1000/70': ['100 TB', '13.2 days'], 'brewline/10000/90': ['466 kB', 'under a second'] };   // worked out by hand
    let combos = 0;
    for (const [s] of SIZES) for (const l of LINKS) for (const e of EFFS) {
      await pick('mv-s', s); await pick('mv-l', String(l)); await pick('mv-e', String(e));
      const b = bytes[s], sec = b * 8 / (l * 1e6 * e / 100), where = 'move lab, ' + s + ', ' + linkText(l) + ', ' + e + '%';
      const cls = sec < 3600 ? 'good' : sec < 172800 ? '' : 'bad', kind = sec < 3600 ? 'good' : sec < 172800 ? 'tip' : 'bad';
      eq([await chipOn('mv-s'), await chipOn('mv-l'), await chipOn('mv-e')], [[s], [String(l)], [String(e)]], where + ': the three chips are selected');
      const want = [[sizeText(b), s === 'arch' ? 'an assumption, not measured' : 'at ' + Math.round(bpo) + ' bytes for an order with its lines', ''], [durText(sec), 'to send it over ' + linkText(l) + ' at ' + e + '%', cls]];
      eq(await bigs(), want, where + ': the size, the time, and the colour of the time');
      const key = s + '/' + l + '/' + e;
      if (spot[key]) eq([want[0][0], want[1][0]], spot[key], where + ': the answer that was worked out by hand');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], kind, where + ': the colour of the explanation');
      sayAll(co[0][1], ['The copy takes ' + durText(sec)].concat(kind === 'good' ? ['the transfer is not the long part'] : kind === 'tip' ? ['That fits a night or a weekend, once'] : ['offline transfer device']), where);
      await noRaw(where); combos++;
    }
    eq(combos, 36, 'move lab: all 36 combinations were tried');
    eq(await pills(), ['recorded', 'computed'], 'move lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['orders.dat has ' + n(EX.orders_bytes) + ' bytes for ' + n(LG.orders_rows) + ' rows', 'order_lines.dat ' + n(EX.lines_bytes) + ' bytes for ' + n(LG.lines) + ' lines', 'which is ' + Math.round(EX.orders_bytes / LG.orders_rows) + ' and ' + Math.round(EX.lines_bytes / LG.lines) + ' bytes', one(LG.lines / LG.orders_rows) + ' lines for an order', 'Nothing was sent and nothing was timed', 'The archive of 100 TB is an assumption'], 'move lab, the note');
  });

  ok(errs.length === 0, 'no console error or page error in the whole run: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail ? fail + ' FAILED, ' + pass + ' passed' : 'all ' + pass + ' checks passed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('crashed:', e); process.exit(2); });
