// End-to-end test of the 3 labs of the data modeling course, in a real browser.
// It opens modeling/index.html, clicks every chip of every lab, and compares what the page shows with the answers of modeling/verify/model.js, which rebuilds the Brewline data from the
// rules of the source tables and works every number out again (grain, joins that count too much, the four joins to a customer dimension).
// Nothing is read from the widget code, and nothing from js/real.js. A lab that shows a wrong number, a wrong colour, a wrong bar or a stale label fails here, even when the recording
// behind it passes verify/check_widgets.js. No step may show an HTML tag, backticks, asterisks, "undefined" or "NaN" as text.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node modeling/verify/e2e_labs.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const model = require('./model.js');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));
const n = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

const M = model.build(), G = model.grain(M), F = model.fanout(M), S = model.scd(M);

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
  await page.addInitScript(() => { try { localStorage.setItem('dep.modeling.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/modeling/index.html'); await page.waitForTimeout(300);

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
  const pills = () => page.$$eval('.lab .lab-note .pill', els => els.map(e => e.innerText.trim().toLowerCase()));      // the style sheet prints them in capitals
  const noRaw = async where => { const t = await page.$eval('.lab', el => el.innerText); ok(!/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/.test(t), where + ' shows no raw markup, undefined or NaN: ' + t.slice(0, 80)); };
  const width = l => +/width:([\d.]+)%/.exec(l[3])[1];
  const section = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL:', name, 'threw', String(e.message).split('\n')[0]); } };
  const inBar = (v, max) => Math.max(1, Math.min(100, v / max * 100));
  const sayAll = (co, words, where) => words.forEach(w => ok(co[1].includes(w), where + ': the callout says "' + w + '": ' + co[1].slice(0, 160)));

  // lab 1: four grains of one data set
  await section('grain lab', async () => {
    await open('grainlab');
    const cases = [
      { name: 'one row per order', rows: G.orders, key: 'order_id', rep: G.order_repeats, kind: 'warn', has: ['6,697,450', 'no answer'] },
      { name: 'one row per order line', rows: G.lines, key: 'order_id, line_no', rep: G.pair_repeats, kind: 'good', has: ['6,697,450', n(G.lines_repeat_order), 'COUNT(*) counts lines'] },
      { name: 'one row per store and day', rows: G.store_day, key: 'store_id, day', rep: 0, kind: 'warn', has: [n(G.store_day), n(G.sum_stores), n(G.avg_order), n(G.avg_of_avgs), n(G.customers), n(G.customers_summed)] },
      { name: 'one row per customer and month', rows: G.customer_month, key: 'customer_id, month', rep: 0, kind: 'warn', has: [String(G.months) + ' months', n(G.customers_every_month), n(G.customer_month), n(G.customers), 'DISTINCT customer_id'] }
    ];
    eq(await chipTexts('gl-k'), cases.map(c => c.name), 'grain lab: the chips name the four grains');
    eq(await chipOn('gl-k'), ['1'], 'grain lab: it opens on the order lines');
    for (let k = 0; k < cases.length; k++) {
      await pick('gl-k', String(k));
      const c = cases[k], b = await bigs(), L = await lanes(), co = (await callouts())[0];
      eq(await chipOn('gl-k'), [String(k)], 'grain lab, ' + c.name + ': it is selected');
      eq(b, [[n(c.rows), 'rows', ''], [c.key, 'the key that never repeats', ''], [n(c.rep), 'rows with a repeated key', c.rep === 0 ? 'good' : 'bad']], 'grain lab, ' + c.name + ': the numbers, their labels and their colours');
      eq([L[0][0], L[0][1], L[0][2]], ['rows against the order lines', n(c.rows) + ' of ' + n(G.lines), c.kind === 'good' ? 'good' : ''], 'grain lab, ' + c.name + ': the bar, its text and its colour');
      ok(Math.abs(width(L[0]) - inBar(c.rows, G.lines)) < 0.01, 'grain lab, ' + c.name + ': the bar is in proportion to the order lines: ' + width(L[0]));
      eq(co[0], c.kind, 'grain lab, ' + c.name + ': the colour of the callout');
      sayAll(co, c.has, 'grain lab, ' + c.name);
      await noRaw('grain lab, ' + c.name);
    }
    eq(await pills(), ['recorded'], 'grain lab: the note says that the output is recorded');
  });

  // lab 2: three joins that count too much
  await section('fan-out lab', async () => {
    await open('fanlab');
    const cases = [
      { name: 'orders joined to their lines', kind: 'bad', nums: [[n(F.join_total), 'total after the join', 'bad'], [n(F.true_total), 'the true total', 'good'], [F.factor.toFixed(1) + ' times', 'too high', 'bad']],
        head: ['store', 'order totals after the join', 'line amounts'], rows: [['Austin', n(F.tiny_wrong.Austin), n(F.tiny_right.Austin)], ['Boston', n(F.tiny_wrong.Boston), n(F.tiny_right.Boston)]],
        bars: [['after the join', F.join_total, 'bad'], ['true total', F.true_total, 'good']], has: [n(F.join_rows), n(F.join_total), n(F.true_total), 'once for each of its lines'] },
      { name: 'sales and refunds on one order', kind: 'bad', nums: [[n(F.chasm_sales), 'sales, joined directly', 'bad'], [n(F.pre_sales), 'sales, added up first', 'good'], [n(F.chasm_refunds), 'refunds, joined directly', 'bad'], [n(F.pre_refunds), 'refunds, added up first', 'good']],
        head: ['measure', 'joined directly', 'added up per order first'], rows: [['sales', n(F.chasm_sales), n(F.pre_sales)], ['refunds', n(F.chasm_refunds), n(F.pre_refunds)]],
        bars: [['refunds, joined directly', F.chasm_refunds, 'bad'], ['refunds, the true value', F.true_refunds, 'good']], has: [n(F.chasm_sales), n(F.pre_sales), n(F.chasm_refunds), n(F.true_refunds), 'both totals were wrong'] },
      { name: 'orders and promotions', kind: 'warn', nums: [[n(F.promo_sum), 'promotions added up', 'bad'], [n(F.promo_orders_total), 'all orders worth', 'good'], [n(F.multi_promo), 'orders with more than one promotion', '']],
        head: ['promotion', 'order totals', 'weighted'], rows: F.promo_table.map(r => [r[0], n(r[1]), n(r[2])]),
        bars: [['promotions added up', F.promo_sum, 'bad'], ['all orders worth', F.promo_orders_total, 'good']], has: [n(F.promo_sum), n(F.promo_orders_total), n(F.promo_weighted_sum), 'weight'] }
    ];
    eq(await chipTexts('fl-k'), cases.map(c => c.name), 'fan-out lab: the chips name the three joins');
    eq(await chipOn('fl-k'), ['0'], 'fan-out lab: it opens on the first join');
    for (let k = 0; k < cases.length; k++) {
      await pick('fl-k', String(k));
      const c = cases[k], b = await bigs(), L = await lanes(), t = (await tables())[0], h = (await heads())[0], co = (await callouts())[0], top = Math.max(...c.bars.map(x => x[1]));
      eq(await chipOn('fl-k'), [String(k)], 'fan-out lab, ' + c.name + ': it is selected');
      eq(b, c.nums, 'fan-out lab, ' + c.name + ': the numbers, their labels and their colours');
      eq(L.map(l => [l[0], l[1], l[2]]), c.bars.map(x => [x[0], n(x[1]), x[2]]), 'fan-out lab, ' + c.name + ': the bars, their texts and their colours');
      c.bars.forEach((x, i) => ok(Math.abs(width(L[i]) - inBar(x[1], top)) < 0.01, 'fan-out lab, ' + c.name + ': bar ' + x[0] + ' is in proportion to the largest: ' + width(L[i])));
      eq(h, c.head, 'fan-out lab, ' + c.name + ': the columns of the table');
      eq(t, c.rows, 'fan-out lab, ' + c.name + ': the rows that the rules give');
      eq(co[0], c.kind, 'fan-out lab, ' + c.name + ': the colour of the callout');
      sayAll(co, c.has, 'fan-out lab, ' + c.name);
      await noRaw('fan-out lab, ' + c.name);
    }
    eq(await pills(), ['recorded'], 'fan-out lab: the note says that the output is recorded');
  });

  // lab 3: four joins to a customer dimension
  await section('history lab', async () => {
    await open('scdlab');
    const gold = (rows) => rows.find(r => r[0] === 'gold')[1];
    const cases = [
      { name: 'type 1: the tier today', rows: S.type1, total: S.type1_total, kind: 'warn', has: [n(S.gross_total), n(gold(S.type1)), n(gold(S.type2)), 'tier **today**'.replace(/\*/g, '')] },
      { name: 'type 2: the tier on the day of the order', rows: S.type2, total: S.type2_total, kind: 'good', has: [n(S.gross_total), 'ASOF', 'not including'] },
      { name: 'type 2, with BETWEEN', rows: S.between, total: S.between_total, kind: 'bad', has: [n(S.between_total - S.gross_total), n(S.between.find(r => r[0] === 'bronze')[2]), '>= valid_from', '< valid_to'] },
      { name: 'type 2, with no date in the join', rows: S.nodates, total: S.nodates_total, kind: 'bad', has: [n(S.nodates_total), (S.nodates_total / S.gross_total).toFixed(1) + ' times', 'needs the date'] }
    ];
    eq(await chipTexts('sl-k'), cases.map(c => c.name), 'history lab: the chips name the four joins');
    eq(await chipOn('sl-k'), ['1'], 'history lab: it opens on the type 2 join');
    for (let k = 0; k < cases.length; k++) {
      await pick('sl-k', String(k));
      const c = cases[k], b = await bigs(), t = (await tables())[0], h = (await heads())[0], co = (await callouts())[0], diff = c.total - S.gross_total, rc = await rowCls();
      eq(await chipOn('sl-k'), [String(k)], 'history lab, ' + c.name + ': it is selected');
      eq(b, [[n(c.total), 'the tiers add up to', diff === 0 ? 'good' : 'bad'], [n(S.gross_total), 'the true total', 'good'], [(diff > 0 ? '+' : '') + n(diff), 'the difference', diff === 0 ? 'good' : 'bad']], 'history lab, ' + c.name + ': the numbers, their labels and their colours');
      eq(h, ['tier', 'gross cents', 'orders'], 'history lab, ' + c.name + ': the columns of the table');
      eq(t, c.rows.map(r => [r[0], n(r[1]), n(r[2])]), 'history lab, ' + c.name + ': the tiers, the revenue and the orders that the rules give');
      eq(rc, c.rows.map(() => (c.kind === 'bad' ? 'dup' : '')), 'history lab, ' + c.name + ': the rows of a join that counts too much are marked');
      eq(co[0], c.kind, 'history lab, ' + c.name + ': the colour of the callout');
      sayAll(co, c.has, 'history lab, ' + c.name);
      ok(t.reduce((a, r) => a + Number(r[1].replace(/,/g, '')), 0) === c.total, 'history lab, ' + c.name + ': the tiers on the screen add up to the first number');
      await noRaw('history lab, ' + c.name);
    }
    eq(await pills(), ['recorded'], 'history lab: the note says that the output is recorded');
  });

  ok(errs.length === 0, 'no console or page errors: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail ? fail + ' lab checks FAILED, ' + pass + ' passed' : pass + ' lab checks passed');
  process.exit(fail ? 1 : 0);
})();
