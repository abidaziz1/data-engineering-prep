/* Checks what the site says about you and about itself: the states of a task, the one scale for practice interviews, the retry list, the progress file,
   the way back on the front page, the note "What was run for this course", the project packs and the projects page.
   Run: node dev/evidence-test.js   (needs Playwright, see README) */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./server');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

/* ---------- the states and the scale ---------- */
const E = require('../shared/js/evidence.js');
{
  let st = {};
  E.mark(st, 'a', 'tried', 10); eq(E.of(st, 'a').s, 'tried', 'a wrong answer is Tried');
  E.mark(st, 'a', 'help', 10); eq(E.of(st, 'a').s, 'help', 'then right: Solved with help');
  E.mark(st, 'a', 'solo', 10); eq(E.of(st, 'a').s, 'help', 'right again on the same day is still Solved with help');
  E.mark(st, 'b', 'solo', 10); E.mark(st, 'b', 'tried', 11); eq(E.of(st, 'b').s, 'solo', 'a state never goes down');
  E.mark(st, 'b', 'solo', 12); eq(E.count(st).later, 1, 'a clean answer on a later day counts as Reviewed later');
  eq(E.count({ seen: { 'x:0': 1, 'y:0': 1 } }).solo, 0, 'opening a screen solves nothing');
  eq(E.of({ ans: { q: { ok: true, tries: 0 } } }, 'q').s, 'solo', 'an older save keeps its right answers');
  eq(E.of({ ans: { q: { ok: true, tries: 0, help: true } } }, 'q').s, 'help', 'an answer that needed help is not independent');
  const list = E.retry({ grades: { 'c:round': 1, 'm:qa-x': 1, 'm:qa-y': 3 }, ans: { q1: { tries: 1 }, q2: { ok: true, tries: 1 } }, ev: { q1: { s: 'tried', d: 1 } } }).map(r => r.id).sort();
  eq(list, ['q1', 'qa-x', 'round'], 'the retry list holds the coding task, the missed question and the unsolved task');
  eq(E.mock([3, 2, 1]).pct, 50, 'clear, partly and missed make 50 percent'); eq(E.mock([1, 1]).pct, 0, 'missed counts 0');
  const m = E.mock([3, undefined, 0, 3]); eq([m.pct, m.rated, m.open], [100, 2, 2], 'questions without a rating are counted apart');
  ok(!/ready/i.test(E.words([{ tag: 'Joins', g: 3 }])) && /own rating/.test(E.words([{ tag: 'Joins', g: 3 }])), 'the report gives evidence and no verdict');
  for (const f of ['shared/js/render2.js', 'shared/js/app.js', 'drill/drill.js']) ok(!/interview ready/i.test(read(f)), f + ' has no "Interview ready" verdict');
}

/* ---------- what was run ---------- */
global.window = global; (0, eval)(read('shared/data/library.js')); (0, eval)(read('shared/data/checked.js'));
const LIB = global.LIB, CHECKED = global.CHECKED, now = new Date().toISOString().slice(0, 10);
eq(Object.keys(CHECKED).sort(), LIB.courses.map(c => c.id).sort(), 'every course has one entry in shared/data/checked.js');
for (const c of LIB.courses) {
  const k = CHECKED[c.id] || {}, day = d => /^20\d\d-\d\d-\d\d$/.test(d) && d <= now;
  ok(k.ran && k.not, c.id + ' says what ran and what did not');
  ok(k.on === '' || day(k.on), c.id + ' has a real recording date'); if (k.docs) ok(day(k.docs.on) && k.docs.what && k.docs.left, c.id + ' says what was checked, when, and what was not');
  const src = ['README.md', c.id + '/README.md', c.id + '/js/real.js'].filter(f => fs.existsSync(path.join(root, f))).map(read).join('\n');
  ((k.ran + ' ' + (k.stand || '')).match(/\d+\.\d+(\.\d+)*/g) || []).forEach(v => ok(src.includes(v), c.id + ': version ' + v + ' is in its recording or its README'));
  ok(read(c.id + '/index.html').includes('../shared/data/checked.js'), c.id + '/index.html loads the note');
  ok(fs.existsSync(path.join(root, c.id, 'README.md')), c.id + ' has the README that "How this lesson was checked" opens');
}

