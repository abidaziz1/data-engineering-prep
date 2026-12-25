# Second round: the plan

This file says what comes after the first release, in which order, and how far each step is. The first release lives on `claude/first-release-pilot` and stays as it is until people have tried it. Everything below was built on `claude/second-round`, which starts from that branch. The second round is published on the live branch (commit 4318135). Work after that waits on `claude/second-round` until it is approved.

## What I measured first

I counted before I chose. These numbers come from the source on 25 December 2026.

| What | Number |
|---|---|
| Courses, screens | 35 courses, 8,984 screens |
| Coding rounds that ask you for an answer | 116: 59 in SQL, 42 in Python, 15 in other languages |
| Coding rounds that could check what you typed | 1, in the sales report case |
| Courses that open again without a connection | 0 |
| Fonts on a first visit | five TTF files, about 410 KB |
| Pages with a picture and a title for a shared link | 0 of 41 |
| Checks that run by themselves when the code changes | 0 |

One line stands out. The library asks for code 116 times and could judge it once. A learner who only compares their text with a model answer never sees the row that proves them wrong. So the first two steps make the code run.

## The steps

| Step | What you get | How it is checked | Status |
|---|---|---|---|
| 1. Type SQL in the SQL course | 39 of 41 coding rounds run your query in the browser, on the tables of the screen and on one or two changed versions. A wrong query shows the row that proves it. Two rounds stay on paper and say why | 1,628 checks. Every ready answer ran on DuckDB, PostgreSQL and SQLite | Done |
| 2. Run Python in the Python rounds | 27 of 42 rounds run your code, in seven courses. Python loads on the first Run, about 6 MB. 15 rounds need Spark, DuckDB, a server or threads, stay on paper and say why | 877 checks. 135 runs in the browser gave the same result as on CPython | Done |
| 3. SQL desk | One free page with 14 Brewline tables and 12 questions with checked rows. You can also run a whole script, on fresh tables every time. Your queries stay on your device and go into the progress file | 81 checks. Every answer gives the recorded rows on DuckDB and SQLite, and again in the browser | Done |
| 4. Practice terminal | Eight jobs on CSV files and a load log, with `grep`, `sort`, `cut`, `uniq`, `find`, `chmod` and pipes. A typed-in answer is refused, because the same commands must work on a second day's files | About 280 lines compared with real bash (991 checks), and 196 checks of the jobs and the page | Done |
| 5. Lighter fonts, and courses that open offline | Fonts of less than half the size. A course that you opened once, or kept on purpose, opens again on a train | `node dev/offline-test.js`: the server is switched off, 72 checks, SQL and Python run, and `--walk` opens all 8,984 screens | Done |
| 6. Links that explain themselves | A title and a picture when somebody shares a page. A helpful page for a wrong address | `node dev/meta-test.js`: all 43 pages have a title, an address and a picture, and 31 checks pass | Done |
| 7. Checks on GitHub | The tests run for every push to a review branch and for every pull request. They publish nothing and cost nothing on a public repository | `.github/workflows/checks.yml`; see the run on the Actions tab | Done |
| 8. A second case | "The report doubled after a retry", built like the sales report case: see it, repair it without code, repair it in SQL, explain it | 52 checks in a browser. Every ready answer that is wrong fails on at least one night | Done |

What step 5 added:

- The five fonts went from 419 KB to 137 KB. On a 400 kbit/s connection the sales report case can be used after 11.9 s instead of 14.4 s.
- Pages that you open are saved on your device, and `offline/index.html` keeps whole courses. Everything together is about 30 MB.
- The network comes first, so a new version shows at once. A copy is used when the network fails or says nothing for 5 seconds.
- Not tried on a real phone, in Safari or in Firefox. To remove the worker later, follow `docs/OFFLINE.md`.

What step 6 added:

- A shared link now shows a title, one line and a 1200 by 630 picture. `sitemap.xml` lists the 43 pages.
- A wrong address now gets a page that guesses what you meant. `paths/sql/`, one of the links that used to break, offers the SQL tutorial and keeps your track and bookmark. Search words go after `#`, so no server receives them.
- Not checked: how the preview looks in a real chat app, and the new page on the real GitHub Pages. Both need publishing. GitHub Pages does not read a `robots.txt` below a project folder, so there is none.

What step 7 added:

- Four jobs on GitHub: generated files and recordings, the pages, every screen and lab of the 36 tutorials, and diagrams and tables.
- Writing it turned up a real gap. The sales report's browser check had failed since step 5, and I had not run it then: the test blocked the SQL engine in a way the new service worker could get around. The page itself was fine. The check is fixed, and a second one now covers a failed download with the worker on.
- Not run on GitHub: the other `verify/*.py` checks, which each need a large setup of their own.
- The first two runs failed on things my machine hid: a PostgreSQL user name, rows in another order on an older SQLite, and a few diagram labels that a different machine drew wider. The third run passed all nine jobs.

What step 8 added:

- `retry-case/`: a job wrote nine rows, failed on its last step and ran again. You choose how it should write, then fix it in SQL. Your statements run on a first run, a retry, a correction and a refused row.
- Recording it showed something worth teaching: two copies of the "safe" job at the same moment still give 18 rows and 254.00 on PostgreSQL. A lock, or one run at a time, gives 9 rows.
- No person has tried it yet. The plan was to watch people finish the first case before building a second one. I built it on your request to keep going, and its wording will need their correction too.

Also done between steps 3 and 4: the mission map fits a 320 pixel screen, the terminal buttons wrap with large text, and a mission that has only reading screens gives a "Reading badge" instead of a "Practice badge".

The numbering follows the order of work. The security site has its own plan in its own repository.

## What I left out, and why

- **More courses.** 35 is plenty. The question is whether a beginner finishes one.
- **A redesign.** You asked to see learners use the site first. I agree.
- **A dark theme.** Pleasant, and nobody gets stuck without it.
- **Accounts, rankings and a public profile.** They need a server, a privacy policy and somebody to answer mail. Progress in your browser, with a file to keep it, does the job.
- **A chat assistant.** Somebody would have to pay for each question, and the site promises to be free.

## Cost and way back

Every step runs in the browser of the reader. No step adds a server, an account, a key or a bill. The two engines add files to the repository: SQLite is about 0.7 MB and Python is 7.4 MB. A browser downloads about 6.3 MB for Python. A reader downloads an engine only when they start a round that needs it.

Each step is its own commit or a small group of commits, so `git revert` takes back one step and leaves the others.
