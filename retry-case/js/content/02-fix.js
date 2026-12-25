/* Mission 2: the same repair in SQL. Make the job safe, then give the right total from the doubled rows. */
(function () {
  var B = LAB.b, S = LAB.retry, m = S.money, LOAD = S.task('load').start, TWO = S.shown('runs')[1];
  var BUG = ['BEGIN;', 'DELETE FROM report;', 'COMMIT;', '', 'INSERT INTO report (order_id, total)', 'SELECT order_id, total', 'FROM orders', "WHERE status = 'paid';"].join('\n');
  S.expect(S.task('clean').expect.two[0][0] === 127 && S.task('clean').expect.newer[0][0] === 125, 'the right total of the doubled table is 127.00, and 125.00 after the correction');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Fix it with SQL', short: 'Fix it', blurb: 'Make the job safe, then repair the number', minutes: 10,
    goals: ['Read the statement behind the job', 'Change it so that a second run is harmless', 'Get the right total out of a table that was loaded twice'],
    say: 'Now the same repair in SQL. You will read the job, change it, and I run your statements against four nights. New to SQL? Read along, and choose a ready answer in place of typing.',
    scenes: [
      B.sql({
        id: 'm2-job', t: 1, src: 'rec', title: 'The job behind the report', file: 'load_report.sql', code: LOAD, ctx: { wh: 'DuckDB', db: 'brewline' },
        result: { cols: ['rows', 'total'], rows: [[String(TWO[0]), m(TWO[2])]], msg: 'the report after two runs' },
        steps: [
          { say: 'This is the whole job. One statement reads the orders and writes them into the report.' },
          { say: 'INSERT adds rows. It does not look at the rows that are in the report already. **This is the line that makes a retry dangerous.**', lines: S.span(LOAD, /^INSERT/) },
          { say: 'The SELECT reads the paid orders. It returns the same nine rows every time, which is right.', lines: S.span(LOAD, /^SELECT/, /^WHERE/) },
          { say: 'Run it two times and the report holds ' + TWO[0] + ' rows and says ' + m(TWO[2]) + '. No error message appears.', run: true }
        ],
        note: 'These rows were recorded on DuckDB, PostgreSQL and SQLite. All three said the same.'
      }),
      B.widget({
        id: 'm2-load', t: 1, src: 'rec', kind: 'sqltask', key: 'load', task: true, title: 'Your turn: make the job safe to run again',
        q: 'Change the statements so that the report is right after one run, after two runs, after a correction and after a failed run.',
        lead: 'The report holds one row for each paid order. You may write several statements, separated by `;`.',
        say: 'Your turn. You may write more than one statement. I run them on fresh tables for each of the four nights, and on one night I run them two times.',
        hints: ['The job can empty the report before it writes. Which statement removes rows?', 'Two statements can still leave a gap: the delete works and the insert fails. Which two words make them one step?', 'Write `BEGIN;` first, then `DELETE FROM report;`, then your INSERT, then `COMMIT;`.'],
        wrong: function (c) {
          if (!c.rows.length) return 'The report is empty. The old rows were removed, and the new rows did not arrive.';
          if (c.rows.length === 18) return '18 rows for 9 orders. The second run added everything again.';
          if (c.rows.length > 9) return c.rows.length + ' rows. The rows of the run before are still there, with the new ones on top.';
          return 'Compare the marked rows with the orders. Which row is old, and which one is missing?';
        },
        almost: 'It is right on a quiet night. Read the first wrong night, and ask what your statements do with the rows that are already in the report.',
        why: 'The report is emptied and filled as one step. A second run gives the same rows, a correction shows up, and a failed run leaves the old numbers for readers.',
        how: 'This is the simplest safe load. On a large table you replace one day or one partition in the same way.',
        cheer: 'You made a job safe to run again.'
      }),
      B.widget({
        id: 'm2-clean', t: 1, src: 'rec', kind: 'sqltask', key: 'clean', task: true, title: 'Give finance the right total now',
        q: 'The table `report_log` holds every row that the job wrote, with the number of the run. Return the right total as `sales`.',
        lead: 'Count each order one time. When an order changed between two runs, the newer row counts.',
        say: 'The job is safe for tonight. This morning the rows are still double, and finance wants a number. Write the query that gives it, without changing the table.',
        hints: ['Each order should count one time. Which of its rows do you want to keep?', 'Number the rows of each order from the newest run down: `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY run_no DESC)`.', 'Put that into a subquery, call the number `n`, and add up `total` where `n = 1`.'],
        wrong: function (c) {
          var v = c.rows.length === 1 ? c.rows[0][0] : null;
          if (c.rows.length > 1) return 'Your query returns ' + c.rows.length + ' rows. Finance needs one number.';
          if (v === 254) return 'Still 254.00. Each order is added two times.';
          return 'The right total is 127.00 for this table. Ask which rows your query adds.';
        },
        almost: 'It is right this morning and wrong after another kind of night. Read the first wrong case.',
        why: 'It keeps one row for each order, the newest one. So the number of runs does not matter, a corrected total wins, and two orders with the same price both count.',
        later: 'This repairs the number on one morning. The job is what stops it happening again.',
        cheer: 'Right on every kind of night.'
      }),
      B.bug({
        id: 'm2-bug', t: 1, title: 'Bug hunt: the report was empty', q: 'A colleague made the job safe to run again. Then a broken row arrived one night, and readers saw an empty report. Choose the line that let that happen.',
        file: 'load_report.sql', lang: 'sql', code: BUG, bad: [S.span(BUG, /^COMMIT/)[0]],
        hint: 'From which line on are the old rows gone for everyone?',
        why: '`COMMIT` ends the transaction right after the DELETE. From then on the old rows are gone. The INSERT runs on its own, and when it fails there is nothing to go back to.',
        fix: ['BEGIN;', 'DELETE FROM report;', 'INSERT INTO report (order_id, total)', 'SELECT order_id, total', 'FROM orders', "WHERE status = 'paid';", 'COMMIT;'].join('\n'),
        cheer: 'The place of COMMIT is the whole point.'
      }),
      B.recap({
        id: 'm2-recap', n: 2, badge: 'Safe Writer', color: '#BBF7D0',
        pts: ['`INSERT` adds rows and never looks at what is there.', '`BEGIN`, delete, insert, `COMMIT`: all of it happens, or none.', 'When a run fails inside a transaction, readers keep the old rows.', 'To repair a doubled table, keep the **newest row of each order**.', 'Dividing by two is right only until the next kind of night.'],
        lines: ['I replace the rows as one step, so a retry changes nothing.', 'I repair the number from the rows, and then I repair the job.']
      })
    ]
  });
})();
