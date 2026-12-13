# Data quality and governance for data engineers

A guided, press-Next course on the part of data quality that a data engineer is asked about and has to build: how bad data gets in and which check finds which defect, a gate that repairs, quarantines or flags a row and can stop a whole batch, checks that look at a whole run (volume, freshness, drift), a data contract between teams, column lineage read from SQL, and personal data in a pipeline. Every lesson follows one coffee retailer, **Brewline**, and one coach, **Vera**.

Open **`index.html`** in a browser. No install, no account.

## What is recorded, and what is a stand-in

Every screen that teaches a fact carries one of two tags.

| Tag | What it means |
| --- | --- |
| **Recorded** | Real output written by `quality/verify/capture_quality.py` on one Linux machine: **DuckDB 2.0.1**, **jsonschema 4.26.0**, **sqlglot 30.40.0**, **PyYAML 6.0.4** and the **OpenLineage Python client 1.56.0** on **Python 3.13.18**. The code on the screens is the code that ran, against made-up Brewline data |
| **From documentation** | Everything that was not run: Great Expectations, Soda, dbt tests, Deequ, a data catalog, a schema registry, a lineage backend, the masking and row access policies of a warehouse, and the decisions. These screens say so |

The stand-ins and limits, said again where they matter:

- **DuckDB is the only engine, and the tools are libraries.** The checks are SQL and Python in one process, with no server. jsonschema validates a record against the contract, sqlglot reads the models, and the OpenLineage client builds one event that is printed and never sent. Anything about another engine or tool is tagged From documentation.
- **The data is made up.** A feed of 2,018 order rows over 89 days (1,978 distinct orders), 1,906 payments, 12 stores, 200 customers with an email, a phone and a postcode, and 61 support notes. 13 kinds of defect were put in by fixed rules, 283 defects in all, and a `truth` table lists which order carries which defect, so every check is scored against the truth: how many it found, how many it missed and how many were false alarms. A day of 22 orders never arrived. Every number in a lesson is a number that a program printed on this data. They do not say how common these defects are in a real company.
- **Nothing is timed.** The recording holds counts, shares, scores and printed lines. It never holds a number of seconds, so nothing here says how fast a check runs.
- **One number comes from a simulation, and it is seeded.** The noise of a drift index in a small window is 2,000 random splits of the recorded baseline, with a fixed seed. A second simulation with another seed is run by the verifier and must agree within a margin.
- **The limits are habits of the field.** A drift index of 0.10 and 0.25, a z-score of 3 and a baseline of 28 days are common practice and not standards. The 365 days of the retention rule and the k of 8 are the rules of a made-up team, and not a legal period or a standard. The course never gives legal advice.
- **A terminal replay is built from recorded values.** Every output line came from the recording. A command is written as `python name.py`, and the date is masked.

## Pick a path

| Path | Frames | Time | For |
| --- | --- | --- | --- |
| **Junior** | 218 | about 2.5 hours | Starting out, or interviewing for a junior data engineer role: the six dimensions, a few checks in SQL, a table for rejected rows, a contract that names the unit, and the habit of counting before and after |
| **Senior** | 334 | about 3.5 hours | Everything in Junior, plus severity and a circuit breaker, volume and drift checks, a data contract with a version, column lineage, and personal data in a pipeline |
| **Everything** | 355 | about 3.5 hours | Adds the finer points: a z-score that a bad day spoils, rules that cannot fail, a schema that sees only part of the problem, and what an erasure leaves behind |

Times are estimates from reading and speaking each step, and they include saying the interview answers out loud. They are rounded to the half hour, as the course shows them: the sum of the missions below and the start is 132 minutes for Junior, 208 for Senior and 222 for Everything. Switch paths at any time from the **Map** button.

## The missions

