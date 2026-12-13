# Data migration and reconciliation for data engineers

A guided, press-Next course on moving the data of a legacy system into a cloud warehouse and proving that nothing was lost: reading an old extract (its control file, its encoding, local time, decimal commas and padded text), a mapping that the owners sign, a load that a rerun cannot double, four reconciliation checks and the faults that the cheap ones miss, a change feed that arrives late, twice and out of order, a cutover with a way back, an export that changes without warning, and the choice between a managed service and your own code. Every lesson follows one coffee retailer, **Brewline**, which bought a chain of nine cafes called **Kaffeehaus Nord**, and one coach, **Wren**.

Open **`index.html`** in a browser. No install, no account.

## What is recorded, and what is a stand-in

Every screen that teaches a fact carries one of two tags.

| Tag | What it means |
| --- | --- |
| **Recorded** | Real output written by `migration/verify/capture_migration.py` on one Linux machine: **DuckDB 2.0.1**, **PyYAML 6.0.4** and **tzdata 2025.3** on **Python 3.13.18**. The code on the screens is the code that ran, against made-up BrewDesk files |
| **From documentation** | Everything that was not run: AWS Database Migration Service, Azure Database Migration Service, Google Datastream, Fivetran, Airbyte, Qlik Replicate, Oracle GoldenGate, Debezium, data-diff, a real legacy database, a real cloud warehouse, a real network transfer, and the decisions. These screens say so |

The stand-ins and limits, said again where they matter:

- **BrewDesk is a set of text files, and DuckDB is the only engine.** `legacy.py` writes the files of the old order system from fixed rules: pipe-delimited text in ISO-8859-1 with a control file, times in Berlin time with no offset, dates written day first, amounts with a decimal comma and codes padded with blanks. The warehouse is a DuckDB database. No Oracle, SQL Server or mainframe took part, and nothing crossed a network.
- **The data is made up.** 300 customers, 3,011 order rows and 8,125 order lines over three months (September to November 2025). 256 problems of 15 kinds were put in by fixed rules, and the list of them is kept as the answer key. Every number in a lesson is a number that a program printed on these files. They do not say how common these problems are in a real company.
- **The faults that the checks are tested against are my choice.** `faults.py` makes nine bad copies of the warehouse. Each one loads without an error and has one fault. Six are wrong rules in the mapping (an amount whose thousands dot was not handled, a date read month first when the day is not above 12, a store code that was not trimmed, an empty email kept as text, a refunded order mapped to cancelled, and local time stored as UTC), and three are damages to a finished load (a lost batch, a batch loaded twice, and the totals of two orders swapped). The counts that the lessons give (the counts see 2 of 9, the totals 7, the groups 7, a hash that reuses the mapping 3 and a hash from the files 9) belong to these nine faults. They are not the share of faults that a real migration has.
- **The change feed is written by BrewDesk.** 305 rows for 293 events, 150 of them out of order and 12 of them sent twice. A real project captures changes from a log, from triggers, from a timestamp or from a comparison of snapshots. The lesson on the four ways is from documentation, and the snapshot comparison is the bucket diff of mission 3, which ran.
- **Nothing is timed.** The recording holds counts, rows and printed lines, and no number of seconds. The transfer lab does arithmetic on a size and a speed that you choose. It is tagged From documentation, and it does not say how fast any network or tool is.
- **The limits are choices of this project.** A batch of 500 orders and a limit of 5% rejected rows in a batch are decisions for Brewline, and not standards.
- **A terminal replay is built from recorded values.** Every output line came from the recording, and every command is `python` and a file of the project.

## Pick a path

| Path | Frames | Time | For |
| --- | --- | --- | --- |
| **Junior** | 197 | about 2 hours | Starting out, or interviewing for a junior data engineer role: read a file with the right encoding, convert dates and amounts, count rows before and after, and keep a table of the rows that were left out |
| **Senior** | 330 | about 3.5 hours | Everything in Junior, plus a signed mapping, a load that a rerun cannot double, four reconciliation checks and the faults that the cheap ones miss, a change feed that arrives out of order, and a cutover plan with a way back |
| **Everything** | 334 | about 3.5 hours | Adds the finer points: the hour that happened twice, a check that reuses the mapping and cannot fail, a hash comparison that pulls only what differs, and what a second run of a catch-up does |

