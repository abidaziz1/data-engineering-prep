/* Mission 3: prove the copy. reconcile.py reads the extract with a source side that shares no code with the load, and checks the warehouse four ways: counts, totals, groups and one hash for each row.
   faults.py and matrix.py load the warehouse nine wrong ways and ask which check sees which fault. The bucket diff and the three false alarms come from reconcile.py as well. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, m = G.money;
  var LO = C('load'), LG = C('legacy'), EX = C('extract'), MX = C('matrix').summary;
  var REC = G.file('reconcile.py');
  var RC = G.table('reconcile.counts'), RT = G.table('reconcile.totals'), RG = G.table('reconcile.groups'), RH = G.table('reconcile.hashes');
  var RB = G.table('reconcile.bucket'), RF = G.table('reconcile.false_alarms');
  var MXT = G.table('matrix'), FND = G.table('matrix.findings').rows;
  var FAULTS = MXT.rows.filter(function (r) { return r[0] !== 'good'; });
  var GROUPS = RG.rows.reduce(function (a, r) { return a + r[1]; }, 0);
  var RUN = X('reconcile.run').split('\n');
  var RUN4 = RUN.slice(0, RUN.findIndex(function (l) { return /^check: hashes/.test(l); }) + 1).join('\n');
  var ORD = RC.rows.filter(function (r) { return r[0] === 'orders'; })[0];
  function saw(check) { var i = MXT.cols.indexOf(check); return FAULTS.filter(function (r) { return r[i] > 0; }); }
  function missed(check) { var i = MXT.cols.indexOf(check); return FAULTS.filter(function (r) { return r[i] === 0; }).map(function (r) { return r[0].replace(/_/g, ' '); }); }
  function cell(fault, check) { return MXT.rows.filter(function (r) { return r[0] === fault; })[0][MXT.cols.indexOf(check)]; }
  function finding(fault, check) { var r = FND.filter(function (x) { return x[0] === fault && x[1] === check; })[0]; if (!r) throw new Error('matrix.findings has no ' + fault + ' / ' + check); return r[2]; }
  function bucket(k) { return G.row('reconcile.bucket', k); }
  function fa(i) { return RF.rows[i]; }
  var CHEAP = FAULTS.filter(function (r) { return r[1] === 0 && r[2] === 0 && r[3] === 0; }).map(function (r) { return r[0]; });
  var SW = /files (\d+) orders and ([\d.]+), table (\d+) orders and ([\d.]+)/.exec(finding('status_map', 'groups'));
  var MOVED = SW ? Math.round((parseFloat(SW[4]) - parseFloat(SW[2])) * 100) / 100 : 0;
  var MORE = SW ? SW[3] - SW[1] : 0;
  var LT = /the files say (.+) and the table says (.+)$/.exec(finding('local_as_utc', 'totals'));
  LT = LT ? LT.slice(1) : ['', ''];

  G.expect(ORD[1] === 3011 && ORD[2] === 2924 && ORD[3] === 87 && ORD[4] === 11 && ORD[5] === 60 && ORD[6] === 16 && ORD[7] === 0 && RC.rows.every(function (r) { return r[7] === 0; }), 'the file has 3,011 orders and the table 2,924, and the ledger explains all 87');
  G.expect(RT.rows.length === 18 && RT.rows.every(function (r) { return r[4] === 'same'; }) && RG.rows.map(function (r) { return r[1]; }).join() === '92,4,10' && RG.rows.every(function (r) { return r[2] === 0; }) && RH.rows.every(function (r) { return r[2] === 0 && r[3] === 0 && r[4] === 0; }), 'the good load has 18 totals, groups per day, status and store, and hashes for every row, and the checks find nothing');
  G.expect(MX.counts === 2 && MX.totals === 7 && MX.groups === 7 && MX['hashes reusing the mapping'] === 3 && MX['hashes from the files'] === 9 && FAULTS.length === 9, 'of nine faults the counts see 2, the totals 7, the groups 7, the hash that reuses the mapping 3 and the hash from the files 9');
  G.expect(CHEAP.length === 1 && CHEAP[0] === 'swap_totals' && cell('swap_totals', 'hashes from the files') === 2 && cell('amount_naive', 'hashes reusing the mapping') === 0 && cell('amount_naive', 'hashes from the files') === 964 && cell('status_map', 'hashes from the files') === 120 && cell('status_map', 'hashes reusing the mapping') === 0, 'the swapped totals pass counts, totals and groups, and only the hashes see them; the hash that reuses the mapping sees 0 of the 964 changed amounts');
  G.expect(RB.rows.length === 4 && bucket(1).queries === 10 && bucket(1)['rows pulled'] === 18 && bucket(12).queries === 82 && bucket(12)['rows pulled'] === 274 && bucket(120).queries === 410 && bucket(120)['rows pulled'] === 2748 && bucket(120).of === 5848, 'the bucket diff pulls 18 of 5,848 rows for 1 change, and 2,748 for 120');
  G.expect(fa(0)[1] === 2556 && fa(1)[1] === 1451 && fa(2)[1] === 2924 && fa(3)[1] === 0 && fa(3)[2] === 2924, 'the three false alarms differ in 2,556, 1,451 and 2,924 rows of 2,924, and the canonical form in none');
  G.expect(EX.physical_lines - 1 - LG.orders_rows === LG.planted.note_newline && LG.planted.note_newline === 5, 'orders.dat has 3,016 physical lines after the header for 3,011 rows, because 5 notes have a line break');
  G.expect(SW && SW[1] === '172' && SW[3] === '292' && MORE === 120 && MOVED === 58958 && cell('status_map', 'hashes from the files') === 120, 'with refunded mapped to cancelled, cancelled has 292 orders in the table and 172 in the files, 120 orders changed, and 58,958.00 of revenue moved');
  G.expect(/different statuses: the files say 4 and the table says 3/.test(finding('status_map', 'totals')) && /per status: 2 of 4 groups differ/.test(finding('status_map', 'groups')), 'the status fault shows as 4 against 3 different statuses and 2 of 4 groups per status');
  G.expect(LT[0] === '2025-08-31 22:00:00' && LT[1] === '2025-09-01 00:00:00', 'with local times stored as UTC the first order time is 2025-09-01 00:00:00 where the files say 2025-08-31 22:00:00');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Prove the copy', short: 'Reconcile', blurb: 'Four checks, a source side that shares no code with the load, and the faults each check misses', minutes: 55,
    focus: ['ing', 'mon'],
    goals: [
      'Run **four checks** in order, from the cheapest to the most thorough, and say what each one cannot see.',
      'Build a source side that **shares no code** with the load, so that a check can fail.',
      'Give every row a **canonical text** so that a hash compares data and not formatting.',
      'Find the differences of a large table with **few queries**, and know when that stops paying.'
    ],
    say: 'The load says that it is done, and its ledger says that every row is accounted for. That is the load checking itself. Now I ask a second reader, who shares no code with the load, what the warehouse should hold. Then I load the warehouse nine wrong ways, and we see which check notices.',
    scenes: [
      B.flow({
        id: 'm3-flow', t: 1, src: 'rec', title: 'Two readers, four checks, one verdict', g: 'recon', legend: true,
        steps: [
          { say: 'The load says that it is done, and its own ledger says that every row is accounted for. That is the load checking itself. A reconciliation asks a second reader, who shares no code with the load, what the warehouse should hold. Press Next.', focus: ['files', 'src', 'tables', 'sql', 'cmp', 'out'], cap: 'Two readers, one answer.' },
          { say: 'Step 1. The **source side** reads the extract files again, with the `csv` module, `Decimal` and `zoneinfo`. It works out which rows the warehouse should hold and what each one should say. It does not run `migrate.py`.', on: ['e1'], focus: ['files', 'src'], tags: ['tg_nocode'], cap: 'Written on its own.' },
          { say: 'Step 2. The **table side** asks the warehouse the same questions in SQL: counts, sums, counts per group and one hash for each row. A tempting shortcut is to run the mapping again for the expected rows. That check agrees with the load, right or wrong.', on: ['e2'], focus: ['tables', 'sql'], tags: ['tg_reuse'], cap: 'A check that reuses the mapping cannot fail.' },
          { say: 'Step 3. Both sides hand their numbers to the comparison. It runs four checks from the cheapest to the most thorough: **counts**, **totals**, **groups** and **hashes**.', on: ['e3', 'e4'], focus: ['src', 'sql', 'cmp'], cap: 'Cheap checks first.' },
          { say: 'Step 4. The verdict names what differs **by key**: the order numbers that are missing, extra or changed. A count of differences without keys is a number that nobody can act on.', on: ['e5'], focus: ['cmp', 'out'], cap: 'Name the keys.' }
        ]
      }),

      B.term({
        id: 'm3-term-run', t: 1, src: 'rec', title: 'The four checks on the finished load',
        say: 'This is `reconcile.py` on the warehouse that the load of mission 2 built. Press Next and read the four groups of lines.',
        lines: function () { return G.plain(RUN4); },
        after: '**Counts**: the file has **' + n(ORD[1]) + '** order rows and the table **' + n(ORD[2]) + '**, a difference of **' + ORD[3] + '**, and the files explain all of it: **' + ORD[4] + '** older copies, **' + ORD[5] + '** deleted and **' + ORD[6] + '** rejected, `unexplained ' + ORD[7] + '`. **Totals**: **' + RT.rows.length + '** numbers, among them the sum of the order totals, **' + m(G.where('reconcile.totals', 'what', ['sum of total']).rows[0][2]) + '**, and the number of different SKUs, all `same`. **Groups**: orders and a sum per day (**' + RG.rows[0][1] + '**), per status (**' + RG.rows[1][1] + '**) and per store (**' + RG.rows[2][1] + '**), `0 differ`. **Hashes**: one md5 for each row, compared by key, with nothing missing, changed or extra. Every check says `no difference`, and the interesting part is what these checks would have said about a wrong load.',
        afterKind: 'tip',
        doneSay: 'On a good load every check is quiet. The next screens make it loud.'
      }),

      B.cmp({
        id: 'm3-cmp-checks', t: 1, src: 'rec', title: 'Four checks, from cheap to thorough',
        say: 'Each check answers a different question, and costs a different amount. Press Next to read them.',
        cols: ['Check', 'Compares', 'Leaves the warehouse', 'Faults seen, of 9', 'Blind to'],
        hl: 3,
        rows: [
          ['counts', 'rows of the file, the ledger and the table', 'one number per table', n(MX.counts) + ': ' + saw('counts').map(function (r) { return r[0].replace(/_/g, ' '); }).join(' and '), 'wrong values in rows that exist'],
          ['totals', n(RT.rows.length) + ' sums, times and distinct counts', n(RT.rows.length) + ' numbers', n(MX.totals), missed('totals').join(' and ')],
          ['groups', 'rows and sum per day, status and store', n(GROUPS) + ' groups', n(MX.groups), missed('groups').join(' and ')],
          ['hashes', 'one md5 per row, by key', 'one hash per row', n(MX['hashes from the files']), 'a mistake that both sides make']
        ],
        steps: [
          { upto: 1, say: '**Counts** are the cheapest check, and the first to run. They answer one question: are rows missing or doubled? In the nine wrong loads of the lab below, they saw **' + MX.counts + '**.' },
          { upto: 3, say: '**Totals** and **groups** pull nothing out of the warehouse except aggregates. Each one saw **' + MX.totals + '** of the **9**, and not the same seven.' },
          { upto: 4, say: '**Hashes** see everything that is in the hash. They found all **' + MX['hashes from the files'] + '**, and they cost one hash for each row, on both sides. What they cannot see is a mistake that both sides make, so a person who knows the data still reads a sample.' }
        ]
      }),

      B.quiz({
        id: 'm3-q-counts', t: 1,
        q: 'The file has **' + n(ORD[1]) + '** order rows and the table has **' + n(ORD[2]) + '**. A colleague says that the check failed. What do you say?',
        opts: [
          { t: 'It did not fail: the ledger accounts for all ' + ORD[3] + ' missing rows, and the files give the same reasons', fb: '' },
          { t: 'It failed, because the counts must be equal after a migration', fb: 'A load that removes repeated rows and rejects bad ones never has equal counts. A check that demands them fails every night, and people learn to ignore it.' },
          { t: 'Load the ' + ORD[3] + ' rows again', fb: 'They are left out on purpose: **' + ORD[4] + '** are older copies of an order, **' + ORD[5] + '** were deleted in BrewDesk and **' + ORD[6] + '** are rejected. Loading them would add the wrong rows.' },
          { t: 'Compare only the rows that loaded', fb: 'Then a rule that wrongly drops rows would never show up. The check compares the files with the ledger as well, so that every left out row has a reason that the files confirm.' }
        ],
        ok: 0,
        why: 'The line says `difference ' + ORD[3] + '` and `unexplained ' + ORD[7] + '`. The source side worked out from the files that **' + ORD[4] + '** + **' + ORD[5] + '** + **' + ORD[6] + '** rows must be left out, and the ledger of the load says the same. Two readers agree on **why** the counts differ, and that is stronger than equal counts.'
      }),

      B.widget({ id: 'm3-lab-matrix', kind: 'matrixlab', t: 1, src: 'rec', title: 'Lab: nine wrong loads, five checks' }),

      B.quiz({
        id: 'm3-q-swap', t: 1,
        q: 'Counts, totals, and the counts per day, status and store are all equal to the files. The table still holds a wrong order. Which fault is it?',
        opts: [
          { t: 'Two orders from the same day, store and status exchanged their totals', fb: '' },
          { t: 'A batch was loaded twice', fb: 'Every check sees it: the table has **' + n(G.row('faults.targets', 'double_batch').orders) + '** order rows for **' + n(LO.orders.loaded) + '** orders, and the sums are off too.' },
          { t: 'A batch was never loaded', fb: 'The count sees it: **' + n(G.row('faults.targets', 'lost_batch').orders) + '** order rows against **' + n(LO.orders.loaded) + '**.' },
          { t: 'The times were stored as UTC without a conversion', fb: 'The totals see it. The first order time reads `' + LT[1] + '` where the files say `' + LT[0] + '`.' }
        ],
        ok: 0,
        why: 'A swap moves a value between two rows and leaves every aggregate as it was. In the matrix this is the one fault for which **counts**, **totals** and **groups** all report **0** differences. A hash of each row, compared by key, found the **' + cell('swap_totals', 'hashes from the files') + '** changed orders. That is the reason for the last of the four checks.'
      }),

      B.bug({
        id: 'm3-bug-count', t: 1, q: 'This check counts the rows of the file and of the table. Click the line that gives a wrong count for the file.',
        file: 'count_check.py', lang: 'python',
        code: 'lines = open(\'out/extract/orders.dat\', encoding=\'latin-1\').read().splitlines()\nfile_rows = len(lines) - 1\ntable_rows = con.execute(\'SELECT count(*) FROM orders\').fetchone()[0]\nprint(\'file\', file_rows, \'table\', table_rows)\n',
        bad: [2],
        hint: 'Can a row of this file take more than one line?',
        why: 'A note can hold a line break inside quotes. `splitlines()` finds **' + n(EX.physical_lines - 1) + '** lines after the header, and the file has **' + n(LG.orders_rows) + '** rows: **' + LG.planted.note_newline + '** notes have a line break. The file side needs a reader that knows quotes, like `csv` in `read_file`. The table has **' + n(ORD[2]) + '** rows, and the **' + ORD[3] + '** that are left out have to be compared with the ledger, as the counts check does.',
        fix: 'import csv, io\nraw = open(\'out/extract/orders.dat\', encoding=\'latin-1\', newline=\'\').read()\nrows = list(csv.reader(io.StringIO(raw, newline=\'\'), delimiter=\'|\', quotechar=\'"\'))\nfile_rows = len(rows) - 1\ntable_rows = con.execute(\'SELECT count(*) FROM orders\').fetchone()[0]\nprint(\'file\', file_rows, \'table\', table_rows)\n',
        cheer: 'A line is not a row.'
      }),

      B.bug({
        id: 'm3-bug-reuse', t: 2, q: 'This function builds the hashes that the table should have. Click the line that makes the check unable to find a wrong mapping.',
        file: 'expected_hashes.py', lang: 'python',
        code: 'def expected_hashes(extract, spec):\n    """What the warehouse should hold: run the load on a scratch database and hash what it wrote."""\n    scratch = \'scratch.duckdb\'\n    migrate.run(spec, extract, scratch)\n    return hashes_of_run(duckdb.connect(scratch, read_only=True))\n',
        bad: [4],
        hint: 'Which mapping does the load of the scratch database use?',
        why: 'It runs the **same mapping** on the same files. A wrong rule writes the same wrong rows twice, so the two sets of hashes agree. In the matrix this check is called `hashes reusing the mapping`, and it saw only **' + MX['hashes reusing the mapping'] + '** of the **9** faults: the three that damage the table after the mapping ran. For the decimal comma it found **' + cell('amount_naive', 'hashes reusing the mapping') + '** rows, and the hashes from the files found **' + cell('amount_naive', 'hashes from the files') + '**. The expected rows have to come from somewhere that does not share the mapping.',
        fix: 'def expected_hashes(extract, spec):\n    """What the warehouse should hold, worked out from the files alone, in plain Python."""\n    return Source(extract, spec).hashes()\n',
        cheer: 'A check that agrees with the load by construction is not a check.'
      }),

      B.code({
        id: 'm3-code-source', t: 2, src: 'rec', title: 'reconcile.py: the source side, written on its own', file: 'reconcile.py', lang: 'python', code: REC,
        steps: [
          { say: 'This is the program that checked the load. Its first lines say what it is: a source side written on its own, and four checks. Press Next.', lines: G.span(REC, /^"""reconcile\.py/, /^"""$/) },
          { say: 'The files again, with the `csv` module: Latin-1, a pipe, quotes. A cut last line has too few fields and is dropped, the same decision as in the extract check, written a second time.', lines: G.span(REC, /^def read_file/, /return \[dict/) },
          { say: 'The money rule again, in `Decimal`: drop the dot, the comma becomes a dot, two places. DuckDB is not involved.', lines: G.span(REC, /^def money/, /return None/) },
          { say: 'The rules of the mapping, written a second time in Python: the newest `UPD_TS` wins and a tie goes to the later row, deleted orders count as filtered, the reasons use the words of the ledger. The order lines follow in `_lines`.', lines: G.span(REC, /def _orders/, /self\.orders\[no\] = /) },
          { say: 'And the repeated hour: `zoneinfo` with `fold=1` for the second pass. The load did this with a window function and an interval. Two programs that agree on all **' + n(LO.orders.loaded) + '** orders say more than one program that agrees with itself.', lines: G.span(REC, /utc = local\.replace/) }
        ],
        note: 'Writing the rules twice costs time. It is the price of a check that can fail.'
      }),

      B.code({
        id: 'm3-code-canon', t: 2, src: 'rec', title: 'reconcile.py: one canonical text for every row', file: 'reconcile.py', lang: 'python', code: REC,
        steps: [
          { say: 'Two sides can compare hashes only when they write a row exactly the same way. That text is the canonical form. Press Next.', lines: null },
          { say: 'One value as text, the same way on both sides: NULL is `\\N`, money has exactly two places, a time has no fraction, a boolean is `true` or `false`.', lines: G.span(REC, /^def text/, /return str\(v\)/) },
          { say: 'A row is its values as text, joined with the **unit separator** `chr(31)`, which cannot occur in the data, and hashed with `md5`. A pipe would not do, because a note can hold one.', lines: G.span(REC, /^def row_hash/, /return hashlib/) },
          { say: 'The warehouse builds the same text in SQL with `strftime`, `CAST` and `concat_ws`, and hashes it there. Only the hashes leave the warehouse.', lines: G.span(REC, /^def sql_text/, /return 'md5\(concat_ws/) },
          { say: 'Then the comparison: keys that are missing, keys that changed, and rows that are extra. A key that is in the table twice shows as extra, which is how a doubled batch looks: **' + cell('double_batch', 'hashes from the files') + '** extra rows.', lines: G.span(REC, /^def compare_hashes/, /return missing, changed, extra/) }
        ],
        note: 'DuckDB computes the same md5 as Python for the same text. The verifier of this course checks it on every row.'
      }),

      B.bug({
        id: 'm3-bug-float', t: 2, q: 'The warehouse side of a hash check says that thousands of rows differ, and the data is identical. Click the lines that make the check report differences that are not there.',
        file: 'orders_hash.sql', lang: 'sql',
        code: 'SELECT order_id,\n       md5(concat_ws(chr(31), order_id, customer_id, store_code,\n                     strftime(ordered_at, \'%Y-%m-%d %H:%M:%S\'), status,\n                     CAST(total AS DOUBLE),\n                     coalesce(note, \'\'))) AS h\nFROM orders;\n',
        bad: [4, 5],
        hint: 'How does the source side write a total of 135.30, and a missing note?',
        why: 'The source side writes a total as `135.30` and a missing note as `\\N`. Line 4 sends the total through a float, so it becomes `135.3`, and **' + n(fa(0)[1]) + '** of **' + n(fa(0)[2]) + '** rows differ. Line 5 turns a missing note into an empty text, and **' + n(fa(1)[1]) + '** rows differ. A third variant, a store code that is padded on one side, differs in **' + n(fa(2)[1]) + '**. With one canonical form on both sides, **' + fa(3)[1] + '** rows differ. The data was the same in all four runs.',
        fix: 'SELECT order_id,\n       md5(concat_ws(chr(31), order_id, customer_id, store_code,\n                     strftime(ordered_at, \'%Y-%m-%d %H:%M:%S\'), status,\n                     CAST(total AS VARCHAR),\n                     coalesce(note, \'\\N\'))) AS h\nFROM orders;\n',
        cheer: 'Compare the data, not the formatting.'
      }),

      B.term({
        id: 'm3-term-false', t: 2, src: 'rec', title: 'Differences that are not there',
        say: 'The same two sides, the same data, four ways to write the canonical text. Three of them make the check report differences that are not there. Press Next.',
        lines: function () { return G.plain('python reconcile.py | grep "false alarms"\n' + G.grep(X('reconcile.run'), /^false alarms/)); },
        after: 'A total written through a float (`135.30` becomes `135.3`) makes **' + n(fa(0)[1]) + '** of **' + n(fa(0)[2]) + '** rows differ. A missing note written as an empty text on one side and `\\N` on the other: **' + n(fa(1)[1]) + '**. A store code padded on one side: **' + n(fa(2)[1]) + '**. The same canonical form on both sides: **' + fa(3)[1] + '**. Nothing in the data differs in any of the four. A check that calls **' + n(fa(0)[1]) + '** rows different when they are the same is a check that people stop reading.',
        afterKind: 'tip',
        doneSay: 'A false alarm costs trust, and trust is the only thing a check has.'
      }),

      B.widget({ id: 'm3-lab-bucket', kind: 'bucketlab', t: 2, src: 'rec', title: 'Lab: find the changed orders with a few queries' }),

      B.code({
        id: 'm3-code-bucket', t: 3, src: 'rec', title: 'reconcile.py: compare buckets, go down where they differ', file: 'reconcile.py', lang: 'python', code: REC,
        steps: [
          { say: 'The whole idea of the bucket diff is one small function. Each side answers for a range of keys with a count and a hash, and the function goes down only where the two answers differ. Press Next.', lines: G.span(REC, /^def bucket_diff/, /^    return found, stats$/) },
          { say: 'A range of 16 keys or fewer is small enough: pull the rows of both sides, and list the keys whose rows differ.', lines: G.span(REC, /if hi - lo <= leaf:/, /return found, stats/) },
          { say: 'A larger range is split into **4** buckets, and each side answers one query: a count and a hash for each bucket. Only those two small answers cross from the warehouse to the checker.', lines: G.span(REC, /step = -\(-\(hi - lo\) \/\/ fanout\)/, /stats\['queries'\] \+= 2/) },
          { say: 'The function goes down only into buckets whose count or hash differ. A bucket that is equal on both sides is never looked at again, which is why one changed order costs **' + bucket(1).queries + '** queries and not **' + n(bucket(1).of / 2) + '** row lookups.', lines: G.span(REC, /for i in sorted\(set\(ca\) \| set\(cb\)\)/, /return found, stats/) }
        ],
        note: 'Tools such as data-diff use the same idea. I did not run them. The function here ran on the recorded warehouse.'
      }),

      B.incident({
        id: 'm3-inc', t: 2, src: 'rec', title: 'Incident: the new warehouse has ' + MORE + ' more cancelled orders', time: '09:20',
        alert: '**Finance says that the new warehouse shows ' + SW[3] + ' cancelled orders for the three months, and the BrewDesk report says ' + SW[1] + '.** The number of orders is the same in both, and so is the total revenue. This case is built from the recorded fault `status_map`.',
        clues: ['The counts of the file, the ledger and the table agree', 'The sum of the order totals is the same', 'Totals: `different statuses` is **4** in the files and **3** in the table', 'Groups: `per status` differs in **2** of **4** groups, and `cancelled` has **' + MORE + '** more orders'],
        opts: [
          { t: 'Read the `status` line of the mapping next to the groups per status, fix the letter `R`, and load the orders again with the replace load', fb: '' },
          { t: 'Run the load again', fb: 'The same mapping makes the same table. A rerun is not a fix when the rule is wrong.' },
          { t: 'Update the ' + MORE + ' orders in the warehouse by hand', fb: 'The next load brings the ' + MORE + ' back, and nobody wrote down which orders you changed. The rule is the defect.' },
          { t: 'Tell finance that BrewDesk counts cancelled orders in another way', fb: 'The files say **' + SW[1] + '** cancelled and **' + (SW[3] - SW[1]) + '** refunded. The warehouse merged two statuses. Check your own side first.' }
        ],
        best: 0,
        why: 'The recording has this case. With the letter `R` mapped to `cancelled`, the counts and the sum of the totals match the files. The totals check found it in one line (`different statuses`: 4 and 3), the groups check named it (`cancelled`: ' + SW[3] + ' orders in the table, ' + SW[1] + ' in the files), and the hashes from the files named all **' + cell('status_map', 'hashes from the files') + '** orders. The hashes that reuse the mapping found **' + cell('status_map', 'hashes reusing the mapping') + '**.',
        checks: [
          ['Compare the counts', 'The same. Nothing is lost or doubled.'],
          ['Compare the totals', 'The sum is the same. `different statuses`: 4 in the files, 3 in the table.'],
          ['Compare the groups', '`cancelled` has ' + SW[3] + ' orders in the table and ' + SW[1] + ' in the files, and `refunded` is not there.'],
          ['Find the rule', 'The `status` line of the mapping has `R` mapped to `cancelled`.']
        ],
        tell: 'The warehouse merged refunded and cancelled orders because of one line in the mapping. **' + MORE + '** orders are affected, and **' + m(MOVED) + '** of revenue moved from refunded to cancelled. I fixed the map, loaded the orders again with the replace load, and ran the four checks: `no difference`.',
        prevent: ['A **test of the mapping**: every letter of the source appears in the target', 'The **groups** check per status after every load', 'The **hashes from the files** as the last check']
      }),

      B.decide({
        id: 'm3-dec', t: 2, src: 'docs', title: 'Decision: which checks run every night on a table of 3 billion rows?',
        scenario: 'The real order table has **3 billion** rows, in the old system and in the warehouse. A hash for each row needs a scan of both sides, so you cannot run everything every night. You still need to find a wrong load before the business does. What do you run?',
        opts: [
          { t: 'Counts, totals and groups every night. Row hashes by bucket for the days that differ, and for the whole table once before the cutover', d: 'The three cheap checks together saw **' + (FAULTS.length - CHEAP.length) + '** of the **9** faults in my matrix, and only `' + CHEAP[0].replace(/_/g, ' ') + '` got past them. A bucket diff on the days that differ finds the rest without a scan of 3 billion rows.', lose: 'A swapped value can sit in the table until the next full hash run. You accept that, and you run the full hash before the cutover, when it counts.' },
          { t: 'Row hashes of every row, every night', d: 'It finds everything that is in the hash.', lose: 'Two full scans every night. A check that grows with the table will outgrow the load that it checks.' },
          { t: 'Row counts only', d: 'It costs nothing.', lose: 'Counts saw **' + MX.counts + '** of **9** faults. A load that reads every amount wrongly has the right row count.' },
          { t: 'A random sample of 1% of the rows', d: 'Cheap, and it finds a fault that touches many rows.', lose: 'The swapped totals touch **2** orders. A 1% sample holds at least one of them with a probability of 1 - 0.99 x 0.99, about **2%** (computed). A sample is evidence of a rate, and not proof of none.' }
        ],
        pick: 0,
        why: 'Match the cost of a check to what it can find. Counts, totals and groups are cheap and see **' + (FAULTS.length - CHEAP.length) + '** of the **9** faults together. The hash is the only check that sees the rest, so it runs where it pays: on the buckets that the cheap checks flag, and in full once before the switch. The recordings show what each check sees. The cost on 3 billion rows is an estimate, and you measure it on your own warehouse.',
        when: 'When the table is small enough that a full hash takes minutes, run everything every time. When it is huge and append only, hash each new partition once and keep the bucket hashes of the old ones.'
      }),

      B.order({
        id: 'm3-ord', t: 1, q: 'Put the checks in the order that you run them.',
        items: ['Compare the rows of the file, the ledger and the table, and ask the ledger why rows are missing', 'Compare sums, first and last time, rows with a value and different values', 'Compare the counts and sums per day, per status and per store', 'Compare one hash for each row, by key', 'Pull the rows of the keys that differ and read them'],
        why: 'Each check costs more than the one before it and sees more. The cheap ones stop a bad load in seconds. The hashes are the only check that sees everything in a row, so they come after the cheap ones have passed. The last step is for people: a list of keys is the start of a conversation with the owner of the source.'
      }),

      B.qa({
        id: 'qa-reconcile', t: 1, tag: 'Migration', secs: 75,
        q: 'What do you check after a migration to say that the data is right?',
        pts: ['Counts, with a reason for each difference', 'Totals and groups', 'One hash for each row, by key', 'A source side that shares no code with the load'],
        short: 'I run four checks against a source side that is **written separately** from the load. **Counts**: **' + n(ORD[1]) + '** order rows in the file, **' + n(ORD[2]) + '** in the table, and the **' + ORD[3] + '** are explained, **' + ORD[4] + '** older copies, **' + ORD[5] + '** deleted and **' + ORD[6] + '** rejected. **Totals**: **' + RT.rows.length + '** numbers such as the sum of the order totals and the number of different SKUs. **Groups**: orders and sums per day, status and store. **Hashes**: an md5 for each row, compared by key. I load the warehouse nine wrong ways to test them: counts saw **' + MX.counts + '**, totals **' + MX.totals + '**, groups **' + MX.groups + '**, and the hashes from the files saw **' + MX['hashes from the files'] + '**. I run them from the cheapest to the most thorough, because the cheap ones stop a bad load early, and the hashes are the only ones that see everything.',
        fu: [['Who writes the source side?', 'Somebody who reads the files and the rules, not the code of the load. Ideally a second person, in another language or library.'], ['What if the checks pass and the business still disagrees?', 'Then a rule was wrong on both sides, or the business uses another meaning. A person who knows the data reads a sample of the rows.']],
        trap: 'Describing a row count as a reconciliation.',
        real: 'Describe a check that caught a wrong load, or one that should have.'
      }),

      B.qa({
        id: 'qa-counts-enough', t: 1, tag: 'Migration', secs: 75,
        q: 'The row counts match between the old and the new system. Is the migration correct?',
        pts: ['Counts see lost and doubled batches', 'They do not see wrong values', 'Nine faults, two seen', 'Add totals, groups and hashes'],
        short: 'Not yet. I loaded the warehouse nine wrong ways. Each load ended with no error and with the right number of rows or close to it. The row count saw **' + MX.counts + '** of the **9**: a lost batch and a doubled batch. It missed a decimal comma read wrongly (**' + n(cell('amount_naive', 'hashes from the files')) + '** rows changed), a day and month mix-up (**' + n(cell('date_fallback', 'hashes from the files')) + '** orders on another date), a status mapped wrongly (**' + cell('status_map', 'hashes from the files') + '** orders), times stored as UTC with no conversion (all **' + n(cell('local_as_utc', 'hashes from the files')) + '**), and two swapped totals. Sums and groups saw **' + MX.totals + '** each, and different ones. Only a hash of each row found all nine. So a count is the cheapest check, and it answers one question: are rows missing or doubled?',
        fu: [['Which fault did only the hashes find?', 'Two orders from one day, store and status that exchanged their totals. Every count, sum and group stayed the same.'], ['Are totals enough, then?', 'They saw ' + MX.totals + ' of 9, and they missed ' + missed('totals').join(' and ') + '. Each check has a blind spot, which is why there are four.']],
        trap: 'Saying that equal counts mean equal data.',
        real: 'Describe a migration where the counts were right and the data was not.'
      }),

      B.qa({
        id: 'qa-independent', t: 2, tag: 'Migration', secs: 75,
        q: 'How do you build a reconciliation check that can actually fail?',
        pts: ['Compute the expected result a second way', 'Share no code with the load', 'Read the files, not the mapping', 'Show that it fails on planted faults'],
        short: 'A check that reuses the logic of the load agrees with the load, right or wrong. So I write the **source side separately**: Python with `csv`, `Decimal` and `zoneinfo`, not the SQL of the mapping. Then I prove that the check can fail. I planted nine faults. The hashes that reuse the mapping saw **' + MX['hashes reusing the mapping'] + '** of **9**: the damages to the table, a lost batch, a doubled batch and swapped totals. The six faults inside the mapping were invisible to them: for the decimal comma they found **' + cell('amount_naive', 'hashes reusing the mapping') + '** rows, where the hashes from the files found **' + cell('amount_naive', 'hashes from the files') + '**. The independent hashes saw all nine. The price is writing the rules twice. I think that is cheap next to a wrong total in a finance report.',
        fu: [['Is it not double the work?', 'Yes, for the rules. It is one Python file of ' + REC.split('\n').length + ' lines, the four checks included, and it is the only place that can disagree with the load.'], ['Where can two sides still agree on a mistake?', 'When both read a format the same wrong way, for example day and month. A person who owns the data reads a sample to catch that.']],
        trap: 'Running the same mapping twice and calling it a second opinion.',
        real: 'Describe a check that you wrote to be independent of the code it checked.'
      }),

      B.qa({
        id: 'qa-hash-large', t: 2, tag: 'Migration', secs: 75,
        q: 'How do you compare two very large tables in different systems?',
        pts: ['Hash each row into a canonical text', 'Compare one hash per bucket of keys', 'Go down only into buckets that differ', 'Pull rows only at the leaves'],
        short: 'I do not pull rows. Each side computes **one hash and one count for each bucket of keys**, in its own system, and only those leave the warehouse. I compare the buckets and go down only into the ones that differ: a range splits in **4**, until a bucket has **16** keys or fewer, and then I pull those rows. On my **' + n(LO.orders.loaded) + '** orders with **1** order changed by a cent, it asked **' + bucket(1).queries + '** queries and pulled **' + bucket(1)['rows pulled'] + '** of **' + n(bucket(1).of) + '** rows. With **12** changed, **' + bucket(12).queries + '** queries and **' + bucket(12)['rows pulled'] + '** rows, and with **120**, **' + bucket(120).queries + '** queries and **' + n(bucket(120)['rows pulled']) + '** rows, **' + Math.round(bucket(120)['rows pulled'] / bucket(120).of * 100) + '%** of a full comparison. The cost grows with the number of differences, so past a few percent a full comparison is simpler.',
        fu: [['Why not hash the whole table once?', 'One hash tells you that something differs, and not what. The buckets narrow it to keys without moving the table.'], ['Does the hash have to match across systems?', 'Yes. Both sides build the same canonical text and use the same hash function, such as md5, so that equal rows give equal hashes.']],
        trap: 'Exporting both tables to a laptop and comparing them there.',
        real: 'Describe how you compared two tables that were too big to copy.'
      }),

      B.qa({
        id: 'qa-false-alarm', t: 2, tag: 'Migration', secs: 75,
        q: 'A reconciliation reports thousands of differences that are not real. What do you do?',
        pts: ['Suspect the check before the data', 'One canonical text for each type', 'Run the check on identical data', 'Expect zero differences'],
        short: 'I suspect the check before I suspect the data. A hash compares text, so both sides must write a value the same way. In my run a total written through a float, `135.30` as `135.3`, made **' + n(fa(0)[1]) + '** of **' + n(fa(0)[2]) + '** rows differ. A missing note as empty text on one side and `\\N` on the other made **' + n(fa(1)[1]) + '**. A padded store code made **' + n(fa(2)[1]) + '**. The data was identical in all three. So I define one **canonical form** for each type: money with two places, times with no fraction, `\\N` for NULL, trimmed text, and a separator that cannot occur in the data. Then I run the check on the same data on both sides and expect **' + fa(3)[1] + '** differences. A check that raises false alarms teaches the team to ignore it.',
        fu: [['How do you find which column causes it?', 'Hash one column at a time, and count the rows that differ for each. The column with the most differences is the one with the wrong form.'], ['Could the data really differ?', 'Yes, so I look at one row from each side after the form is fixed. A hash tells me that rows differ, and I read them to learn why.']],
        trap: 'Raising the tolerance of the check until it is quiet.',
        real: 'Describe a check that reported many false differences, and how you fixed it.'
      }),

      B.recap({
        id: 'm3-recap', n: 3, badge: 'Reconciler', color: '#FBBF24',
        pts: [
          'Four checks, from cheap to thorough: **counts**, **totals**, **groups** and **hashes**. The load of the course ends with `no difference` on all four, and **' + ORD[3] + '** missing orders, each with a reason.',
          'I loaded the warehouse nine wrong ways. Counts saw **' + MX.counts + '**, totals **' + MX.totals + '**, groups **' + MX.groups + '**, and the hashes from the files saw **' + MX['hashes from the files'] + '**. Counts, totals and groups each have a blind spot, and two swapped totals passed all three.',
          'A check that **reuses the mapping** saw **' + MX['hashes reusing the mapping'] + '** of the **9**. The source side has to share no code with the load.',
          'A hash compares text. One **canonical form** for each type kept **' + fa(3)[1] + '** rows different where three sloppy forms made **' + n(fa(0)[1]) + '**, **' + n(fa(1)[1]) + '** and **' + n(fa(2)[1]) + '**.',
          'A bucket diff finds **1** changed order in **' + bucket(1).queries + '** queries and **' + bucket(1)['rows pulled'] + '** rows pulled. With **120** changed it pulls **' + Math.round(bucket(120)['rows pulled'] / bucket(120).of * 100) + '%** of a full comparison.'
        ],
        lines: [
          'I can run four checks and name what each one cannot see.',
          'I can explain why a check must not reuse the mapping.',
          'I can build a hash comparison without false alarms.'
        ]
      })
    ]
  });
})();