| # | Mission | Junior | Senior | Everything |
| --- | --- | --- | --- | --- |
| 1 | **What bad data looks like.** Six questions about one row, twelve checks scored against the truth, and a defect that every check passes | 19 min | 26 min | 26 min |
| 2 | **Checks in a pipeline.** A gate with a severity for each rule, a quarantine, a circuit breaker, then volume, freshness and drift checks and a test of the checks themselves | 18 min | 36 min | 42 min |
| 3 | **Contracts and schema change.** A promise that the producer owns, a validator built from it, thirteen changes sorted into safe, warning or breaking, and a version check that fails a pull request | 20 min | 28 min | 30 min |
| 4 | **Lineage and metadata.** Six SQL models read by sqlglot, the columns that a change reaches, a notice for the owners, and one OpenLineage event | 20 min | 30 min | 32 min |
| 5 | **Privacy and access.** Where personal data hides, a keyed token against a plain hash, groups of people and k, an erasure that you prove by searching again, retention and a mask | 20 min | 35 min | 35 min |
| 6 | **Boss round.** Two drills, a decision, a coding round, a mock interview and a one-page review | 29 min | 46 min | 50 min |

Mission 0 is the start: pick a path and see the whole picture (6 minutes for Junior and 7 for the others).

## What job descriptions ask for, and where this course covers it

I read 7 senior data engineer postings through a job search tool while I planned the new tutorials. I did not keep their links, so you cannot check them from here, and 7 postings are a sample and not the market. They show **direction and not a count**.

| What the 7 postings ask for | Where | How it is covered |
| --- | --- | --- |
| SQL (7 of 7) | all | **Recorded**: the profile and the gate are SQL in DuckDB. The SQL course of this library teaches the language, and this course teaches what to check with it |
| Data quality, validation and reconciliation (5 of 7) | 1, 2, 6 | **Recorded**: twelve checks and nine rules on a feed with 283 planted defects, a quarantine, a circuit breaker, volume, freshness and drift, and a test of the checks. Reconciliation between two systems is only touched (the payment feed against the orders feed). A separate tutorial on migration and reconciliation is planned |
| Data modeling (5 of 7) | none | The modeling course of this library covers it |
| Contracts, lineage and privacy | 3, 4, 5 | **Not counted in the sample.** They are in the course because a question about quality leads to them: who agreed on the shape of the data, what a change reaches, and who may see a column. **Recorded**: a contract in YAML, column lineage from SQL, and personal data. I did not check these topics against a list of real interview questions |
| Great Expectations, Soda, dbt tests, a catalog, a schema registry, an observability product, warehouse masking | none | **Not run.** The lessons say what they do from documentation, and each such screen carries the tag |

The 25 interview questions come from the usual topics of the field: the dimensions of quality, profiling, a gate, severity, a quarantine, a circuit breaker, drift, testing the checks, contracts and breaking changes, what a schema cannot see, ownership, lineage, metadata, OpenLineage, finding personal data, a hash against a token against encryption, erasure, k-anonymity and column access. I did not check them against a list of real interview questions.

## What you work through

