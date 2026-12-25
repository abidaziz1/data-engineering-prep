/* Mission 4: correct, and safe to repeat.
   The crash points and the four designs come from semantics.py (a consumer, a broker and a real DuckDB sink, every crash point tried, rows counted).
   The reruns and the late events come from backfill.py (one day and one hour of the 30-day sample, written again and again).
   The coding round (a consumer that is crashed before every call) comes from js/round.js, which verify/capture_round.py wrote: SQLite in memory and a broker that is one number.
   What Kafka, a warehouse, Debezium or a table format do in general is from documentation and did not run. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var SM = C('semantics'), BF = C('backfill'), EV = C('events');
  var SRUN = X('semantics.run'), BRUN = X('backfill.run'), SPY = G.file('semantics.py');
  var DES = ['commit first, then write', 'write first, then commit', 'write first, then commit, keyed sink', 'write and commit in one transaction'];
  var LOGS = ['clean log', 'log with a producer retry'], POINTS = ['no crash', 'after the read', 'in the middle', 'after both steps'];
  function sem(design, log, point) {
    var r = G.table('semantics.matrix').rows.filter(function (x) { return x[0] === design && x[1] === log && x[2] === point; })[0];
    if (!r) throw new Error('semantics.matrix has no row ' + design + ' / ' + log + ' / ' + point);
    return { schedules: r[3], lost: r[4], dup: r[5], ok: r[6] };
  }
  function total(design, log) {
    var t = { schedules: 0, lost: 0, dup: 0, ok: 0 };
    POINTS.forEach(function (p) { var s = sem(design, log, p); t.schedules += s.schedules; t.lost += s.lost; t.dup += s.dup; t.ok += s.ok; });
    return t;
  }
  var A_MID = sem(DES[0], LOGS[0], 'in the middle'), B_MID = sem(DES[1], LOGS[0], 'in the middle'), C_MID = sem(DES[2], LOGS[0], 'in the middle'), D_MID = sem(DES[3], LOGS[0], 'in the middle');
  var A_MIDR = sem(DES[0], LOGS[1], 'in the middle'), B_MIDR = sem(DES[1], LOGS[1], 'in the middle'), C_MIDR = sem(DES[2], LOGS[1], 'in the middle'), D_MIDR = sem(DES[3], LOGS[1], 'in the middle');
  var TA = total(DES[0], LOGS[0]), TB = total(DES[1], LOGS[0]), TC = total(DES[2], LOGS[0]), TD = total(DES[3], LOGS[0]);
  var TAR = total(DES[0], LOGS[1]), TBR = total(DES[1], LOGS[1]), TCR = total(DES[2], LOGS[1]), TDR = total(DES[3], LOGS[1]);
  function rr(job, run) {
    var r = G.table('backfill.reruns').rows.filter(function (x) { return x[0] === job && x[1] === run; })[0];
    if (!r) throw new Error('backfill.reruns has no row ' + job + ' / ' + run);
    return { outcome: r[2], rows: r[3], files: r[4], distinct: r[5], error: r[6] };
  }
  var PW1 = rr('plain write', 1), PW2 = rr('plain write', 2), AP1 = rr('append', 1), AP2 = rr('append', 2), OW1 = rr('overwrite', 1), OW2 = rr('overwrite', 2);
  function ar(unit, by) {
    var r = G.table('backfill.arrived').rows.filter(function (x) { return x[0] === unit && x[1] === by; })[0];
    if (!r) throw new Error('backfill.arrived has no row ' + unit + ' / ' + by);
    return { arrived: r[2], missing: r[3], share: r[4] };
  }
  var D_EARLY = ar('day', '00:05 the next day'), D_FULL = ar('day', '06:00 the next day');
  var H_EARLY = ar('hour', '09:05 the same day'), H_MID = ar('hour', '10:00 the same day'), H_FULL = ar('hour', '15:00 the same day');
  var DAY = BF.day_events, HOUR = BF.hour_events, REP = BF.repair, UPS = BF.upsert_rows, INS = BF.plain_insert_error;
  var SPLIT_SPY = G.span(SPY, /^def run\(design, messages, crash\)/, /return con\.execute\("SELECT order_id, amount FROM sink/);

  G.expect(A_MID.lost === A_MID.schedules && B_MID.dup === B_MID.schedules && C_MID.ok === C_MID.schedules && D_MID.ok === D_MID.schedules, 'in the middle: commit first loses, write first repeats, a keyed sink and a transaction are right on the clean log');
  G.expect(TC.ok === TC.schedules && TCR.ok === TCR.schedules && TD.ok === TD.schedules && TDR.ok === 0, 'the keyed sink is right on both logs, the transaction fails on the log with a producer retry');
  G.expect(PW2.outcome === 'failed' && AP2.rows === 2 * AP1.rows && AP2.distinct === AP1.rows && OW2.rows === OW1.rows && UPS[0] === UPS[1], 'plain write fails, append doubles, overwrite and upsert are stable');
  G.expect(REP.early_rows + REP.added === REP.full_rows && REP.full_rows === HOUR && H_EARLY.missing === REP.added, 'the repair adds the late events of the hour');

  /* The coding round: one consumer that is right and seven that are not, each crashed before every call that it makes, on the two logs of semantics.py (js/round.js). Kafka and a warehouse did not run. */
  var RD = G.round, SOL = RD.file('solution'), STARTER = RD.file('starter');
  function ck(k, id) { return RD.check(k, id); }
  function frac(c) { return c.wrong + ' of ' + c.runs; }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  var CALLS = { clean: RD.calls('clean').length, retry: RD.calls('retry').length };
  var R_SOL = { clean: ck('solution', 'clean'), retry: ck('solution', 'retry') };
  var R_CF = { clean: ck('commit_first', 'clean'), retry: ck('commit_first', 'retry') }, R_WF = { clean: ck('write_first', 'clean'), retry: ck('write_first', 'retry') };
  var R_OR = { clean: ck('or_replace', 'clean'), retry: ck('or_replace', 'retry') }, R_KP = { clean: ck('key_plain_insert', 'clean'), retry: ck('key_plain_insert', 'retry') };
  var R_OT = { clean: ck('one_transaction', 'clean'), retry: ck('one_transaction', 'retry') };
  var R_OB = ck('off_by_one', 'restart'), R_NC = ck('no_commit', 'restart');
  var DIFF_OR = RD.diff('or_replace'), MSGS_R = RD.logs()[1].rows.length;
  G.expect(RD.order().length === 8 && RD.logs().length === 2 && RD.logs()[0].title === LOGS[0] && RD.logs()[1].title === LOGS[1], 'the coding round runs eight consumers on the two logs of the lab');
  G.expect(RD.checks('solution').every(function (c) { return c.ok; }) && CALLS.clean === 13 && CALLS.retry === 15 && R_SOL.clean.runs === CALLS.clean + 1 && R_SOL.retry.runs === CALLS.retry + 1, 'the solution is right in all three checks, with one run for each of its calls and one run with no crash');
  G.expect(MSGS_R === 7 && R_CF.clean.counts.missing === R_CF.clean.wrong && R_CF.clean.wrong === 6 && R_CF.retry.counts.missing === R_CF.retry.wrong && R_CF.retry.wrong === 5 && R_CF.retry.runs === 16, 'the consumer that commits first loses an order in 6 of 14 runs on the clean log and in 5 of 16 on the log with a retry');
  G.expect(R_WF.clean.counts.repeated === 6 && R_WF.clean.runs === 13 && R_WF.retry.wrong === R_WF.retry.runs && R_WF.retry.first.crash_at === null && R_OR.clean.wrong === 6 && R_OR.retry.wrong === R_OR.retry.runs && R_OR.retry.runs === 15 && R_OR.clean.first.call === 'broker.commit(1)', 'a plain insert and an OR REPLACE with no key repeat an order in 6 of 13 runs on the clean log and in every run on the other, the first with no crash');
  G.expect(R_KP.clean.counts.error === 6 && R_KP.clean.runs === 14 && R_KP.retry.counts.error === 9 && R_KP.retry.runs === 9 && /UNIQUE constraint failed/.test(R_KP.retry.said) && !ck('key_plain_insert', 'restart').ok, 'a key with a plain insert stops with an error in 6 of 14 and 9 of 9 runs');
  G.expect(R_OT.clean.ok && R_OT.clean.runs === 26 && !R_OT.retry.ok && R_OT.retry.wrong === R_OT.retry.runs && R_OT.retry.runs === 30 && R_OT.retry.counts.repeated === 30, 'one transaction is right in all 26 runs on the clean log and wrong in all 30 on the log with a retry');
  G.expect(!R_OB.ok && R_OB.counts.clean === 1 && R_OB.counts.retry === 1 && !R_NC.ok && R_NC.counts.clean === 6 && R_NC.counts.retry === 7 && ck('off_by_one', 'clean').ok && ck('no_commit', 'retry').ok, 'the consumers that commit wrongly leave the table right and read 1 message, and 6 and 7, when started again');
  G.expect(DIFF_OR.removed.some(function (l) { return /CREATE UNIQUE INDEX/.test(l); }) && !DIFF_OR.added.some(function (l) { return /CREATE UNIQUE INDEX/.test(l); }), 'the consumer with no key is the solution without the line that creates the key');
  G.expect(A_MID.lost === 6 && R_CF.clean.counts.missing === A_MID.lost && B_MID.dup === 6 && R_WF.clean.counts.repeated === B_MID.dup && TD.ok === TD.schedules && TDR.ok === 0 && R_OT.clean.ok && !R_OT.retry.ok, 'the coding round says what the lab says: commit first loses an order and write first repeats one in 6 tries of the clean log, and a transaction fails on the log with a retry');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Correct, and safe to repeat', short: 'Correct', blurb: 'A crash at every point, a rerun that doubles a day, and a delete that never arrives', minutes: 65,
    focus: ['mart'],
    goals: [
      'Say what **at-most-once**, **at-least-once** and **exactly-once** mean, and what each one does to a row when a consumer crashes.',
      'Make a write **idempotent** with a key, and say why a transaction on the consumer is not enough.',
      'Rerun a **day** or an **hour** without doubling it, and say when the period is complete.',
      'Carry **updates and deletes** from a database to a warehouse, in order.'
    ],
    say: 'A pipeline that is fast and wrong is worse than one that is slow. I wrote a small consumer and crashed it at every point, for four designs, and counted the rows. Then I wrote one day four ways and counted again.',
    scenes: [
      B.flow({
        id: 'm4-flow', t: 1, src: 'docs', title: 'Read, write, commit: where a crash can come', g: 'delivery', legend: true,
        steps: [
          { say: 'A consumer does three things for each order: it reads the order, it writes it to the sink, and it remembers how far it got. A crash can come between any two of them. Press Next and follow one order.', focus: ['pro', 'bro', 'con', 'snk', 'off'], cap: 'Three steps, two gaps between them.' },
          { say: 'Step 1. The producer, the app backend, sends an order to the **broker**. The broker keeps it in a log at an **offset**, a position number.', on: ['e1'], focus: ['pro', 'bro'], cap: 'The log gives every order a place.' },
          { say: 'Step 2. The consumer reads the next order. It starts from the **committed offset**, the last position that it said was done.', on: ['e2'], focus: ['bro', 'con'], cap: 'A restart begins at the committed offset.' },
          { say: 'Step 3. The consumer **writes** the order to the sink, a table. If it crashes before this step, nothing is written. If it crashes after, the row is there.', on: ['e3'], focus: ['con', 'snk'], tags: ['tg_crash', 'tg_lost'], cap: 'The write and the commit are two separate acts.' },
          { say: 'Step 4. The consumer **commits** the offset: it records that this order is done. After a crash the consumer starts again from the last commit. Commit before the write and a crash loses the order. Commit after the write and a crash repeats it.', on: ['e4'], focus: ['con', 'off'], tags: ['tg_crash'], cap: 'Lose it or repeat it. Pick one.' },
          { say: 'Step 5. The broker confirms the order to the producer. If the confirmation is lost, the producer sends the same order again, and the log holds it **twice**. No consumer crash is needed for this.', on: ['e5'], focus: ['bro', 'pro'], tags: ['tg_dup'], cap: 'A retry makes a duplicate before the consumer sees anything.' }
        ]
      }),

      B.widget({ id: 'm4-lab-crash', kind: 'semlab', t: 1, src: 'rec', title: 'Lab: crash the consumer' }),

      B.term({
        id: 'm4-term-sem', t: 2, src: 'rec', title: 'Four designs, a crash in the middle',
        say: 'I ran `semantics.py`. It tries every message of a small log and every crash point, for four designs and two logs, and counts the rows in a real DuckDB table. Here are the lines for the crash in the middle of the work on one order. Press Next.',
        lines: function () { return G.plain(G.grep(SRUN, /^(python|done|semantics: .* \| in the middle \| )/)); },
        after: 'Each line gives the design, the log, the crash point, the **number of crashes that were tried**, and how many of them **lost** an order, **duplicated** one or ended **correct**. On the clean log a crash in the middle loses an order in **' + A_MID.lost + ' of ' + A_MID.schedules + '** tries when the commit comes first, repeats an order in **' + B_MID.dup + ' of ' + B_MID.schedules + '** when the write comes first, and ends correct **' + C_MID.ok + ' of ' + C_MID.schedules + '** times with a keyed sink and **' + D_MID.ok + ' of ' + D_MID.schedules + '** with one transaction. The second line of each pair has a log in which the producer sent order 1003 twice.',
        afterKind: 'tip',
        doneSay: 'A crash is a test that you can run on purpose.'
      }),

      B.cmp({
        id: 'm4-cmp-sem', t: 1, src: 'rec', title: 'What each design promises, and what it did',
        say: 'All crash points together. The two number columns count the crashes that ended with every order in the table exactly once. The retry log is the one in which the producer sent order 1003 twice. Press Next to read one design at a time.',
        cols: ['Design', 'Promise', 'Correct, clean log', 'Correct, retry log', 'What goes wrong'],
        hl: 4,
        rows: [
          [DES[0], 'At most once', TA.ok + ' of ' + TA.schedules, TAR.ok + ' of ' + TAR.schedules, 'A crash between the commit and the write loses the order'],
          [DES[1], 'At least once', TB.ok + ' of ' + TB.schedules, TBR.ok + ' of ' + TBR.schedules, 'A crash between the write and the commit repeats the order'],
          [DES[2], 'At least once, keyed', TC.ok + ' of ' + TC.schedules, TCR.ok + ' of ' + TCR.schedules, 'Nothing: a repeat writes the same row to the same key'],
          [DES[3], 'Exactly once from the log', TD.ok + ' of ' + TD.schedules, TDR.ok + ' of ' + TDR.schedules, 'A crash is safe. A duplicate that is already in the log is written twice']
        ],
        steps: [
          { upto: 1, say: '**At most once** commits first. It never repeats an order, and it loses one for every crash between the two steps: **' + A_MID.lost + ' of ' + A_MID.schedules + '** tries on the clean log. Use it only for data that you can afford to lose, such as a debug counter.' },
          { upto: 2, say: '**At least once** writes first. It loses nothing, and a crash in the middle repeats an order: **' + B_MID.dup + ' of ' + B_MID.schedules + '**. On the log with a producer retry every try repeats an order, because the duplicate is already in the log.' },
          { upto: 3, say: 'Writing first, **and writing to a key**, makes the repeat harmless. The second write of order 1003 replaces the row with the same row. This design ends correct in every try: **' + TC.ok + ' of ' + TC.schedules + '** and **' + TCR.ok + ' of ' + TCR.schedules + '**.' },
          { upto: 4, say: 'A **transaction** writes the row and the offset together, which fixes the consumer crash: **' + TD.ok + ' of ' + TD.schedules + '**. It cannot fix a duplicate that is already in the log: **' + TDR.ok + ' of ' + TDR.schedules + '**, because the sink has no key to see that the second copy is the same order.' }
        ]
      }),

      B.quiz({
        id: 'm4-q-guarantee', t: 1,
        q: 'A consumer writes an order to the table and then commits its offset. It crashes **between** the two steps and restarts. What is in the table afterwards?',
        opts: [
          { t: 'The order, twice, unless the write is idempotent', fb: '' },
          { t: 'The order, once', fb: 'Not by itself. After the restart the consumer starts from the last commit, which is before this order, so it reads and writes the order again. In the recording this happens in **' + B_MID.dup + ' of ' + B_MID.schedules + '** tries.' },
          { t: 'No order at all', fb: 'That is the other design, the one that commits first. Here the write happened before the crash, so the order is in the table.' },
          { t: 'It depends on the broker: a good broker never repeats an order', fb: 'The broker cannot know that the write happened. It knows only the last commit. The consumer and the sink carry that responsibility.' }
        ],
        ok: 0,
        why: 'Write first and commit second is **at least once**: a crash between the two repeats the order. In the recording **' + B_MID.dup + ' of ' + B_MID.schedules + '** crashes at that point leave a duplicate. The fix is on the sink: write to a **key**, so the second write replaces the first (the keyed design ends correct in **' + C_MID.ok + ' of ' + C_MID.schedules + '** tries).'
      }),

      B.bug({
        id: 'm4-bug-commit', t: 2, q: 'This consumer must never lose an order. Click the line that can lose one.',
        file: 'consume_orders.py', lang: 'python',
        code: 'for message in broker.read(from_offset=consumer.offset):\n    consumer.commit(message.offset + 1)      # remember that this order is done\n    sink.write(message.order_id, message.amount)\n',
        bad: [2],
        hint: 'What is in the table if the consumer crashes after line 2 and before line 3?',
        why: 'The offset is committed **before** the write. A crash between the two lines leaves the order unwritten, and the restart starts after it. In the recording this loses an order in **' + A_MID.lost + ' of ' + A_MID.schedules + '** tries. The order never comes back, and nothing fails.',
        fix: 'for message in broker.read(from_offset=consumer.offset):\n    sink.upsert(message.order_id, message.amount)     # a repeat writes the same row to the same key\n    consumer.commit(message.offset + 1)               # commit after the write\n',
        cheer: 'Write first, commit second, and write to a key.'
      }),

      B.quiz({
        id: 'm4-q-idempotent', t: 2, src: 'rec',
        q: 'The producer sometimes sends an order twice, and the consumer sometimes crashes. Which design ends with every order in the table once, at every crash point, on **both** logs of the recording?',
        opts: [
          { t: 'Write first, then commit, to a table with a key: **' + TC.ok + ' of ' + TC.schedules + '** and **' + TCR.ok + ' of ' + TCR.schedules + '** correct', fb: '' },
          { t: 'Write and commit in one transaction: **' + TD.ok + ' of ' + TD.schedules + '** on the clean log and **' + TDR.ok + ' of ' + TDR.schedules + '** on the log with a retry', fb: 'The transaction protects the consumer from its own crash. The second copy of order 1003 is a new message in the log, so the transaction writes it a second time.' },
          { t: 'Write first, then commit, to a table with no key: **' + TB.ok + ' of ' + TB.schedules + '** and **' + TBR.ok + ' of ' + TBR.schedules + '** correct', fb: 'It repeats an order after a crash in the middle, and it repeats the producer duplicate in every try.' },
          { t: 'Commit first, then write: **' + TA.ok + ' of ' + TA.schedules + '** and **' + TAR.ok + ' of ' + TAR.schedules + '** correct', fb: 'It loses an order after a crash in the middle, and it still writes the producer duplicate.' }
        ],
        ok: 0,
        why: '**At least once delivery plus an idempotent sink** is the design that works in every case here. People call the result exactly-once, and it is exactly-once in its **effect**: the order can be delivered twice, and the table changes once. The key is the order id, a value that the data already carries.'
      }),

      B.decide({
        id: 'm4-dec-exactly', t: 2, src: 'rec', title: 'Decision: what do you promise about duplicates?',
        scenario: 'Finance asks: "Can you promise that every order is counted exactly once?" The pipeline reads from a broker, writes to a warehouse table, and the producer retries when it does not get an acknowledgement. You can change the consumer and the table. What do you promise?',
        opts: [
          { t: 'Delivery is at least once, and the table has the order id as its key, so a repeat changes nothing. Plus a nightly check that counts rows and distinct ids', d: 'The recording ends correct in **' + TC.ok + ' of ' + TC.schedules + '** and **' + TCR.ok + ' of ' + TCR.schedules + '** tries. The check catches the day when the key is missing or wrong.', lose: 'The key must exist in the data, and every writer must use it. A table that allows two rows with one id breaks the promise.' },
          { t: 'Exactly once, because the broker offers transactions', d: 'It is a short answer, and it sounds safe.', lose: 'In the recording a transaction on the consumer ends correct in **' + TD.ok + ' of ' + TD.schedules + '** tries on a clean log and **' + TDR.ok + ' of ' + TDR.schedules + '** when the producer retried. The promise breaks at the first producer retry.' },
          { t: 'At most once: a lost order is better than a double count', d: 'There are never duplicates.', lose: 'Finance counts revenue, so a lost order is a wrong total: **' + A_MID.lost + ' of ' + A_MID.schedules + '** crashes lose one. Nobody is told.' },
          { t: 'Nothing: duplicates are rare, so ignore them', d: 'No extra work.', lose: 'In the recording every try on the log with a producer retry duplicates the order when the table has no key (**' + TBR.dup + ' of ' + TBR.schedules + '**). Rare is not never, and revenue is the number that people check.' }
        ],
        pick: 0,
        why: 'Promise what you can show. **At least once plus an idempotent sink** is a promise that you can test by running the pipeline twice and comparing the counts. A promise of exactly once from the broker alone fails in the recording as soon as the producer retries.',
        when: 'If the sink has no key and cannot get one, deduplicate when you read: keep the first row for each order id, in a view, and count the removed rows as a metric.'
      }),

      B.challenge({
        id: 'm4-ch', sec: 600, t: 2, title: 'Coding round: a consumer that survives every crash', file: 'my_consumer.py', lang: 'python',
        say: 'Coding round. Decide where you commit before you open a hint. The solution comes with what a checker said about it, and about seven other consumers.',
        q: 'Brewline\'s order consumer reads orders from a log and writes them to a table. The process can die at **any** moment, and a supervisor starts it again with the same arguments. **Write** `consume(log, db, broker)` so that, after any crash and restart, the table holds every order of the log **exactly once**, and a consumer that has finished does not read the log again. Use only the standard library.\n\n' +
          '- `log[offset]` is the order at that offset, as `(order_id, amount)`. `len(log)` is the number of messages.\n' +
          '- `db.execute(sql, params)` runs one statement in SQLite at once. The table `sink(order_id, amount)` has **no key**, and the table `progress(next_offset)` holds one row: 0. `BEGIN` and `COMMIT` group statements.\n' +
          '- `broker.committed` is the offset that the broker remembers for you, 0 at the start. `broker.commit(next_offset)` changes it.\n\n' +
          'The checker kills your process just before **each** call to `db.execute` or `broker.commit`: one run for each call, and one run with no crash. The database drops a transaction that was open. Your function is loaded again and started with the same arguments, so nothing in memory survives. A third check starts a consumer that has finished once more.',
        data: [
          {
            name: 'The two logs that the checker runs. Each cell is the order id and the amount', mono: false, cols: ['Offset', 'Clean log', 'Retry log'],
            rows: RD.logs()[1].rows.map(function (r, i) {
              var c = RD.logs()[0].rows[i];
              return [String(i), c ? c[0] + ', ' + c[1] : 'no message', r[0] + ', ' + r[1]];
            })
          },
          {
            name: 'What the three checks look at', mono: false, cols: ['Check', 'Runs', 'It is right when'],
            rows: [
              [cap(RD.logs()[0].title), 'one run with no crash, and one with a crash before each call', 'the table holds orders 1001 to 1006, once each'],
              [cap(RD.logs()[1].title), 'the same', 'the table holds orders 1001 to 1006, once each, although the log holds order 1003 twice'],
              ['Started again after it finished', 'one more start after each run with no crash', 'the consumer reads no message, and the table does not change']
            ]
          }
        ],
        starter: STARTER,
        hints: [
          'Start from the broker: `range(broker.committed, len(log))`. The place where the consumer starts is the one thing that survives a crash, so keep it in one place.',
          'Write first, then commit. A crash between the two repeats one message after the restart. Commit first and the same crash loses the message, and nothing says so.',
          'A repeat must not add a second row, and the table has no key. Make one: `CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)`, then write with `INSERT OR REPLACE`. Without the index there is nothing to replace.',
          'Commit the offset of the **next** message to read, `offset + 1`. A consumer that commits `offset` reads its last message again at every start.'
        ],
        sol: SOL,
        solSay: 'Compare it with your own. The pieces that matter: one place that holds the offset, a write that a repeat cannot double, the commit after the write, and `offset + 1`. A consumer that keeps the offset in the `progress` table and writes to a key inside one transaction passes too.',
        res: {
          msg: 'what the checker said about the solution on two logs, run by round/roundlib.py. Nothing ran Kafka', mono: false,
          cols: ['Check', 'Runs', 'Outcome'],
          rows: [
            [cap(RD.logs()[0].title), 'a crash before each of the ' + CALLS.clean + ' calls, and a run with no crash', 'every order once, in all ' + R_SOL.clean.runs + ' runs'],
            [cap(RD.logs()[1].title), 'a crash before each of the ' + CALLS.retry + ' calls, and a run with no crash', 'every order once, in all ' + R_SOL.retry.runs + ' runs'],
            ['Started again after it finished', 'one more start after each run with no crash', 'no message read, no change to the table']
          ]
        },
        expl: [
          '**Write first, then commit.** A crash can come between any two calls. Commit first and a crash before the write loses the message, because the restart begins after it. The consumer that commits first ends wrong in **' + frac(R_CF.clean) + '** runs on the clean log, and each of those runs has a missing order. The lab of this mission crashed at three points of each message. This checker crashes before every call, so no design passes by being right at the three points only.',
          '**A repeat must change nothing.** Write first and a crash between the write and the commit repeats one message after the restart. The consumer with a plain `INSERT` ends with an order twice in **' + frac(R_WF.clean) + '** runs on the clean log. On the log with a producer retry it is wrong in **' + frac(R_WF.retry) + '** runs, including the run with no crash at all, because the log holds order 1003 twice before the consumer starts.',
          '**The key is what makes a repeat harmless.** `INSERT OR REPLACE` replaces a row only when a unique key says that the new row is the same row. On a table with no key it is a plain insert, and the checker says so: that consumer is wrong in **' + frac(R_OR.clean) + '** and **' + frac(R_OR.retry) + '** runs, the same numbers as a plain insert. The solution makes the key with `CREATE UNIQUE INDEX IF NOT EXISTS`. Keep the `IF NOT EXISTS`: the consumer starts again after every crash, and a second `CREATE UNIQUE INDEX` without it stops with an error.',
          '**A key with a plain insert turns a repeat into an error.** The second `INSERT` of an order stops the consumer with `UNIQUE constraint failed`, after every crash that falls between the write and the commit: **' + frac(R_KP.clean) + '** runs on the clean log, and **' + frac(R_KP.retry) + '** on the log with a retry, where the producer\'s second copy of order 1003 stops it with no crash at all. An error is better than a silent double, and the pipeline is stuck until someone handles the duplicate. `INSERT OR REPLACE` (or `INSERT OR IGNORE`) turns the repeat into a write that changes nothing.',
          '**A transaction fixes the crash. It does not fix the producer.** The offset lives in the `progress` table, and one transaction writes the row and the offset together. On the clean log that consumer is right in all **' + R_OT.clean.runs + '** runs: a crash at any call leaves both or neither. The second copy of order 1003 is a new message at a new offset, so the same transaction writes a second row. It is wrong in all **' + R_OT.retry.runs + '** runs on the log with a retry, with or without a crash. The lab shows the same split: **' + TD.ok + ' of ' + TD.schedules + '** correct on the clean log and **' + TDR.ok + ' of ' + TDR.schedules + '** with a retry.',
          '**Commit the next offset.** Two consumers write the right table in every run and still fail the third check. One commits `offset`, so the broker stays one message behind and the consumer reads its last message again at every start: **' + R_OB.counts.clean + '** message. The other never commits, so it reads the whole log again: **' + R_NC.counts.clean + '** messages on the clean log and **' + R_NC.counts.retry + '** on the other. The write hides the mistake, because a repeat changes nothing. The cost shows up as hours of reading old messages, and as duplicates on the day that the write is not idempotent.',
          'The checker does not read your code. It runs your `consume` in a new process for each run: **' + CALLS.clean + '** calls make **' + R_SOL.clean.runs + '** runs on the clean log, and **' + CALLS.retry + '** calls make **' + R_SOL.retry.runs + '** on the other. Any consumer that leaves the right table passes, and the recording ran **seven other consumers** through it. The limit is the model: the database is SQLite in memory and the broker is one number. A real commit can also fail by timing out after it worked (documentation), which this model does not try.'
        ],
        cx: 'The follow-up: **what if the table cannot have a key?** Many warehouses accept a key in the table definition and do not enforce it (documentation). Then you merge by the order id, or delete the order and insert it again inside one transaction, and you run a nightly check that counts rows against distinct ids. The checker accepts both, because it looks at the table and never at your code. Cost: one write for each message. A faster design writes a batch and commits once after it. A crash then repeats the whole batch, and an idempotent write allows that.'
      }),

      B.term({
        id: 'm4-ch-run', t: 2, src: 'rec', title: 'The checker on an OR REPLACE with no key',
        say: 'This consumer is the solution without the line that makes the key. It writes first, commits second and uses `INSERT OR REPLACE`. Read what the checker says.',
        lines: function () { return G.plain(RD.cli('or_replace')); },
        after: 'The change is the line that makes the key: `CREATE UNIQUE INDEX` and its comment are gone. What is left looks careful: write first, commit second, and `INSERT OR REPLACE`. The checker finds two faults. A crash **between the write and the commit** repeats a message, and **' + frac(R_OR.clean) + '** runs on the clean log end with an order twice. The first is a crash before call ' + R_OR.clean.first.crash_at + ', `' + R_OR.clean.first.call + '`. On the log with a producer retry **' + frac(R_OR.retry) + '** runs fail, the first with no crash at all: the log holds order 1003 twice, and with no key the second copy is a second row. `OR REPLACE` replaces a row only when a unique key says that two rows are the same.',
        afterKind: 'warn',
        doneSay: 'A repeat is harmless only when the table knows what a repeat is.'
      }),

      B.cmp({
        id: 'm4-ch-cmp', t: 2, src: 'rec', title: 'Seven other consumers, and what the checker said',
        say: 'A checker that never failed would prove nothing, so I ran seven other consumers through it. Each one is the solution with a few lines changed, except the one with the transaction, which keeps the offset in the database. Press Next.',
        cols: ['The consumer', 'Checks that it fails', 'What the checker said first'],
        hl: 2,
        rows: RD.order().slice(1).map(function (k) {
          var NAME = {
            commit_first: 'Commits the offset, then writes, to a table with a key',
            write_first: 'Writes with a plain INSERT, then commits, to a table with no key',
            or_replace: 'Writes with INSERT OR REPLACE, then commits, to a table with no key',
            key_plain_insert: 'Adds the key and keeps the plain INSERT',
            one_transaction: 'Writes the row and the offset in one transaction, to a table with no key',
            off_by_one: 'Commits the offset that it read, not the next one',
            no_commit: 'Never commits'
          }[k];
          var fails = RD.failed(k).map(function (c) {
            return c.check === 'restart' ? 'Started again' : (c.check === 'clean' ? 'Clean log' : 'Log with a retry') + ': ' + frac(c) + ' runs';
          }).join('. ');
          return [NAME, fails, RD.failed(k)[0].said];
        }),
        steps: [
          { upto: 1, say: '**Commit first** loses orders: **' + frac(R_CF.clean) + '** runs on the clean log, and **' + frac(R_CF.retry) + '** on the other. That log holds **' + MSGS_R + '** messages, so **' + MSGS_R + '** crashes come before a write, and **' + (MSGS_R - R_CF.retry.wrong) + '** lose nothing: the other copy of order 1003 writes it. A duplicate in the log saved that order by accident.' },
          { upto: 3, say: '**Write first** with a plain `INSERT`, and `INSERT OR REPLACE` with no key, repeat an order in the same **' + frac(R_WF.clean) + '** runs on the clean log and in **' + frac(R_WF.retry) + '** on the log with a retry. The two consumers behave the same, because with no key there is nothing to replace.' },
          { upto: 4, say: 'A key with a plain `INSERT` does not repeat an order. It **stops**: `UNIQUE constraint failed` in **' + frac(R_KP.clean) + '** runs on the clean log, and in **' + frac(R_KP.retry) + '** on the other, where the producer\'s copy of order 1003 stops it with no crash at all.' },
          { upto: 5, say: 'A **transaction** that holds the offset is right in all **' + R_OT.clean.runs + '** runs on the clean log and wrong in all **' + R_OT.retry.runs + '** on the other. It cannot tell that the second copy of order 1003 is the same order.' },
          { upto: 7, say: 'The last two write the right table in every run and fail the **third** check. Committing `offset` leaves the broker one message behind, so the consumer reads its last message again at every start. Never committing makes it read **' + R_NC.counts.clean + '** messages, or **' + R_NC.counts.retry + '**. The table stays right only because the write is idempotent.' }
        ]
      }),

      B.term({
        id: 'm4-term-backfill', t: 2, src: 'rec', title: 'Write one day four times',
        say: 'I ran `backfill.py`. It takes the day 2026-03-15 of the sample, **' + n(DAY) + '** events, and writes it again and again with four jobs. Press Next to read the lines.',
        lines: function () { return G.plain(BRUN); },
        after: 'The `rerun` lines: a **plain write** into a folder works once and fails the second time (`' + PW2.error.replace('"<folder>"', 'the folder') + '`). **Append** gives **' + n(AP2.rows) + '** rows and **' + AP2.files + '** files for **' + n(AP2.distinct) + '** different ids. **Overwrite** gives **' + n(OW2.rows) + '** again. The `upsert` lines run a merge by key twice: **' + n(UPS[0]) + '** and **' + n(UPS[1]) + '**. A plain `insert` of the same day into a table with a key fails: `' + INS + '`.',
        afterKind: 'tip',
        doneSay: 'A rerun is a test that your job can fail.'
      }),

      B.cmp({
        id: 'm4-cmp-rerun', t: 1, src: 'rec', title: 'Four ways to write the day again',
        say: 'The `rerun` lines in one table. The job ran twice, on the same day. Press Next to read what each way gave.',
        cols: ['Way to write', 'First run', 'Second run', 'What it means'],
        hl: 3,
        rows: [
          ['Plain write to a folder', n(PW1.rows) + ' rows', 'Fails: the folder is not empty', 'Safe and stuck. A person has to clear the folder'],
          ['Append', n(AP1.rows) + ' rows', n(AP2.rows) + ' rows in ' + AP2.files + ' files', 'Every row of the day twice. No error, no alert'],
          ['Overwrite the day', n(OW1.rows) + ' rows', n(OW2.rows) + ' rows in ' + OW2.files + ' file', 'Stable. The day is replaced as a unit'],
          ['Merge by key (upsert)', n(UPS[0]) + ' rows', n(UPS[1]) + ' rows', 'Stable. A row that changed is updated, a new row is added'],
          ['Plain insert into a keyed table', 'Works once', 'Fails: ' + INS, 'Safe and stuck, like the plain write']
        ],
        steps: [
          { upto: 2, say: 'The two ways that **stop** are the better failures. The plain write refuses a second run and the keyed insert refuses a duplicate. A person looks at them. The way that **doubles** is the dangerous one: it succeeds and nobody looks.' },
          { upto: 3, say: '**Append** is right for a job that runs once for each batch of new rows and never again. In a pipeline that is rerun, it turns a repair into **' + n(AP2.rows) + '** rows for **' + n(AP2.distinct) + '** different ids. The day is now counted twice in every sum.' },
          { upto: 5, say: '**Overwrite the partition** and **merge by key** are the two that you can repeat. Overwrite fits a batch that rebuilds a whole day. Merge fits a table that gets updates, such as orders. Both give **' + n(OW2.rows) + '** rows on the second run.' }
        ]
      }),

      B.incident({
        id: 'm4-inc-double', t: 1, src: 'rec', title: 'Incident: revenue doubled on the 15th', time: '09:20',
        alert: '**Finance reports that the revenue of 15 March is twice the usual level.** The nightly job failed at the last step, and an engineer started it again at 07:00. This case is built from the recorded `append` job, which wrote the same day twice.',
        clues: ['The job log says `succeeded`, with no error', 'The table holds **' + n(AP2.rows) + '** rows for the day, and a normal day holds **' + n(AP1.rows) + '**', 'Counting **different** order ids gives **' + n(AP2.distinct) + '**', 'The job writes with `append`'],
        opts: [
          { t: 'Compare the rows with the distinct ids, replace the day with one write of the day (overwrite the partition or merge by key), and change the job so that a second run gives the same table. Then add a check on rows against distinct ids', fb: '' },
          { t: 'Delete every second row of the table', fb: 'The table has no row order that tells you which rows are the copies. You would delete real rows or keep copies, and you would not know which.' },
          { t: 'Divide the revenue by two in the dashboard', fb: 'It hides the symptom for one day. The next rerun doubles the number again, and any sum that is not a revenue sum is still wrong.' },
          { t: 'Tell the engineers never to rerun the job', fb: 'The job failed once and will fail again. A rule that nobody can follow in an incident is not a fix.' }
        ],
        best: 0,
        why: 'The recording has this case. After the second run the table holds **' + n(AP2.rows) + '** rows and **' + n(AP2.distinct) + '** different ids, in **' + AP2.files + '** files. The job did what it was told: it appended. The repair is to write the day as **one unit** that a second run replaces. The check that would have caught it is a count of rows against a count of distinct ids.',
        checks: [
          ['Count rows and distinct ids', 'The table holds ' + n(AP2.rows) + ' rows and ' + n(AP2.distinct) + ' different ids. Rows twice the ids means every row was written twice.'],
          ['Find the run', 'Two runs wrote the day: the failed run that was cut short, and the run at 07:00. Both appended.'],
          ['Replace the day', 'Overwrite the partition of the 15th with one clean run, or merge by order id. The result is ' + n(OW2.rows) + ' rows however many times you run it.'],
          ['Check the other days', 'Count rows against distinct ids for the last 30 days. A rerun that happened and was not noticed shows up the same way.']
        ],
        tell: 'The revenue of the 15th doubled because the job failed at its last step, we started it again, and it appends. The day held ' + n(AP2.rows) + ' rows for ' + n(AP2.distinct) + ' orders. I replaced the day with one run, and I changed the job to overwrite the partition, so a second run leaves the same ' + n(OW2.rows) + ' rows. I added a check on rows against distinct ids, and I looked at the other 29 days.',
        prevent: ['Write each day as **one unit** that a rerun replaces (overwrite the partition or merge by key)', 'A check of **rows against distinct ids** after every load', 'A **rerun in a test**: run the job twice on a copy and compare the counts']
      }),

      B.cmp({
        id: 'm4-cmp-arrived', t: 2, src: 'rec', title: 'When is a day, or an hour, complete?',
        say: 'Events arrive late, so a period is never complete at its end. The recording counts what had arrived by each time. Press Next to read it.',
        cols: ['Period', 'Counted at', 'Events that had arrived', 'Still missing', 'Missing'],
        hl: 3,
        rows: G.table('backfill.arrived').rows.map(function (r) { return [r[0] === 'day' ? 'The day 2026-03-15' : 'The hour 08:00', r[1], n(r[2]), n(r[3]), r[4] + '%']; }),
        steps: [
          { upto: 2, say: 'The day had **' + n(DAY) + '** events. A run at 00:05 the next day saw **' + n(D_EARLY.arrived) + '**: **' + D_EARLY.missing + '** were missing (**' + D_EARLY.share + '%**). By 06:00 all of them had arrived. For a daily report the error is small, and a wait of a few hours removes it.' },
          { upto: 5, say: 'The hour 08:00 had **' + n(HOUR) + '** events. A run at 09:05 saw **' + n(H_EARLY.arrived) + '**, **' + H_EARLY.missing + '** short (**' + H_EARLY.share + '%**). At 10:00 **' + H_MID.missing + '** were still missing, and at 15:00 none. A short period has a larger share missing, because the same few late events matter more.' },
          { upto: 5, say: 'Two ways to deal with it. **Wait**: run at 06:00 for the day, with a number that is a few hours old. **Repair**: run early, then run the same job again later and replace the first result. An append would leave **' + n(REP.early_rows + REP.full_rows) + '** rows instead of **' + n(REP.full_rows) + '**.' }
        ]
      }),

      B.quiz({
        id: 'm4-q-wait', t: 2, src: 'rec',
        q: 'The hourly job runs at 09:05 for the hour 08:00 and finds **' + n(H_EARLY.arrived) + '** events. The hour holds **' + n(HOUR) + '** once everything has arrived. What do you do?',
        opts: [
          { t: 'Run the job again later for the same hour, with a write that replaces the hour, and mark the 09:05 number as provisional', fb: '' },
          { t: 'Run the job again later with an append, to add the missing events', fb: 'An append writes the whole hour a second time, so the table holds the early rows and the full hour. The recording shows it: **' + n(AP2.rows) + '** rows for **' + n(AP2.distinct) + '** ids.' },
          { t: 'Ignore the difference: it is only ' + H_EARLY.share + '%', fb: 'For a dashboard that may be fine. A total that finance reconciles to the cent is not, and the share grows for shorter periods.' },
          { t: 'Delay every run by a week so that nothing is ever late', fb: 'Waiting a week makes every number a week old. In the recording the hour is complete by **15:00**, and a late event can still arrive after that.' }
        ],
        ok: 0,
        why: 'A repair run is the normal answer. The first run gives a number that is early and nearly right, and the second run, at 15:00 in the recording, gives the complete hour: **' + n(REP.full_rows) + '** rows, **' + REP.added + '** more than the first. It works because the write **replaces the hour**. Say which numbers are provisional, and when they become final.'
      }),

      B.cmp({
        id: 'm4-cmp-cdc', t: 2, src: 'docs', title: 'Four ways to copy a database table',
        say: 'Orders live in the app database. The warehouse needs them, with every change. These are the four usual ways. Press Next to read what each one sees.',
        cols: ['', 'Full snapshot', 'Query by updated time', 'Dual write', 'Change feed from the log'],
        hl: 4,
        rows: [
          ['How it works', 'Copy the whole table every time', 'Select the rows changed since the last run', 'The app writes to the database and to the queue', 'Read the database log, where every change is recorded'],
          ['Sees a delete', 'Yes: the row is gone from the next copy', 'No: a deleted row is not there to select', 'Only if the app code remembers to send it', 'Yes: a delete is an event'],
          ['Sees every change', 'No: only the state at the time of the copy', 'No: two updates between runs look like one', 'Only if every code path sends it', 'Yes: each change is an event, in order'],
          ['Load on the database', 'High for a large table', 'A query on an indexed column', 'None on the database', 'Low: it reads a log that the database writes anyway'],
          ['Typical tools (not run here)', 'A scheduled copy job', 'Fivetran or Airbyte in incremental mode, a dbt model', 'Application code', 'Debezium, AWS DMS, a managed connector']
        ],
        steps: [
          { upto: 2, say: 'A **snapshot** is simple and shows deletes, and it costs the whole table for each run. **Query by updated time** is cheap, and it **cannot see a delete**: the row that was deleted is not there to select.' },
          { upto: 4, say: 'A **dual write** puts the risk in the application: one code path that forgets to send an event, and the warehouse is wrong without a sign. The **change feed** reads the log that the database already writes, so it sees every insert, update and delete, in the order that they happened.' },
          { upto: 5, say: 'The tools are from documentation, and I did not run any of them. The choice between the columns matters more than the choice of tool. Most teams start the first load with a snapshot and then switch to the change feed.' }
        ]
      }),

      B.quiz({
        id: 'm4-q-delete', t: 2, src: 'docs',
        q: 'An order is deleted in the app database. The warehouse is loaded every night with the rows whose `updated_at` is newer than the last run. What does the warehouse show the next day?',
        opts: [
          { t: 'The deleted order, still there, because a deleted row has no new `updated_at` to select', fb: '' },
          { t: 'No order: the delete reaches the warehouse like any update', fb: 'A query for the rows changed since the last run returns only rows that still exist. The row that was deleted is gone from the source and is not returned.' },
          { t: 'An error, because the row cannot be found', fb: 'Nothing fails. The job does not look for the row, so it cannot miss it. That is why the problem stays hidden.' },
          { t: 'A second copy of the order, marked deleted', fb: 'That happens only when the source keeps the row and marks it, a **soft delete**. A hard delete leaves nothing to copy.' }
        ],
        ok: 0,
        why: 'A load by updated time is blind to a **hard delete**. Three fixes: read the **change feed**, which carries the delete as an event; keep a **soft delete** flag in the source, so the delete is an update; or compare the **keys** of the source and the warehouse every night and remove the difference. Pick one and say which.'
      }),

      B.quiz({
        id: 'm4-q-order', t: 2, src: 'docs',
        q: 'Two updates of the same order, "paid" and then "refunded", reach the queue in this order but through two different partitions. A merge job applies the changes. What can go wrong, and what is the fix?',
        opts: [
          { t: 'The two partitions can be read in any order, so "paid" can be applied last. Key the queue by order id, so that all changes of one order go to one partition, in order', fb: '' },
          { t: 'Nothing: a queue always delivers in the order of sending', fb: 'A queue keeps the order **within one partition**. Across partitions there is no order, and two consumers read at different speeds.' },
          { t: 'The merge job sorts everything by arrival time at the end of the day', fb: 'Arrival time is not the order of the changes. A slow partition delivers an older change later, and the sort puts it last.' },
          { t: 'Use one partition for the whole queue', fb: 'It keeps the order and it limits the throughput to one consumer. The key gives the order that you need, for each order, without the limit.' }
        ],
        ok: 0,
        why: 'Order matters **for one key**. Putting the order id in the queue key sends every change of one order to one partition, and a partition keeps its order (documentation). A second guard is a **version** or an `updated_at` in the row, so that the merge keeps the newest change and ignores an older one that arrives late.'
      }),

      B.order({
        id: 'm4-ord', t: 1, q: 'Put the steps of making a pipeline safe to repeat in order.',
        items: [
          'Find the natural key of the data, such as the order id',
          'Write by that key, or replace the whole partition, so that a second run gives the same table',
          'Write the data first and commit the offset or the marker second',
          'Write to a staging place and swap it in one step, so that a failed run leaves nothing half written',
          'Test it: run the job twice on a copy and compare the counts',
          'Add a check of rows against distinct keys, and alert when they differ'
        ],
        why: 'The key comes first, because every other step needs it. The order of write and commit decides whether a crash loses or repeats a row. The swap protects a reader from a half written day. The test and the check find the day that the first five steps missed.'
      }),

      B.code({
        id: 'm4-code-sem', t: 3, src: 'rec', title: 'semantics.py: one consumer, every crash', file: 'semantics.py', lang: 'python', code: SPY,
        steps: [
          { say: 'The broker is a list and one offset. The sink is a real DuckDB table. The program runs every design on every crash point, and counts. This is a model of the four designs, not Kafka. Press Next.', lines: G.span(SPY, /^"""What happens to the rows/, /^"""$/) },
          { say: 'The four designs are a list of names. The clean log has six orders. The log with a producer retry holds order 1003 twice.', lines: G.span(SPY, /^DESIGNS = /, /^BROKERS = /) },
          { say: 'The keyed sink has a primary key and writes with `INSERT OR REPLACE`. A second write of the same order replaces the first.', lines: G.span(SPY, /^    keyed = design == DESIGNS\[2\]/, /def write\(o\):/) },
          { say: 'The design that commits first writes after the commit. A crash at point 2 comes between them.', lines: G.span(SPY, /if design == DESIGNS\[0\]:/, /write\(o\)                                         # step 2: write/) },
          { say: 'In the transaction design the row and the offset are written together, and a crash at point 2 rolls both back. After a restart the consumer reads its offset from the database, not from the broker.', lines: G.span(SPY, /elif design == DESIGNS\[3\]:/, /con\.execute\("COMMIT"\)/) },
          { say: 'The last branch writes first and commits second. A crash between the two is the one that repeats an order.', lines: G.span(SPY, /^            else:$/, /broker\['committed'\] = o \+ 1                      # step 2: commit/) },
          { say: 'After a crash the consumer starts again with nothing crashing, and the sink rows are returned. `judge` counts the orders that the log holds but the sink lacks, and the extra copies.', lines: G.span(SPY, /^    try:$/, /^    return con\.execute/) }
        ],
        note: 'The lab of this mission runs the same four designs in the browser, and checks every result against the recorded matrix.'
      }),

      B.qa({
        id: 'qa-exactly-once', t: 1, tag: 'Correctness', secs: 90,
        q: 'Can a pipeline deliver every event exactly once?',
        pts: ['Delivery is at most once or at least once', 'A crash between write and commit decides which', 'At least once plus an idempotent write gives the same effect', 'Test it by running twice'],
        short: 'Delivery is either at most once or at least once. If the consumer commits first and then writes, a crash loses the order: in my recording **' + A_MID.lost + ' of ' + A_MID.schedules + '** crashes at that point lost one. If it writes first and commits second, a crash repeats it: **' + B_MID.dup + ' of ' + B_MID.schedules + '**. What I can get is exactly-once **effect**: write at least once, and write to a key, so that a repeat replaces the row. That ended correct in **' + TC.ok + ' of ' + TC.schedules + '** tries and **' + TCR.ok + ' of ' + TCR.schedules + '** on a log where the producer had retried. A transaction on the consumer alone failed that second log: **' + TDR.ok + ' of ' + TDR.schedules + '**.',
        fu: [['What does a transactional broker give you?', 'It makes the read, the write to the broker and the offset commit one unit inside the broker (documentation). It does not make a write to your own table idempotent. The key still does that.'], ['How do you test it?', 'Run the job twice on a copy of the day and compare the rows with the distinct ids. Crash the consumer on purpose in a test. I did both for the recording.']],
        trap: 'Saying exactly once with no word about the sink.',
        real: 'Describe a duplicate or a lost row that you found, and what caused it.'
      }),

      B.qa({
        id: 'qa-idempotent', t: 1, tag: 'Correctness', secs: 75,
        q: 'What does idempotent mean, and how do you make a load idempotent?',
        pts: ['Running it twice gives the same result as once', 'Write by a key, or replace the whole partition', 'Do not append blindly', 'Test it by running twice'],
        short: 'A job is **idempotent** when running it twice leaves the same table as running it once. I make it so in two ways. For a table with updates I **merge by key**: in my recording a merge run twice kept **' + n(UPS[1]) + '** rows. For a batch that builds a day I **overwrite the partition**: **' + n(OW2.rows) + '** rows after two runs. An **append** is the trap: the same day appended twice gave **' + n(AP2.rows) + '** rows for **' + n(AP2.distinct) + '** ids, and no error. I test it by running the job twice on a copy and comparing the counts.',
        fu: [['When is append fine?', 'When each run reads only new data and no run is ever repeated, such as a stream that writes each event once. As soon as a rerun is possible, I change it.'], ['What if there is no natural key?', 'I make one from the columns that identify the row, or I replace the whole partition. A table with no key and a job that appends cannot be repaired safely.']],
        trap: 'Using append in a job that people rerun.',
        real: 'Describe a job that you made safe to rerun.'
      }),

      B.qa({
        id: 'qa-backfill', t: 2, tag: 'Correctness', secs: 90,
        q: 'How do you backfill a day of data, or fix a mistake in the past?',
        pts: ['Rerun the job for that partition', 'The write must replace the partition', 'Late events: wait or repair with a second run', 'Compare the counts, then tell the readers'],
        short: 'I rerun the job for **that partition only**, with a write that **replaces** it, so a second run changes nothing: in my recording an overwrite gave **' + n(OW2.rows) + '** rows after two runs and an append gave **' + n(AP2.rows) + '**. For late events I choose between waiting and repairing. The hour 08:00 had **' + n(HOUR) + '** events, a run at 09:05 saw **' + n(H_EARLY.arrived) + '**, and a repair run at 15:00 wrote all **' + n(REP.full_rows) + '** and added **' + REP.added + '**. Then I compare the counts with the source and tell the readers which numbers changed.',
        fu: [['What if downstream tables already used the old numbers?', 'I rerun the downstream partitions too, in order, and I list the reports that changed. A backfill is a change request. Treat it as one, and do not fix numbers quietly.'], ['How far back can you go?', 'As far back as the raw events exist. That is why I keep the lake as well as the aggregates.']],
        trap: 'Fixing the numbers in the table by hand.',
        real: 'Describe a backfill that you ran, and how you checked it.'
      }),

      B.qa({
        id: 'qa-ordering', t: 2, tag: 'Correctness', secs: 75,
        q: 'How do you keep events in order?',
        pts: ['A queue orders events within one partition', 'Key by the id whose order matters', 'A version or updated time in the row', 'Order across keys is not promised'],
        short: 'A queue keeps order **within a partition** (documentation), so I key by the id whose order matters, such as the order id. All changes of one order then travel together, in the order that they were sent. I add a **version** or an `updated_at` to the row, so the merge keeps the newest change when an old one arrives late. I do not promise an order between keys. If a report needs that, I sort by event time when I read, and I accept that late events change the result (mission 2).',
        fu: [['What does a hot key do to the order?', 'Nothing: the order is kept. It makes one partition busy, and mission 3 shows the cost and the salt. A salt breaks the order inside one key, so I use it only where order does not matter.'], ['What about two sources?', 'Two sources have no shared order. I give each source its own key or take the event time, and I say that the order between them is approximate.']],
        trap: 'Promising a global order from a queue.',
        real: 'Describe a bug that came from events in the wrong order.'
      }),

      B.qa({
        id: 'qa-cdc', t: 2, tag: 'Correctness', secs: 90,
        q: 'How do you move changes from an operational database to the warehouse?',
        pts: ['Snapshot for the first load', 'A change feed from the log for the rest', 'Merge by key, in order', 'A nightly check of counts and totals'],
        short: 'I load a **snapshot** once, then read the **change feed** from the database log, which carries every insert, update and delete in order. A query by updated time is cheaper to set up, and it **cannot see a delete**. The feed goes to a queue keyed by the order id, and a **merge** job applies each change by key, so a repeat changes nothing (the recording kept **' + n(UPS[1]) + '** rows after two merges). A nightly check compares counts and totals between the database and the warehouse. Bad rows go to a dead letter table with the reason, and somebody reads it.',
        fu: [['What if the schema of the source changes?', 'A new column is usually fine. A renamed or dropped column breaks the merge. I agree the change with the owner of the source in advance, and a check on the schema fails the load before it writes.'], ['How do you handle the first load while changes keep coming?', 'I start reading the feed from a position recorded before the snapshot, then apply the changes that happened during the snapshot. The merge by key makes the overlap harmless.']],
        trap: 'Loading by updated time and never noticing the deletes.',
        real: 'Describe a table that you replicated, and how you knew it matched the source.'
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Correctness Keeper', color: '#7C2D12',
        pts: [
          'Commit first and a crash **loses** an order: **' + A_MID.lost + ' of ' + A_MID.schedules + '** tries. Write first and a crash **repeats** it: **' + B_MID.dup + ' of ' + B_MID.schedules + '**.',
          'At least once plus a write to a **key** ended correct in **' + TC.ok + ' of ' + TC.schedules + '** tries and **' + TCR.ok + ' of ' + TCR.schedules + '** with a producer retry. A transaction alone: **' + TDR.ok + ' of ' + TDR.schedules + '** with the retry.',
          'A day appended twice gave **' + n(AP2.rows) + '** rows for **' + n(AP2.distinct) + '** ids. Overwrite and merge gave **' + n(OW2.rows) + '**, every time.',
          'The hour 08:00 was **' + H_EARLY.share + '%** short at 09:05 and complete at 15:00. A repair run **replaces** the hour.',
          'A load by updated time cannot see a **delete**. A change feed from the log can, and a key in the queue keeps the order of one order.'
        ],
        lines: [
          'I can say what happens to a row at every crash point.',
          'I can make a load safe to rerun.',
          'I can move changes and deletes from a database to a warehouse.'
        ]
      })
    ]
  });
})();
