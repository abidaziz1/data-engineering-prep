# System design for data engineers

A guided, press-Next course on the design round of a data engineering interview: how you turn a vague request into a pipeline that you can defend with numbers. You ask the questions that fix a design, turn events a day into events a second and a peak, choose batch, stream or both from a freshness target, watch a consumer fall behind, count events in windows by event time, choose folders and a sort order for files, find a key that is too busy, crash a consumer at every point and count the rows, rerun a day without doubling it, pick alerts that do not page you every night, read a bill, and defend four designs, each with its numbers. Every lesson follows one coffee retailer, **Brewline**, which wants to see what customers do in its app, live, and soon in 400 stores, and one coach, **Dara**.

Open **`index.html`** in a browser. No install, no account.

## What is recorded, and what is a stand-in

Every screen that teaches a fact carries one of two tags.

| Tag | What it means |
| --- | --- |
| **Recorded** | Real output written by `system-design/verify/capture_sd.py` on one Linux machine: **DuckDB 2.0.1** and **fastavro 1.14.0** on **Python 3.13.18**. The code on the screens is the code that ran, against made-up app events |
| **From documentation** | Everything that was not run: Kafka, Kinesis, Pub/Sub, Event Hubs, Flink, Spark, an object store, Iceberg, Delta Lake, a warehouse, a serving store, a cloud, a real network, and the decisions. These screens say so |

The stand-ins and limits, said again where they matter:

- **The events are made up, and one program writes them.** `events.py` (seed 20260301) writes 30 days of events of the Brewline app: 12 stores, 3,600 sessions a day, 108,000 sessions in all, 39,591 users, 596,545 events of 14 kinds and 14,031 orders. The rhythm of the day, the few users who are very busy and the events that arrive late are rules of the program. Every number in a lesson is a number that a program printed on these events. They do not say what a real app does.
- **The 30 days are a thin slice, and "today" is one day made by the same rules at 30 times the sessions.** The sample holds 19,885 events a day. Brewline today sends 596,545 events and 14,031 orders in one day: 6.9 events a second on average, and 1,974 events in the busiest minute, which is 32.9 a second and 4.8 times the average. `traffic.py` measures both, and the lessons size the design on the day of today.
- **The steps of the scale ladder are assumptions.** Year 3 is 50 times today (400 stores) and global is 5,000 times today (40,000 stores). I chose both numbers, and the lessons say so. Every other number of the ladder is arithmetic on the recorded bytes an event and the recorded shape of the day. The peak factor of 4.8 comes from the events, and the lessons apply it to orders as an assumption: year 3 has 701,550 orders a day, which is 8.1 a second on average and about 39 a second in the busiest minute.
- **A consumer has the speed that you pick.** The queue replay runs one made-up day against consumers of 7 to 49 events a second, and the cost lab assumes 500. These are inputs of the lessons. They are not a measurement of Kafka, Flink or any other tool.
- **Byte sizes belong to these versions.** The sizes of Parquet, Avro and gzip files come from DuckDB 2.0.1 and fastavro 1.14.0 on these events. Another version, another setting or another data shape writes other bytes. The ratio between formats is the lesson, and the numbers belong to this data.
- **The crash test runs on a model of a broker.** `semantics.py` runs one small consumer on a list of messages and crashes it at every point: 164 crash schedules over four designs, on a clean log and on a log in which the producer sent one message twice. Kafka, its transactions and the checkpoints of Flink did not run.
- **The cost lab uses example prices.** $23 for a terabyte stored for a month, $5 for a terabyte scanned and $0.10 an hour for a consumer. They are not a quote from any provider, and the lab says so. Replace them with the prices of your contract.
- **Nothing is timed.** The recording holds counts, bytes and rows, and no number of seconds. The course never says how fast a tool is.

## Pick a path

| Path | Frames | Time | For |
| --- | --- | --- | --- |
| **Junior** | 228 | about 2 hours | Starting out, or interviewing for a junior data engineer role: ask what the numbers are, turn events a day into events a second, pick batch or stream for a reason, and explain why a partition key and a file format matter |
| **Senior** | 393 | about 4 hours | Everything in Junior, plus peaks against averages, a consumer that does not fall behind, delivery guarantees and idempotent writes, late events and watermarks, a layout that fits the questions, and four designs that you can defend with their numbers |
| **Everything** | 438 | about 4.5 hours | Adds the finer points: skew and salting, row groups and sort order, small files and compaction, erasure requests against a file layout, cost levers, and the questions that follow a good answer |

