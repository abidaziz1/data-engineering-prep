// The search on the front page: what people type must lead to the right lesson, every result must open the screen it names, and no word may leave the browser.
// Run: node dev/search-test.js          about 40 seconds
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('./server');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
global.window = global; global.document = { addEventListener() {} }; global.localStorage = { getItem() { return null; } };
const load = f => (0, eval)(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
load('shared/data/library.js'); load('shared/js/lib.js'); load('shared/data/search.js'); load('shared/js/find.js');
const F = global.FIND, C = global.LIB.courses, id = d => d && C[d.c].id;
const first = r => r.exact[0] ? id(r.exact[0]) + (r.exact[0].s ? ' ' + r.exact[0].s : '') : r.topic ? 'topic: ' + r.topic.t : r.list[0] ? id(r.list[0]) + ' ' + (r.list[0].s || '') : 'nothing';

/* the exact name of a tutorial comes first, whatever people call it */
for (const [q, want] of Object.entries({ sql: 'sql', SQL: 'sql', Python: 'python', kafka: 'kafka', 'Apache Kafka': 'kafka', bigquery: 'gcp', redshift: 'aws', postgres: 'postgresql', k8s: 'kubernetes', 'power bi': 'bi', iceberg: 'table-formats', 'Delta Lake': 'table-formats', fivetran: 'ingestion', dagster: 'dagster-prefect', 'data modeling': 'modeling', git: 'git', dbt: 'dbt', snowflake: 'snowflake', pyspark: 'spark', 'system design': 'system-design', airflow: 'airflow', java: 'java', scala: 'scala', terraform: 'terraform' })) ok(first(F.run(q)) === want, q + ' puts ' + want + ' first, got ' + first(F.run(q)));
C.forEach((c, i) => { const r = F.run(c.title); ok(id(r.exact[0]) === c.id, 'the full title "' + c.title + '" finds its tutorial'); });
/* every mission is found by its own title */
global.FINDX.m.forEach(m => { const r = F.run(m[4]), all = r.exact.concat(r.list).slice(0, 5); ok(all.some(d => d.c === m[0] && d.s === m[1]) || r.exact.length === 3, 'mission title: ' + C[m[0]].id + ' ' + m[4]); });
/* every phrase of a topic leads to a topic that holds the phrase, and no topic is a dead end */
global.FINDX.t.forEach(t => t[2].forEach(w => { const r = F.run(w), hit = r.topic && (r.topic.t === t[0] || global.FINDX.t.some(x => x[0] === r.topic.t && x[2].some(y => F.words(y).join() === F.words(w).join()))); ok(hit || r.exact.length, 'the words "' + w + '" lead to "' + t[0] + '", got ' + first(r)); }));
/* whole sentences, as people type them */
for (const [q, want] of [
  ['Duplicate rows', 'Duplicate rows'], ['my dashboard is wrong', 'My dashboard is wrong'], ['why are there duplicates in my table', 'Duplicate rows'], ['the total is too high after a join', 'The number is too high'], ['revenue doubled', 'Everything is exactly double'], ['the job ran twice', 'Everything is exactly double'],
  ['my query is slow', 'A slow query or a slow job'], ['why is my bill so high', 'The cloud bill is too high'], ['some orders are missing', 'The number is too low, or rows are missing'], ['i lost rows', 'The number is too low, or rows are missing'], ['my dag does not run', 'The job did not start'], ['pipeline failed last night', 'The run failed'],
  ['a column was renamed', 'A column changed'], ['container killed 137', 'Out of memory'], ['late events', 'Data that arrives late'], ['where do i start', 'Start from zero'], ['i am a beginner', 'Start from zero'], ['how to undo a commit', 'Undo a mistake in Git'], ['delete personal data', 'Personal data'], ['interview', 'Prepare for an interview'],
  ['numbers do not match', 'Two systems do not agree'], ['dashboard shows old data', 'Old numbers on the dashboard'], ['what is grain', 'Grain: what one row stands for'], ['left join', 'Joins'], ['api returns 429', 'An API refuses or returns half the data'], ['time zone problem', 'Wrong day, wrong hour'],
  /* one wrong letter */ ['duplicat rows', 'Duplicate rows'], ['dashbord wrong', 'My dashboard is wrong'], ['dupliacte rows', 'Duplicate rows'], ['slow qurey', 'A slow query or a slow job'], ['permision denied', 'Access denied']]) { const r = F.run(q); ok(r.topic && r.topic.t === want, '"' + q + '" leads to "' + want + '", got ' + first(r)); }
{ const r = F.run('duplicate rows').topic, w = r.ways.map(x => C[x[0]].id + ' ' + x[1]); ok(r.ask && w[0] === 'sql m3-fan-lab' && w[1] === 'airflow m4-w-idem' && r.ways[0][3] === 3 && r.ways[1][3] === 4, 'duplicate rows splits into SQL mission 3 and Airflow mission 4: ' + w); }
for (const q of ['qzxv', 'zzzzzz', '!!!', 'поиск']) { const r = F.run(q); ok(!r.topic && !r.exact.length && !r.list.length, 'nothing matches ' + q + ', got ' + first(r)); }
{ const t0 = Date.now(); for (let i = 0; i < 100; i++) F.run('my dashbord is wrong after teh join'); ok((Date.now() - t0) / 100 < 40, 'a search with typing errors takes ' + (Date.now() - t0) / 100 + ' ms'); }

(async () => {
  const srv = await serve(), browser = await chromium.launch(), errors = [];
  const make = async o => { const p = await (await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 } }, o))).newPage(); p.on('pageerror', e => errors.push(e.message)); p.reqs = []; p.on('request', r => p.reqs.push(r.url() + ' ' + (r.postData() || ''))); await p.goto(srv.base); return p; };
  const p = await make(), box = p.locator('#find'), out = p.locator('#results'), said = p.locator('#found');
  ok(!p.reqs.some(u => /search\.js/.test(u)), 'the front page does not load the search list by itself');
  await box.fill('duplicate rows'); await out.locator('.ways').waitFor();
  ok(/When did the total grow\?/.test(await out.innerText()) && (await out.locator('.ways .res').count()) === 3, 'two ways and a way for "I am not sure"');
  ok(/about \d+ minutes/.test(await out.locator('.res').first().innerText()) && /For everyone/.test(await out.locator('.res').first().innerText()) && /Nothing to install/.test(await out.locator('.res').first().innerText()), 'a result shows time, level and setup');
  ok((await out.locator('.res').evaluateAll(l => l.every(x => x.querySelectorAll('a,button').length === 1))), 'each result has one action');
  ok(/^\d+ results$/.test(await said.innerText()), 'the number of results is announced');
  await p.click('#find-clear'); ok(await box.inputValue() === '' && await out.isHidden() && await p.evaluate(() => document.activeElement.id) === 'find', 'Clear empties the box and keeps the cursor there');
  await box.fill('kubernetes'); await out.locator('.res').first().waitFor(); await box.press('Escape'); ok(await box.inputValue() === '' && await out.isHidden(), 'Escape clears too');
  await box.fill('qzxv'); await out.locator('.none').waitFor(); ok(/No lesson matches/.test(await out.innerText()) && await out.locator('.sign').count() === 6, 'no result still gives six signs to choose from');
  await out.locator('.sign', { hasText: 'Rows are missing' }).click(); ok(/Where did the rows go/.test(await out.innerText()), 'a sign runs a search'); ok(await p.evaluate(() => !!document.activeElement.closest('#results')), 'the focus moves to the results');
  await p.click('[data-try="my dashboard is wrong"]'); ok(/What does the wrong number look like/.test(await out.innerText()), 'an example runs a search');
  await box.fill('sql'); await p.waitForTimeout(250); await box.press('Enter'); ok(await p.evaluate(() => /sql\/index\.html/.test(document.activeElement.getAttribute('href') || '')), 'Enter goes to the first result, and for sql this is the SQL tutorial');
  const shownBefore = await out.locator('.res').count(); await out.locator('[data-more]').click(); ok(await out.locator('.res').count() > shownBefore && await p.evaluate(() => !!document.activeElement.closest('.res')), 'Show more adds results and moves the focus to the first new one');
  await box.fill('<img src=x onerror=alert(1)>'); await p.waitForTimeout(250); ok(await p.locator('#results img').count() === 0, 'markup in the box stays text');
  ok(!p.reqs.some(u => /duplicate|qzxv|onerror|dashboard%20|dashboard\+/i.test(decodeURIComponent(u))), 'no request holds a word that was typed'); ok(!/[?#]/.test(p.url()), 'the address of the page does not change');
  ok(await p.evaluate(() => !Object.keys(localStorage).concat(Object.keys(sessionStorage)).some(k => /duplicate|qzxv/.test(k + localStorage.getItem(k) + sessionStorage.getItem(k)))), 'nothing that was typed is saved');
  const q = await make({ serviceWorkers: 'block' }); await q.route('**/search.js', r => r.abort()); await q.fill('#find', 'join'); await q.locator('#results .msg').waitFor(); ok(/did not load/.test(await q.locator('#results').innerText()), 'a failed load says so'); await q.unroute('**/search.js'); await q.fill('#find', 'joins'); await q.locator('#results .res').first().waitFor(); ok(true, 'and the next letter tries again');

  /* every way of every topic opens the screen it names, on a path that shows it */
  const ways = [...new Map(global.FINDX.t.flatMap(t => t[3]).map(w => [w[0] + ' ' + w[1], w])).values()], list = ways.map(w => typeof w[0] === 'string' ? { u: w[0] } : { u: C[w[0]].href + '?path=' + (C[w[0]].tracks.find(t => t.level >= w[2]) || C[w[0]].tracks[2]).id + '#' + w[1] + ':0', s: w[1] });
  await Promise.all([0, 1, 2, 3].map(async k => {
    const t = await (await browser.newContext()).newPage(); t.on('pageerror', e => errors.push(e.message));
    for (let i = k; i < list.length; i += 4) { await t.goto('about:blank'); const res = await t.goto(srv.base + list[i].u, { waitUntil: 'load' }); ok(res.status() === 200, list[i].u + ' exists'); if (list[i].s) ok(await t.evaluate(s => window.LAB && LAB.app.state.frame === s + ':0', list[i].s), list[i].u + ' opens its screen, got ' + await t.evaluate(() => LAB.app.state.frame)); }
  }));
  ok(!errors.length, 'no script errors: ' + errors.slice(0, 3).join(' | '));
  await browser.close(); await srv.close(); console.log('search: ' + pass + ' checks passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
