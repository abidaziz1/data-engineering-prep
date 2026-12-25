// Checks that the number on each lit arrow of an animated diagram is the step number that the speech bubble says.
// A flow scene starts a step with "Step 3." and lights one or more arrows. The legend says that the number on an arrow is the step number,
// and shared/js/render1.js gives each arrow the number of the first step that lights it. This test steps through every flow of a course in a real
// browser and fails when a lit arrow shows a number that is ahead of its step, or when a step that lights a new arrow shows another number.
// A step that only lights arrows again (an arrow that an earlier step lit) keeps the number of the earlier step, and is counted but not a failure.
// Run: node dev/step-numbers.js modeling            one course
//      node dev/step-numbers.js --all               every course that has a js/graphs.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const courses = args.includes('--all')
  ? fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'js', 'graphs.js')) && fs.existsSync(path.join(root, d, 'index.html'))).sort()
  : args.filter(a => !a.startsWith('--'));
if (!courses.length) { console.error('usage: node dev/step-numbers.js <course> [<course> ...] | --all'); process.exit(2); }

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.json': 'application/json' };
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

(async () => {
  const srv = await serve();
  const browser = await chromium.launch();
  let steps = 0, wrong = 0, again = 0;
  for (const course of courses) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://127.0.0.1:' + srv.address().port + '/' + course + '/index.html');
    await page.waitForFunction(() => window.LAB && LAB.chapters && LAB.Graph && document.fonts);
    await page.evaluate(() => document.fonts.ready);
    const flows = await page.evaluate(() => {
      const out = [];
      LAB.chapters.forEach(ch => ch.scenes.forEach(sc => { if (sc.type === 'flow') out.push({ id: sc.id, steps: sc.steps.map(st => ({ say: String(st.say || ''), on: st.on || [] })) }); }));
      return out;
    });
    let n = 0, bad = 0;
    for (const sc of flows) {
      const seen = {};   /* the arrows that an earlier numbered step lit */
      for (let i = 0; i < sc.steps.length; i++) {
        const st = sc.steps[i];
        const m = /^Step (\d+)\./.exec(st.say.replace(/\*\*/g, ''));
        const fresh = st.on.filter(id => seen[id] === undefined);
        if (m) st.on.forEach(id => { if (seen[id] === undefined) seen[id] = +m[1]; });
        if (!m || !st.on.length) continue;
        await page.evaluate(h => { location.hash = h; }, sc.id + ':' + i);
        await page.waitForTimeout(25);
        const lit = await page.evaluate(() => Array.from(document.querySelectorAll('.graph-wrap .edge.on')).map(e => {
          const id = e.getAttribute('data-id'), b = document.querySelector('.graph-wrap .badge[data-edge="' + id + '"] text');
          return { id: id, n: b ? +b.textContent : null };
        }));
        const shown = lit.filter(x => x.n !== null);
        if (!shown.length) continue;
        n++; steps++;
        const want = +m[1], nums = shown.map(x => x.n);
        if (Math.max(...nums) > want) { bad++; console.log('   ' + sc.id + ' step ' + i + ': the bubble says Step ' + want + ' but an arrow shows ' + Math.max(...nums)); }
        else if (!nums.includes(want)) {
          if (fresh.some(id => shown.some(x => x.id === id))) { bad++; console.log('   ' + sc.id + ' step ' + i + ': the bubble says Step ' + want + ' but the new arrow shows ' + JSON.stringify(shown)); }
          else again++;
        }
      }
    }
    wrong += bad;
    if (errors.length) { wrong++; console.log('   page error: ' + errors[0]); }
    console.log(course + ': ' + flows.length + ' flows, ' + n + ' numbered steps with a numbered arrow' + (bad ? ', ' + bad + ' wrong' : ', every arrow number matches its step'));
    await page.close();
  }
  console.log('Total: ' + steps + ' steps checked, ' + wrong + ' wrong, ' + again + ' that only light earlier arrows again');
  await browser.close();
  srv.close();
  process.exit(wrong ? 1 : 0);
})();
