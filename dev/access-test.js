/* Access checks for the pages above the tutorials and for the sales report case, inside the project folder.
     axe (WCAG 2.2 A and AA rules)           when axe-core is found: AXE=/path/to/axe.min.js, or npm install axe-core
     320 x 640, 320 x 256 (1280 x 1024 at 400% zoom), and text at 200%: nothing scrolls sideways except a table or code in its own box
     keyboard: Tab reaches the controls, each focused control is visible and is not under the top or bottom bar
     reduced motion: no animation runs.  Slow connection: the first screen can be used while the rest still loads
   A tool finds a part of the problems only. Nobody with a screen reader has tested this yet: see docs/TRIAL.md.
   Run: node dev/access-test.js */
const fs = require('fs');
const { chromium } = require('playwright');
const { serve } = require('./server');
let AXE = process.env.AXE; if (!AXE) { try { AXE = require.resolve('axe-core/axe.min.js'); } catch (e) { AXE = ''; } }
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };
const PAGES = ['index.html', 'paths/index.html', 'projects/index.html', 'drill/index.html', 'desk/index.html', 'terminal/index.html', 'offline/index.html', 'shared/analytics.html', '404.html'];
const RETRY = ['welcome:0', 'm1-see:3', 'm1-pick:0', 'm2-load:0', 'm2-clean:0', 'm2-bug:0', 'm3-order:0', 'm3-two:0', 'm3-note:0', 'm3-next:0'];
const CASE = ['welcome:0', 'm1-see:0', 'm1-see:3', 'm1-pick:0', 'm2-fix:0', 'm2-tempt:0', 'm3-say:0', 'm3-ship:0', 'm4-late:0', 'm4-stores:0', 'm4-unique:0', 'm4-gate:0', 'm5-note:0'];