Times are estimates from reading and speaking each step, and they include saying the interview answers out loud. They are rounded to the half hour, as the course shows them: the sum of the missions below and the start is 118 minutes for Junior, 207 for Senior and 208 for Everything. Switch paths at any time from the **Map** button.

## The missions

| # | Mission | Junior | Senior | Everything |
| --- | --- | --- | --- | --- |
| 1 | **Read the old system.** The control file, an extract check that shares no parser with the load, and the ways that a default reader loses rows, dates and amounts without an error | 17 min | 26 min | 26 min |
| 2 | **Map and load.** A mapping that the owners sign, one transaction for each batch, a ledger that accounts for every row, and three ways to restart after a failure | 21 min | 36 min | 36 min |
| 3 | **Prove the copy.** Four checks, a source side that shares no code with the load, nine faults and the checks that see them, a hash comparison that pulls only what differs, and false alarms | 12 min | 30 min | 31 min |
| 4 | **Catch up and switch.** A change feed that arrives late, twice and out of order, a catch-up that a rerun cannot break, a dual run, and a plan with a way back | 16 min | 31 min | 31 min |
| 5 | **Run the project.** An export that changes without warning, three gates, a managed service or your own code, the time of a transfer, and data that stays safe | 15 min | 27 min | 27 min |
| 6 | **Boss round.** Two incident drills, a decision, a coding round, a mock interview and a one-page review | 31 min | 50 min | 50 min |

Mission 0 is the start: pick a path and see the whole picture (6 minutes for Junior and 7 for the others).

## Where the topics come from

I did not read job postings for this course. The only evidence from postings is in the README of the data quality course: of 7 senior data engineer postings that I read through a job search tool, 5 asked for data quality, validation and reconciliation. 7 postings are a sample and not the market, I did not keep their links, and none of them was about migration alone. Treat that as direction and not as a count.

The 24 interview questions come from the usual topics of the field: how to know that an extract is complete, the ways a file load loses rows without an error, text and local time from an old system, writing the rules down so that the business can sign them, proving that no row was lost, a job that fails halfway, two rows with one key, the types of Oracle and SQL Server, what to check after a migration, why equal counts do not prove it, a check that can fail, comparing two very large tables, thousands of false differences, a change feed that arrives out of order, the plan of a cutover, deletes, the way back, what a dual run compares, an export that changes without warning, a managed service against your own code, moving the SQL and the reports, an estimate of the duration, and keeping the data safe. I did not check them against a list of real interview questions.

## What you work through

- **Follow Brewline.** BrewDesk wrote 3,011 order rows, 8,125 order lines and 300 customers as text in ISO-8859-1, with a decimal comma and 256 planted problems of 15 kinds.
  - **Read it first.** A control file says the rows of each file and a sum for the customers and for the orders, and a cut export with 2,991 of 3,011 rows is refused with exit code 2. A reader that skips bad lines turned 3,011 rows into 2,510 and said nothing. The hour of 26 October 2025 that happened twice holds 6 orders, and DuckDB and Python each get 3 of them wrong.
  - **Map and load.** One mapping of 78 lines, and a program that writes the 54 lines of SQL for the orders from it. The 3,011 order rows are 2,924 loaded, 11 duplicates, 60 filtered and 16 rejected, and the 8,125 lines are 7,887 loaded, 160 filtered and 78 rejected. The sum of the totals is 1,369,193.90 on both sides. A rerun after a failure that appends gives 4,872 orders for 2,924 and 600 customers for 300. A rerun that replaces or resumes gives 2,924 and 300.
  - **Prove it.** Four checks (counts, totals, groups and a hash of every row) against nine faults: the counts see 2, the totals 7, the groups 7, a hash that reuses the mapping 3 and a hash from the files 9. Two swapped totals are seen only by the hashes. A bucket diff finds 1, 3, 12 and 120 changed orders with 10, 26, 82 and 410 queries and pulls 18, 66, 274 and 2,748 of 5,848 rows. A total written through a float makes 2,556 of 2,924 rows look different, and the same canonical form on both sides makes none.
  - **Catch up and switch.** A naive apply of the change feed ends with 16 differences. A catch-up in three rounds leaves 180, then 100, then 0 orders different from BrewDesk, and the same feed in the order 3, 1, 2 leaves 16 wrong without a watermark and none with one. A dual run that cuts the day in UTC differs on 6 of 7 days, and in Berlin time on none.
  - **Operate.** Four changes of the export (a new column, a renamed column, a decimal point and a new time format) and the gate that stops each one. A new time format passes the extract check, and the load rejects 99.3% of the orders in its worst batch, so the limit of 5% stops it at batch 1.
  - **The boss round.** A sign-off that is green while 79 of 92 days differ, and a reconciliation that says no difference while orders do not add up.