- **Follow Brewline.** A feed that loads without an error and is wrong. 2,018 rows for 1,978 orders, 283 planted defects of 13 kinds (40 repeated orders, 67 amounts in dollars where cents were expected, 30 missing customers, 25 stores that do not exist, 18 amounts that differ from the payment and more), and a day that never arrived. Twelve checks scored against the truth. A gate that repairs 48 rows, quarantines 92 and publishes 1,926, and a payment rule as an error that quarantines 177 rows and trips a breaker at 5%. A volume check that flags 14 February with a z-score of -49.4, a baseline that hides a half day, a payments feed that is 29 hours old against a limit of 24, and a drift index of 7.375 on the web channel against 0.111 on the app channel, with 0.111 shown to be inside the noise of a window of 45 orders. A schema that sees 110 bad orders and not the 67 amounts in dollars, which only the contract sees. Thirteen changes of the contract sorted into 5 safe, 1 warning and 7 breaking. Six models whose column lineage shows that `amount_cents` reaches 7 columns in 5 tables. A plain hash that falls to 1,000 guesses (200 of 200) and a keyed token that does not (0 of 200). k-anonymity, an erasure of customer 17 that still leaves 2 places after the deletes, and nothing after the rebuild and the scrub.
- **7 animated diagrams.** A feed and a gate with four promises, six questions about one row, a gate between the raw table and the readers, three checks that look at a whole run, a promise and a diff and the people who read it, six models and who reads what, and source tables with three treatments and an erasure that goes back.
- **7 labs.** Which check finds which defect, severity and a circuit breaker (change the severity of the payment rule and the limit of the breaker, and read what is published and what is still wrong), which channel drifted (the index of each channel next to what chance gives for a window of that size), safe, warning or breaking, what a change to a column hits, a plain hash and a keyed token, and groups of people and k.
- **14 terminal replays, 14 code walkthroughs and 12 comparison tables.** The commands with their real output, and the files `profile.py`, `gate.py`, `orders.contract.yaml`, `contract.py`, `lineage.py` and `privacy.py` with six SQL models.
- **16 quizzes, 11 bug hunts, 4 ordering games, 6 decisions with a recommended answer and 7 incident drills,** each drill with a first-move choice, a triage checklist, a way to tell the story and prevention steps.
- **25 interview questions,** each with a timer, a 60-second model answer, a key-point checklist, likely follow-ups and the mistake people make most often. The boss round plays 18 of them in a mock interview, and one coding round: write a gate in twenty lines for a table of 40 rows, with rules that have a severity, a quarantine with the reasons, and a stop above a share. A checker runs it with seven checks.

## How it was checked

