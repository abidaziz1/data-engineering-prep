# First release: what changed, and how to judge it

Review branch: `claude/first-release-pilot`. The public site still runs commit `1462e7b`. Nothing on this branch is published until you merge it into `claude/snowflake-tutorial`.

This version stays as it is for the trial, so your testers see one fixed site. The next improvements are on their own branch, `claude/second-round`, which starts from this one.

To try it, get the branch:

```bash
git clone --depth 1 -b claude/first-release-pilot https://github.com/abidaziz1/data-engineering-prep.git dep-review
```

Start a small server, then open `http://localhost:8000`:

```bash
cd dep-review && python3 -m http.server 8000
```

You can also double-click `index.html`. Everything works that way except typed SQL in the new case, because browsers do not start that engine from a plain file. The ready queries still work.

## What I found

I ran commit `1462e7b`, the one that GitHub Pages serves, inside a `/data-engineering-prep/` folder like the public site.

| You reported | Result |
| --- | --- |
| Learning paths resolve inside an extra `/paths/` folder | Confirmed. All 70 links on 9 paths gave 404. The old test removed the prefix before it compared, so it could not see this |
| The privacy link is broken on Learning paths and Interview drill | Confirmed on both |
| Play all steps stops after one step and keeps showing Pause | Confirmed. The redraw of each step cancelled the timer |
| "sql" puts the SQL course tenth of 13, "duplicate rows" and "my dashboard is wrong" find nothing | Confirmed |
| Tab skips the answer lines in the bug hunt | Confirmed in all courses, because they share the code |
| A recap gives its badge on arrival, and a missed answer scores a point in one mock and none in the other | Confirmed |

I also found these:

- The front page scrolled sideways by 40 pixels on a 320-pixel screen.
- Two lessons were out of date. Microsoft Fabric now gives new workspaces Runtime 2.0. The Delta Lake isolation level `WriteSerializable` exists on Databricks only, and the lessons said that open-source Delta has it too.
- `make day-1` in the ELT project failed on a fresh clone, because the Makefile looked for its tools in the wrong folder. **The published repository still has this fault until you merge.**

`Data-Engineering-Prep-Fixes.patch` and `Brewline-SQL-Lab.html` were not attached. I wrote the repairs and the lab from your description.

## Before and after

| | Desktop, 1280 pixels | Phone, 390 pixels |
| --- | --- | --- |
| Front page | ![Front page on a desktop, before and after](first-release/front-desktop.jpg) | ![Front page on a phone, before and after](first-release/front-phone.jpg) |
| Search for "duplicate rows" | ![Search on a desktop, before and after](first-release/search-desktop.jpg) | ![Search on a phone, before and after](first-release/search-phone.jpg) |
| Learning paths | ![Learning paths on a desktop, before and after](first-release/paths-desktop.jpg) | ![Learning paths on a phone, before and after](first-release/paths-phone.jpg) |
| Bug hunt with the Tab key | ![Bug hunt on a desktop, before and after](first-release/bug-desktop.jpg) | ![Bug hunt on a phone, before and after](first-release/bug-phone.jpg) |
| The 18.50 question | ![The older lab and the new case on a desktop](first-release/case-desktop.jpg) | ![The older lab and the new case on a phone](first-release/case-phone.jpg) |

## What changed