- **7 animated diagrams.** The whole picture, the files and the extract check, the load with its ledger, the four checks, the change feed, the cutover plan in seven steps, and three gates between a change in the export and the warehouse.
- **9 labs.** What a default reader does to a file (7 kinds of file, 18 ways to read it), what happens to the rows of each table and batch (loaded, an older copy of the same key, left behind by a decision, or rejected with a reason), three ways to restart after a failure, which check sees which of nine faults, how many queries a bucket diff needs, a catch-up with and without a watermark, which day is a day, four changes of the export and the gate that stops each one, and how long a copy takes (36 combinations of size, link speed and the share of the line that you really get).
- **14 terminal replays, 8 code walkthroughs and 9 comparison tables.** The commands with their real output, and the files `migrate.py`, `mapping.yaml`, `reconcile.py` and `cutover.py`, with the SQL that the mapping writes.
- **9 quizzes, 11 bug hunts, 5 ordering games, 6 decisions with a recommended answer and 5 incident drills.** Each drill has a first-move choice, a triage checklist, a way to tell the story and prevention steps.
- **24 interview questions,** each with a timer, a 60-second model answer, a key-point checklist, likely follow-ups and the mistake people make most often. The boss round plays 18 of them in a mock interview, and one coding round: write `diff_tables` for two tables of 11 and 12 rows that differ in seven places (a missing key, an extra key, a repeated key and changes). A checker runs it with nine checks, and four wrong solutions each fail one of them.

## How it was checked

