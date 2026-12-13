/* Mission 6: boss round. Two drills that mix the missions, a decision, a coding round that ran in DuckDB, a mock interview and a one-page review.
   Drill 1 comes from matrix.py: a wrong time rule in the mapping, which a check that reuses the mapping cannot see.
   Drill 2 comes from the loaded warehouse: the orders whose total is not the sum of their lines. The decision and the tools section come from documentation. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, n = G.n, m = G.money, M = function (k) { return G.meta(k); };
  var LG = G.counts('legacy'), TG = G.counts('target'), CH = G.counts('challenge'), CU = G.counts('cutover'), LO = G.counts('load'), CK = G.counts('check'), K = G.counts('drift'), MX = G.counts('matrix').summary, T = G.counts('traps');
  var CHF = G.file('challenge.py'), CONTROLS = G.table('challenge.controls'), CHECKS = G.table('challenge.checks');
  var SOL = G.lines(CHF, G.at(CHF, /^# ---- the solution/) + 1, G.at(CHF, /^# ---- end of the solution/) - 1);
  var FND = G.table('matrix.findings').rows, RF = G.table('reconcile.false_alarms').rows, RCNT = G.table('reconcile.counts').rows, RT = G.table('reconcile.totals').rows;
  var R = G.table('cutover.rounds').rows, MM = G.table('target.mismatch').rows, LEFT = G.table('load.left_out').rows;
  var MAP = G.file('mapping.yaml'), SQL = X('migrate.sql').split('\n').slice(1).join('\n');
  var MAPN = MAP.split('\n').length, SQLN = SQL.split('\n').length;
  var IGO = T.ignore_errors['orders.dat'];
  var LU = G.row('matrix', 'local_as_utc'), FB = G.row('faults.by_table', 'local_as_utc');
  function finding(fault, check) { var r = FND.filter(function (x) { return x[0] === fault && x[1] === check; })[0]; if (!r) throw new Error('matrix.findings has no ' + fault + ' / ' + check); return r[2]; }
  function bucket(k) { return G.row('reconcile.bucket', k); }

  /* drill 1: the time rule */
  var LT = /the files say (.+) and the table says (.+)$/.exec(finding('local_as_utc', 'totals'));
  LT = LT ? LT.slice(1) : ['', ''];
  var DY = /per day: (\d+) of (\d+) groups differ, the first is (\S+) \(files (\d+) orders and ([\d.]+), table (\d+) orders and (\d+)\)/.exec(finding('local_as_utc', 'groups'));
  var DAYS = DY ? { differ: +DY[1], of: +DY[2], first: DY[3], orders: +DY[4], revenue: DY[5], table: +DY[6] } : { differ: 0, of: 0, first: '', orders: 0, revenue: '0', table: 0 };
  var DBL = /(\d+) extra/.exec(finding('double_batch', 'hashes from the files'));
  DBL = DBL ? +DBL[1] : 0;

  /* drill 2: the totals that are not the sum of the lines */
  var SMALL = MM.filter(function (r) { return r[4] === 'the file differs'; }), BIG = MM.filter(function (r) { return r[4] === 'a line was rejected'; });
  var PLUS = SMALL.filter(function (r) { return parseFloat(r[3]) > 0; }), MINUS = SMALL.filter(function (r) { return parseFloat(r[3]) < 0; });
  var BIGD = BIG.map(function (r) { return parseFloat(r[3]); }), LOW = Math.min.apply(null, BIGD), HIGH = Math.max.apply(null, BIGD);
  var IMPL = function (r) { return Math.round(parseFloat(r[3]) / parseFloat(r[6]) * 1000) / 1000; };
  var WRITTEN = BIG.filter(function (r) { return /^x\d+$/.test(r[5]); }), EMPTY = BIG.filter(function (r) { return r[5] === 'empty'; });
  var ONES = BIG.filter(function (r) { return IMPL(r) === 1; }).length;
  var QTYLEFT = LEFT.filter(function (r) { return r[0] === 'order_lines' && r[1] === 'cannot read qty'; })[0];
  var ORDR = RCNT.filter(function (r) { return r[0] === 'orders'; })[0];
  function say(arr) { return arr.map(function (r) { return '`' + r[5] + '`'; }).join(', '); }
  function pm(x) { return (x > 0 ? '+' : '') + m(x); }

  /* the coding round */
  var BY = {};
  CH.result.replace(/\((\d+), '(\w+)'\)/g, function (mm, k, p) { (BY[p] = BY[p] || []).push(+k); return mm; });
  var WHAT = { 'null blind': 'Compares each column with `<>`', 'no duplicates': 'Joins on the key and compares, with no count by key', 'one direction': 'Starts from the source, as a `LEFT JOIN` does', 'first column': 'Compares only the first column after the key' };

  /* the review page */
  var DR = {};
  (function () { var D = G.table('drift'); D.rows.forEach(function (r) { var o = {}; D.cols.forEach(function (c, j) { o[c] = r[j]; }); DR[o.key] = o; }); })();
  var U = DR.unchanged, PT = DR.point, ISO = DR.iso;
  var STOPPED = ['column', 'rename', 'point', 'iso'].filter(function (k) { return DR[k]['extract check'] === 'rejected'; }).length;
  var E = G.counts('extract'), BPO = E.orders_bytes / LG.orders_rows + (LG.lines / LG.orders_rows) * (E.lines_bytes / LG.lines);
  var MIN1 = 1e9 * BPO * 8 / (1e9 * 0.7) / 60;

  G.expect(LU.counts === 0 && LU.totals === 2 && LU.groups === 1 && LU['hashes reusing the mapping'] === 0 && LU['hashes from the files'] === TG.orders && TG.orders === 2924 && DAYS.differ === 79 && DAYS.of === 92 && DAYS.first === '2025-08-31' && DAYS.orders === 2 && DAYS.revenue === '453.75' && DAYS.table === 0 && LT[0] === '2025-08-31 22:00:00' && LT[1] === '2025-09-01 00:00:00', 'a time rule that keeps the local reading: the counts see 0, the totals 2 (the first and last order time), the days 79 of 92, a hash that reuses the mapping 0, and a hash from the files all 2,924 orders');
  G.expect(FB['customers changed'] === 0 && FB['orders changed'] === 2924 && FB['order lines changed'] === 0 && MX.counts === 2 && MX['hashes reusing the mapping'] === 3 && MX['hashes from the files'] === 9 && RT.length === 18 && DBL === 492, 'the wrong time rule changes the orders only (2,924), the counts saw 2 of the 9 wrong loads, a hash that reuses the mapping saw 3 and a hash from the files saw 9, and the doubled batch holds 492 orders twice');
  G.expect(MM.length === TG.mismatch_lines && TG.mismatch_lines === 22 && SMALL.length === LG.planted.total_mismatch && BIG.length === LG.planted.qty_bad && PLUS.length === 6 && MINUS.length === 8 && PLUS.every(function (r) { return r[3] === '0.10'; }) && MINUS.every(function (r) { return r[3] === '-2.50'; }) && LOW === 19.2 && HIGH === 489 && !!QTYLEFT && QTYLEFT[2] === BIG.length, 'the 22 orders whose total is not the sum of their lines are the 14 totals that differ in the file (6 by +0.10 and 8 by -2.50) and the 8 orders that lost a line for a quantity that could not be read, worth 19.20 to 489.00');
  G.expect(BIG[0][0] === 100538 && BIG[0][5] === 'x2' && BIG[0][3] === '19.20' && BIG[0][6] === '9.60' && WRITTEN.length === 5 && EMPTY.length === 3 && WRITTEN.every(function (r) { return r[5] === 'x' + IMPL(r); }) && EMPTY.map(IMPL).join() === '1,1,5' && ONES === 3, 'five of the eight rejected quantities are written x2, x6, x5, x5 and x1 and equal the missing amount divided by the price, the three empty ones come to 1, 1 and 5 pieces, and a quantity of 1 would be right for 3 of the 8');
  G.expect(ORDR && ORDR[7] === 0 && CH.source === 11 && CH.target === 12 && CH.problems === 7 && BY.missing.join() === '3' && BY.extra.join() === '7' && BY.duplicate.join() === '11' && BY.changed.join() === '5,9,10,12', 'the table diff finds key 3 missing, key 7 extra, key 11 twice and keys 5, 9, 10 and 12 changed');
  G.expect(CHECKS.rows.length === 9 && CHECKS.rows.every(function (r) { return r[1] === 'pass'; }) && CONTROLS.rows.length === 4 && CONTROLS.rows.every(function (r) { return /^FAIL/.test(r[1]) && !!WHAT[r[0]]; }) && /got \[5, 12\], and \[9, 10\] is missing/.test(CONTROLS.rows[0][1]) && /got None, want \[11\]/.test(CONTROLS.rows[1][1]) && /got None, want \[7\]/.test(CONTROLS.rows[2][1]) && /got \[12\], and \[5\] is missing/.test(CONTROLS.rows[3][1]), 'the checker passes 9 of 9 checks and fails four wrong solutions: a NULL blind one, one with no count by key, one that starts from the source and one that compares the first column only');
  G.expect(MAPN === 78 && SQLN === 54 && IGO.on_file === 3011 && IGO.table === 2510 && CK.rows_got === 2991 && CK.rows_want === 3011 && CK.exit === 2 && T.hour.orders === 6 && T.hour.duckdb_wrong === 3 && LO.orders.read === 3011 && LO.orders.loaded === 2924 && LO.orders.duplicate === 11 && LO.orders.filtered === 60 && LO.orders.rejected === 16, 'the review page: a mapping of 78 lines, SQL of 54 lines, 3,011 order rows that split as 2,924 + 11 + 60 + 16, a cut export with 2,991 of 3,011 rows, ignore_errors 3,011 to 2,510, and 6 orders in the repeated hour');
  G.expect(RF.length === 4 && RF[0][1] === 2556 && RF[1][1] === 1451 && RF[2][1] === 2924 && RF[3][1] === 0 && bucket(1).queries === 10 && bucket(1)['rows pulled'] === 18 && bucket(1).of === 5848 && R.length === 3 && R[0][7] === 180 && R[1][7] === 100 && R[2][7] === 0 && CU.rows === 305 && CU.events === 293 && CU.naive.differences === 16 && CU.dual.join() === '6,7,0', 'the numbers of the reconcile and cutover sections of the review page');
  G.expect(STOPPED === 3 && U['worst batch rejects (%)'] === 2 && ISO['worst batch rejects (%)'] === 99.3 && ISO.orders === 0 && ISO['exit code'] === 0 && ISO['first batch above the limit'] === 1 && K.limit === 5 && PT['rows that differ'] === 2924 && PT['exit code'] === 0 && Math.round(BPO) === 155 && Math.round(MIN1) === 30, 'the numbers of the operate section of the review page: the check stops 3 of 4 changes, a new time format loads 0 orders with exit code 0 and is stopped by a limit of 5% at batch 1 (99.3% against 2.0%), a decimal point gives 2,924 wrong totals with exit code 0, and a billion orders take 30 minutes');

  var QA = [['qa-extract-check', 1], ['qa-silent-loss', 1], ['qa-mapping', 1], ['qa-ledger', 1], ['qa-idempotent', 1], ['qa-reconcile', 1], ['qa-counts-enough', 1], ['qa-cdc-order', 1], ['qa-cutover-plan', 1], ['qa-drift', 1], ['qa-security', 1],
    ['qa-dates-tz', 2], ['qa-dedup', 2], ['qa-independent', 2], ['qa-hash-large', 2], ['qa-rollback', 2], ['qa-dual-run', 2], ['qa-tools', 2]];

  LAB.addChapter({
    id: 'm6', n: 6, title: 'Boss round', short: 'Boss round', blurb: 'Two drills, a decision, a coding round, a mock interview and a one-page review', minutes: 50,
    focus: ['src', 'stg', 'ing', 'mart', 'mon'],
    goals: [
      'Solve two **drills** in which the sign-off is green and the numbers are still wrong.',
      'Write a **table diff** in a coding round, and see it pass a checker that also failed four wrong solutions.',
      'Answer a **mock interview round** with a timer, and grade yourself honestly.',
      'Keep a **one-page review** of the rules and the recorded numbers.'
    ],
    say: 'This is the last mission. Two drills in which the sign-off is green and the numbers are still wrong, a decision about what to build first, a coding round, and then the interview questions with no notes. Grade yourself honestly. An honest grade is the only one worth reading.',
    scenes: [
      B.incident({
        id: 'm6-drill1', t: 1, src: 'rec', title: 'Drill 1: the sign-off is green, and the days are wrong', time: '09:20',
        alert: '**A second reading of the revenue per day, written from the extract files, differs from the warehouse on ' + DAYS.differ + ' of ' + DAYS.of + ' days.** Your sign-off sheet is green: ' + n(TG.orders) + ' orders on both sides, the same sum of the totals, ' + m(TG.sum_total) + ', and no difference in the row hash that uses the mapping.',
        clues: ['The counts and the sum are the same, because the load moved every row and changed no amount', 'The first order of the table is at **' + LT[1] + '**, and the files say **' + LT[0] + '**', 'The hash that uses the mapping applies the same rule for the time as the load'],
        opts: [
          { t: 'Compare the first and the last order time, the revenue per day and a hash of every row with a source side written from the files. Find the rule that does it, fix it once in the mapping, load the orders again, and run the four checks', fb: '' },
          { t: 'Add two hours to every order time in the report', fb: 'The clocks went back on 26 October 2025, so the difference is 2 hours before that day and 1 hour after it. A fixed shift is right on some days and wrong on the others, and the table keeps a time that every other reader gets wrong.' },
          { t: 'Sign off. The counts and the sum are the same, so the load is right', fb: 'A count and a sum do not read a time. In the nine wrong loads of mission 3 the counts saw **' + MX.counts + '**, and this one is among the **' + (9 - MX.counts) + '** that they missed.' },
          { t: 'Load all three tables again, to be safe', fb: 'The ' + TG.customers + ' customers and the ' + n(TG.lines) + ' order lines were the same as in the good load. The wrong rule sits in the mapping, so a second load with the same mapping gives the same ' + n(TG.orders) + ' wrong times.' }
        ],
        best: 0,
        why: 'Three missions at once. **Mission 1**: BrewDesk writes the time of the day in Berlin time with no offset, so the mapping has to convert it. **Mission 2**: the rule lives in **one** mapping, and a wrong rule is wrong in every row that uses it, here all **' + n(TG.orders) + '** order times. **Mission 3**: the counts saw **' + LU.counts + '**, the totals **' + LU.totals + '** of **' + RT.length + '** (the first and the last order time), the check by day **' + DAYS.differ + '** of **' + DAYS.of + '** days, and the hash from the files all **' + n(LU['hashes from the files']) + '** orders. The hash that reuses the mapping found **' + LU['hashes reusing the mapping'] + '**, because it applies the same rule as the load.',
        checks: [
          ['Read the first and the last order time', 'The files say ' + LT[0] + ' and the table says ' + LT[1] + '. The table is 2 hours too high at the start.'],
          ['Compare the revenue per day with the files', DAYS.differ + ' of ' + DAYS.of + ' days differ. The first is ' + DAYS.first + ': the files have ' + DAYS.orders + ' orders and ' + m(DAYS.revenue) + ', and the table has none.'],
          ['Hash every row, from the files', 'All ' + n(LU['hashes from the files']) + ' orders changed, and none is missing or extra. The hash that uses the mapping finds ' + LU['hashes reusing the mapping'] + '.'],
          ['Read the rule for `ordered_at`', 'The mapping that loaded the table keeps the local reading. The signed rule converts it from `Europe/Berlin` to UTC.']
        ],
        tell: 'The sign-off was green on the counts, the sum of the totals and a hash that reuses the mapping, and the revenue was wrong on ' + DAYS.differ + ' of ' + DAYS.of + ' days. The mapping that loaded the orders kept the Berlin time and never converted it to UTC, so all ' + n(TG.orders) + ' order times were one or two hours too high. A count and a sum do not read a time, and the hash with the mapping applied the same rule as the load. I compared the first and the last order time, the revenue per day and a hash of every row with a source side written from the files, found the rule, fixed it once in the mapping, loaded the orders again, and ran all four checks until each said no difference.',
        prevent: ['A source side that **shares no code and no rule** with the load', 'The **first and the last order time** and the **revenue per day** in every sign-off, next to the counts', 'One **test order near midnight** for each rule about time, with the answer written by hand']
      }),

      B.incident({
        id: 'm6-drill2', t: 2, src: 'rec', title: 'Drill 2: the reconciliation says no difference, and ' + TG.mismatch_lines + ' orders do not add up', time: '15:30',
        alert: '**All four checks end with no difference, and every row that the load left out has a reason in the ledger. A finance analyst still finds ' + TG.mismatch_lines + ' orders whose total is not the sum of their lines.**',
        clues: ['The checks compare the warehouse with the **files**, and they say that the copy is exact', 'The difference is small on **' + SMALL.length + '** of the orders and large on **' + BIG.length + '** (' + m(LOW) + ' to ' + m(HIGH) + ')', 'The ledger lists order lines that were rejected with the reason `cannot read qty`'],
        opts: [
          { t: 'Split the ' + MM.length + ' orders by cause with the ledger. Send the rejected lines and the totals that differ in the file to the owner of BrewDesk, and let finance decide which side is right. Keep the rows as they arrived, and add a total-against-lines check to the nightly run', fb: '' },
          { t: 'Recompute every total from its lines in the warehouse', fb: 'On the ' + BIG.length + ' orders with a rejected line the new total would be ' + m(LOW) + ' to ' + m(HIGH) + ' too low. On the ' + SMALL.length + ' others it would replace a total that BrewDesk wrote and finance may have used. The warehouse would no longer match the file, and the reconciliation would turn red on all ' + MM.length + '.' },
          { t: 'Say that the reconciliation is wrong, because it was green', fb: 'It answered its own question correctly: the warehouse is an exact copy of the files, and every row that was left out has a reason. A total against its lines is a rule about what the data means, and that is another check. A check of a copy cannot prove that the source makes sense.' },
          { t: 'Load the ' + BIG.length + ' lines again with a quantity of 1', fb: 'That writes a quantity that nobody wrote. The totals say that **' + ONES + '** of the ' + BIG.length + ' lines had a quantity of 1 and **' + (BIG.length - ONES) + '** had another number. The ledger no longer lists the lines, and nobody asks the owner.' }
        ],
        best: 0,
        why: 'Two missions at once. **Mission 3**: the four checks compare the warehouse with the files, and the ledger explains every row that is left out, so a green result says that the copy is exact. It cannot say whether the source makes sense. **Mission 2**: a rejected line is a decision of the load, and it changes what an order means. The **' + BIG.length + '** large differences are the orders that lost a line, and the other **' + SMALL.length + '** differ in the file itself: BrewDesk wrote totals that its own lines do not add up to. The warehouse holds what BrewDesk wrote.',
        checks: [
          ['Find the orders', 'Compare `orders.total` with the sum of `qty * unit_price`: ' + MM.length + ' orders differ, ' + SMALL.length + ' by a small amount (' + pm(0.1) + ' on ' + PLUS.length + ' orders and ' + pm(-2.5) + ' on ' + MINUS.length + ') and ' + BIG.length + ' by ' + m(LOW) + ' to ' + m(HIGH) + '.'],
          ['Join them to the ledger', 'The ' + BIG.length + ' large ones are the orders with a line rejected for `cannot read qty`. The ' + SMALL.length + ' small ones have all their lines.'],
          ['Read the rejected quantities', 'Five are written ' + say(WRITTEN) + ', and ' + EMPTY.length + ' are empty. With the written quantity the line is worth the difference: 2 times ' + m(BIG[0][6]) + ' is ' + m(BIG[0][3]) + ' for order ' + BIG[0][0] + '. The empty ones come to 1, 1 and 5 pieces if the total is right.'],
          ['Ask who owns the rule', 'Reading `x2` as 2 is a rule for the mapping, and the three teams sign it. A quantity that is worked out from a total stays a guess until the owner says so.']
        ],
        tell: 'The reconciliation was green because it proves the copy, and the copy was exact. The ' + MM.length + ' orders differ in the source: ' + SMALL.length + ' have a total that their own lines do not add up to, by ' + pm(0.1) + ' on ' + PLUS.length + ' and ' + pm(-2.5) + ' on ' + MINUS.length + ', and ' + BIG.length + ' lost a line that the load rejected for a quantity it could not read, five written like x2 and three empty. I joined the orders to the ledger, sent the rejected lines and the ' + SMALL.length + ' totals to the owner of BrewDesk, and asked finance which side is right before anyone changed a number. I added a check of the total against the sum of the lines to the nightly run, with a count and a list.',
        prevent: ['A **consistency check** in the nightly run, such as a total against its lines, next to the reconciliation', 'The **rejected rows with their values** go to the owner of the source every night', 'A **signed rule** for each pattern that you decide to read, such as `x2`, and never a default']
      }),

      B.decide({
        id: 'm6-dec', t: 2, src: 'docs', title: 'Decision: what do you build first, with two engineers and six weeks?',
        scenario: 'Brewline switches BrewDesk off in six weeks, and you have two engineers. The files are `customers.dat`, `orders.dat` and `order_lines.dat`, finance signs the revenue per day, and nobody has written down what a status code means. What do you build first?',
        opts: [
          { t: 'A mapping that three teams sign, a control file for every extract, a load that gives every source row a place in a ledger, and a reconciliation written separately from the load. The cutover plan comes next', d: 'Each piece stops or finds a failure that this course recorded, and the first full load already has a proof.', lose: 'For the first weeks nothing runs on a dashboard, and three teams have to meet to sign the mapping.' },
          { t: 'Set up a managed migration service first, and copy all the tables in week one', d: 'The tables move fast, with retries and a log that tracks the changes (docs).', lose: 'A service copies what the tables hold. It does not know that BrewDesk writes local time, that ' + LO.orders.duplicate + ' order numbers appear twice, or what the status `R` means. The rules are the work, and the files hold **' + LG.defects + '** planted defects of **' + LG.kinds + '** kinds.' },
          { t: 'Load with `ignore_errors` so that something runs on day one, and clean up later', d: 'A first table in a day, and the team sees data at once.', lose: '`count(*)` on the file says **' + n(IGO.on_file) + '**, and the table has **' + n(IGO.table) + '**: **' + IGO.gone + '** orders are gone, and nothing tells you.' },
          { t: 'Plan the cutover first, and fix the numbers during the dual run', d: 'You meet the real readers and their reports early.', lose: 'A dual run shows that a day differs. It does not say which rule, which batch or which file caused it, so each difference starts a search through the whole load.' }
        ],
        pick: 0,
        why: 'The deciding facts are **what each choice can see**. A check that reuses the mapping saw **' + MX['hashes reusing the mapping'] + '** of **9** wrong loads, and a check written from the files saw **' + MX['hashes from the files'] + '**. The ledger explained all **' + ORDR[3] + '** order rows that the load left out, so the difference between the file and the table is a list. `ignore_errors` lost **' + IGO.gone + '** orders without a message. The order of the work is a design judgement. The numbers show what each piece does.',
        when: 'Start with a managed service when you have many plain tables with the same types on both sides: the rules are few, and the moving is most of the work. The mapping, the ledger and the independent check still come before you switch the old system off.'
      }),

      B.challenge({
        id: 'm6-ch', t: 1, title: 'Coding round: compare two tables', file: 'challenge.py', lang: 'python',
        q: 'The tables `source` (' + CH.source + ' rows) and `target` (' + CH.target + ' rows) have the columns `id`, `name`, `amount` and `note`. **Write** `diff_tables(con, source, target, key)`. It returns `[(key, problem)]`, sorted by key. The problem is `missing` (the key is only in `source`), `extra` (only in `target`), `changed` (in both, and any column differs) or `duplicate` (the key is in `target` more than once). A NULL against a value is a change, and a NULL against a NULL is not. Take the column names from the table, and leave both tables as they are.',
        starter: 'def diff_tables(con, source, target, key):\n    # 1. the other columns: DESCRIBE <source>, without the key\n    # 2. join the two tables on the key, so that a key from either side survives\n    # 3. a key on one side only is missing or extra\n    # 4. in both: changed when any column differs (a NULL against a value counts)\n    # 5. a key that is in target more than once is a duplicate\n    return []\n',
        hints: [
          'A `FULL OUTER JOIN` on the key keeps a key that exists on one side only. `coalesce(s.id, t.id)` is the key of the answer. `t.id IS NULL` means that the key is missing from the target, and `s.id IS NULL` means that it is extra.',
          'A test such as `s.name <> t.name` is **unknown** when one side is NULL, and `WHERE` drops an unknown row. Use `s.name IS DISTINCT FROM t.name`: it is true for a NULL against a value and false for a NULL against a NULL.',
          'Build the test for every column except the key. Read the names with `DESCRIBE source`, and join the tests with `OR`.',
          'A key that is in the target twice, with two equal rows, gives two equal pairs in the join, so nothing differs and nothing is reported. Find it with `GROUP BY id HAVING count(*) > 1` and add it with `UNION ALL`.'
        ],
        sol: SOL,
        res: { cols: ['What the checker said', 'Result'], rows: [
          ['Key 3, only in the source', 'missing: ' + CHECKS.rows[0][1]],
          ['Key 7, only in the target', 'extra: ' + CHECKS.rows[1][1]],
          ['Key 11, twice in the target', 'duplicate: ' + CHECKS.rows[2][1]],
          ['Keys 5 and 12, an amount and a trailing blank', 'changed: ' + CHECKS.rows[3][1]],
          ['Keys 9 and 10, a NULL and a value', 'changed both ways: ' + CHECKS.rows[4][1]],
          ['Key 8, NULL on both sides', 'not reported: ' + CHECKS.rows[5][1]],
          ['Two equal tables', 'empty list: ' + CHECKS.rows[6][1]],
          ['The tables themselves', 'not changed: ' + CHECKS.rows[7][1]],
          ['The whole list, in key order', CH.problems + ' problems: ' + CHECKS.rows[8][1]]
        ] },
        expl: [
          '`FULL OUTER JOIN` keeps a key from either side. A key only in the source has no match, so `t.id` is NULL and the key is `missing`. A key only in the target has `s.id` NULL and is `extra`. A `LEFT JOIN` never sees key 7.',
          'Compare with `IS DISTINCT FROM`, which treats a NULL as a value that equals another NULL. Keys 9 and 10 change in two directions, and key 8 is NULL on both sides and stays out. With `<>` the test is unknown for a NULL on one side, `WHERE` drops the row, and keys 9 and 10 vanish.',
          'Key 11 is in the target twice, with two equal rows. The join gives two equal pairs, no column differs, and the join reports nothing. Only a count by key finds it. In a warehouse this is often a batch that ran twice: the doubled batch of mission 3 held **' + DBL + '** orders twice, and the ledger still said that the load was fine.',
          'The checker does not read your SQL. It works out the right answer from the rows in plain Python, with dictionaries and no SQL, and compares, so any correct solution passes. It also ran four wrong solutions on purpose, and all four failed.'
        ],
        cx: 'The follow-up: **how would it work on 3 billion rows?** You do not pull the rows. Each side computes a hash and a count for a **bucket of keys**, and only the buckets that differ are opened. In mission 3 one changed order cost **' + bucket(1).queries + '** queries and **' + bucket(1)['rows pulled'] + '** rows pulled, of **' + n(bucket(1).of) + '**.'
      }),

      B.cmp({
        id: 'm6-cmp-controls', t: 2, src: 'rec', title: 'Four wrong solutions, and what the checker said',
        say: 'A checker that has never failed proves little. I broke the solution four ways and ran the checker on each one. Press Next.',
        cols: ['Wrong solution', 'What the checker said'],
        hl: 1,
        rows: CONTROLS.rows.map(function (r) { return [WHAT[r[0]], r[1]]; }),
        steps: [
          { upto: 2, say: 'The first one **looks right**. It compares each column with `<>`, and a NULL on one side makes the test unknown, so **keys 9 and 10** are not found. The second one joins on the key and compares the columns. Key 11 is in the target twice with two equal rows, which gives two equal pairs and **no report**. Both fail.' },
          { upto: 4, say: 'The third one starts from the source, as a `LEFT JOIN` does, so **key 7**, which only the target has, is never looked at. The fourth one compares only the first column after the key, so the **amount of key 5** is never read. All four fail, so the pass of the real solution means something.' }
        ]
      })
    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      B.cheat({
        id: 'm6-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from the recording in DuckDB ' + M('duckdb') + ' and Python ' + M('python') + ' on the BrewDesk data. The section marked (docs) comes from documentation and did not run. Take a screenshot or print the page.',
        sections: [
          { h: 'Extract', items: [
            'A **control file** from the source: rows, header and a sum for each file, checked by code that is not the loader. A cut export had **' + n(CK.rows_got) + '** of **' + n(CK.rows_want) + '** rows and was rejected with exit code **' + CK.exit + '**',
            '`ignore_errors` turned **' + n(IGO.on_file) + '** rows into **' + n(IGO.table) + '** and said nothing. Name the **encoding**, and compare the counts with the control file',
            'Day and month, a decimal comma, padding, a key as text and an empty field each need **one rule in the mapping**',
            'Local time is not UTC. The hour of 26 October 2025 that happened twice holds **' + T.hour.orders + '** orders, and DuckDB and Python each got **' + T.hour.duckdb_wrong + '** of them wrong'
          ] },
          { h: 'Load', items: [
            'One **signed mapping** of **' + MAPN + '** lines. `migrate.py` writes the **' + SQLN + '** lines of SQL for the orders from it',
            'Land as text, type with a flag for each field, judge in a fixed order, write. The **' + n(LO.orders.read) + '** order rows are **' + n(LO.orders.loaded) + ' + ' + LO.orders.duplicate + ' + ' + LO.orders.filtered + ' + ' + LO.orders.rejected + '**',
            'A decision (an older copy, a deleted order) is not a defect (a rejected row). Rejected rows go to the owner with the reason and the value',
            'One transaction for each batch of **500** order numbers, with the log in the same transaction, so a rerun gives the same tables'
          ] },
          { h: 'Reconcile', items: [
            'Four checks, from cheap to thorough: **counts**, **totals**, **groups** and **hashes**. On nine wrong loads they saw **' + MX.counts + '**, **' + MX.totals + '**, **' + MX.groups + '** and **' + MX['hashes from the files'] + '**',
            'The source side shares **no code and no rule** with the load. A check that reuses the mapping saw **' + MX['hashes reusing the mapping'] + '** of the **9**, and drill 1 is one of the six that it missed',
            'A hash compares text, so write every type one way. Three sloppy forms gave **' + n(RF[0][1]) + '**, **' + n(RF[1][1]) + '** and **' + n(RF[2][1]) + '** false alarms in **' + n(RF[0][2]) + '** rows, and one canonical form gave **' + RF[3][1] + '**',
            'A bucket diff finds **1** changed order in **' + bucket(1).queries + '** queries and **' + bucket(1)['rows pulled'] + '** rows pulled',
            'Reconciliation proves a **copy**. In drill 2 the checks said no difference, and **' + TG.mismatch_lines + '** orders did not add up'
          ] },
          { h: 'Cut over', items: [
            'A change feed is **late, doubled and out of order**: **' + CU.rows + '** rows for **' + CU.events + '** events. One statement for each row ended with **' + CU.naive.differences + '** differences and no error',
            'Keep the newest event of each order, use a **watermark** and one **MERGE**. Three rounds left **' + R[0][7] + '**, **' + R[1][7] + '** and **' + R[2][7] + '** orders different from BrewDesk',
            'Compare the **business day**: by UTC day **' + CU.dual[0] + '** of **' + CU.dual[1] + '** days differed, by Berlin day **' + CU.dual[2] + '**',
            'One short freeze, a rehearsal, and a **way back**: the old system stays read-only for an agreed time'
          ] },
          { h: 'Operate', items: [
            'Three gates: the **extract check**, the **load** and a **limit on the rejected share** of a batch. The check stopped **' + STOPPED + '** of 4 changes. A new time format loaded **' + ISO.orders + '** orders with exit code **' + ISO['exit code'] + '**, and a limit of **' + K.limit + '%** stops it at batch **' + ISO['first batch above the limit'] + '** (**' + ISO['worst batch rejects (%)'].toFixed(1) + '%** against **' + U['worst batch rejects (%)'].toFixed(1) + '%**)',
            'A decimal point gave **' + n(PT['rows that differ']) + '** orders a total 100 times too big, with a normal share of rejects and exit code **' + PT['exit code'] + '**. Only the sum in the control file saw it',
            'An order with its lines takes about **' + Math.round(BPO) + '** bytes, so a billion orders take about **' + Math.round(MIN1) + ' minutes** over 1 Gbit/s at 70%. The time goes to the rules, the checks, the code and the dual run'
          ] },
          { h: 'Tools and safety (docs, not run here)', items: [
            'A managed service such as AWS Database Migration Service, Azure Database Migration Service, Google Datastream or Qlik Replicate moves tables and follows the change log of the source. The mapping, the ledger and the independent check stay yours (docs)',
            'Converters such as SnowConvert and the SQL translation of BigQuery rewrite syntax. A person tests the meaning by comparing the old and the new report on the same days (docs)',
            'Encrypt the extracts, give one account the least access, mask the test copy, and delete the extracts on a date. Ask the data protection officer where the data may go (docs)'
          ] }
        ]
      }),

      B.recap({
        id: 'm6-recap', n: 6, badge: 'Migration Lead', color: '#A16207',
        pts: [
          'You prove an **extract** with a control file, and you read text, numbers, dates and time zones with one rule each in a **signed mapping**.',
          'You load with a **ledger**, so that every source row has one place and one reason, and a rerun gives the same tables.',
          'You **reconcile** with four checks and a source side that shares no code with the load, and you know that a green result proves a copy and not the source.',
          'You **cut over** with a change feed that is late and out of order, a dual run on the business day, one short freeze and a way back.',
          'You **run the project**: three gates for a changed export, a split between buying and writing, a transfer time, and extracts that you delete on a date.'
        ],
        lines: [
          'I can say what each check sees and what it cannot see.',
          'I can show a wrong number with a count and a query.',
          'I can plan a migration with a proof for every step.'
        ]
      })
    ])
  });
})();
