/* Mission 1: what bad data looks like. profile.py ran twelve checks on the Brewline feed in DuckDB, and every check says how many planted defects it found. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var F = C('feed'), P = C('profile'), PF = G.file('profile.py'), TR = F.truth;
  var PC = G.table('profile.checks'), FR = G.table('profile.freshness');
  function lag(x) { return String(Math.round(Number(x) * 10) / 10); }
  function chk(part) {
    var r = PC.rows.filter(function (x) { return x[1].indexOf(part) >= 0; })[0];
    if (!r) throw new Error('profile.checks has no check with "' + part + '"');
    return { dim: r[0], name: r[1], failing: r[2], injected: r[3], found: r[4], other: r[5], fa: r[6] };
  }
  var cust = chk('customer_id missing'), stat = chk('status missing'), amt = chk('not above 0'), enm = chk('outside the allowed list'), fut = chk('after the load'),
    mail = chk('not an address'), store = chk('no row in stores'), acc = chk('differs from the payment'), nopay = chk('has no payment'), dup = chk('more than once'),
    orph = chk('payment has no order'), gap = chk('has no orders');
  G.expect(PC.rows.length === 12 && PC.rows.every(function (r) { return r[6] === 0 && r[4] === r[3]; }), 'all twelve checks found every planted defect that they look for, with no false alarms');
  G.expect(cust.failing === 30 && stat.failing === 6 && amt.failing === 12 && enm.failing === 48 && fut.failing === 9 && mail.failing === 14 && store.failing === 25 && nopay.failing === 14 && dup.failing === 40 && orph.failing === 22 && gap.failing === 1, 'the failing counts of the twelve checks');
  G.expect(TR.status_case === 25 && TR.status_space === 15 && TR.status_alias === 8 && enm.failing === 48 && F.lost_orders === orph.failing, 'the status defects add up to 48, and the lost day holds the orders of the 22 payments without an order');
  G.expect(acc.failing === 97 && acc.injected === 18 && acc.other === 79 && acc.other === TR.negative + TR.unit_change, 'the check against the payment system finds 18 planted mismatches and 79 other defects');
  G.expect(P.not_in === 48 && P.not_in_null === 54 && P.count_star === 2018 && P.count_email === 1853 && P.count_distinct === 1978 && P.group_days === 89 && P.calendar_gaps === 1 && P.unit_change === 67, 'the three traps of the profile');
  var WEB = G.row('gate.drift_channels', 'web');
  G.expect(WEB.psi > 1 && WEB.mean_now < 20 && WEB.mean_before > 1000, 'the web channel drifted by a factor of about 100');
  G.expect(FR.rows[0][3] === 'on time' && FR.rows[1][3] === 'LATE' && FR.rows[1][1] === 29, 'the orders feed is on time and the payments feed is late');
  /* the chance that a 10% sample of 200 rows shows none of the 6 rows with no status */
  var pNone = 1; for (var si = 0; si < stat.failing; si++) pNone *= 1 - 200 / (F.rows - si);
  var pNonePct = Math.round(pNone * 100);
  G.expect(pNonePct === 53, 'a sample of 200 rows misses all 6 rows with no status about half the time');

  LAB.addChapter({
    id: 'm1', n: 1, title: 'What bad data looks like', short: 'Bad data', blurb: 'Six dimensions, twelve checks, and what a check cannot see', minutes: 36,
    focus: ['src'],
    goals: [
      'Name the **six dimensions** of data quality, and give a Brewline defect for each.',
      'Write a check as a **query that returns the bad rows**, and score it against defects that you know.',
      'Avoid three traps: `NOT IN` with a NULL, `count(*)` against `count(column)`, and a day that has no rows.',
      'Say why **accuracy** needs a second source, and why a check that returns 0 rows proves little.'
    ],
    say: 'Before a rule, a profile. I planted 283 defects of 13 kinds in the Brewline feed, and I kept a truth table. Twelve checks ran against it. Each one says how many planted defects it found, how many other defects it caught by luck, and how many false alarms it raised.',
    scenes: [
      B.flow({
        id: 'm1-flow', t: 1, src: 'rec', title: 'Six questions about one row', g: 'dims', legend: true,
        steps: [
          { say: 'Data quality is not one thing. It is six questions that you can ask of a value, a row, a table or two tables. Here is one row of `raw_orders` with the six questions around it. Press Next.', focus: ['row', 'comp', 'uniq', 'valid', 'accu', 'cons', 'time'], cap: 'Six questions, six kinds of defect.' },
          { say: 'Step 1. **Completeness**: is the value there? **' + (cust.failing + stat.failing) + '** rows have a hole: **' + cust.failing + '** with no customer outside the store channel, and **' + stat.failing + '** with no status.', on: ['e1'], focus: ['row', 'comp'], tags: ['tg_c'], cap: 'A NULL is not always a defect.' },
          { say: 'Step 2. **Uniqueness**: is the row there once? **' + dup.failing + '** rows repeat an order id that the feed already has.', on: ['e2'], focus: ['row', 'uniq'], tags: ['tg_u'], cap: 'One key, one row.' },
          { say: 'Step 3. **Validity**: is the value one that is allowed? **' + amt.failing + '** amounts are below 1, **' + enm.failing + '** statuses are outside the list, **' + fut.failing + '** orders are placed after the load, and **' + mail.failing + '** emails are not addresses.', on: ['e3'], focus: ['row', 'valid'], tags: ['tg_v'], cap: 'A rule that needs only the value.' },
          { say: 'Step 4. **Accuracy**: is it the true value? Only a second source can say. The payment system disagrees on **' + acc.failing + '** amounts, and **' + P.unit_change + '** of them are web orders in the wrong unit.', on: ['e4'], focus: ['row', 'accu'], tags: ['tg_a'], cap: 'A valid value can still be wrong.' },
          { say: 'Step 5. **Consistency**: do two places agree? **' + store.failing + '** orders point to a store that does not exist, and **' + orph.failing + '** payments belong to orders that never arrived.', on: ['e5'], focus: ['row', 'cons'], tags: ['tg_s'], cap: 'Two tables that must tell one story.' },
          { say: 'Step 6. **Timeliness**: is it fresh enough? The orders feed is **' + lag(FR.rows[0][1]) + '** hours old, the payments feed **' + lag(FR.rows[1][1]) + '**, and the limit is **' + FR.rows[0][2] + '**.', on: ['e6'], focus: ['row', 'time'], tags: ['tg_t'], cap: 'Late data is wrong data, a day later.' }
        ]
      }),

      B.term({
        id: 'm1-term-profile', t: 1, src: 'rec', title: 'Twelve checks, scored against the truth',
        say: 'I ran `profile.py`. Each check is a query that returns the bad rows. The line says how many rows fail, how many defects were planted, how many of those the check found, and how many false alarms it raised.',
        lines: function () { return G.plain(X('profile.run')); },
        after: 'Every check found **all** the defects that it looks for, with **0** false alarms. Look at the accuracy line: **' + acc.failing + '** rows fail and only **' + acc.injected + '** were planted for that check. The other **' + acc.other + '** are the **' + TR.negative + '** negative amounts and the **' + TR.unit_change + '** web orders in the wrong unit. The amounts of those web orders are above 0, so the range check on `amount_cents` passed all **' + TR.unit_change + '** of them. The payment system did not.',
        afterKind: 'tip',
        doneSay: 'A second source finds what a range check cannot.'
      }),

      B.code({
        id: 'm1-code-profile', t: 1, src: 'rec', title: 'profile.py: a check is a query for bad rows', file: 'profile.py', lang: 'python', code: PF,
        steps: [
          { say: 'One Python file. Each check is a SQL query that returns the **order ids that fail**, and the program compares them with the truth table. Press Next.', lines: null },
          { say: 'The list of checks. Each entry has a name, a dimension, a query that returns bad ids, the defect kinds that were planted for it, and the kinds that it may also catch.', lines: G.span(PF, /^# name, dimension, SQL/, /^\]$/) },
          { say: 'The loop that scores a check. `found` is the failing rows that were planted, and `false alarms` is the failing rows that **are not in the truth table**. A check with false alarms trains people to ignore it.', lines: G.span(PF, /^for name, dim, sql, injected, other in CHECKS/, /len\(bad - alltruth\)\)\)$/) },
          { say: 'Uniqueness is a different shape: a key that **appears more than once**. `GROUP BY` the key and keep the groups with more than one row.', lines: G.span(PF, /^# uniqueness:/, /len\(dups - alltruth\)\)\)$/) },
          { say: 'A day with no orders has **no rows**, so no `GROUP BY` can return it. The check starts from a **calendar** with one row for each day, and keeps the days that the orders do not cover.', lines: G.span(PF, /^gaps = /, /for g in gaps if g != '2026-02-14'\]\)\)\)$/) },
          { say: 'Timeliness compares **now** with the time of the last load. The limit, the SLA, is a number that the owner of the feed agreed on, not a number that the check invents.', lines: G.span(PF, /^# timeliness:/, /LATE' if lag > sla/) },
          { say: 'Three **traps**: checks that pass when they should not. The next three screens are bug hunts for them.', lines: G.span(PF, /^# the traps/, /len\(truth\('unit_change'\)\)\)$/) }
        ],
        note: 'The feed comes from `brewfeed.py`, which builds everything from fixed rules. `truth` is a table of the order ids that it broke, with the kind of defect.'
      }),

      B.widget({ id: 'm1-lab', kind: 'proflab', t: 1, src: 'rec', title: 'Lab: which check finds which defect' }),

      B.bug({
        id: 'm1-bug', t: 1, q: 'A check counts the orders with a status that is not allowed. Click the line that misses orders.',
        file: 'bad_status.sql', lang: 'sql',
        code: 'SELECT count(*) AS bad_status\nFROM raw_orders\nWHERE status NOT IN (\'completed\', \'cancelled\', \'refunded\');\n',
        bad: [3],
        hint: 'What does NULL NOT IN (...) return?',
        why: 'A NULL is **neither in a list nor outside it**. `NULL NOT IN (...)` is NULL, and a `WHERE` keeps only rows that are true. The query returns **' + P.not_in + '**, and with `status IS NULL OR` it returns **' + P.not_in_null + '**: **' + stat.failing + '** rows with no status were never counted.',
        fix: 'SELECT count(*) AS bad_status\nFROM raw_orders\nWHERE status IS NULL\n   OR status NOT IN (\'completed\', \'cancelled\', \'refunded\');\n',
        cheer: 'Say what a NULL means, in the query.'
      }),

      B.bug({
        id: 'm1-bug2', t: 1, q: 'A check says how many orders have an email address. Click the line that gives the wrong number.',
        file: 'orders_with_email.sql', lang: 'sql',
        code: 'SELECT count(*) AS orders_with_email\nFROM raw_orders;\n',
        bad: [1],
        hint: 'What does count(*) count, and what does count(column) skip?',
        why: '`count(*)` counts **rows**: **' + n(P.count_star) + '**. `count(email)` skips the NULLs and gives **' + n(P.count_email) + '**. `count(DISTINCT order_id)` gives **' + n(P.count_distinct) + '** orders, because **' + (P.count_star - P.count_distinct) + '** rows repeat an order. Three questions, three numbers.',
        fix: 'SELECT count(email) AS orders_with_email\nFROM raw_orders;\n',
        cheer: 'Count what you mean.'
      }),

      B.bug({
        id: 'm1-bug3', t: 1, q: 'A check should find any day with fewer than 10 orders, including a day with none. Click the line that cannot find an empty day.',
        file: 'quiet_days.sql', lang: 'sql',
        code: 'SELECT CAST(placed_at AS DATE) AS day, count(*) AS orders\nFROM raw_orders\nGROUP BY 1\nHAVING count(*) < 10;\n',
        bad: [2],
        hint: 'Where do the days of this result come from?',
        why: 'The days come **from the orders**. A day with no orders has no rows, so it is not a group, and `HAVING` cannot return it. The feed has **' + P.group_days + '** days in a `GROUP BY` and one more day with nothing in it: **14 February**, **' + F.lost_orders + '** orders that never arrived. Start from a **calendar** and join the orders to it.',
        fix: 'SELECT d::DATE AS day, count(o.order_id) AS orders\nFROM generate_series(DATE \'2026-01-01\', DATE \'2026-03-31\', INTERVAL 1 DAY) t(d)\nLEFT JOIN raw_orders o ON CAST(o.placed_at AS DATE) = d::DATE\nGROUP BY 1\nHAVING count(o.order_id) < 10;\n',
        cheer: 'You cannot count what is not in the table.'
      }),

      B.quiz({
        id: 'm1-q1', t: 1,
        q: 'What is the difference between **validity** and **accuracy**?',
        opts: [
          { t: 'Validity asks whether a value is allowed. Accuracy asks whether it is true.', fb: '' },
          { t: 'They are two names for the same check', fb: 'A web order with an amount of 12 cents instead of 1,218 is valid and wrong.' },
          { t: 'Validity is for numbers and accuracy is for text', fb: 'Both apply to every type.' },
          { t: 'Accuracy can be checked with a regular expression', fb: 'A pattern checks the shape. Only a second source tells you whether the value is true.' }
        ],
        ok: 0, why: 'In the recording **' + P.unit_change + '** amounts were valid, above 0 and a whole number, and about **100 times too small**. The payment system, a second source, found them.'
      }),

      B.quiz({
        id: 'm1-q2', t: 1,
        q: 'A check on `amount_cents` returns **0** bad rows. What do you know?',
        opts: [
          { t: 'Nothing yet: you have to know that the check can fail', fb: '' },
          { t: 'The amounts are correct', fb: 'The recording had ' + P.unit_change + ' wrong amounts that this kind of check passes.' },
          { t: 'The table is clean', fb: 'It says something about one column and one rule.' },
          { t: 'The rule is well written', fb: 'A rule that never fires is well written or useless, and the result is the same.' }
        ],
        ok: 0, why: 'A check that returns 0 rows has two explanations: **no defect**, or **a check that cannot see it**. Mission 2 breaks a table on purpose to tell the two apart.'
      }),

      B.quiz({
        id: 'm1-q3', t: 1,
        q: 'Which of these defects can **no** rule about a single row find?',
        opts: [
          { t: 'An order that appears twice', fb: '' },
          { t: 'A negative amount', fb: 'One value is enough to see it.' },
          { t: 'A status in capital letters', fb: 'One value is enough to see it.' },
          { t: 'An email without an at sign', fb: 'One value is enough to see it.' }
        ],
        ok: 0, why: 'A repeat is a fact about **two rows**. In the recording **' + dup.failing + '** rows repeat an order id, and a rule needs the whole table, with `GROUP BY` or `row_number()`, to see them.'
      }),

      B.order({
        id: 'm1-ord', t: 1, q: 'Put the steps in order to profile a table that you have never seen.',
        items: ['Count the rows and the distinct keys', 'Count the NULLs of each column', 'Read the lowest and highest value and the distinct values of the small columns', 'Compare the totals with a second source', 'Turn each finding into a query that returns the bad rows, and keep it'],
        why: 'Rows and keys come first, because every other number depends on the grain. The second source comes late, because you need to know what to compare. The last step keeps the work: a finding that is not a query is a finding that you will make again next month.'
      }),

      B.cmp({
        id: 'm1-cmp-scope', t: 2, src: 'rec', title: 'Where a check has to look',
        say: 'The defects of the feed need different amounts of data to be seen. Press Next to read them, with the cheapest check first and the most expensive last.',
        cols: ['The check looks at', 'Example', 'Found in the feed'],
        hl: 1,
        rows: [
          ['One value', 'amount below 1, a status outside the list', amt.found + ' + ' + enm.found + ' rows'],
          ['One row', 'placed_at after loaded_at', fut.found + ' rows'],
          ['A column over all rows', 'an order id that repeats', dup.found + ' rows'],
          ['Two tables', 'store_id with no row in stores', store.found + ' rows'],
          ['Two systems', 'the amount against the payment system', acc.found + ' planted, ' + acc.other + ' more'],
          ['The calendar', 'a day with no orders at all', gap.found + ' day, ' + F.lost_orders + ' orders']
        ],
        steps: [
          { upto: 2, say: 'A value and a row are the cheapest checks. They need no join and no history, and they find most of the loud defects.' },
          { upto: 4, say: 'A column over all rows and two tables need a scan and a join. The cost is higher and so is the number of defects that nothing else finds.' },
          { upto: 6, say: 'Two systems and a calendar need something that is **not in the table**. These are the checks that people skip, and they found the unit change and the lost day.' }
        ]
      }),

      B.decide({
        id: 'm1-dec', t: 2, src: 'docs', title: 'Decision: the amounts of the web orders are about 100 times too small. Where do you catch it?',
        scenario: 'Since 25 March the amounts of the web orders arrive in dollars, and the table says cents. The values are whole numbers above 0. Finance reads the revenue of the web channel.',
        opts: [
          { t: 'Reconcile the amounts with the payment system every day, and watch the distribution of the amounts of each channel', d: 'The payment system is the second source, and a changed distribution shows up on the first day.', lose: 'You need access to the payment feed, and a rule for how much difference is normal.' },
          { t: 'Add a range check on amount_cents', d: 'Cheap, and the first idea of most people.', lose: 'All ' + P.unit_change + ' wrong amounts are above 0, so the check passes every one of them. It stays green while the revenue is wrong.' },
          { t: 'Ask the web team to fix it, and keep loading until they do', d: 'The fix belongs to the producer.', lose: 'Every report is wrong until the fix ships, and nobody has measured how many rows are wrong.' }
        ],
        pick: 0,
        why: 'The deciding fact is that the wrong value is **valid**. A rule on one value cannot see it. A **second source** finds it, and the **shape of the data** finds it too: the recording found **' + P.unit_change + '** rows with the reconciliation, and mission 2 finds them again with a drift check that needs no second system. The choice itself is a design judgement from documentation.',
        when: 'When the payment system is not available to you, the drift check on the amounts is the only one that works, and the producer must be told at once.'
      }),

      B.incident({
        id: 'm1-inc', t: 1, src: 'rec', title: 'Incident: the web revenue fell by 99% on 25 March, and every check is green', time: '08:40',
        alert: '**The revenue chart shows the web channel at about 1% of its usual level since 25 March. The number of web orders is normal, and the data checks all pass.** Finance asks whether the web shop is broken.',
        clues: ['The count of web orders did not change', 'Every amount is above 0', 'The web shop released a version on 24 March'],
        opts: [
          { t: 'Reconcile with the payment system, find the rows that differ, and ask the web team about a change of unit', fb: '' },
          { t: 'Multiply the web amounts by 100 in the dashboard', fb: 'It hides the defect in one place, and the next report still reads the wrong amounts.' },
          { t: 'Add a check that the amount is above 0', fb: 'Every wrong amount is above 0, so the check passes them all.' },
          { t: 'Wait one more day to see if the number comes back', fb: 'The rows are wrong, and each day adds more of them.' }
        ],
        best: 0,
        why: 'The recording shows it: **' + P.unit_change + '** web orders have an amount about **100 times too small**. The payment system found **' + acc.failing + '** differences, and **' + P.unit_change + '** of them are this defect. No check on one value could have found it.',
        checks: [
          ['Compare the count of orders', 'The same as before: the rows are there.'],
          ['Look at the amounts', 'Above 0, a whole number, and about 12 cents instead of 12 dollars.'],
          ['Compare with a second source', 'The payment system says about 100 times more.'],
          ['Ask the producer', 'The web release of 24 March changed the unit.']
        ],
        tell: 'The web shop started to send dollars in a column that is defined in cents. The values passed every rule on one value. A reconciliation with the payment system found ' + P.unit_change + ' rows, I quarantined them, and I asked the web team to restore the unit. I added a daily reconciliation and a drift check on the amounts of each channel.',
        prevent: ['Reconcile with a **second source**', 'Watch the **distribution** of a value as well as its range', 'Put the **unit** in the contract']
      }),

      B.qa({
        id: 'qa-dims', t: 1, tag: 'Quality', secs: 60,
        q: 'What are the dimensions of data quality? Give an example of each.',
        pts: ['Completeness, uniqueness, validity', 'Accuracy, consistency, timeliness', 'One defect for each', 'Which ones a rule can see'],
        short: 'I use six. **Completeness**: is the value there, for example **' + cust.failing + '** web and app orders with no customer. **Uniqueness**: is the row there once, **' + dup.failing + '** repeated order ids. **Validity**: is the value allowed, **' + amt.failing + '** amounts below 1 and **' + enm.failing + '** statuses outside the list. **Accuracy**: is it the true value, **' + acc.failing + '** amounts that differ from the payment system. **Consistency**: do two places agree, **' + store.failing + '** orders with a store that does not exist. **Timeliness**: is it fresh enough, a payments feed that was **' + lag(FR.rows[1][1]) + '** hours old against a limit of **' + FR.rows[1][2] + '**. The first three can be checked inside one table. The last three need a **second source, a second table or a clock**, and they find the defects that look fine.',
        fu: [['Which dimension do you check first?', 'Uniqueness and completeness of the key, because every other number depends on the grain.'], ['Are there more dimensions?', 'Some lists add integrity, lineage or usability. The names change, and the question behind each one stays the same.']],
        trap: 'Listing six words with no example.',
        real: 'Describe a defect that you found, and say which dimension it belongs to.'
      }),

      B.qa({
        id: 'qa-profile', t: 1, tag: 'Quality', secs: 60,
        q: 'You get a new table. How do you profile it?',
        pts: ['Rows and distinct keys', 'NULLs and distinct values of each column', 'Min, max and the shape of the values', 'A second source, and keep the queries'],
        short: 'I start with the **grain**: the number of rows and the number of distinct keys. In the Brewline feed that was **' + n(P.count_star) + '** and **' + n(P.count_distinct) + '**, so **' + (P.count_star - P.count_distinct) + '** rows were repeats. Then the **NULLs** of each column, with `count(column)` and not `count(*)`: **' + n(P.count_email) + '** emails in **' + n(P.count_star) + '** rows. Then the **range and the distinct values** of small columns, such as the status. Then a **second source**, because a valid value can be wrong. Last, I write each finding as a **query that returns the bad rows** and keep it, so that the profile becomes the first version of the checks. I also run the profile on the **calendar**: a day with no rows does not appear in a `GROUP BY`.',
        fu: [['How big a sample?', 'A profile of a sample misses rare defects. With 6 bad rows in 2,018, a 10% sample shows none of them about half the time. I profile the full table when it is cheap and a sample of each partition when it is not.'], ['Which tools?', 'A query is enough for a start. Tools like Great Expectations or Soda keep the same checks in a file with a schedule (docs).']],
        trap: 'Describing a tool and not the questions.',
        real: 'Describe the first thing that you looked at in a table that you did not know.'
      }),

      B.qa({
        id: 'qa-valid-accurate', t: 2, tag: 'Quality', secs: 60,
        q: 'A value passes every validity rule and is still wrong. How do you catch it?',
        pts: ['A second source', 'The distribution, not the range', 'A reconciliation of totals', 'Tell the producer'],
        short: 'I compare it with something that is **independent of the table**. In the recording **' + P.unit_change + '** web orders had an amount that was about **100 times too small**, above 0 and a whole number. A **reconciliation** with the payment system found them, among **' + acc.failing + '** differences. Without a second system I watch the **distribution**: the mean amount of the web channel went from **' + n(WEB.mean_before) + '** to **' + n(WEB.mean_now) + '** cents, and a population stability index of **' + WEB.psi + '** says so on the first day. Then I **quarantine** the rows, **tell the producer** with the numbers, and put the **unit** in the contract so that the next change is reviewed. A range check would have stayed green.',
        fu: [['What if the second source is also wrong?', 'Then you have two numbers that disagree, which is already a finding. You ask which one the business trusts.'], ['How often do you reconcile?', 'Every load for the money, and a lighter check for the rest.']],
        trap: 'Adding a bigger range check.',
        real: 'Describe a number that was valid and wrong.'
      }),

      B.qa({
        id: 'qa-null', t: 2, tag: 'Quality', secs: 45,
        q: 'How does a NULL change the result of a check?',
        pts: ['NULL is not equal to anything', 'NOT IN with a NULL', 'count(column) skips NULLs', 'Say what a NULL means'],
        short: 'A NULL is **unknown**, so a comparison with it is unknown too, and a `WHERE` keeps only what is true. Three effects showed up in my run. `status NOT IN (...)` found **' + P.not_in + '** rows, and **' + P.not_in_null + '** once I added `IS NULL`, because **' + stat.failing + '** rows with no status are neither in the list nor outside it. `count(email)` gave **' + n(P.count_email) + '** where `count(*)` gave **' + n(P.count_star) + '**. And a `NOT (... NOT IN ...)` pair of checks leaves the NULL rows in **neither** table. I say what a NULL **means** for each column: a guest at the till has no customer, and that is fine, while a web order without one is a defect. Then I write the rule with `IS NULL` in it on purpose.',
        fu: [['What about NULL in a join key?', 'A NULL never matches, so an inner join drops the row, and a left join keeps it with empty columns.'], ['Is an empty string a NULL?', 'No. Some systems send an empty string where others send NULL, and a profile has to count both.']],
        trap: 'Assuming NOT IN covers every row.',
        real: 'Describe a query that lost rows because of a NULL.'
      }),

      B.quiz({
        id: 'm1-q-sample', t: 3,
        q: 'You profile a random sample of 200 rows (10%) of the feed. The feed has **' + stat.failing + '** rows with no status. What is the chance that the sample contains **none** of them?',
        opts: [
          { t: 'About ' + pNonePct + '%', fb: '' },
          { t: 'About 10%', fb: 'That is the chance that one given row is in the sample, not the chance that none of six is.' },
          { t: 'Almost 0%, because the sample is random', fb: 'Random does not mean that it must catch six rows out of 2,018.' },
          { t: 'About 0.3%', fb: 'That is the share of bad rows in the feed, not a chance of anything.' }
        ],
        ok: 0, why: 'Each bad row is outside the sample with a chance of about **90%**, and the six chances multiply: about **' + pNonePct + '%**. This number is **computed**, not recorded. A profile on a sample misses a defect that is rare, and a defect that is rare is often the expensive one.'
      }),

      B.recap({
        id: 'm1-recap', n: 1, badge: 'Defect Finder', color: '#99F6E4',
        pts: [
          'Six **dimensions**: completeness, uniqueness, validity, accuracy, consistency and timeliness. The feed had a defect of each.',
          'A check is a **query that returns the bad rows**. Twelve checks found every planted defect they look for, with **0** false alarms.',
          'A valid value can be wrong: **' + P.unit_change + '** amounts passed a range check, and a **second source** found them.',
          'Three traps: `NOT IN` finds **' + P.not_in + '** and not **' + P.not_in_null + '**, `count(*)` is not `count(column)`, and a `GROUP BY` never returns a day with no rows.',
          'A check that returns **0** rows proves nothing until you know that it can fail.'
        ],
        lines: [
          'I say which dimension a defect belongs to.',
          'I score a check against defects that I know.',
          'I ask what a NULL means before I write the rule.'
        ]
      })
    ]
  });
})();