Times are estimates from reading and speaking each step, and they include saying the interview answers out loud. They are rounded to the half hour, as the course shows them: the sum of the missions below and the start is 126 minutes for Junior, 244 for Senior and 264 for Everything. Switch paths at any time from the **Map** button.

## The missions

| # | Mission | Junior | Senior | Everything |
| --- | --- | --- | --- | --- |
| 1 | **Ask, then size it.** The six questions that fix a design, events a day into events a second and a peak, eleven file formats on the same events, and the size of a design today, in year 3 and at global scale | 19 min | 26 min | 30 min |
| 2 | **Batch, stream or both.** A freshness target, a consumer that falls behind, windows by event time, a watermark and the events that arrive late | 14 min | 25 min | 29 min |
| 3 | **Store it and serve it.** Folders, files and row groups, a sort order, small files and compaction, a key that is too busy, and who reads what | 9 min | 26 min | 29 min |
| 4 | **Correct, and safe to repeat.** A crash at every point, a rerun that doubles a day, and a delete that never arrives | 14 min | 29 min | 32 min |
| 5 | **Run it, secure it, pay for it.** An alert that pages you every night, a target for a month, a bill with a cause, and a request to erase a person | 12 min | 33 min | 36 min |
| 6 | **Four designs, start to finish.** Clickstream, orders, a store dashboard and features for a model, each with its numbers | 20 min | 31 min | 34 min |
| 7 | **Boss round.** Two drills, a decision, a paper round, a mock interview and a one-page review | 29 min | 64 min | 64 min |

Mission 0 is the start: pick a path and see the whole picture (9 minutes for Junior and 10 for the others).

## Where the topics come from

I did not read job postings for this course. The only evidence from postings in this library is in the README of the data quality course: of 7 senior data engineer postings that I read through a job search tool, 5 asked for data quality, validation and reconciliation. A design round is a common part of the interview for a senior role, and that is my knowledge of the field, not a count.

The 29 interview questions come from the usual topics of that round: what you ask before you draw a box, sizing a pipeline from events a day, why the peak and not the average, the choice of a file format, batch against stream, a dashboard that is 90 minutes behind while no job failed, late events and what a watermark means, how to partition a table, the small file problem, a busy partition, where to serve a result, exactly-once delivery, what idempotent means, backfills, ordering, copying changes from a database, monitoring, alert fatigue, a bill that doubled, security, recovery after a bug that wrote wrong numbers for ten days, four complete designs, what to build first with two engineers and six weeks, growth from 400 stores to 40,000, and the choice of tools. I did not check them against a list of real interview questions.

## What you work through

