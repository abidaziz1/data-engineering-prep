// End-to-end test of the 3 labs of the Terraform course, in a real browser.
// It opens terraform/index.html, clicks the chips and buttons of every lab, and compares what the page shows with the recording in terraform/js/real.js.
// The expected answers are worked out here from the plan JSON of the recording (`terraform show -json`), not from the helper numbers that the labs read,
// and this file shares no code with terraform/js/widgets.js. So a lab that calls a replacement an update, or colours a destroyed bucket green, fails here.
// The recording itself is checked by terraform/verify/verify_tf.py, which runs Terraform again.
// Needs Playwright:  npm install playwright && npx playwright install chromium
// Run: node terraform/verify/e2e_labs.js [planlab countlab secretlab]     (no name: all three)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const ONLY = process.argv.slice(2);

global.window = global; global.LAB = {};
(0, eval)(fs.readFileSync(path.join(root, 'terraform', 'js', 'real.js'), 'utf8'));
const R = global.LAB.real;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n   got  ' + JSON.stringify(a) + '\n   want ' + JSON.stringify(b));

const managed = id => R.plans[id].resource_changes.filter(c => c.mode === 'managed');
const has = (c, a) => c.change.actions.includes(a);
function verdictOf(id) {
  if (!R.plans[id]) return 'error';
  const all = managed(id);
  const del = all.some(c => has(c, 'delete')), make = all.some(c => has(c, 'create'));
  return del && make ? 'replace' : del ? 'destroy' : make ? 'create' : all.some(c => has(c, 'update')) ? 'update' : 'none';
}
const summary = id => {
  const all = managed(id), count = a => all.filter(c => has(c, a)).length;
  return (id === 'import' ? '1 to import, ' : '') + count('create') + ' to add, ' + count('update') + ' to change, ' + count('delete') + ' to destroy';
};

const CASES = ['tag', 'rename', 'rename_cbd', 'rename_guarded', 'drop_db', 'forget', 'drift_versioning', 'drift_deleted', 'rename_code', 'moved', 'import'];
const GUESSES = ['update', 'replace', 'destroy', 'create', 'none', 'error'];
// what each case is, stated here by hand: the plan JSON must say the same
const TRUTH = { tag: 'update', rename: 'replace', rename_cbd: 'replace', rename_guarded: 'error', drop_db: 'destroy', forget: 'none', drift_versioning: 'update', drift_deleted: 'create', rename_code: 'replace', moved: 'none', import: 'none' };

