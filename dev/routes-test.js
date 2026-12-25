// Follows the links that learners rely on, with the site inside a project folder (/data-engineering-prep/), the way GitHub Pages serves it.
//   1. Every step of every learning path: the address that the browser resolves, the tutorial behind it and the path it opens on
//   2. Every link inside the site from the front page, the paths, the drill, the privacy page and every tutorial
//   3. The privacy link on the pages that show it
//   4. Play all steps: advance, stop at the end, replay, pause, Next, Back, Map, path change, link, hidden page, reduced motion
//   5. A returning learner who opens a link made for another path
// Run: node dev/routes-test.js        (needs Playwright with Chromium)
const { chromium } = require('playwright');
const http = require('http');
const { serve, PREFIX } = require('./server');
let checks = 0, fails = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');
const status = url => new Promise((res, rej) => http.get(url, r => { r.resume(); res(r.statusCode); }).on('error', rej));
const PLAY = 4600;

(async () => {
  const s = await serve(), browser = await chromium.launch();
  const fresh = async (o) => {
    o = o || {};
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 } }, o.ctx));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    if (o.saved) await ctx.addInitScript(a => { if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); Object.keys(a).forEach(k => localStorage.setItem(k, JSON.stringify(a[k]))); } }, o.saved);
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    return { ctx, page, errs };
  };

  /* ---------- 1. the learning paths ---------- */
  {
    const { ctx, page } = await fresh();
    await page.goto(s.base + 'paths/index.html'); await page.waitForSelector('.pathcard');
    const defs = await page.evaluate(() => window.PATHS.map(p => p.steps.map(x => ({ p: p.id, c: x.c, t: x.t }))).flat());
    const got = await page.evaluate(() => [...document.querySelectorAll('.pathcard li a.name')].map(a => ({ href: a.href, p: a.closest('.pathcard').id })));
    eq(got.length, defs.length, 'every step of every path has a link');
    got.forEach((g, i) => eq(g.href, s.base + defs[i].c + '/index.html?path=' + defs[i].t, 'path ' + defs[i].p + ', step ' + defs[i].c));
    const pairs = [...new Set(got.map(g => g.href))];
    console.log(got.length + ' steps on ' + new Set(defs.map(d => d.p)).size + ' paths, ' + pairs.length + ' distinct course and track links');
    await ctx.close();
    const queue = pairs.slice();
    await Promise.all([0, 1, 2, 3].map(async () => {
      while (queue.length) {
        const u = queue.shift(), m = u.slice(s.base.length).match(/^([\w-]+)\/index\.html\?path=(\w+)$/), x = await fresh();
        const r = await x.page.goto(u);
        eq(r.status(), 200, u);
        const at = await x.page.evaluate(() => window.LAB && LAB.app && { id: LAB.config.id, t: LAB.app.state.track, h: document.querySelector('#stage-title').textContent });
        ok(at && at.id === m[1] && at.t === m[2] && at.h, u + ' opens ' + m[1] + ' on ' + m[2] + ': ' + JSON.stringify(at));
        ok(await x.page.evaluate(p => location.pathname.startsWith(p), PREFIX), u + ' stays inside the project folder');
        eq(x.errs, [], u + ' has no errors');
        await x.ctx.close();
      }
    }));
  }

  /* ---------- 2. every link inside the site ---------- */
  {
    const { ctx, page } = await fresh();
    await page.goto(s.base); await page.waitForSelector('.card');
    const courses = await page.evaluate(() => LIB.courses.map(c => c.href));
    const pages = ['index.html', 'paths/index.html', 'drill/index.html', 'desk/index.html', 'shared/analytics.html', 'analytics/index.html'].concat(courses), links = {};
    for (const p of pages) {
      await page.goto(s.base + p); await page.waitForTimeout(p.includes('index.html') ? 60 : 0);
      (await page.evaluate(() => { const b = document.querySelector('#menu-btn'); if (b) b.click(); return [...document.querySelectorAll('a[href]')].map(a => a.href); }))
        .filter(h => h.startsWith(s.origin)).forEach(h => { const u = h.split('#')[0]; (links[u] = links[u] || []).push(p); });
    }
    for (const u of Object.keys(links)) { ok(u.startsWith(s.base), u + ' stays inside the project folder, from ' + links[u][0]); eq(await status(u), 200, u + ' from ' + links[u][0]); }
    console.log(Object.keys(links).length + ' internal links from ' + pages.length + ' pages');
    await ctx.close();
  }

  /* ---------- 3. the privacy link ---------- */
  for (const p of ['index.html', 'paths/index.html', 'drill/index.html', 'desk/index.html']) {
    const { ctx, page } = await fresh();
    await page.goto(s.base + p); await page.waitForTimeout(150);
    const a = await page.evaluate(() => [...document.querySelectorAll('a')].filter(x => /privacy/i.test(x.textContent)).map(x => x.href));
    ok(a.length > 0, p + ' shows the privacy link');
    for (const h of a) { eq(h, s.base + 'shared/analytics.html', p + ': privacy link'); eq(await status(h), 200, h); }
    await ctx.close();
  }

  /* ---------- 4. Play all steps ---------- */
  {
    const play = async (o) => {
      const x = await fresh(Object.assign({ saved: { 'dep.sql.v1': { track: 'senior', chosen: true } } }, o));
      await x.page.clock.install();
      await x.page.goto(s.base + 'sql/index.html#m0-map:0'); await x.page.waitForSelector('.btn-play');
      x.at = () => x.page.evaluate(() => location.hash.slice(1) + ' ' + ((document.querySelector('.btn-play') || {}).textContent || '-'));
      x.wait = n => x.page.clock.runFor(PLAY * n + 50);
      return x;
    };
    let x = await play(); const n = await x.page.evaluate(() => LAB.app.sceneById('m0-map').steps.length);
    eq(await x.at(), 'm0-map:0 Play all steps', 'before Play');
    await x.page.click('.btn-play'); eq(await x.at(), 'm0-map:0 Pause', 'Play starts the timer');
    for (let i = 1; i < n; i++) { await x.wait(1); eq(await x.at(), 'm0-map:' + i + (i === n - 1 ? ' Play again' : ' Pause'), 'step ' + (i + 1) + ' of ' + n); }
    await x.wait(3); eq(await x.at(), 'm0-map:' + (n - 1) + ' Play again', 'it stays on the last step');
    await x.page.click('.btn-play'); eq(await x.at(), 'm0-map:0 Pause', 'Play again starts from the first step');
    await x.wait(1); eq(await x.at(), 'm0-map:1 Pause', 'and moves on');
    await x.page.click('.btn-play'); await x.wait(3); eq(await x.at(), 'm0-map:1 Play all steps', 'Pause stops it, and it stays stopped');
    await x.page.click('.btn-play'); await x.page.click('#next'); eq(await x.at(), 'm0-map:2 Play all steps', 'Next takes the control'); await x.wait(2); eq(await x.at(), 'm0-map:2 Play all steps', 'and the timer is gone');
    await x.page.click('.btn-play'); await x.page.click('#back'); await x.wait(2); eq(await x.at(), 'm0-map:1 Play all steps', 'Back takes the control');
    await x.page.click('.btn-play'); await x.page.keyboard.press('ArrowRight'); await x.wait(2); eq(await x.at(), 'm0-map:2 Play all steps', 'the arrow keys take the control');
    await x.page.evaluate(() => { location.hash = 'm0-map:0'; }); await x.page.waitForTimeout(30);
    await x.page.click('.btn-play'); await x.page.click('#menu-btn'); await x.wait(2); eq(await x.at(), 'm0-map:0 Play all steps', 'the Map stops it');
    await x.page.click('[data-m="close"]');
    await x.page.click('.btn-play'); await x.page.evaluate(() => LAB.app.setTrack('junior')); await x.wait(2); eq(await x.at(), 'm0-map:0 Play all steps', 'a new path stops it');
    await x.page.click('.btn-play'); await x.page.evaluate(() => { location.hash = 'm1-order:0'; }); await x.page.waitForTimeout(30); const here = await x.at(); await x.wait(3); eq(await x.at(), here, 'a link to another screen stops it');
    await x.page.evaluate(() => { location.hash = 'm0-map:0'; }); await x.page.waitForTimeout(30);
    await x.page.click('.btn-play');
    await x.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await x.wait(3); eq(await x.at(), 'm0-map:0 Play all steps', 'a hidden page stops it');
    await x.page.click('.btn-play'); await x.page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await x.wait(2); eq(await x.at(), 'm0-map:0 Play all steps', 'leaving the lesson stops it');
    await x.page.click('#next');                          /* the first step lights no arrow, the second one does */
    ok(await x.page.evaluate(() => document.querySelectorAll('.graph animateMotion').length > 0), 'the diagram moves');
    await x.page.click('.btn-still'); eq(await x.page.evaluate(() => [document.querySelectorAll('.graph animateMotion').length, document.querySelectorAll('.graph .pk').length > 0, document.querySelector('.btn-still').textContent]), [0, true, 'Start the movement'], 'Stop the movement holds the blocks in place');
    await x.page.click('#next'); eq(await x.page.evaluate(() => document.querySelectorAll('.graph animateMotion').length), 0, 'and it stays that way on the next step');
    eq(x.errs, [], 'Play has no errors'); await x.ctx.close();
    x = await play({ ctx: { viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' } });
    await x.page.click('.btn-play'); await x.wait(1); eq(await x.at(), 'm0-map:1 Pause', 'reduced motion: Play still turns the steps when you ask for it');
    eq(await x.page.evaluate(() => [document.querySelectorAll('.graph animateMotion').length, document.querySelectorAll('.graph .pk').length > 0, document.querySelector('.btn-still').hidden]), [0, true, true], 'reduced motion: the blocks are drawn and do not move');
    await x.ctx.close();
  }

  /* ---------- 5. links made for another path ---------- */
  {
    const saved = { 'dep.sql.v1': { track: 'senior', chosen: true, xp: 40, frame: 'm3-grain:0', seen: { 'm3-grain:0': 1 }, ans: { 'm3-q-grain': { tries: 0, ok: true } }, awarded: { 'm3-q-grain': 1 } } };
    const st = p => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('dep.sql.v1')), n = document.querySelector('#arrive'); return { t: v.track, ans: !!v.ans['m3-q-grain'].ok, xp: v.xp >= 40, note: n.hidden ? '' : n.innerText.replace(/\s+/g, ' '), chip: document.querySelector('#path-chip').textContent }; });
    let x = await fresh({ saved });
    await x.page.goto(s.base + 'sql/index.html?path=junior'); let r = await st(x.page);
    ok(r.t === 'senior' && r.chip === 'Path: Senior', 'a junior link keeps the senior path and the page names it: ' + JSON.stringify(r));
    ok(/You are on: Senior path/.test(r.note) && /made for: Junior path/.test(r.note), 'the notice names both paths: ' + r.note);
    await x.page.click('#arrive [data-n="junior"]'); r = await st(x.page);
    ok(r.t === 'junior' && r.ans && r.xp && !r.note && r.chip === 'Path: Junior', 'one button switches, and answers and points stay: ' + JSON.stringify(r));
    await x.ctx.close();
    x = await fresh({ saved });
    await x.page.goto(s.base + 'sql/index.html?path=all'); r = await st(x.page);
    ok(r.t === 'all' && /Go back to: Senior path/.test(r.note), 'a link for a wider path opens it and offers the way back: ' + JSON.stringify(r));
    await x.page.click('#arrive [data-n="senior"]'); r = await st(x.page); ok(r.t === 'senior' && r.ans, 'and the way back works');
    await x.ctx.close();
    x = await fresh({ saved: { 'dep.sql.v1': Object.assign({}, saved['dep.sql.v1'], { track: 'junior' }) } });
    await x.page.goto(s.base + 'sql/index.html#m3-distinct:0'); r = await st(x.page);
    ok(r.t === 'senior' && /not part of: Junior path/.test(r.note) && (await x.page.evaluate(() => location.hash)) === '#m3-distinct:0', 'an old bookmark to a senior screen still opens it, and the page says why the path changed: ' + JSON.stringify(r));
    await x.ctx.close();
    x = await fresh();
    await x.page.goto(s.base + 'sql/index.html?path=junior#m3-fan-lab:0'); r = await x.page.evaluate(() => [LAB.app.state.track, location.hash, document.querySelector('#arrive').hidden]);
    eq(r, ['junior', '#m3-fan-lab:0', true], 'a first visit gets the path and the screen of the link, with no notice');
    await x.ctx.close();
  }
  await browser.close(); await s.close();
  console.log(fails ? fails + ' of ' + checks + ' checks failed' : 'routes: ' + checks + ' checks passed');
  process.exit(fails ? 1 : 0);
})();