- **Follow Brewline.** The app of a coffee retailer sends 596,545 events a day today, from 12 stores, 108,000 sessions and 39,591 users.
  - **Ask and size.** One day is 6.9 events a second on average, and the busiest minute holds 1,974 events, which is 32.9 a second and 4.8 times the average. The hour that starts at 08:00 holds 15.5% of the day, and the hour that starts at 03:00 holds 0.3%. The same events take 337.9 bytes each as JSON lines, 164.7 as CSV, 50.5 as Avro with deflate and 37.4 as Parquet with zstd, so JSON lines are 9 times bigger than Parquet. Year 3 is 29,827,250 events a day, 345.2 a second on average and 1,645 in the busiest minute, and a day of Parquet is 1.12 GB. At global scale the average is 34,522.3 a second and the busiest minute 164,500.
  - **Batch, stream or both.** A consumer that handles 7 events a second ends the day 230,349 events behind and catches up at 05:22 the next morning. One that handles 41 never has more than 8 waiting, and one that handles 49, the busiest second, never waits. Counted by the time that the server received them instead of the time of the event, 22,777 events (3.8%) land in the wrong five minute window, and 5,840 of 7,989 windows (73.1%) hold a wrong count. A watermark of 10 seconds drops 20,423 late events (3.4%). A watermark of 6 hours drops none and makes the median result wait 6 hours. A watermark of 10 seconds with an allowed lateness of 1 hour drops 3,020 events (0.5%) and sends 17,403 corrections.
  - **Store and serve.** The same events in three layouts: 30 files of 749 kB by day, 720 files of 34.4 kB by hour and 7,989 files of 6.07 kB by five minutes. One day opens 1 of 30 files by day and 264 of 7,989 by five minutes. One user over the month opens every file in each layout and reads 807.9 kB, 9.2 MB or 49.8 MB. Compaction turns the 264 files of one day into 1 and 1.61 MB into 748 kB. A file sorted by user reads 1 of 59 row groups for one user (8.41 kB instead of 1.39 MB), and the same file reads all 59 for one hour (3.07 MB instead of 83.1 kB). Hashing the user id into 64 partitions gives the busiest partition 4.2% of the events against an average of 1.6%, a country as the key puts 58% in one partition, and a salt of 8 brings the busiest back to 1.9%. Erasing one user rewrites 4 of 30 files (3.02 MB) by day and 7 of 7,989 files (74.6 kB) by five minutes.
  - **Correct, and safe to repeat.** 164 crash schedules of a small consumer, with four designs and two logs. Committing the offset first loses events in 6 of 19 schedules on a clean log. Writing first and committing after duplicates rows in 6 of 19, and in all 22 when the producer sent a message twice. One transaction on the consumer is right in all 19 on a clean log and wrong in all 22 with a producer retry. Writing by a key and committing after is right in all 41 schedules of both logs. One day written four ways: a plain write fails on the second run, an append gives 39,642 rows for 19,821 events, an overwrite gives 19,821 and an upsert gives 19,821. The hour of 08:00 holds 2,957 events at first and 2,991 after 34 late ones.
  - **Run it, secure it, pay for it.** Four alert rules on 720 hours of normal events: "below 100 an hour" alerts in 206 of them, "below 1,000 an hour" in 483, "below half of the usual for the hour" in 14 and "below 30% of the usual for the hour" in 1. A loss of 60% of the events from 07:00 to 09:00 is caught by the third rule only, and a silence from 02:00 to 05:00 by all four. A target of 99.9% allows 43.2 minutes of a 30-day month, and 99.99% allows 4.3 minutes. The cost lab multiplies stored bytes, scanned bytes and consumers by example prices.
  - **Four designs.** The clickstream, the orders (a copy within 15 minutes that a cancelled order can reach), a dashboard and an alert for each store (3,883 of 8,640 store-hours, 44.9%, have no order, so "no order in the last hour" alerts 127 times on a normal day of 12 stores, and a rule that looks at hours where the usual is 5 orders or more alerts 8 times in 8,640 store-hours), and features for a model (6,037 of 14,031 orders, 43.0%, see an item view from after the order when the feature is built from an hour bucket, and the online count differs from the point in time count for 429 orders, 3.1%).
  - **The boss round.** Two drills in which the symptom points at the wrong cause (one worker at 100% while 19 are idle, and a report of one day that opens 264 files), a decision on what to build first with two engineers and six weeks, a paper round on loyalty points in four minutes, a mock interview of 21 questions, and a one-page review of the numbers.
- **8 animated diagrams on 9 screens.** The whole picture of a request, the layout of a lake table (folders, files, row groups), where a crash can come between a read, a write and a commit, what watches a pipeline, and one diagram for each of the four designs. One diagram is shown twice, with other parts lit.
- **7 labs.** Size a design (3 scales, 4 ways to measure the peak, 3 formats, 3 retention periods and 1 or 3 copies: 216 combinations), a consumer that falls behind (6 speeds), windows, a watermark and late events (36 combinations on 16 made-up events), which files a question opens, how a sort order helps one question and hurts another, and what erasing one user rewrites (14 states), crash the consumer (164 crash schedules), which alert rule you would trust at 3 a.m. (4 rules, 4 failures), and where the bill comes from (324 combinations).
- **12 terminal replays, 6 code walkthroughs and 26 comparison tables.** The commands with their real output, and the files `formats.py`, `windows.py`, `layout.py`, `semantics.py`, `volume.py` and `stores.py`.
- **19 quizzes, 7 bug hunts, 6 ordering games, 16 decisions with a recommended answer and 5 incident drills.** Each drill has a first-move choice, a triage checklist, a way to tell the story and prevention steps. Every bug hunt runs the code that the lesson calls wrong, and then its fix.
- **29 interview questions,** each with a timer, a model answer, a key-point checklist, likely follow-ups and the mistake people make most often. The boss round plays 21 of them in a mock interview. Two problems ask you to write: a coding round, `size_it`, which turns a number of events a day into rates and bytes (try it for today and for year 3), and a paper round with six headings, in which you design the loyalty points of the app.

