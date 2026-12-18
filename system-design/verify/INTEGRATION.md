# Integration notes

These changes were applied to the live line in the same push as the course, so nothing here is left to paste. The list says what was touched, so a later change can find it. Numbers come from `node dev/stats.js system-design`, the smoke walks and `sd-env/bin/python system-design/verify/verify_system_design.py --recapture`.

## What was touched outside `system-design/`

| File | Change |
| --- | --- |
| `index.html` | A ready card for this course in the group **Design and quality**, after Data migration and reconciliation (junior about 2 hours, senior about 4 hours: 126 and 249 minutes by `dev/stats.js`, and the same figures as the welcome screen), the box in the plan (system design is ready, and Hadoop, Terraform and Oracle stay planned), and the meta description |
| `README.md` | A table row after the data migration row, the planned row (Hadoop, Terraform, Oracle), the layout block, the check line and a paragraph about what the check needs, a bullet in the honest notes, the coach sentence ("Dara teaches system design"), the line for `npm run tables`, and the count of courses in the analytics lines (30 became 31) |
| `package.json` | `system-design` added to the `lint` script, and the scripts `lint:system-design`, `smoke:system-design`, `e2e:system-design` (the generic test and `system-design/verify/e2e_labs.js`), `stats:system-design` and `verify:system-design` (which uses `sd-env`), and the script `tables` for all tutorials |
| `paths/paths.js` | The course is a step in three learning paths: Streaming and change data capture (senior, after Data ingestion), Lakehouse engineer on Spark and Databricks (senior, after Data quality and governance) and Foundations in a few weeks (junior, after Airflow) |
| `dev/build-library.js` output | `shared/data/library.js` and `drill/data/system-design.js` were generated again: 31 tutorials and 1,195 questions, 29 of them new |
| `dev/library-test.js` | Not changed. It reads the generated data, and 257 checks pass (248 before the course) |
| `dev/analytics-test.js`, `shared/js/analytics.js`, `analytics/index.html` | `system-design` added to the list of tutorials (alphabetical, after `sql`). The list in `shared/js/analytics.js` decides which folder counts as a tutorial, so the course sends no event without it. `node dev/analytics-test.js` runs 8 checks for each tutorial and passes 300 checks (292 before the course). |
| `docs/ANALYTICS.md` | The count of courses (30 became 31) |
| `dev/requirements.txt` | A comment line with what `system-design/verify` needs |
| `shared/css/app.css` | A rule of 5 lines (with a comment) for screens 981 pixels wide or wider: in a table a word keeps its width and the column grows, and a header may wrap at a space. It changes every tutorial, so the numbers are in the next section |
| `dev/table-fit.js` | New. Measures every table, row list and lab of a tutorial in a browser at 1440, 1366 and 1100 pixels, and fails when a word of ordinary text is split in the middle. `npm run tables` runs it for every tutorial |

## The change to `shared/css/app.css`

A table cell on a wide screen could break a word anywhere. The disaster recovery table of this course printed `Lowe` and `st`, and the tables of nine other tutorials did the same. The new rule applies to screens 981 pixels wide or wider, which is the two-column layout. A phone is unchanged, because a cell that may break anywhere is what makes a table fit a narrow page.

The selectors name the element (`table.tbl td`, `table.tbl th`), because 17 tutorial stylesheets carry an older rule of the same weight (`.tbl td{overflow-wrap:anywhere}`) that loads later and would win. `code` keeps `overflow-wrap:anywhere`. A version that kept the names of code whole as well made some tables of identifiers far wider than their box (the table `m3-planes` of the Azure tutorial was 1,339 pixels wide in a box of 920 at 1366 pixels), so it was not used.

`node dev/table-fit.js --all` measured the whole library (31 tutorials, 2,404 frames at each width) on the commit before the rule and on the tree with it:

| Width | Words split, before | after | Names of code split, before | after | Tables wider than their box, before | after |
| --- | --- | --- | --- | --- | --- | --- |
| 1440 pixels | 23 | 0 | 117 | 112 | 60 | 47 |
| 1366 pixels | 30 | 0 | 160 | 141 | 83 | 59 |
| 1100 pixels | 142 | 0 | 338 | 285 | 323 | 192 |

The 23 split words at 1440 pixels were in 10 tutorials: fabric 6, system design 6, git 2, kubernetes 2, sql 2, and one each in java, modeling, mongodb, postgresql and quality. Everything that is still split is a name of code, a hash, a long number or a line of JSON. At 1440 pixels the count of split names went up in five tutorials (dbt 3, Python 2, and AWS, Databricks and Java 1 each) and down in five (fabric 6, sql 3, postgresql 2, and quality and system design 1 each). No frame of any tutorial makes the page scroll sideways at the three widths. A table that is still wider than its box scrolls inside it. The check also fails when the old rule is put back: `node dev/table-fit.js fabric --width 1440 --css "@media (min-width:981px){table.tbl td,table.tbl th{overflow-wrap:anywhere}table.tbl th{white-space:nowrap}}"` finds 6 split words.

`shared/js/util.js` was not touched: the code on the screens is Python and SQL, and the code colouring already has a rule for each.

## The second coding round

The lesson is three screens in mission 4, after the decision about exactly once: the prompt (`m4-ch`), the run of the checker on a consumer that writes with `INSERT OR REPLACE` into a table with no key (`m4-ch-run`) and a table of seven other consumers (`m4-ch-cmp`). All three are for Senior. You write `consume(log, db, broker)` in `my_consumer.py` and run `python system-design/verify/check_round.py my_consumer.py` on your own machine. The files:

