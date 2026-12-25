/* The two short guides. dev/build-pages.js wraps each one in a page. Every number in them was produced by running the statements on SQLite and DuckDB.
   body: HTML that goes inside <article>. Paths start at guides/<slug>/, so the site root is ../../ */
'use strict';
const sql = s => '<pre tabindex="0"><code>' + s.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</code></pre>';
/* a link that loads the whole example into the SQL desk. dev/build-pages.js writes the statements to desk/examples.js */
const open = id => '<p><a class="btn" href="../../desk/index.html#example=' + id + '">Open this example in the SQL desk</a></p>';

/* The statements of the examples. The tables are named practice_... because the SQL desk already has tables called orders and payments. */
const JOIN_SETUP = `
CREATE TABLE practice_orders (
  order_id INTEGER, status VARCHAR, total DECIMAL(10,2));
CREATE TABLE practice_payments (
  order_id INTEGER, method VARCHAR, amount DECIMAL(10,2));
INSERT INTO practice_orders VALUES
  (1001,'paid',11.50),
  (1002,'paid',18.50),
  (1003,'paid',5.00);
INSERT INTO practice_payments VALUES
  (1001,'card',11.50),
  (1002,'card',10.00),
  (1002,'wallet',8.50),
  (1003,'wallet',5.00);
`;
const JOIN_QUERY = `
SELECT SUM(o.total) AS sales
FROM practice_orders o
JOIN practice_payments p ON p.order_id = o.order_id
WHERE o.status = 'paid';
`;
const RETRY_SETUP = `
CREATE TABLE practice_orders (
  order_id INTEGER, status VARCHAR, total DECIMAL(10,2));
INSERT INTO practice_orders VALUES
  (1001,'paid',11.50),
  (1002,'paid',18.50),
  (1003,'paid',5.00);
CREATE TABLE practice_report (order_id INTEGER, total DECIMAL(10,2));
`;
const RETRY_JOB = `
INSERT INTO practice_report (order_id, total)
SELECT order_id, total FROM practice_orders WHERE status = 'paid';
`;
const LOG_SETUP = `
CREATE TABLE practice_report_log (
  order_id INTEGER, total DECIMAL(10,2), run_no INTEGER);
INSERT INTO practice_report_log VALUES
  (1001,11.50,1), (1002,18.50,1), (1003,5.00,1),
  (1001,11.50,2), (1002,16.50,2), (1003,5.00,2);
`;
const LOG_QUERY = `
SELECT SUM(total) AS sales
FROM (
  SELECT total,
         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY run_no DESC) AS n
  FROM practice_report_log
) newest
WHERE n = 1;
`;
const whole = parts => parts.map(x => x.trim()).join('\n\n') + '\n';

