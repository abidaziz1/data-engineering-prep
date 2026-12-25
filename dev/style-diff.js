// Compare how two versions of the library draw the same lessons. A rule in shared/css can hit a class name that a course already uses,
// and then a part of a lab changes or moves off the screen while its text stays right, so no other test sees it.
// It opens the first and the last step of every screen in both versions and compares the computed style of each kind of element (tag, classes, classes of the parent).
// Run: git worktree add --detach ../old-version <commit>
//      node dev/style-diff.js ../old-version               every course that both versions have, about 15 minutes
//      node dev/style-diff.js ../old-version sql spark     these courses, about half a minute each
// It lists each kind of element that is drawn in a way the old version never drew it. Exit code 1 means that there is something to look at, and a change that you wanted is fine.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { serve } = require('./server');
const newRoot = path.join(__dirname, '..'), oldRoot = path.resolve(process.argv[2] || ''), has = (r, c) => fs.existsSync(path.join(r, c, 'js', 'config.js'));
if (!process.argv[2] || !fs.existsSync(path.join(oldRoot, 'shared'))) { console.log('Name the folder of the old version: node dev/style-diff.js ../old-version [course ...]'); process.exit(2); }
const courses = process.argv.length > 3 ? process.argv.slice(3) : fs.readdirSync(newRoot).filter(c => has(newRoot, c) && has(oldRoot, c));
let total = 0;
const P = ['position', 'display', 'backgroundColor', 'color', 'paddingTop', 'paddingLeft', 'fontSize', 'fontWeight', 'borderTopWidth', 'borderTopColor', 'opacity', 'float', 'textAlign', 'visibility', 'overflowX', 'marginTop', 'borderRadius', 'top', 'left', 'whiteSpace', 'textDecorationLine', 'listStyleType'];
(async () => {
  const b = await chromium.launch(), srv = [await serve({ root: oldRoot }), await serve({ root: newRoot })];
  for (const c of courses) { const res = await Promise.all(srv.map(async s => { const p = await (await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage(); await p.route(/goatcounter|zgo/, r => r.abort());
      await p.addInitScript(k => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ track: 'all', chosen: true })); }, 'dep.' + c + '.v1'); await p.goto(s.base + c + '/index.html'); await p.waitForTimeout(300); await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
      return p.evaluate(async P => { const m = {}; const wait = () => new Promise(r => setTimeout(r, 12)); let frames = 0;
        for (const sc of LAB.chapters.flatMap(x => x.scenes)) { const n = LAB.R[sc.type].steps(sc); for (const i of new Set([0, n - 1])) { location.hash = sc.id + ':' + i; await wait(); frames++;
          document.querySelectorAll('#stage-body [class]').forEach(e => { const cl = x => (x.getAttribute('class') || '').trim().split(/\s+/).sort().join('.'); const key = e.tagName.toLowerCase() + '.' + cl(e) + ' < ' + cl(e.parentElement); const m1 = m[key] || (m[key] = { ex: sc.id + ':' + i, s: {} }); if (Object.keys(m1.s).length < 12) { const g = getComputedStyle(e); m1.s[P.map(x => g[x]).join('|')] = sc.id + ':' + i; } }); } }
        return { m, frames }; }, P); }));
    const [o, n] = res.map(r => r.m); let diff = 0, same = 0; const out = [];
    for (const k in n) { if (!o[k]) continue; const os = Object.keys(o[k].s), bad = Object.keys(n[k].s).filter(x => !os.includes(x)); if (!bad.length || os.length >= 12) { same++; continue; } diff++; total++; const a = os[0].split('|'), z = bad[0].split('|'); out.push('  ' + k + ' at ' + n[k].s[bad[0]] + ': ' + P.map((x, i) => a[i] === z[i] ? '' : x + ' ' + a[i] + ' -> ' + z[i]).filter(Boolean).join('; ')); }
    console.log(c + ': ' + res[1].frames + ' screens, ' + same + ' kinds the same, ' + diff + ' differ'); out.forEach(x => console.log(x.slice(0, 330))); }
  await b.close(); await Promise.all(srv.map(s => s.close())); process.exit(total ? 1 : 0);
})();
