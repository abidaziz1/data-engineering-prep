// End-to-end test of the 7 labs of the data quality course, in a real browser.
// It opens quality/index.html, clicks every chip of every lab, and compares what the page shows with the recording in quality/js/real.js: the big numbers, their labels and their colours,
// every bar and its width, every table cell, the colour of each explanation and the numbers that it quotes, the note under the lab and the words of the coach.
// This file reads the recording as plain data and shares no code with quality/js/widgets.js, so a lab that picks the wrong column, the wrong colour or a stale label fails here.
// The recording itself is checked by quality/verify/verify_quality.py, which works the numbers out again in plain Python.
// No step may show an HTML tag, a backtick, an asterisk, "undefined" or "NaN" as text.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node quality/verify/e2e_labs.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

global.window = global; global.LAB = {};
(0, eval)(fs.readFileSync(path.join(root, 'quality', 'js', 'real.js'), 'utf8'));
const R = global.LAB.real;
const T = k => R.tables[k].rows, C = k => R.counts[k];
const row = (k, first) => { const r = T(k).find(x => String(x[0]) === String(first)); if (!r) throw new Error('no row ' + first + ' in ' + k); return r; };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));
const n = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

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
  await page.addInitScript(() => { try { localStorage.setItem('dep.quality.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/quality/index.html'); await page.waitForTimeout(300);

  const sceneOf = kind => page.evaluate(k => { let f = null; LAB.chapters.forEach(c => c.scenes.forEach(s => { if (s.type === 'widget' && s.kind === k) f = s.id; })); return f; }, kind);
  const open = async kind => { const id = await sceneOf(kind); ok(!!id, 'the course has a lab of kind ' + kind); await page.evaluate(k => { location.hash = k + ':0'; }, id); await page.waitForTimeout(150); };
  const pick = async (act, v) => { await page.click('[data-act="' + act + '"][data-v="' + v + '"]'); await page.waitForTimeout(12); };
  const bigs = () => page.$$eval('.lab .big', els => els.map(e => [e.querySelector('b').textContent, e.querySelector('span').textContent, [...e.classList].filter(c => c !== 'big' && c !== 'long').join(' ')]));
  const chipOn = act => page.$$eval('[data-act="' + act + '"].on', els => els.map(e => e.getAttribute('data-v')));
  const chipTexts = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.innerText.trim()));
  const chipValues = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.getAttribute('data-v')));
  const callouts = () => page.$$eval('.lab .callout', els => els.map(e => [e.className.replace('callout', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
  const lanes = () => page.$$eval('.lab .lane', els => els.map(l => [l.querySelector('.lane-n').textContent, l.querySelector('.lane-v').textContent, l.querySelector('i').className.trim(), l.querySelector('i').getAttribute('style')]));
  const tables = () => page.$$eval('.lab .tbl', ts => ts.map(t => [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(td => td.innerText.trim()))));
  const heads = () => page.$$eval('.lab .tbl', ts => ts.map(t => [...t.querySelectorAll('thead th')].map(th => th.innerText.trim())));
  const rowCls = () => page.$$eval('.lab .tbl tbody tr', rs => rs.map(r => r.className.trim()));
  const pills = () => page.$$eval('.lab .lab-note .pill', els => els.map(e => e.innerText.trim().toLowerCase()));       // the style sheet prints them in capitals
  const noteText = () => page.$eval('.lab .lab-note', e => e.innerText.replace(/\s+/g, ' ').trim());
  const bubble = () => page.$eval('#bubble', e => e.innerText.replace(/\s+/g, ' ').trim());
  const noRaw = async where => {
    const t = await page.$eval('.lab', el => el.innerText) + ' ' + await bubble();
    ok(!/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/.test(t), where + ' shows no raw markup, undefined or NaN: ' + (t.match(/[`]|\*\*|<\/?[a-z][a-z0-9]*[ >]|undefined|NaN|\[object Object\]/) || [''])[0]);
  };
  const width = l => +/width:([\d.]+)%/.exec(l[3])[1];
  const inBar = (v, max) => Math.max(1, Math.min(100, v / max * 100));
  const section = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL:', name, 'threw', String(e.message).split('\n')[0]); } };
  const sayAll = (text, words, where) => words.forEach(w => ok(text.includes(w), where + ': the text says "' + w + '": ' + text.slice(0, 200)));

  // ---- lab 1: which check finds which defect ----------------------------------------------------------------------------------------------------------------------
  await section('profile lab', async () => {
    await open('proflab');
    const dims = ['completeness', 'uniqueness', 'validity', 'accuracy', 'consistency', 'timeliness'];
    const feed = C('feed'), pr = C('profile'), checks = T('profile.checks'), fresh = T('profile.freshness');
    const find = name => checks.find(r => r[1] === name);
    eq(await chipTexts('pl-k'), dims, 'profile lab: the chips name the six dimensions');
    eq(await chipOn('pl-k'), ['accuracy'], 'profile lab: it opens on accuracy');
    sayAll(await bubble(), [feed.defects + ' planted defects of ' + feed.kinds + ' kinds'], 'profile lab, the coach');
    const phrases = {
      completeness: ['found ' + find('customer_id missing outside the store channel')[4] + ' of ' + find('customer_id missing outside the store channel')[3], 'day with no rows at all'],
      uniqueness: [n(feed.rows) + ' rows and ' + n(feed.distinct) + ' distinct order ids', n(feed.rows - feed.distinct) + ' rows are repeats'],
      validity: ['found ' + find('status is outside the allowed list')[4] + ' rows: ' + feed.truth.status_case + ' with another case, ' + feed.truth.status_space + ' with a space and ' + feed.truth.status_alias + ' with an alias', 'Four rules'],
      accuracy: ['found ' + feed.truth.mismatch + ' planted mismatches and ' + find('amount differs from the payment system')[5] + ' more rows', 'the ' + feed.truth.negative + ' negative amounts', 'the ' + n(pr.unit_change) + ' web orders', 'about 100 times too small'],
      consistency: [find('store_id has no row in stores')[4] + ' orders point to store 99', find('payment has no order')[4] + ' payments belong to an order that never arrived', 'lost 14 February', 'holds ' + feed.lost_orders + ' orders'],
      timeliness: ['The orders feed is ' + fresh[0][1] + ' hours old against a limit of ' + fresh[0][2], 'The payments feed is ' + fresh[1][1] + ' hours old, so it is late']
    };
    for (const d of dims) {
      await pick('pl-k', d);
      eq(await chipOn('pl-k'), [d], 'profile lab, ' + d + ': it is selected');
      if (d === 'timeliness') {
        eq(await bigs(), [[fresh[0][1] + ' h', 'orders feed, limit ' + fresh[0][2] + ' h', 'good'], [fresh[1][1] + ' h', 'payments feed, limit ' + fresh[1][2] + ' h', 'bad']], 'profile lab, timeliness: the two ages, their limits and their colours');
        eq(await heads(), [['feed', 'hours since the load', 'limit in hours', 'verdict']], 'profile lab, timeliness: the columns');
        eq(await tables(), [fresh.map(r => r.map(String))], 'profile lab, timeliness: the rows');
        eq(await rowCls(), fresh.map(r => r[3] === 'LATE' ? 'dup' : ''), 'profile lab, timeliness: only the late feed is marked');
      } else {
        const rows = checks.filter(r => r[0] === d), sum = i => rows.reduce((a, r) => a + r[i], 0);
        eq(await bigs(), [[n(sum(2)), 'rows that fail', ''], [n(sum(4)) + ' of ' + n(sum(3)), 'planted defects found', sum(4) === sum(3) ? 'good' : 'bad'], [n(sum(5)), 'other defects also caught', sum(5) ? 'good' : ''], [n(sum(6)), 'false alarms', sum(6) === 0 ? 'good' : 'bad']], 'profile lab, ' + d + ': the numbers, their labels and their colours');
        eq(await heads(), [['check', 'failing', 'planted', 'found', 'also wrong']], 'profile lab, ' + d + ': the columns');
        eq(await tables(), [rows.map(r => [r[1], n(r[2]), n(r[3]), n(r[4]), n(r[5])])], 'profile lab, ' + d + ': one row for each check of the dimension');
      }
      const co = await callouts();
      eq(co.length, 1, 'profile lab, ' + d + ': one explanation');
      eq(co[0][0], d === 'accuracy' ? 'warn' : 'good', 'profile lab, ' + d + ': the colour of the explanation');
      sayAll(co[0][1], phrases[d], 'profile lab, ' + d);
      await noRaw('profile lab, ' + d);
    }
    eq(await pills(), ['recorded'], 'profile lab: the note says that the output is recorded');
    sayAll(await noteText(), ['profile.py', 'DuckDB ' + R.meta.duckdb], 'profile lab, the note');
  });

  // ---- lab 2: severity and a circuit breaker -----------------------------------------------------------------------------------------------------------------------
  await section('gate lab', async () => {
    await open('gatelab');
    const P = T('gate.policy'), K = C('gate'), unit = C('profile').unit_change;
    eq(await chipTexts('gl-sev'), ['warn', 'error'], 'gate lab: the severity chips');
    eq(await chipTexts('gl-stop'), ['1%', '3%', '5%', '10%'], 'gate lab: the limit chips');
    eq([await chipOn('gl-sev'), await chipOn('gl-stop')], [['warn'], ['5']], 'gate lab: it opens on a warning and a limit of 5%');
    eq(P.length, 8, 'the recording holds the 8 settings of the lab');
    sayAll(await bubble(), ['The same nine rules, run eight ways'], 'gate lab, the coach');
    for (const sev of ['warn', 'error']) {
      for (const stop of ['1', '3', '5', '10']) {
        await pick('gl-sev', sev); await pick('gl-stop', stop);
        const r = P.find(x => x[0] === sev && x[1] === stop + '%'), halt = r[4] === 'STOP', where = 'gate lab, ' + sev + ' at ' + stop + '%';
        eq(await bigs(), [[r[4], 'what the gate does', halt ? 'bad' : 'good'], [r[3], 'of the rows quarantined (limit ' + stop + '%)', ''], [n(r[5]), 'rows published', halt ? 'bad' : ''], [n(r[7]), 'published rows with a defect', r[7] === 0 ? 'good' : 'bad']], where + ': the numbers, their labels and their colours');
        const L = await lanes();
        eq(L.map(l => [l[0], l[1], l[2]]), [['quarantined', n(r[2]) + ' of ' + n(K.staged), 'bad'], ['published', n(r[5]) + ' of ' + n(K.staged), 'good'], ['no gate: defects published', n(K.no_gate_defective) + ' rows', 'bad']], where + ': the bars, their texts and their colours');
        [r[2], r[5], K.no_gate_defective].forEach((v, k) => ok(Math.abs(width(L[k]) - inBar(v, K.staged)) < 0.01, where + ': bar ' + (k + 1) + ' is in proportion to the staged rows: ' + width(L[k])));
        const co = await callouts();
        eq(co[0][0], halt ? 'warn' : 'good', where + ': the colour of the explanation');
        if (halt) sayAll(co[0][1], ['The quarantined share, ' + r[3] + ', is above the limit of ' + stop + '%, so the breaker stops', 'Nothing is published'], where);
        else if (sev === 'warn') sayAll(co[0][1], ['With the payment rule as a warning, ' + n(r[2]) + ' rows are quarantined (' + r[3] + ')', n(r[5]) + ' rows are published', n(r[7]) + ' of them still carry a defect and a flag'], where);
        else sayAll(co[0][1], ['With the payment rule as an error, ' + n(r[2]) + ' rows are quarantined (' + r[3] + ')', 'including the ' + n(unit) + ' web orders in the wrong unit', n(r[5]) + ' rows are published with ' + n(r[7]) + ' flagged rows'], where);
        eq([await chipOn('gl-sev'), await chipOn('gl-stop')], [[sev], [stop]], where + ': both chips are selected');
        await noRaw(where);
      }
    }
    eq(await pills(), ['recorded'], 'gate lab: the note says that the output is recorded');
    sayAll(await noteText(), ['The staged table has ' + n(K.staged) + ' rows', 'all ' + n(K.no_gate_published) + ' rows are published and ' + n(K.no_gate_defective) + ' of them are defective'], 'gate lab, the note');
  });

  // ---- lab 3: drift of the amounts, against what chance gives ------------------------------------------------------------------------------------------------
  await section('drift lab', async () => {
    await open('driftlab');
    const K = C('gate'), D = T('gate.drift_channels'), Z = T('gate.drift_noise');
    const cases = [{ name: 'all orders', psi: K.psi_all, now: K.drift_now, before: K.drift_mean_before, after: K.drift_mean_now }].concat(D.map(r => ({ name: r[0], psi: r[1], now: r[2], before: r[3], after: r[4] })));
    eq(await chipTexts('dl-k'), ['all orders', 'app', 'store', 'web'], 'drift lab: the chips name the groups');
    eq(await chipOn('dl-k'), ['0'], 'drift lab: it opens on all orders');
    sayAll(await bubble(), ['fell by ' + Math.abs(K.drift_mean_change) + '%', 'what chance alone gives'], 'drift lab, the coach');
    for (let k = 0; k < cases.length; k++) {
      await pick('dl-k', String(k));
      const c = cases[k], z = Z.find(x => x[0] === c.name), v = c.psi < 0.10 ? 'steady' : c.psi <= 0.25 ? 'moderate' : 'large', outside = c.psi > z[3], where = 'drift lab, ' + c.name;
      eq(z[1], c.now, where + ': the window of the chance test is the window of the drift test');
      eq(await bigs(), [[c.psi.toFixed(3), 'PSI', v === 'large' ? 'bad' : v === 'moderate' ? '' : 'good'], [v, 'rule of thumb: 0.10 and 0.25', ''], [n(c.before) + ' to ' + n(c.after), 'mean amount in cents, before and now', ''], [n(c.now), 'orders in the current window', ''],
        [z[3].toFixed(3), 'chance level (95th percentile)', outside ? 'bad' : 'good']], where + ': the numbers, their labels and their colours');
      const L = await lanes(), top = Math.max(c.psi, z[3]);
      eq(L.map(l => [l[0], l[1], l[2]]), [['PSI now', c.psi.toFixed(3), outside ? 'bad' : 'good'], ['chance (95th percentile)', z[3].toFixed(3), '']], where + ': the two bars, their texts and their colours');
      [c.psi, z[3]].forEach((val, j) => ok(Math.abs(width(L[j]) - inBar(val, top)) < 0.01, where + ': bar ' + (j + 1) + ' is in proportion to the larger of the two: ' + width(L[j])));
      const co = await callouts();
      eq(co[0][0], outside ? 'bad' : 'good', where + ': the colour of the explanation');
      if (c.name === 'all orders') sayAll(co[0][1], [n(K.drift_base) + ' orders before 25 March', n(K.drift_now) + ' since', 'from ' + n(K.drift_mean_before) + ' to ' + n(K.drift_mean_now) + ' (' + K.drift_mean_change + '%)', 'the PSI is ' + K.psi_all, 'gives ' + z[2].toFixed(3) + ' on average and ' + z[3].toFixed(3) + ' at the 95th percentile', 'far outside chance'], where);
      else if (c.name === 'web') sayAll(co[0][1], ['PSI of ' + c.psi.toFixed(3), 'from ' + n(c.before) + ' to ' + n(c.after) + ' cents', 'These ' + n(c.now) + ' orders', 'about 100 times too small', 'stays below ' + z[3].toFixed(3) + ' in 95 of 100 windows of this size'], where);
      else sayAll(co[0][1], ['PSI of ' + c.psi.toFixed(3) + ', which the rule of thumb calls ' + v, 'from ' + n(c.before) + ' to ' + n(c.after) + ' cents in a window of ' + n(c.now) + ' orders', 'above 0.10 in ' + z[4] + '% of random splits', 'mean ' + z[2].toFixed(3) + ', 95th percentile ' + z[3].toFixed(3), 'inside the noise'], where);
      eq(await chipOn('dl-k'), [String(k)], where + ': it is selected');
      await noRaw(where);
    }
    eq(await pills(), ['recorded', 'computed'], 'drift lab: the note says what is recorded and what is computed');
    sayAll(await noteText(), ['2,000 random splits', 'common practice and not a standard'], 'drift lab, the note');
  });

  // ---- lab 4: a change to a contract ------------------------------------------------------------------------------------------------------------------------------
  await section('contract lab', async () => {
    await open('contractlab');
    const rows = T('contract.changes'), K = C('contract'), verdicts = ['safe', 'warn', 'breaking'];
    const BUMP = { safe: 'a minor version, or a patch', warn: 'a minor version, with a note to the consumers', breaking: 'a major version' };
    const count = v => rows.filter(r => r[1] === v).length;
    eq(rows.length, 13, 'the recording holds 13 changes');
    eq(await chipTexts('cl-k'), verdicts.map(v => v + ' (' + count(v) + ')'), 'contract lab: the chips and the number of changes behind each');
    eq(await chipOn('cl-k'), ['breaking'], 'contract lab: it opens on the breaking changes');
    sayAll(await bubble(), ['I compared ' + rows.length + ' changes'], 'contract lab, the coach');
    for (const v of verdicts) {
      await pick('cl-k', v);
      const shown = rows.filter(r => r[1] === v), where = 'contract lab, ' + v;
      eq(await bigs(), [[String(count(v)), 'changes with this verdict', v === 'breaking' ? 'bad' : 'good'], [BUMP[v], 'what the version number does', '']], where + ': the numbers, their labels and their colours');
      eq(await heads(), [['change', 'who breaks']], where + ': the columns');
      eq(await tables(), [shown.map(r => [r[0], r[3]])], where + ': every change with this verdict and nobody else, with who breaks');
      eq(await rowCls(), shown.map(r => /nobody/.test(r[3]) ? '' : 'dup'), where + ': a change that breaks somebody is marked');
      const co = await callouts();
      eq(co[0][0], v === 'safe' ? 'good' : v === 'warn' ? 'warn' : 'bad', where + ': the colour of the explanation');
      sayAll(co[0][1], { safe: ['cannot break a consumer', 'minor'], warn: ['can break a CASE that has no ELSE', 'names the consumers'], breaking: ['major version', 'the grain change breaks both'] }[v], where);
      await noRaw(where);
    }
    eq(rows.filter(r => r[1] === 'breaking' && /marketing/.test(r[3])).map(r => r[0]), ['drop the column email', 'one row for each order line, not each order'], 'the recording names marketing for the two changes that touch email and the grain');
    eq(await pills(), ['recorded'], 'contract lab: the note says that the output is recorded');
    sayAll(await noteText(), ['jsonschema ' + R.meta.jsonschema, K.name, 'version ' + K.version, K.owner], 'contract lab, the note');
  });

  // ---- lab 5: who is hit when a column changes --------------------------------------------------------------------------------------------------------------------
  await section('lineage lab', async () => {
    await open('lineagelab');
    const I = T('lineage.impact'), Rch = T('lineage.reach');
    eq(await chipValues('ll-k'), I.map(r => r[0]), 'lineage lab: one chip for each column of raw_orders, in the order of the recording');
    eq(await chipOn('ll-k'), ['amount_cents'], 'lineage lab: it opens on amount_cents');
    sayAll(await bubble(), ['raw_orders feeds five more tables'], 'lineage lab, the coach');
    for (const r of I) {
      await pick('ll-k', r[0]);
      const reach = Rch.filter(x => x[0] === r[0]), where = 'lineage lab, ' + r[0];
      eq(await bigs(), [[String(r[1]), 'tables a table-level tool warns about', 'bad'], [String(r[2]), 'columns that really use it', r[2] ? 'good' : ''], [String(r[3]), 'tables that hold them', '']], where + ': the numbers, their labels and their colours');
      const t = await tables();
      if (reach.length) { eq(t, [reach.map(x => [String(x[1]), x[2]])], where + ': every column that it reaches, with the number of hops'); eq(await heads(), [['hops', 'reaches']], where + ': the columns'); eq(reach.length, r[2], where + ': the table lists the columns that the number counts'); }
      else eq(t, [], where + ': no table when nothing downstream reads the column');
      const co = await callouts();
      eq(co[0][0], r[2] === 0 ? 'warn' : 'good', where + ': the colour of the explanation');
      if (r[2] === 0) sayAll(co[0][1], ['Nothing downstream reads ' + r[0], 'warn the owners of ' + r[1] + ' tables'], where);
      else sayAll(co[0][1], ['If ' + r[0] + ' changes, ' + r[2] + ' columns in ' + r[3] + ' tables are affected', 'warns about ' + r[1] + ' tables', r[1] === r[3] ? 'the same ones here' : 'more than the ones that use the column'], where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'lineage lab: the note says that the output is recorded');
    sayAll(await noteText(), ['sqlglot ' + R.meta.sqlglot, 'read the six models'], 'lineage lab, the note');
  });

  // ---- lab 6: groups of people, k-anonymity ------------------------------------------------------------------------------------------------------------------------
  await section('privacy lab', async () => {
    await open('privlab');
    const Kt = T('privacy.k'), P = C('privacy'), PEOPLE = P.plain_total;
    eq(await chipTexts('pk-k'), Kt.map(r => r[0]), 'privacy lab: the chips name the four levels of detail');
    eq(await chipOn('pk-k'), ['1'], 'privacy lab: it opens on the second level');
    sayAll(await bubble(), ['A table of ' + PEOPLE + ' people', 'below 8'], 'privacy lab, the coach');
    for (let k = 0; k < Kt.length; k++) {
      await pick('pk-k', String(k));
      const r = Kt[k], risky = r[4] > 0 || r[2] < 8, where = 'privacy lab, ' + r[0];
      eq(await bigs(), [[n(r[1]), 'groups', ''], [n(r[2]), 'smallest group (k)', r[2] >= 8 ? 'good' : 'bad'], [n(r[3]), 'largest group', ''], [n(r[4]), 'people in a group below 8', r[4] === 0 ? 'good' : 'bad']], where + ': the numbers, their labels and their colours');
      const L = await lanes();
      eq(L.map(l => [l[0], l[1], l[2]]), [['people in a small group', n(r[4]) + ' of ' + PEOPLE, r[4] ? 'bad' : 'good']], where + ': the bar, its text and its colour');
      ok(Math.abs(width(L[0]) - inBar(r[4], PEOPLE)) < 0.01, where + ': the bar is in proportion to the people: ' + width(L[0]));
      const co = await callouts();
      eq(co[0][0], risky ? 'warn' : 'good', where + ': the colour of the explanation');
      if (k === 0) sayAll(co[0][1], [n(r[1]) + ' groups for ' + PEOPLE + ' people, so every group has ' + r[2] + ' person', 'fingerprint'], where);
      else if (k === 3) sayAll(co[0][1], ['makes ' + r[1] + ' groups of ' + n(r[2])], where);
      else sayAll(co[0][1], ['The smallest group has ' + r[2] + ' people', r[4] + ' people still sit in a group below 8', 'removes ' + P.k_removed + ' groups and leaves ' + P.k_left + ' people of ' + PEOPLE], where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'privacy lab: the note says that the output is recorded');
    sayAll(await noteText(), ['privacy.py', 'k-anonymity'], 'privacy lab, the note');
  });

  // ---- lab 7: a plain hash and a keyed token --------------------------------------------------------------------------------------------------------------------------
  await section('hash lab', async () => {
    await open('hashlab');
    const P = C('privacy');
    eq(await chipTexts('hl-k'), ['plain SHA-256 of the email', 'a keyed token (HMAC)'], 'hash lab: the two ways to hide an email');
    eq(await chipOn('hl-k'), ['0'], 'hash lab: it opens on the plain hash');
    sayAll(await bubble(), ['I attacked both with ' + n(P.guesses) + ' guessed addresses'], 'hash lab, the coach');
    const cases = [
      { found: P.plain_found, join: P.join_email, kind: 'bad', say: ['found ' + P.plain_found + ' of ' + P.plain_total + ' hashes of the table', n(P.guesses) + ' guessed addresses', 'the same for everyone'] },
      { found: P.keyed_found, join: P.join_token, kind: 'good', say: ['found ' + P.keyed_found + ' of ' + P.plain_total, 'gave ' + n(P.join_token) + ' rows, the same as on the email', P.token, P.token_other_key] }
    ];
    for (let k = 0; k < cases.length; k++) {
      await pick('hl-k', String(k));
      const c = cases[k], where = 'hash lab, ' + (k ? 'a keyed token' : 'a plain hash');
      eq(await bigs(), [[c.found + ' of ' + P.plain_total, 'hashes the attacker found', c.found ? 'bad' : 'good'], [n(c.join), 'order rows that still join to a customer', 'good'], [c.kind === 'bad' ? 'no key needed' : 'key needed', 'what the attacker needs', c.kind === 'bad' ? 'bad' : 'good']], where + ': the numbers, their labels and their colours');
      const co = await callouts();
      eq(co[0][0], c.kind, where + ': the colour of the explanation');
      sayAll(co[0][1], c.say, where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'hash lab: the note says that the output is recorded');
    sayAll(await noteText(), ['privacy.py', 'hashlib', 'made-up'], 'hash lab, the note');
  });

  ok(errs.length === 0, 'no console error or page error in the whole run: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail ? fail + ' FAILED, ' + pass + ' passed' : 'all ' + pass + ' checks passed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('crashed:', e); process.exit(2); });
