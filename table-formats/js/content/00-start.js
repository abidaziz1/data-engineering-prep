/* Mission 0: pick a path, see the whole picture, and learn what the tags mean.
   The numbers on the screens come from js/real.js: what the programs of verify/project printed on the made-up Brewline orders.
   The layout of an answer in "How to answer a table format question" is a way of working, from documentation and experience, and it did not run. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var C = G.counts, X = G.text, n = G.n;
  var SH = C('shop'), IT = C('ice_tour'), DT = C('delta_tour'), PL = C('plain');
  var TV = X('tool.versions').split('\n');

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 7,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.flow({
        id: 'm0-map', t: 1, src: 'rec', title: 'A folder of files, a table format, and an engine', g: 'map', legend: true,
        steps: [
          { say: 'Brewline keeps its orders as Parquet files in a folder. A folder is not a table: nothing says which files belong to it, and two jobs can change it at the same moment. A **table format** is a small layer of metadata that says it. This picture is the whole course. Press Next.', focus: ['eng', 'cat', 'met', 'dat', 'sto'], cap: 'Files, plus a layer that says which files count.' },
          { say: 'Step 1. An **engine** does the work: Spark, Trino, Flink or DuckDB runs the query or the job. In a plain folder the engine lists the files and trusts what it finds. With a table format it asks the table first.', on: ['e1'], focus: ['eng', 'cat'], cap: 'The engine asks the table, not the folder.' },
          { say: 'Step 2. The **catalog** knows where each table is. For Iceberg it holds one pointer to the current metadata file (mission 2 opens it). A Delta Lake table can also be read by its folder path alone, because its log sits inside the folder (mission 3).', on: ['e2'], focus: ['cat', 'met'], cap: 'One pointer, or one folder.' },
          { say: 'Step 3. The **table metadata** is the format. In Iceberg it is a chain of metadata files, manifest lists and manifests. In Delta Lake it is a log of numbered JSON files. Both list the data files that belong to the table, with a row count and the smallest and largest value of each column.', on: ['e3'], focus: ['met', 'dat'], tags: ['tg_fmt'], cap: 'The list of files is the table.' },
          { say: 'Step 4. The **data files** are Parquet in both formats, in a folder or in a bucket. In the recording three days of orders are **' + IT.data_files + '** files in an Iceberg table and **' + DT.data_files + '** in a Delta table, and DuckDB can read them as plain Parquet.', on: ['e4'], focus: ['dat', 'sto'], tags: ['tg_pq'], cap: 'The rows never move into the format.' },
          { say: 'Step 5. The engine reads and writes the data files itself. The format decides **which files count**. A writer puts its files in the folder first, and only then does a **commit** change the metadata: one pointer in Iceberg, one new log file in Delta Lake. Until the commit, no reader sees the new files.', on: ['e5'], focus: ['eng', 'dat'], tags: ['tg_commit'], cap: 'Files first, commit second.' }
        ]
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'A table format question starts with the basics and ends with a trade-off. Press Next to read what is expected at each level.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Why a table format', 'Explain why a folder of Parquet files is not a table: no all-or-nothing write, no history, no schema.', 'Say what breaks first in a folder with many writers and many files, and what the format gives back.'],
          ['The files', 'Name the files that Iceberg and Delta Lake write and say what each one holds.', 'Walk a query from the catalog to a data file, and say where the statistics are used.'],
          ['Changing rows', 'Explain that a delete writes a new file and commits, and that the old file stays.', 'Compare copy on write with merge on read, and say what a merge does with a source that matches a row twice.'],
          ['Schema and partitions', 'Add a column. Know that a rename must not break the old files.', 'Explain column ids, partition evolution, and what a change of type needs.'],
          ['Keeping it healthy', 'Know that many small files are slow and that compaction fixes it.', 'Plan compaction, expiry and cleanup, and say what each does to time travel and to storage.'],
          ['Two writers', 'Know that a commit can be refused.', 'Explain optimistic concurrency, when a retry is safe, and what the loser leaves behind.'],
          ['Choosing', 'Name the main difference between Iceberg and Delta Lake.', 'Choose for a given platform, engines and catalog, and say what to check first.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are the base of every table format answer. A junior does them well. A senior does them with a file in mind, and can say which file changes.' },
          { upto: 7, say: 'The last four rows are where the hour goes in a senior round: schema changes, maintenance, conflicts and the choice. Each one has a number in the recording, and you will say those numbers aloud.' }
        ]
      }),

      B.talk({
        id: 'm0-how', t: 1, src: 'rec', title: 'How this course works',
        say: 'Five quick things before we start. Press Next for each.',
        items: [
          ['SEE, TRY, SAY', 'Every mission shows something running (**SEE**), makes you practise it (**TRY**), then asks the interview question out loud (**SAY**). Orange blocks in a diagram are data moving.', 'Watch first, practise second, say it third.'],
          ['Junior, Senior, Extra', 'A small tag on a screen tells you who it is for. No tag means everybody. **Senior** and **Extra** screens appear only on the wider paths.', 'The tag tells you whether a screen is on your path.'],
          ['Two kinds of screen', 'A **Recorded** tag means that I ran it and wrote down what it printed. A **From documentation** tag means that I read it and did not run it.', 'Recorded means run. From documentation means read.'],
          ['What ran', 'Real **PyIceberg ' + M('pyiceberg') + '** and **delta-rs ' + M('deltalake') + '** (the `deltalake` package) in **Python ' + M('python') + '**, with **DuckDB ' + M('duckdb') + '** and plain Python reading the files back. All on one computer, in a local folder.', 'The setup is on the last screens of this mission.'],
          ['The data', 'Made-up Brewline orders: **' + SH.orders + '** orders in **' + SH.days + '** days, **' + SH.per_day + '** a day, from **' + SH.stores + '** stores and **' + SH.customers + '** customers. The rules are fixed and use no random numbers, so every run writes the same rows.', 'Small enough to read, and nothing in it is a customer.']
        ],
        cols: 1
      }),

      B.rows({
        id: 'm0-rows-orders', t: 1, src: 'rec', title: 'The orders that every program writes',
        steps: [
          {
            say: 'Each row is one order. These are the first six orders of day 1, as `shop.py` makes them. The customer, the store and the time follow fixed rules, so the table is the same on every run.',
            tabs: [{
              layer: 'RECORDED', name: 'The first six orders of 2026-03-01', c: 'raw',
              cols: G.table('shop.head').cols,
              rows: G.table('shop.head').rows,
              chg: [], trk: -1
            }],
            notes: ['A real order table has more columns. These six are enough: `' + SH.columns.join('`, `') + '`. The totals are in cents.']
          },
          {
            say: 'In the first missions each day is one Parquet file with **' + SH.per_day + '** orders. The first three days hold the order ids 1 to 50, 51 to 100 and 101 to 150, and the times in a file stay inside its day. Mission 2 shows how a reader uses these ranges.',
            tabs: [{
              layer: 'RECORDED', name: 'One file for each day: the smallest and largest value', c: 'stg',
              cols: ['day', 'order_id from', 'order_id to', 'ordered_at from', 'ordered_at to'],
              rows: G.table('ice_tour.bounds').rows.map(function (r) { return [r[0], r[1], r[2], r[7], r[8]]; }),
              chg: [], trk: -1
            }],
            notes: ['Customers and stores are spread over every day, so every file holds customers **1 to ' + G.table('ice_tour.bounds').rows[0][4] + '** and stores **1 to ' + G.table('ice_tour.bounds').rows[0][6] + '**. Mission 2 shows what that does to a filter on a customer.']
          }
        ]
      }),

      B.term({
        id: 'm0-tools', t: 1, src: 'rec', title: 'The tools that I ran',
        say: 'Before any lesson, here are the exact versions on the machine that recorded everything. Press Next to read them.',
        lines: function () {
          return G.term([[TV[0], TV[1]], [TV[3], TV.slice(4).join('\n')]]);
        },
        after: 'Two libraries write the tables. **PyIceberg** writes Iceberg and keeps its catalog in a small SQLite database. **delta-rs** is the Rust implementation of Delta Lake, used from Python. Neither one needs a server, Docker or a network. They are not Spark, and some features of Spark are missing in them. The screens say which.',
        afterKind: 'tip',
        doneSay: 'A version number is part of the answer.'
      }),

      B.cmp({
        id: 'm0-ran', t: 1, src: 'rec', title: 'What I ran, and what I did not',
        say: 'This is the setup behind every recorded screen. Press Next to read it.',
        cols: ['Part', 'What it was', 'Status'],
        hl: 2,
        rows: [
          ['The orders', 'A seeded program, `shop.py`: ' + SH.per_day + ' orders a day, ' + SH.days + ' days, fixed rules', 'Run'],
          ['A plain folder', 'DuckDB wrote and read Parquet files in a folder, and I made five things go wrong', 'Run'],
          ['Iceberg tables', 'PyIceberg ' + M('pyiceberg') + ' with a SQLite catalog: appends, deletes, a merge by key, schema and partition changes, expiry, two writers', 'Run'],
          ['Delta Lake tables', 'delta-rs ' + M('deltalake') + ': appends, delete, update, merge, restore, change feed, vacuum, constraints, two writers', 'Run'],
          ['The files of both formats', 'Read back with `json`, `fastavro` and plain Python, not with the library that wrote them', 'Run'],
          ['Spark, Trino, Flink, Hive, Athena', 'They need servers or accounts. What I say about them comes from documentation', 'Not run'],
          ['Databricks, Snowflake, BigQuery', 'They need accounts. Their table features are not part of the recording', 'Not run'],
          ['Object stores and catalog services', 'S3, GCS, Azure storage, a REST catalog, Glue, Nessie, Unity Catalog. A local folder stands in', 'Not run'],
          ['Merge on read, deletion vectors, column mapping, liquid clustering', 'The libraries here do not write them, or I did not use them. Each screen says so', 'Not run']
        ],
        steps: [
          { upto: 5, say: 'The first five rows ran. They are enough to open every file of both formats, change rows and schemas, break a commit with two writers, and measure what maintenance does.' },
          { upto: 9, say: 'The last four rows did not run. Every statement about them is from documentation, and the README lists what to check again on your own platform before you rely on it.' }
        ]
      }),

      B.talk({
        id: 'm0-method', t: 1, src: 'docs', title: 'How to answer a table format question',
        say: 'In an interview you have a minute or two for each question. The same five steps work every time. Press Next for each one.',
        items: [
          ['1. Say what it is', 'A table format is **metadata** that says which Parquet files belong to a table, plus a **commit** rule that changes that list all at once. The rows stay in Parquet.', 'Metadata plus a commit rule.', 'think'],
          ['2. Name the files', 'Iceberg: a catalog pointer, a `metadata.json`, a manifest list and manifests. Delta Lake: a `_delta_log` folder with numbered JSON files and now and then a checkpoint. Say what each one holds.', 'Name the files, then say what is in them.', 'think'],
          ['3. Say what a commit does', 'Iceberg writes a new metadata file and swaps the pointer. Delta writes the next numbered log file, and fails if that number exists. Two writers means one wins.', 'A commit is one atomic step.', 'happy'],
          ['4. Say what it costs', 'Small files, old versions and files that no version lists. Compaction, expiry and cleanup keep them in check, and each one limits time travel.', 'Every feature has a bill.', 'happy'],
          ['5. Say when you would pick it', 'Choose from the engines you must support, the platform you run on, the catalog you have and how the table is written. Say what you would check first, and say that you would check it.', 'A choice comes with a check.', 'cheer']
        ],
        cols: 2
      })
    ]
  });
})();
