// The retry case in a real browser: the labs without code, the two SQL tasks with right and wrong statements, the bug hunt and the note.
// Run: node retry-case/verify/check_browser.js          about 15 seconds
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { serve } = require('../../dev/server');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
global.window = global; (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', 'real.js'), 'utf8')); const REAL = global.LAB.real;

(async () => {
  const srv = await serve(), browser = await chromium.launch(), errors = [];
  async function open(id, o) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 }, acceptDownloads: true }, o)), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(id + ': ' + e.message)); page.reqs = []; page.on('request', r => page.reqs.push(r.url()));
    await page.addInitScript(() => { if (!localStorage.getItem('dep.retry-case.v1')) localStorage.setItem('dep.retry-case.v1', JSON.stringify({ track: 'all', chosen: true })); });
    await page.goto(srv.base + 'retry-case/index.html#' + id + ':0'); await page.waitForSelector('#stage-body > *');
    page.state = () => page.evaluate(() => JSON.parse(localStorage.getItem('dep.retry-case.v1')));
    page.sql = async q => { await page.fill('.sl-edit', q); await page.click('[data-sl=run]'); await page.waitForFunction(() => !document.querySelector('[data-sl=run]').disabled, null, { timeout: 15000 }); return page.locator('.sl-out').innerText(); };
    page.text = () => page.locator('#stage-body').innerText();
    return page;
  }
  const jobs = {};

  jobs.nocode = async () => {
    const p = await open('m1-see');
    await p.click('[data-act=rn][data-v="9"]'); ok(/what you want to happen/.test(await p.text()), 'the hopeful guess gets a reason');
    await p.click('[data-act=rn][data-v="18"]'); ok(/Yes, for this job/.test(await p.text()), 'the right guess');
    ok(/0[\s\S]*rows in the report/.test(await p.text()), 'before the night the report is empty');
    await p.click('#next'); ok(/9\s*\nrows in the report[\s\S]*127\.00/i.test(await p.text()), 'the first run writes 9 rows');
    await p.click('#next'); ok(/failed/.test(await p.text()), 'the message fails');
    await p.click('#next'); ok(/18\s*\nrows in the report[\s\S]*254\.00/i.test(await p.text()), 'the retry writes them again');
    await p.click('#next'); await p.waitForSelector('[data-way]');
    const pick = w => p.check('[data-way="' + w + '"]'), nights = () => p.locator('.nights li.bad').count();
    await pick('append'); ok(await nights() === 2 && /18 rows, 254\.00/.test(await p.text()), 'appending breaks on two nights');
    await pick('new'); ok(await nights() === 1 && /cancelled order is still counted/.test(await p.text()), 'new numbers only breaks on the correction');
    await pick('bare'); ok(await nights() === 1 && /The report is empty/.test(await p.text()), 'two steps break when the run fails');
    await pick('one'); ok(await nights() === 0 && /holds on all three nights/.test(await p.text()), 'one transaction holds');
    ok((await p.state()).ev['m1-pick'].s === 'help', 'after wrong choices it counts as Solved with help');
    ok(await p.evaluate(() => document.activeElement.getAttribute('data-way')) === 'one', 'the focus stays on your choice');
    await p.context().close();
  };

  jobs.load = async () => {
    const p = await open('m2-load'), T = REAL.tasks.load;
    ok(!p.reqs.some(u => /vendor|sql-worker/.test(u)), 'the engine is not loaded with the page');
    let t = await p.sql(T.start); ok(/wrong on 2 changed versions/.test(t) && /Wrong The job runs, then runs again/.test(t) && /1001\t11\.50\textra/.test(t), 'the job as it is fails on the retry, and the extra rows are marked in words: ' + t.slice(0, 160));
    t = await p.sql(T.ready[2].sql); ok(/wrong on one changed version/.test(t) && /A correction arrives before the retry/.test(t), 'new numbers only fails on the correction');
    t = await p.sql(T.ready[3].sql); ok(/wrong on one changed version/.test(t) && /Wrong A broken row arrives[\s\S]*No rows/.test(t), 'delete and insert without a transaction leaves an empty report');
    t = await p.sql('BEGIN;\nDELETE FROM report;\nINSERT INTO report SELECT order_id, total FROM orders WHERE status = \'paid\';'); ok(/did not end it with\s+COMMIT/.test(t), 'a missing COMMIT is named: ' + t.slice(0, 200));
    ok((await p.state()).ev['m2-load'].s === 'tried', 'wrong runs count as Tried');
    for (const q of [T.ref, T.ref.replace('BEGIN;', 'BEGIN TRANSACTION;').replace('DELETE FROM report;', 'DELETE FROM report WHERE true;')]) { t = await p.sql(q); ok(/hold on all 4 versions/.test(t), 'the transaction holds: ' + t.slice(0, 200)); }
    ok((await p.state()).ev['m2-load'].s === 'solo', 'your own statements are Solved independently');
    await p.context().close();
  };

  jobs.clean = async () => {
    const p = await open('m2-clean'), T = REAL.tasks.clean;
    for (let k = 1; k < T.ready.length; k++) {
      const q = T.ready[k], t = await p.sql(q.sql);
      ok(q.bad.includes('two') ? /Not yet/.test(t) : new RegExp('wrong on ' + (q.bad.length === 1 ? 'one changed version' : q.bad.length + ' changed versions')).test(t), q.name + ' is judged as recorded: ' + t.slice(0, 120));
    }
    for (const q of [T.ref, 'SELECT SUM(l.total) FROM report_log l WHERE l.run_no = (SELECT MAX(x.run_no) FROM report_log x WHERE x.order_id = l.order_id)']) { const t = await p.sql(q); ok(/holds on all 6 versions/.test(t), 'newest row of each order holds: ' + t.slice(0, 160)); }
    await p.context().close();
  };

  jobs.fallback = async () => {
    const ctx = { serviceWorkers: 'block' }, p = await open('m2-load', ctx);
    await p.route('**/vendor/**', r => r.abort()); await p.click('[data-sl=run]'); await p.waitForSelector('.sl-ready:not([hidden])', { timeout: 9000 });
    await p.locator('.sl-item', { hasText: 'Delete everything, then insert' }).locator('button').click(); ok(/Nothing ran in your browser/.test(await p.locator('.sl-out').innerText()), 'a ready answer shows its recorded rows');
    await p.locator('.sl-item', { hasText: 'inside one transaction' }).locator('button').click(); ok(/hold on all 4|on all 4 versions/.test(await p.locator('.sl-out').innerText()) && (await p.state()).ev['m2-load'].s === 'help', 'the task can be finished without the engine');
    await p.context().close();
  };

  jobs.rest = async () => {
    const p = await open('m2-bug');
    await p.click('.code:not(.fixc) .ln.clk[data-n="3"]'); ok(/COMMIT ends the transaction|ends the transaction/.test(await p.text()), 'the early COMMIT is the bug');
    await p.goto(srv.base + 'retry-case/index.html#m3-note:0'); await p.reload(); await p.waitForSelector('[data-f=saw]');
    await p.fill('[data-f=saw]', 'The report was double.'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-n=save]')]);
    const md = fs.readFileSync(await d.path(), 'utf8'); ok(d.suggestedFilename() === 'incident-note-retry.md' && /The report was double\./.test(md) && /\(not written yet\)/.test(md), 'the note becomes a file');
    await p.goto(srv.base + 'retry-case/index.html#m3-next:0'); await p.reload(); await p.waitForSelector('.nexts a');
    const links = await p.$$eval('.nexts a', a => a.map(x => x.href)); ok(links.length === 3, 'three links');
    for (const l of links) { await p.goto(l); await p.waitForTimeout(250); const id = (/#([\w-]+):/.exec(l) || [])[1]; ok(p.url().includes('/data-engineering-prep/') && (!id || p.url().includes('#' + id + ':')) && await p.locator('#stage-title').innerText() !== '', 'opens ' + l + ', at ' + p.url()); }
    ok(!p.reqs.some(u => !u.startsWith(srv.origin) && !/^(data|blob):/.test(u)), 'no request leaves the site');
    await p.context().close();
  };

  jobs.phone = async () => {
    for (const width of [390, 320]) {
      const p = await open('m1-see', { viewport: { width, height: 800 }, hasTouch: true });
      for (const id of ['m1-see:3', 'm1-pick:0', 'm2-load:0', 'm2-clean:0', 'm2-bug:0', 'm3-two:0', 'm3-note:0']) {
        await p.goto(srv.base + 'retry-case/index.html#' + id); await p.reload(); await p.waitForSelector('#stage-body > *');
        if (id === 'm1-pick:0') await p.check('[data-way="append"]');
        if (id === 'm2-load:0') await p.sql(REAL.tasks.load.start);
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(over <= 0, id + ' at ' + width + ' pixels: ' + over + ' too wide');
      }
      await p.context().close();
    }
  };

  await Promise.all(Object.keys(jobs).map(k => jobs[k]().catch(e => ok(false, k + ' stopped: ' + e.message.split('\n')[0]))));
  ok(!errors.length, 'no script errors: ' + errors.slice(0, 3).join(' | '));
  await browser.close(); await srv.close();
  console.log(`retry case: ${pass} checks passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