| Check | Result |
| --- | --- |
| Content lint (ids, tiers, code line ranges, diagram references, answer length, writing rules, the source tag on every screen, and the main numbers that the lessons quote against the recording) | Clean. 7 chapters, 147 screens: 96 for everyone, 50 for Senior, 1 extra. 50 screens are tagged Recorded and 15 From documentation. Quizzes, games, bug hunts and interview questions carry no tag |
| Every frame walked in Chromium (`dev/smoke.js`), with console, network, text size, overflow and markup checks | No errors on any path at 1440 by 900. Walked 197 frames on the Junior path, 330 on the Senior path and 334 on the Everything path |
| The same walk at phone width (390 by 844), Junior and Everything paths | 197 and 334 frames, no horizontal overflow, no errors, no failed requests. The walk also lists text below its size thresholds at this width, all of it at about 15 pixels or less: step counters, chips, table cells, the Copy button, inline code and the labels of the diagrams (a diagram keeps its drawing width and scrolls sideways inside its box, and its labels are about 10.5 to 13.6 pixels). Body text is not on the list, and the walk exits with 1 because of the list |
| Interaction test (`node dev/e2e.js migration`): every quiz, bug hunt, ordering game, decision, incident, interview question, coding problem and boss question, plus keys, text size, Map, paths, saving and reset | 551 checks passed, 0 failed |
| The 9 labs driven in the browser (`migration/verify/e2e_labs.js`): every chip of every lab, compared with the recording read as data | 1,131 checks passed: the big numbers and their colours, every bar and its width, every table cell, the kind and the key phrases of each explanation, the notes and pills, the coach bubble, and no raw markup, `undefined` or `NaN`. The transfer lab's 36 combinations are compared with values worked out by hand for some of them. The driver was also tried on 5 deliberate breaks of the widget code (a colour limit, a column of the day lab, the total of a ledger bar, a threshold of the matrix and a sentence of the drift lab), and each break was found |
| Recorded output (`migration/verify/capture_migration.py`) | 10 files, 32 texts, 25 tables, 11 sets of counts and a header of 6 fields (the versions, a note and the date). The recorder takes about 19 seconds |
| The files, the code screens and the commands (`migration/verify/verify_migration.py`, sections 1 and 2) | The 10 recorded files are the files on disk (11 checks). Each of the 10 code screens that show a project file shows a piece of it exactly, and the solution of the coding round is a piece of `challenge.py`. All 81 commands of the replays are `python` and a file of the project. The Python files go through the Python parser, the mapping through PyYAML, and the SQL snippets of the lessons and the expressions of the mapping through DuckDB (52 checks). Parsing checks syntax and nothing else |
| The load, worked out again | BrewDesk writes its files again. A plain Python reader (csv, Decimal, zoneinfo) loads the same files from the rules of the mapping, and `migrate.py` must give the same tables and the same ledger, row for row (30 checks of the numbers of missions 1 and 2, and 8 of the program against this model) |
| The checks, the change feed and the drift, worked out again | The four checks and the nine bad targets, the matrix of what each check sees, the bucket diff, the false alarms and the restarts are worked out again (mission 3). The change feed is applied again with dictionaries: the naive way, three rounds with a watermark, the order 3, 1, 2, the same without the watermark, and the dual run (mission 4). The four changed extracts are made again and the extract check and the load are worked out again (mission 5) |
| Bug hunts run (19 checks) | Nine of the eleven hunts run the code that the lesson calls wrong on the files of BrewDesk, and then its fix, and the numbers of the lesson must come out. The other two (`m2-bug-append`, `m3-bug-reuse`) call functions that the lessons do not show. They are parsed, and what they claim is checked through the numbers of the recording |
| The coding round, run (14 checks) | The solution on the screen is run on 300 random tables and compared with an answer in plain Python, and a second run must change nothing. The four wrong solutions (blind to NULL, no duplicates, one direction, first column only) are each caught on some table and fail the checker of the course |
| Numbers typed by hand (29 checks) | The transfer arithmetic, a few facts about DuckDB (`7 / 2` is 3.5, `0.1 + 0.2` is not 0.3, `'135,30'` cannot be cast to a decimal) and a scan of every lesson text for a number that the recording does not hold |
| The recording against the verifier, and the controls | Five programs are run again and their replays compared (10 checks in all for the recording). Then 1,544 deliberately changed inputs, one value of the recording at a time (a cell, a count, a text, a row more or less, a key removed), and each one is found. After the controls the recording is as it was |
| Recapture (`verify_migration.py --recapture`) | The whole recording is made again on this machine and compared with `js/real.js`: files, texts, tables, counts and header, with the date as the only allowed difference. 0 differ (5 checks: files, texts, tables, counts and header) |
| Fresh install | The verifier was run with `--recapture` in a virtual environment that was built from `requirements.txt` and nothing else (duckdb 2.0.1, PyYAML 6.0.4, tzdata 2025.3). 1,814 checks passed, 0 failed (bug hunts 19, code screens 10, coding round 14, commands 81, controls 1,544, files 11, hand-typed numbers 29, lint 1, program against model 8, recapture 5, recording 10, syntax 52, worked out again 30) |
| Diagram text (`node dev/diagram-fit.js migration`, `node dev/step-numbers.js migration`) | Every label of the 7 diagrams fits its box, and no box leaves the drawing. The 7 numbered steps carry the number of their arrow |

### What was not checked

