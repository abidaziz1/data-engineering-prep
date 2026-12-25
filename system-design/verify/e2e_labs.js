// End-to-end test of the 7 labs of the system design course, in a real browser.
// It opens system-design/index.html, clicks every chip of every lab, and compares what the page shows with the recording in system-design/js/real.js: the big numbers, their labels and colours,
// every bar and its width, every table cell and the colour of each row, the chart of the queue, the colour of each explanation and the numbers that it quotes, and the note under the lab.
// This file reads the recording as plain data and shares no code with system-design/js/widgets.js, so a lab that picks the wrong column, the wrong colour or a stale label fails here.
// The recording itself is checked by system-design/verify/verify_system_design.py, which works the numbers out again in plain Python.
// No state may show an HTML tag, a backtick, an asterisk, "undefined" or "NaN" as text.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node system-design/verify/e2e_labs.js [sizelab chainlab windowlab layoutlab semlab costlab alertlab]     (no name: all seven)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const ONLY = process.argv.slice(2);

global.window = global; global.LAB = {};
(0, eval)(fs.readFileSync(path.join(root, 'system-design', 'js', 'real.js'), 'utf8'));
const R = global.LAB.real;
const T = k => R.tables[k].rows, C = k => R.counts[k];
const obj = (k, first) => { const t = R.tables[k], r = t.rows.find(x => String(x[0]) === String(first)); if (!r) throw new Error('no row ' + first + ' in ' + k); const o = {}; t.cols.forEach((c, i) => { o[c] = r[i]; }); return o; };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));
const n = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const one = v => String(Number(Number(v).toFixed(1)));                                    // 47.0 prints as 47, 4.1 as 4.1
const hh = h => String(h).padStart(2, '0') + ':00';
const U = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'];
// decimal units, three significant digits: 22310783 is 22.3 MB, 1115539150 is 1.12 GB, 99.96 kB is 100 kB
function bytes3(b) {
  let v = Number(b), i = 0;
  while (v >= 1000 && i < 5) { v /= 1000; i++; }
  if (i === 0) return String(Math.round(v)) + ' B';
  const s = v.toPrecision(3);
  if (/e/.test(s) || (parseFloat(s) >= 1000 && i < 5)) return bytes3(parseFloat(v.toPrecision(3)) * Math.pow(1000, i));
  return s + ' ' + U[i];
}
// a length of time: 45 s, 5 min 30 s, 9 h 6 min
function dur(sec) {
  sec = Math.round(sec);
  if (sec < 60) return sec + ' s';
  if (sec < 3600) return Math.floor(sec / 60) + ' min' + (sec % 60 ? ' ' + (sec % 60) + ' s' : '');
  let h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  if (m === 60) { h++; m = 0; }
  return h + ' h' + (m ? ' ' + m + ' min' : '');
}
const usd = x => '$' + (x >= 100 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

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
  await page.addInitScript(() => { try { localStorage.setItem('dep.system-design.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/system-design/index.html'); await page.waitForTimeout(300);

  const sceneOf = kind => page.evaluate(k => { let f = null; LAB.chapters.forEach(c => c.scenes.forEach(s => { if (s.type === 'widget' && s.kind === k) f = s.id; })); return f; }, kind);
  const open = async kind => { const id = await sceneOf(kind); ok(!!id, 'the course has a lab of kind ' + kind); await page.evaluate(k => { location.hash = k + ':0'; }, id); await page.waitForTimeout(150); };
  const pick = async (act, v) => { await page.click('[data-act="' + act + '"][data-v="' + v + '"]'); await page.waitForTimeout(8); };
  const bigs = () => page.$$eval('.lab .big', els => els.map(e => [e.querySelector('b').textContent, e.querySelector('span').textContent, [...e.classList].filter(c => c !== 'big' && c !== 'long' && c !== 'mid').join(' ')]));
  const chipOn = act => page.$$eval('[data-act="' + act + '"].on', els => els.map(e => e.getAttribute('data-v')));
  const chipTexts = act => page.$$eval('[data-act="' + act + '"]', els => els.map(e => e.innerText.trim()));
  const callouts = () => page.$$eval('.lab .callout', els => els.map(e => [e.className.replace('callout', '').trim(), e.innerText.replace(/\s+/g, ' ').trim()]));
  const lanes = () => page.$$eval('.lab .lane', els => els.map(l => [l.querySelector('.lane-n').textContent, l.querySelector('.lane-v').textContent, l.querySelector('i').className.trim(), +/width:([\d.]+)%/.exec(l.querySelector('i').getAttribute('style'))[1]]));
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
  const inBar = (v, max) => v === 0 ? 0 : Math.max(1, Math.min(100, v / max * 100));         // a bar with a value is at least 1% wide, and a bar with none is empty
  const section = async (name, fn) => {
    if (ONLY.length && !ONLY.includes(name)) return;
    try { await fn(); } catch (e) { fail++; console.log('FAIL:', name, 'threw', String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); }
  };
  const sayAll = (text, words, where) => words.forEach(w => ok(text.includes(w), where + ': the text says "' + w + '": ' + text.slice(0, 300)));
  const near = (a, b) => Math.abs(a - b) < 0.011;

  // ---- lab 1: size it ---------------------------------------------------------------------------------------------------------------------------------------------
  await section('sizelab', async () => {
    await open('sizelab');
    const SC = ['today', 'year 3', 'global'], PK = [['hour', 'busiest hour', 3600], ['five minutes', 'busiest five minutes', 300], ['minute', 'busiest minute', 60], ['second', 'busiest second', 1]];
    const FM = [['json lines', 'JSON lines'], ['avro, deflate', 'Avro, deflate'], ['parquet, zstd', 'Parquet, zstd']], KEEP = [7, 30, 395], CP = [1, 3];
    const todayEvents = C('ladder').events_today, json = obj('formats.sizes', 'json lines').per_event, parq = obj('formats.sizes', 'parquet, zstd').per_event;
    eq(await chipTexts('sz-sc'), SC.map(k => k + ' (' + n(obj('ladder', k).stores) + ' stores)'), 'size lab: the three scales and their stores');
    eq(await chipTexts('sz-pk'), PK.map(p => p[1]), 'size lab: the four peaks');
    eq(await chipTexts('sz-fm'), FM.map(f => f[1]), 'size lab: the three formats');
    eq(await chipTexts('sz-keep'), KEEP.map(k => k + ' days'), 'size lab: the three times to keep');
    eq(await chipTexts('sz-cp'), ['1 copy', '3 copies'], 'size lab: one or three copies');
    eq([await chipOn('sz-sc'), await chipOn('sz-pk'), await chipOn('sz-fm'), await chipOn('sz-keep'), await chipOn('sz-cp')], [['year 3'], ['minute'], ['parquet, zstd'], ['395'], ['1']], 'size lab: it opens on year 3, the busiest minute, Parquet with zstd, 395 days and one copy');
    sayAll(await bubble(), ['Brewline today, in year 3 and at global size', 'the rate a design must survive'], 'size lab, the coach');
    let states = 0;
    for (const sc of SC) for (const [pk, pkName, secs] of PK) for (const [fm, fmName] of FM) for (const keep of KEEP) for (const cp of CP) {
      await pick('sz-sc', sc); await pick('sz-pk', pk); await pick('sz-fm', fm); await pick('sz-keep', keep); await pick('sz-cp', cp);
      const L = obj('ladder', sc), P = obj('traffic.today', pk), F = obj('formats.sizes', fm), where = 'size lab, ' + [sc, pk, fm, keep, cp].join(', ');
      const perDay = L.events_per_day, avg = Math.round(perDay / 86400 * 10) / 10, mult = perDay / todayEvents;
      const peak = Math.round(P.events * mult / secs * 10) / 10, bT = Math.round(F.per_event * 10);
      const dayBytes = Number(BigInt(perDay) * BigInt(bT) / 10n), kept = Number(BigInt(perDay) * BigInt(keep) * BigInt(cp) * BigInt(bT) / 10n), bps = peak * bT / 10;
      ok(avg === L.avg_per_s, where + ': the average of the recorded ladder is the day over 86,400 seconds');
      if (pk === 'minute') ok(peak === L.peak_per_s, where + ': the busiest minute of the recorded ladder is the busiest minute of today times the scale');
      eq(await bigs(), [[n(perDay), 'events a day', ''], [n(avg), 'events a second, on average', ''], [n(peak), 'events a second at the ' + pkName + ' (' + one(P.times_average) + ' times the average)', 'warn'],
        [bytes3(dayBytes), 'a day, as ' + fmName, ''], [bytes3(kept), 'kept for ' + keep + ' days, ' + cp + (cp === 1 ? ' copy' : ' copies'), ''], [bytes3(bps) + '/s', 'written at the ' + pkName, '']], where + ': the six numbers, their labels and their colours');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0], ['tip', 'At ' + sc + ' size the ' + pkName + ' brings ' + n(peak) + ' events a second, ' + one(P.times_average) + ' times the average of ' + n(avg) + '. A design that is sized for the average falls behind at every peak. As ' + fmName + ' an event takes ' + one(F.per_event) +
        ' bytes. JSON lines take ' + one(json / parq) + ' times the bytes of Parquet with zstd.'], where + ': the explanation');
      eq([await chipOn('sz-sc'), await chipOn('sz-pk'), await chipOn('sz-fm'), await chipOn('sz-keep'), await chipOn('sz-cp')], [[sc], [pk], [fm], [String(keep)], [String(cp)]], where + ': the five chips are selected');
      if (states % 9 === 0) await noRaw(where);
      states++;
    }
    eq(states, 3 * 4 * 3 * 3 * 2, 'size lab: all 216 states were tried');
    eq(await pills(), ['recorded', 'computed'], 'size lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['traffic.py', 'formats.py', 'Year 3 is 50 times today', 'Global is 100 times year 3', 'These two factors are assumptions of the course'], 'size lab, the note');
  });

  // ---- lab 2: a consumer that falls behind --------------------------------------------------------------------------------------------------------------------------
  await section('chainlab', async () => {
    await open('chainlab');
    const B = C('backlog'), rows = T('backlog.consumers'), avgRate = B.events / 86400;
    eq(await chipTexts('ch-c'), rows.map(r => r[0] + ' a second'), 'queue lab: the six consumer speeds');
    eq(await chipOn('ch-c'), ['14'], 'queue lab: it opens on the speed of 14 events a second');
    sayAll(await bubble(), ['One day of Brewline at today\'s size', 'how far behind it falls'], 'queue lab, the coach');
    const W = 720, H = 220, l = 56, r_ = 12, t = 14, b = 28, pw = W - l - r_, ph = H - t - b;
    for (const row of rows) {
      const [cap, most, longest, at, over, empty] = row;
      await pick('ch-c', cap);
      const where = 'queue lab, ' + cap + ' a second', curve = B.curve[String(cap)], mx = Math.max(...curve), N = curve.length;
      const util = Math.round(avgRate / cap * 1000) / 10, cls = longest > 600 ? 'bad' : longest > 60 ? '' : 'good';
      eq(N, 180, where + ': the recorded curve has one point for each ten minutes of 30 hours');
      eq(await bigs(), [[n(most), 'most events waiting', cls], [longest ? dur(longest) : 'none', 'longest wait before an event is handled', cls], [at, 'time of the longest wait', ''], [dur(over), 'time with a wait over a minute', over ? 'bad' : 'good'],
        [empty, 'queue empty for good from', ''], [one(util) + '%', 'busy on average, at ' + one(avgRate) + ' events a second', '']], where + ': the six numbers, their labels and their colours');
      // the chart: the path of the recorded curve, the labels of the two axes, and the mark of the longest wait
      const X = k => l + pw * k / N, Y = v => mx > 0 ? t + ph - ph * v / mx : t + ph;
      let d = 'M' + X(0).toFixed(1) + ' ' + Y(0).toFixed(1); curve.forEach((v, k) => { d += ' L' + X(k + 1).toFixed(1) + ' ' + Y(v).toFixed(1); }); d += ' L' + X(N).toFixed(1) + ' ' + Y(0).toFixed(1) + ' Z';
      const svg = await page.$eval('svg.chart', s => ({ d: s.querySelector('path.area').getAttribute('d'), cls: s.querySelector('path.area').getAttribute('class'), texts: [...s.querySelectorAll('text')].map(x => x.textContent), marks: [...s.querySelectorAll('line.mark')].map(x => x.getAttribute('x1')) }));
      eq(svg.d, d, where + ': the path of the chart is the recorded curve');
      eq(svg.cls, 'area ' + cls, where + ': the colour of the chart');
      eq(svg.texts, ['00:00', '06:00', '12:00', '18:00', '00:00', '06:00', '0', n(mx)], where + ': the labels of the chart');
      const m = /^(\d\d):(\d\d):(\d\d)/.exec(at), mark = longest && m ? ((+m[1] * 3600 + +m[2] * 60 + +m[3]) / 600) : null;
      eq(svg.marks, mark === null ? [] : [X(mark).toFixed(1)], where + ': the mark of the longest wait');
      const co = await callouts(), kind = longest > 60 ? (longest > 600 ? 'bad' : 'warn') : 'good';
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], kind, where + ': the colour of the explanation');
      if (cap === rows[0][0]) sayAll(co[0][1], ['A consumer as fast as the average (' + one(avgRate) + ' events a second) never catches up', 'a queue of ' + n(most) + ' events', 'up to ' + dur(longest), 'only at ' + empty], where);
      else if (cap === rows[rows.length - 1][0]) sayAll(co[0][1], ['as fast as the busiest second never waits', 'busy ' + one(util) + '% of the time'], where);
      else if (longest > 60) sayAll(co[0][1], ['faster than the average and still falls behind in the morning', 'up to ' + dur(longest), dur(over) + ' of the day over a minute behind'], where);
      else sayAll(co[0][1], ['keeps up: the longest wait is ' + dur(longest), 'busy ' + one(util) + '% of the time on average'], where);
      await noRaw(where);
    }
    eq(await pills(), ['recorded'], 'queue lab: the note says that the output is recorded');
    sayAll(await noteText(), ['One day made with the rules of the course', n(B.events) + ' events', one(avgRate) + ' a second on average', n(B.busiest_second) + ' in the busiest second'], 'queue lab, the note');
  });

  // ---- lab 3: windows, a watermark and late events --------------------------------------------------------------------------------------------------------------
  await section('windowlab', async () => {
    await open('windowlab');
    const STREAM = [5, 12, 48, 61, 55, 70, 118, 64, 125, 130, 40, 185, 127, 240, 61, 245], SIZES = [30, 60, 120], BOUNDS = [0, 10, 30, 60], ALLOW = [0, 30, 120], SPAN = 250;
    eq(await chipTexts('wl-size'), SIZES.map(k => k + ' s'), 'window lab: the three window sizes');
    eq(await chipTexts('wl-bound'), BOUNDS.map(k => k + ' s'), 'window lab: the four bounds');
    eq(await chipTexts('wl-allow'), ALLOW.map(k => k + ' s'), 'window lab: the three allowed latenesses');
    eq([await chipOn('wl-size'), await chipOn('wl-bound'), await chipOn('wl-allow')], [['60'], ['0'], ['0']], 'window lab: it opens on 60 s, 0 s and 0 s');
    sayAll(await bubble(), ['Sixteen events arrive in the order of the list', 'which events are counted'], 'window lab, the coach');
    // the model of this file: the watermark before event k is the newest time of the events before it, minus the bound. It works from the list, one event at a time, and not like the page.
    function model(size, bound, allow) {
      const out = { status: [], counted: {}, fixes: {}, first: {}, truth: {} };
      STREAM.forEach((t, k) => {
        const start = t - (t % size), newest = k ? Math.max(...STREAM.slice(0, k)) : null, wm = newest === null ? null : newest - bound;
        out.truth[start] = (out.truth[start] || 0) + 1;
        if (wm !== null && start + size + allow <= wm) out.status.push('late');
        else {
          out.counted[start] = (out.counted[start] || 0) + 1;
          if (wm !== null && start + size <= wm) { out.status.push('fix'); out.fixes[start] = (out.fixes[start] || 0) + 1; } else out.status.push('ok');
        }
      });
      Object.keys(out.truth).map(Number).forEach(w => {                    // the first result of a window comes with the first event after which the watermark has reached its end
        for (let k = 0; k < STREAM.length; k++) if (Math.max(...STREAM.slice(0, k + 1)) - bound >= w + size) { out.first[w] = k + 1; break; }
      });
      return out;
    }
    let states = 0;
    for (const size of SIZES) for (const bound of BOUNDS) for (const allow of ALLOW) {
      await pick('wl-size', size); await pick('wl-bound', bound); await pick('wl-allow', allow);
      const m = model(size, bound, allow), where = 'window lab, ' + size + ' s, bound ' + bound + ' s, allowed ' + allow + ' s';
      const wins = Object.keys(m.truth).map(Number).sort((a, b) => a - b);
      const dropped = m.status.filter(x => x === 'late').length, fixes = m.status.filter(x => x === 'fix').length, wrong = wins.filter(w => (m.counted[w] || 0) !== m.truth[w]).length;
      eq(await bigs(), [[dropped + ' of 16', 'events dropped as too late', dropped ? 'bad' : 'good'], [String(fixes), 'corrections sent after a first result', fixes ? 'warn' : ''], [wrong + ' of ' + wins.length, 'windows with a wrong count', wrong ? 'bad' : 'good']],
        where + ': the three numbers, their labels and their colours');
      const evs = await page.$$eval('.lab .ev', els => els.map(e => ({ no: e.querySelector('.no').textContent, dot: e.querySelector('.dot').className.replace('dot', '').trim(), left: e.querySelector('.dot').style.left, what: e.querySelector('.what').innerText.trim(), whatCls: e.querySelector('.what').className.replace('what', '').trim(), lines: e.querySelectorAll('.win').length })));
      eq(evs.length, 16, where + ': 16 events are listed');
      let lines = 0; for (let w = size; w < SPAN; w += size) lines++;
      eq(evs.map(e => [e.no, e.dot, e.what, e.whatCls, e.lines]), STREAM.map((t, k) => {
        const s = m.status[k], dot = s === 'late' ? 'late' : s === 'fix' ? 'fix' : 'counted';
        return [String(k + 1), dot, 't = ' + t + ' s, ' + (s === 'late' ? 'dropped: its window was closed' : s === 'fix' ? 'counted after the first result: a correction' : 'counted'), dot === 'counted' ? '' : dot, lines];
      }), where + ': every event, its colour and its words');
      eq(evs.map(e => Math.round(parseFloat(e.left) * 1000) / 1000), STREAM.map(t => Math.round(t / SPAN * 100 * 1000) / 1000), where + ': the place of every event on its line, in percent of 250 seconds');
      eq((await heads())[0], ['Window', 'Truth', 'Counted', 'First result after event', 'Corrections'], where + ': the columns of the table');
      eq((await tables())[0], wins.map(w => [w + ' to ' + (w + size) + ' s', String(m.truth[w]), String(m.counted[w] || 0), m.first[w] === undefined ? 'not yet' : '#' + m.first[w], String(m.fixes[w] || 0)]), where + ': the table, window by window');
      eq(await rowCls(), wins.map(w => (m.counted[w] || 0) !== m.truth[w] ? 'dup' : (m.fixes[w] ? 'new' : '')), where + ': the colour of every row');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      if (dropped) { eq(co[0][0], 'bad', where + ': the colour of the explanation'); sayAll(co[0][1], [dropped + ' events arrive after their window was closed and are dropped', wrong + ' of ' + wins.length + ' windows hold less than the truth'], where); }
      else if (fixes) { eq(co[0][0], 'warn', where + ': the colour of the explanation'); sayAll(co[0][1], ['No event is lost', fixes + ' events arrive after their window sent a first result', 'correction'], where); }
      else { eq(co[0][0], 'good', where + ': the colour of the explanation'); sayAll(co[0][1], ['Nothing is late for this setting'], where); }
      await noRaw(where); states++;
    }
    eq(states, 36, 'window lab: all 36 states were tried');
    // two settings that the lesson quotes: a bound of 0 seconds drops events, and a bound of 60 seconds with 120 seconds allowed drops none
    await pick('wl-size', 60); await pick('wl-bound', 0); await pick('wl-allow', 0);
    ok(+(await bigs())[0][0].split(' ')[0] > 0, 'window lab: a bound of 0 seconds drops events of the stream');
    await pick('wl-bound', 60); await pick('wl-allow', 120);
    eq((await bigs())[0][0], '0 of 16', 'window lab: a bound of 60 seconds with 120 seconds allowed drops nothing');
    eq(await pills(), ['recorded', 'computed'], 'window lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['This is a small made-up stream', n(C('windows').events) + ' events', 'windows.py', 'The watermark before an event is the newest event time seen so far minus the bound'], 'window lab, the note');
  });

  // ---- lab 4: which files does a question open? ---------------------------------------------------------------------------------------------------------------------
  await section('layoutlab', async () => {
    await open('layoutlab');
    const LAY = ['by day', 'by hour', 'by five minutes'], QS = ['one day', 'one hour', 'one user, all month'], q = (l, k) => { const r = T('layout.queries').find(x => x[0] === l && x[1] === k); return { read: r[2], total: r[3], data: r[4], bytes: r[5], matched: r[6] }; };
    const lay = k => obj('layout.layouts', k), sort = (f, k) => { const r = T('layout.sorts').find(x => x[0] === f && x[1] === k); return { groups: r[2], kept: r[3], bytes: r[4] }; };
    eq(await chipTexts('lo-mode'), ['folder layouts', 'sort order inside a file', 'erasing one user'], 'layout lab: the three things to look at');
    eq(await chipOn('lo-mode'), ['folders'], 'layout lab: it opens on the folder layouts');
    sayAll(await bubble(), ['The same 30 days of events, written in different layouts', 'how many files DuckDB opened'], 'layout lab, the coach');
    const dbv = R.meta.duckdb;
    let states = 0;
    await pick('lo-mode', 'folders');
    eq(await chipTexts('lo-l'), LAY.map(k => k + ' (' + n(lay(k).files) + ' files)'), 'layout lab: the three layouts and their files');
    eq(await chipTexts('lo-q'), QS, 'layout lab: the three questions');
    for (const l of LAY) for (const k of QS) {
      await pick('lo-l', l); await pick('lo-q', k);
      const c = q(l, k), LY = lay(l), where = 'layout lab, ' + l + ', ' + k, mx = Math.max(...LAY.map(x => q(x, k).bytes));
      eq(await bigs(), [[n(c.read) + ' of ' + n(c.total), 'files opened', c.read === c.total ? 'bad' : c.read === 1 ? 'good' : 'warn'], [c.data, 'data read', ''], [n(c.matched), 'rows that match', ''], [bytes3(LY.bytes), 'all files together', ''], [bytes3(LY.average), 'an average file', '']], where + ': the five numbers, their labels and their colours');
      eq(await lanes(), LAY.map(x => [x, q(x, k).data, x === l ? 'good' : '', inBar(q(x, k).bytes, mx)]), where + ': one bar for each layout, the chosen one in green');
      const best = LAY.slice().sort((a, b) => q(a, k).bytes - q(b, k).bytes)[0], co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], best === l ? 'good' : 'warn', where + ': the colour of the explanation');
      if (best === l) sayAll(co[0][1], ['For "' + k + '", ' + l + ' reads the least: ' + c.data + ' from ' + n(c.read) + ' of ' + n(c.total) + ' files'], where);
      else sayAll(co[0][1], [best + ' answers "' + k + '" with ' + q(best, k).data, 'This layout reads ' + c.data + ' and opens ' + n(c.read) + ' files'], where);
      await noRaw(where); states++;
    }
    await pick('lo-mode', 'sort');
    eq(await chipTexts('lo-f'), ['in arrival order', 'sorted by user'], 'layout lab: the two files');
    eq(await chipTexts('lo-sq'), ['one user', 'one hour'], 'layout lab: the two questions about a file');
    for (const f of ['in arrival order', 'sorted by user']) for (const k of ['one user', 'one hour']) {
      await pick('lo-f', f); await pick('lo-sq', k);
      const s = sort(f, k), where = 'layout lab, ' + f + ', ' + k;
      eq(await bigs(), [[s.kept + ' of ' + s.groups, 'row groups that the footer cannot rule out', s.kept === s.groups ? 'bad' : 'good'], [bytes3(s.bytes), 'the two columns that the question needs, in those groups', ''], [n(C('events').events) + ' rows', 'in ' + s.groups + ' row groups of about 10,000', '']], where + ': the three numbers, their labels and their colours');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0][0], s.kept === s.groups ? 'bad' : 'good', where + ': the colour of the explanation');
      if (s.kept === s.groups) sayAll(co[0][1], ['The minimum and maximum in every row group cover the value, so nothing can be skipped', 'When the file is ' + f], where);
      else sayAll(co[0][1], ['The footer rules out all but ' + s.kept + ' of ' + s.groups + ' row groups'], where);
      await noRaw(where); states++;
    }
    await pick('lo-mode', 'erase');
    const E = T('layout.erase'), mxe = Math.max(...E.map(r => r[3]));
    eq(await bigs(), E.map(r => [n(r[1]) + ' of ' + n(r[2]), r[0] + ': files that hold the user, ' + bytes3(r[3]) + ' to rewrite', r[1] === 0 ? '' : 'warn']), 'layout lab, erasing one user: the numbers, their labels and their colours');
    eq(await lanes(), E.map(r => [r[0], bytes3(r[3]) + ' in ' + n(r[1]) + ' files', '', inBar(r[3], mxe)]), 'layout lab, erasing one user: one bar for each layout');
    const co = await callouts();
    eq(co.length, 1, 'layout lab, erasing one user: one explanation');
    eq(co[0][0], 'tip', 'layout lab, erasing one user: the colour of the explanation');
    sayAll(co[0][1], ['rewriting every file that holds the user', bytes3(E[0][3]) + ' is rewritten'], 'layout lab, erasing one user');
    await noRaw('layout lab, erasing one user'); states++;
    eq(states, 9 + 4 + 1, 'layout lab: all 14 states were tried');
    eq(await pills(), ['recorded'], 'layout lab: the note says that the output is recorded');
    sayAll(await noteText(), ['Real files written by DuckDB ' + dbv + ' with zstd', 'The events are made up'], 'layout lab, the note');
    await pick('lo-mode', 'sort');
    sayAll(await noteText(), ['The row groups come from the minimum and maximum in the footer of each file', 'it is not used'], 'layout lab, the note on the sort order');
  });

  // ---- lab 5: crash a consumer ---------------------------------------------------------------------------------------------------------------------------------
  await section('semlab', async () => {
    await open('semlab');
    const DESIGNS = ['commit first, then write', 'write first, then commit', 'write first, then commit, keyed sink', 'write and commit in one transaction'], POINTS = ['no crash', 'after the read', 'in the middle', 'after both steps'];
    const logOf = name => { const m = new RegExp(name + ' = \\[(.*?)\\]\\s*(#.*)?\\n').exec(R.files['semantics.py']); return [...m[1].matchAll(/\((\d+), (\d+)\)/g)].map(x => [+x[1], +x[2]]); };
    const LOGS = [logOf('CLEAN'), logOf('RETRY')];
    eq([LOGS[0].length, LOGS[1].length, LOGS[1][3][0]], [6, 7, 1003], 'crash lab: the logs of semantics.py have 6 and 7 messages, and the producer repeats order 1003');
    const PLAN = [['commit', 'write'], ['write', 'commit'], ['write', 'commit'], ['both']];
    const STEPS = [['read, commit the offset, write the row', ['before the commit', 'after the commit and before the write', 'after the write']], ['read, write the row, commit the offset', ['before the write', 'after the write and before the commit', 'after the commit']],
      ['read, write the row by its key, commit the offset', ['before the write', 'after the write and before the commit', 'after the commit']], ['read, then write the row and the offset in one transaction', ['before the transaction', 'inside the transaction, before its commit', 'after the commit']]];
    // the model of this file: a list of steps. A step is done or it is not, and the restart starts from the last committed offset.
    function sinkAfter(design, log, crash) {
      let committed = 0, rows = [];
      const doOp = (op, i) => {
        if (op === 'write' || op === 'both') { if (design === 2) rows = rows.filter(x => x !== log[i]); rows.push(log[i]); }
        if (op === 'commit' || op === 'both') committed = i + 1;
      };
      for (let i = 0; i < log.length; i++) {
        if (crash && crash[0] === i) {
          const done = design === 3 ? (crash[1] === 3 ? 1 : 0) : crash[1] - 1;
          PLAN[design].slice(0, done).forEach(op => doOp(op, i));
          for (let j = committed; j < log.length; j++) PLAN[design].forEach(op => doOp(op, j));
          return rows;
        }
        PLAN[design].forEach(op => doOp(op, i));
      }
      return rows;
    }
    eq(await chipTexts('sm-d'), DESIGNS, 'crash lab: the four designs');
    eq(await chipTexts('sm-r'), ['each order once', 'order 1003 sent twice'], 'crash lab: the two logs');
    eq(await chipTexts('sm-p'), POINTS, 'crash lab: the four crash points');
    eq([await chipOn('sm-d'), await chipOn('sm-r'), await chipOn('sm-p'), await chipOn('sm-m')], [['1'], ['0'], ['2'], ['3']], 'crash lab: it opens on write first, a clean log, a crash in the middle, on message 3');
    sayAll(await bubble(), ['A consumer reads an order, writes it to the sink and commits its offset', 'what the sink holds after the restart'], 'crash lab, the coach');
    let states = 0;
    const seen = {};
    for (let d = 0; d < 4; d++) for (let r = 0; r < 2; r++) for (let p = 0; p < 4; p++) {
      const log = LOGS[r].map(x => x[0]);
      await pick('sm-d', d); await pick('sm-r', r); await pick('sm-p', p);
      eq(await chipTexts('sm-m'), p ? LOGS[r].map((m, k) => '#' + (k + 1) + ' (' + m[0] + ')') : [], 'crash lab, ' + DESIGNS[d] + ': the messages that can crash');
      for (let mi = (p ? 1 : 0); mi <= (p ? log.length : 0); mi++) {
        if (p) await pick('sm-m', mi);
        const rows = sinkAfter(d, log, p ? [mi - 1, p] : null), where = 'crash lab, ' + DESIGNS[d] + ', ' + (r ? 'retry' : 'clean') + ', ' + POINTS[p] + (p ? ', message ' + mi : '');
        const distinct = [...new Set(log)], inSink = {}; rows.forEach(x => { inSink[x] = (inSink[x] || 0) + 1; });
        const lost = distinct.filter(o => !inSink[o]).length, dup = Object.values(inSink).reduce((a, k) => a + (k > 1 ? k - 1 : 0), 0), good = !lost && !dup;
        eq(await bigs(), [[String(rows.length), 'rows in the sink', ''], [String(distinct.length), 'orders in the log', ''], [String(lost), 'orders lost', lost ? 'bad' : 'good'], [String(dup), 'extra copies', dup ? 'bad' : 'good']], where + ': the four numbers, their labels and their colours');
        const stamp = await page.$eval('.verdict-row .stamp', e => [e.innerText.trim(), e.className.replace('stamp', '').trim()]);
        eq(stamp, [good ? 'The sink is right' : lost && dup ? 'Lost and duplicated' : lost ? 'A row is lost' : 'A row is duplicated', good ? 'good' : 'bad'], where + ': the verdict');
        eq((await tables())[0], distinct.map(id => [String(id), String(LOGS[r].find(m => m[0] === id)[1]), String(inSink[id] || 0)]), where + ': the table, order by order');
        eq(await rowCls(), distinct.map(id => inSink[id] === 1 ? '' : 'dup'), where + ': the colour of every row');
        const nts = await notes();
        eq(nts[0], 'Each message: ' + STEPS[d][0] + '.' + (p ? ' The crash comes ' + STEPS[d][1][p - 1] + '.' : ' Nothing crashes.'), where + ': the steps of one message');
        const co = await callouts();
        eq(co.length, 1, where + ': one explanation');
        eq(co[0][0], good ? 'good' : 'bad', where + ': the colour of the explanation');
        if (good) sayAll(co[0][1], d === 2 ? ['The write is keyed by the order number', 'one row for each order'] : ['This crash leaves the sink right', 'nothing was half done'], where);
        else {
          if (lost) sayAll(co[0][1], ['The offset moved on before the row was written', 'The order is lost, and nothing reports it'], where);
          if (dup) sayAll(co[0][1], ['The same order is in the sink more than once', p === 2 && d === 1 ? 'The row was written and the offset was not' : r && d === 3 ? 'it cannot know that the producer sent order 1003 twice' : 'An append cannot tell a repeat from a new row'], where);
        }
        seen[(lost ? 'L' : '') + (dup ? 'D' : '') + (good ? 'G' : '')] = (seen[(lost ? 'L' : '') + (dup ? 'D' : '') + (good ? 'G' : '')] || 0) + 1;
        if (states % 10 === 0) await noRaw(where);
        states++;
      }
    }
    eq(states, 4 * (1 + 3 * 6 + 1 + 3 * 7), 'crash lab: all 164 crash schedules were tried');
    ok(seen.L > 0 && seen.D > 0 && seen.G > 0, 'crash lab: the schedules include lost rows, duplicated rows and right sinks: ' + JSON.stringify(seen));
    eq(await pills(), ['recorded'], 'crash lab: the note says that the output is recorded');
    sayAll(await noteText(), ['semantics.py', 'a real DuckDB table as the sink', 'checks itself against that recording every time it draws'], 'crash lab, the note');
  });

  // ---- lab 6: pay for it ----------------------------------------------------------------------------------------------------------------------------------------
  await section('costlab', async () => {
    await open('costlab');
    const SC = ['today', 'year 3', 'global'], FM = [['json lines', 'JSON lines'], ['avro, deflate', 'Avro, deflate'], ['parquet, zstd', 'Parquet, zstd']], LAY = ['by day', 'by hour', 'by five minutes'], KEEP = [30, 395], QD = [100, 1000, 10000], SIZE = ['average', 'peak'];
    const P = { store: 23, scan: 5, hour: 0.1, speed: 500 }, dayEvents = C('backfill').day_events;
    const oneDay = l => T('layout.queries').find(r => r[0] === l && r[1] === 'one day')[5];
    eq(await chipTexts('cl-sc'), SC, 'cost lab: the three scales');
    eq(await chipTexts('cl-fm'), FM.map(f => f[1]), 'cost lab: the three formats');
    eq(await chipTexts('cl-l'), LAY, 'cost lab: the three layouts');
    eq(await chipTexts('cl-keep'), KEEP.map(k => k + ' days'), 'cost lab: the two times to keep');
    eq(await chipTexts('cl-qd'), QD.map(n), 'cost lab: the three numbers of questions');
    eq(await chipTexts('cl-size'), SIZE.map(s => 'the ' + s), 'cost lab: the two ways to size the consumers');
    eq([await chipOn('cl-sc'), await chipOn('cl-fm'), await chipOn('cl-l'), await chipOn('cl-keep'), await chipOn('cl-qd'), await chipOn('cl-size')], [['year 3'], ['json lines'], ['by hour'], ['395'], ['1000'], ['peak']], 'cost lab: it opens on year 3, JSON lines, a folder for each hour, 395 days, 1,000 questions and the peak');
    sayAll(await bubble(), ['A bill has three parts: bytes stored, bytes scanned and machines running', 'The prices are examples'], 'cost lab, the coach');
    let states = 0;
    for (const sc of SC) for (const [fm, fmName] of FM) for (const l of LAY) for (const keep of KEEP) for (const qd of QD) for (const size of SIZE) {
      await pick('cl-sc', sc); await pick('cl-fm', fm); await pick('cl-l', l); await pick('cl-keep', keep); await pick('cl-qd', qd); await pick('cl-size', size);
      const L = obj('ladder', sc), bT = Math.round(obj('formats.sizes', fm).per_event * 10), where = 'cost lab, ' + [sc, fm, l, keep, qd, size].join(', ');
      const stored = Number(BigInt(L.events_per_day) * BigInt(keep) * BigInt(bT) / 10n);
      const perQuery = fm === 'parquet, zstd' ? Math.round(oneDay(l) * L.events_per_day / dayEvents) : Number(BigInt(L.events_per_day) * BigInt(bT) / 10n);
      const scanned = perQuery * qd * 30, rate = size === 'peak' ? L.peak_per_s : L.avg_per_s, consumers = Math.max(1, Math.ceil(rate / P.speed));
      const sCost = stored / 1e12 * P.store, qCost = scanned / 1e12 * P.scan, rCost = consumers * 720 * P.hour, total = sCost + qCost + rCost, mx = Math.max(sCost, qCost, rCost);
      eq(await bigs(), [[usd(total), 'a month, all three parts', 'warn'], [usd(sCost), 'storage: ' + bytes3(stored) + ' kept', ''], [usd(qCost), 'scanning: ' + bytes3(perQuery) + ' a question', ''],
        [usd(rCost), consumers + (consumers === 1 ? ' consumer' : ' consumers') + ' running all month', '']], where + ': the four numbers, their labels and their colours');
      eq(await lanes(), [['storage', usd(sCost), '', inBar(sCost, mx)], ['scanning', usd(qCost), '', inBar(qCost, mx)], ['consumers', usd(rCost), '', inBar(rCost, mx)]], where + ': the three bars');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      eq(co[0], ['tip', 'Each question asks for one day. As ' + fmName + (fm === 'parquet, zstd' ? ' in a layout ' + l : ', which cannot skip columns or folders in this lab') + ', a question reads ' + bytes3(perQuery) + '. The consumers are sized for the ' + size + ' of ' + n(rate) + ' events a second' +
        (size === 'average' ? ', which saves money and lets the queue fall behind at every peak.' : '.')], where + ': the explanation');
      if (states % 12 === 0) await noRaw(where);
      states++;
    }
    eq(states, 3 * 3 * 3 * 2 * 3 * 2, 'cost lab: all 324 states were tried');
    eq(await pills(), ['assumed'], 'cost lab: the note says that the prices are assumed');
    sayAll(await noteText(), ['Example prices, not a quote from any provider', '$23 a terabyte-month stored', '$5 a terabyte scanned', '$0.10 an hour for a consumer that handles 500 events a second', '720 hours in a month', 'Scans of other formats read the whole day'], 'cost lab, the note');
  });

  // ---- lab 7: which alert rule do you trust? --------------------------------------------------------------------------------------------------------------------
  await section('alertlab', async () => {
    await open('alertlab');
    const RULES = ['below 100 an hour', 'below 1,000 an hour', 'below half of the usual for the hour', 'below 30% of the usual for the hour'];
    const FAILS = [{ name: 'no failure', hours: [], cut: null }, { name: '60% of the events lost from 07:00 to 09:00', hours: [7, 8], cut: v => Math.floor(v * 2 / 5) },
      { name: 'nothing arrives from 02:00 to 05:00', hours: [2, 3, 4], cut: () => 0 }, { name: 'nothing arrives from 12:00 to 15:00', hours: [12, 13, 14], cut: () => 0 }];
    const MAT = T('volume.matrix').map(r => r.slice(1)), USUAL = T('volume.usual'), U = USUAL.map(r => r[1]), DAY = C('volume').day_index, DAYNAME = T('volume.matrix')[DAY][0];
    const fires = (ri, h, v) => ri === 0 ? v < 100 : ri === 1 ? v < 1000 : ri === 2 ? v < U[h] / 2 : v < U[h] * 0.3;
    const lim = (ri, h) => ri === 0 ? 100 : ri === 1 ? 1000 : ri === 2 ? U[h] / 2 : U[h] * 0.3;
    eq(await chipTexts('al-r'), RULES, 'alert lab: the four rules');
    eq(await chipTexts('al-f'), FAILS.map(f => f.name), 'alert lab: the four failures');
    eq([await chipOn('al-r'), await chipOn('al-f')], [['0'], ['1']], 'alert lab: it opens on the floor of 100 and the loss of 60%');
    sayAll(await bubble(), ['One normal day of the recording, hour by hour', 'how many alerts the same rule raises in 30 normal days'], 'alert lab, the coach');
    eq([MAT.length, MAT[0].length, USUAL.length], [30, 24, 24], 'alert lab: the recording holds 30 days of 24 hours and 24 usual levels');
    let states = 0;
    for (let ri = 0; ri < 4; ri++) for (let fi = 0; fi < 4; fi++) {
      await pick('al-r', ri); await pick('al-f', fi);
      const F = FAILS[fi], where = 'alert lab, ' + RULES[ri] + ', ' + F.name;
      let total = 0; MAT.forEach(r => r.forEach((v, h) => { if (fires(ri, h, v)) total++; }));
      const day = MAT[DAY], seen = day.map((v, h) => F.hours.includes(h) ? F.cut(v) : v), fired = seen.map((v, h) => fires(ri, h, v)), quiet = day.filter((v, h) => fires(ri, h, v)).length;
      const caught = F.hours.filter(h => fired[h]).length, others = fired.filter((x, h) => x && !F.hours.includes(h)).length;
      const noisy = total > 100 ? 'bad' : total > 1 ? 'warn' : 'good', perDay = total / 30, perDayTxt = perDay >= 0.1 ? one(perDay) : perDay.toFixed(2);
      eq(await bigs(), F.hours.length ?
        [[total + ' of 720', 'hours with an alert in 30 normal days', noisy], [perDayTxt, 'alerts a day when nothing is wrong', noisy], [caught + ' of ' + F.hours.length, 'failing hours with an alert', caught === F.hours.length ? 'good' : 'bad'], [String(others), 'other hours of that day with an alert', others ? 'warn' : 'good']] :
        [[total + ' of 720', 'hours with an alert in 30 normal days', noisy], [perDayTxt, 'alerts a day when nothing is wrong', noisy], [quiet + ' of 24', 'hours with an alert on ' + DAYNAME, quiet ? 'warn' : 'good']], where + ': the numbers, their labels and their colours');
      eq(await page.$eval('.lab .lab-h', e => e.innerText.trim()), DAYNAME + ', events that arrived in each hour', where + ': the title of the 24 hours');
      const parts = await page.$$eval('.lab .part', els => els.map(e => [e.className.replace('part', '').trim(), e.firstChild.textContent, e.querySelector('small').textContent]));
      eq(parts, seen.map((v, h) => [F.hours.includes(h) ? (fired[h] ? 'hit' : 'miss') : (fired[h] ? 'noise' : 'ok'), hh(h), n(v)]), where + ': the 24 hours, their colours and their counts');
      const co = await callouts();
      eq(co.length, 1, where + ': one explanation');
      let kind, say;
      if (!F.hours.length) {
        if (total > 100) { kind = 'bad'; say = ['the rule alerts on ' + quiet + ' of 24 hours', 'it alerts ' + n(total) + ' times, ' + perDayTxt + ' a day']; }
        else if (total > 1) {
          const hrs = []; MAT.forEach(r => r.forEach((v, h) => { if (fires(ri, h, v) && !hrs.includes(h)) hrs.push(h); })); hrs.sort((a, b) => a - b);
          kind = 'warn'; say = ['this rule alerts ' + total + ' times, about once every ' + one(30 / total) + ' days', 'every alert falls in the quiet hours (' + hrs.map(hh).join(', ') + ')', 'as few as ' + Math.min(...hrs.map(h => USUAL[h][2])) + ' events on one day and as many as ' + Math.max(...hrs.map(h => USUAL[h][3])) + ' on another'];
        } else { kind = 'good'; say = ['this rule alerts ' + total + ' time. It is quiet']; }
      } else if (caught === F.hours.length && !others) { kind = 'good'; say = ['All ' + caught + ' failing hours alert, and no other hour of the day does']; }
      else if (caught === F.hours.length) { kind = 'warn'; say = ['The failure is caught, and ' + others + ' other hours of the same day alert as well']; }
      else {
        const m = F.hours.find(h => !fired[h]);
        kind = 'bad'; say = [(caught ? (F.hours.length - caught) + ' of the ' + F.hours.length + ' failing hours' : 'The ' + F.hours.length + ' failing hours') + ' raise no alert', 'At ' + hh(m) + ' the hour shows ' + n(seen[m]) + ' events, and this rule alerts below ' + n(Math.round(lim(ri, m))),
          others ? 'the rule still raises ' + others + ' alerts about hours that are fine' : 'the rule says nothing'];
      }
      eq(co[0][0], kind, where + ': the colour of the explanation');
      sayAll(co[0][1], say, where);
      await noRaw(where); states++;
    }
    eq(states, 16, 'alert lab: all 16 states were tried');
    // the sentences of the lessons: the floor of 1,000 misses the loss of 60%, and the rule at half of the usual level finds both hours
    await pick('al-r', 1); await pick('al-f', 1);
    eq((await bigs())[2].slice(0, 2), ['0 of 2', 'failing hours with an alert'], 'alert lab: the floor of 1,000 misses the loss of 60%');
    await pick('al-r', 2);
    eq((await bigs())[2].slice(0, 2), ['2 of 2', 'failing hours with an alert'], 'alert lab: half of the usual level finds both hours');
    eq(await pills(), ['recorded', 'computed'], 'alert lab: the note says which part is recorded and which is computed');
    sayAll(await noteText(), ['volume.py', 'DuckDB ' + R.meta.duckdb, 'The failures are made up', 'A real check learns the usual level from earlier weeks'], 'alert lab, the note');
  });

  ok(errs.length === 0, 'no console error or page error in the whole run: ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail ? fail + ' FAILED, ' + pass + ' passed' : 'all ' + pass + ' checks passed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('crashed:', e); process.exit(2); });
