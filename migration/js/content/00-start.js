/* Mission 0: pick a path, see the whole picture, and learn what the tags mean. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var C = G.counts, X = G.text, n = G.n, m = G.money;
  var LG = C('legacy'), LO = C('load'), RC = C('reconcile'), MX = C('matrix').summary, CU = C('cutover'), TG = C('target'), EX = C('extract');
  G.expect(LG.defects === 256 && LG.kinds === 15 && LG.customers === 300 && LG.orders_rows === 3011 && LG.lines === 8125 && LG.changes === 305, 'BrewDesk has 300 customers, 3,011 order rows, 8,125 lines and 305 changes, and 256 planted problems of 15 kinds');
  G.expect(LO.orders.loaded === 2924 && LO.orders.read === 3011 && LO.order_lines.loaded === 7887 && LO.customers.loaded === 300 && LO.orders.accounted === 'yes', 'the load puts 2,924 orders, 7,887 lines and 300 customers in the warehouse, and the ledger accounts for every row');
  G.expect(MX.counts === 2 && MX.totals === 7 && MX.groups === 7 && MX['hashes reusing the mapping'] === 3 && MX['hashes from the files'] === 9, 'of nine faults the counts see 2, the totals 7, the groups 7, the hash that reuses the mapping 3 and the hash from the files 9');
  G.expect(CU.rows === 305 && CU.events === 293 && CU.out_of_order === 150 && CU.final.differences === 0 && CU.naive.differences === 16 && CU.dual[0] === 6 && CU.dual[1] === 7, 'the change feed has 305 rows for 293 events, 150 arrive out of order, the naive apply ends with 16 differences, and the dual run differs on 6 of 7 days by the UTC day');

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 6,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.flow({
        id: 'm0-map', t: 1, src: 'rec', title: 'An extract, a load, four checks and a cutover', g: 'map', legend: true,
        steps: [
          { say: 'Brewline bought Kaffeehaus Nord, nine cafes and a web shop. Its order system, BrewDesk, is switched off in a few weeks, and its history must reach the Brewline warehouse. A migration is not a copy: it is a load, a proof, and a switch. This picture is the whole course. Press Next.', focus: ['brew', 'ext', 'load', 'wh', 'chk', 'cdc', 'cat', 'cut'], cap: 'Extract, load, prove, catch up, cut over.' },
          { say: 'Step 1. BrewDesk writes a nightly **extract**: **' + n(LG.customers) + '** customers, **' + n(LG.orders_rows) + '** order rows and **' + n(LG.lines) + '** lines, in pipe-delimited text. I built it from fixed rules and planted **' + LG.defects + '** problems of **' + LG.kinds + '** kinds, so I know every one. Mission 1.', on: ['e1'], focus: ['brew', 'ext'], tags: ['tg_defects'], cap: 'Read the old system as it is, not as you expect it.' },
          { say: 'Step 2. A **signed mapping** turns the text into typed rows, batch by batch. A **ledger** gives every source row one place: **' + n(LO.orders.loaded) + '** of **' + n(LO.orders.read) + '** orders loaded, the rest repeated, left behind on purpose, or rejected with a reason. Mission 2.', on: ['e2', 'e3'], focus: ['ext', 'load', 'wh'], tags: ['tg_ledger'], cap: 'A load that rows cannot slip out of.' },
          { say: 'Step 3. **Reconciliation** compares the files with the tables. I loaded the warehouse with **nine faults** on purpose: counts saw **' + MX.counts + '**, totals **' + MX.totals + '**, groups **' + MX.groups + '**, and a hash of every row from the files saw **' + MX['hashes from the files'] + '**. Mission 3.', on: ['e4'], focus: ['wh', 'chk'], tags: ['tg_matrix'], cap: 'Proof is a check that can fail.' },
          { say: 'Step 4. BrewDesk keeps taking orders. Its change feed has **' + CU.rows + '** rows for **' + CU.events + '** events, and **' + CU.out_of_order + '** rows arrive after a row with a higher sequence number. A catch-up job applies them in rounds, and then you **cut over**. Mission 4.', on: ['e5', 'e6', 'e7', 'e8'], focus: ['brew', 'cdc', 'cat', 'wh', 'cut'], tags: ['tg_order'], cap: 'Late, repeated, reversed. The table must still be right.' },
          { say: 'Step 5. After the cutover, the load has to run again without help: a restart, a column that appears, a tool to buy, a bill to estimate. Mission 5. Mission 6 is the interview round.', focus: ['wh', 'cut', 'chk'], tags: ['tg_ops'], cap: 'A migration ends when nobody has to think about it.' }
        ]
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'Migration questions start with files and counts, and turn into questions about proof. Press Next to read what is expected at each level.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Extract', 'Read a file with the right delimiter and encoding.', 'Reject an extract that does not match its control file, and say why.'],
          ['Types', 'Convert dates, amounts and codes.', 'Write the rules once, in a mapping that the owners sign.'],
          ['Load', 'Count the rows before and after, and keep the rejected ones.', 'Make a rerun safe, and show where every source row went.'],
          ['Reconcile', 'Compare row counts and a sum.', 'Say what each check cannot see, and test the checks with faults.'],
          ['Changes', 'Know that the source keeps changing.', 'Apply a change feed that arrives late, twice and out of order.'],
          ['Cutover', 'Follow a cutover checklist.', 'Plan the freeze, the dual run and the way back.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are what a first migration is about. A junior does them well. A senior does them and writes the decisions down where the other teams can sign them.' },
          { upto: 6, say: 'Reconciliation, changes and cutover are where seniors spend their time, and where the interview questions get hard.' }
        ]
      }),

      B.talk({
        id: 'm0-how', t: 1, src: 'rec', title: 'How this course works',
        say: 'Five quick things before we start. Press Next for each.',
        items: [
          ['SEE, TRY, SAY', 'Every mission watches something work (**SEE**), makes you practise it (**TRY**), then asks the interview question out loud (**SAY**). Orange blocks in a diagram are data moving.', 'Watch first, practise second, say it third.'],
          ['Junior, Senior, Extra', 'A small tag on a screen tells you who it is for. No tag means everybody. **Senior** and **Extra** screens appear only on the wider paths.', 'The tag tells you whether a screen is on your path.'],
          ['Two kinds of screen', 'A **Recorded** tag means that I ran it and wrote down what it printed. A **From documentation** tag means that I read it and did not run it.', 'Recorded means run. From documentation means read.'],
          ['What ran', 'Real **DuckDB ' + M('duckdb') + '** in **Python ' + M('python') + '**, with **PyYAML ' + M('pyyaml') + '** and **tzdata ' + M('tzdata') + '**. The load, the checks and the catch-up on the screens ran as they are. Nothing is timed.', 'The setup is on the last screen of this mission.'],
          ['The data', 'BrewDesk, the order system of Kaffeehaus Nord: **' + n(LG.customers) + '** customers, **' + n(LG.orders_rows) + '** order rows and **' + n(LG.lines) + '** lines for three months, **9** cafes and a web shop. It is built from fixed rules with no random numbers.', 'Small enough to read, and every problem is known.']
        ],
        cols: 1
      }),

      B.term({
        id: 'm0-legacy', t: 1, src: 'rec', title: 'The old system that I broke on purpose',
        say: 'I ran `legacy.py`. It writes the BrewDesk files in the way that an old system does, plants problems of ' + LG.kinds + ' kinds, and keeps an **answer key** that says which rows it broke. Press Next to read the output.',
        lines: function () { return G.plain(X('legacy.run')); },
        after: 'The files hold **' + n(LG.orders_rows) + '** order rows for **' + n(LG.orders_rows - LG.planted.dup_exact - LG.planted.dup_conflict) + '** different orders, because BrewDesk wrote **' + (LG.planted.dup_exact + LG.planted.dup_conflict) + '** of them twice. **' + LG.planted.deleted + '** orders carry a deleted flag. The **' + LG.defects + '** problems are not all errors in the data. Some are decisions of the business, such as a deleted flag, and some are text that cannot be read. The answer key is why every check in this course can say how many problems it found, and how many it missed.',
        afterKind: 'tip',
        doneSay: 'A check that you cannot score is a check that you cannot trust.'
      }),

      B.cmp({
        id: 'm0-ran', t: 2, src: 'rec', title: 'What I ran, and what I did not',
        say: 'This is the exact setup behind every recorded screen. Press Next to read it.',
        cols: ['Part', 'What it was', 'Status'],
        hl: 1,
        rows: [
          ['The old system', 'Three data files, a control file and a change feed, written by `legacy.py` from fixed rules', 'Run'],
          ['The warehouse', 'DuckDB ' + M('duckdb') + ', inside a Python program, with no server', 'Run'],
          ['The load', 'A signed mapping in YAML, read by `migrate.py`, which writes the SQL and runs it in batches', 'Run'],
          ['The checks', 'An independent reader of the files in plain Python, and SQL on the tables', 'Run'],
          ['The catch-up', 'Rounds of a MERGE with a table of watermarks', 'Run'],
          ['AWS DMS, Azure Database Migration Service, Datastream, Fivetran, Airbyte, Qlik Replicate, GoldenGate, Debezium', 'They need accounts, a source database or a service', 'Not run'],
          ['A real legacy database, a network between sites, a terabyte', 'The recording is small on purpose', 'Not run']
        ],
        steps: [
          { upto: 5, say: 'The first five rows ran. They are everything that you need to see a load, a ledger, a check that finds a fault and a check that does not, and a change feed applied in the wrong and in the right way.' },
          { upto: 7, say: 'The last two rows did not run. What I say about the tools comes from documentation, and the README lists what to check again on your own platform.' }
        ]
      })
    ]
  });
})();
