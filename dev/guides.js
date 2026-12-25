/* The two short guides. dev/build-pages.js wraps each one in a page. Every number in them was produced by running the statements on SQLite and DuckDB.
   body: HTML that goes inside <article>. Paths start at guides/<slug>/, so the site root is ../../ */
'use strict';
const sql = s => '<pre tabindex="0"><code>' + s.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</code></pre>';

module.exports = [
  {
    slug: 'sql-total-too-high-after-join',
    title: 'Why is your SQL total too high after a join?',
    short: 'SQL total too high after a join',
    desc: 'A join can repeat a row, and SUM then adds it twice. See it on three orders, fix it three ways, and add two checks that catch it.',
    body: `
<p>You join orders to payments, add up the order totals, and the number is too big. Nothing failed. The query ran, and the report is wrong.</p>
<h2>See it on three orders</h2>
<p>Paste this into any SQL tool. One order was paid in two parts, by card and by wallet.</p>
${sql(`
CREATE TABLE orders (
  order_id INTEGER, status VARCHAR, total DECIMAL(10,2));
CREATE TABLE payments (
  order_id INTEGER, method VARCHAR, amount DECIMAL(10,2));
INSERT INTO orders VALUES
  (1001,'paid',11.50),
  (1002,'paid',18.50),
  (1003,'paid',5.00);
INSERT INTO payments VALUES
  (1001,'card',11.50),
  (1002,'card',10.00),
  (1002,'wallet',8.50),
  (1003,'wallet',5.00);
`)}
<p>The shop sold 35.00. This query says 53.50:</p>
${sql(`
SELECT SUM(o.total) AS sales
FROM orders o
JOIN payments p ON p.order_id = o.order_id
WHERE o.status = 'paid';
`)}
<h2>Why it happens</h2>
<p>A join returns one row for each matching pair. Order 1002 matches two payments, so it comes back twice, and <code>SUM</code> adds its 18.50 twice. 35.00 + 18.50 = 53.50.</p>
<p>The row count shows it: you have 3 paid orders, and the join returns 4 rows.</p>
<h2>The fix that looks right and is wrong</h2>
<p><code>SUM(DISTINCT o.total)</code> returns 35.00 on these three orders, so it looks solved. Add order 1004, another customer who also paid 18.50:</p>
${sql(`
INSERT INTO orders VALUES (1004,'paid',18.50);
INSERT INTO payments VALUES (1004,'card',18.50);
`)}
<p>The shop has now sold 53.50. <code>SUM(DISTINCT o.total)</code> still says 35.00, because it removes equal numbers, not repeated orders. Two orders with the same price are normal in any shop.</p>
<h2>Three fixes that work</h2>
<p>Each one returns 53.50 on the four orders.</p>
<h3>1. Leave the second table out</h3>
<p>If the report needs no payment column, do not join.</p>
${sql(`
SELECT SUM(total) AS sales FROM orders WHERE status = 'paid';
`)}
<h3>2. Ask whether a payment exists</h3>
<p><code>EXISTS</code> checks the payments and keeps one row for each order.</p>
${sql(`
SELECT SUM(o.total) AS sales
FROM orders o
WHERE o.status = 'paid'
  AND EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id);
`)}
<h3>3. Make one row per order, then join</h3>
<p>Use this when you need the amounts.</p>
${sql(`
WITH paid AS (
  SELECT order_id, SUM(amount) AS amount
  FROM payments
  GROUP BY order_id
)
SELECT SUM(o.total) AS sales
FROM orders o
JOIN paid p ON p.order_id = o.order_id
WHERE o.status = 'paid';
`)}
<p>Fixes 2 and 3 leave out a paid order that has no payment row. Fix 1 keeps it. Ask the owner of the report which one they mean.</p>
<h2>Two checks to add</h2>
<p>Count the rows before and after each join. If the count grows and you did not expect it, stop. Then look for repeats in the join key:</p>
${sql(`
SELECT order_id, COUNT(*) AS rows_per_order
FROM payments
GROUP BY order_id
HAVING COUNT(*) > 1;
`)}
<p>Here it returns order 1002 with 2 rows.</p>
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
    title: 'Why did your totals double after a job retry?',
    short: 'Totals doubled after a job retry',
    desc: 'A job that appends can write the same rows again when it retries. Make the load safe to run twice, and repair a table that is already doubled.',
    body: `
<p>A night job writes its rows, fails on the last step, and the scheduler runs it again. In the morning every total is double. The retry did what you asked. The job was not safe to run twice.</p>
<h2>See it</h2>
${sql(`
CREATE TABLE orders (
  order_id INTEGER, status VARCHAR, total DECIMAL(10,2));
INSERT INTO orders VALUES
  (1001,'paid',11.50),
  (1002,'paid',18.50),
  (1003,'paid',5.00);
CREATE TABLE report (order_id INTEGER, total DECIMAL(10,2));
`)}
<p>This is the whole job. Run it two times, as a retry does.</p>
${sql(`
INSERT INTO report (order_id, total)
SELECT order_id, total FROM orders WHERE status = 'paid';
`)}
<p><code>SELECT SUM(total) FROM report</code> now returns 70.00. The truth is 35.00.</p>
<h2>Make the load replace, inside one transaction</h2>
${sql(`
BEGIN;
DELETE FROM report;
INSERT INTO report (order_id, total)
SELECT order_id, total FROM orders WHERE status = 'paid';
COMMIT;
`)}
<p>Run it two times, or five. The table holds three rows and the total is 35.00.</p>
<p>Keep <code>BEGIN</code> and <code>COMMIT</code>. Without them, a crash after the <code>DELETE</code> leaves you with an empty report, which is worse than a double one. In a real table, delete only the slice you are about to load, such as one day: <code>DELETE FROM report WHERE day = '2026-03-01'</code>.</p>
<h2>Make a second append fail loudly</h2>
<p>If <code>order_id</code> is a primary key of the report, and your database enforces it, the second append is refused. SQLite, DuckDB and PostgreSQL enforce it. Many cloud warehouses accept a primary key and do not check it, so read the documentation of yours.</p>
<h2>Repair a table that is already doubled</h2>
<p>Suppose a log table keeps a <code>run_no</code> for each write. Count the newest row of each order:</p>
${sql(`
SELECT SUM(total) AS sales
FROM (
  SELECT total,
         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY run_no DESC) AS n
  FROM report_log
) newest
WHERE n = 1;
`)}
<p>Four shortcuts look right and each one breaks on a real night:</p>
<ul>
<li><b>Divide the total by two.</b> Wrong when the job ran once, or three times.</li>
<li><b><code>SUM(DISTINCT total)</code>.</b> Wrong when two orders have the same price.</li>
<li><b>Drop exact copies.</b> Wrong when an order was corrected between the two runs.</li>
<li><b>Read only the newest run.</b> Wrong when the second run stopped halfway.</li>
</ul>
<h2>Say it in an interview</h2>
<blockquote><p>The job appended, so the retry wrote the same rows again. I made the load replace its own slice inside one transaction, so running it twice gives the same table.</p></blockquote>`,
    next: [
      ['../../retry-case/index.html', 'Fix the job yourself', 'Real SQL in your browser, on three bad nights.'],
      ['../../interview-questions/airflow/index.html', 'Airflow interview questions', 'Retries, backfills and safe reruns.'],
      ['../../interview-questions/system-design/index.html', 'System design interview questions', 'Idempotency in a whole pipeline.']
    ]
  }
];
