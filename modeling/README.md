# Data modeling for data engineers

A guided, press-Next course on the part of data modeling that a data engineer is asked about and has to build: what one row means (the grain), a star with facts and dimensions, joins that make a total too high without an error, a dimension that keeps history, facts that change over time, a Data Vault next to a star, and tests that guard a model. Every lesson follows one coffee retailer, **Brewline**, and one coach, **Cleo**.

Open **`index.html`** in a browser. No install, no account.

## What is recorded, and what is a stand-in

Every screen that teaches a fact carries one of two tags.

| Tag | What it means |
| --- | --- |
| **Recorded** | Real output written by `modeling/verify/capture_modeling.py` on one Linux machine: **DuckDB 2.0.1** on **Python 3.13.18**. The code on the screens is the code that ran, against made-up Brewline data |
| **From documentation** | Everything that was not run: Snowflake, BigQuery, Redshift, dbt, a lakehouse table format, a real warehouse load, and the decisions. These screens say so |

The stand-ins and limits, said again where they matter:

- **DuckDB is the only engine.** It runs inside the Python process, with no server. Other engines take the same SQL with small changes (for example `QUALIFY`, `ASOF JOIN`, `MERGE` and the time zone functions differ), and the lessons do not claim that they print the same text. Anything about another engine is tagged From documentation.
- **The data is made up.** 2,000 orders and 5,000 order lines in 12 stores and three time zones, 12 products, 200 customers (190 of them ordered) and a log of tier changes, all built from fixed rules with no random numbers. Every number in a lesson is a number that DuckDB printed on this data. They do not say how large a real model is.
- **Nothing is timed.** The recording holds counts, keys, sums and printed lines. It never holds a number of seconds, so nothing here says how fast a model or a join is.
- **A star is not a law.** The lessons compare a star, a Data Vault and one big table on the same question. The comparison is recorded. The advice on when to choose each one is a decision and is tagged From documentation.
- **A terminal replay is built from recorded values.** Every output line came from the recording. A command is written as `python name.py`, and the date is masked.

## Pick a path

| Path | Frames | Time | For |
| --- | --- | --- | --- |
| **Junior** | 233 | about 2.5 hours | Starting out, or interviewing for a junior data engineer role: grain, a star, joins that do not lie, a type 2 dimension, a fact over time, and a few tests |
| **Senior** | 288 | about 3 hours | Everything in Junior, plus weights for a many-to-many join, accumulating snapshots, late days, Data Vault, and tests that cannot fail by accident |
| **Everything** | 303 | about 3.5 hours | Adds the finer points: stable keys, a late dimension record, and what a primary key does not enforce |

Times are estimates from reading and speaking each step, and they include saying the interview answers out loud. They are rounded to the half hour, as the course shows them: the sum of the missions below is 142 minutes for Junior, 180 for Senior and 193 for Everything. Switch paths at any time from the **Map** button.

## The missions

| # | Mission | Junior | Senior | Everything |
| --- | --- | --- | --- | --- |
| 1 | **Grain, facts and dimensions.** What one row means, what adds up, and a star that you can read | 22 min | 28 min | 28 min |
| 2 | **Joins that lie.** A fan-out, a chasm and a many-to-many join, and how to catch each one | 18 min | 24 min | 24 min |
| 3 | **Slowly changing dimensions.** Type 1, 2 and 3, the join with a date, late records and stable keys | 19 min | 20 min | 25 min |
| 4 | **Facts over time.** Transaction, periodic and accumulating facts, late records and the day in a time zone | 21 min | 29 min | 29 min |
| 5 | **Other styles, and testing a model.** A star, a Data Vault and one big table on one question, and twelve tests on five breaks | 28 min | 37 min | 40 min |
| 6 | **Boss round.** Two drills, a decision, a coding round, a mock interview and a one-page review | 29 min | 37 min | 42 min |

Mission 0 is the start: pick a path and see the whole picture.

## What job descriptions ask for, and where this course covers it

I read 7 senior data engineer postings through a job search tool while I planned the new tutorials. I did not keep their links, so you cannot check them from here, and 7 postings are a sample and not the market. They show **direction and not a count**.