| Check | Result |
| --- | --- |
| Content lint (ids, tiers, code line ranges, diagram references, answer length, writing rules, the source tag on every screen, and the main numbers that the lessons quote against the recording) | Clean. 7 chapters, 158 screens: 103 for everyone, 48 for Senior, 7 extra. 59 screens are tagged Recorded and 10 From documentation. Quizzes, games, bug hunts and interview questions carry no tag |
| Every frame walked in Chromium (`dev/smoke.js`), with console, network, text size, overflow and markup checks | No errors on any path. Walked 218 frames on the Junior path, 334 on the Senior path and 355 on the Everything path |
| The same walk at phone width (390 by 844), Junior path | 218 frames, no horizontal overflow, no errors, no failed requests. The walk also lists text below its size thresholds at this width, all of it at about 14 pixels or less: step counters, chips, the Copy button, inline code and the labels of the diagrams (a diagram keeps its drawing width and scrolls sideways inside its box, and its labels are about 10.5 to 13.6 pixels). Body text is not on the list, and the walk exits with 1 because of the list |
| Interaction test (`node dev/e2e.js quality`): every quiz, bug hunt, ordering game, decision, incident, interview question, coding problem and boss question, plus keys, text size, Map, paths, saving and reset | 583 checks passed, 0 failed |
| The 7 labs driven in the browser (`quality/verify/e2e_labs.js`): every chip of every lab, compared with the recording read as data | 350 checks passed: the big numbers and their colours, every bar and its width, every table cell, the kind and the key phrases of each explanation, the notes and pills, the coach bubble, and no raw markup, `undefined` or `NaN`. The driver was also tried on 7 deliberate breaks of the widget code, and each break was found |
| Recorded output (`quality/verify/capture_quality.py`) | 14 files, 9 texts, 24 tables, 7 sets of counts and a header of 8 fields (the versions and the date). The recorder takes about 30 seconds |
| The files, parsed (`quality/verify/verify_quality.py`) | The 14 recorded files are the files on disk. Each of the 13 code screens that show a project file shows a piece of it exactly, and the solution of the coding round is a piece of `challenge.py`. The 7 Python files go through the Python parser, and the 6 SQL models and the 13 SQL snippets of the lessons go through sqlglot. All 14 commands are `python` and a file of the project. Parsing checks syntax and nothing else |
| The numbers of missions 1 and 2, worked out again | 111 values are worked out again in plain Python from the rows that `brewfeed.py` builds, with other code than the programs use: the counts of the feed and of each kind of defect, the twelve checks with their five numbers (failing, planted, found, also wrong, false alarms), freshness, the policy grid of two severities and four limits, the nine rules, the reasons, the outcome of each kind of defect, volume with and without the empty day, the drift index of all orders and of each channel, the mutation scores of the two weak rules, and the rows that a `NOT` leaves out. Each must equal the recording |
| The contract, worked out again (48 checks) | A validator written by hand from the YAML, and a JSON Schema built from the same YAML and run with jsonschema, name the same keywords on all 2,018 records. They find the 110 bad orders and the failures of each keyword (enum 54, minimum 12, pattern 14, type 36). The schema sees 7 of the 13 kinds of defect and is blind to 6 kinds with 173 orders. The 13 changes get the verdict and the named consumers that the lesson gives, each one needs the version that the lesson says, and the pull request check fails a breaking change that says 1.3.0 |
| The lineage, tested (6 checks) | Four columns of `raw_orders` (the amount, the customer, the email and the channel) are changed one at a time in DuckDB, and the six models run again. The columns of the models whose values change must be exactly the columns that sqlglot found, so the lineage is tested against what the data does, and the parser is not the only witness. A table-level view must say 5 tables for each of the four |
| Privacy, worked out again (15 checks) | The 200 customers and the 61 notes are built again from their rules. The keyed token with its key and with another key, the join on the token (1,839 rows, as on the email), the attack with 1,000 guesses on plain hashes (200 found) and on keyed tokens (0), k-anonymity at four levels (groups, smallest, largest, people below 8), the 5 groups that are removed, the scan of the notes and of the order emails, the search for customer 17 before and after the deletes, the retention (14 of 59 notes) and the mask are computed again |
| The noise of a drift index | A second simulation with another seed cuts each baseline at random 2,000 times, and must agree with the recording within 0.012 on the mean index, 0.04 on the 95th percentile and 6 points on the share above 0.10. The window size must equal the drift window |
| The coding round, run | The solution on the screen is run on 300 random tables and compared with an answer in plain Python, and a second run must change nothing. Four wrong solutions are all caught, each on some of the 300 tables and by the checker of the course: one that is not safe for NULL, one that writes a quarantine row for each rule that fails, one that quarantines warnings, and one that compares the number of failed rules, and not of bad rows, with the stop share |
| Bug hunts run | Three hunts have their snippet run in DuckDB: the `GROUP BY` that cannot show an empty day (the calendar query finds 14 February), `NOT IN` that finds 48 rows against 54 with `IS NULL`, and `NOT` over a NULL that leaves 6 rows in neither table. The snippets of the other eight hunts were not run. The numbers that they quote are worked out by the other checks |
| Recapture (`verify_quality.py --recapture`) | The whole recording is made again on this machine and compared with `js/real.js`: files, texts, tables, counts and header, with the date as the only allowed difference. 0 differ |
| Fresh install | The verifier was run in a virtual environment that was built from `requirements.txt` and nothing else. 323 checks passed, 0 failed (bug hunts 5, code screens 15, coding round 10, commands 35, contract 48, controls 35, files 15, lineage 6, lint 1, privacy 15, recapture 1, syntax 26, worked out again 111) |
| Controls | 35 deliberately changed inputs, and each one is refused: 14 changes to the recording for the numbers of missions 1 and 2 (the rows, the published count, the z-score, the index, a rule count, a policy cell, an outcome, a reason, a drift cell, a check, the freshness, the `NOT IN` count, a mutation score and the rows that a `NOT` leaves out), 20 for the contract, privacy, lineage and the noise (a count of invalid records, a keyword count, a catch, a verdict, a consumer, a version, the pull request verdict, the token, the number of hashes found, a group count, an erasure count, four cells of the noise table, the retention, a scan result, the reach of a column and two impact counts), and one check that the controls left the recording as it was |
| Diagram text (`node dev/diagram-fit.js quality`, `node dev/step-numbers.js quality`) | Every label of the 7 diagrams fits its box, and no box leaves the drawing. The 13 numbered steps carry the number of their arrow |

### What was not checked

