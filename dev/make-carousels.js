// Makes two swipe-through posts (PDF, with a PNG of each slide) from the two SQL cases, for LinkedIn and similar.
// The numbers are the ones in dev/guides.js. Nothing here is part of the site.
//   node dev/make-carousels.js --out <folder> [--site https://your.address/]
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const option = (name, dflt) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : dflt; };
const OUT = option('--out'), SITE = option('--site', 'https://abidaziz1.github.io/data-engineering-prep/').replace(/\/?$/, '/');
if (!OUT) { console.error('say where to write the files: --out <folder>'); process.exit(1); }
const FONTS = 'file://' + path.join(__dirname, '..', 'shared', 'assets', 'fonts') + '/';
const short = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const code = s => '<pre>' + esc(s.trim()) + '</pre>';
const table = (head, rows, mark = []) => '<table><tr>' + head.map(h => `<th>${h}</th>`).join('') + '</tr>' +
  rows.map((r, i) => `<tr${mark.includes(i) ? ' class="hit"' : ''}>` + r.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</table>';
/* the last slide names the page to open, broken only at the slashes so no word is split on the slide */
const last = (what, page) => `<h1>Try it yourself</h1><p>${what}</p><p class="url">${(short + '/' + page).split('/').filter(Boolean).join('/<br>')}/</p><p class="small">Free. No account. SQL runs in your browser.</p>`;

const DECKS = {
  'total-too-high': [
    `<p class="kick">SQL interview classic</p><h1>Your sales report is 18.50 too high.</h1><p>The query runs. No error. Can you find the bug?</p><p class="small">Swipe</p>`,
    `<h2>Three paid orders</h2>${table(['order_id', 'total'], [['1001', '11.50'], ['1002', '18.50'], ['1003', '5.00']])}
     <h2>Four payments</h2>${table(['order_id', 'method', 'amount'], [['1001', 'card', '11.50'], ['1002', 'card', '10.00'], ['1002', 'wallet', '8.50'], ['1003', 'wallet', '5.00']], [1, 2])}
     <p>The shop sold <b>35.00</b>.</p>`,
    `<h2>The report query</h2>${code(`
SELECT SUM(o.total) AS sales
FROM orders o
JOIN payments p
  ON p.order_id = o.order_id;`)}<p class="big bad">53.50</p><p>18.50 more than the shop sold.</p>`,
    `<h2>Why</h2><p>A join returns one row for each matching pair.</p>${table(['order_id', 'total', 'method'], [['1001', '11.50', 'card'], ['1002', '18.50', 'card'], ['1002', '18.50', 'wallet'], ['1003', '5.00', 'wallet']], [1, 2])}
     <p>Order 1002 has two payments, so <code>SUM</code> adds its 18.50 twice.</p><p class="small">3 orders in, 4 rows out. Count rows around every join.</p>`,
    `<h2>The fix that looks right</h2>${code('SUM(DISTINCT o.total)')}<p>On three orders it returns 35.00. Looks solved.</p>
     <p>Now one more customer pays 18.50. The shop has sold <b>53.50</b>.</p><p class="big bad">35.00</p>
     <p>DISTINCT removes equal numbers, not repeated orders.</p>`,
    `<h2>A fix that holds</h2><p>One row per order, then join.</p>${code(`
WITH paid AS (
  SELECT order_id,
         SUM(amount) AS amount
  FROM payments
  GROUP BY order_id
)
SELECT SUM(o.total) AS sales
FROM orders o
JOIN paid p
  ON p.order_id = o.order_id;`)}<p class="big good">53.50</p>`,
    last('The free case has <b>nine orders</b> and the same 18.50 mistake. Fix the report, then handle a late payment.', 'sales-report')
  ],
  'doubled-after-retry': [
    `<p class="kick">A night in data engineering</p><h1>The job retried. Now every total is double.</h1><p>Nothing is broken. The retry did what you asked.</p><p class="small">Swipe</p>`,
    `<h2>The whole job</h2>${code(`
INSERT INTO report (order_id, total)
SELECT order_id, total
FROM orders
WHERE status = 'paid';`)}<p>It writes its rows, fails on a later step, and the scheduler runs it again.</p><p class="big bad">70.00</p><p>The truth is 35.00.</p>`,
    `<h2>Why</h2><p>An append adds rows every time it runs. A scheduler retries jobs. So any append job can, one night, run twice.</p>
     <p>Before you schedule a job, ask: <b>what happens if it runs two times?</b></p>`,
    `<h2>Make the load replace</h2>${code(`
BEGIN;
DELETE FROM report;
INSERT INTO report (order_id, total)
SELECT order_id, total
FROM orders
WHERE status = 'paid';
COMMIT;`)}<p>Run it twice or five times: <b>35.00</b>.</p><p class="small">Keep BEGIN and COMMIT, or a crash leaves an empty report. In a real table, delete only the slice you load.</p>`,
    `<h2>Four shortcuts that break</h2><ul><li>Divide by two: wrong if it ran once, or three times.</li><li>SUM(DISTINCT total): wrong when two orders cost the same.</li>
     <li>Drop exact copies: wrong if an order was corrected between runs.</li><li>Read only the newest run: wrong if that run stopped halfway.</li></ul>`,
    last('Repair the doubled table and fix the job, on three bad nights.', 'retry-case')
  ]
};

const CSS = `
@font-face{font-family:'DM Sans';src:url(${FONTS}dm-sans-500.woff2) format('woff2');font-weight:500}
@font-face{font-family:'DM Sans';src:url(${FONTS}dm-sans-700.woff2) format('woff2');font-weight:700 800}
@font-face{font-family:Manrope;src:url(${FONTS}manrope-800.woff2) format('woff2');font-weight:700 800}
@font-face{font-family:Plex;src:url(${FONTS}ibm-plex-mono-500.woff2) format('woff2')}
@page{size:1080px 1350px;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font:500 38px/1.45 'DM Sans',system-ui,sans-serif;color:#0B1220;background:#EAF0F8;-webkit-print-color-adjust:exact;print-color-adjust:exact}
section{width:1080px;height:1350px;padding:90px 80px 120px;display:flex;flex-direction:column;justify-content:center;gap:34px;position:relative;overflow:hidden;page-break-after:always;background:#EAF0F8}
h1{font:800 84px/1.1 Manrope,sans-serif}
h2{font:800 52px/1.15 Manrope,sans-serif}
.kick{font:800 30px Manrope,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#1D4ED8}
.small{font-size:30px;color:#334155}
.big{font:800 130px/1 Manrope,sans-serif}
.bad{color:#B91C1C}.good{color:#15803D}
pre,code{font-family:'Plex',monospace}
pre{background:#0B1220;color:#E2E8F0;border-radius:22px;padding:34px 36px;font-size:32px;line-height:1.5;white-space:pre}
code{background:#fff;border-radius:8px;padding:0 8px;font-size:.9em}
table{border-collapse:collapse;background:#fff;border:4px solid #0B1220;font-size:34px}
th,td{border:2px solid #CBD5E1;padding:8px 26px;text-align:left}
th{background:#0B1220;color:#fff;font-weight:700}
tr.hit td{background:#FEF08A}
ul{padding-left:44px}li{margin-bottom:22px}
.url{font:800 46px/1.35 Manrope,sans-serif;background:#0B1220;color:#fff;border-radius:18px;padding:26px 36px;align-self:flex-start}
.foot{position:absolute;left:80px;right:80px;bottom:44px;display:flex;justify-content:space-between;font:800 26px Manrope,sans-serif;color:#334155}`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  let failed = 0;
  for (const [name, slides] of Object.entries(DECKS)) {
    const html = `<!doctype html><meta charset="utf-8"><title>${name}</title><style>${CSS}</style>` +
      slides.map((s, i) => `<section>${s}<div class="foot"><span>Data Engineering Prep</span><span>${i + 1} / ${slides.length}</span></div></section>`).join('');
    const file = path.join(OUT, name + '.html');
    fs.writeFileSync(file, html);
    await page.goto('file://' + path.resolve(file));
    await page.evaluate(() => document.fonts.ready);
    // a slide must hold all its words
    const cut = await page.$$eval('section', all => all.map((s, i) => s.scrollHeight > s.clientHeight + 1 || [...s.querySelectorAll('pre,table')].some(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > s.getBoundingClientRect().right) ? i + 1 : 0).filter(Boolean));
    if (cut.length) { failed++; console.error(`${name}: slide ${cut.join(', ')} does not fit`); }
    const sections = await page.$$('section');
    for (let i = 0; i < sections.length; i++) await sections[i].screenshot({ path: path.join(OUT, `${name}-${i + 1}.png`) });
    await page.pdf({ path: path.join(OUT, name + '.pdf'), printBackground: true, preferCSSPageSize: true });
    fs.unlinkSync(file);
    console.log(`${name}: ${slides.length} slides`);
  }
  await browser.close();
  if (failed) process.exit(1);
})().catch(e => { console.error(e.message); process.exit(1); });