(async () => {
  const s = await serve(), b = await chromium.launch(), known = new Set((fs.readdirSync(__dirname + '/../sales-report/js/content').map(f => fs.readFileSync(__dirname + '/../sales-report/js/content/' + f, 'utf8')).join('').match(/id: '[^']+'/g) || []).map(x => x.slice(5, -1)));
  const list = PAGES.concat(CASE.filter(f => f === 'welcome:0' || known.has(f.split(':')[0])).map(f => 'sales-report/index.html?path=all#' + f)).concat(RETRY.map(f => 'retry-case/index.html?path=all#' + f)).concat(['sql/index.html?path=junior#m3-bug-leftwhere:0', 'sql/index.html?path=junior#m3-fan-lab:0', 'project-elt/index.html?path=junior#m4-pack:0']);
  console.log(list.length + ' screens, axe: ' + (AXE ? 'yes' : 'NOT FOUND, so its rules are not checked'));
  const overflow = page => page.evaluate(() => {
    const over = document.documentElement.scrollWidth - innerWidth, out = []; if (over <= 0) return '';
    document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 && r.width && out.length < 3) out.push(e.tagName + '.' + e.className); }); return over + ' px: ' + out.join(', ');
  });
  async function one(u) {
    const c = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage(), errs = [], name = u.replace('/index.html', ''); p.on('pageerror', e => errs.push(e.message));
    await p.goto(s.base + u); await p.waitForTimeout(500);
    const axe = async tag => { if (!AXE) return; if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(fs.readFileSync(AXE, 'utf8'));      /* added from outside the page: its policy blocks new script tags */ const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })); /* a mission in the bar at the top is small. WCAG 2.5.8 allows that, because the Map button opens the same missions as large rows (checked below) */ r.violations = r.violations.map(v => ({ ...v, nodes: v.id === 'target-size' ? v.nodes.filter(x => !/class="seg/.test(x.html)) : v.nodes })).filter(v => v.nodes.length); ok(!r.violations.length, name + ' ' + tag + ': ' + r.violations.map(v => v.id + ' x' + v.nodes.length + ' ' + v.nodes[0].target.join(' ')).join(' | ')); };
    await axe('at 1280');
    ok(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0, name + ': something moves with reduced motion');
    for (const [w, h, t] of [[320, 640, '320 px'], [320, 256, '400% zoom']]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150); const o = await overflow(p); ok(!o, name + ' at ' + t + ' scrolls sideways by ' + o); if (h === 640) await axe('at 320'); }
    /* the keyboard, on the smallest screen: a focused control is on the screen and not under a bar */
    await p.setViewportSize({ width: 390, height: 700 }); await p.evaluate(() => { scrollTo(0, 0); if (document.activeElement) document.activeElement.blur(); });
    let hidden = [], seen = 0; for (let i = 0; i < 45; i++) { await p.keyboard.press('Tab'); const look = () => p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const q = e.getBoundingClientRect(), x = Math.min(innerWidth - 2, Math.max(1, q.left + Math.min(q.width, innerWidth) / 2)), tops = [q.top + 3, q.top + q.height / 2, q.bottom - 3].map(y => y > 0 && y < innerHeight ? document.elementFromPoint(x, y) : null), o = getComputedStyle(e); return { id: e.tagName + '.' + (e.className || e.id) + ' top ' + Math.round(q.top), see: tops.some(t => t && (e.contains(t) || t.contains(e) || (e.labels && [...e.labels].some(l => l.contains(t))))) , ring: o.outlineStyle !== 'none' || o.boxShadow !== 'none' }; }); let r = await look(); if (r && !r.see) { await p.waitForTimeout(60); r = await look(); } if (!r) break; seen++; if (!r.see || !r.ring) hidden.push(r.id + (r.ring ? '' : ' (no focus ring)')); }
    ok(seen > 3, name + ': Tab reaches only ' + seen + ' controls'); ok(!hidden.length, name + ': focus is hidden on ' + [...new Set(hidden)].slice(0, 4).join(', '));
    if (await p.locator('#menu-btn').count()) { await p.click('#menu-btn'); const low = await p.evaluate(() => [...document.querySelectorAll('.menu-card button, .menu-card a')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.height < 24 || q.width < 24); }).map(e => e.textContent.slice(0, 30))); ok(!low.length && await p.locator('.menu-card button').count() > 4, name + ': the Map has small controls: ' + low.join(', ')); await p.keyboard.press('Escape'); }
    /* text at 200% */
    await p.setViewportSize({ width: 1280, height: 900 }); await p.evaluate(() => { const all = [...document.querySelectorAll('body, body *')].filter(e => !e.closest('svg')).map(e => [e, parseFloat(getComputedStyle(e).fontSize)]); all.forEach(([e, f]) => { e.style.fontSize = f * 2 + 'px'; }); }); await p.waitForTimeout(200);
    const o2 = await overflow(p); ok(!o2, name + ' with text at 200% scrolls sideways by ' + o2);
    ok(!errs.length, name + ' errors: ' + errs.join(' | ')); await c.close();
  }
  const q = list.slice(); await Promise.all([1, 2, 3].map(async () => { while (q.length) { const u = q.shift(); await one(u).catch(e => ok(false, u + ' stopped: ' + e.message.split('\n')[0])); } }));
  /* about 400 kbit/s and 400 ms: a slow phone connection */
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), cd = await c.newCDPSession(p); await cd.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50000, uploadThroughput: 25000 });
  for (const [u, sel, max] of [['index.html', '.act.main, .acts a, a.act', 9000], ['sales-report/index.html?path=junior#m1-see:0', '#stage-body table, #stage-body button', 25000]]) { const t = Date.now(); await p.goto(s.base + u, { waitUntil: 'commit' }); await p.locator(sel).first().waitFor({ timeout: 60000 }); const ms = Date.now() - t; console.log('slow connection (400 kbit/s, no compression): ' + u.split('?')[0] + ' can be used after ' + (ms / 1000).toFixed(1) + ' s'); ok(ms < max, u + ' takes ' + ms + ' ms on a slow connection'); }
  await b.close(); await s.close(); console.log('access: ' + n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
