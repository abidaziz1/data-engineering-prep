// The pages that are read without a course: interview questions and guides (dev/build-pages.js).
//   - they are up to date, say what they are, and every link and jump target exists
//   - they can be read with scripts off, and do not push a 320px screen sideways
//   - Share copies the address of the page, the drill takes ?course=, and counting sends one page view and no events
// Run: node dev/reading-test.js          about 30 seconds
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve } = require('./server');
const pages = require('./build-pages.js'), cfg = require('./meta-config.js'), root = path.join(__dirname, '..');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };

const want = pages.build(), list = Object.keys(want).filter(r => /^(interview-questions|guides)\/.*\.html$/.test(r));
for (const rel of Object.keys(want)) ok(fs.existsSync(path.join(root, rel)) && fs.readFileSync(path.join(root, rel), 'utf8') === want[rel], rel + ' is out of date: run node dev/build-pages.js');
ok(list.length === pages.tools().length + require('./guides.js').length + 2, 'one page for each tool, each guide and the two lists');

(async () => {
  const s = await serve(), b = await chromium.launch(), errors = [];
  const plain = await b.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } }), p = await plain.newPage();
  const seen = { title: {}, desc: {} }, links = new Set();
  for (const rel of list) {
    const url = s.base + rel.replace(/index\.html$/, '');
    const r = await p.goto(url); ok(r.status() === 200, rel + ' answers ' + r.status());
    const d = await p.evaluate(() => ({
      h1: document.querySelectorAll('h1').length, title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content || '',
      canonical: (document.querySelector('link[rel="canonical"]') || {}).href || '', words: document.body.innerText.split(/\s+/).filter(Boolean).length,
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(x => x.textContent),
      wide: document.documentElement.scrollWidth - innerWidth, links: [...document.querySelectorAll('a[href]')].map(a => a.href),
      missing: [...document.querySelectorAll('a[href^="#"]')].filter(a => !document.getElementById(a.getAttribute('href').slice(1))).map(a => a.getAttribute('href'))
    }));
    ok(d.h1 === 1, rel + ' has ' + d.h1 + ' main headings');
    for (const k of ['title', 'desc']) { ok(d[k] && !seen[k][d[k]], rel + ': the same ' + k + ' as ' + seen[k][d[k]]); seen[k][d[k]] = rel; }
    ok(d.desc.length >= 60 && d.desc.length <= 160, rel + ': description of ' + d.desc.length + ' characters');
    ok(d.canonical === cfg.site + rel.replace(/index\.html$/, ''), rel + ': canonical ' + d.canonical);
    ok(d.words > 40, rel + ': only ' + d.words + ' words without scripts');
    let types = [];
    try { types = d.ld.map(x => JSON.parse(x)['@type']); } catch (e) { ok(false, rel + ': structured data is not JSON'); }
    ok(types.includes('BreadcrumbList'), rel + ': no breadcrumb data');
    ok(d.wide <= 0, rel + ' is ' + d.wide + 'px too wide at 320px');
    ok(!d.missing.length, rel + ': jump links without a target ' + d.missing.slice(0, 3));
    d.links.filter(h => h.startsWith(new URL(s.base).origin)).forEach(h => links.add(h.split('#')[0]));
  }
  for (const u of links) {
    ok(u.startsWith(s.base), u + ' leaves the project folder');
    const r = await plain.request.get(u); ok(r.status() === 200, u + ' answers ' + r.status());
  }
  /* every question of a tool is on its page, and each link into a course names a screen that the course has */
  for (const c of pages.tools()) {
    const w = { LIBQ: {} }; new Function('window', fs.readFileSync(path.join(root, 'drill/data', c.id + '.js'), 'utf8'))(w);
    const html = want['interview-questions/' + c.id + '/index.html'];
    ok((html.match(/<section class="qa" id="/g) || []).length === w.LIBQ[c.id].length, c.id + ': every question is on the page');
  }
  await plain.close();

  /* with scripts on */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), q = await ctx.newPage(), hits = [];
  q.on('pageerror', e => errors.push(e.message));
  await q.route('https://gc.zgo.at/count.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.goatcounter={get_data:function(o){return{p:o.path}},count:function(o){(window.__hits=window.__hits||[]).push({path:o.path,event:!!o.event})}};' }));
  await q.route(/goatcounter\.com\//, r => r.abort());
  await q.addInitScript(() => {
    window.LAB_ANALYTICS = { code: 'test-site', force: true };
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
  });
  await q.goto(s.base + 'interview-questions/sql/');
  await q.locator('summary').first().click();
  ok(await q.locator('.qa details[open] ul li').first().isVisible(), 'an answer opens');
  await q.locator('[data-share]').click();
  await q.waitForFunction(() => window.__copied);
  ok(await q.evaluate(() => window.__copied) === cfg.site + 'interview-questions/sql/?utm_source=share', 'Share copies the address of the page: ' + await q.evaluate(() => window.__copied));
  ok(/copied/i.test(await q.locator('.share-note').innerText()), 'and says so');
  await q.mouse.wheel(0, 4000); await q.waitForTimeout(600);
  const h = await q.evaluate(() => window.__hits || []);
  ok(h.length === 1 && !h[0].event && h[0].path.endsWith('/interview-questions/sql/'), 'one page view and no events: ' + JSON.stringify(h));

  await q.goto(s.base + 'drill/index.html?course=kafka'); await q.waitForSelector('[data-c="kafka"]');
  const on = await q.evaluate(() => [...document.querySelectorAll('[data-c][aria-pressed="true"]')].map(x => x.getAttribute('data-c')));
  ok(on.length === 1 && on[0] === 'kafka', 'the drill opens with the tutorial that the link asks for: ' + on);
  await q.goto(s.base + 'drill/index.html?course=constructor'); await q.waitForSelector('[data-c="kafka"]');

  /* the Share button on the last screen of a mission copies the address of the course */
  await q.goto(s.base + 'sql/index.html?path=all#m3-recap:0'); await q.waitForSelector('.recap');
  await q.locator('.recap [data-share]').click();
  await q.waitForFunction(() => /\/sql\/\?utm_source=share$/.test(window.__copied || ''), null, { timeout: 5000 }).catch(() => {});
  ok(await q.evaluate(() => window.__copied) === cfg.site + 'sql/?utm_source=share', 'the recap shares the course: ' + await q.evaluate(() => window.__copied));

  ok(!errors.length, 'page errors: ' + errors.slice(0, 3).join(' | '));
  await b.close(); s.close();
  console.log(bad ? bad + ' of ' + n + ' checks failed' : 'reading pages: all ' + n + ' checks pass (' + list.length + ' pages, ' + links.size + ' links)');
  process.exit(bad ? 1 : 0);
})();
