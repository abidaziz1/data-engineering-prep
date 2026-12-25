/* Mission 3: explain it, handle the morning, and meet the case that a transaction alone does not solve. */
(function () {
  var B = LAB.b, S = LAB.retry, m = S.money, ONE = S.shown('runs')[0], TWO = S.shown('runs')[1], OV = S.shown('overlap');
  S.expect(OV.plain[0] === 18 && OV.plain[1] === 254 && OV.locked[0] === 9 && OV.locked[1] === 127, 'two overlapping jobs give 18 rows, and 9 rows with a lock');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Explain it, and handle the morning', short: 'Explain', blurb: 'One sentence, the order of the morning, and your note', minutes: 9,
    goals: ['Explain in one sentence why a number doubled', 'Put the steps of a bad morning in a safe order', 'Say how you prove that a load is safe to run again'],
    say: 'You can fix it. Now explain it, and think about the morning itself: people are waiting for a number.',
    scenes: [
      B.qa({
        id: 'm3-say', t: 1, tag: 'Loading data', secs: 25, shortLabel: 'One good sentence',
        say: 'Your manager is not a data person. Say in one sentence why the number was exactly double. Say it out loud where nobody listens, or write it down. Any language is fine.',
        q: 'The report said 254.00 and the register said 127.00. Why exactly double? Tell me in one sentence.',
        pts: ['The job had written its rows when it failed', 'It ran again', 'It only adds rows, and does not look at what is there', 'What you changed: a second run is harmless now'],
        short: '"The night job wrote the sales, failed on its last step and ran again, and because it only adds rows, every order was counted twice. It now replaces the rows as one step, so a second run changes nothing."\n\nYour own words are better than mine. Check only that the four points below are there.',
        fu: [['How do you know it was a retry and not a join?', 'A join repeats only the orders that match more than one row. Here every order has two copies, and the job log shows two runs.'], ['Why did the job write before it failed?', 'Writing the rows and sending the message are two steps. The first one was finished and saved before the second one failed.']],
        trap: 'Saying "the job ran twice" and stopping there. Jobs run again all the time. The mistake is a job that is not safe to run twice.',
        real: 'Find one job at your work that runs on a schedule. What happens to its table if it runs two times tonight?'
      }),
      B.order({
        id: 'm3-order', t: 1, title: 'The order of the morning', q: 'It is early, and a report is double. Put the steps in a safe order.',
        items: ['Warn the people who read the report not to use the number yet', 'Count rows and different orders, and read the job log', 'Keep a copy of the doubled table', 'Build the report again from the orders, inside one transaction', 'Change the job so that a second run is harmless', 'Run the job two times on purpose, and compare with the register'],
        why: 'People first, because they may act on the number. Find the cause before you repair, or you repair the wrong thing. Keep the evidence. Repair the table, then the job, and then prove it.'
      }),
      B.decide({
        id: 'm3-dec', t: 2, title: 'Decision: 07:15, and finance opens at 08:00',
        scenario: 'The report says ' + m(TWO[2]) + ' and the register says ' + m(ONE[2]) + '. The job is not changed yet. Finance opens the dashboard in 45 minutes. What do you do?',
        opts: [
          { t: 'Build the report again from the orders in one transaction, and tell finance what happened', d: 'The source is right, so build from the source.', lose: '' },
          { t: 'Divide the total on the dashboard by two until tomorrow', d: 'Quick, and the number looks right.', lose: 'It is right only while every order has two copies. A third run or a corrected order makes it wrong, and nobody knows why.' },
          { t: 'Delete the rows of the second run by hand', d: 'The first run stays.', lose: 'It works when both runs are exact copies. When a total was corrected between them, you keep the old one.' },
          { t: 'Run the job again and see', d: 'It was green the second time.', lose: 'The job still adds rows. The report would say ' + m(3 * ONE[2]) + '.' }
        ],
        pick: 0,
        why: 'The orders are right, so the report can be built from them again. One transaction means that readers see the old rows or the new ones, never half. Change the job before tonight.',
        when: 'If the source rows changed or are gone, keep the newest row of each order from the run log, and write down that you did.'
      }),
      B.qa({
        id: 'm3-safe', t: 2, tag: 'Pipelines', secs: 60,
        q: 'How do you make a nightly load safe to run again, and how do you show that it is?',
        pts: ['The load replaces the rows it owns, such as one day, in place of adding to them', 'Delete and insert are one transaction', 'Only one copy of the job runs at a time', 'A check after the load: one row for each order, and the total agrees with the source', 'A test: run it two times and compare'],
        short: 'I make each run own a clear slice, usually one day. The run replaces that slice inside one transaction, so a second run gives the same rows, and a failed run leaves the old ones. I allow one run at a time, because two runs that overlap can still double the rows. After the load I check that each order appears once and that the total agrees with the source. To show it, I run the job twice on a test copy and compare.',
        fu: [['What if the table is very large?', 'I replace one day or one partition, not the whole table. Many warehouses can overwrite a partition as one step.'], ['Would a unique key on the order number not be enough?', 'It is a good second guard: the retry then fails in place of doubling. The job still stops with an error, so it is not safe to run again. Some cloud warehouses accept a key and do not enforce it, so check yours.']],
        trap: 'Saying "we use transactions" and stopping there. A transaction does not stop two runs that overlap.',
        real: 'Which of your loads can you run again tonight without asking anyone?'
      }),
      B.incident({
        id: 'm3-two', t: 3, time: '09:40', title: 'Incident: double again, with the safe job',
        alert: 'The job deletes and inserts inside one transaction. This morning the report says ' + m(TWO[2]) + ' again. The log shows two runs that started one second apart: a person pressed "Run now" as the schedule fired.',
        clues: ['Both runs are green.', 'Each run used BEGIN, DELETE, INSERT and COMMIT.', 'The database is PostgreSQL with its default settings.'],
        opts: [
          { t: 'The transaction does not work', fb: 'Each transaction did what it says: all of its changes happened together.' },
          { t: 'The second DELETE did not see the rows that the first run was still writing', fb: '' },
          { t: 'A join repeats the rows', fb: 'The job has no join, and every order has two copies.' },
          { t: 'The scheduler retried a failed run', fb: 'The log shows no failure. Two runs started on their own.' }
        ],
        best: 1,
        why: 'The second DELETE looks at the rows that were there when it started: the old ones. It waits for the first run, finds those rows gone, and deletes nothing. The new rows of the first run were not there when it started, so it leaves them and adds its own. I ran it on PostgreSQL 16: ' + OV.plain[0] + ' rows. With a lock at the start of each run: ' + OV.locked[0] + ' rows.',
        checks: [['Compare the start times', 'One second apart. The second run started before the first one committed.'], ['Read the settings of the database', 'Read committed, the default of PostgreSQL: a statement sees what was committed before it started.'], ['Start the two jobs together on a test copy', OV.plain[0] + ' rows without a lock, ' + OV.locked[0] + ' rows with one.']],
        tell: 'Our load ran inside a transaction and still doubled the report, because a manual run overlapped the scheduled one. Under read committed, the second DELETE did not see the rows that the first run was about to add. I reproduced it with two connections, added a lock at the start of the job, and set the scheduler to allow one run at a time.',
        prevent: ['Allow one run of this job at a time in the scheduler.', 'Take a lock as the first statement of the transaction: `LOCK TABLE report IN EXCLUSIVE MODE`. Readers can still read.', 'Keep the check that each order appears one time.']
      }),
      B.widget({
        id: 'm3-note', t: 1, src: 'rec', kind: 'note', title: 'Write your incident note',
        say: 'Write four short answers. A good team keeps this note after a mistake. It is also a true story for an interview, as long as you say that it was practice.',
        lead: 'Use your own words. Any language is fine. Your last SQL is added to the file.',
        file: { name: 'incident-note-retry.md', title: 'Incident note: the sales report doubled after a retry (practice case, Brewline)' },
        fields: [
          { id: 'saw', h: 'What did people see?', t: 'Which number was wrong, and which number did you trust?' },
          { id: 'cause', h: 'What was the cause?', t: 'What did the job do the second time?' },
          { id: 'fix', h: 'What did you change?', t: 'One or two sentences.' },
          { id: 'next', h: 'How do you know that it will not happen again?', t: 'What did you run, and what stops two runs at the same time?' }
        ],
        more: function (st) {
          var a = (st.ans || {})['m2-load'] || {}, b = (st.ans || {})['m2-clean'] || {}, out = '';
          if (a.sql) out += '## My job\n\n```sql\n' + a.sql.trim() + '\n```\n\n';
          if (b.sql) out += '## My repair query\n\n```sql\n' + b.sql.trim() + '\n```\n\n';
          return out + 'Practice case with made-up data from Data Engineering Prep.\n';
        }
      }),
      B.widget({
        id: 'm3-next', t: 1, src: 'rec', kind: 'nexts', title: 'Where you meet it again',
        say: 'Choose one. Each link opens the exact screen, and your place here is saved.',
        items: [
          { t: 'Airflow: which loads are safe to repeat?', href: '../airflow/index.html?path=junior#m4-w-idem:0', d: 'Try several ways to load, and run each one twice.', m: '5 minutes. No install.' },
          { t: 'The other case: a report 18.50 too high', href: '../sales-report/index.html?path=junior#m1-see:0', d: 'A little too high has another cause than exactly double: a join that repeats an order.', m: '5 minutes. No code to start.' },
          { t: 'Project: load, test and publish', href: '../project-elt/index.html', d: 'A full pipeline for Brewline, with checks that stop a bad day. Read it here, or run it on your computer.', m: 'About one hour to read. Python for the local run.' }
        ]
      }),
      B.recap({
        id: 'm3-recap', n: 3, badge: 'Case Closed', color: '#A7F3D0',
        pts: ['Exactly double: count the copies of each order, and read the job log.', 'Warn the readers first, then find the cause, then repair.', 'A safe load replaces the rows it owns, as one step.', 'A transaction does not stop two runs that overlap. Allow one at a time, or lock.', 'Prove it: run the job twice and compare.'],
        lines: ['I run a new load two times before I trust it.', 'One transaction, one run at a time, and a check after it.']
      })
    ]
  });
})();
