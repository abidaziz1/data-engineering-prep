# Integration notes

These changes were applied to the live line in the same push as the course, so nothing here is left to paste. The list says what was touched, so a later change can find it. Numbers come from `node dev/stats.js migration`, the smoke walks and `migration-env/bin/python migration/verify/verify_migration.py --recapture`.

## What was touched outside `migration/`

| File | Change |
| --- | --- |
| `index.html` | A ready card for this course in the group **Design and quality**, after Data quality and governance (junior about 2 hours, senior about 3.5 hours: 118 and 207 minutes by `dev/stats.js`, and the same figures as the welcome screen), the box in the plan (data migration and reconciliation is ready, and system design stays planned), and the meta description |
| `README.md` | A table row after the data quality row, the planned row (Hadoop, Terraform, Oracle, system design), the layout block, the check line and a paragraph about what the check needs, a bullet in the honest notes, the coach sentence ("Wren teaches data migration"), and the count of courses in the analytics line (29 became 30) |
| `package.json` | `migration` added to the `lint` script, and the scripts `lint:migration`, `smoke:migration`, `e2e:migration` (the generic test and `migration/verify/e2e_labs.js`), `stats:migration` and `verify:migration` (which uses `migration-env`) |
| `paths/paths.js` | The course is a step in four learning paths, always at the senior level: Analytics engineer on Snowflake and dbt (after Data quality and governance), Data engineer on AWS (after the AWS course), Data engineer on Azure and Fabric (after Microsoft Fabric) and Data engineer on Google Cloud (after the Google Cloud course) |
| `dev/build-library.js` output | `shared/data/library.js` and `drill/data/migration.js` were generated again: 30 tutorials and 1,166 questions, 24 of them new |
| `dev/library-test.js` | Not changed. It reads the generated data, and 248 checks pass (236 before the course) |
| `dev/analytics-test.js`, `shared/js/analytics.js`, `analytics/index.html` | `migration` added to the list of tutorials (alphabetical, after `kubernetes`). The list in `shared/js/analytics.js` decides which folder counts as a tutorial, so the course sends no event without it. 292 checks pass (284 before the course) |
| `docs/ANALYTICS.md` | The count of courses (29 became 30) |
| `dev/requirements.txt` | A comment line with what `migration/verify` needs |

`shared/js/util.js` was not touched: the code on the screens is Python, SQL and YAML, and the code colouring already has a rule for each.

## Choices worth knowing

- **Coach Wren** is set in `migration/js/config.js` and drawn by `migration/js/coach-wren.js`. The accent colour of the course is `#A16207`.
- **The engine is in the process.** DuckDB, PyYAML and tzdata run inside the Python programs that record and check, so the course needs no server, no Docker and no network after the install. Nothing else on the machine is read or changed.
- **The old system is a program.** `migration/verify/project/legacy.py` writes the files of BrewDesk from fixed rules, with 256 planted problems of 15 kinds, and a `truth.json` that is the answer key. The same program writes the change feed (`changes.dat`) and the first export that a full disk cut off. `drift.py` makes the four changed exports from the files that BrewDesk wrote. The verifier runs both again and reads the files in plain Python.
- **Nothing is timed.** The recording holds counts, rows, keys and printed lines. The transfer lab is arithmetic, and it is tagged From documentation. The recapture compares the whole recording and allows one difference, the date.
- **The programs on the screens are the programs that ran.** Every code screen that shows a project file is compared with the file in `migration/verify/project`, and the solution of the coding round is a piece of `challenge.py`.
- **A second implementation works the numbers out again.** `migration/verify/verify_migration.py` rebuilds the load, the four checks, the nine bad targets, the bucket diff, the catch-up and the drift test in plain Python from the files of BrewDesk, with no code of the programs. `migrate.py` must give the same tables and the same ledger, row for row. It also runs the code of nine bug hunts as the lesson shows it, and runs the solution of the coding round on 300 random tables. 1,814 checks pass with `--recapture`.
- **The checks are tested on bad copies.** 1,544 controls change one value of the recording at a time (a cell, a count, a text, a row more or less, a key removed), and each change must be found.
- **The labs have their own browser test.** `migration/verify/e2e_labs.js` reads the recording as plain data and shares no code with `migration/js/widgets.js`. It clicks every chip of the 9 labs and compares the numbers, labels, colours, bars and cells (1,131 checks pass). It was tried on 5 deliberate breaks of the widget code, and each break was found. It found four real defects in the widgets before it was finished: literal backticks in three labels, "1 seconds", "2 GB" for 1.55 GB, and a count described in the wrong words.
- **A lesson that quotes a number reads it from the recording.** `G.expect` in `migration/js/helpers.js` stops the lint when a fact that a lesson relies on has moved.
- **The paths differ on purpose.** 96 screens are for everyone, 50 are for Senior and 1 is extra, so the Everything path is only slightly longer than the Senior path (334 frames against 330, and 208 minutes against 207).
- **The number format of the course** (`G.n` in `migration/js/helpers.js`) never forces two decimals, and a recorded order number is written without a thousands comma in the labs, so that it cannot be confused with the decimal comma that the course teaches.
- **A recorded text starts with its command.** `G.plain` in `migration/js/helpers.js` draws a line that starts with `python` as a command and every other line as output. A terminal replay wraps long lines, because some recorded lines are longer than the page is wide.
- **The generic `dev/e2e.js` does not drive the labs.** `e2e:migration` runs it first and then `migration/verify/e2e_labs.js`.
- **The check needs its own environment**: `python3 -m venv migration-env && migration-env/bin/pip install -r migration/verify/requirements.txt`. A check whose tool is missing says so and stops. The folder `migration-env` is ignored by git.
- **The group still holds a promise.** System design stays in the plan, and turns into a ready card in the same group when it ships.