(async () => {
  const srv = await serve(), base = srv.base.replace(/\/$/, '');
  const b = await chromium.launch();
  const open = async (p, saved, size) => {
    const ctx = await b.newContext({ viewport: size || { width: 1280, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [];
    await page.route('**/*', r => r.request().url().startsWith(srv.origin) || /^(blob|data):/.test(r.request().url()) ? r.continue() : r.abort());
    page.on('pageerror', e => errs.push(e.message));
    if (saved) await page.addInitScript(d => { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); Object.keys(d).forEach(k => localStorage.setItem(k, JSON.stringify(d[k]))); } }, saved);
    await page.goto(base + p); return { page, ctx, errs };
  };
  const get = (page, k) => page.evaluate(x => JSON.parse(localStorage.getItem(x)), k);

  const saved = {
    'dep.sales-report.v1': { track: 'junior', chosen: true, frame: 'm2-fix:0', seen: { 'm1-see:0': 1, 'm2-fix:0': 1 }, ans: { 'm2-fix': { tries: 1, sql: 'SELECT "x" <b>1</b>' } }, ev: { 'm2-fix': { s: 'tried', d: 1, t: 'Your turn: make the total right' } } },
    'dep.last.v1': [{ c: 'sql', f: 'm3-fan-lab:0', n: 3, m: 'Joins', at: 5 }, { c: 'sales-report', f: 'm2-fix:0', n: 2, m: 'Fix it', at: 4 }]
  };

  const jobs = [
    async () => {   /* the way back */
      const { page, ctx, errs } = await open('/index.html', saved);
      const again = page.locator('#again a'); eq(await again.count(), 2, 'a returning learner sees one Continue and one Try again');
      ok(/sql\/index\.html(\?path=\w+)?#m3-fan-lab:0$/.test(await again.nth(0).getAttribute('href')) && /Mission 3/.test(await again.nth(0).innerText()), 'Continue opens the last screen');
      ok(/sales-report\/index\.html\?path=junior#m2-fix:0$/.test(await again.nth(1).getAttribute('href')), 'Try again opens the task that is not solved');
      await again.nth(1).click(); await page.waitForSelector('#stage-body'); ok(/#m2-fix/.test(page.url()), 'and the task opens'); eq(errs, [], 'no errors on the way back'); await ctx.close();
      const f = await open('/index.html'); ok(await f.page.locator('#again').isHidden(), 'a first visit has no Continue box'); await f.ctx.close();
    },
    async () => {   /* the progress file, there and back */
      const a = await open('/index.html', saved); await a.page.locator('#p-save').scrollIntoViewIfNeeded();
      const [dl] = await Promise.all([a.page.waitForEvent('download'), a.page.click('#p-save')]); const text = fs.readFileSync(await dl.path(), 'utf8'), f = JSON.parse(text);
      eq([f.app, f.v, dl.suggestedFilename()], ['data-engineering-prep', 1, 'data-engineering-prep-progress.json'], 'the file names the site and its version'); await a.ctx.close();
      const c = await open('/index.html', { 'dep.sales-report.v1': { track: 'senior', chosen: true, seen: { 'm4-late:0': 1 }, ev: { 'm2-fix': { s: 'solo', d: 9 } }, ans: { 'm2-fix': { ok: true, tries: 0 } } } });
      const load = t => c.page.setInputFiles('#p-file', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(t) });
      await load('not json'); await c.page.waitForSelector('#p-out .err'); ok(/Nothing has changed/.test(await c.page.locator('#p-out').innerText()), 'a wrong file changes nothing');
      await load(JSON.stringify({ ...f, v: 99 })); await c.page.waitForFunction(() => /newer version/.test(document.getElementById('p-out').textContent)); ok(true, 'a file from a newer version is refused');
      await load(text); await c.page.click('#p-add');
      const st = await get(c.page, 'dep.sales-report.v1'); eq([st.track, st.ev['m2-fix'].s, st.seen['m1-see:0'], st.seen['m4-late:0']], ['senior', 'solo', 1, 1], 'adding a file keeps your path, your better result and both sets of screens');
      ok(!!(await get(c.page, 'dep.last.v1')), 'and brings the place where you stopped');
      await load(text); await c.page.click('#p-rep'); eq((await get(c.page, 'dep.sales-report.v1')).ev['m2-fix'].s, 'tried', 'replacing takes the file as it is');
      await load(JSON.stringify({ app: f.app, v: 1, at: f.at, data: { 'dep.sql.v1': { track: '<img src=x>', seen: { ok: 1, '<b>': 1 } }, evil: { a: 1 } } })); await c.page.click('#p-add');
      const s2 = await get(c.page, 'dep.sql.v1'); eq([s2.track, Object.keys(s2.seen), await get(c.page, 'evil')], [undefined, ['ok'], null], 'markup and unknown keys in a file are dropped');
      eq(c.errs, [], 'no errors in the progress panel'); await c.ctx.close();
    },
    async () => {   /* what was run, on the welcome screen */
      for (const [id, want] of [['aws', /US East/], ['fabric', /25 December 2026/], ['kafka', /No review of the vendor pages is recorded/], ['snowflake', /example output/]]) {
        const { page, ctx, errs } = await open('/' + id + '/index.html#welcome:0', null, { width: 320, height: 700 }); await page.waitForSelector('.ran summary');
        ok(!(await page.locator('.ran dl').isVisible()), id + ': the note is closed at first'); await page.locator('.ran summary').focus(); await page.keyboard.press('Enter');
        ok(want.test(await page.locator('.ran').innerText()), id + ': the note says ' + want); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ': no sideways scroll at 320 pixels'); eq(errs, [], id + ' has no errors'); await ctx.close();
      }
    },
    async () => {   /* the same problem in other courses leads to the case, and a recap opened by link gives no badge */
      for (const p of ['/sql/index.html?path=junior#m3-fan-lab:0', '/dbt/index.html?path=junior#m4-fanout:0', '/bi/index.html?path=junior#m2-wrong:0']) {
        const { page, ctx, errs } = await open(p); const a = page.locator('.scene-go a'); await a.waitFor(); eq(await a.count(), 1, p + ' has one link to the case'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowLeft'); await a.waitFor(); eq(await page.locator('.scene-go').count(), 1, 'and still one after a step');
        await a.click(); await page.waitForURL(/sales-report/); ok(/#m[23]-/.test(page.url()), 'the link opens the task'); eq(errs, [], p + ' has no errors'); await ctx.close();
      }
      const r = await open('/sql/index.html?path=junior#m3-recap:0'); await r.page.waitForSelector('#stage-body'); ok(await r.page.locator('.badge.locked').count() === 1 && /0 of \d+ tasks solved/i.test(await r.page.locator('.badge').innerText()) && !(await get(r.page, 'dep.sql.v1')).awarded['recap:m3-recap'], 'opening a recap by link gives no badge'); ok(await r.page.locator('.recap .notes li').count() > 3, 'and its notes are open for revision'); await r.ctx.close();
    },
    async () => {   /* help comes first and the right answer second: the state has to say so */
      const { page, ctx, errs } = await open('/sales-report/index.html?path=all#m2-fix:0'); await page.click('[data-sl="ready"]');
      const k = await page.evaluate(() => LAB.real.tasks[LAB.chapters.flatMap(c => c.scenes).find(s => s.id === 'm2-fix').key].ready.findIndex(q => !q.bad.length)); await page.click('[data-sl="pick"][data-k="' + k + '"]');
      eq((await get(page, 'dep.sales-report.v1')).ev['m2-fix'].s, 'help', 'a right query that you chose is Solved with help'); eq(errs, [], 'no errors in the case'); await ctx.close();
      const q = await open('/python/index.html?path=all#welcome:0'), ids = await q.page.evaluate(() => LAB.chapters.flatMap(c => c.scenes).filter(s => s.type === 'challenge' && LAB.config.practice.paper[s.id]).slice(0, 2).map(s => s.id));
      for (const [id, hint, want] of [[ids[0], true, 'help'], [ids[1], false, 'solo']]) {
        await q.page.evaluate(h => { location.hash = h; }, id + ':0'); await q.page.waitForFunction(x => document.querySelector('.chal [data-c="sol"]') && document.querySelector('.scene-foot, .foot-note, #stage-body').closest('main, body').innerText.includes('python/' + x), id);
        if (hint) await q.page.click('[data-c="hint"]'); await q.page.click('[data-c="sol"]'); await q.page.click('[data-c="got"]');
        eq((await get(q.page, 'dep.python.v1')).ev[id].s, want, 'a round on paper ' + (hint ? 'after a hint is Solved with help' : 'without a hint is Solved independently'));
      }
      eq(q.errs, [], 'no errors in the coding rounds'); await q.ctx.close();
    },
    async () => {   /* a word is explained where you are, with rows, and you keep your place */
      const { page, ctx, errs } = await open('/sales-report/index.html?path=all#m1-grain:1', null, { width: 320, height: 800 }); const w = page.locator('.words'); await w.waitFor();
      ok(!(await w.locator('dl').isVisible()), 'the words are closed at first'); await w.locator('summary').focus(); await page.keyboard.press('Enter'); const b = w.locator('[data-word="grain"]'); await b.focus(); await page.keyboard.press('Space');
      eq([await b.getAttribute('aria-expanded'), page.url().split('#')[1]], ['true', 'm1-grain:1'], 'the keyboard opens the rows, and the step stays'); ok(/one payment/.test(await w.locator('#word-grain').innerText()), 'the rows show the grain');
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll with the words open');
      const lost = await page.evaluate(() => { const ids = [].concat(...LAB.chapters.map(c => c.scenes.map(s => s.id))), W = LAB.words; return Object.keys(W.on).filter(k => !ids.includes(k)).concat([].concat(...Object.values(W.on)).filter(k => !W.list[k])); }); eq(lost, [], 'every word and every screen of the list exists'); eq(errs, [], 'no errors with the words'); await ctx.close();
    },
    async () => {   /* the projects page and the packs */
      const { page, ctx, errs } = await open('/projects/index.html', null, { width: 320, height: 700 });
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the projects page has no sideways scroll at 320 pixels');
      for (const id of ['elt', 'lakehouse', 'cdc']) { const t = await page.locator('#' + id).innerText(); ok(/Walk through it here/.test(t) && /Run the project locally/.test(t) && /Folder/.test(t) && /You need/.test(t) && /Setup time/.test(t) && /Sample input/.test(t) && /What you should see/.test(t) && /Break it|The failure to study|Repeat a batch/.test(t) && /clean up/i.test(t), id + ' has both ways and every part'); }
      eq(errs, [], 'the projects page has no errors'); await ctx.close();
      for (const id of ['elt', 'lakehouse', 'cdc']) {
        const q = await open('/project-' + id + '/index.html?path=junior#m4-pack:0'); const area = q.page.locator('#stage-body textarea'); await area.first().waitFor(); eq(await area.count(), 7, id + ': the pack asks for seven parts');
        await area.first().fill('My own words <b>here</b>'); const btn = q.page.locator('#stage-body button', { hasText: /file|download|save/i }).first();
        const [d] = await Promise.all([q.page.waitForEvent('download'), btn.click()]), md = fs.readFileSync(await d.path(), 'utf8');
        ok(/^brewline-?.*\.md$|pack\.md$/.test(d.suggestedFilename()) && md.includes('My own words') && /## Data model/.test(md) && /not my run/.test(md), id + ': the file holds your words, the data model, and the recorded run with its label'); eq(q.errs, [], id + ' pack has no errors'); await q.ctx.close();
      }
    }
  ];
  await Promise.all(jobs.map((j, i) => j().catch(e => ok(false, 'part ' + (i + 1) + ' stopped: ' + e.message.split('\n')[0]))));
  await b.close(); srv.close();
  console.log('evidence: ' + n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
