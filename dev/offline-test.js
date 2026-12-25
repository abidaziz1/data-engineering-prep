/* Checks that the site works without a connection. A small server stands in for GitHub Pages, inside the project folder: the test can switch it off, hold its answers, and change a file on it.
     node dev/offline-test.js            the saved pages, the list, updates and a silent network
     node dev/offline-test.js --walk     also opens every screen of every course and checks that the list names each file a screen asks for */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), PREFIX = '/data-engineering-prep/';
const OB = require('./build-offline.js');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } return c; };

const g = {}; new Function('window', fs.readFileSync(path.join(root, 'shared/data/offline.js'), 'utf8'))(g);
const L = g.OFFLINE_LIST;
const item = id => L.items.find(i => i.id === id);

/* the list is current, and every page of the site has the script */
{
  const names = s => s.replace(/"sizes":\[[^\]]*\]/, '');
  ok(names(OB.build()) === names(fs.readFileSync(path.join(root, 'shared/data/offline.js'), 'utf8')), 'shared/data/offline.js is current: run node dev/build-offline.js');
  const pages = [];
  (function walk(d) {
    for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
      if (e.isDirectory()) { if (!['node_modules', '.git', 'vendor', 'dev', 'docs', 'verify'].includes(e.name)) walk(path.join(d, e.name)); }
      else if (e.name.endsWith('.html')) pages.push(path.join(d, e.name));
    }
  })('.');
  /* 404.html is left out: it is shown at any depth, and a saved copy of it would help nobody */
  for (const p of pages.filter(p => p !== '404.html')) ok(/<script src="(\.\.\/)*shared\/js\/offline\.js"><\/script>/.test(fs.readFileSync(path.join(root, p), 'utf8')), p + ' loads shared/js/offline.js');
  const lib = {}; new Function('window', fs.readFileSync(path.join(root, 'shared/data/library.js'), 'utf8'))(lib);
  ok(L.items.filter(i => i.group === 'courses').length === lib.LIB.courses.length, 'every course is on the list');
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.json': 'application/json', '.gz': 'application/gzip', '.zip': 'application/zip' };
const net = { down: false, silent: false, patch: {}, held: [] };

