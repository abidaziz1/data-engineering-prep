# Integration notes

These changes were applied to the live line in the same push as the course, so nothing here is left to paste. The list says what was touched, so a later change can find it. Numbers come from `node dev/stats.js modeling`, the smoke walks and `modeling-env/bin/python modeling/verify/verify_modeling.py --recapture --browser`.

## What was touched outside `modeling/`

| File | Change |
| --- | --- |
| `index.html` | A new group, **Design and quality** (between Pipelines and AI), with a ready card for this course (junior about 2.5 hours, senior about 3 hours: 142 and 180 minutes), a link in the jump bar, a box in the plan with the three planned tutorials of the group, and the meta description |
| `README.md` | A table row, the planned row with the three planned tutorials of the new group, the layout block, the check line and a paragraph about what the check needs, a bullet in the honest notes, the coach sentence ("Cleo teaches data modeling"), and the count of courses in the analytics line (27 became 28) |
| `package.json` | `modeling` added to the `lint` script, and the scripts `lint:modeling`, `smoke:modeling`, `e2e:modeling` (the generic test and `modeling/verify/e2e_labs.js`), `stats:modeling` and `verify:modeling` (which uses `modeling-env`) |
| `paths/paths.js` | The course is a step in two learning paths: Snowflake and dbt (senior, after SQL) and Foundations (junior, after PostgreSQL) |
| `dev/build-library.js` output | `shared/data/library.js` and `drill/data/modeling.js` were generated again: 28 tutorials and 1,117 questions, 24 of them new |
| `dev/library-test.js` | Two checks read a count from the data (the tutorials of the library and the steps of the Foundations path), where they had a number in the code. 227 checks pass |
| `dev/analytics-test.js`, `shared/js/analytics.js`, `analytics/index.html` | `modeling` added to the list of tutorials (alphabetical, before `mongodb`). The list in `shared/js/analytics.js` decides which folder counts as a tutorial, so the course sends no event without it |
| `docs/ANALYTICS.md` | The count of courses (27 became 28) |
| `dev/requirements.txt` | A comment line with what `modeling/verify` needs |
| `dev/diagram-fit.js` | New check tool: measures every label of every animated diagram in a browser and reports text that does not fit its box or a box that leaves the drawing. `node dev/diagram-fit.js modeling` reports none for this course |

`shared/js/util.js` was not touched: the code on the screens is Python and SQL, and the highlighter already has a rule for both.

## Choices worth knowing

- **Coach Cleo** is set in `modeling/js/config.js` and drawn by `modeling/js/coach-cleo.js`.
- **The engine is in the process.** DuckDB runs inside the Python program that records and checks, so the course needs no server, no Docker and no network after the install. Nothing else on the machine is read or changed.
- **Nothing is timed.** The recording holds counts, keys, sums and printed lines. The recapture compares the whole recording and allows one difference, the date.
- **The programs on the screens are the programs that ran.** Every code screen that shows a project file is compared with the file on disk, and the solution of the coding round is a piece of `challenge.py`.
- **A second model works the numbers out again.** `modeling/verify/model.js` rebuilds the Brewline data from the rules in plain JavaScript, with no SQL and no DuckDB. It writes the daylight saving rule out, takes the md5 keys from the Node library and uses exact fractions for the weights of a promotion. `check_widgets.js` compares it with every count, table and printed line of the recording, and `e2e_labs.js` compares it with what the three labs show in the browser.
- **A recorded text starts with its command.** `G.plain` in `modeling/js/helpers.js` draws a line that starts with `python` as a command and the rest as output. Only `python` appears in the recording. A first version also treated `duckdb` as a command, and two recorded error lines that begin with that word were drawn with a `$`.
- **A terminal replay wraps long lines** (`.tl` in `modeling/css/modeling.css`), because some recorded lines are longer than the page is wide.
- **The paths differ on purpose.** 109 screens are for everyone, 24 are for Senior and 7 are extra, so the Everything path is longer than the Senior path (303 frames against 288, and 193 minutes against 180).
- **The number format of the course** (`G.n` in `modeling/js/helpers.js`) never forces two decimals.
- **The generic `dev/e2e.js` does not drive the labs.** `e2e:modeling` runs it first and then `modeling/verify/e2e_labs.js`.
- **The check needs its own environment**, only for DuckDB: `python3 -m venv modeling-env && modeling-env/bin/pip install duckdb`. A check whose tool is missing says so and is skipped.
- **The new group is a promise.** The plan lists data quality and governance, data migration and reconciliation, and system design as planned. Each of them turns into a ready card in the same group when it ships.
