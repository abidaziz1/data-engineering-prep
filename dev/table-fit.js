// Measures the tables, row lists and labs of a course in a real browser, and reports what breaks a word or does not fit:
//   a word of ordinary text that a cell breaks across two lines (a failure: "Requirements" must not print as "Requireme" and "nts"),
//   a name of code, a hash or a long number that is broken across two lines (listed, not a failure: a name wider than its column has to break somewhere),
//   a table that is wider than the box that holds it (listed, not a failure: the table scrolls inside its box),
//   a page that scrolls sideways, or a table, lab or box that leaves the page (a failure: nothing may push the page wider than the screen).
// Screens 981 pixels wide or wider keep a word whole in a table (shared/css/app.css), so the default widths are 1440, 1366 and 1100.
// A phone is not measured. On a narrow screen a cell may break anywhere on purpose, so that a table fits the page.
// The script visits every step of every table, row list and lab scene, and the tables of every coding round (the data of the prompt, and the result table with the solution open),
// and the width of a word depends on the font, so only a browser can tell.
// Run: node dev/table-fit.js modeling                 one course, at the three widths
//      node dev/table-fit.js modeling --width 1366    one width (repeat --width for more)
//      node dev/table-fit.js --all                    every course, three at a time (--jobs 1 runs them one by one)
//      add --verbose to list every name and every wide table
//      add --css "<rules>" to try rules that are not in the stylesheet yet (the check must find a problem when the old rule comes back)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const flag = (name) => args.reduce((acc, a, i) => (a === name && args[i + 1] ? acc.concat(+args[i + 1]) : acc), []);
const widths = flag('--width').length ? flag('--width') : [1440, 1366, 1100];
const jobsN = flag('--jobs')[0] || 3;
const cssAt = args.indexOf('--css');
const extraCss = cssAt >= 0 ? args[cssAt + 1] || '' : '';
const skipValues = new Set(args.reduce((acc, a, i) => (a === '--width' || a === '--jobs' || a === '--css' ? acc.concat(args[i + 1]) : acc), []));
const courses = args.includes('--all')
  ? fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'js', 'config.js')) && fs.existsSync(path.join(root, d, 'index.html'))).sort()
  : args.filter(a => !a.startsWith('--') && !skipValues.has(a));
if (!courses.length) { console.error('usage: node dev/table-fit.js <course> [<course> ...] [--width N] | --all [--jobs N] [--verbose]'); process.exit(2); }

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