- **AWS Database Migration Service, Azure Database Migration Service, Google Datastream, Fivetran, Airbyte, Qlik Replicate, Oracle GoldenGate, Debezium and data-diff did not run.** Anything that the lessons say about them is tagged From documentation. A change feed of BrewDesk looks like the output of a log reader, and nothing here shows that a tool writes it that way.
- **No real legacy database and no real cloud warehouse.** The old system is a set of files and the warehouse is DuckDB. What the lessons say about Oracle, SQL Server and MySQL types is from documentation and was not run.
- **One engine, one version for each library.** Another version may print other error texts. The text of a DuckDB error in a lesson is the text of 2.0.1.
- **No timings and no network.** Nothing here says how fast a load, a check or a transfer is. The transfer lab is arithmetic with assumptions that are printed on the screen.
- **The size of the data.** 3,011 orders show a fault. They do not show how a catch-up, a hash comparison or a ledger behaves at 3 billion rows. The decision on which checks run every night on a table of that size is an argument, and not a measurement.
- **Two of the eleven bug hunt snippets were not run.** They are parsed, and the numbers that they quote are worked out by the other checks.
- **Legal questions.** Nothing here says what a law requires. The lesson on keeping the data safe says to ask the people who decide, and says that it gives no legal advice.
- **Only the screens listed under "Screens looked at" were reviewed by eye.** Every other screen was checked by the tests above and was not looked at.

### Re-check before you rely on it

| Claim | Where it comes from | Link |
| --- | --- | --- |
| An Oracle `DATE` holds a time of day, a plain `NUMBER` has no scale, and Oracle treats an empty string as NULL. SQL Server rounds a `DATETIME` to about 3 milliseconds, and `MONEY` has four decimals. MySQL can hold a zero date | **From my memory of their documentation, not looked up and not run.** The float example (`0.1 + 0.2`) was run in DuckDB by the verifier | none |
| The four ways to capture changes (log, trigger, timestamp, snapshot), and which tool works in which way | **From my memory of the documentation of each tool, not looked up and not run.** The snapshot comparison is the bucket diff of mission 3, which ran | none |
| What AWS Database Migration Service, Azure Database Migration Service, Datastream, Fivetran, Airbyte, Qlik Replicate, Oracle GoldenGate and Debezium do, which sources they support, and what their validation features compare | **From my memory, not looked up and not run.** The lesson says to read the current documentation of the tool that you consider, because the lists change | none |
| SQL Server divides two integers as integers and ignores case in a default comparison, and the converters of the cloud vendors (SnowConvert, the SQL translation of BigQuery) rewrite syntax and not meaning | **From my memory, not looked up and not run.** The `7 / 2` of DuckDB was run | none |
| The shape of a cutover: a freeze, a catch-up, a dual run with an exit rule, a switch, and the old system kept read-only as the way back | **Practice of the field, from my memory and not looked up.** The catch-up and the dual run ran on the feed of BrewDesk. The seven steps and the exit rule of seven days are the choices of a made-up project | none |
| The clocks of the European Union go back on the last Sunday of October | **From my memory, not looked up.** The date 26 October 2025 and the six orders of the repeated hour come from the tzdata 2025.3 of the machine (**recorded**) | none |
| The transfer lab: 10 million orders, 1 billion orders and 100 TB of files, links of 100 Mbit/s, 1 Gbit/s and 10 Gbit/s, and 50, 70 or 90% of the line | **Arithmetic with assumptions that the screen prints, not measured.** Only the size of an order with its lines (about 155 bytes of text) comes from the recorded extract. A real transfer depends on the network, the tool and the source | none |
| Offline transfer devices (Azure Data Box, Google Transfer Appliance) exist for very large copies | **From my memory, not looked up and not run** | none |
| Encrypt the extract, give the least access that works, mask what a test does not need, and delete on a date | **Practice of the field, from my memory and not looked up.** Not legal advice | none |
| The rules of the European Union and the role of a data protection officer | **From my memory, not looked up.** Not legal advice | none |

## Screens looked at

These are the only screens that were reviewed by eye, at 1440 by 900 unless it says otherwise:

- The welcome screen and all 7 diagrams: the whole picture, the files and the extract check, the load with its ledger, the four checks, the change feed, the cutover plan (the way back) and the three gates (a stop that needs a person).
- All 9 labs: the read lab (a reader that skips bad lines, and a decimal comma removed), the ledger lab (the orders in all batches, and batch 4), the restart lab (an append), the matrix lab (swapped totals), the bucket lab (120 changed orders), the catch-up lab (without the watermark), the day lab (the UTC day), the drift lab (the first screen, a decimal point and a new time format) and the transfer lab (the default).
- One terminal replay at its end state (the files that BrewDesk wrote) and one code walkthrough (`migrate.py`, the extract check).
- One comparison table (what BrewDesk writes and what the warehouse holds), a bug hunt, a quiz, a put-it-in-order game, an incident, an interview question, the recap of mission 5, "How this course works", and the first screen of the coding round.
- From the boss round: an incident drill, the scorecard of the mock interview and the one-page review.
- Five phone screens at 390 by 844: the welcome screen, the table above, the matrix lab, the catch-up lab and the drift lab.
- Coach Wren, who is in every one of those screens.

