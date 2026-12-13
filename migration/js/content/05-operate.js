/* Mission 5: run the project. drift.py changes the extract four ways after the mapping was signed and asks which gate stops what: the extract check, the load itself, and a limit on the share of rejected rows.
   The tools, the code migration, the security of the data and the transfer time come from documentation and arithmetic, and are marked as such. No managed migration service ran. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, n = G.n, m = G.money;
  var CK = G.counts('check'), K = G.counts('drift'), E = G.counts('extract'), LG = G.counts('legacy'), CU = G.counts('cutover'), MX = G.counts('matrix').summary;
  var DR = {};
  (function () { var T = G.table('drift'); T.rows.forEach(function (r) { var o = {}; T.cols.forEach(function (c, j) { o[c] = r[j]; }); DR[o.key] = o; }); })();
  var U = DR.unchanged, COL = DR.column, REN = DR.rename, PT = DR.point, ISO = DR.iso;
  var LIM = K.limit, BASE = U['worst batch rejects (%)'].toFixed(1), WORST = ISO['worst batch rejects (%)'].toFixed(1);
  var BIND = /stops at batch 1 \| (Binder Error: .*?) \| rolled back/.exec(X('drift.run'));
  var STOPPED = ['column', 'rename', 'point', 'iso'].filter(function (k) { return DR[k]['extract check'] === 'rejected'; }).length;
  var HEAD = X('extract.customers.head').split('\n')[0].split('|');
  var BPO = E.orders_bytes / LG.orders_rows + (LG.lines / LG.orders_rows) * (E.lines_bytes / LG.lines);
  var B1 = 1e9 * BPO, MIN1 = B1 * 8 / (1e9 * 0.7) / 60, DAYS100 = 1e14 * 8 / (1e9 * 0.7) / 86400;

  G.expect(CK.drift_exit === 2 && /rows 300 of 300/.test(X('check.drift')) && /header differs/.test(X('check.drift')) && /sum_credit_limit ok/.test(X('check.drift')) && /extract rejected: 1 file/.test(X('check.drift')), 'the extract with a new column LOYALTY has all 300 rows and the right sum, and is rejected on its header with exit code 2');
  G.expect(U['extract check'] === 'accepted' && U.orders === 2924 && U['order lines'] === 7887 && U['rows that differ'] === 0 && U['worst batch rejects (%)'] === 2 && LIM === 5, 'the unchanged extract loads 2,924 orders and 7,887 lines, and its worst batch rejects 2.0%, under the example limit of 5%');
  G.expect(STOPPED === 3 && COL['rows that differ'] === 0 && PT['exit code'] === 0 && PT['rows that differ'] === 2924 && PT['sum of the totals'] === '136919390.00' && REN['exit code'] === 1 && REN['rows missing'] === 10811 && ISO['exit code'] === 0 && ISO.orders === 0 && ISO['first batch above the limit'] === 1 && ISO['orders rejected for it'] === 2940, 'the extract check stops 3 of 4 changes, a decimal point gives 2,924 orders a wrong total with exit code 0, and a new time format loads 0 orders with exit code 0');
  G.expect(!!BIND && /SELECT clause/.test(BIND[1]) && HEAD.indexOf('NAME') >= 0 && HEAD.indexOf('EMAIL') >= 0 && HEAD.indexOf('CITY') >= 0, 'a renamed column ends in a Binder Error about the SELECT clause, and customers.dat has a NAME, a CITY and an EMAIL');
  G.expect(MX['hashes reusing the mapping'] === 3 && MX['hashes from the files'] === 9 && CU.dual.join() === '6,7,0' && Math.round(BPO) === 155 && Math.round(MIN1) === 30 && Math.round(DAYS100) === 13, 'a check that reuses the mapping saw 3 of 9 faults and a check on the files saw 9 of 9, the dual run compared 7 days, an order with its lines takes 155 bytes, a billion orders take 30 minutes over 1 Gbit/s at 70%, and 100 TB take 13 days');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Run the project', short: 'Operate', blurb: 'An export that changes without warning, a limit on rejected rows, a tool or your own code, a transfer time, and data that stays safe', minutes: 50,
    focus: ['mon', 'src'],
    goals: [
      'Say which of three gates stops a change in the export: the **extract check**, the **load**, or a **limit on rejected rows**.',
      'Set a **limit on the rejected share** of a batch from a normal run.',
      'Split the work between a **managed migration service** and **your own code**, and say why.',
      'Estimate a **transfer time** with arithmetic, and name what it leaves out.',
      'Keep the **personal data** of a migration safe: encrypt, restrict, mask, delete.'
    ],
    say: 'The data moved and the checks pass. The project is still not over. BrewDesk will change its export, a colleague will ask whether to buy a tool, and security will ask where the extracts are. This mission is about running the project: what stops a change, what you buy, how long the copy takes, and what you delete at the end.',
    scenes: [
      B.term({
        id: 'm5-term-drift', t: 1, src: 'rec', title: 'BrewDesk adds a column after the mapping was signed',
        say: 'Two weeks after the mapping was signed, BrewDesk adds a column to `customers.dat`. Nobody tells you. This is the extract check of mission 1, run on the new file. Press Next.',
        lines: function () { return G.plain(X('check.drift')); },
        after: 'The file has **300** of **300** rows, and the sum of the credit limits is right. The only change is a new column, `LOYALTY`, at the end of the header. The check compares the header with the one in the signed mapping, says `header differs`, and **rejects the extract**: no row loads, and the program ends with exit code **' + CK.drift_exit + '**. Nothing is wrong with the data. Three teams signed the mapping, and the file no longer matches it.',
        afterKind: 'tip',
        doneSay: 'A column that nobody named is a question, and the check turns the question into a stop.'
      }),

      B.flow({
        id: 'm5-flow-gates', t: 1, src: 'rec', title: 'Three gates between a change in the export and the warehouse', g: 'gates', legend: true,
        steps: [
          { say: 'BrewDesk will change its export again, and it will not tell you. Three gates stand between the change and the warehouse, and each one sees a different kind of change. Press Next.', focus: ['brew', 'd1', 'd2', 'd3', 'wh', 'stop'], cap: 'No gate sees everything.' },
          { say: 'Step 1. BrewDesk writes the nightly export. Something in it is different from the night that the mapping was signed.', on: ['e1'], focus: ['brew', 'd1'], cap: 'Something changed.' },
          { say: 'Step 2. **Gate 1** is the extract check of mission 1: the rows, the header and one sum, against the control file and the signed mapping. In the next lab it stops **' + STOPPED + '** of **4** changes. A change in a column that the control file does not sum passes it.', on: ['e2'], focus: ['d1', 'd2'], tags: ['tg_map'], cap: 'Rows, header, sum.' },
          { say: 'Step 3. **Gate 2** is the load itself. An error that it cannot ignore, such as a column that is missing, stops it and rolls the batch back. It says nothing about a change that it can still read.', on: ['e3'], focus: ['d2', 'd3'], cap: 'Errors stop it.' },
          { say: 'Step 4. **Gate 3** is a limit on the share of rows that a batch may reject. A batch under the limit lands in the warehouse. You choose the limit, and it has to sit above what a normal run needs.', on: ['e4'], focus: ['d3', 'wh'], tags: ['tg_lim'], cap: 'A limit, written down.' },
          { say: 'Step 5. A stop at any gate goes to a **person**: an exit code that the scheduler turns into an alert. That person asks the owner of BrewDesk what changed, fixes the mapping, signs it again and starts the run again.', on: ['e5', 'e6', 'e7'], focus: ['d1', 'd2', 'd3', 'stop'], cap: 'A stop needs a person.' }
        ]
      }),

      B.widget({ id: 'm5-lab-drift', kind: 'driftlab', t: 1, src: 'rec', title: 'Lab: four changes in the export, and the gate that stops each one' }),

      B.bug({
        id: 'm5-bug-header', t: 1, q: 'This header check says `ok` when BrewDesk renames a column. Click the line that lets the rename through.',
        file: 'check_header.py', lang: 'python',
        code: `def check_header(name, header, signed):
    """Does the file still have the columns that the mapping lists?"""
    ok = len(header) == len(signed)
    print('extract check: %s | header %s' % (name, 'ok' if ok else 'differs'))
    return ok`,
        bad: [3],
        hint: 'BrewDesk renames TOTAL to AMOUNT. How many columns does the file have afterwards?',
        why: 'A **count** does not know the names. With `TOTAL` called `AMOUNT` the file still has the same number of columns, so this check says `ok` and the run goes on to the load. The load stops at batch 1 with exit code **' + REN['exit code'] + '** and rolls back, and the message is `' + BIND[1] + '`. It talks about the SELECT clause and not about a missing column, because the output column is also called `total`. The check of mission 1 compares the **names**, in order, and says `header differs` with the name of the file.',
        fix: `def check_header(name, header, signed):
    """Does the file still have the columns that the mapping lists?"""
    ok = header == signed
    print('extract check: %s | header %s' % (name, 'ok' if ok else 'differs'))
    return ok`,
        cheer: 'Compare names, not counts.'
      }),

      B.quiz({
        id: 'm5-q-drift', t: 1,
        q: 'The extract arrives with a new column, `LOYALTY`. The load reads by name and would ignore it, so the warehouse would be the same as always. What do you do?',
        opts: [
          { t: 'Stop, ask the owner of BrewDesk what the column holds and whether it may be copied, then change the mapping and sign it again', fb: '' },
          { t: 'Load the extract, because the warehouse comes out the same', fb: 'It does: **' + COL['rows that differ'] + '** rows differ. This time. The column may hold personal data, such as a loyalty number, that nobody agreed to copy, and the next change may not be harmless. A header that does not match the mapping is a decision to make, and not a detail to skip.' },
          { t: 'Delete the column from the file with a script and load the rest', fb: 'Then the file that you load is not the file that BrewDesk sent, and the control file no longer describes it. Ask for a corrected export, or take the column into the mapping on purpose.' },
          { t: 'Turn the checks of the extract into warnings, so that a change never stops the night', fb: 'A warning that nobody reads is not a gate. With only a warning, the decimal point of the lab would load with exit code **' + PT['exit code'] + '** and give all **' + n(PT['rows that differ']) + '** orders a total 100 times too big.' }
        ],
        ok: 0,
        why: 'A stop costs one morning. A wrong warehouse costs the trust of the people who read it. The new column is also a question for the **owners** of the data: it may be personal data, and the signed mapping is the record that they agreed to what is copied. Ask, decide, sign again, run again.'
      }),

      B.quiz({
        id: 'm5-q-limit', t: 1,
        q: 'The order time arrives as `2025-09-01 00:00:00`. The extract check accepts the file, the load ends with exit code 0, and the warehouse holds **0** orders. What should have stopped the run?',
        opts: [
          { t: 'A limit on the share of rows that one batch may reject', fb: '' },
          { t: 'The exit code of the load', fb: 'It was 0 because the load did its job: it judged every row and gave each one a reason. A load that rejects rows on purpose cannot tell a few from all of them without a limit.' },
          { t: 'The ledger, because it accounts for every row', fb: 'It does: **' + n(ISO['orders rejected for it']) + '** orders have the reason `' + ISO['most common reason for a rejected order'] + '`, and the load says "accounted for yes". A ledger is evidence, and nobody reads it at three in the morning. Something has to stop the run and ask a person to read it.' },
          { t: 'A second sum in the control file, for the total of the orders', fb: 'The control file already has that sum, and it is right: the totals did not change, the times did. A sum for one column checks that column only.' }
        ],
        ok: 0,
        why: 'In this extract the worst batch rejects **' + BASE + '%** of its rows, for reasons that the business knows. With the new time format it rejects **' + WORST + '%**, and the first batch above the limit is batch **' + ISO['first batch above the limit'] + '**. A limit of **' + LIM + '%** sits between the two, and the run stops after the first 500 orders and not after the whole extract. You set the limit from a normal run, and you write down why.'
      }),

      B.cmp({
        id: 'm5-cmp-tools', t: 2, src: 'docs', title: 'What a managed migration service does, and what stays yours',
        say: 'AWS Database Migration Service, Azure Database Migration Service, Google Datastream, Qlik Replicate and Oracle GoldenGate are built for moving databases, and Debezium captures changes as open source. None of them ran in this course. Press Next for each group of tasks.',
        cols: ['Task', 'A managed service', 'Your own code', 'Where it is in this course'],
        hl: 2,
        rows: [
          ['Copy tables, a full load', 'yes, for the sources it supports', 'possible, slow to build', 'BrewDesk gives files, so mission 2 writes the load'],
          ['Capture changes from the log', 'yes, for supported databases', 'hard to build', 'mission 4 applies a change feed that BrewDesk wrote'],
          ['Convert types by your rules', 'only what its type mapping covers', 'yes, from the signed mapping', 'mission 2: decimal comma, local time'],
          ['Business decisions', 'no', 'yes', 'mission 2: deleted orders stay behind'],
          ['A ledger for every source row', 'counts of the rows it moved', 'yes', 'mission 2'],
          ['An independent check', 'its own validation, from the same service', 'yes, a separate reader', 'mission 3']
        ],
        steps: [
          { upto: 2, say: 'Copying tables and following the log of a database are the jobs that a managed service does well, for the sources and targets on its list. Check that list, the data types and the limits in the **current documentation** of the tool that you consider, because they change.' },
          { upto: 4, say: 'Types and decisions belong to your business. A type mapping turns a decimal into a decimal. It does not know that BrewDesk writes `1.468,90`, that a deleted order stays behind, or that the clock went back on 26 October. Those rules go into the signed mapping, and somebody writes them.' },
          { upto: 6, say: 'The proof is yours too. A validation feature that comes from the same service compares what it moved with what it read. In mission 3 the check that reused the mapping saw **' + MX['hashes reusing the mapping'] + '** of 9 faults, and the check that read the files saw **' + MX['hashes from the files'] + '**. You buy the moving, and you write the rules and the proof.' }
        ]
      }),

      B.decide({
        id: 'm5-dec-buy', t: 2, src: 'docs', title: 'Decision: buy a managed service, or write the loader?',
        scenario: 'Brewline buys a second chain next year. Its order system is a database that you may connect to, with 40 tables and 6 million orders. You have two data engineers and four months. Do you build a loader like `migrate.py`, or buy a managed migration service?',
        opts: [
          { t: 'A managed service for the copy and the changes, and your own code for the mapping rules, the ledger and the checks', d: 'The service moves 40 tables and follows the log, which would take you weeks to build. The rules and the proof stay yours, and they are what a tool cannot guess.', lose: 'You pay for the service while it runs, you depend on its list of supported types, and you still write the rules and the checks.' },
          { t: 'Write everything yourself, as in this course', d: 'Full control, no licence, and the rules sit in one signed file.', lose: 'Log capture for 40 tables, with two engineers in four months, is the part that you should not build. The BrewDesk load works because the source writes files for you.' },
          { t: 'A managed service for everything, its validation included', d: 'The shortest plan, with one place to look.', lose: 'A validation from the same service compares what it moved with what it read. A check that reused the mapping saw only **' + MX['hashes reusing the mapping'] + '** of 9 faults in mission 3. A service that reads `1.468,90` wrongly validates its own mistake.' },
          { t: 'Ask the second chain for nightly files, as BrewDesk does', d: 'No access to their database, and a control file can check the files.', lose: 'Files lose the order of the changes and the deletes, so you write the feed handling of mission 4 again, and every change is a night late.' }
        ],
        pick: 0,
        why: 'Moving rows is the same work in every project, and the rules are yours. Buy the first, write the second, and keep the proof independent of the copy. With 40 tables and four months, writing log capture yourself is where the plan breaks.',
        when: 'Write everything yourself when the source cannot be connected to, as with BrewDesk, which gives files. Do it too when there are a few tables and a night of delay is fine, or when no service supports the source. Then the extract check and the ledger of this course are most of the job.'
      }),

      B.talk({
        id: 'm5-talk-code', t: 1, src: 'docs', title: 'The code is the bigger half',
        say: 'A migration moves the code as well as the data: views, procedures, reports and the exports that people open every morning. Press Next for each point.',
        items: [
          ['Count the code first', 'List the views, procedures, reports, scheduled exports and spreadsheets that read the old system. Give each an owner and the date it was last read, from the usage logs. Old systems usually hold objects that nobody reads any more. Retire those and do not convert them.', 'Do not convert what nobody reads.'],
          ['Convert with a tool, then read the result', 'Converters such as SnowConvert for Snowflake or the SQL translation of BigQuery rewrite syntax and function names. They cannot know what a report is for. A person reads each converted object that a business user depends on.', 'A tool translates the words, you check the meaning.'],
          ['Expect differences that raise no error', 'SQL Server divides two integers as integers, so `7 / 2` is 3. DuckDB returns **3.5** and keeps `//` for the whole number. A default text comparison in SQL Server ignores case, and in most cloud warehouses it does not. Engines also put NULLs at different ends of a sort, round decimals with their own rules, and treat time zones differently.', 'The same query can succeed and return another number.'],
          ['Test by results, as the dual run did', 'Run the old report and the new one on the same days and compare the numbers, not the SQL. In mission 4 the report of BrewDesk and the warehouse agreed on all **' + CU.dual[1] + '** days once the day was cut in Berlin time, and **' + CU.dual[0] + '** of **' + CU.dual[1] + '** days differed when it was cut in UTC. Keep a list of the reports and the days that you compared, with the owner who signed.', 'The proof is the same number on the same day.']
        ],
        cols: 2
      }),

      B.widget({ id: 'm5-lab-move', kind: 'movelab', t: 2, src: 'docs', title: 'Lab: how long does the copy take?' }),

      B.talk({
        id: 'm5-talk-security', t: 1, src: 'docs', title: 'Keep the data safe while it moves',
        say: 'An extract is a copy of the data of real people. Press Next for each rule.',
        items: [
          ['An extract is a copy of personal data', 'The first lines of `customers.dat` hold a name, a city and an email address for each of **' + LG.customers + '** customers. A copy on a laptop, a shared drive or a test database is one more place to protect. Count the copies that your project makes, and give each an owner.', 'Every copy is one more place to protect.'],
          ['Encrypt, and give the least access that works', 'Encrypt the extract on the way and at rest. The migration account reads the tables it needs and writes only to the landing area. Nobody runs the job under a personal account, and the keys are not in the code.', 'One account, one job, the least access.'],
          ['Mask what the test does not need to see', 'Developers need rows that look like the real ones, and not the real ones. Replace names and email addresses in the copy that goes to a test database, or sample and mask. Keep the real data in the production warehouse.', 'Test on masked data.'],
          ['Delete on a date, and write it down', 'The extracts, the landing tables and the ledgers are working copies. Set the date when they go, for example 30 days after the switch, and log the deletion. The way back is the old system, kept read-only, and not the extracts.', 'A copy without a date to delete it stays forever.'],
          ['Ask the people who decide', 'Which data may go to which region, how long it may be kept, and who may read it depends on the law and on the contract. Kaffeehaus Nord works in Berlin time, so the rules of the European Union apply, and the data protection officer is the first person to ask. This course gives no legal advice.', 'Ask before you copy.']
        ],
        cols: 2
      }),

      B.order({
        id: 'm5-ord', t: 1, q: 'Put the migration project in the order that it runs.',
        items: ['List the tables, reports and jobs with an owner for each, and retire what nobody reads', 'Agree the mapping with the three teams and sign it', 'Extract with a control file, and check it before anything loads', 'Load in batches with a ledger, then reconcile with the four checks', 'Catch up the changes, run both systems side by side and compare the days', 'Freeze, apply the last events, check again and switch the readers', 'Keep the old system read-only for the agreed time, then delete the extracts and switch it off'],
        why: 'The inventory comes first, because it decides what you convert and what you retire. The mapping comes before the load, because the load and the checks both read it. The old system and the extracts go last: until then a way back costs a changed address and not a rebuild.'
      }),

      B.incident({
        id: 'm5-inc', t: 2, src: 'rec', title: 'Incident: the nightly job succeeded and the orders table is empty', time: '07:40',
        alert: '**The revenue dashboard shows no orders for yesterday, and the nightly job says it succeeded.** This case is built from the recorded run in which BrewDesk writes the order time as `2025-09-01 00:00:00`.',
        clues: ['The extract check said `accepted`, and the load ended with exit code **' + ISO['exit code'] + '**', 'The warehouse holds **' + ISO.customers + '** customers, **' + ISO.orders + '** orders and **' + ISO['order lines'] + '** order lines', 'The worst batch rejected **' + WORST + '%** of its rows, and **' + BASE + '%** is normal', 'Some orders carry a time in a form that the mapping does not know'],
        opts: [
          { t: 'Read the reasons in the ledger, compare the first lines of `orders.dat` with the mapping, and ask BrewDesk what changed. Stop the nightly job until the mapping is signed again, and add a limit on the rejected share of a batch', fb: '' },
          { t: 'Run the nightly job again', fb: 'The same file gives the same result: 0 orders, once more. A second run of a job that reads the same file changes nothing.' },
          { t: 'Load the orders with a `TRY_CAST` that turns an unreadable time into NULL', fb: 'Then **' + n(ISO['orders rejected for it']) + '** orders load with no time, and the revenue per day has no day to belong to. The reject was the right answer to a time that cannot be read.' },
          { t: 'Wait for the next export, because it may be fine', fb: 'It may be. A change that BrewDesk made on purpose stays, and until somebody asks, the warehouse is a day behind every night.' }
        ],
        best: 0,
        why: 'The numbers say what happened. The control file has no sum for a time, so the extract check could not see the change. The load judged every row and gave **' + n(ISO['orders rejected for it']) + '** orders the reason `' + ISO['most common reason for a rejected order'] + '`, so the ledger holds the answer. The exit code was **0**, because rejecting rows is what the load is built to do. Only a limit on the rejected share of a batch turns that into a stop: **' + WORST + '%** against **' + BASE + '%**.',
        checks: [
          ['Look at the exit codes', 'The extract check accepted the file and the load ended with exit code ' + ISO['exit code'] + ': nothing stopped the run.'],
          ['Read the reasons in the ledger', n(ISO['orders rejected for it']) + ' orders are rejected with the reason `' + ISO['most common reason for a rejected order'] + '`. The order lines of a rejected order are rejected with it.'],
          ['Compare the first lines of the file with the mapping', 'The mapping reads `01.09.2025 00:00:00`. The file now has `' + X('drift.iso.head').split('\n')[1].split('|')[3] + '`, and the column of the last change, `UPD_TS`, still has the old form.'],
          ['Compare with a normal night', 'The worst batch rejected ' + BASE + '% on a normal night and ' + WORST + '% on this one.']
        ],
        tell: 'BrewDesk changed the form of the order time in the export without a notice. The extract check could not see it, because the control file has no sum for a time. The load rejected **' + n(ISO['orders rejected for it']) + '** orders with the reason `' + ISO['most common reason for a rejected order'] + '` and ended with exit code 0. I stopped the nightly job, asked the owner of BrewDesk to confirm the new form, changed the mapping and signed it again, and loaded the day again. I added a limit of **' + LIM + '%** on the rejected share of a batch, and I asked for the first and the last order time in the control file.',
        prevent: ['A limit on the **rejected share of every batch**, set from a normal run', 'The **first and the last order time** in the control file, so that the extract check can see a change in a time', 'An alert on **loaded rows and exit codes**, besides the one on errors']
      }),

      B.qa({
        id: 'qa-drift', t: 1, tag: 'Migration', secs: 75,
        q: 'The source team changes the extract without telling you. How do you find out before it reaches the warehouse?',
        pts: ['A signed mapping and a control file', 'Rows, header and a sum, checked before anything loads', 'A limit on the share of rejected rows', 'A named person who gets the stop'],
        short: 'I put three gates between the source and the warehouse. The first is the **extract check**: rows, header and one sum, against the control file and the mapping that the teams signed. The second is the **load**, which stops on an error that it cannot ignore. The third is a **limit on the share of rows** that a batch may reject. I tested them on my recording. BrewDesk changed the export four ways: a new column, a renamed column, a decimal point and a new time format. The first gate stopped **' + STOPPED + '**. The time format passed it, the load ended with exit code **' + ISO['exit code'] + '**, and the warehouse held **' + ISO.orders + '** orders. The worst normal batch rejects **' + BASE + '%** of its rows and that batch rejected **' + WORST + '%**, so a limit of **' + LIM + '%** stops the run at batch **' + ISO['first batch above the limit'] + '**. Every stop goes to a named person, who asks the source team what changed and signs the mapping again.',
        fu: [['Why not leave it to the load?', 'A load that reads by name ignores a new column, and stops on a missing one with a message that may not name the cause. It cannot see a decimal point: in my recording all ' + n(PT['rows that differ']) + ' orders got a total 100 times too big, with exit code ' + PT['exit code'] + '.'], ['Where does the limit come from?', 'From a normal run. The worst batch rejected ' + BASE + '%, so I chose ' + LIM + '% and wrote down why. A limit is a number that you can defend, and you change it with a reason.']],
        trap: 'Saying that the load would fail loudly.',
        real: 'Describe a change in a source that reached your pipeline, and what would have stopped it.'
      }),

      B.qa({
        id: 'qa-tools', t: 2, tag: 'Migration', secs: 75,
        q: 'Would you use a managed migration service, or write the load yourself?',
        pts: ['Buy the moving: copy and change capture', 'Write the rules, the ledger and the checks', 'Keep the proof independent of the copy', 'Check the supported sources and types'],
        short: 'I split the work. A managed service such as AWS Database Migration Service, Azure Database Migration Service, Google Datastream or Qlik Replicate is good at copying tables and following the log of a database that it supports. I do not want to write log capture for 40 tables in four months. The **rules** stay mine: the decimal comma, local time, the hour that happened twice, which duplicate wins, and whether deleted orders stay behind. A type mapping does not know them, so they go into one mapping that the owners sign. The **proof** stays mine too. In my recording a check that reused the mapping saw **' + MX['hashes reusing the mapping'] + '** of 9 faults, and a check that read the files saw **' + MX['hashes from the files'] + '**. A validation from the same service is closer to the first. When the source gives only files, as BrewDesk does, there is nothing to connect a service to, and I write the load. None of these services ran in my recording.',
        fu: [['What do you check before you pick a service?', 'The supported sources and targets, how it maps my types, what it does with large text and binary columns, how it handles deletes and changes of the schema, what it costs at my volume, and how I get its logs and row counts out. I read the current documentation, because these lists change.'], ['What does it cost to change the tool later?', 'Little, if the rules and the checks are mine. The service is a pipe in front of a landing area. The mapping and the reconciliation stay.']],
        trap: 'Saying that the tool validates the data for you.',
        real: 'Describe a tool that you chose or rejected for a migration, and the reason.'
      }),

      B.qa({
        id: 'qa-code-migration', t: 2, tag: 'Migration', secs: 75,
        q: 'How do you migrate the SQL, the views and the reports, and not only the data?',
        pts: ['An inventory with owners and the date of last use', 'Retire what nobody reads', 'Convert with a tool and review by hand', 'Compare results on the same days'],
        short: 'The code is the bigger half, so I start with a list: views, procedures, reports, scheduled exports and the spreadsheets that read the old system. Each gets an owner and the date it was last read, from the usage logs. Old systems usually hold objects that nobody reads any more, so I retire those and do not convert them. For the rest I use a converter, such as SnowConvert for Snowflake or the SQL translation of BigQuery, and I read the result, because a converter translates syntax and does not know what a report is for. Then I test by **results**: the old report and the new one run on the same days, and I compare the numbers. In my recording the BrewDesk report and the warehouse agreed on **' + CU.dual[1] + '** of **' + CU.dual[1] + '** days, but only after I cut the day at midnight in Berlin. Cut in UTC, **' + CU.dual[0] + '** differed. The dangerous differences raise no error: integer division, the case of text, the position of NULLs in a sort, and time zones.',
        fu: [['Which silent differences do you test for?', 'Division of integers, the case of text, the order of NULLs and time zones. I write a query with a known answer for each, and I run it on both engines.'], ['What do you do with a report that nobody can explain?', 'I ask who reads it. If nobody does, I retire it with a date and an owner who agrees. If somebody does, I rebuild it from its numbers and compare on the same days.']],
        trap: 'Converting every object, including the ones that nobody reads.',
        real: 'Describe a query or a report that gave a different result after a migration, and why.'
      }),

      B.qa({
        id: 'qa-estimate', t: 2, tag: 'Migration', secs: 75,
        q: 'How do you estimate how long a migration takes?',
        pts: ['Count the work, not the bytes', 'Transfer time is arithmetic', 'Rules, checks, code and the dual run take the time', 'Rehearse the cutover once, and add a buffer'],
        short: 'I count the work, and not the bytes. I list the tables, the rules in the mapping, the reports and jobs to convert, and the days of the dual run. Then I add the **transfer time**, which is arithmetic: size times 8, divided by the link speed times the share that I really get. In my recording an order with its lines takes about **' + Math.round(BPO) + ' bytes** of text. A billion orders are about **' + Math.round(B1 / 1e9) + ' GB**, which takes about **' + Math.round(MIN1) + ' minutes** over 1 Gbit/s at 70%. The copy is not where the project spends its time. The time goes to reading the old system without slowing it, to the rules and decisions, to reconciling, to converting code and to the dual run. I estimate each part with the owners, and I rehearse the whole cutover once on a copy to get a measured time for the freeze. I keep a buffer and I say what it is for.',
        fu: [['What if the transfer is the long part?', 'A 100 TB archive takes about ' + Math.round(DAYS100) + ' days over 1 Gbit/s at 70%. Then I price an offline transfer device, copy once, and keep the change feed running so that the last catch-up is small.'], ['How do you give a date?', 'As a range with its assumptions: what has to be true for the date to hold, such as the owners signing the mapping in week 2 and the source system being available for the freeze.']],
        trap: 'Estimating from the size of the data alone.',
        real: 'Describe how you estimated a migration, and what you missed.'
      }),

      B.qa({
        id: 'qa-security', t: 1, tag: 'Migration', secs: 75,
        q: 'How do you keep the data safe during a migration?',
        pts: ['Every extract is a copy of personal data', 'Encrypt, and give the least access', 'Mask what the test does not need to see', 'A date to delete the copies'],
        short: 'Every extract is a copy of personal data, so I count the copies and give each an owner. In my recording `customers.dat` holds a name, a city and an email address for each of **' + LG.customers + '** customers. The files are encrypted on the way and at rest. The job runs under one account that reads the tables it needs and writes only to the landing area, and the keys are not in the code. Developers test on **masked** data, with names and addresses replaced, and the real data stays in the production warehouse. I set a date for deleting the extracts, the landing tables and the ledgers, for example 30 days after the switch, and I log the deletion. The old system stays read-only as the way back. For the rules on regions, retention and consent I ask the data protection officer before I copy anything. This is not legal advice.',
        fu: [['What about the ledger and the rejected rows?', 'They hold real values from the source, so they follow the same rules: access, retention and deletion. I keep the key and the reason, and I do not copy whole rows to a place with wider access.'], ['Can you test with production data?', 'Only with the approval of the data owner and the data protection officer, in a place with production access rules. Otherwise I use masked or made-up data. This course uses made-up data for that reason.']],
        trap: 'Treating the extract files as temporary and leaving them on a shared drive.',
        real: 'Describe how you handled personal data in a migration or a test environment.'
      }),

      B.recap({
        id: 'm5-recap', n: 5, badge: 'Operator', color: '#D97706',
        pts: [
          'BrewDesk will change its export. **Three gates** stop a change: the **extract check**, the **load** and a **limit on rejected rows**. In the lab the check stopped **' + STOPPED + '** of 4 changes. The fourth, a new time format, loaded **' + ISO.orders + '** orders with exit code **' + ISO['exit code'] + '**, and only the limit stops it.',
          'A decimal point gave all **' + n(PT['rows that differ']) + '** orders a total 100 times too big, with the usual **' + BASE + '%** of rejects and exit code **' + PT['exit code'] + '**. Only the **control sum** saw it.',
          'A **limit on the rejected share** comes from a normal run: the worst batch rejects **' + BASE + '%**, so a limit of **' + LIM + '%** stops the bad run at batch **' + ISO['first batch above the limit'] + '**.',
          '**Buy the moving, write the rules and the proof.** A managed service copies tables and follows a log. The mapping, the ledger and the independent check stay yours.',
          'The copy of orders is small: about **' + Math.round(BPO) + '** bytes for an order with its lines, so a billion orders take about **' + Math.round(MIN1) + ' minutes** over 1 Gbit/s at 70%. The time goes to the rules, the checks, the code and the dual run.',
          'Extracts are **copies of personal data**: encrypt them, limit the access, mask the test data, and delete them on a date.'
        ],
        lines: [
          'I can say which gate stops which change in an export.',
          'I can set a limit on rejected rows from a normal run.',
          'I can split a migration between a managed service and my own code.'
        ]
      })
    ]
  });
})();
