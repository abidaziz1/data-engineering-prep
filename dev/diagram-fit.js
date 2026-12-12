// Measures every node and tag of every animated diagram of a course in a real browser, and reports text that does not fit:
//   a label that is wider than its box, and a box that sticks out of the drawing (the viewBox).
// A diagram is drawn from a spec in <course>/js/graphs.js, and the width of a label depends on the font, so only a browser can tell.
// Run: node dev/diagram-fit.js modeling            one course
//      node dev/diagram-fit.js --all               every course that has a js/graphs.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const all = args.includes('--all');
const courses = all
  ? fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'js', 'graphs.js')) && fs.existsSync(path.join(root, d, 'index.html'))).sort()
  : args.filter(a => !a.startsWith('--'));
if (!courses.length) { console.error('usage: node dev/diagram-fit.js <course> [<course> ...] | --all'); process.exit(2); }

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.json': 'application/json' };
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
  let bad = 0;
  for (const course of courses) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto('http://127.0.0.1:' + srv.address().port + '/' + course + '/index.html');
    await page.waitForFunction(() => window.LAB && LAB.graphs && LAB.Graph && document.fonts);
    await page.evaluate(() => document.fonts.ready);
    const res = await page.evaluate(() => {
      const out = [], names = Object.keys(LAB.graphs);
      names.forEach(function (name) {
        const spec = LAB.graphs[name];
        const holder = document.createElement('div');
        holder.style.cssText = 'position:absolute;left:0;top:0;width:1000px;visibility:hidden';
        document.body.appendChild(holder);
        LAB.Graph.mount(holder, spec);
        holder.querySelectorAll('g.node').forEach(function (g) {
          const rect = g.querySelector('rect'), rw = parseFloat(rect.getAttribute('width')), rx = parseFloat(rect.getAttribute('x'));
          g.querySelectorAll('text').forEach(function (t) {
            const b = t.getBBox();
            if (b.width > rw - 10 || b.x < rx + 2 || b.x + b.width > rx + rw - 2) out.push({ graph: name, node: g.getAttribute('data-id'), text: t.textContent, textW: Math.round(b.width), boxW: rw });
          });
        });
        holder.querySelectorAll('g.l-tags g').forEach(function (g) {
          const rect = g.querySelector('rect'), t = g.querySelector('text');
          if (!rect || !t) return;
          const rw = parseFloat(rect.getAttribute('width')), b = t.getBBox();
          if (b.width > rw - 6) out.push({ graph: name, tag: g.getAttribute('data-id'), text: t.textContent, textW: Math.round(b.width), boxW: rw });
        });
        const svg = holder.querySelector('svg'), vb = svg.viewBox.baseVal;
        svg.querySelectorAll('g.node rect, g.l-tags rect').forEach(function (r) {
          const x = parseFloat(r.getAttribute('x')), w = parseFloat(r.getAttribute('width')), y = parseFloat(r.getAttribute('y')), h = parseFloat(r.getAttribute('height'));
          if (x < 0 || x + w > vb.width || y < 0 || y + h > vb.height) out.push({ graph: name, outside: r.parentNode.getAttribute('data-id'), x: x, w: w, y: y, h: h });
        });
        holder.remove();
      });
      return { problems: out, diagrams: names.length };
    });
    if (!res.problems.length) console.log(course + ': ' + res.diagrams + ' diagrams, every node and tag text fits inside its box');
    else { console.log(course + ': ' + res.problems.length + ' problem(s) in ' + res.diagrams + ' diagrams'); res.problems.forEach(r => console.log('   ' + JSON.stringify(r))); bad += res.problems.length; }
    await page.close();
  }
  await browser.close();
  srv.close();
  process.exit(bad ? 1 : 0);
})();
