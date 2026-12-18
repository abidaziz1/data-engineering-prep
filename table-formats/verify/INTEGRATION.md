# Integration notes

These changes reach the live line in the same push as the course, so nothing here is left to paste. The list says what was touched, so a later change can find it. Numbers come from `node dev/stats.js table-formats`, the smoke walks and `otf-env/bin/python table-formats/verify/verify_tf.py --recapture`.

## What was touched outside `table-formats/`

| File | Change |
| --- | --- |
| `index.html` | A ready card for this course in the group **Lakehouse and warehouse**, after Snowflake and dbt together (junior about 3 hours, senior about 5.5 hours: 168 and 325 minutes by `dev/stats.js`, and the same figures as the welcome screen), the box in the plan (Iceberg and Delta Lake is ready, and Hadoop, Terraform and Oracle stay planned), and the meta description |
| `README.md` | A table row after the system design row, the coach sentence ("Theo teaches Iceberg and Delta Lake"), the layout block, the check line and a paragraph about what the check needs, a bullet in the honest notes, the line for `npm run tables`, and the count of courses in the analytics lines (31 became 32) |
| `package.json` | `table-formats` added to the `lint` script, and the scripts `lint:table-formats`, `smoke:table-formats`, `e2e:table-formats` (the generic test and `table-formats/verify/e2e_labs.js`), `stats:table-formats` and `verify:table-formats` (which uses `otf-env`) |
| `paths/paths.js` | The course is a step in three learning paths: Lakehouse engineer on Spark and Databricks (senior, after Databricks), Data engineer on AWS (junior, after AWS) and Data engineer on Azure and Fabric (junior, after Fabric) |
| `dev/build-library.js` output | `shared/data/library.js` and `drill/data/table-formats.js` were generated again: 32 tutorials and 1,231 questions, 35 of them new |
| `dev/library-test.js` | Not changed. It reads the generated data, and 266 checks pass (257 before the course) |
| `dev/analytics-test.js`, `shared/js/analytics.js`, `analytics/index.html` | `table-formats` added to the list of tutorials (alphabetical, after `system-design`). The list in `shared/js/analytics.js` decides which folder counts as a tutorial, so the course sends no event without it. `node dev/analytics-test.js` runs 8 checks for each tutorial and passes 308 checks (300 before the course) |
| `docs/ANALYTICS.md` | The count of courses (31 became 32) |
| `dev/requirements.txt` | A comment line with what `table-formats/verify` needs |
| `shared/css/app.css`, `dev/table-fit.js` | The fix of the label chip above a table. It changes seven tutorials, so the numbers are in the next section |

## The change to `shared/css/app.css`

A table has a label above it: a chip that says Recorded or From documentation, and the name of the table. On a screen 1100 pixels wide, a long table name squeezed the chip until it printed `RECORDE` and `D`. This was found by looking at a screen of this course, and the same defect was in six other tutorials.

The rule `.lchip` now has `flex:none;white-space:nowrap`, so the chip keeps its width and the name wraps. Nothing else in the stylesheet changed. `dev/table-fit.js` did not measure the label, so it had missed the defect. It now measures `.layer-h *` too, and reports a split word "in the label of a table".

| Tutorial | Frames with a split chip, before | after |
| --- | --- | --- |
| azure, docker, flink, gcp, kafka, spark and table-formats | 29 in all | 0 |

`node dev/table-fit.js --all` then measured the whole library (96 runs, 7,494 frames) and found no word of ordinary text split in any tutorial.

## Choices worth knowing

- **Coach Theo** is set in `table-formats/js/config.js` and drawn by `table-formats/js/coach-theo.js`. The accent colour of the course is `#0369A1`.
- **The libraries are in the process.** PyIceberg, delta-rs, DuckDB and fastavro run inside the Python programs that record and check, on a local folder, so the course needs no server, no Docker, no object store and no network after the install. Nothing else on the machine is read or changed. The Iceberg catalog is a SQLite file in the scratch folder of each run.
- **The orders are a program.** `table-formats/verify/project/shop.py` writes 350 orders (7 days of 50, from 12 stores and 25 customers) by fixed rules and with no random numbers. `lakes.py` builds the two tables that the other programs start from. The verifier checks the orders again and reads them in plain Python.
- **`lakes.py` ends the process by hand.** With delta-rs 1.7 and pyarrow 26 a process that has read a Delta table through the pyarrow dataset can wait for ever when it exits. So `lakes.py` registers an exit handler that flushes the output and calls `os._exit` with the right code. Ten of the programs import `lakes`, and a new program that reads a Delta table and does not end should do the same. The verifier never imports `lakes.py` itself.
- **`adopt.py` converts a copy.** Delta Lake converts a folder in place, so the program copies the plain folder first (`lake/as_delta`) and converts the copy. The Iceberg table registers the original files, which stay where they are. That is why deleting the plain folder breaks the Iceberg table.
- **The programs on the screens are the programs that ran.** Every code screen that shows a project file is compared with the file in `table-formats/verify/project`. The other 12 code screens show text that the recording holds: the file trees, the catalog row, the metadata file, a manifest list, a manifest and the commits of the Delta log.
- **A second implementation reads the files.** `table-formats/verify/verify_tf.py` runs every program again behind `tap.py`, which copies the folder after every printed line, and reads the copies with `lakeread.py` (json, sqlite3, fastavro and pyarrow), with no PyIceberg and no delta-rs. Each printed number must agree with the files as they were at that moment. It also runs the code of the seven bug hunts as the lessons show it, and scans every lesson for a number that nothing backs. 4,282 checks pass with `--recapture` (4,281 without).
- **The checks are tested on bad copies.** 532 controls change one value of the recording at a time (a cell, a count, a text, a row more or less), and each change must be found.
- **The labs have their own browser test.** `table-formats/verify/e2e_labs.js` reads the recording as plain data and shares no code with `table-formats/js/widgets.js`. It clicks every state of the 8 labs (78 states) and compares the numbers, labels, colours, file boxes and cells (942 checks pass). It was tried on 10 deliberate breaks of the widget code, and each break was found.
- **A lesson reads the recorded numbers from the recording.** `LAB.get` in `table-formats/js/helpers.js` stops the lint when a key is missing, and the scan for numbers typed by hand in `verify_tf.py` finds a number that nothing backs.
- **The paths differ on purpose.** 151 screens are for everyone, 79 are for Senior and 4 are Extra: 312 frames for Junior, 569 for Senior and 585 for Everything, which is 168, 325 and 330 minutes. The four Extra screens are the documentation screens on merge on read and deletion vectors, on column mapping, type changes and clustering, on isolation levels and the atomic step, and on Hudi and the bridges between formats. Before they were set to Extra, the Everything path had the same frames as the Senior path.
- **The generic `dev/e2e.js` does not drive the labs.** `e2e:table-formats` runs it first and then `table-formats/verify/e2e_labs.js`.
- **The check needs its own environment**: `python3 -m venv otf-env && otf-env/bin/pip install -r table-formats/verify/requirements.txt`. A check whose tool is missing says so and stops. The folder `otf-env` is ignored by git.
- **The plan still holds three tutorials.** Hadoop, Terraform and Oracle stay planned.
