# The report doubled after a retry

A short case in data engineering. A night job writes the sales report, fails on its last step and runs again. The report says 254.00 and the register says 127.00. You make the job safe to run again, get the right total out of the doubled rows, and then meet two copies of the job that run at the same moment.

Open **`index.html`** in a browser. You need no install and no account. The first mission needs no code.

## The missions

| # | Mission | The task |
| --- | --- | --- |
| 1 | See the two runs | Predict, watch the night, choose how the job should write and watch your choice on three bad nights |
| 2 | Fix it with SQL | Change the job so that a retry, a correction and a failed run are all safe. Then give finance the right total from the doubled table |
| 3 | Explain it, and handle the morning | One sentence, the order of the steps, a decision, and an incident note that you write |

The quick path takes about 15 minutes. The senior path adds a decision under time pressure and an interview question. "Everything" adds two jobs that overlap.

## What ran

- **Recorded.** `verify/capture_retry.py` ran every statement on DuckDB 2.0.1, SQLite 3.53.1 and PostgreSQL 16.15 and wrote `js/real.js`. The three engines agree on every row.
- **Two jobs at once** ran on PostgreSQL only, with two connections. Without a lock the report holds 18 rows. With `LOCK TABLE report IN EXCLUSIVE MODE` as the first statement it holds 9.
- **Live, on your own device.** The editor runs your statements in SQLite through sql.js. It loads when you open the first task, not before.
- **Your answer is judged by the rows it leaves.** The load task runs your statements on four nights: a first run, a retry, a correction, and a row that the table refuses.
- **Did not run:** a scheduler. The times on the screens (02:10, 02:15, 09:40) are part of the story.

All data is made up.

## Check it

```bash
npm run verify:retry-case     # records again on three engines and compares
npm run e2e:retry-case        # every screen, then both tasks in Chromium with right and wrong statements
npm run lint:retry-case
```

The first command needs what `../sales-report/verify/requirements.txt` lists, and PostgreSQL 16.
