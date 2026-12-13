/* Mission 1: read the old system. BrewDesk wrote three files and a control file. check_extract compared them, and traps.py read them with the defaults of the tools to see what goes wrong without an error. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, m = G.money, M = function (k) { return G.meta(k); };
  var LG = C('legacy'), CK = C('check'), T = C('traps'), TG = C('target'), EX = C('extract'), LO = C('load');
  var MIG = G.file('migrate.py');
  var TR = X('traps.run').split('\n');
  var IGO = T.ignore_errors['orders.dat'], IGC = T.ignore_errors['customers.dat'];
  function trapPart(from, to) {
    var a = -1, b = -1, i;
    for (i = 0; i < TR.length && a < 0; i++) if (from.test(TR[i])) a = i;
    for (i = Math.max(a, 0); i < TR.length; i++) if (to.test(TR[i])) b = i;
    if (a < 0 || b < 0) throw new Error('traps.run has no lines from ' + from + ' to ' + to);
    return 'python traps.py\n' + TR.slice(a, b + 1).join('\n');
  }
  /* the rule of the mapping for the hour that happened twice, worked out from the local times of the recording */
  function hourRule() {
    var rows = G.table('traps.hour').rows, top = -1, second = false;
    return rows.map(function (r) {
      var p = r[1].split(':'), s = (+p[0]) * 3600 + (+p[1]) * 60 + (+p[2]);
      var earlier = s < top;
      if (earlier) second = true;
      top = Math.max(top, s);
      var u = s - (second ? 3600 : 7200), pad = function (x) { return (x < 10 ? '0' : '') + x; };
      var utc = pad(Math.floor(u / 3600)) + ':' + pad(Math.floor(u % 3600 / 60)) + ':' + pad(u % 60);
      return { no: r[0], local: r[1], earlier: earlier, second: second, utc: utc, really: r[4] };
    });
  }
  G.expect(CK.rows_got === 2991 && CK.rows_want === 3011 && CK.exit === 2 && CK.exit_ok === 0 && CK.fields_got === 8 && CK.fields_want === 9 && CK.drift_exit === 2, 'the cut export has 2,991 complete rows of 3,011 and a last line with 8 of 9 fields, and the check exits with 2');
  G.expect(IGO.on_file === 3011 && IGO.table === 2510 && IGO.gone === 501 && IGC.on_file === 300 && IGC.table === 146 && IGC.gone === 154 && T.latin1['orders.dat'] === 3011 && T.latin1['customers.dat'] === 300, 'ignore_errors keeps 2,510 of 3,011 orders and 146 of 300 customers, and latin-1 reads all of them');
  G.expect(T.split_lines.bad === 21 && T.split_lines.of === 3016 && T.day_le_12.n === 1191 && T.day_le_12.swapped === 1092 && T.try_strptime_null === 1820 && T.decimal.nulls === 409 && T.padding.trimmed === 915 && T.key_text.text === 2962 && T.key_text.numbers === 3002 && T.empty.count_email === 269 && T.empty.true === 257 && T.sentinel.n === 17, 'the numbers of the traps');
  G.expect(hourRule().every(function (r) { return r.utc === r.really; }) && hourRule().filter(function (r) { return r.second; }).length === 3 && TG.null_created === T.sentinel.n, 'the rule for the repeated hour gives the instant of BrewDesk for all six orders');

  var HOUR = hourRule();
  var HOURS = G.table('traps.hour').rows;
  var chg = [];
  HOURS.forEach(function (r, i) { if (r[2] !== r[4]) chg.push([i, 2]); if (r[3] !== r[4]) chg.push([i, 3]); });

  LAB.addChapter({
    id: 'm1', n: 1, title: 'Read the old system', short: 'Extract', blurb: 'The control file, and the ways a default reading goes wrong without an error', minutes: 48,
    focus: ['src', 'raw'],
    goals: [
      'Reject an **extract** that does not match its **control file**, with a check that shares no parser with the load.',
      'Read a file with the right **encoding**, **quotes**, **day and month**, **decimal comma**, **padding** and **empty values**.',
      'Convert local time to UTC, and handle the **hour that happened twice**.',
      'Name the reads that **stop**, and the reads that **keep going and are wrong**.'
    ],
    say: 'The warehouse team asks one thing first: is the extract whole? Then comes the harder part. Every tool has defaults, and most of them read an old file without a word and wrong. I read the same BrewDesk files nine ways and counted what each way lost.',
    scenes: [
      B.flow({
        id: 'm1-flow', t: 1, src: 'rec', title: 'The extract has to prove itself before it loads', g: 'extract', legend: true,
        steps: [
          { say: 'A migration starts with a file that somebody else wrote. Before anything loads, the file has to show that it is whole. Press Next.', focus: ['brew', 'files', 'ctl', 'chk', 'land', 'rej'], cap: 'No proof, no load.' },
          { say: 'Step 1. BrewDesk writes **customers.dat**, **orders.dat** and **order_lines.dat**, and a small `control.txt` with the **number of rows** of each file and **one sum**: the credit limits of the customers and the totals of the orders.', on: ['e1', 'e2'], focus: ['brew', 'files', 'ctl'], tags: ['tg_enc', 'tg_sum'], cap: 'The old system counts what it sends.' },
          { say: 'Step 2. The **extract check** reads each file with the `csv` module of Python and compares three things with the control file: the **rows**, the **header** and the **sum**. It does not use the loader, so a bug in a reader cannot hide itself.', on: ['e3', 'e4'], focus: ['files', 'ctl', 'chk'], cap: 'Two readers, one answer.' },
          { say: 'Step 3. All three files match, so the extract is **accepted**. The landing step reads every field as **plain text**, in the encoding that the control file names. Nothing is converted yet.', on: ['e5'], focus: ['chk', 'land'], cap: 'Land first, convert later.' },
          { say: 'Step 4. One file does not match, so the **whole extract is rejected**, with **exit code 2**, and nothing loads. A part of an extract is not an extract.', on: ['e6'], focus: ['chk', 'rej'], tags: ['tg_exit'], cap: 'One mismatch stops everything.' }
        ]
      }),

      B.term({
        id: 'm1-term-files', t: 1, src: 'rec', title: 'The files that BrewDesk wrote',
        say: 'These are the real first lines of the four files. Read them like a stranger would. Press Next.',
        lines: function () { return G.term([['cat control.txt', X('extract.control')], ['head -4 customers.dat', X('extract.customers.head')], ['head -4 orders.dat', X('extract.orders.head')], ['head -4 order_lines.dat', X('extract.order_lines.head')]]); },
        after: 'The delimiter is a **pipe**. The first line of `control.txt` names the **timezone**, `Europe/Berlin`, and the **encoding**, `ISO-8859-1`. The next lines give the **rows** of each file and a **sum** for the customers and for the orders. A name has an `ö` in it. Money uses a **comma** as the decimal mark and a **dot** for thousands, `2.500,00`. Dates are **day first**, `23.02.2019`. Text is **padded**: `WEB ` has a blank, and customer numbers have leading zeros, `000149`. A status is a letter. Each of these is a trap, and the next screens count what each one costs.',
        afterKind: 'tip',
        doneSay: 'Read the file before you write the load.'
      }),

      B.cmp({
        id: 'm1-cmp-map', t: 1, src: 'rec', title: 'What BrewDesk writes, and what the warehouse holds',
        say: 'Every column has a text form in the file and a type in the warehouse. Press Next to read the rule that connects them.',
        cols: ['Column', 'In the extract', 'In the warehouse', 'The rule'],
        hl: 3,
        rows: [
          ['CUST_NO', '`000149`, text with zeros', '`customer_id`, INTEGER 149', 'cast to a number, on both sides of a join'],
          ['STORE', '`WEB ` padded to 4 characters', '`store_code`, `WEB`', 'trim'],
          ['ORD_TS', '`01.09.2025 00:00:00`, Berlin time, no offset', '`ordered_at`, converted to UTC: `2025-08-31 22:00:00`', 'day first, then convert with the timezone'],
          ['STATUS', '`A`, `S`, `O`, `R`', 'completed, cancelled, open, refunded', 'a map, and a reject for any other letter'],
          ['TOTAL', '`1.468,90`', '`total`, DECIMAL(10,2): 1468.90', 'drop the dot, the comma becomes a dot'],
          ['NOTE', '`"Hafer|Soja"`, in quotes, maybe a line break', '`note`, text, NULL when empty', 'a reader that knows quotes'],
          ['DEL, UPD_TS', '`J`, and the time of the last change', 'the order stays behind; the newest row of a repeated number wins', 'two decisions of the business']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are about **type**. A key, a padded code and a time all look like text, and each one needs one rule. Mission 2 puts every rule into one file that the owners sign.' },
          { upto: 6, say: 'A status, an amount and a note are about **meaning**. A letter needs a map, an amount needs the two marks in the right order, and a note needs a reader that understands quotes.' },
          { upto: 7, say: 'The last row is not a technical rule. `DEL = J` and the newest `UPD_TS` are **decisions** of the business. Somebody has to say that deleted orders stay behind, and the load has to write it down.' }
        ]
      }),

      B.term({
        id: 'm1-term-check', t: 1, src: 'rec', title: 'The control file rejects a cut export',
        say: 'Two nightly exports. The first one was cut off while it was written. Press Next to read what the check said about each.',
        lines: function () { return G.plain(X('check.run1')).concat(G.plain(X('check.run2'))); },
        after: 'The first export has **' + n(CK.rows_got) + '** complete rows of **' + n(CK.rows_want) + '**, a sum of **' + m(CK.sum_got) + '** against **' + m(CK.sum_want) + '**, and a last line with **' + CK.fields_got + '** of **' + CK.fields_want + '** fields. The check **rejected** it and the program ended with exit code **' + CK.exit + '**, so a scheduler sees a failure. Another reader would have read **' + n(CK.rows_got) + '** orders and called it a day. The second export is whole, and the check says `accepted` and exits with **' + CK.exit_ok + '**.',
        afterKind: 'tip',
        doneSay: 'The count that matters comes from the system that sent the file.'
      }),

      B.code({
        id: 'm1-code-check', t: 2, src: 'rec', title: 'migrate.py: the extract check', file: 'migrate.py', lang: 'python', code: MIG,
        steps: [
          { say: 'This is the function that said `rejected`. It is plain Python, with no DuckDB in it. Press Next.', lines: null },
          { say: 'The control file: the first line says how BrewDesk exported, and each other line is a file name and some `key=value` pairs, the **rows** and the **sum**.', lines: G.span(MIG, /control = \{\}/, /control\[name\] = dict/) },
          { say: 'Each file is decoded as **ISO-8859-1** and read with the `csv` module, which knows quotes. A row counts only when it has as many fields as the header, so a **cut line** is not a row.', lines: G.span(MIG, /raw = \(extract/, /full = \[r for r in body/) },
          { say: 'Three comparisons: the **rows**, the **header**, and the **sum**, added with `Decimal`, not a float. The money is read with the same rule as the mapping, and the check is still independent: it is one line of Python.', lines: G.span(MIG, /fields = \['rows/, /bad = bad or got != Decimal/) },
          { say: 'A cut last line is reported with its number of fields. The extract is accepted only when **no** file has a problem, and the return value becomes the exit code.', lines: G.span(MIG, /if len\(full\) != len\(body\)/, /return not problems/) }
        ],
        note: 'The check shares no parser with the load on purpose. If both used the CSV reader of DuckDB, a bug in that reader would hide itself.'
      }),

      B.term({
        id: 'm1-term-enc', t: 1, src: 'rec', title: 'Five ways to read the same two files: the encoding',
        say: 'I read `customers.dat` and `orders.dat` with the defaults of DuckDB, then with an option that looks like a fix, then with the right encoding. Press Next.',
        lines: function () { return G.plain(trapPart(/^file:/, /^trap: split on the pipe/)); },
        after: 'The defaults **stop**: `Invalid unicode`, on line ' + /Line: (\d+)/.exec(T.default_error['customers.dat'])[1] + ' of customers.dat and line ' + /Line: (\d+)/.exec(T.default_error['orders.dat'])[1] + ' of orders.dat. That is the good kind of failure. **ignore_errors** looks like the fix and is the worst: `count(*)` on the file says **' + n(IGO.on_file) + '**, and the table made from it has **' + n(IGO.table) + '**. **' + n(IGO.gone) + '** orders are gone and nothing said so. For the customers it is **' + IGC.gone + ' of ' + IGC.on_file + '**. Only `encoding=\'latin-1\'` reads all **' + n(T.latin1['orders.dat']) + '** and all **' + T.latin1['customers.dat'] + '**. The last line says that **' + T.split_lines.bad + ' of ' + n(T.split_lines.of) + '** lines have the wrong number of fields when you split on the pipe: a note with a pipe in it, or a line break inside quotes. A `split(\'|\')` is not a CSV reader.',
        afterKind: 'tip',
        doneSay: 'An option that turns an error into a smaller table is not a fix.'
      }),

      B.bug({
        id: 'm1-bug-ignore', t: 1, q: 'A load must not stop on a strange byte. Click the line that makes it lose orders without a word.',
        file: 'land_orders.sql', lang: 'sql',
        code: 'CREATE TABLE land_orders AS\nSELECT * FROM read_csv(\'orders.dat\', delim=\'|\', header=true,\n                       all_varchar=true, ignore_errors=true);\n',
        bad: [3],
        hint: 'Which option keeps the load going when a row cannot be read?',
        why: '`ignore_errors` skips every row that does not decode, and says nothing. `count(*)` on the file reads **' + n(IGO.on_file) + '**, because it never decodes the text. The table made from the same file has **' + n(IGO.table) + '**: **' + IGO.gone + ' orders are gone**. With the defaults the load stops with `Invalid unicode`. With `encoding=\'latin-1\'` all **' + n(T.latin1['orders.dat']) + '** rows read. Compare the table with the control file, and do not use an option that turns an error into a smaller table.',
        fix: 'CREATE TABLE land_orders AS\nSELECT * FROM read_csv(\'orders.dat\', delim=\'|\', header=true,\n                       all_varchar=true, encoding=\'latin-1\');\n-- then compare count(*) with rows= in control.txt\n',
        cheer: 'An error you can see costs less than a row you cannot.'
      }),

      B.widget({ id: 'm1-lab-read', kind: 'readlab', t: 1, src: 'rec', title: 'Lab: read it with the defaults, or read it right' }),

      B.term({
        id: 'm1-term-dates', t: 1, src: 'rec', title: 'Day and month, a date that means nothing, and the decimal comma',
        say: 'The next block is about the values of the columns. Dates first, then money. Press Next.',
        lines: function () { return G.plain(trapPart(/^trap: day and month/, /^trap: the decimal comma/)); },
        after: '**' + n(T.day_le_12.n) + '** of **' + n(T.day_le_12.of) + '** order times have a day of 12 or less, so they can be read as a date in **both** orders. With the month first, `strptime` stops at `13.09.2025`, which is loud, but reads `01.09.2025` as **9 January** with no error. `try_strptime` makes the other **' + n(T.try_strptime_null) + '** NULL, and **' + n(T.day_le_12.swapped) + '** of the rest are the wrong date. **' + T.sentinel.n + '** customers have `00.00.0000`, which is not a date: it is how BrewDesk says "unknown". A thousands separator breaks the usual `replace(\',\', \'.\')`: **' + T.decimal.nulls + '** totals become NULL. Removing the comma instead gives a wrong number for **every** total.',
        afterKind: 'tip',
        doneSay: 'A wrong date is a number that you will trust.'
      }),

      B.bug({
        id: 'm1-bug-date', t: 1, q: 'The load types the order time of BrewDesk. Click the line that reads most of the dates wrongly.',
        file: 'orders_typed.sql', lang: 'sql',
        code: 'CREATE TABLE orders_typed AS\nSELECT TRY_CAST(ORD_NO AS INTEGER) AS order_id,\n       try_strptime(ORD_TS, \'%m.%d.%Y %H:%M:%S\') AS local_ts\nFROM land_orders;\n',
        bad: [3],
        hint: 'BrewDesk writes 01.09.2025. Which part is the day?',
        why: '`%m.%d.%Y` reads the **month** first. BrewDesk writes the **day** first. Of **' + n(T.day_le_12.of) + '** order times, **' + n(T.try_strptime_null) + '** became NULL because the day is above 12, and of the **' + n(T.day_le_12.n) + '** that read, **' + n(T.day_le_12.swapped) + '** are another date. Only **' + (T.day_le_12.n - T.day_le_12.swapped) + '** are right, because the day equals the month. `try_` hides the first problem, and nothing shows the second.',
        fix: 'CREATE TABLE orders_typed AS\nSELECT TRY_CAST(ORD_NO AS INTEGER) AS order_id,\n       try_strptime(ORD_TS, \'%d.%m.%Y %H:%M:%S\') AS local_ts\nFROM land_orders;\n',
        cheer: 'Ask the owner for the format, and put it in writing.'
      }),

      B.quiz({
        id: 'm1-q-money', t: 1,
        q: 'A total is written `1.468,90`. Which expression reads it as 1468.90?',
        opts: [
          { t: 'replace(replace(TOTAL, \'.\', \'\'), \',\', \'.\')', fb: '' },
          { t: 'replace(TOTAL, \',\', \'.\')', fb: 'It makes `1.468.90`, which is not a number. With `TRY_CAST` that is NULL, for **' + T.decimal.nulls + '** of **' + n(T.decimal.of) + '** totals.' },
          { t: 'replace(TOTAL, \',\', \'\')', fb: 'It reads `12,50` as **' + T.decimal.cents_reads + '** and `' + T.decimal.example + '` as **' + T.decimal.example_reads + '**. All **' + n(T.decimal.wrong) + '** totals are off, and nothing fails.' },
          { t: 'CAST(TOTAL AS DECIMAL(10,2))', fb: 'DuckDB does not know the decimal comma. `CAST(\'135,30\' AS DECIMAL(10,2))` raises a conversion error, and `TRY_CAST` gives NULL.' }
        ],
        ok: 0, why: 'Drop the **dot** first, then turn the **comma** into a dot. The same expression reads every money column of the extract: totals, credit limits and prices. It is the only one of the four that reads `135,30` **and** `1.468,90`.'
      }),

      B.term({
        id: 'm1-term-pad', t: 1, src: 'rec', title: 'Padding, a key written two ways, and an empty email',
        say: 'Three more quiet ones. Each one gives a number that looks fine. Press Next.',
        lines: function () { return G.plain(trapPart(/^trap: padding/, /^trap: empty is not NULL/)); },
        after: '`STORE = \'WEB\'` finds **' + T.padding.raw + '** orders because the value is `WEB ` with a blank, and `trim(STORE)` finds **' + n(T.padding.trimmed) + '**. A customer number is `000149` in one file and `149` in **' + (T.key_text.numbers - T.key_text.text) + '** order rows, so a join on the text finds **' + n(T.key_text.text) + '** orders where numbers find **' + n(T.key_text.numbers) + '**. And DuckDB turns an empty field into NULL, so `count(EMAIL)` says **' + T.empty.count_email + '**: the **' + T.empty.blank + '** blank emails are not counted, and the **' + T.empty.na + '** with the text `N/A` are. The true count is **' + T.empty.true + '**.',
        afterKind: 'tip',
        doneSay: 'A number that looks fine is the dangerous kind.'
      }),

      B.quiz({
        id: 'm1-q-empty', t: 1,
        q: '`count(EMAIL)` says **' + T.empty.count_email + '** customers have an email, and finance says **' + T.empty.true + '**. What explains the gap?',
        opts: [
          { t: 'The ' + T.empty.na + ' customers with the text `N/A` are counted as having an email, and the ' + T.empty.blank + ' empty ones are not', fb: '' },
          { t: 'DuckDB counts NULL values', fb: '`count(column)` skips NULL. The empty fields became NULL, which is why **' + T.empty.blank + '** customers are missing from the count.' },
          { t: 'Twelve customers are in the file twice', fb: 'The customers file has **' + n(LO.customers.read) + '** rows for **' + n(LO.customers.loaded) + '** different customers.' },
          { t: 'Finance forgot twelve customers', fb: 'After the mapping decides what means no email, the files and the table both say **' + T.empty.true + '**.' }
        ],
        ok: 0, why: 'There are two kinds of "no email" in the file: an **empty** field and the text **N/A**. The reader sees one of them. A rule in the mapping, `trim(EMAIL) IN (\'\', \'N/A\')`, says that both mean NULL, and then **' + T.empty.true + '** customers have an address.'
      }),

      B.term({
        id: 'm1-term-hour', t: 2, src: 'rec', title: 'The hour that happened twice',
        say: 'On 26 October 2025 the clocks in Berlin went back from 03:00 to 02:00, so the local hour from 02:00 to 03:00 happened **twice**. BrewDesk wrote local time with no offset. Press Next.',
        lines: function () { return G.plain(trapPart(/^trap: two libraries/, /^trap: the hour in the extract/)); },
        after: 'The local time `02:30:00` is `00:30:00` UTC in summer time and `01:30:00` UTC in winter time. **DuckDB** takes the second: `' + T.two_libraries.duckdb + '`. **Python** with `fold=0` takes the first: `' + T.two_libraries.fold0 + '`. Six orders have a time in that hour, and each tool gets **' + T.hour.duckdb_wrong + '** of them one hour wrong, **not the same three**. Nothing in the text says which pass an order belongs to.',
        afterKind: 'tip',
        doneSay: 'Two good libraries can give two different answers.'
      }),

      B.rows({
        id: 'm1-rows-hour', t: 2, src: 'rec', title: 'Six orders, two libraries, one right answer',
        steps: [
          {
            say: 'The yellow cells are the wrong ones. Orders **' + HOURS[0][0] + '** to **' + HOURS[2][0] + '** were written **before** the clocks went back: DuckDB puts them one hour late. Orders **' + HOURS[3][0] + '** to **' + HOURS[5][0] + '** were written **after**: Python with `fold=0` puts them one hour early.',
            tabs: [{
              layer: 'RECORDED', name: 'The six orders of the repeated hour (UTC)', c: 'raw',
              cols: ['Order', 'Local time', 'DuckDB says', 'Python fold=0 says', 'BrewDesk wrote'],
              rows: HOURS.map(function (r) { return [String(r[0]), r[1], r[2], r[3], r[4]]; }),
              chg: chg, trk: -1
            }],
            notes: ['"BrewDesk wrote" comes from the answer key of the generator. A real project gets it from a source that stores UTC, or from a person who knows.']
          },
          {
            say: 'One signal in the data: **order numbers only go up**. Inside the repeated hour, an order with a local time **earlier** than an order before it was written after the clocks went back. After that order, every order is in winter time, UTC+1. All six come out right.',
            tabs: [{
              layer: 'RULE', name: 'Order numbers say which pass an order is in', c: 'stg',
              cols: ['Order', 'Local time', 'Earlier than a time before it?', 'Pass', 'UTC offset', 'UTC'],
              rows: HOUR.map(function (r) { return [String(r.no), r.local, r.earlier ? 'yes, the clocks went back' : 'no', r.second ? 'second' : 'first', r.second ? '+1 hour' : '+2 hours', r.utc]; }),
              chg: HOUR.map(function (r, i) { return [i, 5]; }), trk: -1
            }],
            notes: ['The UTC column is the local time minus the offset. It matches the column "BrewDesk wrote" on all **' + HOUR.length + '** orders. The rule is an `OVER (ORDER BY order_no)` window in the SQL of the load.']
          }
        ]
      }),

      B.bug({
        id: 'm1-bug-tz', t: 2, q: 'The load converts every order from Berlin time to UTC with one expression. Click the line that is wrong for six orders.',
        file: 'orders_utc.sql', lang: 'sql',
        code: 'SELECT order_id,\n       (local_ts AT TIME ZONE \'Europe/Berlin\') AT TIME ZONE \'UTC\' AS ordered_at\nFROM orders_typed;\n',
        bad: [2],
        hint: 'What does the database do with a local time that happened twice?',
        why: 'For almost every order the expression is right. In the hour of **26 October 2025** it takes the **second** pass for all six orders, so **' + T.hour.duckdb_wrong + '** of them are one hour late. The fix is not a better library: **' + T.hour.python_wrong + '** are wrong with Python `fold=0` too. The fix is a rule that uses what the data knows, here the order number, written in the mapping, and a check that counts the orders in that hour.',
        fix: 'SELECT order_id,\n       CASE WHEN local_ts >= TIMESTAMP \'2025-10-26 02:00:00\' AND local_ts < TIMESTAMP \'2025-10-26 03:00:00\'\n            THEN local_ts - CASE WHEN second_pass THEN INTERVAL 1 HOUR ELSE INTERVAL 2 HOUR END\n            ELSE (local_ts AT TIME ZONE \'Europe/Berlin\') AT TIME ZONE \'UTC\' END AS ordered_at\nFROM orders_typed;\n',
        cheer: 'Test the night that the clocks change.'
      }),

      B.order({
        id: 'm1-ord', t: 1, q: 'Put the first steps of a migration in order.',
        items: ['Get the extract and its control file from the owner of the old system', 'Compare each file with the control file: rows, header and sum', 'Land every field as text, with the encoding that the owner names', 'Type the text with the rules of the mapping, and flag what cannot be read', 'Count what was flagged, and show the count to the owner of the old system'],
        why: 'Each step relies on the one before. A count of rows read means little from a file that was not compared with its control file, and you cannot flag what cannot be read before you know the encoding. The last step closes the loop: the owner of the old system knows its data best, and **' + LG.defects + '** planted problems are a long list to find alone.'
      }),

      B.decide({
        id: 'm1-dec', t: 1, src: 'docs', title: 'Decision: 17 customers have a created date of 00.00.0000',
        scenario: 'The control file matches and every file is complete. For **' + T.sentinel.n + '** customers BrewDesk wrote `00.00.0000` where nobody typed a date, and `strptime` raises on it. The warehouse column `created_on` is a DATE that analysts use to count new customers per month.',
        opts: [
          { t: 'Load NULL, write the rule in the mapping (`null_if`), and tell the owner how many', d: 'The customers are kept, the unknown stays unknown, and the rule is in the file that everybody signs.', lose: 'A reader who forgets that NULL means "no date" counts these customers in no month.' },
          { t: 'Reject the 17 customers', d: 'Nothing wrong gets in.', lose: 'Their orders have no customer any more, and the ledger fills with valid orders that say "unknown customer".' },
          { t: 'Replace the date with the first day of BrewDesk', d: 'The column has no NULL.', lose: 'A guess that looks like data. A chart of new customers per month grows a peak on that day.' },
          { t: 'Reject the whole file until BrewDesk fixes it', d: 'The owner fixes the source.', lose: 'The old system goes away soon, and a sentinel is not a defect of that file. It is the way that BrewDesk says "unknown".' }
        ],
        pick: 0,
        why: 'The sentinel is **how BrewDesk says unknown**. In the load **' + TG.null_created + '** customers got a NULL `created_on`, and the rest have a date. The row itself is fine, so the ledger rejects nothing. The decision is written in the mapping, where a reader can find it, and the owner knows the count. The choice is a design judgement from documentation. The numbers show what each option does to the rows.',
        when: 'When the sentinel can be a real value somewhere else, for example `1900-01-01` as a birthday, ask the owner before you decide.'
      }),

      B.qa({
        id: 'qa-extract-check', t: 1, tag: 'Migration', secs: 75,
        q: 'How do you know that an extract from a legacy system is complete before you load it?',
        pts: ['A control file from the source', 'Rows, header and a sum of an amount', 'Check with code that is not the loader', 'One mismatch rejects everything'],
        short: 'I do not trust the file, I ask the source for a **control file**: the number of rows of each file and one **sum**, for example the sum of the order totals. A check compares each file with it: the **rows**, the **header** and the **sum**, in plain Python with `Decimal`, so it shares no parser with the load. In my run the first export had **' + n(CK.rows_got) + '** complete rows of **' + n(CK.rows_want) + '**, a sum of **' + m(CK.sum_got) + '** against **' + m(CK.sum_want) + '**, and a last line with **' + CK.fields_got + '** of **' + CK.fields_want + '** fields. The check **rejected the whole extract** and exited with code **' + CK.exit + '**. A loader would have read ' + n(CK.rows_got) + ' rows without an error. One mismatch rejects everything: a part of an extract is not an extract.',
        fu: [['What if the source cannot write a control file?', 'Count on the source side with a query, and write down the number with the time. The count and the file then come from two places.'], ['What about a header that changes?', 'The same check catches it. In my recording an extra column made the check say "header differs", and nothing loaded.']],
        trap: 'Counting rows after loading and calling that a check.',
        real: 'Describe an extract that arrived incomplete, and how you found out.'
      }),

      B.qa({
        id: 'qa-silent-loss', t: 1, tag: 'Migration', secs: 75,
        q: 'In which ways can a file load lose rows without an error?',
        pts: ['An option that skips bad rows', 'A split that breaks on quotes', 'A join on a key written two ways', 'A NULL from a failed cast'],
        short: 'I counted four in one extract. An option such as `ignore_errors` skips every row that does not decode: `count(*)` on the file said **' + n(IGO.on_file) + '**, the table had **' + n(IGO.table) + '**, and **' + IGO.gone + '** orders were gone. A split on the pipe breaks on a note with a pipe or a line break in quotes: **' + T.split_lines.bad + '** of **' + n(T.split_lines.of) + '** lines. A join on a key that is text in one place and a number in another drops rows: **' + n(T.key_text.text) + '** orders found a customer as text and **' + n(T.key_text.numbers) + '** as numbers. A `TRY_CAST` turns what it cannot read into NULL: **' + T.decimal.nulls + '** totals with a thousands separator. What helps is a **count at every step** against the step before, and a **ledger** that gives each source row one place.',
        fu: [['Is TRY_CAST bad?', 'No. It lets you flag a value without stopping a load of a million rows. The mistake is to throw the flag away: keep a column that says the value could not be read, and count it.'], ['Where do you count?', 'The file against the control file, the landed table against the file, and every step against the step before it.']],
        trap: 'Saying that you use try and catch.',
        real: 'Describe a load that lost rows, and how you found out.'
      }),

      B.qa({
        id: 'qa-text-types', t: 2, tag: 'Migration', secs: 75,
        q: 'How do you handle text from an old system: padding, quotes, decimal commas and empty values?',
        pts: ['One rule for each, in the mapping', 'Trim, and cast keys to numbers', 'A reader that knows quotes', 'Decide what means no value'],
        short: 'One rule for each, written in the **mapping** and not in one query. **Padding**: `trim`, because `STORE = \'WEB\'` found **' + T.padding.raw + '** orders and `trim(STORE)` found **' + n(T.padding.trimmed) + '**. **Quotes**: a CSV reader, for a note with a pipe or a line break in it. **Decimal comma**: drop the dot, then the comma becomes a dot, one expression for every money column. Removing only the comma read `12,50` as **' + T.decimal.cents_reads + '**. **Empty**: decide what means no value. DuckDB makes an empty field NULL, so `count(EMAIL)` said **' + T.empty.count_email + '**, and **' + T.empty.true + '** customers have one, because `N/A` is also no email. **Keys**: cast both sides to a number, because the text join lost **' + (T.key_text.numbers - T.key_text.text) + '** orders.',
        fu: [['Why in the mapping and not in the query?', 'Because the owners sign the mapping. A rule that lives in one query is a rule that nobody reviewed.'], ['Do you trim everything?', 'Yes for codes and names. For free text such as a note I trim the ends and keep what is inside.']],
        trap: 'Fixing each file with its own script.',
        real: 'Describe a field that you had to decode from an old system.'
      }),

      B.qa({
        id: 'qa-dates-tz', t: 2, tag: 'Migration', secs: 75,
        q: 'The old system writes local time with no offset. How do you load it into a warehouse that stores UTC?',
        pts: ['Ask for the timezone and the format, in writing', 'Parse with a format, never a guess', 'Convert with a timezone database', 'Test the night the clocks change'],
        short: 'First I ask the owner for the **timezone** and the **format**, in writing. BrewDesk wrote day first: read month first, `01.09.2025` is 9 January with no error, and **' + n(T.day_le_12.swapped) + '** of **' + n(T.day_le_12.n) + '** readable times were another date. Then I convert with a timezone database, `AT TIME ZONE \'Europe/Berlin\'`, and store **UTC**. Then I test the night that the clocks go back. `02:30` on 26 October happened twice, and **' + T.hour.orders + '** orders had a time in that hour. DuckDB took the second pass for all six and Python with `fold=0` took the first, and each got **' + T.hour.duckdb_wrong + '** wrong. Order numbers go up with time, so a time earlier than one before it starts the second pass, and all **' + T.hour.orders + '** came out right.',
        fu: [['Why not store local time?', 'It cannot be compared across zones, and the hour that happens twice cannot be told apart. Keep UTC, and convert at the edge, in the report.'], ['What if there is no counter like an order number?', 'Ask the source for an offset or a sequence. Without one the hour cannot be recovered, and you should say so.']],
        trap: 'Adding a fixed number of hours.',
        real: 'Describe a time or timezone bug in a load.'
      }),

      B.recap({
        id: 'm1-recap', n: 1, badge: 'Extract Reader', color: '#FDE68A',
        pts: [
          'An extract proves itself with a **control file**: rows, header and a sum, checked by code that is not the loader. A cut export had **' + n(CK.rows_got) + '** of **' + n(CK.rows_want) + '** rows and was rejected with exit code **' + CK.exit + '**.',
          '**ignore_errors** turned **' + n(IGO.on_file) + '** rows into **' + n(IGO.table) + '** with no message. Say the **encoding**, and compare counts with the control file.',
          'Day and month, a decimal comma, padding, a key as text and an empty field each give a number that looks fine. Each one needs **one rule in the mapping**.',
          'Local time is not UTC. The hour that happened twice had **' + T.hour.orders + '** orders, and two libraries each got **' + T.hour.duckdb_wrong + '** wrong.',
          'A sentinel such as `00.00.0000` is **how the old system says unknown**. Load it as NULL, and write the rule down.'
        ],
        lines: [
          'I can prove that an extract is whole.',
          'I can name the reads that stop, and the reads that keep going wrong.',
          'I can explain why order numbers settled the hour that happened twice.'
        ]
      })
    ]
  });
})();