| Part | Now | Main files | Test |
| --- | --- | --- | --- |
| Repairs | Every path link, privacy link and old bookmark opens inside the project folder. Play all steps runs to the end, and lets go on Pause, Next, Back, Map or leaving. A Senior who opens a Junior link sees which path is active and can switch | `paths/paths.js`, `shared/js/analytics.js`, `shared/js/app.js`, `shared/js/graph.js` | `dev/routes-test.js` |
| Front page | Your headline and your four actions. One Continue and one Try again. Four entries by experience. Foundations is the first path and starts with the sales report. Git comes later, when there is a fix to save | `index.html`, `shared/js/hub.js`, `paths/` | `dev/library-test.js` |
| Search | Titles first, then missions, plain words, symptoms, errors and projects. "Duplicate rows" asks when the total grew: after a join, or after a second run. An empty result still offers a next step. The index loads when you use the box, and your words are never sent | `shared/js/find.js`, `dev/search-topics.js`, `shared/data/search.js` | `dev/search-test.js` |
| The case | **Why is the sales report 18.50 too high?** No code, then real SQL in the browser, `SUM(DISTINCT)` failing on a second order of 18.50, one sentence, a shipping retry, a late payment and a gate. Answers are judged by their rows on changed tables, so any correct SQL passes. "Words on this screen" explains terms with rows | `sales-report/`, `shared/js/sql-lab.js`, `shared/js/sql-worker.js`, `shared/vendor/sql.js/` | `sales-report/verify/` |
| Practice record | Tried, Solved with help, Solved independently, Reviewed later. The recap badge needs solved tasks, and badges already earned stay. One scale for both mocks: Clear 1, Partly a half, Missed 0, and unrated questions are named apart. "Interview ready" is gone. A right answer after a hint, or one chosen from the ready queries, counts as Solved with help (repaired on 25 December: it was saved as independent when the help came first) | `shared/js/evidence.js`, `shared/js/render2.js`, `drill/drill.js` | `dev/evidence-test.js` |
| Projects | One page with both ways in for each project, and a pack that the learner writes and downloads | `projects/index.html`, `shared/js/pack.js` | `dev/evidence-test.js` |
| Progress file | Save, load, add or replace. The file has a version, and adding one never removes a better result | `shared/js/progress.js` | `dev/evidence-test.js` |
| What was run | The first screen of each course says what ran, what stood in, what did not run, and what was checked with the vendor, with dates. Each screen has a "Report a problem" link that carries the lesson name only | `shared/data/checked.js`, `shared/js/app.js` | `dev/evidence-test.js` |
| Access | Bug hunt lines are buttons, focus stays in place after an answer, scroll areas can be reached with Tab, the header wraps at 200% text, and reduced motion is respected | `shared/css/app.css`, `shared/js/app.js` | `dev/access-test.js` |

## Tests

Every number below comes from the code of this branch, on 25 December 2026.

| What ran | Result |
|---|---|
| `dev/e2e.js`: walks each course with mouse and keyboard, answers every task, reloads | 35 courses, 35,197 checks, 0 failed |
| `*/verify/e2e_labs.js`: the labs of the courses that have them | 24 courses, 16,086 checks, 0 failed |
| `dev/smoke.js`: opens every screen and looks for errors, cut text and text below the minimum size | 35 courses, 21,062 screens, 0 findings |
| `dev/routes-test.js`, `search-test.js`, `evidence-test.js`, `library-test.js`, `analytics-test.js`, `analytics-detail-test.js` | 486 + 1,196 + 302 + 345 + 324 + 105 = 2,758 checks, 0 failed |
| `dev/access-test.js` with the axe rules for WCAG 2.2 A and AA, 320 pixels, 400% zoom, text at 200%, keyboard, reduced motion, slow connection | 21 screens, 207 checks, 0 failed |
| `sales-report/verify/check_browser.js`: the case, with real SQL typed into the box | 111 checks, 0 failed |
| `sales-report/verify/capture_sales.py --check`: the recorded answers again | the same on DuckDB 2.0.1, PostgreSQL 16.15 and SQLite 3.53.1 |
| `dev/lint-content.js`, `dev/build-library.js --check`, `dev/step-numbers.js` | clean, current (35 tutorials, 1,279 questions), 777 diagram steps with 0 wrong numbers |

**What failed on the way.** The first full run had 94 parts and 4 of them failed: three walks (sales-report, table-formats, sql) and one text size (sales-report). I repaired the causes and ran those parts again, plus the courses that share the changed files. All 18 repeats passed.

