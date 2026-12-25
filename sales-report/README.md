# Why is the sales report 18.50 too high?

A short case in data engineering. The register of a coffee shop says 127.00 and the dashboard says 145.50. You find the reason, fix it, explain it and prove that the fix holds.

Open **`index.html`** in a browser. You need no install and no account. The first mission needs no code.

## Pick a path

| Path | Time | What you do |
| --- | --- | --- |
| **Quick path** | about 25 minutes | Find the order that counts twice, fix the total without code, fix it in SQL, explain it in one sentence, then do it again with shipping charges |
| **Go deeper** | about 30 minutes | Adds a paid order whose payment is late, sales and payments for each store, a uniqueness check and the gate that stops a bad refresh |
| **Everything** | a few minutes more | Adds an incident after a retry and one more hard question |

## The missions

| # | Mission | The task |
| --- | --- | --- |
| 1 | Find the order that counts twice | Predict, step through the rows, remove one row, undo |
| 2 | Fix it with SQL | Edit a real query. Try `SUM(DISTINCT ...)` and see it fail on a second order of 18.50 |
| 3 | Explain it, then do it again | One sentence, then a changed example with shipping |
| 4 | A sale whose payment is late | A left join, counts for each store, a uniqueness check, a refresh gate |
| 5 | Find it at work | The same mistake in dbt, a dashboard and a pipeline, and an incident note that you write |

## What ran

- **Recorded.** `verify/capture_sales.py` ran every query on DuckDB 2.0.1, SQLite 3.53.1 and PostgreSQL 16.15 and wrote `js/real.js`. The three engines agree on every number.
- **Live, on your own device.** The editor runs your SQL in SQLite through sql.js 1.17.0 (`shared/vendor/sql.js`). It loads when you open the first task, not before. It runs in a worker with a time limit and a row limit. Your query never leaves the browser.
- **Your answer is judged by its result.** The page runs your query on the first data and on changed data: a second order at the same price, a late payment, a missing match and a null where the task has one. Any SQL that gives the right rows passes. An answer that is right by luck does not.
- **When the engine cannot load**, the page says so and offers recorded answers to choose from, so the lesson can still be finished.
- **Did not run:** a cloud warehouse and a dashboard tool. The dbt and BI lessons that this case links to say what ran there.

All data is made up.

## Check it

```bash
npm run verify:sales-report   # records again on three engines and compares
npm run e2e:sales-report      # every task in Chromium: right, wrong, slow and too large answers, keyboard, fallback
npm run lint:sales-report
```

`verify/requirements.txt` lists what the recorder needs. PostgreSQL 16 must be installed for the first command.

## Files

```
sales-report/
  index.html, css/            the page
  js/config.js                title, paths, coach
  js/real.js                  the recording
  js/words.js                 each word of the case in one sentence, with "Show me with rows"
  js/content/                 one file for each mission
  verify/capture_sales.py     records on three engines, and compares with --check
  verify/check_browser.js     drives every task in a browser
shared/js/sql-lab.js          the editor, the comparison of rows and the time limit
shared/js/sql-worker.js       the worker that holds SQLite
```
