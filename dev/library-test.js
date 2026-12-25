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
  ['index.html', 'paths/index.html', 'paths/paths.js', 'drill/index.html', 'drill/drill.js', 'desk/index.html', 'desk/desk.js', 'terminal/index.html', 'terminal/jobs.js', 'terminal/terminal.js', 'offline/index.html', 'offline/page.js', 'docs/OFFLINE.md', '404.html', 'dev/meta-config.js', 'shared/js/hub.js', 'shared/js/lib.js'].forEach(f => {
    const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/<script[\s\S]*?<\/script>/g, f.endsWith('.html') ? '' : '$&');
    let m;
    if ((m = text.match(BANNED))) ok(false, f + ': banned word "' + m[0] + '"');
    if (/—| – /.test(text)) ok(false, f + ': a dash');
    if (EMOJI.test(text)) ok(false, f + ': an emoji');
    if (/\bnot only\b/i.test(text)) ok(false, f + ': "not only"');
    ok(true, f + ' follows the writing rules');
  });
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.json': 'application/json' };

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
    ok(gp && gp.pct === 100 && /^Viewed all of the junior path/.test(gp.text), 'the Git card says that the whole path was viewed, which is not the same as solved (got ' + JSON.stringify(gp) + ')');
    eq(await cardPct('aws'), null, 'a tutorial that was not started has no progress bar');
    ok(/2 questions are due today/.test(await page.locator('#drill-go').innerText()), 'the drill card says two questions are due: ' + await page.locator('#drill-go').innerText());

    /* dev/search-test.js checks the answers of the search. Here: it opens beside the cards and closes again. */
    await page.fill('#find', 'kafka'); await page.waitForSelector('#results a');
    ok(/kafka\/index\.html/.test(await page.locator('#results a').first().getAttribute('href')), 'searching kafka puts the Kafka tutorial first');
    eq(await page.locator('a.card.ready:not([hidden])').count(), total, 'the search never hides a tutorial card');
    ok((await page.locator('#found').innerText()).trim().length > 3, 'the search says how much it found');
    await page.fill('#find', 'zzzqq'); await page.waitForFunction(() => !document.querySelector('#results a[href^="kafka/"]'));
    ok(await page.locator('#results a').count() > 0, 'a word that matches nothing still leaves a next step');
    await page.press('#find', 'Escape');
    eq([await page.inputValue('#find'), await page.locator('#results a').count()], ['', 0], 'Escape clears the search');
    ok(await page.locator('.jump').first().isVisible(), 'the topic links are there');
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
    eq(tally, ['1', '1', '4'], 'the summary counts one Missed, one Partly and four Clear');
    eq(await page.locator('.review li').count(), 1, 'one question is left to go back to (the one answered in part)');
    const st = await store(page, 'dep.drill.v1'), td = today(), keys = Object.keys(st.items);
    eq(keys.length, 5, 'five questions were saved');
    const items = keys.map(k => [k, st.items[k]]);
    const byGrade = items.map(([key, it]) => ({ key, ...it }));
    const nailedOnce = byGrade.filter(it => it.n === 1 && it.l === 3), partly = byGrade.filter(it => it.l === 2), retry = byGrade.filter(it => it.n === 2);
    eq(nailedOnce.length, 3, 'three questions were clear at once');
    ok(nailedOnce.every(it => it.s === 1 && it.d === td + 2), 'a clear answer to a new question brings it back in 2 days');
    ok(partly.length === 1 && partly[0].d === td + 1 && partly[0].s === 0, 'answering in part brings it back tomorrow and keeps the run at 0');
    ok(retry.length === 1 && retry[0].l === 3 && retry[0].d === td + 1 && retry[0].s === 0, 'a missed question that is clear on the second try returns tomorrow and its run stays at 0: ' + JSON.stringify(retry));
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
    // the foundations path starts with the sales report, and SQL junior is step 2
    const found = await page.evaluate(() => { const r = []; document.querySelectorAll('.pathcard').forEach(c => c.querySelectorAll('li').forEach(li => r.push([c.id, li.querySelector('a.name').textContent, li.className]))); return r; });
    const nexts = found.filter(r => r[2] === 'next');
    eq(nexts.length, defs.length, 'every path marks exactly one Next step');
    const foundations = found.filter(r => r[0] === 'foundations');
    eq(foundations[0][2], 'next', 'foundations starts at the sales report (nothing done yet)');
    eq(foundations[1][2], 'done', 'SQL junior counts as done for the saved state');
    const lakehouse = found.filter(r => r[0] === 'lakehouse');
    eq(lakehouse[0][2], 'done', 'the lakehouse path starts with SQL junior, which is done');
    eq(lakehouse[1][2], 'next', 'and the next step is Python');
    /* the address that the browser resolves, not the text of the attribute: dev/routes-test.js follows every one of them inside a project folder */
    const link = await page.locator('#lakehouse li a.name').nth(1).evaluate(e => e.href);
    eq(link, base + '/python/index.html?path=senior', 'a step links to its tutorial on the path it names');
    const sum = await page.locator('#foundations .meta').innerText();
    const nFound = await page.evaluate(() => window.PATHS.find(p => p.id === 'foundations').steps.length);
    ok(new RegExp('\\b' + nFound + ' tutorials').test(sum) && /hours/.test(sum) && /weeks? at an hour a day/.test(sum), 'a path shows its size and time: ' + sum.replace(/\s+/g, ' '));
    eq(errs, [], 'paths page has no errors');
    await page.screenshot({ path: process.env.LIB_SHOTS ? path.join(process.env.LIB_SHOTS, 'paths.png') : '/dev/null', fullPage: true }).catch(() => {});
    await ctx.close();
  }

  /* ---------- the drill: a job posting picks the tutorials ---------- */
  {
    const { page, ctx, errs } = await open('/drill/index.html?seed=t3');
    await page.waitForSelector('#start');
    await page.click('.match summary');
    const posting = 'We need Snowflake and dbt. Snowflake experience is a must, with Airflow. PostgreSQL helps. Hadoop or Oracle is a plus. Terraform for infrastructure. MARKER-ZQ';
    await page.fill('#jd', posting);
    await page.click('[data-a="match"]');
    const chosen = await page.locator('.cb[aria-pressed="true"]').evaluateAll(els => els.map(e => e.getAttribute('data-c')).sort());
    const want = ['airflow', 'dbt', 'postgresql', 'snowflake', 'snowflake-dbt'].concat(course('terraform') ? ['terraform'] : []).sort();
    eq(chosen, want, 'the posting chooses the tutorials it names, and PostgreSQL does not count as SQL');
    const said = await page.locator('#matched').innerText();
    ok(/^Chosen from your posting: Snowflake \(2\)/.test(said), 'the most mentioned tool comes first, with its count: ' + said);
    ok(/No tutorial here covers: Hadoop, Oracle/.test(said) && (course('terraform') ? !/covers:.*Terraform/.test(said) : /covers:.*Terraform/.test(said)), 'tools without a tutorial are named: ' + said);
    const kept = await page.evaluate(() => Object.keys(localStorage).map(k => localStorage.getItem(k)).join(' '));
    ok(!kept.includes('MARKER-ZQ'), 'the pasted text is not stored');
    await page.click('[data-l="1"]');
    eq(await page.locator('#jd').inputValue(), posting, 'the posting stays in the box when the level changes');
    await page.click('[data-c="airflow"]');
    eq(await page.locator('#matched').innerText(), '', 'a choice made by hand clears the note about the posting');
    await page.fill('#jd', 'You spark curiosity, stay at the helm and design dataflows. NoSQL and JavaScript only.');
    const before = await page.locator('.cb[aria-pressed="true"]').count();
    await page.click('[data-a="match"]');
    ok(/your choice is unchanged/.test(await page.locator('#matched').innerText()) && (await page.locator('.cb[aria-pressed="true"]').count()) === before, 'everyday words that look like tool names change nothing');
    eq(errs, [], 'the posting matcher has no errors');
    await ctx.close();
  }

  /* ---------- the drill: a mock interview, its report, the streak and the progress panel ---------- */
  {
    const d = today();
    const seed = { v: 1, prefs: { sel: ['sql', 'python'], level: 2, mode: 'mock', size: 5 }, items: { 'sql/x1': { s: 3, d: d + 9, l: 3, n: 3 }, 'sql/x2': { s: 0, d: d, l: 1, n: 1 }, 'sql/x3': { s: 1, d: d + 1, l: 2, n: 1 } }, days: [d - 2, d - 1] };
    const { page, ctx, errs } = await open('/drill/index.html?seed=t4', { fn: s => { if (!localStorage.getItem('dep.drill.v1')) localStorage.setItem('dep.drill.v1', JSON.stringify(s)); }, arg: seed });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.waitForSelector('#start');
    eq(await page.locator('.stats .st.streak b').innerText(), '2', 'two days of practice make a run of two');
    eq(await page.locator('#progress .panel h2').innerText(), 'Where you stand', 'progress shows once something is graded');
    eq(await page.locator('.progress [data-course="sql"] > span:last-child').innerText(), '1 solid, 1 learning, 1 missed, of ' + course('sql').byLevel[3], 'the progress panel counts solid, learning and missed');
    await page.click('#start'); await page.waitForSelector('.qtext');
    const asked = [];
    for (let i = 0; i < 5; i++) {
      eq(await page.locator('.runbar .count').innerText(), 'Mock interview: question ' + (i + 1) + ' of 5', 'the round counts its questions');
      eq(await page.locator('.answer, .grade, .chk').count(), 0, 'no answer shows during the round');
      asked.push({ course: await page.locator('.tag.course').innerText(), level: await page.locator('.tag.lvl').innerText() });
      ok(/^0:0\d of about \d+:\d\d$/.test(await page.locator('.tout').innerText()), 'the clock starts by itself: ' + await page.locator('.tout').innerText());
      await page.keyboard.press('Space');
      await page.waitForFunction(n => { const c = document.querySelector('.runbar .count'); return c && c.textContent !== 'Mock interview: question ' + n + ' of 5'; }, i + 1);
    }
    eq([...new Set(asked.map(a => a.course))].sort(), ['Python', 'SQL'], 'the round takes turns between the tutorials');
    const rank = { Junior: 1, Senior: 2, Extra: 3 };
    ok(asked.every((a, i) => !i || rank[asked[i - 1].level] <= rank[a.level]), 'easier questions come first: ' + asked.map(a => a.level).join(' '));
    const grades = [3, 2, 1, 3, 3];
    for (let i = 0; i < 5; i++) {
      await page.waitForSelector('.grade');
      eq(await page.locator('.runbar .count').innerText(), 'Review ' + (i + 1) + ' of 5', 'the review walks through the answers');
      ok(/You took 0:0\d\. The target was/.test(await page.locator('.took').innerText()), 'the review says how long you took');
      if (i === 0) {
        const n = await page.locator('.chk input').count();
        await page.locator('.chk input').nth(0).check();
        eq(await page.locator('.grade button.suggested').getAttribute('data-g'), '2', 'one point of ' + n + ' suggests Partly');
        for (let k = 1; k < n; k++) await page.locator('.chk input').nth(k).check();
        eq(await page.locator('.grade button.suggested').getAttribute('data-g'), '3', 'every point suggests Clear');
        ok(new RegExp('^You ticked ' + n + ' of ' + n + ' points').test(await page.locator('#suggest').innerText()), 'and says why');
      }
      await page.keyboard.press(String(grades[i]));
    }
    await page.waitForSelector('.report');
    eq(await page.locator('#score').innerText(), '70%', 'three Clear, one Partly and one Missed make 70 percent');
    eq(await page.locator('.review.gaps > li').count(), 2, 'the report lists the two answers that were not clear');
    ok((await page.locator('.review.gaps > li ul li').count()) >= 4, 'with the points that were not ticked');
    eq(await page.locator('.review.gaps > li > a[href^="../"]').count(), 2, 'each gap links into its tutorial');
    eq(await page.locator('.panel h2', { hasText: 'Go back to these' }).count(), 0, 'and the list is not repeated below');
    await page.click('[data-a="copy"]');
    await page.waitForFunction(() => /Copied/.test(document.getElementById('copied').textContent));
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    ok(/^Mock interview, my own rating: 70% on 5 rated answers\n/.test(clip) && /\nTime: 0:\d\d used, \d+:\d\d planned, 0 over time\n/.test(clip) && clip.split('\n').some(l => l.startsWith('  - ')), 'the copied report holds the score, the time and the points: ' + clip.slice(0, 80));
    await page.keyboard.press('1'); await page.keyboard.press('3');
    const st = await store(page, 'dep.drill.v1');
    eq([st.mocks.length, st.mocks[0].pct, st.mocks[0].n], [1, 70, 5], 'the score of the round is kept');
    ok(st.days.includes(d), 'today counts as a day of practice');
    eq(Object.keys(st.items).length, 8, 'the five answers were graded into the repetition plan');
    await page.click('[data-a="setup"]'); await page.waitForSelector('#start');
    eq(await page.locator('.stats .st.streak b').innerText(), '3', 'the run of days grows to three');
    ok(/Your last mock rounds: 70%\./.test(await page.locator('#mocks').innerText()), 'the start screen shows the last score');
    // ending a round early reviews only what was answered
    await page.click('#start'); await page.waitForSelector('.qtext');
    await page.keyboard.press('Space'); await page.waitForFunction(() => /question 2 of/.test(document.querySelector('.runbar .count').textContent));
    await page.keyboard.press('Space'); await page.waitForFunction(() => /question 3 of/.test(document.querySelector('.runbar .count').textContent));
    await page.click('[data-a="stop"]'); await page.waitForSelector('.grade');
    eq(await page.locator('.runbar .count').innerText(), 'Review 1 of 2', 'an early end reviews the two answers');
    await page.click('[data-a="skip"]');
    eq(await page.locator('.runbar .count').innerText(), 'Review 2 of 2', 'an answer can be left without a grade');
    await page.keyboard.press('3'); await page.waitForSelector('.report');
    eq(await page.locator('#score').innerText(), '100%', 'the score counts graded answers only');
    eq(errs, [], 'the mock interview has no errors, also when a digit is pressed on the report');
    await ctx.close();
  }

  /* ---------- the drill: record an answer and hear it again ---------- */
  {
    const mic = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    for (const denied of [false, true]) {
      const c = await mic.newContext({ viewport: { width: 390, height: 844 } });
      await c.addInitScript(no => {
        const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        window.__tracks = [];
        navigator.mediaDevices.getUserMedia = q => no ? Promise.reject(new Error('denied')) : real(q).then(s => { window.__tracks.push(...s.getTracks()); return s; });
      }, denied);
      const page = await c.newPage(), errs = [];
      page.on('pageerror', e => errs.push(String(e)));
      await page.goto(base + '/drill/index.html?seed=t5');
      await page.waitForSelector('#start'); await page.click('#start'); await page.waitForSelector('.qtext');
      await page.click('[data-a="rec"]');
      if (denied) {
        await page.waitForFunction(() => /did not give access/.test(document.querySelector('.recout').textContent));
        await page.click('[data-a="reveal"]'); await page.waitForSelector('.grade');
        eq(await page.locator('audio').count(), 0, 'without a microphone the drill goes on without a recording');
      } else {
        await page.waitForSelector('[data-a="rec"].live');
        await page.waitForTimeout(900);
        await page.click('[data-a="rec"]'); await page.waitForSelector('.rec audio');
        eq(await page.locator('[data-a="rec"]').innerText(), 'Record it again', 'a recording can be made again');
        ok((await page.locator('.rec audio').getAttribute('src')).startsWith('blob:'), 'the recording stays in the page');
        eq(await page.evaluate(() => window.__tracks.map(t => t.readyState)), ['ended'], 'the microphone is released');
        const src = await page.locator('.rec audio').getAttribute('src');
        await page.click('[data-a="reveal"]'); await page.waitForSelector('.grade');
        eq(await page.locator('.rec audio').getAttribute('src'), src, 'the answer screen plays the same recording');
        await page.waitForFunction(() => { const a = document.querySelector('.rec audio'); return a && isFinite(a.duration) && a.duration > 0.5 && a.currentTime === 0; }, null, { timeout: 5000 }).catch(() => {});
        const dur = await page.locator('.rec audio').evaluate(a => [a.duration, a.currentTime]);
        ok(isFinite(dur[0]) && dur[0] > 0.5 && dur[1] === 0, 'the player knows how long the recording is and starts at the beginning: ' + dur);
        const size = await page.evaluate(u => fetch(u).then(r => r.blob()).then(b => b.size), src);
        ok(size > 500, 'the recording holds sound data (' + size + ' bytes)');
        await page.keyboard.press('3'); await page.waitForSelector('.qtext');
        // the microphone goes away while recording: the recorder stops by itself and nothing hangs
        await page.click('[data-a="rec"]'); await page.waitForSelector('[data-a="rec"].live'); await page.waitForTimeout(400);
        await page.evaluate(() => window.__tracks.forEach(t => { if (t.readyState === 'live') { t.stop(); t.dispatchEvent(new Event('ended')); } }));
        await page.waitForTimeout(400);
        await page.click('[data-a="reveal"]'); await page.waitForSelector('.grade', { timeout: 5000 });
        await page.keyboard.press('3'); await page.waitForSelector('.qtext');
        await page.evaluate(() => { window.__tracks.length = 1; });
        // recording while moving on: the clip is finished and the microphone is let go
        await page.keyboard.press('r'); await page.waitForSelector('[data-a="rec"].live'); await page.waitForTimeout(500);
        await page.click('[data-a="reveal"]'); await page.waitForSelector('.grade');
        eq(await page.locator('.rec audio').count(), 1, 'showing the answer ends the recording and keeps it');
        eq(await page.evaluate(() => window.__tracks.map(t => t.readyState)), ['ended', 'ended'], 'and releases the microphone');
        const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        ok(w[0] <= w[1] + 1, 'the answer screen with a recording does not scroll sideways on a phone (' + w.join(' > ') + ')');
      }
      eq(errs, [], 'recording (' + (denied ? 'denied' : 'allowed') + ') has no errors');
      await c.close();
    }
    await mic.close();
  }

  /* ---------- the drill: a first visit has no empty progress panel ---------- */
  {
    const { page, ctx } = await open('/drill/index.html');
    await page.waitForSelector('#start');
    eq(await page.locator('#progress .panel').count(), 0, 'no progress panel before anything is graded');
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

  /* ---------- the drill: every question fits a small phone. The drill picks at random, so a test of a few would miss the long ones ---------- */
  {
    const bank = { LIBQ: {} }, folder = require('path').join(__dirname, '../drill/data');
    for (const f of require('fs').readdirSync(folder)) new Function('window', require('fs').readFileSync(require('path').join(folder, f), 'utf8'))(bank);
    const qs = Object.entries(bank.LIBQ).flatMap(([id, l]) => l.map(q => ({ k: id + '/' + q.id, texts: [q.q, q.short, q.long || '', ...(q.pts || []), ...(q.fu || []).flat(), q.trap || '', q.real || ''] })));
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' }), page = await ctx.newPage();
    await page.goto(base + '/drill/index.html'); await page.locator('#start').click(); await page.waitForSelector('.qcard'); await page.click('[data-a="reveal"]'); await page.waitForSelector('#ans');
    const wide = await page.evaluate(qs => qs.filter(q => {
      const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      document.getElementById('ans').innerHTML = q.texts.map(t => '<p>' + esc(t).replace(/`([^`]+)`/g, '<code>$1</code>') + '</p>').join('');
      return document.documentElement.scrollWidth > innerWidth;
    }).map(q => q.k), qs);
    ok(qs.length > 50 && !wide.length, qs.length + ' drill questions, ' + wide.length + ' of them push the page sideways at 320 pixels: ' + wide.slice(0, 5).join(', '));
    await ctx.close();
  }

  await browser.close(); srv.close();
  console.log(fails ? fails + ' of ' + checks + ' checks FAILED' : 'library: all ' + checks + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('library test crashed: ' + (e && e.stack || e)); process.exit(1); });