## How it was checked

| Check | Result |
| --- | --- |
| Content lint (ids, tiers, code line ranges, diagram references, answer length, writing rules, the source tag on every screen that teaches a fact, and the main numbers that the lessons quote against the recording) | Clean. 8 chapters, 188 screens: 98 for everyone, 82 for Senior, 8 extra. 68 screens are tagged Recorded and 33 From documentation. The other 87 carry no tag: the welcome screen, 7 mission openings, 7 recaps, 8 quizzes, 5 bug hunts, 6 ordering games, 2 coding rounds, 29 interview questions, 21 mock questions and the scorecard |
| Every frame walked in Chromium (`dev/smoke.js`), with console, network, text size, overflow and markup checks | No errors on any path at 1440 by 900. Walked 228 frames on the Junior path, 393 on the Senior path and 438 on the Everything path |
| The same walk at phone width (390 by 844), on all three paths | 228, 393 and 438 frames, no horizontal overflow, no errors, no failed requests. The walk also lists text below its size thresholds at this width, all of it at about 15 pixels or less: the step counter, the chips of the screen type, the source and the tier, the interview badges, table cells, the language label and the Copy button, inline code, the command line of a replay and the labels of the diagrams (a diagram keeps its drawing width and scrolls sideways inside its box, and its labels are about 10.5 to 13.6 pixels). Body text is not on the list, and the walk exits with 1 because of the list |
| Interaction test (`node dev/e2e.js system-design`): every quiz, bug hunt, ordering game, decision, incident, interview question, coding problem and boss question, plus keys, text size, Map, paths, saving and reset | 721 checks passed, 0 failed |
| The 7 labs driven in the browser (`system-design/verify/e2e_labs.js`): every state of every lab, compared with models written in the test and the recording read as data | 4,840 checks passed: the 216 states of the size lab, the 6 speeds of the queue lab, the 36 combinations of the window lab, the 14 states of the layout lab, the 164 crash schedules, the 16 combinations of the alert lab and the 324 states of the cost lab. To see whether the test can fail, I broke the code of the labs on purpose in 11 places across all 7 labs (for example a text, a threshold, a price, a class name, a rule of the crash lab and a number of the stream), and the test found each one. It also found a wording defect before I finished: the cost lab printed the price of a consumer as "$0.1 an hour" where the lesson says "$0.10" |
| Recorded output (`system-design/verify/capture_sd.py`) | 12 programs, 17 texts, 30 tables, 14 sets of counts and a header of 5 fields (the versions, a note and the date). The recorder takes about 4 minutes (224 seconds) on a machine with 4 cores |
| The files, the code screens and the commands (`system-design/verify/verify_system_design.py`, sections 1 and 2) | The recording holds exactly the 12 programs of `verify/project`, and each one equals the file on disk (14 checks). Each of the 6 code screens shows a piece of the file that it names, and the 6 programs that carry a lesson are the ones shown (7 checks). Every replay starts with the command of its program, and every command that a lesson shows is `python` and a project file (36 checks). The 12 Python files, the Python of the bug hunts, the fixes, the starters and the solutions, and the SQL of the lessons go through the parsers (28 checks). Parsing checks syntax and nothing else |
| The numbers, worked out again | The events are made again by `events.py`, the generator that is the source of the data. Everything else is worked out again in plain Python, with no code of the recorded programs: the counts of every event type, the busiest second, minute, five minutes and hour, the late events, the ladder (with exact fractions), the queue of every consumer, the crash schedules, the windows of every strategy, the layouts, the erasure of one user, the row groups of a sorted file, the skew of every key that is not hashed, the backfill counts, the three versions of the feature, the volume check of mission 5 and the store alerts of mission 6. The bytes of CSV and JSON lines are counted again too. The tables and counts are compared with the recording cell by cell, and every recorded table is either compared or named as a relation only |
| Bug hunts run (46 checks) | All 7 bug hunts run the code that the lesson calls wrong, as it is, and then its fix: the consumer count, the window query in DuckDB, the partition column (on the events of two days, because one folder for each user of the 30 days takes two minutes to write), the commit order on a fake broker with a crash at every point, the volume floor on 720 hours, the merge in DuckDB on 20 random orders of delivery, and the feature join. The numbers of the lesson must come out |
| The coding round, run (368 checks) | The solution on the screen is run on the two examples and on 400 random calls, and compared with exact fractions. A wrong variant is found, and the starter returns nothing, as the screen says. Running it showed a wrong sentence in the explanation: it said that the peak of the function differs from the ladder in the last digit, and the two numbers are 1,657.1 and 1,645, a gap of about 0.7%. The explanation now says so |
| The bill, worked out again (16 checks) | The cost model of the lab is written again in Python, and the five rows of the comparison of cost levers are compared with it |
| Numbers typed by hand (29 checks) | A scan of every lesson text for a number of two digits or more that the recording does not hold. Each one is the recorded number (as it is, rounded or in other units), a number that the verifier works out (about 20 claims, such as 86,400 seconds in a day), or one of two made-up examples (the 500 events a second of a consumer, and an order id). A control types a number into a lesson and the scan finds it |
| The recording against the verifier, and the controls | Of the 30 recorded tables, 28 are worked out again and compared with the recording cell by cell (1,891 cells), and 2 (`formats.sizes` and `formats.columns`, the bytes of the files) are checked by the relations that must hold and by `--recapture`. 14 sets of counts are compared (1,276 comparisons, 1,230 single values). Then 336 deliberately changed inputs, one value of the recording at a time (a cell, a count, a text, a row more or less), and each one is found. After the controls the recording is as it was |
| Recapture (`verify_system_design.py --recapture`) | The whole recording is made again on this machine and compared with `js/real.js`, with the date as the only allowed difference. 0 differ |
| Fresh install | A new virtual environment built from `system-design/verify/requirements.txt` alone (DuckDB 2.0.1 and fastavro 1.14.0 on Python 3.13.18). The recorder ran in 224 seconds, and `verify_system_design.py --recapture` passed all 5,371 checks in 274 seconds |
| Diagram text (`node dev/diagram-fit.js system-design`, `node dev/step-numbers.js system-design`) | Every label of the 8 diagrams fits its box, and no box leaves the drawing. The 8 numbered steps carry the number of their arrow, on 9 diagram screens |
| Tables (`node dev/table-fit.js system-design`) | At 1440, 1366 and 1100 pixels, every step of every table, row list and lab (96 frames at each width): no word and no name of code is split in the middle. At 1440 and 1366 pixels every table fits its box. At 1100 pixels 5 tables are wider than their box and scroll inside it |