Looking found faults that the tests could not see, and all of them are fixed:

- **A coach text that ran out of its column.** The welcome text faded out at its last line, so it was cut from 74 to 48 words. A text that is long enough to run past the column still fades in a few other screens, as in the other courses, and the column scrolls.
- **A count that the label did not explain.** The drift lab showed "rows missing" next to a number that was measured against a warehouse that you do not have in a real project. The label and the note now say what the number is measured against, and that it is the answer key of this experiment.
- **Order numbers with a thousands comma in a lesson about the decimal comma.** The ledger lab wrote "101,501 to 102,000". It now writes "101501 to 102000", as the lessons do.
- **A timestamp split over two lines.** In the first comparison table, `2025-08-31 22:00:00` broke after the year. The cell is reworded, and the value stays whole at 1440 pixels. At phone width the table scrolls sideways.
- **A claim about the control file that was wrong for one file of three.** Three screens and a diagram said that the control file gives "a sum for each file". `control.txt` gives a sum for the customers and for the orders, and only the rows for the order lines. This was found by reading the lessons against the recording, and the screens now say what the file holds.
- **A diagram title that pushed a button under the bar.** The title of the three gates wrapped to two lines and hid "Play all steps". It is shorter now.

The lab test found four more that no one had looked at yet: literal backticks in three big labels of the read lab, "1 seconds" in the transfer lab, "2 GB" for a size of 1.55 GB, and a count of rows that the drift lab described in the wrong words. All four are fixed.

One thing was seen and left as it is: a few lines of the code files are longer than the code pane, and the pane scrolls sideways, as it does in the other courses.

## Files

```
migration/
  index.html, css/migration.css   the page and its colours
  js/config.js                    the course settings: Coach Wren, the paths, the levels
  js/helpers.js                   reads the recording and stops with a message when a number is missing
  js/graphs.js                    7 diagram specs
  js/widgets.js                   the 9 labs
  js/coach-wren.js                the drawing of the coach
  js/content/                     one file per mission, 00 to 06
  js/real.js                      the recording: files, texts, tables and counts written by capture_migration.py
  verify/project/                 the Brewline programs that ran: legacy (BrewDesk and its files), migrate (with mapping.yaml), traps, reconcile, matrix (with faults), cutover, drift and challenge
  verify/qlib.py                  helpers of the recorder: running the programs and the writer of js/real.js
  verify/capture_migration.py     runs the programs and writes js/real.js
  verify/verify_migration.py      parses the files, loads again against an independent model, works the checks and the catch-up out again, runs the bug hunts and the coding round, runs the controls and, with --recapture, records again and compares
  verify/e2e_labs.js              drives the nine labs in Chromium
  verify/dump_migration.js        lists the code, the commands and the strings of the course for verify_migration.py
  verify/requirements.txt         what the machine needs
  verify/INTEGRATION.md           what the hub page, the root README and package.json needed
```

## Run the checks

```bash
python3 -m venv migration-env && migration-env/bin/pip install -r migration/verify/requirements.txt
migration-env/bin/python migration/verify/verify_migration.py                # parse the files, load again against a model, work the numbers out again, run the bug hunts and the coding round, run the controls
migration-env/bin/python migration/verify/verify_migration.py --recapture    # also record everything again and compare with js/real.js
migration-env/bin/python migration/verify/capture_migration.py               # write a new migration/js/real.js
node dev/lint-content.js migration && node dev/e2e.js migration              # lint and interaction test
node dev/smoke.js migration --path all                                       # walk every frame
node dev/diagram-fit.js migration                                            # does every diagram label fit its box
node migration/verify/e2e_labs.js                                            # the nine labs in a browser
```