(async () => {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('dep.terraform.v1', JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* ignore */ } });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/terraform/index.html'); await page.waitForTimeout(300);

  const sceneOf = kind => page.evaluate(k => { let f = null; LAB.chapters.forEach(c => c.scenes.forEach(s => { if (s.type === 'widget' && s.kind === k) f = s.id; })); return f; }, kind);
  const open = async kind => { const id = await sceneOf(kind); ok(!!id, 'the course has a lab of kind ' + kind); await page.evaluate(k => { location.hash = k + ':0'; }, id); await page.waitForTimeout(150); };
  const pick = async (act, v) => { await page.click('[data-act="' + act + '"][data-v="' + v + '"]'); await page.waitForTimeout(8); };
  const press = async act => { await page.click('[data-act="' + act + '"]'); await page.waitForTimeout(8); };
  const noRaw = async what => {
    const t = await page.$eval('.lab', e => { const c = e.cloneNode(true); c.querySelectorAll('pre').forEach(p => p.remove()); return c.textContent; });
    ok(!/`|\*\*|\bundefined\b|\bNaN\b|<\/?(code|b)>/.test(t), what + ': no raw markup or missing value in the text');
  };
  const section = async (name, fn) => {
    if (ONLY.length && !ONLY.includes(name)) return;
    const before = pass + fail;
    await fn();
    console.log(name + ': ' + (pass + fail - before) + ' checks');
  };

  await section('planlab', async () => {
    await open('planlab');
    eq(await page.$$eval('[data-act="case"]', els => els.map(e => e.getAttribute('data-v'))), CASES, 'the plan lab offers these cases');
    let right = 0;
    for (let i = 0; i < CASES.length; i++) {
      const id = CASES[i], truth = verdictOf(id);
      eq(truth, TRUTH[id], 'the recorded plan of ' + id + ' does what the course says');
      await pick('case', id);
      eq(await page.$$eval('[data-act="guess"]', els => els.map(e => e.getAttribute('data-v'))), GUESSES, id + ': the six answers');
      ok(!(await page.$('.lab .stamp')), id + ': no verdict before a guess');
      ok(!(await page.$('.lab .lab-pre')), id + ': no plan before a guess');
      const guess = i % 3 === 0 ? GUESSES.find(g => g !== truth) : truth;       // every third guess is wrong on purpose
      await pick('guess', guess);
      if (guess === truth) right++;
      const stamp = await page.$eval('.lab .stamp', e => [e.textContent, e.classList.contains('good'), e.classList.contains('bad')]);
      eq(stamp, guess === truth ? ['Right', true, false] : ['Not this time', false, true], id + ': the stamp');
      const shown = await page.$eval('.lab .lab-pre', e => e.textContent);
      if (truth === 'error') ok(/Instance cannot be destroyed|prevent_destroy/.test(shown), id + ': the plan shows the error');
      else {
        ok(shown.includes('Plan: ' + summary(id) + '.') || (id === 'forget' && /no longer be managed/.test(shown)), id + ': the plan shows the summary ' + summary(id) + '\n' + shown.slice(-300));
        ok((await page.$eval('.lab', e => e.textContent)).includes('Summary line of this plan: ' + summary(id) + '.'), id + ': the note repeats the summary');
      }
      for (const c of R.plans[id] ? managed(id) : []) if (has(c, 'delete')) ok(shown.includes(c.address), id + ': the excerpt names the destroyed ' + c.address);
      ok(!/unchanged attributes? hidden/.test(shown), id + ': the excerpt leaves out the hidden-attribute lines');
      // a second guess does not change the first
      await pick('guess', GUESSES.find(g => g !== guess));
      eq(await page.$eval('.lab .stamp', e => e.textContent), guess === truth ? 'Right' : 'Not this time', id + ': the first guess counts');
      const chip = await page.$eval('[data-act="case"][data-v="' + id + '"]', e => e.textContent);
      ok(chip.endsWith(guess === truth ? '✓' : '✗'), id + ': the chip shows the result');
      ok((await page.$eval('.lab', e => e.textContent)).includes(right + ' of ' + CASES.length + ' predicted right.'), id + ': the score is ' + right);
      await noRaw('plan lab, ' + id);
    }
  });

  await section('countlab', async () => {
    await open('countlab');
    const LAYERS = ['raw', 'clean', 'mart'];
    for (const kind of ['count', 'for_each']) {
      await pick('kind', kind);
      for (const gone of LAYERS) {
        await pick('gone', gone);
        const id = kind + '_' + gone, what = kind + ' without ' + gone;
        const changes = {};
        managed(id).forEach(c => { changes[c.address] = c.change.actions; });
        const after = LAYERS.filter(x => x !== gone);
        const want = LAYERS.map((name, i) => {
          const a = 'aws_s3_bucket.layer[' + (kind === 'count' ? i : '"' + name + '"') + ']';
          const now = kind === 'count' ? (i < after.length ? after[i] : 'nothing') : (name === gone ? 'nothing' : name);
          const acts = changes[a] || [];
          const word = acts.includes('delete') ? (acts.includes('create') ? 'replaced' : 'destroyed') : 'left alone';
          return [a.slice('aws_s3_bucket.'.length), name, now, word];
        });
        eq(await page.$$eval('.lab tbody tr', rows => rows.map(r => [...r.cells].map(c => c.textContent))), want, what + ': the table');
        eq(await page.$$eval('.lab tbody tr', rows => rows.map(r => r.cells[3].className)), want.map(r => r[3] === 'left alone' ? 'wgood' : 'wbad'), what + ': the colours');
        const lost = want.filter(r => r[3] !== 'left alone').length;
        eq(await page.$$eval('.lab .big b', els => els.map(e => e.textContent)), [String(lost), summary(id)], what + ': the big numbers');
        eq(await page.$eval('.lab .big span', e => e.textContent), lost === 1 ? 'bucket loses its data' : 'buckets lose their data', what + ': the label');
        eq(await page.$eval('.lab .callout', e => e.classList.contains('warn')), kind === 'count' && lost > 1, what + ': the warning colour');
        await noRaw('count lab, ' + what);
      }
    }
  });

  await section('secretlab', async () => {
    await open('secretlab');
    const PLACES = ['screen', 'state', 'saved_plan', 'manager'];
    for (const way of ['generated', 'variable', 'writeonly']) {
      await pick('way', way);
      const found = R.counts.secrets[way];
      // the state snippet of the recording is a second witness for the state column
      eq(found.state, R.text['secret_' + way + '_state'].includes('<the password, in plain text>'), way + ': the recording agrees with itself about state');
      eq(found.state, way !== 'writeonly', way + ': only write-only stays out of state');
      eq(await page.$$eval('.lab tbody tr td:nth-child(3)', els => els.map(e => e.textContent)), ['?', '?', '?', '?'], way + ': nothing shown before asking');
      for (const p of PLACES) await pick('guess', p);               // guess "it is there" for all four
      eq(await page.$$eval('[data-act="guess"]', els => els.map(e => e.textContent)), PLACES.map(() => 'Yes'), way + ': the guesses flip');
      await press('show');
      eq(await page.$$eval('.lab tbody tr td:nth-child(3)', els => els.map(e => e.textContent)), PLACES.map(p => found[p] ? 'Found' : 'Not found'), way + ': what the search found');
      eq(await page.$$eval('.lab tbody tr td:nth-child(3)', els => els.map(e => e.className)), PLACES.map(p => found[p] && p !== 'manager' ? 'wbad' : 'wgood'), way + ': the colours');
      eq(await page.$eval('.lab .stamp', e => e.textContent), PLACES.filter(p => found[p]).length + ' of 4', way + ': the score');
      eq(await page.$$eval('.lab .lab-pre', els => els[els.length - 1].textContent), R.text['secret_' + way + '_state'], way + ': the state snippet');
      ok(await page.$eval('[data-act="guess"]', e => e.disabled), way + ': guesses are locked once shown');
      await noRaw('secret lab, ' + way);
      await press('show');
      eq(await page.$$eval('[data-act="guess"]', els => els.map(e => e.textContent)), PLACES.map(() => 'No'), way + ': guess again clears the guesses');
      ok(!(await page.$('.lab .stamp')), way + ': guess again hides the score');
    }
  });

  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await browser.close(); srv.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