### What was not checked

- **Kafka, Kinesis, Pub/Sub, Event Hubs, Flink, Spark, Iceberg, Delta Lake, Snowflake, BigQuery, Redshift, Databricks, Redis, DynamoDB, Cassandra and every cloud did not run.** Anything that the lessons say about them is tagged From documentation. A queue, a consumer and a crash in `backlog.py` and `semantics.py` are small programs, and nothing here shows that a broker or an engine behaves in the same way under load.
- **One engine, one version for each library.** Another version may write other file sizes and print other texts. The sizes of the lessons are the sizes of DuckDB 2.0.1 and fastavro 1.14.0.
- **No timings and no network.** The queue replay is arithmetic on a made-up day and a speed that you pick. Nothing here says how fast a job, a tool or a transfer is.
- **The size of the data.** 596,545 events show a layout, a skew, a crash and a late event. They do not show how a chain of 40,000 stores behaves. The ladder multiplies the recorded bytes an event and the recorded shape of the day by two numbers that I chose, and the screens print them.
- **Some sizes are not worked out again in plain Python.** The bytes of Parquet, Avro and gzip files belong to their writers, so the verifier checks what must hold between them (zstd is smaller than snappy, the shares add up) and `--recapture` makes the files again. The "data read" that DuckDB prints for a question, and the six rows of the skew table that DuckDB's `hash()` decides, are not independent: the verifier uses DuckDB for them too. The bytes of the sorted files are read from the footer of the file, because the engine's own "data read" differs from run to run when many row groups are scanned. A row group of 10,000 rows is written as 10,240 rows by DuckDB, and the lessons use the written number.
- **The usual level of an hour has two definitions.** `volume.py` uses the median of the 30 days, and `stores.py` uses the mean. Each lesson says which one it uses.
- **A long line of code scrolls sideways.** A code screen keeps the lines of the file as they are, and a line that is longer than the pane (a comment, or the schema of `formats.py`) is cut at the edge of the pane until you scroll, as in the other courses.
- **A coding round has no checker in the page.** The page shows the starter, the hints and the solution, and the lesson says that you are the checker. The verifier runs the solution and a wrong variant. The paper round is graded by you, against the points that a good answer makes.
- **Legal questions.** Nothing here says what a law requires. The security lesson says that a hashed id is still personal data under GDPR, from documentation, and it gives no legal advice.
- **Only the screens listed under "Screens looked at" were reviewed by eye.** Every other screen was checked by the tests above and was not looked at.

