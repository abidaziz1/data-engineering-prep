/* Mission 2: map and load. mapping.yaml holds every rule, migrate.py writes the SQL from it, loads in batches of 500 order numbers with one transaction each, and writes one ledger row for every source row.
   The restart runs show what a rerun does to three ways of loading, and load.duplicates lists the 11 order numbers that BrewDesk wrote twice. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, m = G.money;
  var LO = C('load'), TG = C('target'), LG = C('legacy');
  var MIG = G.file('migrate.py'), MAP = G.file('mapping.yaml');
  var SQL = X('migrate.sql').split('\n').slice(1).join('\n');
  var BATCH = G.table('load.batches').rows, LEFT = G.table('load.left_out').rows, DUP = G.table('load.duplicates').rows;
  var OB = BATCH.filter(function (r) { return r[1] === 'orders'; });
  var JL = G.table('load.journey.landed'), JT = G.table('load.journey.typed'), JG = G.table('load.journey.ledger');
  function left(t, why) {
    var r = LEFT.filter(function (x) { return x[0] === t && x[1] === why; })[0];
    if (!r) throw new Error('load.left_out has no row ' + t + ' / ' + why);
    return r[2];
  }
  var RS = {};
  G.table('restart.states').rows.forEach(function (r) { RS[r[0]] = { fo: r[1], fl: r[2], ro: r[3], dro: r[4], rl: r[5], rc: r[6], drc: r[7] }; });
  function when(s) {
    var k = /(\d+)\.(\d+)\.(\d+) (\d+):(\d+):(\d+)/.exec(s);
    if (!k) throw new Error('not a BrewDesk time: ' + s);
    return Date.UTC(+k[3], +k[2] - 1, +k[1], +k[4], +k[5], +k[6]);
  }
  var DIFF = DUP.filter(function (r) { return r[9] === 'different'; });
  var SAME = DUP.filter(function (r) { return r[9] === 'identical'; });
  var EXTRA = DIFF.reduce(function (a, r) { return a + Math.round(parseFloat(r[10]) * 100); }, 0) / 100;
  var SQLN = SQL.split('\n').length, MAPN = MAP.split('\n').length;
  var L3 = OB.filter(function (r) { return r[0] <= 3; }).reduce(function (a, r) { return a + r[3]; }, 0);
  var L4 = OB.filter(function (r) { return r[0] === 4; })[0][3];
  var MINR = Math.min.apply(null, OB.map(function (r) { return r[2]; })), MAXR = Math.max.apply(null, OB.map(function (r) { return r[2]; }));
  var GONE = LO.orders.read - LO.orders.loaded;

  G.expect(LO.customers.read === 300 && LO.customers.loaded === 300 && LO.orders.read === 3011 && LO.orders.loaded === 2924 && LO.orders.duplicate === 11 && LO.orders.filtered === 60 && LO.orders.rejected === 16 && LO.order_lines.read === 8125 && LO.order_lines.loaded === 7887 && LO.order_lines.filtered === 160 && LO.order_lines.rejected === 78, 'the load reads 3,011 orders and keeps 2,924, and reads 8,125 lines and keeps 7,887');
  G.expect(['customers', 'orders', 'order_lines'].every(function (k) { return LO[k].accounted === 'yes' && LO[k].read === LO[k].loaded + LO[k].duplicate + LO[k].filtered + LO[k].rejected; }), 'every table is accounted for, and the parts add up to the rows read');
  G.expect(OB.length === 6 && OB.every(function (r) { return r[2] - r[4] === 500; }) && BATCH.length === 13 && BATCH[0][0] === 0, 'there are batches 0 to 6, and a batch of 500 order numbers reads one more row for every number that BrewDesk wrote twice');
  G.expect(left('orders', 'unknown customer') === 9 && left('orders', 'cannot read status') === 7 && left('orders', 'deleted in BrewDesk') === 60 && left('orders', 'an older copy of the same key') === 11 && LEFT.length === 8, 'the ledger names eight reasons, and the orders are left out for 9 + 7 + 60 + 11 rows');
  G.expect(DUP.length === LO.orders.duplicate && SAME.length === LG.planted.dup_exact && DIFF.length === LG.planted.dup_conflict && DIFF.every(function (r) { return r[3] === 'O' && r[4] !== 'O' && when(r[7]) < when(r[8]) && r[10] === '5.00' && r[1] < r[2]; }) && SAME.every(function (r) { return r[10] === '0.00' && r[7] === r[8]; }) && EXTRA === 25, 'of the 11 repeated order numbers, 6 are exact copies, and in the other 5 the older copy is first, open, with a total that is 5.00 too high');
  G.expect(RS.append.ro === 4872 && RS.append.dro === 2924 && RS.append.rl === 11841 && RS.append.rc === 600 && RS.append.fo === L3 + L4 && RS.replace.ro === 2924 && RS.replace.rl === 7887 && RS.replace.fo === L3 && RS.replace.fl === RS.append.fl && RS.resume.ro === 2924 && RS.resume.fo === L3, 'after a failure in batch 4 the append rerun holds 4,872 order rows for 2,924 orders, and the replace and resume reruns hold 2,924');
  G.expect(JL.rows.length === 3 && JT.rows.length === 3 && JT.rows[0][7] === 'none' && JT.rows[1][7] === 'status' && JT.rows[2][7] === 'none' && JG.rows.filter(function (r) { return r[4] === 'rejected'; }).length === 3 && JT.rows[1][4] === 'NULL' && JL.rows[1][4] === 'Q', 'three orders on their way: two load, and the one with status Q is rejected with its two lines');
  G.expect(MAPN === 78 && SQLN === 54, 'the mapping has 78 lines and the SQL of the orders has 54');

  /* the three orders of the journey: the text as the landing step holds it, the typed row, and the ledger */
  function q(v) { return "'" + v + "'"; }
  var JLC = G.cols('load.journey.landed', ['ORD_NO', 'CUST_NO', 'STORE', 'ORD_TS', 'STATUS', 'TOTAL', 'NOTE']);
  var JCHG = [];
  JT.rows.forEach(function (r, i) {
    for (var j = 0; j < 7; j++) if (String(r[j]) !== String(JLC.rows[i][j])) JCHG.push([i, j]);
    if (r[7] !== 'none') JCHG.push([i, 7]);
  });
  var JGCHG = [];
  JG.rows.forEach(function (r, i) { if (r[4] === 'rejected') JGCHG.push([i, 4]); });
  var ROWSQ = JT.rows.findIndex ? JT.rows.findIndex(function (r) { return r[7] !== 'none'; }) : 1;

  /* the runs of the restart lab as terminal lines: the failure, then the rerun */
  function failPart(k) { return G.plain(X('restart.' + k + '.fail').split('\n')[0] + '\n' + X('restart.' + k + '.fail.tail')); }
  function rerunPart(k, re) { var r = X('restart.' + k + '.rerun'); return G.plain(r.split('\n')[0] + '\n' + G.grep(r, re)); }

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Map and load', short: 'Load', blurb: 'A signed mapping, one transaction per batch, and a ledger for every row', minutes: 50,
    focus: ['stg', 'ing'],
    goals: [
      'Put every rule of a migration into **one mapping** that a program reads, so that the signed document and the running load cannot differ.',
      'Give every source row **one place in a ledger**: loaded, an older copy, left behind by a decision, or rejected with a reason.',
      'Load in **batches**, one transaction each, so that a failure and a rerun give the same tables.',
      'Explain why a rerun that **appends** doubles the rows, and why a count of the ledger cannot see it.'
    ],
    say: 'The extract is whole and you can read it. Now it has to become tables, and somebody has to sign the rules. I wrote them in one file, mapping.yaml, and a program turns that file into the SQL. Then I made the load fail halfway, three ways, and ran it again.',
    scenes: [
      B.flow({
        id: 'm2-flow', t: 1, src: 'rec', title: 'Four moves: land, type, judge, write', g: 'load', legend: true,
        steps: [
          { say: 'The load has four moves, so that each one can be counted. The files come in at the left, and the tables and a ledger come out at the right. Press Next.', focus: ['files', 'land', 'typed', 'judge', 'tables', 'ledger', 'map'], cap: 'Text in, tables and a ledger out.' },
          { say: 'Step 1. The files are **landed**: every field becomes plain text, read as ISO-8859-1. `000149`, `WEB `, `135,30` and `01.09.2025` arrive exactly as BrewDesk wrote them. Nothing is converted yet.', on: ['e1'], focus: ['files', 'land'], tags: ['tg_text'], cap: 'Land first, convert later.' },
          { say: 'Step 2. The **mapping** types each field. A field that cannot be read becomes **NULL**, and a flag next to it says so: `bad_status` is true for a status `Q`. Every rule is in `mapping.yaml`, and nowhere else.', on: ['e2', 'e3'], focus: ['land', 'typed', 'map'], tags: ['tg_null'], cap: 'A NULL with a flag is a finding.' },
          { say: 'Step 3. **Judging** gives every row exactly one of four dispositions. The tests run in a fixed order and the first one that matches wins: an older copy of the same key, a row left behind by a decision, a row that cannot be read or breaks a rule, and else **loaded**.', on: ['e4'], focus: ['typed', 'judge'], tags: ['tg_four'], cap: 'One row, one disposition.' },
          { say: 'Step 4. **One transaction per batch** writes the loaded rows to the tables and **every** row to the ledger. The batch commits as a whole or not at all, and each ledger row says where a source row went and why.', on: ['e5', 'e6'], focus: ['judge', 'tables', 'ledger'], tags: ['tg_txn'], cap: 'The ledger holds all of it.' }
        ]
      }),

      B.code({
        id: 'm2-code-map', t: 1, src: 'rec', title: 'mapping.yaml: every rule in one file', file: 'mapping.yaml', lang: 'yaml', code: MAP,
        steps: [
          { say: 'This is the whole mapping: ' + MAPN + ' lines. The legacy team, the warehouse team and finance sign it. `migrate.py` reads it and writes the SQL, so the document and the load cannot say different things. Press Next.', lines: null },
          { say: 'The header says which side is which. A name in **capitals** is a column of the extract, as text. A name in **small letters** is a column of the warehouse.', lines: G.span(MAP, /^# mapping\.yaml/, /^version:/) },
          { say: 'Facts about the source come first: the **timezone** that BrewDesk wrote, the **hour that happened twice**, and the size of a **batch**, 500 order numbers.', lines: G.span(MAP, /^timezone:/, /^  size:/) },
          { say: 'One definition of an order, written once. The nightly load and the change feed of mission 4 both use it, so they cannot disagree about what a total is. Each line is a column: its name, its type and the expression that reads it.', lines: G.span(MAP, /^order_columns:/, /name: note/) },
          { say: '`ordered_at` is the longest rule. It converts local time to UTC and, inside the repeated hour, uses the order number to pick the pass. It is one cell of the mapping, so the owners can read it and argue with it.', lines: G.span(MAP, /name: ordered_at/) },
          { say: '`status` is a map with no fallback: a letter that is not in it gives NULL, and the row is rejected. `total` is the money expression of mission 1: drop the dot, then turn the comma into a dot.', lines: G.span(MAP, /name: status/, /name: total/) },
          { say: '`null_if` says what means **no value**. An empty note is NULL. The three helpers below the columns parse the time day first, test for the repeated hour, and ask the table `repeated_hour` which pass an order is in.', lines: G.span(MAP, /name: note/) },
          { say: 'The customers: `00.00.0000` is not a date, so `created_on` is NULL. An empty email and `N/A` both mean no email. The letter in `ACTIVE` becomes true or false.', lines: G.span(MAP, /^  customers:/, /name: is_active/) },
          { say: 'The orders add three **decisions**. `keep_latest`: when an order number appears twice, the newest `UPD_TS` wins. `skip`: a row with `DEL = \'J\'` stays behind, which finance decided. `rules`: an order of a customer that does not exist is rejected.', lines: G.span(MAP, /^  orders:/, /unknown customer/) },
          { say: 'A line follows its order. It is rejected when no order has its number or when its order was rejected, and it stays behind when its order was deleted. These rules read the ledger of the orders, so the lines of a batch load after its orders.', lines: G.span(MAP, /^  order_lines:/, /its order was rejected/) },
          { say: 'The last block is for mission 4: the change feed that BrewDesk writes after the export. It reuses `order_columns`, so one definition serves two inputs.', lines: G.span(MAP, /^streams:/, /columns: \*order_columns/) }
        ],
        note: 'In a real project the signatures are an email or a pull request approved by three people. The point is the same: the file the owners read is the file the program runs.'
      }),

      B.term({
        id: 'm2-term-run', t: 1, src: 'rec', title: 'One command loads the whole extract',
        say: 'The extract check passes, then seven batches run. Each line says what a batch read and where each row went. Press Next.',
        lines: function () { return G.plain(X('migrate.run')); },
        after: 'Batch **0** holds the **' + n(LO.customers.read) + '** customers, because an order needs its customer. Batches **1** to **6** hold **500** order numbers each, with their lines. A batch reads **' + MINR + '** to **' + MAXR + '** order rows for **500** numbers, because BrewDesk wrote some numbers twice. The last lines say `accounted for yes` for each table: **' + n(LO.orders.read) + '** order rows are **' + n(LO.orders.loaded) + '** loaded, **' + LO.orders.duplicate + '** older copies, **' + LO.orders.filtered + '** left behind and **' + LO.orders.rejected + '** rejected. Eight `left out` lines say why. The biggest group is **' + n(left('order_lines', 'its order was deleted in BrewDesk')) + '** lines of deleted orders.',
        afterKind: 'tip',
        doneSay: 'Every row has a place, and the program says so.'
      }),

      B.cmp({
        id: 'm2-cmp-disp', t: 1, src: 'rec', title: 'Four dispositions for the ' + n(LO.orders.read) + ' order rows',
        say: 'Every order row ends in one of four places. Press Next to read what each one means and who decided it.',
        cols: ['Disposition', 'Order rows', 'What happened to the row', 'Who decided', 'Is it a failure?'],
        hl: 3,
        rows: [
          ['loaded', n(LO.orders.loaded), 'It passed every rule and is in the table `orders`', 'the mapping', 'no'],
          ['duplicate', n(LO.orders.duplicate), 'BrewDesk wrote the same order number twice. The row with the newest `UPD_TS` is kept, and the older one is in the ledger', 'the mapping, rule `keep_latest`', 'no, BrewDesk allows it'],
          ['filtered', n(LO.orders.filtered), 'It is marked `DEL = J`: the order was deleted in BrewDesk', 'finance, written down as `skip`', 'no, it is a decision'],
          ['rejected', n(LO.orders.rejected), n(left('orders', 'unknown customer')) + ' orders of a customer that does not exist, and ' + n(left('orders', 'cannot read status')) + ' with a status that is not A, S, O or R', 'nobody, the row is wrong', 'yes, it goes back to the owner of BrewDesk']
        ],
        steps: [
          { upto: 1, say: 'Most rows load: **' + n(LO.orders.loaded) + '** of **' + n(LO.orders.read) + '**. A loaded row passed every rule of the mapping.' },
          { upto: 3, say: 'Two dispositions are **not failures**. A repeated order number keeps its newest row, and the older one stays in the ledger. A deleted order stays behind because finance said so. Both are decisions, and both are written in `mapping.yaml`.' },
          { upto: 4, say: 'A **rejected** row is a defect: the data says something that the mapping cannot accept. It is never dropped. It goes into the ledger with its reason, and the owner of BrewDesk gets the list.' }
        ]
      }),

      B.rows({
        id: 'm2-rows-one', t: 1, src: 'rec', title: 'Three real orders, from text to ledger',
        steps: [
          {
            say: 'Three orders of the extract, as the landing step holds them. Every field is text, shown in quotes: `' + q(JL.rows[0][2]) + '` has a blank, `' + q(JL.rows[0][5]) + '` is not a number yet, and an empty note is `' + q('') + '`. The order in the middle has a status `' + JL.rows[1][4] + '`.',
            tabs: [{
              layer: 'LANDED', name: 'land_orders: the text of BrewDesk', c: 'raw',
              cols: JLC.cols,
              rows: JLC.rows.map(function (r) { return r.map(q); }),
              chg: [], trk: ROWSQ
            }],
            notes: ['Order ' + JL.rows[2][0] + ' has `' + JL.rows[2][6] + '` in its note: a pipe inside quotes. The reader of the landing step knows quotes, so the note stays whole.']
          },
          {
            say: 'The mapping types the same three rows. The yellow cells changed: `' + JL.rows[0][1] + '` is **' + JT.rows[0][1] + '**, `' + JL.rows[0][2] + '` is `' + JT.rows[0][2] + '`, `' + JL.rows[0][3] + '` in Berlin time is `' + JT.rows[0][3] + '` UTC, `A` is `completed`, and `' + JL.rows[0][5] + '` is **' + JT.rows[0][5] + '**. The status `Q` is not in the map, so it gives NULL, and the last column names it.',
            tabs: [{
              layer: 'TYPED', name: 'the mapping applied to each field', c: 'stg',
              cols: ['order_id', 'customer', 'store', 'ordered_at', 'status', 'total', 'note', 'flagged'], rows: JT.rows,
              chg: JCHG, trk: -1
            }],
            notes: ['The last column is the flag of the mapping: the names of the columns that came out NULL without a rule that allows it.']
          },
          {
            say: 'Judging gives every row one place. The first and the third order are **loaded**, with their lines. The order with the status `Q` is **rejected**, and its two lines are rejected with it: `its order was rejected`. Nothing is dropped, and the table `orders` never sees order ' + JT.rows[ROWSQ][0] + '.',
            tabs: [{
              layer: 'LEDGER', name: 'migration_ledger: one row for each source row', c: 'mon',
              cols: JG.cols, rows: JG.rows.map(function (r) { return r.map(String); }),
              chg: JGCHG, trk: -1
            }],
            notes: ['The ledger of the whole load holds **' + n(LO.customers.read + LO.orders.read + LO.order_lines.read) + '** rows, one for each row of the three files. These are the rows of the three orders.']
          }
        ]
      }),

      B.code({
        id: 'm2-code-sql', t: 2, src: 'rec', title: 'The SQL that the mapping writes for the orders', file: 'judged_orders.sql', lang: 'sql', code: SQL,
        steps: [
          { say: 'Nobody typed these ' + SQLN + ' lines. `python migrate.py --show-sql orders` prints them from the mapping, for batch 1. Press Next.', lines: null },
          { say: 'The first block, `typed`, reads the landing table and builds **two columns for every field**: the typed value, and a flag `bad_...` that is true when the value came out NULL.', lines: G.span(SQL, /^WITH typed AS/, /^FROM land_orders/) },
          { say: 'First the helpers: the key, the **batch** of the order number, the time of the last change for the repeated numbers, and whether the order was deleted.', lines: G.span(SQL, /AS src_key,/, /AS is_skipped,/) },
          { say: 'Then two lines for each column. `TRY_CAST(CUST_NO AS INTEGER)` gives the key as a number, and the flag next to it is true when that number could not be read.', lines: G.span(SQL, /AS customer_id,/, /AS bad_customer_id,/) },
          { say: '`ordered_at` is the long one: the rule for the repeated hour, and else `AT TIME ZONE \'Europe/Berlin\'`. It is written once in the mapping and repeated here for the flag.', lines: G.span(SQL, /AS ordered_at,$/, /AS bad_ordered_at,/) },
          { say: '`status` maps a letter, and `total` reads the money. A `Q` gives NULL, and `bad_status` is true.', lines: G.span(SQL, /CASE STATUS WHEN/, /AS bad_total,/) },
          { say: '`row_number()` numbers the rows of one order number, **newest `UPD_TS` first**. `rn = 1` is the row to keep, and a tie goes to the later row of the file.', lines: G.span(SQL, /^ranked AS/) },
          { say: 'The disposition is a `CASE`. SQL tests the `WHEN` lines from the top and the first true one wins: an older copy, then a deleted order, then each unreadable column, then the rules, such as an unknown customer. If nothing matches, the row is `loaded`.', lines: G.span(SQL, /^  CASE$/, /END AS disposition,/) },
          { say: 'The same tests give the **reason**, in words. This text goes into the ledger, and into the report for the owner: `cannot read status`, `unknown customer`, `deleted in BrewDesk`.', lines: G.span(SQL, /'an older copy of the same key'/, /END AS reason/) },
          { say: 'One batch at a time. `WHERE batch = 1` is the only line that changes between batches: order numbers 100001 to 100500 are batch 1.', lines: G.span(SQL, /^WHERE batch/) }
        ],
        note: 'A reviewer can read this SQL, run it on a sample, and compare it with the mapping. That is the reason to generate it.'
      }),

      B.widget({ id: 'm2-lab-ledger', kind: 'ledgerlab', t: 1, src: 'rec', title: 'Lab: follow the rows through the ledger' }),

      B.quiz({
        id: 'm2-q-ledger', t: 1,
        q: 'The load read **' + n(LO.orders.read) + '** order rows, and the table `orders` holds **' + n(LO.orders.loaded) + '**. Where are the other **' + GONE + '**?',
        opts: [
          { t: 'They are lost, and somebody has to search the files for them', fb: 'Nothing is lost. The ledger holds a row for each of the ' + n(LO.orders.read) + ' rows, and `accounted for ' + LO.orders.accounted + '` says that the parts add up.' },
          { t: n(LO.orders.duplicate) + ' older copies, ' + LO.orders.filtered + ' left behind by a decision and ' + LO.orders.rejected + ' rejected, each one in the ledger with a reason', fb: '' },
          { t: 'They are in the table twice, so it holds more rows than orders', fb: 'The table holds **' + n(TG.orders) + '** rows for **' + n(TG.orders) + '** different orders. The repeated numbers are in the ledger as older copies.' },
          { t: 'The last batch did not run', fb: 'All seven batches ran. The last one, batch 6, loaded **' + n(OB[OB.length - 1][3]) + '** orders and left **' + (OB[OB.length - 1][2] - OB[OB.length - 1][3]) + '** out for a reason.' }
        ],
        ok: 1,
        why: '**' + n(LO.orders.duplicate) + '** + **' + LO.orders.filtered + '** + **' + LO.orders.rejected + '** = **' + GONE + '**. The first two are decisions of the mapping, and the **' + LO.orders.rejected + '** rejected rows go back to the owner of BrewDesk with their reasons. A load that cannot say where each row went is a load that you cannot sign.'
      }),

      B.bug({
        id: 'm2-bug-dedup', t: 2, q: 'BrewDesk wrote **' + DUP.length + '** order numbers twice. This query keeps one row of each. Click the line that keeps the wrong row for **' + DIFF.length + '** of them.',
        file: 'orders_ranked.sql', lang: 'sql',
        code: 'WITH ranked AS (\n  SELECT *, row_number() OVER (PARTITION BY order_id ORDER BY src_row) AS rn\n  FROM orders_typed\n)\nSELECT * FROM ranked WHERE rn = 1;\n',
        bad: [2],
        hint: 'Which row of a repeated order number is the newer one: the first in the file, or the second?',
        why: '`ORDER BY src_row` keeps the **first** row of each order number. Of the **' + DUP.length + '** repeated numbers, **' + SAME.length + '** are exact copies, so any rule gives the same row. In the other **' + DIFF.length + '** the two rows differ, and in all of them the **older** copy comes first in the file: status `O` (open) and a total that is **' + m(5) + '** too high, **' + m(EXTRA) + '** in all. The rule of the mapping is the newest `UPD_TS`, and a tie goes to the later row. The older copy stays in the ledger as `an older copy of the same key`.',
        fix: 'WITH ranked AS (\n  SELECT *, row_number() OVER (PARTITION BY order_id\n                               ORDER BY last_change DESC NULLS LAST, src_row DESC) AS rn\n  FROM orders_typed\n)\nSELECT * FROM ranked WHERE rn = 1;\n',
        cheer: 'The order of a file is not a rule that anybody signed.'
      }),

      B.term({
        id: 'm2-term-restart', t: 1, src: 'rec', title: 'The connection drops in batch 4, three loads',
        say: 'I loaded the extract three ways and injected the same failure: the connection to the warehouse drops after the orders of batch 4. Then I ran each load again. Press Next.',
        lines: function () {
          return [].concat(failPart('append'), rerunPart('append', /^total \| orders/), failPart('replace'), rerunPart('replace', /^total \| orders/), failPart('resume'), rerunPart('resume', /^batch \d \| skipped|^total \| orders/));
        },
        after: 'With **append** and no transaction the message says `nothing was rolled back`, so batch 4 stays half written: **' + n(RS.append.fo) + '** orders and **' + n(RS.append.fl) + '** lines. The rerun starts at batch 0, and its total line reads **5,019** order rows. The table ends with **' + n(RS.append.ro) + '** order rows for **' + n(RS.append.dro) + '** orders, and the ledger still says `accounted for yes`. With **replace**, batch 4 is `rolled back`, the rerun does all seven batches, and the table ends with **' + n(RS.replace.ro) + '**. With **resume**, the rerun prints `skipped, done in an earlier run` for batches 0 to 3 and loads only 4 to 6, with the same **' + n(RS.resume.ro) + '** at the end.',
        afterKind: 'tip',
        doneSay: 'A rerun must not depend on how the first run failed.'
      }),

      B.widget({ id: 'm2-lab-restart', kind: 'restartlab', t: 1, src: 'rec', title: 'Lab: three loads, one failure, one rerun' }),

      B.bug({
        id: 'm2-bug-append', t: 1, q: 'The load stops in batch 4 and you start it again. Click a line that writes the rows of batches 1 to 3 a second time.',
        file: 'load_batch.py', lang: 'python',
        code: 'def load_batch(con, spec, name, b):\n    t = spec[\'tables\'][name]\n    cols = \', \'.join(c[\'name\'] for c in t[\'columns\'])\n    con.execute(judged_sql(spec, name, b))\n    con.execute("INSERT INTO %s (%s) SELECT %s FROM judged WHERE disposition = \'loaded\'" % (t[\'target\'], cols, cols))\n    con.execute("INSERT INTO migration_ledger SELECT \'%s\', src_row, src_key, batch, disposition, reason FROM judged" % name)\n',
        bad: [5, 6],
        hint: 'What does each insert do to rows that an earlier try already wrote?',
        why: 'Both inserts write on top of whatever is already there. The rerun starts at batch 0, so batches 1 to 3 are written again, and the half batch 4 stays. In the recording the table `orders` ended with **' + n(RS.append.ro) + '** rows for **' + n(RS.append.dro) + '** orders, and `order_line` held **' + n(RS.append.rl) + '** rows where **' + n(LO.order_lines.loaded) + '** belong. Before the inserts, the batch has to delete what an earlier try of the same batch wrote: its rows in the table, in the ledger and in the log. All of that belongs inside one transaction, so that a failure leaves nothing half done.',
        fix: 'def load_batch(con, spec, name, b):\n    t = spec[\'tables\'][name]\n    cols = \', \'.join(c[\'name\'] for c in t[\'columns\'])\n    con.execute(\'BEGIN TRANSACTION\')\n    con.execute(judged_sql(spec, name, b))\n    con.execute(\'DELETE FROM %s WHERE order_id BETWEEN %d AND %d\' % (t[\'target\'], lo, hi))\n    con.execute("DELETE FROM migration_ledger WHERE tbl = \'%s\' AND batch = %d" % (name, b))\n    con.execute("INSERT INTO %s (%s) SELECT %s FROM judged WHERE disposition = \'loaded\'" % (t[\'target\'], cols, cols))\n    con.execute("INSERT INTO migration_ledger SELECT \'%s\', src_row, src_key, batch, disposition, reason FROM judged" % name)\n    con.execute(\'COMMIT\')\n',
        cheer: 'A rerun replaces a batch. It never adds to it.'
      }),

      B.code({
        id: 'm2-code-batch', t: 2, src: 'rec', title: 'migrate.py: one batch, one transaction', file: 'migrate.py', lang: 'python', code: MIG,
        steps: [
          { say: 'Two functions do the work. `load_table` loads one table of one batch, and `run` loops over the batches and decides what a failure does. Press Next.', lines: null },
          { say: 'Judge first. `judged_sql` fills a temporary table with a disposition for every row of the batch, and a count per disposition says how many rows there are.', lines: G.span(MIG, /def load_table/, /n = sum\(counts\.values\(\)\)/) },
          { say: 'In `replace` mode the batch removes what an earlier try of **the same batch** wrote: the rows of its key range in the table, and its rows in the ledger and in the log. The customers are one batch, so their whole table goes.', lines: G.span(MIG, /if mode == 'replace':\s+# what an earlier/, /DELETE FROM migration_log/) },
          { say: 'Then the inserts: the loaded rows into the table, **every** row into the ledger, and one row into the log with the counts and the status `done`.', lines: G.span(MIG, /cols = ', '\.join\(c\['name'\]/, /migration_log VALUES/) },
          { say: 'In `run`, each batch is one transaction. `BEGIN` comes before the first table and `COMMIT` after the last, so a batch is in the warehouse **whole** or **not at all**. The failure of the lab falls between the orders and the lines of batch 4.', lines: G.span(MIG, /^        try:/, /con\.execute\('COMMIT'\)/) },
          { say: 'Any error rolls the batch back, prints `rolled back` and ends the run with exit code 1, so a scheduler sees a failed run. In `append` mode there is no transaction, and the message says `nothing was rolled back`.', lines: G.span(MIG, /except Exception as e:/, /return 1/) },
          { say: 'With `--resume`, the run reads the **log** first. A batch counts as done when all its log rows are there and say `done`. Finished batches are skipped, so a rerun does only the work that is left.', lines: G.span(MIG, /done = \{r\[0\]/, /^            continue$/) }
        ],
        note: 'The log row of a batch is written in the same transaction as its data. A batch is in the log and in the tables, or in neither, and that is what makes resume safe.'
      }),

      B.order({
        id: 'm2-ord', t: 1, q: 'Put the steps of one batch in order.',
        items: ['Begin a transaction', 'Judge the batch into a temporary table, and count each disposition', 'Delete what an earlier try of this batch wrote: table rows, ledger rows and the log row', 'Insert the loaded rows, every row into the ledger, and one row into the log', 'Commit, or roll back on any error'],
        why: 'The delete comes before the insert, so that a rerun replaces the batch. Everything sits between `BEGIN` and `COMMIT`, so that the table, the ledger and the log agree after every failure. The log row is written last, in the same transaction, so a batch is in the log only when its data is in the tables.'
      }),

      B.decide({
        id: 'm2-dec', t: 2, src: 'docs', title: 'Decision: how does the load survive a rerun?',
        scenario: 'The load of BrewDesk is small: **' + n(LO.orders.read) + '** orders. Imagine the same load for a chain with **600** batches of **500,000** rows each, **2 minutes** per batch, so **20 hours** for a full run. The connection to the warehouse drops now and then. You need a load that somebody can start again at night without thinking.',
        opts: [
          { t: 'Replace per batch: one transaction deletes the key range of the batch and inserts it again, and a log lists the finished batches', d: 'A rerun gives the same tables as a first run. A failed batch rolls back, the finished ones are skipped, and one batch can run alone. In my recording the rerun gave **' + n(RS.replace.ro) + '** orders and **' + n(RS.replace.rl) + '** lines, the numbers of a clean load.', lose: 'It needs a key range for each batch, and it deletes rows. It does not fit a table that other jobs write to at the same time.' },
          { t: 'MERGE each batch on the key', d: 'Existing rows update, new rows insert, and a rerun does not double anything.', lose: 'A row that vanished from the source stays in the table, and a MERGE that scans a large table for every batch slows down as the table grows. It also needs a unique key that you can trust, and BrewDesk wrote **' + DUP.length + '** order numbers twice.' },
          { t: 'Truncate everything and load it again', d: 'The simplest rule, and the same result every time.', lose: 'A failure in the last batch costs the whole run, **20 hours** here. Readers see an empty or half filled table while it loads, unless you load into a new table and swap.' },
          { t: 'Append, and remove the duplicates afterwards', d: 'The load is a plain insert, and one cleanup query repairs the table.', lose: 'The table is wrong until the cleanup runs, and the cleanup needs a key that tells a copy from a new row. My append run ended with **' + n(RS.append.ro) + '** order rows for **' + n(RS.append.dro) + '** orders, and the ledger still said `accounted for yes`.' }
        ],
        pick: 0,
        why: 'A migration fails halfway at some point, so the real question is what the second run does. Replace per batch is the only option where the second run does not depend on how the first one failed. Truncate is the same idea with a much larger blast radius, and append needs a repair that nobody has tested. The scale in the scenario is made up, and the arithmetic is simple: 600 batches of 2 minutes are 20 hours, and a resume after a failure in batch 599 costs 2 minutes where a full reload costs 20 hours.',
        when: 'When the target table has live writers, use MERGE, or load into a staging table and swap. When the table is small and nobody reads it during the load, truncate and reload is fine and has the least code.'
      }),

      B.cmp({
        id: 'm2-cmp-types', t: 2, src: 'docs', title: 'What the source database changes in the mapping',
        say: 'BrewDesk was a file. A real legacy system is a database with types of its own. These are documented behaviours that change a mapping. Nothing here ran. Press Next.',
        cols: ['Source type', 'What it holds', 'What to put in the mapping'],
        hl: 2,
        rows: [
          ['Oracle `DATE`', 'A date **and a time of day**, to the second. No timezone.', '`TIMESTAMP` in the warehouse. A `DATE` column that loads as a date loses the time of day.'],
          ['Oracle `NUMBER(10,2)` and plain `NUMBER`', 'An exact decimal with a fixed scale, or a number with no stated scale.', '`DECIMAL(10,2)` for the first. For a plain `NUMBER`, look at the most decimals in the data before you choose a type.'],
          ['Oracle empty string', 'Oracle treats an empty string as NULL, so a text column never holds `\'\'`.', 'Moving out of Oracle, an empty string cannot occur. Moving into Oracle, `\'\'` becomes NULL and a count of non-empty values changes. Write the rule as `null_if`.'],
          ['SQL Server `DATETIME`', 'A time with an accuracy of about 3 milliseconds: values are rounded to .000, .003 or .007 seconds.', 'Compare times to the second. A hash over the full time shows differences that are not errors.'],
          ['SQL Server `MONEY`', 'A fixed number with four decimals.', '`DECIMAL(19,4)`, not a float. Round to cents in a written rule, not by accident in a cast.'],
          ['MySQL zero date', 'With some `sql_mode` settings a `DATE` can hold `0000-00-00`, which is not a date.', 'A `null_if` rule like the one for `00.00.0000` in BrewDesk, and a count in the report.'],
          ['A float column', '`DOUBLE` stores a binary approximation: 0.1 + 0.2 is 0.30000000000000004.', 'Decide a rounding rule, load `DECIMAL`, and compare sums with the same rounding.']
        ],
        steps: [
          { upto: 3, say: 'Oracle holds three surprises. A `DATE` has a time of day, a plain `NUMBER` has no scale, and an empty string is NULL. Each one changes a type or a count.' },
          { upto: 5, say: 'SQL Server rounds a `DATETIME` to about 3 milliseconds, and `MONEY` has four decimals. Both show up as small differences when you compare with another source.' },
          { upto: 7, say: 'A MySQL zero date is the same trap as `00.00.0000` in BrewDesk: a value that is no value. A float is the reverse: a real value that is not exact. The mapping needs a rule for both.' }
        ]
      }),

      B.qa({
        id: 'qa-mapping', t: 1, tag: 'Migration', secs: 75,
        q: 'How do you write down the rules of a migration so that the business can check them?',
        pts: ['One file, signed by the owners', 'A program reads it and writes the SQL', 'One definition for each column, used by every path', 'Every decision has a name and a count'],
        short: 'I put every rule in **one mapping file** that the legacy team, the warehouse team and finance sign. In my project it is **' + MAPN + ' lines of YAML**, and `migrate.py` reads it and **writes the SQL**: the query for the orders is **' + SQLN + ' lines** that nobody typed. A rule lives in one place. The money expression is written once and serves totals, credit limits and prices. The definition of an order is shared by the nightly load and the change feed, so they cannot disagree. A **decision** gets a name and a count: `skip` for deleted orders (**' + LO.orders.filtered + '** rows), `keep_latest` for repeated order numbers (**' + LO.orders.duplicate + '** rows) and `null_if` for an unknown date (**' + TG.null_created + '** customers). The file sits in version control, so each change has an author and a date.',
        fu: [['Why generate the SQL?', 'A document that the code does not read goes out of date. When the mapping is the input of the load, the signed file and the running load are the same thing.'], ['Who signs it?', 'The owner of the source for what a column means, the owner of the warehouse for types and names, and finance for the decisions that change a number, such as deleted orders.']],
        trap: 'Describing the mapping as a spreadsheet that the team keeps next to the code.',
        real: 'Describe a rule of a migration that the business had to decide, and how you recorded it.'
      }),

      B.qa({
        id: 'qa-ledger', t: 1, tag: 'Migration', secs: 75,
        q: 'How do you prove that a migration lost no rows?',
        pts: ['Count at every step', 'A ledger: one row for each source row', 'Every row ends in one place, with a reason', 'The ledger does not see everything'],
        short: 'I give **every source row one place in a ledger**. In my load each row ends as `loaded`, an older copy of the same key, left behind by a decision, or rejected with a reason. The orders are **' + n(LO.orders.read) + ' read = ' + n(LO.orders.loaded) + ' loaded + ' + LO.orders.duplicate + ' older copies + ' + LO.orders.filtered + ' left behind + ' + LO.orders.rejected + ' rejected**, and the order lines are **' + n(LO.order_lines.read) + ' = ' + n(LO.order_lines.loaded) + ' + ' + LO.order_lines.filtered + ' + ' + LO.order_lines.rejected + '**. The program prints `accounted for yes` only when the parts add up. The ledger also gives the owner a list: **' + left('orders', 'unknown customer') + '** orders of an unknown customer and **' + left('orders', 'cannot read status') + '** with a status that is not in the map. One caution. A ledger counts what the load **did**. When my append run wrote batches 1 to 3 twice, the ledger still said `accounted for yes`, and the table held **' + n(RS.append.ro) + '** order rows for **' + n(RS.append.dro) + '** orders. So the ledger comes first, and a reconciliation against the files comes second.',
        fu: [['What do you do with the rejected rows?', 'They go to the owner of the source system with their reasons. Some are defects to fix at the source, and some need a decision, such as an order for a customer that was never exported.'], ['Is a row count enough?', 'No. A count says how many, and the ledger says which and why. A count also cannot see two errors that cancel out.']],
        trap: 'Comparing the row counts of source and target and calling it a reconciliation.',
        real: 'Describe how you showed a business owner that nothing had been lost.'
      }),

      B.qa({
        id: 'qa-idempotent', t: 1, tag: 'Migration', secs: 75,
        q: 'A migration job fails halfway through. How do you make it safe to run again?',
        pts: ['Each batch is one transaction', 'A rerun replaces a batch, it never adds to it', 'A log of finished batches, written in the same transaction', 'Check the keys after the rerun'],
        short: 'I make a rerun give the **same tables as a first run**. The load works in **batches of 500 order numbers**. Each batch is **one transaction**: it deletes what an earlier try of that batch wrote, inserts the new rows, writes the ledger and a log row, and commits. A failure rolls the batch back. I injected one at batch 4. Loaded with a plain append, the rerun ended with **' + n(RS.append.ro) + '** order rows for **' + n(RS.append.dro) + '** orders and **' + n(RS.append.rl) + '** lines where **' + n(LO.order_lines.loaded) + '** belong. With replace per batch, the rerun gave **' + n(RS.replace.ro) + '** and **' + n(RS.replace.rl) + '**. With `--resume` it **skipped batches 0 to 3** and ran only 4 to 6. The log row is written in the same transaction as the data, so a batch is in the log and in the tables, or in neither.',
        fu: [['What if the job runs twice at the same time?', 'Two writers on one key range break the idea. Take a lock for the run, or give each run an id. A scheduler setting such as one run at a time does the first.'], ['Why not MERGE?', 'A merge handles the insert and the update, but not the row that has to disappear, and it scans more. It is the right tool for a change feed, which mission 4 uses.']],
        trap: 'Saying that the job is idempotent without saying what happens to the half written batch.',
        real: 'Describe a job that you had to run again, and what you checked afterwards.'
      }),

      B.qa({
        id: 'qa-dedup', t: 2, tag: 'Migration', secs: 75,
        q: 'The source has two rows with the same key. Which one do you keep?',
        pts: ['Ask for the rule, do not guess', 'Newest change time, with a tie breaker', 'Never the first row of a file', 'Keep the other row in the ledger'],
        short: 'First I ask the owner for the rule, then I test it against the data. BrewDesk wrote **' + DUP.length + '** order numbers twice. In **' + SAME.length + '** the two rows are identical. In **' + DIFF.length + '** they differ, and the **older copy comes first** in the file, with status `O` and a total that is **' + m(5) + '** too high. So "keep the first row" would have kept the wrong one five times: **' + m(EXTRA) + '** too much revenue, and orders that look open. The rule in my mapping is `keep_latest`: the newest `UPD_TS` wins, and the later row of the file breaks a tie. The other row is not deleted. It sits in the ledger as `an older copy of the same key`, so the owner can look at all **' + DUP.length + '**.',
        fu: [['What if there is no change time?', 'Ask for a version column or a sequence number. If there is none, the rule is a business decision, for example the higher total, and it needs a name and a signature.'], ['Is it the same for the change feed?', 'The idea is the same: the highest sequence number wins. Mission 4 does it with a watermark for each order.']],
        trap: 'Using DISTINCT, which keeps both rows when one field differs.',
        real: 'Describe duplicate keys that you found in a source, and how you decided which row to keep.'
      }),

      B.qa({
        id: 'qa-types', t: 2, tag: 'Migration', secs: 75,
        q: 'What do you check when you move data from Oracle or SQL Server to a cloud warehouse?',
        pts: ['Types: DATE with a time, NUMBER without a scale', 'Empty string and NULL', 'Precision of times and money', 'Test the types with real rows'],
        short: 'I read the **types**, and then I test them with real rows, because a data dictionary does not show the surprises. In the documentation, an Oracle `DATE` holds a **time of day**, so it becomes a timestamp. An Oracle `NUMBER` with no scale needs a look at the data before I pick a decimal type. Oracle treats an **empty string as NULL**, which changes counts of non-empty values. A SQL Server `DATETIME` rounds to about **3 milliseconds**, so a hash over the full time shows differences that are not errors. A MySQL `DATE` can hold `0000-00-00`. None of that ran in my project. What did run is the same kind of problem in text: padded codes, a decimal comma, and local time with no offset. I wrote one rule for each in the mapping and counted the rows it touched.',
        fu: [['How do you find these cases?', 'Profile each column: minimum, maximum, most decimals, count of NULL and of empty text, and the five most common values. Then compare with what the owner says the column holds.'], ['Where do you write the rule?', 'In the mapping, with the count of rows it touches, so that the owner sees both.']],
        trap: 'Mapping types from the data dictionary alone, with no test on real rows.',
        real: 'Describe a type that did not survive a migration.'
      }),

      B.recap({
        id: 'm2-recap', n: 2, badge: 'Mapper', color: '#FCD34D',
        pts: [
          'Every rule is in **one signed mapping**: **' + MAPN + '** lines, and `migrate.py` writes the **' + SQLN + '** lines of SQL for the orders from it.',
          'Land as text, type with a flag for each field, judge with a fixed order of tests, then write. Every source row has **one disposition** in the ledger: **' + n(LO.orders.read) + '** order rows are **' + n(LO.orders.loaded) + ' + ' + LO.orders.duplicate + ' + ' + LO.orders.filtered + ' + ' + LO.orders.rejected + '**.',
          'A decision is not a defect. **' + LO.orders.duplicate + '** older copies and **' + LO.orders.filtered + '** deleted orders are decisions of the mapping. **' + LO.orders.rejected + '** rejected rows are defects, and the owner gets the list. "Keep the first row" would have kept the wrong copy **' + DIFF.length + '** times.',
          'One transaction per batch, with a log written in the same transaction. After a failure in batch 4, the append rerun held **' + n(RS.append.ro) + '** order rows for **' + n(RS.append.dro) + '** orders. The replace and resume reruns held **' + n(RS.replace.ro) + '**.',
          'The ledger counts what the load **did**. It said `accounted for yes` for the doubled load, so mission 3 compares the tables with the files.'
        ],
        lines: [
          'I can write a mapping that a business owner can read and sign.',
          'I can give every source row a place and a reason.',
          'I can make a rerun safe.'
        ]
      })
    ]
  });
})();