**Two style clashes.** The shared labels of the new screens changed the look of three older labs. `dev/style-diff.js` is new and finds such clashes: it compares every screen with the published version. Over 14,210 screens in the 34 older courses, one difference is left, and it is meant to be there (the lines of a bug hunt are buttons now, with their text on the left).

**The checks that courses and projects bring along** (`*/verify/verify_*.py`) ran as well:

- Clean: the ELT, CDC and lakehouse projects, table formats, Fabric, BI, SQL, Databricks (without `--recapture`) and AWS (offline).
- SQL is clean with the versions of its recording (DuckDB 2.0.0, sqlglot 30.31.0). With DuckDB 2.0.1 and sqlglot 30.41.0 it reports 10 differences, and it did so before this release too. The lessons name their versions.
- dbt reports 6 tables, on this branch and on the published version alike. The coding rounds show excerpts such as "first 5 rows", and the check knows whole tables only. I compared them by hand: five are part of a table that dbt wrote, and the sixth describes a model in words.

**From a fresh copy.** A clone took 2.5 seconds and 49 MB. The ELT project was set up in 54 seconds (754 MB) and the lakehouse project in 49 seconds (483 MB). In the published version `make setup` of the ELT project fails, and this branch repairs it. I tested the rollback in both directions: progress saved with the new version opens in the old one, and the other way round.

## Cost and hosting

**Recurring cost: 0.** There is no new account, key, service or subscription. The SQL engine is a file in the repository (sql.js, MIT license).

**Stay on GitHub Pages.** The numbers are far from [its published limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits):

| | This branch | Limit |
| --- | --- | --- |
| Size of the site | about 32 MB | 1 GB |
| First visit: front page, then the case with SQL | 0.8 MB compressed, 1.3 MB if nothing is compressed | 100 GB a month (soft) |
| So a month can hold | 78,000 to 125,000 first visits | |

I cannot see your traffic. You can: open your GoatCounter report and read the visits of the last 30 days. Below about 50,000 there is nothing to decide.

Hostinger would earn its place for one thing: video. A clip of 5 MB that is watched 20,000 times uses the whole 100 GB. If you reach that, put only the clips on Hostinger and leave the pages where they are. Progress in a browser belongs to one web address, so moving the pages would hide everybody's saved work until they load a progress file, and old bookmarks would need redirects. Use clips that you made or have written permission to publish.

You can check these in the Hostinger account without sharing a password: the renewal price and date, the monthly transfer, the limit on the number of files, and whether a domain is included.

## What is not tested, and what is not done

- **No person has tried it.** All results come from Chromium and from tools. [The trial plan](TRIAL.md) has your targets and a note sheet.
- No screen reader, no Safari, no Firefox and no real phone. The axe rules pass on 21 screens, and a tool finds only a part of the problems.
- I did not open the public site, because this environment blocks its address. GitHub's deployment record names commit `1462e7b`.
- The CDC project was not installed from zero, so its page says that the setup time is not measured. The ELT and lakehouse projects were.
- Vendor claims: AWS prices, Fabric, Delta Lake and Iceberg defaults were checked on 25 December 2026. Other courses say "No review of the vendor pages is recorded".
- **Left for after the trial:** a translation (learners choose the language), video clips, more cases (a late event after a deletion, a cloud query that scanned too much, and a full case about a doubled load, which has only a short incident now) and a wider redesign.

## How to roll back

Before you merge, there is nothing to undo: close or delete the branch.

After a merge through a pull request, open that pull request on GitHub and press **Revert**, then merge the pull request that GitHub makes for you. GitHub Pages publishes the old site again. The same thing on the command line, for a merge commit:

```bash
git revert -m 1 <merge commit>
```

I tested saved work in both directions, in one browser: old site, new site, old site, new site. Position, points, answers and badges survived each time. One thing is lost on the way back: the old site drops the "with help" and "independently" marks. The answers themselves stay.