### Re-check before you rely on it

| Claim | Where it comes from | Link |
| --- | --- | --- |
| What batch, micro-batch and stream jobs are and what each costs, and the choice between Lambda, Kappa and two readers of one log | **From my memory of the documentation of Spark, Flink and Kafka, not looked up and not run.** The numbers on the same screens (a consumer that falls behind, the windows, the late events) are recorded | none |
| A queue is split in partitions, at most one consumer of a group reads each partition, the queue keeps order within a partition, and 7 days is a common retention | **From my memory of the documentation of Kafka, Kinesis, Pub/Sub and Event Hubs, not looked up and not run.** Defaults change between versions and providers | none |
| What commits an offset, what a broker transaction covers, and what a keyed sink does | The behavior of a consumer that crashes at every point is **recorded** on a small program with a fake broker (164 crash schedules). What the transactions of Kafka and the checkpoints of Flink cover is **from my memory of their documentation, not looked up and not run** | none |
| A Parquet file should be 128 MB to 1 GB, and a table format such as Iceberg or Delta Lake adds atomic commits and schema changes | **From my memory of the documentation, not looked up.** The file sizes of the lessons are recorded, and they are far below that range, which is the lesson on small files | none |
| Four places to serve data from (a warehouse, the lake, a key-value store, an OLAP store), with the latencies and the readers a second that suit each | **From my memory, not looked up and not run.** "A few milliseconds" for a lookup by key is a common figure and not a measurement | none |
| Four ways to copy a table of a database (a full copy, a timestamp column, the log and a trigger) and what each one misses | **From my memory, not looked up.** The merge of the bug hunt in mission 6 ran in DuckDB, and no change feed of a real database ran | none |
| SLI, SLO, SLA and the error budget | The definitions are **from my memory, not looked up.** The arithmetic (43.2 minutes for 99.9% and 4.3 for 99.99% of a 30-day month) is worked out again by the verifier | none |
| Six controls for a platform that holds user events, who may read the raw events, and that a hashed id is still personal data under GDPR | **From my memory, not looked up.** Not legal advice | none |
| Four ways to survive the loss of a data center | **From my memory, not looked up and not run** | none |
| The prices of the cost lab: $23 a terabyte-month stored, $5 a terabyte scanned, $0.10 an hour for a consumer that handles 500 events a second, and 720 hours in a month | **Examples that I chose, not a quote from any provider.** The sizes that the lab multiplies come from the recording | none |
| The multipliers of the ladder (50 for year 3 and 5,000 for global) and the peak factor of orders | **Assumptions of the course.** The factor of 4.8 is the busiest minute of the recorded day over its average, and the lessons apply it to orders without a measurement for orders | none |
| The tool map: Kafka, Kinesis, Pub/Sub, Event Hubs, Flink, Spark Structured Streaming, Iceberg, Delta Lake, Snowflake, BigQuery, Redshift, Databricks SQL, Redis, DynamoDB and Cassandra, and which box each one fills | **Names from my memory of what each is used for.** Products change. None of them ran | none |

## Screens looked at

I looked at the screens below in Chromium, at 1440 by 900 unless a size is given. For each one I read the text, and looked for words that are cut off or broken in the middle, a table, a diagram or a lab that leaves its box, a label that says the wrong thing, and a number that differs from the lesson. A screen that is not listed here was checked by the tests above and was not looked at.