| What the 7 postings ask for | Where | How it is covered |
| --- | --- | --- |
| SQL (7 of 7) | all | **Recorded**: every lesson runs SQL in DuckDB. The SQL course of this library teaches the language, and this course teaches what to build with it |
| Data modeling (5 of 7) | 1 to 5 | **Recorded**: grain, a star, fan-out and chasm joins, type 1 and type 2 dimensions, three kinds of fact table, a Data Vault and one big table, on the same Brewline orders |
| Data quality, validation and reconciliation (5 of 7) | 5, 6 | **Recorded**: twelve tests that run on five deliberate breaks of the model, and the test that cannot fail because it reads the table that it checks. Checks on live data and contracts between teams are not in this course |
| Snowflake, BigQuery, dbt or another named warehouse tool | none | **Not run.** The Snowflake and dbt courses of this library cover the tools. Here the screens that touch them say From documentation |
| Architecture trade-offs (3 of 7) | 1 to 6 | A **decision** at the end of each mission, with a recommended answer. From documentation |

The postings name modeling in general. They do not name Data Vault, accumulating snapshots or the weights of a many-to-many join, and these are on the senior path because modeling interviews ask about them. The 24 interview questions come from the usual modeling topics: grain, additive and non-additive measures, surrogate keys, fan-out, slowly changing dimensions, late data, Data Vault and tests. I did not check them against a list of real interview questions.

## What you work through

- **Follow Brewline.** A model that gets wrong numbers out of right data, one fault at a time. A count of 5,000 orders where the stores had 2,000, an average of averages that is off by 90 cents, 100 orders that vanish in an inner join, revenue of 20,093,450 cents where the orders are worth 6,697,450, sales and refunds that are both too high in one query, a promotion total above everything sold, 23 orders that count twice on the day a tier changed, keys that all move when one older record arrives, beans that are added up over a month, a nightly load that duplicates 62 orders, 210 orders on the wrong day in a time zone, and a test that cannot fail.
- **6 animated diagrams.** Source tables and a star, how a join repeats an amount, how a dimension keeps history, three ways to keep time in a fact table, how a Data Vault splits the data, and how tests guard a model.
- **3 labs.** Four grains of the same orders (what one row is, and which question you can no longer answer), three joins that make a total too high (the wrong total, the right total and the reason), and four ways to join the orders to a customer dimension with history (type 1, type 2, `BETWEEN` and a join with no date).
- **7 terminal replays, 10 code walkthroughs and 9 comparison tables.** The commands with their real output, and the files `grain.py`, `star.sql`, `fanout.sql`, `scd.sql`, `snapshots.sql`, `styles.sql` and `tests.sql` with a Python file for the harder ones.
- **17 quizzes, 15 bug hunts, 5 ordering games, 6 decisions with a recommended answer and 7 incident drills,** each drill with a first-move choice, a triage checklist, a way to tell the story and prevention steps.
- **24 interview questions,** each with a timer, a 60-second model answer, a key-point checklist, likely follow-ups and the mistake people make most often. The boss round plays 14 of them in a mock interview, and one coding round: build a type 2 dimension from a log of tier changes, then apply a batch of changes to it, and make it safe to run twice.

## How it was checked