module.exports = [
  {
    slug: 'sql-total-too-high-after-join',
    courses: ['sql', 'sales-report', 'modeling', 'bi'],      /* these course pages link to the guide */
    examples: [{ id: 'join-total', title: 'A join makes the total too high', sql: whole([JOIN_SETUP, '-- The shop sold 35.00. This query says 53.50.', JOIN_QUERY]) }],
    title: 'Why is your SQL total too high after a join?',
    short: 'SQL total too high after a join',
    desc: 'A join can repeat a row, and SUM then adds it twice. See it on three orders, fix it three ways, and add two checks that catch it.',
    body: `
<p>You join orders to payments, add up the order totals, and the number is too big. Nothing failed. The query ran, and the report is wrong.</p>
<h2>See it on three orders</h2>
<p>One order was paid in two parts, by card and by wallet. Paste the setup into any SQL tool:</p>
${sql(JOIN_SETUP)}
<p>The shop sold 35.00. This query says 53.50:</p>
${sql(JOIN_QUERY)}
<p>In the SQL desk, keep the setup and the query in the box together, because every Run starts with fresh tables.</p>
${open('join-total')}
<h2>Why it happens</h2>
<p>A join returns one row for each matching pair. Order 1002 matches two payments, so it comes back twice, and <code>SUM</code> adds its 18.50 twice. 35.00 + 18.50 = 53.50.</p>
<p>The row count shows it: you have 3 paid orders, and the join returns 4 rows.</p>
<h2>The fix that looks right and is wrong</h2>
<p><code>SUM(DISTINCT o.total)</code> returns 35.00 on these three orders, so it looks solved. Now add order 1004 to the setup, another customer who also paid 18.50:</p>
${sql(`
INSERT INTO practice_orders VALUES (1004,'paid',18.50);
INSERT INTO practice_payments VALUES (1004,'card',18.50);
`)}
<p>The shop has now sold 53.50. <code>SUM(DISTINCT o.total)</code> still says 35.00, because it removes equal numbers, not repeated orders. Two orders with the same price are normal in any shop.</p>
<h2>Three fixes that work</h2>
<p>Each one returns 53.50 on the four orders.</p>
<h3>1. Leave the second table out</h3>
<p>If the report needs no payment column, do not join.</p>
${sql(`
SELECT SUM(total) AS sales FROM practice_orders WHERE status = 'paid';
`)}
<h3>2. Ask whether a payment exists</h3>
<p><code>EXISTS</code> checks the payments and keeps one row for each order.</p>
${sql(`
SELECT SUM(o.total) AS sales
FROM practice_orders o
WHERE o.status = 'paid'
  AND EXISTS (SELECT 1 FROM practice_payments p WHERE p.order_id = o.order_id);
`)}
<h3>3. Make one row per order, then join</h3>
<p>Use this when you need the amounts.</p>
${sql(`
WITH paid AS (
  SELECT order_id, SUM(amount) AS amount
  FROM practice_payments
  GROUP BY order_id
)
SELECT SUM(o.total) AS sales
FROM practice_orders o
JOIN paid p ON p.order_id = o.order_id
WHERE o.status = 'paid';
`)}
<p>Fixes 2 and 3 leave out a paid order that has no payment row. Fix 1 keeps it. Ask the owner of the report which one they mean.</p>
<h2>Two checks to add</h2>
<p>Count the rows before and after each join. If the count grows and you did not expect it, stop. Then look for repeats in the join key:</p>
${sql(`
SELECT order_id, COUNT(*) AS rows_per_order
FROM practice_payments
GROUP BY order_id
HAVING COUNT(*) > 1;
`)}
<p>Here it returns order 1002 with 2 rows.</p>
<h2>The same fault on nine orders</h2>
<p>Three orders make the cause easy to see. The <a href="../../sales-report/index.html?path=junior#m1-see:0">five-minute lesson</a> runs it on nine: the till says 127.00 and the report says 145.50.</p>
<h2>Say it in an interview</h2>
<blockquote><p>One order had two payment rows, so the join repeated the order and its total was added twice. I made payments one row per order before the join, and I added a check on the row count.</p></blockquote>`,
    next: [
      ['../../sales-report/index.html?path=junior#m1-see:0', 'Fix this in a five-minute lesson', 'No code needed. It works on a phone.'],
      ['../../desk/index.html', 'Try your own queries on the SQL desk', 'The same kind of tables, in your browser.'],
      ['../../interview-questions/sql/index.html', 'SQL interview questions', 'With sample answers and follow-ups.']
    ]
  },
  {
    slug: 'job-retry-doubled-data',
    courses: ['retry-case', 'airflow', 'python'],
    examples: [
      { id: 'retry-double', title: 'A retry doubles the report', sql: whole([RETRY_SETUP, '-- The job, then the retry. The truth is 35.00.', RETRY_JOB, RETRY_JOB, 'SELECT SUM(total) AS sales FROM practice_report;']) },
      { id: 'retry-repair', title: 'Repair a doubled report', sql: whole([LOG_SETUP, '-- Keep the newest row of each order. The right total is 33.00.', LOG_QUERY]) }
    ],
    title: 'Why did your totals double after a job retry?',
    short: 'Totals doubled after a job retry',
    desc: 'A job that appends can write the same rows again when it retries. Make the load safe to run twice, and repair a table that is already doubled.',
    body: `
<p>A night job writes its rows, fails on the last step, and the scheduler runs it again. In the morning every total is double. The retry did what you asked. The job was not safe to run twice.</p>
<h2>See it on three orders</h2>
<p>Three paid orders, 35.00 in total, and an empty report table:</p>
${sql(RETRY_SETUP)}
<p>This is the whole job:</p>
${sql(RETRY_JOB)}
<p>Run it two times, as a retry does, and ask for <code>SELECT SUM(total) FROM practice_report</code>. It returns 70.00. The truth is 35.00.</p>
<p>In the SQL desk, every Run starts with fresh tables, so put the job in the box twice and run once. The example below does that for you.</p>
${open('retry-double')}
<h2>Make the load replace, inside one transaction</h2>
${sql(`
BEGIN;
DELETE FROM practice_report;
INSERT INTO practice_report (order_id, total)
SELECT order_id, total FROM practice_orders WHERE status = 'paid';
COMMIT;
`)}
<p>Run it two times, or five. The table holds three rows and the total is 35.00.</p>
<p>Keep <code>BEGIN</code> and <code>COMMIT</code>. Without them, a crash after the <code>DELETE</code> leaves you with an empty report, which is worse than a double one. In a real report, delete only the slice you are about to load, such as one day: <code>DELETE FROM report WHERE day = '2026-03-01'</code>.</p>
<h2>Make a second append fail loudly</h2>
<p>If <code>order_id</code> is a primary key of the report, and your database enforces it, the second append is refused. SQLite, DuckDB and PostgreSQL enforce it. Many cloud warehouses accept a primary key and do not check it, so read the documentation of yours.</p>
<h2>Repair a table that is already doubled</h2>
<p>You need to know which run wrote each row. This log has two runs. Between them, someone corrected order 1002 from 18.50 to 16.50, so the right total is now 33.00:</p>
${sql(LOG_SETUP)}
<p>Keep the newest row of each order:</p>
${sql(LOG_QUERY)}
<p>It returns 33.00.</p>
${open('retry-repair')}
<p>Four shortcuts look right. Try them on this log:</p>
<ul>
<li><b>Divide the total by two.</b> Gives 34.00. It is also wrong when the job ran once, or three times.</li>
<li><b><code>SUM(DISTINCT total)</code>.</b> Gives 51.50. It also drops two orders that cost the same.</li>
<li><b>Drop exact copies.</b> Gives 51.50, because the corrected order is no longer an exact copy.</li>
<li><b>Read only the newest run.</b> Gives 33.00 here, and goes wrong the night the second run stops halfway.</li>
</ul>
<p>Ready for more rows? The <a href="../../retry-case/index.html">retry lesson</a> uses nine orders, where the retry turns 127.00 into 254.00.</p>
<h2>Say it in an interview</h2>
<blockquote><p>The job appended, so the retry wrote the same rows again. I made the load replace its own slice inside one transaction, so running it twice gives the same table.</p></blockquote>`,
    next: [
      ['../../retry-case/index.html', 'Fix the job yourself', 'Real SQL in your browser, on three bad nights.'],
      ['../../interview-questions/airflow/index.html', 'Airflow interview questions', 'Retries, backfills and safe reruns.'],
      ['../../interview-questions/system-design/index.html', 'System design interview questions', 'Idempotency in a whole pipeline.']
    ]
  }
];