- `verify/round/` holds the checker. `runner.py` runs a consumer in its own process (`python -I -X utf8`) once with no crash and once for each call that it makes (every `db.execute` and every `broker.commit` is a crash point), and starts it again after each crash with the database and the offset as the crash left them. A dead process makes no call, so a consumer that catches its own crash is still stopped. `roundlib.py` holds the two logs (the clean one and the one with a producer retry, the same as `semantics.py`), the judge and the report. The folder also holds the solution, the starter and the seven wrong consumers (`wrong/`).
- The checker gives three verdicts: the clean log, the log with a retry, and a restart after the run, which must read no message and change no row. A consumer can write the right table and still fail the third check, and two of the seven do.
- `verify/capture_round.py` writes `js/round.js` (nine files and their diffs, the two logs, the calls and the three verdicts of 8 consumers, and the lines of the checker). `verify/check_round.py` is the checker for a learner and needs only Python 3.
- `verify/verify_round.py` is the independent check, and `verify_system_design.py` runs it as part of stage 17 (885 checks and 53 controls). A second model of the consumers, with no SQLite and no runner, takes every consumer through every crash, and the runner must agree on every run. The model also agrees with the lab of the course (`semantics.py` on DuckDB) on 205 crash points.
- The lines of the solution, the starter and the wrong consumers are 76 characters or shorter, because the code panel shows 85 characters at 1366 pixels. The terminal shows 92 columns at that width, so the checker wraps its messages at 88.
- The check was tried on 34 deliberate breaks (the runner, the judge, the logs, the files, the recorded text, the command and the recorder). The first try missed one: a change to the class of the crash that a consumer could catch, which changed nothing because a dead process makes no call. A consumer that retries a failed write in a loop only survives a crash that it can catch, so that consumer is now a control, and the second try found all 34.

## Choices worth knowing

- **Coach Dara** is set in `system-design/js/config.js` and drawn by `system-design/js/coach-dara.js`. The accent colour of the course is `#7C2D12`.
- **The engine is in the process.** DuckDB and fastavro run inside the Python programs that record and check, so the course needs no server, no Docker and no network after the install. Nothing else on the machine is read or changed.
- **The events are a program.** `system-design/verify/project/events.py` (seed 20260301) writes 30 days of events of the Brewline app: 596,545 events, 108,000 sessions, 39,591 users and 14,031 orders. The other eleven programs read those events. The verifier makes them again with the same generator, and reads them in plain Python.
- **"Today" is a day made by the same rules at 30 times the sessions of one sample day.** The steps of the scale ladder (50 times today for year 3 and 5,000 times for global) are assumptions of the course, and every screen that uses them says so.
- **Nothing is timed.** The recording holds counts, bytes and rows. The queue replay is arithmetic on a made-up day and a speed that you pick, and the cost lab multiplies the recorded bytes by example prices. The recapture compares the whole recording and allows one difference, the date.
- **The programs on the screens are the programs that ran.** Every code screen that shows a project file is compared with the file in `system-design/verify/project`. The solutions of the two coding rounds live in the lessons, and the verifier runs them.
- **A second implementation works the numbers out again.** `system-design/verify/verify_system_design.py` makes the events again and works out the counts, the busiest second, minute and hour, the ladder (with exact fractions), the queue of every consumer, the 164 crash schedules, the windows of every strategy, the layouts, the sorted file, the skew, the backfill, the feature and the volume and store alerts in plain Python, with no code of the programs. It also runs the code of the seven bug hunts as the lessons show it, runs the solution of the first coding round (`size_it`) on 400 random calls, runs the second one (the consumer) through `verify_round.py`, and scans every lesson for a number that nothing backs. 6,323 checks pass with `--recapture` (6,317 without), and 943 of them belong to the consumer round.
- **The checks are tested on bad copies.** 336 controls change one value of the recording at a time (a cell, a count, a text, a row more or less), and each change must be found. The consumer round has 53 more of its own, listed in the section about the second coding round.
- **The labs have their own browser test.** `system-design/verify/e2e_labs.js` reads the recording as plain data and shares no code with `system-design/js/widgets.js`. It clicks every state of the 7 labs and compares the numbers, labels, colours, bars and cells (4,840 checks pass). It was tried on 11 deliberate breaks of the widget code, and each break was found. It found a real defect in the widgets before it was finished: the cost lab printed the price of a consumer as "$0.1 an hour".
- **A lesson that quotes a number reads it from the recording.** `G.expect` in `system-design/js/helpers.js` stops the lint when a fact that a lesson relies on has moved.
- **The paths differ on purpose.** 98 screens are for everyone, 85 are for Senior and 8 are extra: 228 frames for Junior, 400 for Senior and 445 for Everything, which is 126, 249 and 269 minutes.
- **The generic `dev/e2e.js` does not drive the labs.** `e2e:system-design` runs it first and then `system-design/verify/e2e_labs.js`.
- **The check needs its own environment**: `python3 -m venv sd-env && sd-env/bin/pip install -r system-design/verify/requirements.txt`. A check whose tool is missing says so and stops. The folder `sd-env` is ignored by git.
- **The plan still holds three tutorials.** Hadoop, Terraform and Oracle stay planned.