| Check | Result |
| --- | --- |
| Content lint (ids, tiers, code line ranges, diagram references, answer length, writing rules, the source tag on every screen, and every number the lessons quote against the recording) | Clean. 7 chapters, 140 screens: 109 for everyone, 24 for Senior, 7 extra. 48 screens are tagged Recorded and 12 From documentation. Quizzes, games and interview questions carry no tag |
| Every frame walked in Chromium (`dev/smoke.js`), with console, network, text size, overflow and markup checks | No errors on any path. Walked 233 frames on the Junior path, 288 on the Senior path and 303 on the Everything path |
| The same walk at phone width (390 by 844), Senior path | 288 frames, no horizontal overflow, no errors, no failed requests. The walk also lists text below its size thresholds at this width, all of it at about 14 pixels or less: step counters, chips, the Copy button, diagram labels and inline code. Body text is not on the list, and the walk exits with 1 because of the list |
| Interaction test (`node dev/e2e.js modeling`): every quiz, bug hunt, ordering game, decision, incident, interview question, coding problem and boss question, plus keys, text size, Map, paths, saving and reset | 519 checks passed, 0 failed |
| The 3 labs driven in the browser (`modeling/verify/e2e_labs.js`): every chip of every lab, compared with values that `modeling/verify/model.js` works out | 139 checks passed: the big numbers and their colours, every bar and its width, every table cell, the rows marked as repeats, the kind and the key phrases of each explanation, and no raw markup |
| Recorded output (`modeling/verify/capture_modeling.py`) | 16 files, 9 texts, 14 tables and 8 sets of counts. The recorder takes about 3 seconds. It needs DuckDB and nothing else |
| The files, parsed (`modeling/verify/verify_modeling.py`) | The 16 recorded files are the files on disk. Every code screen that shows a project file shows it exactly, and the solution of the coding round is a piece of `challenge.py`. Every Python snippet of the lessons (14) goes through the Python parser, and every SQL snippet (43, with the bug hunts, their fixes and the project files) goes through the DuckDB parser. Parsing checks syntax and nothing else. All 7 commands are `python` and a file of the project |
| The coding round, run | The solution on the screen is run on the Brewline tables and compared with a dimension that plain Python worked out from the log. It builds 264 versions, applies a batch of changes to get 267, and a second run changes nothing. Four wrong solutions are all caught: one that never ends the old version, one that does not remove an exact repeat, one that makes a version for a change that keeps the tier, and one that inserts the new version as not current. The follow-up of the lesson is run too: two changes of one customer in one batch leave 2 current versions with close-and-insert, and a rebuild from the log leaves 3 versions and 1 current |
| Bug hunts run | All 15 hunts are run in DuckDB, each snippet next to its fix. The bad snippet must show the number that the lesson quotes, and the fix must not. Each test is also tried on the other snippet, which must refuse it. Seen: 5,000 lines for 2,000 orders, 20,093,450 cents against 6,697,450 after a join to the lines, sales 7,050,450 and refunds 787,050 where both are too high, a promotion total of 4,285,040 against 3,538,190, 2,023 orders for 2,000 on the day a version ends, 262 of 264 keys that moved with `row_number()`, 62 orders twice after a plain insert, and a product missing from the dimension that cost a quarter of the revenue |
| The birthday claim, run | A lesson says that a key made of the first 8 characters of an md5 will meet a second key by chance. A million such keys gave **141** pairs with the same key. The lesson says about 116, which is what chance gives for a million keys of 32 bits, and the check allows three standard deviations (84 to 148). A claim of 1,000 pairs is refused |
| Recapture (`verify_modeling.py --recapture`) | The whole recording is made again on this machine and compared with `js/real.js`: 51 items (16 files, 9 texts, 14 tables, 8 sets of counts and the 4 fields of the header), 0 differ. Nothing is timed, so only one thing is allowed to differ: the date |
| Lab data and every printed line (`modeling/verify/check_widgets.js` with `modeling/verify/model.js`) | 520 checks written in code that shares nothing with the course: the Brewline tables rebuilt from the rules of `source.sql` in plain JavaScript (the daylight saving rule is written out, and `Intl` is only a second opinion), md5 keys from the Node library, exact fractions for the weights of a promotion. Every count, every table and every printed line of the 7 replays must match. Facts the lessons rely on are checked too: the 23 orders that count twice are all on a day when a tier changed, and they add exactly 89,750 cents |
| Controls | 74 deliberately broken inputs, and each one is refused: 7 snippets with a syntax error (3 Python, 4 SQL), 30 bug hunt claims that are given the other snippet (the test for the failure must refuse the fix, and the test for the fix must refuse the bad snippet), a lesson that says 1,000 pairs, 4 wrong solutions of the coding round, 22 changes to the recording that the widget checker must refuse, 3 changes to the recording that the recapture comparison must refuse, and 7 changes to the widget code that the browser test must catch |
| Diagram text (`node dev/diagram-fit.js modeling`) | Every label of the 6 diagrams fits its box, and no box leaves the drawing |

### What was not checked

- **Snowflake, BigQuery, Redshift, dbt, a lakehouse table format and a real warehouse load did not run.** Anything that the lessons say about them is tagged From documentation.
- **One engine, one version.** DuckDB 2.0.1. Another version, or another engine, may print other error texts and other plan lines, and may not have the same functions.
- **No timings.** The recording counts rows and sums, and never seconds. Nothing here says how fast a join runs, and the cost of a wide table or of a type 2 dimension at scale is documentation.
- **The size of the data.** 2,000 orders show a fault, and they do not show how it behaves at a billion rows.
- **Only the screens listed under "Screens looked at" were reviewed by eye.** Every other screen was checked by the tests above and was not looked at.

### Re-check before you rely on it

