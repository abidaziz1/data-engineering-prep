/* Checks the Brewline terminal: the jobs on the pretend server, then the page in a browser.
   The shell itself is compared with real bash in dev/shell-test.js.
   Run: node dev/terminal-test.js */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./server');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

global.window = global;
require('../desk/data.js');
const S = require('../shared/js/shell.js'), TERM = require('../terminal/jobs.js');

/* does this command solve this job, on the day you see and on the day that checks it? */
function solves(job, line) {
  const w = TERM.world(), m = TERM.machine(S, w), r = m.run(line);
  if (!job.accept(r.out, w.facts, m)) return false;
  const o = TERM.other(job); if (!o) return true;
  const b = TERM.machine(S, o);
  return job.accept(b.run(line).out, o.facts, b);
}
const job = id => TERM.jobs.find(j => j.id === id);
eq(TERM.jobs.length, 8, 'eight jobs');
for (const j of TERM.jobs) {
  ok(solves(j, j.answer), j.id + ': the shown command solves the job on both days');
  ok(j.hints.length === 2 && j.task && j.lesson && j.title, j.id + ': a task, two hints and a lesson');
  for (const nothing of ['', 'ls', 'pwd', 'help', 'cat notes.txt', 'cat exports/orders.csv', 'cat exports/payments.csv', 'cat logs/load.log', 'ls -R', 'ls -l incoming scripts', 'cat incoming/*', 'grep . logs/load.log']) ok(!solves(j, nothing), j.id + ': "' + nothing + '" does not solve it');
}
/* other commands that are just as right */
for (const [id, line] of [
  ['count', "grep -c '^[0-9]' exports/orders.csv"], ['count', 'grep -vc order_id exports/orders.csv'], ['count', 'cat exports/orders.csv | tail -n +2 | wc -l'],
  ['twice', 'tail -n +2 exports/payments.csv | cut -d, -f2 | sort | uniq -d'], ['twice', 'cut -d, -f2 exports/payments.csv | sort | uniq -c | sort -rn | head -n 2'],
  ['rows', 'grep 1002 exports/payments.csv; grep 1008 exports/payments.csv'], ['rows', "grep -E '1002|1008' exports/payments.csv"], ['rows', "cd exports; grep -E ',(1002|1008),' payments.csv stores.csv"],
  ['top', 'sort -t, -k7 -rn exports/orders.csv | head -n 3'], ['top', 'tail -n +2 exports/orders.csv | sort -t, -k7 -rn | head -3 | cut -d, -f1,7'],
  ['empty', 'find . -empty -type f'], ['empty', 'cd incoming; find . -empty'],
  ['bad', "grep -E '^([^,]*,){7}' incoming/orders_2026-03-06.csv"], ['bad', "grep -n -E '[0-9],[0-9]{3}\\.' incoming/orders_2026-03-06.csv"],
  ['errors', "grep ERROR logs/load.log | cut -d' ' -f4 | sort | uniq -c | sort -n | tail -n 1"], ['errors', "grep ' ERROR ' logs/load.log | cut -d ' ' -f 4 | sort | uniq -c | sort -rn | head -1 | tr -s ' '"],
  ['run', 'chmod u+x scripts/run_load.sh'], ['run', 'cd scripts && chmod 755 run_load.sh'], ['run', 'chmod 744 scripts/run_load.sh']
]) ok(solves(job(id), line), id + ': "' + line + '" is accepted');
/* commands that hold the answer, or are wrong */
for (const [id, line] of [
  ['count', 'echo 12'], ['count', 'wc -l exports/orders.csv'], ['count', 'cat exports/orders.csv | wc -l'], ['count', 'grep -c , exports/orders.csv'],
  ['twice', 'echo 1002; echo 1008'], ['twice', 'cut -d, -f2 exports/payments.csv | uniq -c'], ['twice', 'echo 1002'],
  ['rows', 'grep 1002 exports/payments.csv'], ['rows', 'grep ,card, exports/payments.csv'],
  ['top', 'tail -n +2 exports/orders.csv | sort -t, -k7 -r | head -n 3'], ['top', 'tail -n +2 exports/orders.csv | sort -t, -k7 -n | tail -n 3'], ['top', "echo 1004; echo 1010; echo 1002"],
  ['empty', 'echo incoming/orders_2026-03-05.csv'], ['empty', 'ls incoming'], ['empty', 'find incoming -type f'],
  ['bad', 'grep 1,250 incoming/orders_2026-03-06.csv'], ['bad', 'grep 1018 incoming/orders_2026-03-06.csv'],
  ['errors', 'echo duplicate_key'], ['errors', "cut -d ' ' -f 4 logs/load.log | sort | uniq -c | sort -rn | head -n 1"], ['errors', 'grep -c ERROR logs/load.log'],
  ['run', 'chmod 777 scripts/run_load.sh'], ['run', 'chmod 111 scripts/run_load.sh'], ['run', 'chmod o+x scripts/run_load.sh']
]) ok(!solves(job(id), line), id + ': "' + line + '" is not accepted');
{
  const w = TERM.world();
  ok(w.files['/home/engineer/exports/payments.csv'].data.split('\n').filter(l => l.includes(',1002,')).length === 2, 'order 1002 is paid twice, as in the lessons');
  for (const j of TERM.jobs) { const o = TERM.other(j); if (o) ok(JSON.stringify(o.files) !== JSON.stringify(w.files), j.id + ': the other day has other files'); }
  const text = JSON.stringify([w, ...TERM.jobs.map(j => TERM.other(j))]);
  ok(/^[\x00-\x7f]*$/.test(text), 'plain characters only, so that lengths are bytes');
}