| Part | Screens |
| --- | --- |
| Start | The welcome screen, the map (last step), the events table, the replay of the generator and the table "Junior or senior: what changes" |
| 1 Ask, then size it | The replay of the traffic program, the table of peaks, the size lab in two states, the ladder table, the replay and the table of the eleven formats, the size bug hunt, the ordering game, the code of `formats.py`, the format decision, the coding round, an interview question and the recap |
| 2 Batch, stream or both | The flow (last step), the queue lab in three states, the replay of the backlog, the incident of a dashboard that is behind, the window lab, the table and the replay of the windows, the window bug hunt and the code of `windows.py` |
| 3 Store it and serve it | The layout lab (folders, sort order and erasing one user), the flow, the replays of the layouts, of compaction and of skew, the tables of skew, file size and serving, the code of `layout.py` and the sort decision |
| 4 Correct, and safe to repeat | The flow, the replay of the four designs and its table, the table of reruns and the replay of the four writes, the table of late arrivals, the table of the four ways to copy a database table, the incident of doubled revenue, the crash lab and the code of `semantics.py` |
| 5 Run it, secure it, pay for it | The flow, the table of signals, the talk about targets, the replay of the volume check and the code of `volume.py`, the table of alert rules, the alert lab, the table of levers, the cost lab, the security table and the table of the four ways to survive the loss of a data center |
| 6 Four designs | The four flows, the table of numbers of the clickstream, the replay and the code of `stores.py`, the table of store rules, the table of leaks and the table of what breaks first |
| 7 Boss round | The introduction, the first drill, the decision, the tool table, the paper round, the scorecard and the cheat sheet |
| Phone, 390 by 844 | The welcome screen, the size lab, the table of the four ways to survive the loss of a data center, a flow, a mock question and the window lab |

Looking found five defects that the tests did not, and each is fixed:

- **Words broken in the middle in five tables.** The disaster recovery table printed `Lowe` and `st`, and the tables of the two levels, of the ladder, of the patterns and of the tools did the same with `Requirements`, `2,982,725,000`, `Clickstream` and `Orchestrator`. The cause was in the stylesheet that every course shares: a table cell was allowed to break a word anywhere. Screens 981 pixels wide or wider now keep a word whole, and a header may wrap at a space (see `verify/INTEGRATION.md`), and `node dev/table-fit.js` checks every tutorial for a split word. I looked at the five tables again at 1440 and 1100, and at the four tables that were still wider than their box at 1366.
- **The last label of the chart of the queue lab was cut off** at the right edge. It now ends at the edge.
- **A sentence of the layout lab read "In sorted by user order".** It now says "When the file is sorted by user".
- **The alert lab put the label "Computed" in front of advice.** The label now covers only what the page works out, and the advice follows without it.
- **The paper round started with "Coding round. Read the problem".** It now says "Paper round" and names the six headings.

The tests found three more defects before I looked: the "$0.1 an hour" wording of the cost lab (the browser test of the labs), a wrong sentence in the explanation of the coding round (the run of the coding round), and the sizing of orders for today (the verifier).

## Files

```
system-design/
  index.html, css/system-design.css   the page and its colours
  js/config.js                        the course settings: Coach Dara, the paths, the levels
  js/helpers.js                       reads the recording and stops with a message when a number is missing
  js/graphs.js                        8 diagram specs
  js/widgets.js                       the 7 labs
  js/coach-dara.js                    the drawing of the coach
  js/content/                         one file per mission, 00 to 07
  js/real.js                          the recording: files, texts, tables and counts written by capture_sd.py
  verify/project/                     the Brewline programs that ran: events (the generator), traffic, formats, layout, skew, backlog, windows, semantics, backfill, features, volume and stores
  verify/sdlib.py                     helpers of the recorder: running the programs and the writer of js/real.js
  verify/capture_sd.py                runs the programs and writes js/real.js
  verify/verify_system_design.py      worked out again in plain Python, bug hunts run, coding round run, numbers typed by hand, controls and, with --recapture, records again and compares
  verify/e2e_labs.js                  drives the seven labs in Chromium
  verify/dump_sd.js                   lists the code, the commands and the strings of the course for verify_system_design.py
  verify/requirements.txt             what the machine needs
  verify/INTEGRATION.md               what the hub page, the root README and package.json needed
```

## Run the checks

```bash
python3 -m venv sd-env && sd-env/bin/pip install -r system-design/verify/requirements.txt
sd-env/bin/python system-design/verify/verify_system_design.py                # work the numbers out again, run the bug hunts and the coding round, run the controls
sd-env/bin/python system-design/verify/verify_system_design.py --recapture    # also record everything again and compare with js/real.js
sd-env/bin/python system-design/verify/capture_sd.py                          # write a new system-design/js/real.js
node dev/lint-content.js system-design && node dev/e2e.js system-design      # lint and interaction test
node dev/smoke.js system-design --path all                                    # walk every frame
node dev/diagram-fit.js system-design                                         # does every diagram label fit its box
node system-design/verify/e2e_labs.js                                         # the seven labs in a browser
```
