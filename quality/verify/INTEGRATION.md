# Integration notes

These changes were applied to the live line in the same push as the course, so nothing here is left to paste. The list says what was touched, so a later change can find it. Numbers come from `node dev/stats.js quality`, the smoke walks and `quality-env/bin/python quality/verify/verify_quality.py --recapture`.

## What was touched outside `quality/`

| File | Change |
| --- | --- |
| `index.html` | A ready card for this course in the group **Design and quality**, after Data modeling (junior about 2.5 hours, senior about 3.5 hours: 132 and 208 minutes by `dev/stats.js`, and the same figures as the welcome screen), the box in the plan (data quality and governance is ready, and data migration and reconciliation and system design stay planned), and the meta description |
| `README.md` | A table row after Data modeling, the planned row (Hadoop, Terraform, Oracle, data migration and reconciliation, system design), the layout block, the check line and a paragraph about what the check needs, a bullet in the honest notes, the coach sentence ("Vera teaches data quality"), and the count of courses in the analytics line (28 became 29) |
| `package.json` | `quality` added to the `lint` script, and the scripts `lint:quality`, `smoke:quality`, `e2e:quality` (the generic test and `quality/verify/e2e_labs.js`), `stats:quality` and `verify:quality` (which uses `quality-env`) |
| `paths/paths.js` | The course is a step in three learning paths: Analytics engineer on Snowflake and dbt (senior, after Snowflake with dbt), Lakehouse engineer on Spark and Databricks (junior, before the lakehouse project) and Foundations in a few weeks (junior, after data modeling) |
| `dev/build-library.js` output | `shared/data/library.js` and `drill/data/quality.js` were generated again: 29 tutorials and 1,142 questions, 25 of them new |
| `dev/library-test.js` | Not changed. It reads the generated data, and 236 checks pass (227 before the course) |
| `dev/analytics-test.js`, `shared/js/analytics.js`, `analytics/index.html` | `quality` added to the list of tutorials (alphabetical, after `python`). The list in `shared/js/analytics.js` decides which folder counts as a tutorial, so the course sends no event without it. 284 checks pass (276 before the course) |
| `docs/ANALYTICS.md` | The count of courses (28 became 29) |
| `dev/requirements.txt` | A comment line with what `quality/verify` needs |

`shared/js/util.js` was not touched: the code on the screens is Python, SQL, YAML and JSON, and the code colouring already has a rule for each.

## Choices worth knowing

- **Coach Vera** is set in `quality/js/config.js` and drawn by `quality/js/coach-vera.js`.
- **The engine is in the process.** DuckDB, sqlglot and the OpenLineage client run inside the Python programs that record and check, so the course needs no server, no Docker and no network after the install. Nothing else on the machine is read or changed.
- **Nothing is timed.** The recording holds counts, rows, keys and printed lines. The noise of a small window comes from a simulation with a fixed seed. The verifier simulates it again with another seed and checks that the recording lands within the sampling error of the new run. The recapture compares the whole recording and allows one difference, the date.
- **The programs on the screens are the programs that ran.** Every code screen that shows a project file is compared with the file in `quality/verify/project`, and the solution of the coding round is a piece of `challenge.py`.
- **A second implementation works the numbers out again.** `quality/verify/verify_quality.py` rebuilds the checks, the nine rules, the split, the breaker, the contract validator, the thirteen changes and the privacy numbers in plain Python from the rows of the feed, with no code of the programs. It changes a column of `raw_orders` and compares the columns that change with the lineage that sqlglot read, and it runs the solution of the coding round on 300 random tables. 323 checks pass.
- **The checks are tested on bad copies.** 35 controls change one number of the recording at a time, and each change must be found.
- **The labs have their own browser test.** `quality/verify/e2e_labs.js` reads the recording as plain data and shares no code with `quality/js/widgets.js`. It clicks every chip of the 7 labs and compares the numbers, labels, colours, bars and cells (350 checks pass).
- **A recorded text starts with its command.** `G.plain` in `quality/js/helpers.js` draws a line that starts with `python` as a command and every other line as output.
- **A terminal replay wraps long lines** (`.tl` in `quality/css/quality.css`), because some recorded lines are longer than the page is wide.
- **A lesson that quotes a number reads it from the recording.** `G.expect` in `quality/js/helpers.js` stops the lint when a fact that a lesson relies on has moved. A pass over every number typed by hand found six wrong statements, and all six now read their numbers from the recording.
- **The paths differ on purpose.** 103 screens are for everyone, 48 are for Senior and 7 are extra, so the Everything path is longer than the Senior path (355 frames against 334, and 222 minutes against 208).
- **The number format of the course** (`G.n` in `quality/js/helpers.js`) never forces two decimals.
- **The generic `dev/e2e.js` does not drive the labs.** `e2e:quality` runs it first and then `quality/verify/e2e_labs.js`.
- **The check needs its own environment**: `python3 -m venv quality-env && quality-env/bin/pip install -r quality/verify/requirements.txt`. A check whose tool is missing says so and is skipped. The folder `quality-env` is ignored by git.
- **The group still holds a promise.** Data migration and reconciliation, and system design, stay in the plan. Each of them turns into a ready card in the same group when it ships.
