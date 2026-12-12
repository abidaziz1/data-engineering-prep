// Tests the pages that sit above the tutorials: the generated library data, the finder and the progress bars of the front page,
// the interview drill (a whole set, the spaced repetition rules, the keyboard, the links into the tutorials) and the learning paths.
// Run: node dev/library-test.js        (needs Playwright with Chromium, like dev/e2e.js)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log('FAIL: ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

// the generated data is current
const gen = cp.spawnSync('node', [path.join(__dirname, 'build-library.js'), '--check'], { encoding: 'utf8' });
ok(gen.status === 0, 'node dev/build-library.js --check: ' + (gen.stdout + gen.stderr).trim().slice(0, 300));

const ctx0 = { window: {} }; vm.createContext(ctx0);
vm.runInContext(fs.readFileSync(path.join(root, 'shared/data/library.js'), 'utf8'), ctx0);
const LIB = ctx0.window.LIB;
const course = id => LIB.courses.find(c => c.id === id);
/* the frames of a path, counted independently of shared/js/lib.js */
const framesOf = (c, level) => c.frames.split(';').map(s => s.split(',')).filter(p => +p[1] <= level).reduce((a, p) => { for (let i = 0; i < +p[2]; i++) a.push(p[0] + ':' + i); return a; }, []);
const levelOf = (c, tid) => c.tracks.find(t => t.id === tid).level;

// the writing rules of the tutorials hold for the library pages too: the same banned words, dashes and emoji as dev/lint-content.js
{
  const lintSrc = fs.readFileSync(path.join(__dirname, 'lint-content.js'), 'utf8');
  const BANNED = eval(lintSrc.match(/const BANNED = (\/.*\/[a-z]*);/)[1]), EMOJI = eval(lintSrc.match(/const EMOJI = (\/.*\/[a-z]*);/)[1]);
  ['index.html', 'paths/index.html', 'paths/paths.js', 'drill/index.html', 'drill/drill.js', 'shared/js/hub.js', 'shared/js/lib.js'].forEach(f => {
    const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/<script[\s\S]*?<\/script>/g, f.endsWith('.html') ? '' : '$&');
    let m;
    if ((m = text.match(BANNED))) ok(false, f + ': banned word "' + m[0] + '"');
    if (/—| – /.test(text)) ok(false, f + ': a dash');
    if (EMOJI.test(text)) ok(false, f + ': an emoji');
    if (/\bnot only\b/i.test(text)) ok(false, f + ': "not only"');
    ok(true, f + ' follows the writing rules');
  });
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.json': 'application/json' };

