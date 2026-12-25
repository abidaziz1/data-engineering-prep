// Measures every node and tag of every animated diagram of a course in a real browser, and reports what does not fit:
//   a label that is wider than its box, a tag with text wider than its pill, a box that sticks out of the drawing (the viewBox),
//   and a tag that covers the text of a node, the number on an arrow, or the label of an arrow.
// A diagram is drawn from a spec in <course>/js/graphs.js, and the width of a label depends on the font, so only a browser can tell.
// The engine wraps a tag that would run past the right edge (shared/js/graph.js), so a long tag is measured as it is drawn.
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
        const boxes = [];   /* the text of every node, as drawn */
        holder.querySelectorAll('g.node').forEach(function (g) {
          const rect = g.querySelector('rect'), rw = parseFloat(rect.getAttribute('width')), rx = parseFloat(rect.getAttribute('x'));
          g.querySelectorAll('text').forEach(function (t) {
            const b = t.getBBox();
            boxes.push({ id: g.getAttribute('data-id'), text: t.textContent, x: b.x, y: b.y, w: b.width, h: b.height });
            if (b.width > rw - 8 || b.x < rx + 2 || b.x + b.width > rx + rw - 2) out.push({ graph: name, node: g.getAttribute('data-id'), text: t.textContent, textW: Math.round(b.width), boxW: rw });
          });
        });
        const marks = [];   /* arrow numbers and arrow labels, as drawn */
        holder.querySelectorAll('g.badge').forEach(function (g) {
          const b = g.getBoundingClientRect(), h = holder.getBoundingClientRect(), svg0 = holder.querySelector('svg'), vb0 = svg0.viewBox.baseVal;
          const k = vb0.width / h.width;
          marks.push({ what: 'number ' + g.querySelector('text').textContent + ' on ' + g.getAttribute('data-edge'), round: true, x: (b.left - h.left) * k, y: (b.top - h.top) * k, w: b.width * k, h: b.height * k });
        });
        holder.querySelectorAll('g.elabel').forEach(function (g) {
          const r = g.querySelector('rect');
          marks.push({ what: 'label "' + g.querySelector('text').textContent + '"', x: parseFloat(r.getAttribute('x')), y: parseFloat(r.getAttribute('y')), w: parseFloat(r.getAttribute('width')), h: parseFloat(r.getAttribute('height')) });
        });
        /* tags are hidden until a step shows them, and a hidden element has no size, so show them all to measure */
        holder.querySelectorAll('g.l-tags g').forEach(function (g) { g.classList.add('show'); });
        holder.querySelectorAll('g.l-tags g').forEach(function (g) {
          const rect = g.querySelector('rect');
          if (!rect) return;
          const rw = parseFloat(rect.getAttribute('width')), rx = parseFloat(rect.getAttribute('x'));
          const tx = rx, ty = parseFloat(rect.getAttribute('y')), tw = rw, th = parseFloat(rect.getAttribute('height'));
          g.querySelectorAll('text').forEach(function (t) {
            const b = t.getBBox();
            if (b.width > rw - 8) out.push({ graph: name, tag: g.getAttribute('data-id'), text: t.textContent, textW: Math.round(b.width), boxW: rw });
          });
          marks.forEach(function (n) {
            let hit = tx < n.x + n.w && tx + tw > n.x && ty < n.y + n.h && ty + th > n.y;
            if (hit && n.round) {   /* a number sits in a circle, so test the circle, not its square */
              const cx = n.x + n.w / 2, cy = n.y + n.h / 2, nx = Math.max(tx, Math.min(cx, tx + tw)), ny = Math.max(ty, Math.min(cy, ty + th));
              hit = Math.hypot(cx - nx, cy - ny) < n.w / 2;
            }
            if (hit) out.push({ graph: name, tag: g.getAttribute('data-id'), covers: n.what });
          });
          boxes.forEach(function (n) {
            if (tx < n.x + n.w + 2 && tx + tw > n.x - 2 && ty < n.y + n.h + 2 && ty + th > n.y - 2) out.push({ graph: name, tag: g.getAttribute('data-id'), coversText: n.id + ': ' + n.text });
          });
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