(async () => {
  const s = await serve(), browser = await chromium.launch();
  async function open(url, size) {
    const ctx = await browser.newContext({ viewport: size || { width: 1280, height: 900 } }), page = await ctx.newPage(), errs = [], asked = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('request', r => asked.push(r.url()));
    await page.goto(url); await page.waitForSelector('#job-h'); return { page, ctx, errs, asked };
  }
  const type = async (page, line) => { await page.fill('#line', line); await page.press('#line', 'Enter'); };
  const state = (page, i) => page.locator('.jobbtn').nth(i).locator('.cs').textContent();
  const noteText = page => page.locator('#result').textContent();
  const wide = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  {
    const { page, ctx, errs, asked } = await open(s.base + 'terminal/index.html');
    eq(await page.locator('.jobbtn').count(), 8, 'eight job buttons');
    eq(await page.evaluate(ids => ids.filter(id => document.getElementById(id)), TERM.jobs.map(j => j.id)), [], 'no job shares its address with a part of the page');
    await type(page, 'ls');
    ok((await page.locator('#screen .out').last().textContent()).includes('exports  incoming  logs'), 'ls prints names side by side');
    eq(await state(page, 0), 'Tried', 'a command on an open job is a try');
    await type(page, 'wc -l exports/orders.csv');
    eq(await noteText(page), '', 'counting the header too is not the answer');
    await type(page, 'tail -n +2 exports/orders.csv | wc -l');
    ok(/Job done/.test(await noteText(page)), 'the orders are counted');
    eq(await state(page, 0), 'Solved', 'solved with no hint');
    await page.click('#next');
    eq(await page.evaluate(() => location.hash), '#twice', 'the next job opens with its own address');
    ok(await page.evaluate(() => document.activeElement.id === 'job-h'), 'and takes the focus');
    await page.click('#hint');
    ok(await page.evaluate(() => document.activeElement.classList.contains('hintline')), 'a hint takes the focus');
    await type(page, job('twice').answer);
    eq(await state(page, 1), 'Solved with help', 'a hint counts as help');
    await page.locator('.jobbtn').nth(4).click();
    await type(page, 'echo incoming/orders_2026-03-05.csv');
    ok(/not yet a solution/.test(await noteText(page)), 'a typed-in answer is told why it does not count');
    await type(page, 'cd incoming'); await type(page, 'find . -empty');
    eq(await state(page, 4), 'Solved', 'work in another folder counts');
    ok((await page.locator('#ps').textContent()).includes('engineer@etl01:~/incoming$'), 'the prompt says where you are');
    await page.press('#line', 'ArrowUp');
    eq(await page.inputValue('#line'), 'find . -empty', 'the up arrow brings back the last line');
    await page.fill('#line', 'ab'); await page.locator('#line').evaluate(e => e.setSelectionRange(1, 1)); await page.click('[data-sign="|"]');
    eq(await page.inputValue('#line'), 'a|b', 'a sign button writes at the cursor');
    await page.fill('#line', ''); await type(page, 'echo "<img src=x onerror=alert(1)>"');
    eq(await page.locator('#screen img').count(), 0, 'what a command prints is shown as text');
    await page.click('#reset'); eq(await page.locator('#screen .turn').count(), 0, 'reset clears the screen');
    await page.locator('.jobbtn').nth(7).click();
    await page.click('#answer'); await page.click('#use');
    eq(await page.inputValue('#line'), job('run').answer, 'the shown command goes on the line');
    await page.press('#line', 'Enter');
    eq(await state(page, 7), 'Solved with help', 'the shown command counts as help');
    await page.reload(); await page.waitForSelector('#job-h');
    eq([await state(page, 0), await state(page, 1), await state(page, 4), await state(page, 7)], ['Solved', 'Solved with help', 'Solved', 'Solved with help'], 'progress survives a reload');
    await page.goto(s.base + 'index.html'); await page.waitForSelector('#progress');
    ok(/4 tasks solved, 2 independently/.test(await page.locator('body').textContent()), 'the front page counts the terminal jobs');
    eq(errs, [], 'no errors');
    ok(asked.every(u => u.startsWith(s.origin)), 'nothing is asked from another site');
    await ctx.close();
  }
  {   /* a small phone */
    const { page, ctx, errs } = await open(s.base + 'terminal/index.html#bad', { width: 320, height: 640 });
    eq(await page.locator('#job-h').textContent(), job('bad').title, 'an address opens its job');
    eq(await wide(page), 0, 'the page fits 320 pixels');
    await type(page, 'cat logs/load.log'); await type(page, 'ls -l scripts incoming'); await type(page, job('bad').answer);
    eq(await wide(page), 0, 'long lines do not push the page sideways');
    eq(await page.locator('#screen').evaluate(e => e.scrollWidth - e.clientWidth), 0, 'and they wrap inside the terminal');
    await page.click('#answer'); eq(await wide(page), 0, 'and a long command wraps');
    eq(errs, [], 'no errors on a phone');
    await ctx.close();
  }
  {
    const { page, ctx, errs } = await open('file://' + path.join(__dirname, '..', 'terminal', 'index.html'));
    await type(page, job('count').answer);
    ok(/Job done/.test(await noteText(page)), 'the page works when opened from a folder');
    eq(errs.filter(e => !/goatcounter|ERR_FILE/.test(e)), [], 'no errors from a folder');
    await ctx.close();
  }
  await browser.close(); await s.close();
  console.log(n + ' checks, ' + bad + ' failed');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
