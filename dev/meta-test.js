// What a shared link, a search engine and a wrong address get.
//   - every page has its title, address, preview tags and picture, and sitemap.xml lists them (dev/build-meta.js)
//   - the "page not found" page works at any depth, suggests the right page and hands search words to the front page
// Run: node dev/meta-test.js          about 20 seconds
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { serve, PREFIX } = require('./server');
const meta = require('./build-meta.js'), cfg = require('./meta-config.js'), root = path.join(__dirname, '..');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };

const stale = meta.problems();
ok(!stale.length, 'preview tags, pictures and sitemap (node dev/build-meta.js --pictures): ' + stale.slice(0, 3).join(' | '));
ok(new URL(cfg.site).pathname === PREFIX, 'the address in dev/meta-config.js and the folder in dev/server.js are the same');
const lost = fs.readFileSync(path.join(root, '404.html'), 'utf8');
const paths = [...lost.matchAll(/(?:href|src)="([^"]*)"/g)].map(m => m[1]);
ok(paths.length > 5 && paths.every(p => p.startsWith(PREFIX)), 'every path of 404.html starts with ' + PREFIX + ': ' + paths.filter(p => !p.startsWith(PREFIX)));
ok(lost.includes("BASE = '" + PREFIX + "'") && /name="robots" content="noindex"/.test(lost), '404.html knows the folder and asks search engines to skip it');

(async () => {
  const s = await serve(), b = await chromium.launch(), errors = [];
  const c = await b.newContext({ viewport: { width: 1200, height: 900 } }), p = await c.newPage(), sent = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('a dialog opened'); d.dismiss(); });
  p.on('request', r => sent.push(r.url() + ' ' + (r.postData() || '')));
  const guesses = () => p.locator('#guess a').evaluateAll(l => l.map(a => [a.textContent, a.getAttribute('href')]));
  const at = async u => { const r = await p.goto(s.base + u); ok(r.status() === 404, u + ' answers ' + r.status()); await p.locator('#seek').waitFor(); return guesses(); };

  /* the links that were once broken: a course asked for inside paths/ */
  let g = await at('paths/sql/index.html?path=junior#m3-fan-lab:0');
  ok(await p.locator('h1').innerText() === 'That page is not here' && (await p.locator('#asked').innerText()).includes('paths/sql/index.html'), 'the page says what was asked for');
  ok(g[0] && g[0][0].startsWith('SQL') && g[0][1] === PREFIX + 'sql/?path=junior#m3-fan-lab:0', 'the course comes first, with the track and the bookmark: ' + JSON.stringify(g));
  await p.locator('#guess a').first().click(); await p.locator('#stage-body').waitFor({ timeout: 15000 }).catch(() => {});
  ok(p.url() === s.base + 'sql/?path=junior#m3-fan-lab:0', 'the suggestion opens that screen: ' + p.url());
  for (const [u, want] of [['snowflak/index.html', 'snowflake'], ['deep/er/still/postgres/', 'postgresql'], ['SQL', 'sql'], ['system_design.html', 'system-design'], ['dril/', 'drill'], ['desk.html', 'desk']]) {
    g = await at(u); ok(g[0] && g[0][1] === PREFIX + want + '/', u + ' suggests ' + want + ': ' + JSON.stringify(g[0]));
  }
  ok((await at('zzqxwv')).length === 0 && await p.locator('#guess').isHidden(), 'nothing is suggested for an address like no page');
  g = await at('%3Cimg%20src=x%20onerror=alert(1)%3E');
  ok(await p.locator('#asked img').count() === 0, 'an address with a tag in it is shown as text');
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 700 }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling at ' + w); }
  await p.setViewportSize({ width: 1200, height: 900 });

  /* search: the words travel after #, show their results and leave the address */
  await at('no/such/page'); sent.length = 0;
  await p.locator('#q').fill('duplicate rows'); await p.locator('#q').press('Enter');
  await p.locator('#results .res').first().waitFor({ timeout: 10000 });
  ok(await p.locator('#find').inputValue() === 'duplicate rows' && await p.locator('#results .res').count() >= 2, 'the front page shows the results for the words');
  ok(p.url() === s.base, 'the words leave the address: ' + p.url());
  ok(!sent.some(u => /duplicate/i.test(decodeURIComponent(u.replace(/#[^ ]*/, '')))), 'no request carries the words: ' + sent.filter(u => /duplicate/i.test(u)).join(' | '));
  ok(!errors.length, 'errors: ' + errors.join(' | '));
  await b.close(); await s.close(); console.log('meta: ' + n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