| Claim | Where it comes from | Link |
| --- | --- | --- |
| Snowflake, BigQuery and Redshift accept primary key, unique and foreign key constraints and **do not enforce** them, and PostgreSQL does | DuckDB enforcing a key is **recorded**: the error text is in the recording. What the other engines do is **from my memory of their documentation, not looked up and not run** | none |
| PostgreSQL and Snowflake have sequences, and a sequence can leave gaps | **From my memory, not looked up and not run** | none |
| The names and the meaning of type 1, type 2 and type 3 dimensions, and of transaction, periodic snapshot and accumulating snapshot facts | The behavior of each one ran in DuckDB. The names and definitions are **from my memory of the Kimball method, not looked up** | none |
| Data Vault: hub, link, satellite and hash keys | The structure ran in DuckDB. The vocabulary and what the method says about it are **from my memory of the published method, not looked up** | none |
| `ASOF JOIN`, `MERGE` and `FILTER`, and how other engines write the same thing | Run in DuckDB. The other engines are **not run**: the lessons say that the syntax differs in small ways, and that is **from my memory, not looked up** | none |
| The local day of an order, and the hour that changes on 8 March 2026 in the United States | **Recorded** with the time zone data of DuckDB, and checked by a model that has the rule written out. Another year or another country was **not run** | none |
| The job postings: direction only | 7 postings read through a job search tool. The links were not kept | none |

## Screens looked at

These are the only screens that were reviewed by eye, at 1440 by 900:

- Five diagrams: the source tables and the star (the map screen), how a dimension keeps history, the three ways to keep time in a fact table, how a Data Vault splits the data, and how tests guard a model.
- The three labs as they open: four grains of the same sales, three joins that make a total too high, and four joins to a customer dimension.
- Two terminal replays at their end state: the star replay and the replay of the twelve tests.
- Four code walkthroughs: `star.sql`, `scd.sql`, `snapshots.sql` and `tests.sql`.
- Five comparison tables: type 1, type 2 and type 3 side by side, the three fact table types, the four modeling styles, which test caught which break, and the four wrong solutions of the coding round.
- The first screen of the coding round and the one-page review.
- Coach Cleo, who is in every one of those screens.

Looking found five faults that the tests could not see, and all five are fixed. Text ran out of its box in some of the diagrams (a label wider than the box, and tags that left the drawing); `dev/diagram-fit.js` now measures every label in a browser and reports none in this course. Long recorded lines were cut off on the right in the terminal replay, and they now wrap. Two output lines that begin with the word `duckdb` (an error that a table gave) were drawn as if you had typed them, with a `$`, and only `python` is drawn as a command now. One cell of a comparison table read "Keep a step that is done twice", which was too short to mean anything, and it now says what is stored and why. In two diagrams the number on the lit arrow was not the number of the step in the bubble (the Data Vault showed a 4 next to "Step 3"), so the arrows now carry the step number, and the Data Vault has a second arrow for the new row. Every screen that is not listed here was checked by the tests above and was not looked at.

One thing was seen and left as it is: a few lines of the SQL files are longer than the code pane, and the pane scrolls sideways, as it does in the other courses.

## Files

```
modeling/
  index.html, css/modeling.css  the page and its colours
  js/config.js                  the course settings: Coach Cleo, the paths, the levels
  js/graphs.js                  6 diagram specs
  js/widgets.js                 the 3 labs
  js/content/                   one file per mission, 00 to 06
  js/real.js                    the recording: files, texts, tables and counts written by capture_modeling.py
  verify/project/               the Brewline programs that ran: source, grain, star, fanout, scd, snapshots, styles, tests, challenge
  verify/modelib.py             helpers of the recorder: running the programs, masks and the writer of js/real.js
  verify/capture_modeling.py    runs the programs and writes js/real.js
  verify/verify_modeling.py     parses and runs the code, runs the bug hunts, compares a new recording with js/real.js, runs the controls
  verify/model.js               the Brewline model written again in plain JavaScript, from the rules and without SQL
  verify/check_widgets.js       compares the recording, the lab numbers and every printed line with model.js
  verify/e2e_labs.js            drives the three labs in Chromium
  verify/dump_modeling.js       lists the code, the commands and the strings of the course for verify_modeling.py
  verify/requirements.txt       what the machine needs
  verify/INTEGRATION.md         what the hub page, the root README and package.json needed
```

## Run the checks

```bash
python3 -m venv modeling-env && modeling-env/bin/pip install duckdb
modeling-env/bin/python modeling/verify/verify_modeling.py                       # parse and run the code, the bug hunts, lab data and controls
modeling-env/bin/python modeling/verify/verify_modeling.py --recapture --browser # also record everything again and compare, and drive the labs (needs Playwright)
modeling-env/bin/python modeling/verify/capture_modeling.py                      # write a new modeling/js/real.js
node dev/lint-content.js modeling && node dev/e2e.js modeling                    # lint and interaction test
node dev/smoke.js modeling --path all                                            # walk every frame
node dev/diagram-fit.js modeling                                                 # does every diagram label fit its box
node modeling/verify/check_widgets.js && node modeling/verify/e2e_labs.js        # the lab data, and the labs in a browser
```