(async () => {
  const srv = http.createServer((req, res) => {
    if (net.down) return req.socket.destroy();
    if (net.silent) { net.held.push(res); return; }
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p + '/' === PREFIX) { res.writeHead(301, { location: PREFIX }); return res.end(); }
    if (!p.startsWith(PREFIX)) { res.statusCode = 404; return res.end(); }
    if (p.endsWith('/')) p += 'index.html';
    const rel = p.slice(PREFIX.length), f = path.join(root, rel);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'max-age=600');      /* what GitHub Pages sends */
    if (net.patch[rel] !== undefined) return res.end(net.patch[rel]);
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + PREFIX;
  const browser = await chromium.launch();

  if (process.argv.includes('--walk')) {
    const courses = L.items.filter(i => i.group === 'courses');
    const queue = courses.slice();
    await Promise.all([0, 1, 2, 3].map(async () => {
      for (let c; (c = queue.shift());) {
        const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage(), asked = new Set(), errs = [];
        page.on('request', r => { if (r.url().startsWith(base)) asked.add(decodeURIComponent(r.url().slice(base.length).split('?')[0].split('#')[0])); });
        page.on('pageerror', e => errs.push(e.message));
        const dir = c.own[0];
        await page.goto(base + dir + 'index.html?path=all'); await page.waitForFunction(() => window.LAB && LAB.chapters && LAB.chapters.length);
        const ids = await page.evaluate(() => LAB.chapters.flatMap(ch => ch.scenes.map(s => s.id)));
        for (const id of ids) await page.evaluate(k => new Promise(r => { location.hash = k; setTimeout(r, 15); }), id + ':0');
        await page.waitForTimeout(500);
        const listed = new Set(c.files.map(i => L.files[i]));
        const extra = [...asked].map(a => a.endsWith('/') || a === '' ? a + 'index.html' : a).filter(a => !listed.has(a));
        ok(extra.length === 0, c.id + ': the list leaves out ' + extra.join(', '));
        ok(errs.length === 0, c.id + ': ' + errs.slice(0, 3).join(' | '));
        console.log('  walked ' + c.id + ': ' + ids.length + ' screens, ' + asked.size + ' files');
        await ctx.close();
      }
    }));
  } else {
    const ctx = await browser.newContext(), page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    const text = () => page.evaluate(() => document.body.innerText);
    const inCache = f => page.evaluate(async u => !!(await (await caches.open(window.OFFLINE.cache)).match(u)), base + f);
    const waitCache = f => page.waitForFunction(async u => !!(await (await caches.open(window.OFFLINE.cache)).match(u)), base + f, { timeout: 20000 });
    const stateOf = id => page.locator('li[data-id="' + id + '"] .how').textContent();

    const ready = () => page.waitForFunction(() => window.LAB && LAB.chapters && LAB.chapters.length);
    const screen = async id => { await page.evaluate(k => { location.hash = k; }, id + ':0'); await page.waitForFunction(x => { const f = document.getElementById('stage-foot'); return f && f.innerText.endsWith(x); }, id, { timeout: 20000 }); };
    const lab = async (course, id, kind) => {
      await page.goto(base + course + '/index.html?path=all#' + id + ':0'); await ready(); await screen(id);
      await page.waitForSelector('.chal-lab[data-for="' + id + '"] .sl-edit', { state: 'attached' });
      /* type the course's own solution, so that the engine has real work to do */
      await page.fill('.sl-edit', await page.evaluate(k => LAB.chapters.flatMap(c => c.scenes).find(s => s.id === k).sol, id));
      await page.evaluate(() => { document.querySelector('.sl-out').innerHTML = ''; });
      await page.click('[data-' + kind + '="run"]');
      await page.waitForFunction(k => document.querySelector('.sl-out').textContent && !document.querySelector('[data-' + k + '="run"]').disabled, kind, { timeout: 60000 });
      return (await page.innerText('.sl-out')).replace(/\s+/g, ' ');
    };

    /* a first visit */
    await page.goto(base + 'git/index.html');
    await ready(); await page.waitForFunction(() => navigator.serviceWorker.controller);
    const later = await page.evaluate(() => LAB.chapters[2].scenes[0].id);
    await waitCache('git/'); await waitCache('shared/js/app.js'); await waitCache('offline/');
    await page.evaluate(() => localStorage.setItem('dep.keepme.v1', '1'));

    /* the network goes away */
    net.down = true;
    errs.length = 0;
    await page.reload(); await ready();
    ok(errs.length === 0, 'a course that you opened opens again without a connection: ' + errs.join(' | '));
    await screen(later);
    ok(true, 'and its screens work');
    await page.goto(base + 'git/index.html?path=junior#' + later + ':0');
    ok(await page.evaluate(() => !!(window.LAB && LAB.chapters)), 'with a different path and screen in the address too');
    await page.goto(base + 'python/index.html');
    ok(/No connection/.test(await text()) && /not saved on this device yet/.test(await text()), 'a page that you never opened says why it does not open');
    await page.click('a');
    await page.waitForSelector('li[data-id="python"]');
    ok(await stateOf('python') === 'Not saved', 'the list opens without a connection, even on a first visit to it');
    const seen = id => page.evaluate(i => [...document.querySelectorAll('li[data-id="' + i + '"] button')].filter(b => b.offsetWidth > 0).map(b => b.textContent), id);
    ok(String(await seen('python')) === 'Keep', 'a course that is not saved offers Keep and nothing else: ' + await seen('python'));
    ok(await stateOf('git') !== 'Not saved', 'and knows what is saved: ' + await stateOf('git'));
    await page.click('li[data-id="python"] [data-do="keep"]');
    await page.waitForFunction(() => /Could not save/.test(document.querySelector('#state').textContent));
    ok(true, 'keeping without a connection says that it failed');

    /* keep things that were never opened */
    net.down = false;
    await page.reload(); await page.waitForSelector('li[data-id="python"]');
    for (const id of ['python', 'sql', 'desk', 'front']) {
      if (await page.locator('li[data-id="' + id + '"] [data-do="keep"]').isVisible()) await page.click('li[data-id="' + id + '"] [data-do="keep"]');
      await page.waitForFunction(i => document.querySelector('li[data-id="' + i + '"] .how').textContent === 'Saved', id, { timeout: 90000 });
    }
    await page.waitForFunction(() => /^Saved:/.test(document.querySelector('#state').textContent), null, { timeout: 30000 }).catch(() => {});
    ok(/^Saved:/.test(await page.locator('#state').textContent()), 'the page says when it is done: ' + await page.locator('#state').textContent());
    ok(String(await seen('python')) === 'Remove', 'a saved course offers Remove and nothing else: ' + await seen('python'));

    /* a fresh browser would still hold nothing in memory: empty the ordinary browser cache, so that only the saved copies can answer */
    const cdp = await ctx.newCDPSession(page); await cdp.send('Network.clearBrowserCache');
    net.down = true;
    errs.length = 0;
    const sqlOut = await lab('sql', 'm1-ch-store', 'sl');
    ok(/holds on all|Solved/.test(sqlOut), 'a SQL round runs without a connection: ' + sqlOut.slice(0, 140));
    ok(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('800 16px Manrope'))), 'with its fonts');
    const pyOut = await lab('python', 'm3-ch1', 'pl');
    ok(/Solved/.test(pyOut), 'a Python round runs without a connection: ' + pyOut.slice(0, 140));
    await page.goto(base + 'desk/index.html'); await page.waitForSelector('#qlist button');
    await page.fill('#sql', 'SELECT count(*) AS orders FROM orders'); await page.click('#run');
    await page.waitForSelector('#out table', { timeout: 30000 }).catch(() => {});
    ok(await page.locator('#out table').count() > 0, 'the SQL desk answers without a connection: ' + (await page.locator('#out').textContent()).slice(0, 120));
    await page.goto(base + 'index.html');
    await page.fill('#find', 'window function'); await page.waitForSelector('#results a', { timeout: 15000 }).catch(() => {});
    ok(await page.locator('#results a').count() > 0, 'search on the front page works without a connection');
    ok(errs.length === 0, 'no errors on the way: ' + errs.slice(0, 3).join(' | '));

    /* a new version shows at once */
    net.down = false;
    net.patch['offline/index.html'] = fs.readFileSync(path.join(root, 'offline/index.html'), 'utf8').replace('Study without a connection', 'A newer heading');
    await page.goto(base + 'offline/index.html'); await page.waitForSelector('li[data-id="python"]');
    ok(/A newer heading/.test(await text()), 'online, you see the newest version, not the saved one');
    await page.waitForFunction(async u => { const r = await (await caches.open(window.OFFLINE.cache)).match(u); return r && /A newer heading/.test(await r.clone().text()); }, base + 'offline/');
    net.down = true;
    await page.reload(); await page.waitForSelector('li[data-id="python"]');
    ok(/A newer heading/.test(await text()), 'and the saved copy has moved on with it');

    /* a network that is there and says nothing */
    net.down = false; net.silent = true;
    const t0 = Date.now();
    await cdp.send('Network.clearBrowserCache');
    await page.goto(base + 'sql/index.html', { timeout: 60000 }); await page.waitForFunction(() => window.LAB && LAB.chapters && LAB.chapters.length, null, { timeout: 60000 });
    const waited = (Date.now() - t0) / 1000;
    ok(waited > 4 && waited < 40, 'a silent network is given up on and the copy is used, after ' + waited.toFixed(1) + ' s');
    net.silent = false; net.held.splice(0).forEach(r => r.destroy());

    /* remove */
    delete net.patch['offline/index.html'];
    await page.goto(base + 'offline/index.html'); await page.waitForSelector('li[data-id="python"] [data-do="drop"]:not([hidden])');
    await page.click('li[data-id="python"] [data-do="drop"]');
    await page.waitForFunction(() => document.querySelector('li[data-id="python"] .how').textContent !== 'Saved');
    ok(!(await inCache('python/')) && await inCache('sql/'), 'removing one course leaves the others');
    await page.click('#wipe'); await page.waitForFunction(() => /All saved pages are removed/.test(document.querySelector('#state').textContent));
    ok(await page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) if (k.indexOf(window.OFFLINE.prefix) === 0) n += (await (await caches.open(k)).keys()).length; return n; }) === 0, 'remove all removes all');
    ok(await page.evaluate(() => localStorage.getItem('dep.keepme.v1') === '1'), 'and keeps your progress');

    /* two pages that share a file: keeping one says nothing about the other, and removing one leaves the other whole */
    const keepOne = async id => { await page.click('li[data-id="' + id + '"] [data-do="keep"]'); await page.waitForFunction(i => document.querySelector('li[data-id="' + i + '"] .how').textContent === 'Saved', id, { timeout: 60000 }); };
    await keepOne('terminal');
    ok(await stateOf('desk') === 'Not saved', 'keeping one page does not mark another: ' + await stateOf('desk'));
    await keepOne('desk');
    await page.click('li[data-id="desk"] [data-do="drop"]');
    await page.waitForFunction(() => /^Removed:/.test(document.querySelector('#state').textContent));
    ok(await stateOf('terminal') === 'Saved', 'removing one page leaves the other whole: ' + await stateOf('terminal'));

    /* a phone, and no connection worker at all */
    await page.setViewportSize({ width: 320, height: 640 });
    ok(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) === 0, 'the list fits 320 pixels');
    ok(errs.length === 0, 'no errors on the way: ' + errs.slice(0, 3).join(' | '));
    await ctx.close();
    const c2 = await browser.newContext(), p2 = await c2.newPage(), e2 = []; p2.on('pageerror', e => e2.push(e.message));
    await p2.goto('file://' + path.join(root, 'offline', 'index.html'));
    ok(/already works without a connection/.test(await p2.locator('#state').textContent()) && e2.length === 0, 'opened from a folder, the page says that nothing is needed');
    await c2.close();
    const c3 = await browser.newContext({ serviceWorkers: 'block' }), p3 = await c3.newPage(), e3 = []; p3.on('pageerror', e => e3.push(e.message));
    await p3.goto(base + 'git/index.html'); await p3.waitForFunction(() => window.LAB && LAB.chapters);
    ok(e3.length === 0, 'where the browser refuses the worker, the course works as before');
    await c3.close();
  }
  await browser.close(); srv.closeAllConnections(); srv.close();
  console.log(n + ' checks, ' + bad + ' failed');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