(async () => {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };

  async function open(url, init) {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    if (init) await ctx.addInitScript(init.fn, init.arg);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('requestfailed', r => errs.push('request failed: ' + r.url()));
    await page.goto(base + url);
    return { page, ctx, errs };
  }
  const store = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);

  /* ---------- the front page ---------- */
  {
    const sql = course('sql'), jr = framesOf(sql, 1), seenKeys = {};
    jr.slice(0, Math.round(jr.length * 0.4)).forEach(k => { seenKeys[k] = 1; });
    const want = Math.round(Object.keys(seenKeys).length / jr.length * 100);
    const done = {}; framesOf(course('git'), 1).forEach(k => { done[k] = 1; });
    const d = today();
    const { page, ctx, errs } = await open('/index.html', {
      fn: a => { localStorage.setItem('dep.sql.v1', JSON.stringify({ track: 'junior', chosen: true, seen: a.seen })); localStorage.setItem('dep.git.v1', JSON.stringify({ track: 'junior', chosen: true, seen: a.done }));
        localStorage.setItem('dep.drill.v1', JSON.stringify({ v: 1, prefs: {}, items: { 'sql/a': { s: 0, d: a.d - 1, l: 1, n: 1 }, 'sql/b': { s: 1, d: a.d, l: 3, n: 1 }, 'sql/c': { s: 2, d: a.d + 3, l: 3, n: 2 } } })); },
      arg: { seen: seenKeys, done, d }
    });
    const total = await page.locator('a.card.ready').count();
    eq(total, LIB.courses.length, 'every tutorial of the library has a ready card on the front page');
    ok(await page.locator('.finder').isVisible(), 'the finder shows when JavaScript runs');
    const cardPct = async id => { const e = page.locator('a.card.ready[href="' + id + '/index.html"] .prog'); return (await e.count()) ? { pct: +(await e.getAttribute('data-pct')), text: (await e.innerText()).trim() } : null; };
    const sp = await cardPct('sql');
    ok(sp && sp.pct === want && /junior path/.test(sp.text), 'the SQL card shows ' + want + '% of the junior path (got ' + JSON.stringify(sp) + ')');
    const gp = await cardPct('git');
    ok(gp && gp.pct === 100 && /^Finished the junior path/.test(gp.text), 'the Git card says Finished (got ' + JSON.stringify(gp) + ')');
    eq(await cardPct('aws'), null, 'a tutorial that was not started has no progress bar');
    ok(/2 questions are due today/.test(await page.locator('#drill-go').innerText()), 'the drill card says two questions are due: ' + await page.locator('#drill-go').innerText());

    await page.fill('#find', 'kafka');
    const shown = await page.locator('a.card.ready:not([hidden])').count();
    const wantShown = await page.evaluate(() => Array.prototype.filter.call(document.querySelectorAll('a.card.ready'), c => /kafka/i.test(c.textContent + c.getAttribute('href'))).length);
    ok(shown === wantShown && shown >= 3, 'searching kafka keeps the cards that mention it (' + shown + ' of ' + wantShown + ')');
    ok(await page.locator('a.card.ready[href="kafka/index.html"]').isVisible() && !(await page.locator('a.card.ready[href="aws/index.html"]').isVisible()), 'the Kafka card stays and the AWS card goes');
    ok(await page.locator('h3.cat#cloud').isHidden(), 'a group with no match hides its heading');
    ok(/of \d+ tutorials/.test(await page.locator('#found').innerText()), 'the finder says how many matched');
    await page.fill('#find', 'cdc postgres');
    ok(await page.locator('a.card.ready[href="project-cdc/index.html"]').isVisible(), 'two words must both match: the CDC project');
    await page.fill('#find', 'zzzqq');
    ok(/No tutorial matches/.test(await page.locator('#found').innerText()) && (await page.locator('a.card.ready:not([hidden])').count()) === 0, 'a word that matches nothing says so');
    await page.press('#find', 'Escape');
    eq(await page.locator('a.card.ready:not([hidden])').count(), total, 'Escape clears the finder and shows every card');
    ok(await page.locator('.jump').isVisible(), 'the topic links come back');
    eq(errs, [], 'front page has no errors');
    await page.screenshot({ path: process.env.LIB_SHOTS ? path.join(process.env.LIB_SHOTS, 'hub.png') : '/dev/null' }).catch(() => {});
    await ctx.close();
  }

  /* ---------- the drill ---------- */
  {
    const { page, ctx, errs } = await open('/drill/index.html?seed=t1');
    await page.waitForSelector('h1');
    eq(await page.locator('.cb[aria-pressed="true"]').allInnerTexts().then(a => a.map(t => t.replace(/\d+$/, '').trim())), ['Python', 'SQL'], 'the first visit starts with Python and SQL');
    ok(new RegExp('1,\\d\\d\\d questions from ' + LIB.courses.length + ' tutorials').test(await page.locator('.pagehead p').innerText().then(t => t.replace(/\s+/g, ' '))), 'the intro counts the questions of the library');
    await page.click('[data-l="1"]'); await page.click('[data-m="random"]'); await page.selectOption('#size', '5');
    eq(await page.locator('[data-l="1"]').getAttribute('aria-checked'), 'true', 'level Junior is chosen');
    await page.click('#start'); await page.waitForSelector('.qcard');
    eq(await page.locator('.runbar .count').innerText(), 'Question 1 of 5', 'the set has five questions');
    // the timer
    await page.keyboard.press('t');
    ok(/seconds left/.test(await page.locator('.tout').innerText()), 'T starts the timer');

    const seq = [3, 1, 2, 3, 3, 3];                 // question 2 is missed and comes back once at the end: six grades
    const asked = [];
    for (let i = 0; i < seq.length; i++) {
      await page.waitForSelector('.qtext');
      const text = await page.locator('.qtext').innerText();
      asked.push(text);
      await page.keyboard.press('Space'); await page.waitForSelector('.grade');
      if (i === 0) {
        await page.locator('.chk input').first().check();
        ok(/^1 of \d+$/.test(await page.locator('#cnt').innerText()), 'ticking a point updates the count');
      }
      await page.keyboard.press(String(seq[i]));
      if (i < seq.length - 1) await page.waitForSelector('.qtext');
    }
    eq(asked[5], asked[1], 'the missed question returns at the end');
    await page.waitForSelector('.sumgrid');
    const tally = await page.locator('.sumgrid .st b').allInnerTexts();
    eq(tally, ['1', '1', '4'], 'the summary counts one Missed, one Partly and four Nailed');
    eq(await page.locator('.review li').count(), 1, 'one question is left to go back to (the one answered in part)');
    const st = await store(page, 'dep.drill.v1'), td = today(), keys = Object.keys(st.items);
    eq(keys.length, 5, 'five questions were saved');
    const items = keys.map(k => [k, st.items[k]]);
    const byGrade = items.map(([key, it]) => ({ key, ...it }));
    const nailedOnce = byGrade.filter(it => it.n === 1 && it.l === 3), partly = byGrade.filter(it => it.l === 2), retry = byGrade.filter(it => it.n === 2);
    eq(nailedOnce.length, 3, 'three questions were nailed once');
    ok(nailedOnce.every(it => it.s === 1 && it.d === td + 2), 'nailing a new question brings it back in 2 days');
    ok(partly.length === 1 && partly[0].d === td + 1 && partly[0].s === 0, 'answering in part brings it back tomorrow and keeps the run at 0');
    ok(retry.length === 1 && retry[0].l === 3 && retry[0].d === td + 1 && retry[0].s === 0, 'a missed question that is nailed on the second try returns tomorrow and its run stays at 0: ' + JSON.stringify(retry));
    eq(await page.locator('.bycourse > div').count() >= 1, true, 'the summary lists the tutorials of the set');

    // Another set in the spaced mode: due questions first, never the ones that were just answered
    await page.click('[data-a="setup"]'); await page.waitForSelector('#start');
    await page.click('[data-m="spaced"]'); await page.selectOption('#size', '5');
    // make one answered question due and one new one overdue
    const dueKey = partly[0].key;
    await page.evaluate(([k, d]) => { const s = JSON.parse(localStorage.getItem('dep.drill.v1')); s.items[k].d = d - 1; localStorage.setItem('dep.drill.v1', JSON.stringify(s)); }, [dueKey, td]);
    await page.reload(); await page.waitForSelector('#start');
    ok(/^[1-9]/.test(await page.locator('.stats .st.due b').innerText()), 'the due counter sees the overdue question');
    await page.click('#start'); await page.waitForSelector('.qtext');
    const firstText = await page.locator('.qtext').innerText();
    await page.keyboard.press('Space'); await page.waitForSelector('.grade');
    const href = await page.locator('.keys a').getAttribute('href');
    ok(href.endsWith(':1') && href.startsWith('../') && href.includes(dueKey.split('/')[0] + '/index.html#' + encodeURIComponent(dueKey.split('/')[1])), 'the overdue question comes first, and its link points into its tutorial: ' + href);
    // weak spots: only Missed and Partly
    await page.click('[data-a="stop"]'); await page.waitForSelector('#start').catch(() => {});
    if (await page.locator('.sumgrid').count()) await page.click('[data-a="setup"]');
    await page.waitForSelector('#start');
    await page.click('[data-m="weak"]');
    await page.click('#start'); await page.waitForSelector('.qtext');
    eq(await page.locator('.runbar .count').innerText(), 'Question 1 of 1', 'weak spots holds the one question that was not nailed on its last try (the one answered in part; the missed one was nailed on its second try)');
    ok((await page.locator('.qtext').innerText()) === asked[2], 'and it is the question that was answered in part');
    await ctx.close();
    eq(errs, [], 'drill has no errors');
  }
  // the drill, level Everything: a link to a question on a wider path
  {
    const { page, ctx, errs } = await open('/drill/index.html?seed=t2');
    await page.waitForSelector('#start');
    await page.click('[data-l="3"]'); await page.click('[data-m="random"]'); await page.selectOption('#size', '30');
    await page.click('#start'); await page.waitForSelector('.qtext');
    let found = null;
    for (let i = 0; i < 30 && !found; i++) {
      await page.keyboard.press('Space'); await page.waitForSelector('.grade');
      if ((await page.locator('.tag.lvl').innerText()) === 'Extra') found = await page.locator('.keys a').getAttribute('href');
      else await page.keyboard.press('3');
    }
    ok(found && /\?path=all#/.test(found), 'a question that only the widest path holds links with ?path=all: ' + found);
    if (found) {
      const p2 = await ctx.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(String(e)));
      await p2.goto(new URL(found, base + '/drill/index.html').href);
      await p2.waitForSelector('#stage-body');
      eq(await p2.evaluate(() => LAB.app.state.track), 'all', 'the tutorial opened on the widest path');
      ok(/qa|Interview/i.test(await p2.locator('#stage-title').innerText().catch(() => '')) || (await p2.locator('.qa-mini, .answer').count()) > 0, 'the tutorial opened on the model answer of the question');
      eq(e2, [], 'the tutorial opened without errors');
    }
    await ctx.close();
    eq(errs, [], 'drill (everything) has no errors');
  }

  /* ---------- the engine honours ?path= ---------- */
  {
    const track = async (url, init) => { const { page, ctx } = await open(url, init); await page.waitForSelector('#stage-body'); const t = await page.evaluate(() => LAB.app.state.track); await ctx.close(); return t; };
    eq(await track('/sql/index.html?path=junior'), 'junior', 'a first visit with ?path=junior opens the junior path');
    eq(await track('/sql/index.html?path=junior', { fn: () => localStorage.setItem('dep.sql.v1', JSON.stringify({ track: 'senior', chosen: true })) }), 'senior', 'a link never narrows a chosen path');
    eq(await track('/sql/index.html?path=all', { fn: () => localStorage.setItem('dep.sql.v1', JSON.stringify({ track: 'senior', chosen: true })) }), 'all', 'a link widens a chosen path');
    eq(await track('/sql/index.html?path=nonsense'), 'senior', 'an unknown path is ignored');
  }

  /* ---------- the learning paths ---------- */
  {
    const sql = course('sql'), done = {}; framesOf(sql, 1).forEach(k => { done[k] = 1; });
    const { page, ctx, errs } = await open('/paths/index.html', { fn: a => localStorage.setItem('dep.sql.v1', JSON.stringify({ track: 'junior', chosen: true, seen: a })), arg: done });
    await page.waitForSelector('.pathcard');
    const defs = await page.evaluate(() => window.PATHS.map(p => ({ id: p.id, steps: p.steps.map(s => [s.c, s.t]) })));
    ok(defs.length >= 8, 'there are at least eight paths');
    defs.forEach(p => {
      const seen = new Set();
      p.steps.forEach(([c, t]) => {
        ok(!!course(c), 'path ' + p.id + ' names a tutorial that exists: ' + c);
        if (course(c)) ok(!!course(c).tracks.find(x => x.id === t), 'path ' + p.id + ': ' + c + ' has a ' + t + ' path');
        ok(!seen.has(c), 'path ' + p.id + ' lists ' + c + ' once'); seen.add(c);
      });
    });
    eq(await page.locator('.pathcard').count(), defs.length, 'every path is drawn');
    // SQL is the first step of the snowflake path on the junior path? it is the senior one there; the foundations path has SQL junior as step 2, git first
    const found = await page.evaluate(() => { const r = []; document.querySelectorAll('.pathcard').forEach(c => c.querySelectorAll('li').forEach(li => r.push([c.id, li.querySelector('a.name').textContent, li.className]))); return r; });
    const nexts = found.filter(r => r[2] === 'next');
    eq(nexts.length, defs.length, 'every path marks exactly one Next step');
    const foundations = found.filter(r => r[0] === 'foundations');
    eq(foundations[0][2], 'next', 'foundations starts at Git (nothing done yet)');
    eq(foundations[1][2], 'done', 'SQL junior counts as done for the saved state');
    const lakehouse = found.filter(r => r[0] === 'lakehouse');
    eq(lakehouse[0][2], 'done', 'the lakehouse path starts with SQL junior, which is done');
    eq(lakehouse[1][2], 'next', 'and the next step is Python');
    const link = await page.locator('#lakehouse li a.name').nth(1).getAttribute('href');
    ok(/^python\/index\.html\?path=senior$/.test(link.replace('../', '')), 'a step links to its tutorial on the path it names: ' + link);
    const sum = await page.locator('#foundations .meta').innerText();
    const nFound = await page.evaluate(() => window.PATHS.find(p => p.id === 'foundations').steps.length);
    ok(new RegExp('\\b' + nFound + ' tutorials').test(sum) && /hours/.test(sum) && /weeks? at an hour a day/.test(sum), 'a path shows its size and time: ' + sum.replace(/\s+/g, ' '));
    eq(errs, [], 'paths page has no errors');
    await page.screenshot({ path: process.env.LIB_SHOTS ? path.join(process.env.LIB_SHOTS, 'paths.png') : '/dev/null', fullPage: true }).catch(() => {});
    await ctx.close();
  }

  // phone width: nothing scrolls sideways on the three pages
  for (const u of ['/index.html', '/drill/index.html', '/paths/index.html']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage(); await page.goto(base + u); await page.waitForTimeout(300);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1] + 1, u + ' does not scroll sideways on a phone (' + w.join(' > ') + ')');
    await ctx.close();
  }

  await browser.close(); srv.close();
  console.log(fails ? fails + ' of ' + checks + ' checks FAILED' : 'library: all ' + checks + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('library test crashed: ' + (e && e.stack || e)); process.exit(1); });