/* Runs in the page. Finds each word of three characters or more whose letters sit on two lines, and where the line changes. */
function measureFrame() {
  const split = [], wide = [], sideways = [];
  const sel = 'td, th, .big *, .lane-v, .lane-n, .tbl-wrap *, .lab *, .layer-h *';
  document.querySelectorAll(sel).forEach(el => {
    Array.from(el.childNodes).forEach(nd => {
      if (nd.nodeType !== 3) return;
      const re = /\S{3,}/g;
      let m;
      while ((m = re.exec(nd.textContent))) {
        const rg = document.createRange();
        rg.setStart(nd, m.index); rg.setEnd(nd, m.index + m[0].length);
        const tops = new Set(Array.from(rg.getClientRects()).filter(x => x.width > 0).map(x => Math.round(x.top / 4)));
        if (tops.size < 2) continue;
        let prevTop = null, prevCh = '';
        for (let i = 0; i < m[0].length; i++) {
          const r2 = document.createRange();
          r2.setStart(nd, m.index + i); r2.setEnd(nd, m.index + i + 1);
          const rr = Array.from(r2.getClientRects()).filter(x => x.width > 0)[0];
          if (!rr) continue;
          const tp = Math.round(rr.top / 4);
          if (prevTop !== null && tp !== prevTop) {
            const cur = m[0][i];
            /* a break after a hyphen or a slash is the browser's normal choice. A break between two letters or digits is not. */
            if (/[A-Za-z0-9]/.test(cur) && /[A-Za-z0-9_.:=(\[,'"]/.test(prevCh) && !/[-\/]/.test(prevCh)) {
              const inCode = !!el.closest('code, pre, .mono');
              const bare = m[0].replace(/^[("'“]+/, '').replace(/[.,;:!?)"'”]+$/, '');
              const plain = !inCode && (/^[A-Z]?[a-z]{2,}$/.test(bare) || /^[A-Z]{2,}$/.test(bare));
              split.push({ word: m[0], plain, where: el.tagName.toLowerCase() + (el.closest('td,th') ? ' in a cell' : el.closest('.lab') ? ' in a lab' : el.closest('.layer-h') ? ' in the label of a table' : '') });
              break;
            }
          }
          prevTop = tp; prevCh = m[0][i];
        }
      }
    });
  });
  document.querySelectorAll('.tbl-wrap').forEach(w => { if (w.scrollWidth > w.clientWidth + 1) wide.push(w.scrollWidth + ' in ' + w.clientWidth); });
  const de = document.documentElement;
  if (de.scrollWidth - de.clientWidth > 1) sideways.push('the page scrolls sideways by ' + (de.scrollWidth - de.clientWidth) + ' pixels');
  document.querySelectorAll('.tbl, .lab, .big, .tbl-wrap').forEach(el => {
    const b = el.getBoundingClientRect();
    if (b.right > innerWidth + 1 && !el.closest('.tbl-wrap, .codebox, pre')) sideways.push((el.className || el.tagName) + ' ends at ' + Math.round(b.right) + ' on a screen ' + innerWidth + ' wide');
  });
  return { split, wide, sideways: sideways.slice(0, 3) };
}

async function measureCourse(browser, base, course, width) {
  const errors = [];
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript((c) => { try { localStorage.setItem('dep.' + c + '.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* storage may be blocked */ } }, course);
  await page.goto(base + '/' + course + '/index.html?path=all#welcome:0');
  await page.waitForFunction(() => window.LAB && LAB.chapters && document.fonts);
  await page.evaluate(() => document.fonts.ready);
  if (extraCss) await page.addStyleTag({ content: extraCss });
  const scenes = await page.evaluate(() => {
    const out = [];
    LAB.chapters.forEach(ch => ch.scenes.forEach(sc => {
      if (sc.type === 'cmp' || sc.type === 'rows' || sc.type === 'widget') out.push([sc.id, sc.steps ? sc.steps.length : 1, false]);
      else if (sc.type === 'challenge') out.push([sc.id, 1, true]);
    }));
    return out;
  });
  const seen = new Set(), found = { words: [], names: [], wide: [], sideways: [] };
  let frames = 0;
  for (const [id, n, round] of scenes) {
    for (let st = 0; st < n; st++) {
      await page.evaluate((h) => { location.hash = h; }, id + ':' + st);
      await page.waitForTimeout(140);
      if (round) { const sol = await page.$('[data-c="sol"]'); if (sol) { await sol.click(); await page.waitForTimeout(120); } }
      frames++;
      const r = await page.evaluate(measureFrame);
      r.split.forEach(s => { const k = id + '|' + s.word; if (seen.has(k)) return; seen.add(k); (s.plain ? found.words : found.names).push(id + ':' + st + ' "' + s.word + '" (' + s.where + ')'); });
      if (r.wide.length && !seen.has(id + '|wide')) { seen.add(id + '|wide'); found.wide.push(id + ':' + st + ' ' + r.wide.join(', ')); }
      if (r.sideways.length) found.sideways.push(id + ':' + st + ' ' + r.sideways.join('; '));
    }
  }
  await page.context().close();
  return { course, width, frames, found, errors };
}

(async () => {
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  const jobs = [];
  courses.forEach(c => widths.forEach(w => jobs.push([c, w])));
  const results = [];
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const [c, w] = jobs[next++];
      try { results.push(await measureCourse(browser, base, c, w)); } catch (e) { results.push({ course: c, width: w, frames: 0, found: { words: [], names: [], wide: [], sideways: [] }, errors: ['could not measure: ' + String(e).split('\n')[0]] }); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(jobsN, jobs.length) }, worker));
  results.sort((a, b) => (a.course < b.course ? -1 : a.course > b.course ? 1 : b.width - a.width));
  let bad = 0, names = 0, wide = 0, frames = 0;
  results.forEach(r => {
    names += r.found.names.length; wide += r.found.wide.length; frames += r.frames;
    const fail = r.found.words.length + r.found.sideways.length + r.errors.length;
    bad += fail;
    console.log(r.course + ' at ' + r.width + ': ' + r.frames + ' frames, ' + r.found.words.length + ' words split, ' + r.found.names.length + ' names split, ' + r.found.wide.length + ' tables wider than the box, ' + r.found.sideways.length + ' frames where the page overflows' + (r.errors.length ? ', ' + r.errors.length + ' errors' : ''));
    r.found.words.forEach(x => console.log('  WORD   ' + x));
    r.found.sideways.forEach(x => console.log('  PAGE   ' + x));
    r.errors.forEach(x => console.log('  ERROR  ' + x));
    if (verbose) { r.found.names.forEach(x => console.log('  name   ' + x)); r.found.wide.forEach(x => console.log('  wide   ' + x)); }
  });
  console.log('');
  console.log((bad ? 'FAILED: ' + bad + ' problems. ' : 'ok: no word of ordinary text is split in a table. ') + results.length + ' runs, ' + frames + ' frames, ' + names + ' names of code split (listed with --verbose), ' + wide + ' tables that scroll inside their box');
  await browser.close(); srv.close();
  process.exit(bad ? 1 : 0);
})();