- **Great Expectations, Soda, dbt tests, Deequ, Monte Carlo, a data catalog (DataHub, OpenMetadata, Unity Catalog), a schema registry, a lineage backend (Marquez) and the masking and row access policies of a warehouse did not run.** Anything that the lessons say about them is tagged From documentation. The OpenLineage client built an event, and nothing received it.
- **One engine, one version for each library.** Another version may print other error texts and may not have the same functions.
- **No timings.** Nothing here says how fast a check, a gate or a lineage parse runs, or what a check costs at scale.
- **The size of the data.** 2,018 rows show a fault. They do not show how a check behaves at a billion rows, or how a quarantine table grows.
- **Eight of the eleven bug hunt snippets were not run.** The numbers that those hunts quote are worked out by the other checks, but the snippets themselves were only read.
- **A real erasure.** The erasure ran on four tables of one DuckDB database. Backups, logs, caches, a data lake and a vendor tool were not part of it.
- **Legal questions.** Nothing here says what a law requires. The lessons say that pseudonymized data is still personal data under rules such as the GDPR, which is from memory and not looked up.
- **Only the screens listed under "Screens looked at" were reviewed by eye.** Every other screen was checked by the tests above and was not looked at.

### Re-check before you rely on it

| Claim | Where it comes from | Link |
| --- | --- | --- |
| The six dimensions (completeness, uniqueness, validity, accuracy, consistency, timeliness) and what each one means | The checks of each dimension ran. The list and the names are **from my memory, not looked up**: authors list five, six, seven or more dimensions | none |
| A drift index of 0.10 and 0.25 as the usual limits, a z-score beyond 3, and a baseline of 28 days | **Habits of the field, from my memory and not looked up.** The simulation shows what chance does to a small window. It does not show that these limits are right for your data | none |
| dbt tests, Great Expectations, Soda and Deequ keep the same rules in a file with a schedule, and dbt model contracts exist | **From my memory of their documentation, not looked up and not run** | none |
| A schema registry refuses a schema that breaks its compatibility mode (backward, forward, full) for Avro, Protobuf or JSON Schema | **From my memory, not looked up and not run.** The compatibility checks of the lessons are the contract rules of this course, which ran | none |
| The shape of an OpenLineage event | The event was built with the real client 1.56.0 and printed (**recorded**). How a backend such as Marquez, DataHub, OpenMetadata or Unity Catalog stores it and shows it is **from my memory, not run** | none |
| Column masks, row access policies and tags on columns in Snowflake, BigQuery and Databricks with Unity Catalog | **From my memory of their documentation, not looked up and not run.** The mask of the lessons is a DuckDB view | none |
| Pseudonymized data is still personal data under rules such as the GDPR, and what an erasure request covers | **From my memory, not looked up. Not legal advice.** The lessons show how to find the copies, not what the law requires | none |
| An HMAC with a secret key, and keeping the key in a secret store | The HMAC ran with Python `hmac` and `hashlib` (**recorded**). Where the key lives is **from documentation, not run** | none |
| k-anonymity: the definition, the limits and the k of 8 | The groups and the counts were computed. The definition and the limits (a group that shares an illness, a second release that can be joined to the first) are **from my memory of the literature, not looked up** | none |
| The job postings: direction only | 7 postings read through a job search tool. The links were not kept | none |

## Screens looked at

These are the only screens that were reviewed by eye, at 1440 by 900 (and two at 390 by 844):

- The welcome screen and all 7 diagrams, each at its last step: the feed, the gate and four promises, six questions about one row, the gate with its breaker, the three checks of a whole run, the contract and its readers, the lineage of six models, and the privacy treatments with an erasure.
- All 7 labs: the profile lab (the accuracy question), the gate lab (the payment rule as a warning, with a stop at 5%), the drift lab (the app channel and the web channel), the contract lab (breaking changes), the lineage lab (`amount_cents`), the hash lab (the keyed token) and the groups lab (3 digits and a decade).
- One terminal replay at its end state: volume, freshness and drift, with the noise lines.
- Four code walkthroughs: `profile.py`, `contract.py` (the validator), `gate.py` (the noise of an index) and `privacy.py` (the erasure and the retention).
- One comparison table: the four wrong solutions of the coding round and what the checker said.
- A bug hunt, an interview question before its timer, an incident (the marketing email), the first screen of the coding round, an incident drill of the boss round, a decision after the pick, the one-page review, and the recap of the boss round.
- Two phone screens at 390 by 844: the drift lab and the lineage diagram.
- Coach Vera, who is in every one of those screens.

Looking, and reading the lessons against the recording, found faults that the tests could not see, and all of them are fixed:

- **Long text in the coach column.** The sentence of a lab and its hint faded out at the bottom when they ran past three lines. Those texts are shorter now.
- **A claim in the drift lab that the screen contradicted.** The first wording said that chance gives "at most 0.17", which is a 95th percentile and not a maximum, and showed 0.17 next to 0.170. The lab now says that chance stays below 0.170 in 95 of 100 windows of this size, and every index has three decimals.
- **A claim without evidence.** A lesson said that a small window makes a noisy index, and the recording had nothing to show it. The noise of each window is now recorded, shown in the lab and checked by a second simulation.
- **A tag that read as part of a box.** In the lineage diagram, "7 columns really use it" sat under `customer_ltv` and read as if it belonged to that table. The two tags now say "column level: 7 columns" and "table level: 5 tables".
- **Six wrong numbers in prose.** A pass over every number typed by hand in the lessons, against the recording, found six statements that were wrong or inconsistent (the rules run "six ways" where the recording has eight settings, "five teams" where five lines of a notice name four teams, the names found "five columns" where they found six of seven, a range rule said to miss the 12 negative amounts when it finds them, a unit change "100 times too small" where the recording says about 100, and a timeliness text that showed 29.0 hours where the card showed 29). The sentences now read their numbers from the recording, and the lint fails when a recorded number moves.

One thing was seen and left as it is: a few lines of the code files are longer than the code pane, and the pane scrolls sideways, as it does in the other courses.

## Files

```
quality/
  index.html, css/quality.css   the page and its colours
  js/config.js                  the course settings: Coach Vera, the paths, the levels
  js/helpers.js                 reads the recording and stops with a message when a number is missing
  js/graphs.js                  7 diagram specs
  js/widgets.js                 the 7 labs
  js/coach-vera.js              the drawing of the coach
  js/content/                   one file per mission, 00 to 06
  js/real.js                    the recording: files, texts, tables and counts written by capture_quality.py
  verify/project/               the Brewline programs that ran: brewfeed, profile, gate, contract (with orders.contract.yaml), lineage (with 6 SQL models), privacy and challenge
  verify/qlib.py                helpers of the recorder: running the programs and the writer of js/real.js
  verify/capture_quality.py     runs the programs and writes js/real.js
  verify/verify_quality.py      parses the files, works the numbers out again, tests the lineage, runs the coding round, runs the controls and, with --recapture, records again and compares
  verify/e2e_labs.js            drives the seven labs in Chromium
  verify/dump_quality.js        lists the code, the commands and the strings of the course for verify_quality.py
  verify/requirements.txt       what the machine needs
  verify/INTEGRATION.md         what the hub page, the root README and package.json needed
```

## Run the checks

```bash
python3 -m venv quality-env && quality-env/bin/pip install -r quality/verify/requirements.txt
quality-env/bin/python quality/verify/verify_quality.py                  # parse the files, work the numbers out again, test the lineage, run the coding round and the controls
quality-env/bin/python quality/verify/verify_quality.py --recapture      # also record everything again and compare with js/real.js
quality-env/bin/python quality/verify/capture_quality.py                 # write a new quality/js/real.js
node dev/lint-content.js quality && node dev/e2e.js quality             # lint and interaction test
node dev/smoke.js quality --path all                                     # walk every frame
node dev/diagram-fit.js quality                                          # does every diagram label fit its box
node quality/verify/e2e_labs.js                                          # the seven labs in a browser
```
