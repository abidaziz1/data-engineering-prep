/* Mission 3: a Delta Lake table is a log.
   Every name, count and file in the recorded scenes comes from js/real.js: what delta_tour.py and replay_log.py printed, and what plain Python read from the _delta_log folder that delta-rs wrote.
   The commit rule under two writers, the log store of an object store, and the retention of log files are from documentation, and the scenes that use them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var DT = C('delta_tour'), RP = C('replay'), IT = C('ice_tour'), DR = C('delta_race'), DH = C('delta_health'), DW = C('delta_rows');
  var COM = G.table('delta_tour.commits'), COL = G.table('delta_tour.columns'), FIL = G.table('delta_tour.files'), PLN = G.table('delta_tour.plan');
  var VER = G.table('replay.versions'), RFI = G.table('replay.files');
  var P_ID = G.row('delta_tour.plan', 'order_id = 75'), P_CUST = G.row('delta_tour.plan', 'customer_id = 7'), P_DAY = G.row('delta_tour.plan', 'ordered_day = 2026-03-02'), P_AT = G.row('delta_tour.plan', 'ordered_at on 2026-03-02');
  var DY = G.file('delta_tour.py'), RY = G.file('replay_log.py');

  function text(k) { return X(k).replace(/\n+$/, ''); }
  var TREE = text('delta.tour.tree'), L0 = text('delta.tour.log0'), RAW = text('delta.tour.log0_raw').split('\n');
  function ver(v) { return VER.rows[v]; }
  function file(label) { return RFI.rows.filter(function (r) { return r[0] === label; })[0]; }
  var LAST = RP.versions - 1, AFTER_CP = LAST - RP.checkpoint;

  /* the lessons rely on these facts in the recording */
  G.expect(DT.data_files + DT.log_files === DT.tree_size, 'the data files and the log files make the files of the table');
  G.expect(DT.log_files === COM.rows.length && DT.log_files === DT.data_files, 'one log file and one data file for each load');
  G.expect(DT.replay_files === DT.data_files && DT.delta_rs_files === DT.replay_files, 'the replay and delta-rs list the same files');
  G.expect(P_ID.read === 1 && P_AT.read === 1 && P_DAY.read === 1 && P_CUST.read === P_CUST.total, 'the order, the time and the day filters open one file, the customer filter opens all');
  G.expect(ver(3)[1] === 'DELETE' && ver(3)[2].join() === 'f4' && ver(3)[3].join() === 'f1' && ver(3)[4].join() === 'f2,f3,f4' && ver(3)[5] === 149, 'commit 3 deletes order 5: it adds f4 and removes f1');
  G.expect(ver(4)[1] === 'UPDATE' && ver(4)[2].join() === 'f5' && ver(4)[3].join() === 'f4' && ver(4)[4].join() === 'f2,f3,f5', 'commit 4 updates: it adds f5 and removes f4');
  G.expect(file('f1')[3] === 50 && file('f4')[3] === 49, 'the file of the delete has 49 rows and the file it replaced has 50');
  G.expect(RP.differences === 0 && RP.compared === RP.versions && RP.json_still_there === true, 'the replay matched delta-rs at every version, and the old commits stayed');
  G.expect(RAW.length === 4 && /^\{"commitInfo"/.test(RAW[0]) && /^\{"protocol"/.test(RAW[1]) && /^\{"metaData"/.test(RAW[2]) && /^\{"add"/.test(RAW[3]), 'the first commit has four lines: commitInfo, protocol, metaData, add');
  var STATS_TEXT = RAW[3].match(/"stats":"(\{\\"numRecords\\":\d+,\\"minValues\\":)/)[1];
  var SCHEMA_TEXT = RAW[2].match(/"schemaString":"(\{\\"fields\\":\[)/)[1];
  var SUM_BUG = file('f1')[3] + file('f2')[3] + file('f3')[3] + file('f4')[3];
  function day(r) { return r[0].split('/')[0].replace('ordered_day=', ''); }
  function span(a, b) { return a + ' to ' + b; }

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Delta Lake: a table is a log', short: 'Delta', blurb: 'Read the log of one Delta table, and replay it by hand', minutes: 50,
    focus: ['stg'],
    goals: [
      'Name the files of a Delta table and the **five actions** of its log.',
      '**Replay** a log by hand: the live files are the files that were added and not removed.',
      'Say what a **checkpoint** holds and what it saves a reader.',
      'Say how a Delta table differs from an Iceberg table in structure, with the numbers of the recording.'
    ],
    say: 'This mission opens one Delta table. I loaded the same three days of orders, then read the log with plain Python and compared my answer with delta-rs at ten versions.',
    scenes: [
      B.flow({
        id: 'm3-flow', t: 1, src: 'rec', title: 'A writer, a log and a reader', g: 'deltalog', legend: true,
        steps: [
          { say: 'A Delta table is a folder with a log inside it. A **writer** adds data files and one entry to the log. A **reader** replays the log to learn which files count. Press Next to follow one write and one read.', focus: ['wri', 'dat', 'log', 'chk', 'rea'], cap: 'A folder, a log and a replay.' },
          { say: 'Step 1. The writer writes the data files first, named like `ordered_day=2026-03-01/part-00000-u1-c000.snappy.parquet`. Until the log names a file, the file is not part of the table. Mission 7 records files that no commit lists.', on: ['e1'], focus: ['wri', 'dat'], cap: 'Files first.' },
          { say: 'Step 2. Then the writer adds **one file** to `_delta_log`, with the next number. That file is the commit. Three loads made `00000000000000000000.json`, `...01.json` and `...02.json`. Only one writer can create a given number (documentation), and mission 7 records what the other one gets.', on: ['e2'], focus: ['wri', 'log'], tags: ['tg_commit'], cap: 'The commit is a new log file.' },
          { say: 'Step 3. A reader starts with the checkpoint, if there is one: a Parquet file with the whole state at one version. The recorded checkpoint of version **' + RP.checkpoint + '** holds **' + RP.checkpoint_adds + '** add actions, the schema and the protocol.', on: ['e3'], focus: ['rea', 'chk'], tags: ['tg_cp'], cap: 'A checkpoint is a shortcut.' },
          { say: 'Step 4. It replays the commits after the checkpoint, in order. An `add` puts a file on the live list and a `remove` takes it off. After the **' + DT.log_files + '** commits of the first tour the list holds **' + DT.replay_files + '** files and **' + DT.replay_rows + '** rows.', on: ['e4'], focus: ['rea', 'log'], tags: ['tg_replay'], cap: 'Replay: add and remove.' },
          { say: 'Step 5. The live list is what the reader opens, after it has skipped the files that the statistics rule out. In the recording `order_id = 75` listed **' + P_ID.read + '** of **' + P_ID.total + '** files.', on: ['e5'], focus: ['rea', 'dat'], cap: 'Then the data files.' }
        ]
      }),

      B.term({
        id: 'm3-term', t: 1, src: 'rec', title: 'One Delta table, read from its log',
        say: 'I ran `delta_tour.py`. It writes three days of orders, then reads the log with plain `json` and replays it. Press Next to read what it printed.',
        lines: function () { return G.plain(X('delta.tour.run')); },
        after: 'Read the numbers in order. Three loads made **' + DT.data_files + '** data files in **' + DT.folders + '** folders and **' + DT.log_files + '** log files, numbered from 0. The first commit also holds the protocol (readers need version **' + DT.reader_version + '**, writers need version **' + DT.writer_version + '**) and the schema with **' + COL.rows.length + '** columns. Replaying the log gives **' + DT.replay_files + '** live files and **' + DT.replay_rows + '** rows, and delta-rs lists the same **' + DT.delta_rs_files + '** files at version **' + DT.delta_rs_version + '**.',
        afterKind: 'tip',
        doneSay: 'A folder of data files and a folder of log files describe the whole table. No catalog was needed.'
      }),

      B.code({
        id: 'm3-tree', t: 1, src: 'rec', title: 'The ' + DT.tree_size + ' files of the table', file: 'orders (the table folder)', lang: 'text', code: TREE,
        steps: [
          { say: 'This is every file in the table folder after three loads. The first three are the log: one JSON file for each commit, numbered from 0 with 20 digits. Press Next.', lines: [1, DT.log_files] },
          { say: 'The data files, one folder for each day. The folder name `ordered_day=2026-03-01` comes from the partition column. In Delta that column is a real column of the data, so the writer added `ordered_day` to the orders before it wrote them.', lines: [DT.log_files + 1, DT.tree_size] },
          { say: 'That is all of it: **' + DT.log_files + '** + **' + DT.data_files + '** = **' + DT.tree_size + '** files. The Iceberg table of the last mission needed **' + IT.tree_size + '** for the same three days, plus a catalog.', lines: [1, DT.tree_size] }
        ],
        note: 'The real names of the data files hold random ids. The recorder replaced each id by a short label (u1, u2, u3), so every run prints the same names.'
      }),

      B.code({
        id: 'm3-log0', t: 1, src: 'rec', title: 'The first commit: four actions', file: '_delta_log/00000000000000000000.json', lang: 'json', code: L0,
        steps: [
          { say: 'The first commit is one file with four actions. The first is `commitInfo`: the operation (`WRITE`, mode `Append`), the metrics (**1** file and **50** rows added), the engine that wrote it and an id for the transaction. Press Next.', lines: G.span(L0, /^    "commitInfo"/, /^    \}$/) },
          { say: 'The `protocol` says which versions of the Delta protocol a client needs: readers **' + DT.reader_version + '**, writers **' + DT.writer_version + '**. A client that is older than that must not read or write the table.', lines: G.span(L0, /^    "protocol"/, /^    \}$/) },
          { say: 'The `metaData` is the identity of the table: an id, the format (Parquet), the schema, the partition columns and the time of creation. It is written in the first commit, and again when the schema changes. Mission 5 records that.', lines: G.span(L0, /^    "metaData"/, /^    \}$/) },
          { say: 'The schema has **' + COL.rows.length + '** columns. `order_id` is not nullable. The last one, `ordered_day`, is a `date`, and it is also the partition column. The Iceberg table of the same orders has **' + IT.columns + '** columns, because its partition is not a column.', lines: G.span(L0, /^      "schemaString"/, /^      \},$/) },
          { say: 'The `add` action says that a file joined the table. It has the path, relative to the table folder, the partition value, the time, `dataChange` set to true and the statistics.', lines: G.span(L0, /^    "add"/, /^    \}$/) },
          { say: 'The statistics: **50** records, then the smallest value, the largest value and the number of nulls of each column. `order_id` runs from 1 to 50, and `status` is `PLACED` on both sides. A reader that wants `order_id = 75` can skip this file without opening it.', lines: G.span(L0, /^      "stats"/, /^      \},$/) }
        ],
        note: 'The log is JSON lines. For reading, the recorder opened the `stats` and the `schemaString`, which are JSON texts inside the JSON, sorted the keys, and replaced the size and the times with `<bytes>` and `<ms>`. The next scene shows the lines as they are.'
      }),

      B.talk({
        id: 'm3-raw', t: 2, src: 'rec', title: 'What the log file really looks like',
        say: 'The pretty printed file hides two things. Press Next for each one.',
        items: [
          ['One action on each line', 'The first commit has **' + RAW.length + '** lines: `commitInfo`, `protocol`, `metaData` and `add`. A line is a complete JSON document, so a tool can read the log one line at a time.', 'A log file is JSON lines.', 'think'],
          ['The schema is a text', 'In the `metaData` line the schema is a string that holds JSON: `"schemaString":"' + SCHEMA_TEXT + '...`. A reader parses the line, then parses the string again. The program of this mission does it with `json.loads(meta[\'schemaString\'])`.', 'Parse twice.', 'think'],
          ['The statistics are a text too', 'The same holds for `stats` in the `add` line: `"stats":"' + STATS_TEXT + '...`. The string is a document of its own, with the keys `minValues`, `maxValues` and `nullCount`.', 'Statistics travel as a string.', 'happy'],
          ['What this means for you', 'If you read a Delta log with `jq` or `json`, expect two levels of JSON. A library does the parsing for you, and `replay_log.py` of this mission shows the plain Python version.', 'A library hides the second parse.', 'cheer']
        ],
        cols: 2
      }),

      B.rows({
        id: 'm3-rows', t: 1, src: 'rec', title: 'The same files as tables',
        steps: [
          {
            say: 'Here is the log as a table. Three commits, each a `WRITE` of **50** rows. The first commit holds the protocol and the schema. The next two hold only `commitInfo` and `add`.',
            tabs: [{ layer: 'RECORDED', name: 'The commits in the log', c: 'raw', cols: COM.cols, rows: COM.rows, chg: [], trk: -1 }],
            notes: ['The schema and the protocol are not repeated: they change only when the table changes.']
          },
          {
            say: 'The schema from the `metaData` action. It has **' + COL.rows.length + '** columns, and the last one is the partition column that the writer added.',
            tabs: [{ layer: 'RECORDED', name: 'The schema in the first commit', c: 'stg', cols: COL.cols, rows: COL.rows.map(function (r) { return [r[0], r[1], r[2] ? 'yes' : 'no']; }), chg: [], trk: -1 }],
            notes: ['The Iceberg table of mission 2 has the first six columns. Its partition rule is in the metadata and is not a column.']
          },
          {
            say: 'The `add` actions keep the statistics of each file. The order ids and the times do not overlap from one file to the next. The customers and the stores do, as in the Iceberg table.',
            tabs: [{ layer: 'RECORDED', name: 'The live files and their statistics', c: 'ing', cols: ['day', 'records', 'bytes', 'order_id', 'customer_id', 'store_id', 'ordered_at'], rows: FIL.rows.map(function (r) { G.expect(r[9].slice(0, 10) === day(r) && r[10].slice(0, 10) === day(r), 'the times of a file are inside its day'); return [day(r), r[1], n(r[2]), span(r[3], r[4]), span(r[5], r[6]), span(r[7], r[8]), span(r[9].slice(11), r[10].slice(11))]; }), chg: [], trk: -1 }],
            notes: ['The times are inside the day of the file, so the table shows only the hours and minutes. The sizes are read from the files on disk. The log text of the previous scene shows `<bytes>` in their place.']
          },
          {
            say: 'This is what delta-rs decided for four filters. A filter on one order id, one day or one time range opens **1** file. A filter on one customer opens **' + P_CUST.read + '**.',
            tabs: [{ layer: 'RECORDED', name: 'The files that a plan lists', c: 'mart', cols: ['filter', 'files opened', 'files in the table'], rows: PLN.rows, chg: [], trk: -1 }],
            notes: ['In Delta, `ordered_day` is a column, so a filter on it is possible. The plan of a filter on `ordered_at` is the same.']
          }
        ]
      }),

      B.cmp({
        id: 'm3-cmp-actions', t: 1, src: 'rec', title: 'The actions of the log',
        say: 'A log file is a list of actions. These five appear in the logs that I recorded. The protocol has more, and I did not write them (documentation). Press Next to read what each one does.',
        cols: ['Action and what it says', 'Where the recording shows it'],
        hl: 1,
        rows: [
          ['`commitInfo`: what the commit did, with its operation, its parameters and its metrics', 'Every commit. The operations are `' + RP.operations.replace(/\d+ /g, '').split(', ').filter(function (x, i, a) { return a.indexOf(x) === i; }).join('`, `') + '`'],
          ['`protocol`: the versions that a reader and a writer need', 'Version 0: readers ' + DT.reader_version + ', writers ' + DT.writer_version + '. A constraint in mission 5 raises the writer to ' + C('delta_evolve').constraint.writer_after],
          ['`metaData`: the schema, the partition columns and the id of the table', 'Version 0. A schema merge in mission 5 wrote one more: ' + C('delta_evolve').merge_schema.actions],
          ['`add`: a file joins the table, with its partition values and statistics', 'Every load. Each of the ' + DT.data_files + ' files has one'],
          ['`remove`: a file leaves the table, and the file stays on disk', 'The delete of order 5: ' + ver(3)[3].length + ' file removed, ' + ver(3)[2].length + ' added. After a whole day was dropped, the data file was still on disk']
        ],
        steps: [
          { upto: 3, say: 'The first three actions describe the **table**: what happened, which versions of the protocol it needs, and what it looks like. delta-rs wrote a `commitInfo` in every commit. `protocol` and `metaData` come in the first commit, and again only when the table changes.' },
          { upto: 5, say: 'The last two actions describe the **files**. An `add` and a `remove` are all that a reader needs to build the live list. Nothing in the log says which rows are in a file. The statistics in the `add` are the only hint.' }
        ]
      }),

      B.widget({ id: 'm3-lab-replay', kind: 'replaylab', t: 1, src: 'rec', title: 'Lab: replay the log of ten versions' }),

      B.term({
        id: 'm3-term-replay', t: 1, src: 'rec', title: 'A replay by hand, compared with delta-rs',
        say: 'I wrote the replay in plain Python, then ran it on a table with ten versions: appends, a delete, an update, a merge, a compaction and a drop of a whole day. After every version it compared its files and its row count with delta-rs. Press Next.',
        lines: function () { return G.plain(X('replay.run')); },
        after: 'The table has **' + RP.versions + '** versions. At every one of them the replay of the JSON files gave the same files, and the same number of rows, as delta-rs: **' + RP.compared + '** comparisons, **' + RP.differences + '** differences. From version **' + RP.checkpoint + '** on, the replay started at the checkpoint and not at the first commit. The checkpoint holds **' + RP.checkpoint_adds + '** add actions, one metaData and one protocol, and the log files 0 to ' + RP.checkpoint + ' were still in the folder.',
        afterKind: 'tip',
        doneSay: 'The log is the table. Everything delta-rs knew, a loop of plain Python knew too.'
      }),

      B.code({
        id: 'm3-code-tour', t: 2, src: 'rec', title: 'delta_tour.py: the table and the loop that reads it', file: 'delta_tour.py', lang: 'python', code: DY,
        steps: [
          { say: 'Three appends make the table. The partition column `ordered_day` is a real column, so the program adds it to the orders before it writes (`shop.with_day`). Press Next.', lines: G.span(DY, /^# 1\. The first write/, /^ROOT = /) },
          { say: 'It counts what is on disk: Parquet files below the folder, and JSON files in `_delta_log`.', lines: G.span(DY, /^# 2\. What is on disk/, /^print\('disk: the data files hold/) },
          { say: 'It reads each log file with `json`, not with delta-rs. The first line of a file is `commitInfo`, and the kinds of the other lines are printed.', lines: G.span(DY, /^# 3\. The log, one commit/, /^    print\('commit:/) },
          { say: 'The first commit also holds the protocol and the schema. The schema is a text inside the JSON, so the program parses it a second time.', lines: G.span(DY, /^# 4\. The first commit also/, /^print\('partition columns/) },
          { say: 'Reading is replaying. The dictionary `live` starts empty. For every commit in order, an `add` puts the file in and a `remove` takes it out. What is left is the table.', lines: G.span(DY, /^# 5\. Reading is replaying/, /^        path, stats/) },
          { say: 'Last, the program asks delta-rs which files a scan would open for four filters. The answer comes from the log, before any data file is read.', lines: G.span(DY, /^# 6\. A query is planned/, /^    print\('plan:/) }
        ],
        note: 'Only the last step uses delta-rs to read. The steps before it read the files with `json` and plain Python.'
      }),

      B.code({
        id: 'm3-code-replay', t: 2, src: 'rec', title: 'replay_log.py: every version, and the checkpoint', file: 'replay_log.py', lang: 'python', code: RY,
        steps: [
          { say: 'The function takes a table and a version and returns the live files. It finds the newest checkpoint at or before the version, loads its `add` actions, then replays the JSON commits after it. Press Next.', lines: G.span(RY, /^def replay/, /^    return live, start/) },
          { say: 'The table of the test has a history: three appends, a delete, an update, a merge, a checkpoint that the program asks for, two more appends, a compaction and the drop of a whole day. That is **' + RP.versions + '** versions.', lines: G.span(RY, /^# 1\. A table with a history/, /^print\('history: the checkpoint/) },
          { say: 'For every version the program replays the log and asks delta-rs for the same version. It compares the files, and the row count that the statistics add up to with the rows that delta-rs reads.', lines: G.span(RY, /^# 2\. The files of every version/, /^print\('replay: %d versions compared/) },
          { say: 'Last, it opens the checkpoint file and counts its actions, and checks that the JSON files 0 to ' + RP.checkpoint + ' are still there.', lines: G.span(RY, /^# 3\. What the replay needs/, /^print\('checkpoint: the log files/) }
        ],
        note: 'The checkpoint here was written by `create_checkpoint()`. I did not test how often a writer makes one on its own.'
      }),

      B.cmp({
        id: 'm3-cmp-formats', t: 1, src: 'rec', title: 'The same three loads in both formats',
        say: 'The two tables hold the same 150 orders. This is what I measured on each. Press Next to read the table.',
        cols: ['What I measured', 'Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'],
        hl: 2,
        rows: [
          ['Files for three days', IT.tree_size + ': ' + IT.data_files + ' data, ' + IT.metadata_files + ' metadata, ' + IT.manifest_lists + ' manifest lists, ' + IT.manifests + ' manifests', DT.tree_size + ': ' + DT.data_files + ' data, ' + DT.log_files + ' log'],
          ['Where the list of files is', 'In the manifests, found through a manifest list', 'In the `add` and `remove` actions of the log'],
          ['What a commit adds', 'New files, and the pointer in the catalog moves from `00002` to `00003`', 'One new log file with the next number'],
          ['Columns of the orders', String(IT.columns), COL.rows.length + ', because `ordered_day` is a real column'],
          ['Statistics of a file', 'Bounds as bytes, in the manifest', 'Minimum, maximum and null count as JSON, in the `add`'],
          ['Files listed for `order_id = 75`', G.row('ice_tour.plan', 'order_id = 75').read + ' of ' + G.row('ice_tour.plan', 'order_id = 75').total, P_ID.read + ' of ' + P_ID.total],
          ['Files listed for `customer_id = 7`', G.row('ice_tour.plan', 'customer_id = 7').read + ' of ' + G.row('ice_tour.plan', 'customer_id = 7').total, P_CUST.read + ' of ' + P_CUST.total]
        ],
        steps: [
          { upto: 4, say: 'The **structure** differs. Iceberg spreads the metadata over a chain of files and keeps one pointer in a catalog. Delta keeps one folder of numbered commits. The recorded folders held **' + IT.tree_size + '** and **' + DT.tree_size + '** files for the same data.' },
          { upto: 5, say: 'The **statistics** are the same idea in two shapes. Both keep the smallest and the largest value of each column for each file. Delta repeats them in every `add`, and Iceberg keeps them in the manifest.' },
          { upto: 7, say: 'The **plans** are the same. The statistics skip files when the files hold different ranges, and skip nothing for a column that is spread over every file. That is a property of the data and its layout, and not of the format.' }
        ]
      }),

      B.quiz({
        id: 'm3-q-live', t: 1, src: 'rec',
        q: 'In the recorded table, commit 3 (a DELETE of order 5) added file f4 and removed f1. After it the live files are f2, f3 and f4. Commit 4 (an UPDATE) added f5 and removed f4. Which files are live after commit 4?',
        opts: [
          { t: 'f2, f3 and f5', fb: '' },
          { t: 'f2, f3, f4 and f5', fb: 'The update removed f4. A `remove` takes a file off the live list, so f4 is not live any more.' },
          { t: 'f5 only', fb: 'The update touched one file. The files that it did not touch, f2 and f3, stay live.' },
          { t: 'f1, f2, f3 and f5', fb: 'f1 was removed by commit 3. Once a file is removed, a later commit does not bring it back unless it adds it again.' }
        ],
        ok: 0,
        why: 'The recording lists the live files after commit 4 as **' + ver(4)[4].join('**, **') + '**, with **' + n(ver(4)[5]) + '** rows. The rule is the whole replay: start from the live list, add the files that the commit adds, remove the files that it removes. Commit 3 removed f1 and added f4. Commit 4 removed f4 and added f5.'
      }),

      B.quiz({
        id: 'm3-q-delete', t: 1, src: 'rec',
        q: 'A job deletes order 5 from a Delta table, and order 5 sits in a file of 50 rows. Which actions does the commit hold?',
        opts: [
          { t: 'A `remove` for the old file of 50 rows and an `add` for a new file of 49 rows', fb: '' },
          { t: 'One `remove` action that marks order 5 as deleted', fb: 'The log lists files, not rows. A file is added or removed as a whole. This table has no marks for single rows.' },
          { t: 'An `add` for a new file that holds only order 5', fb: 'The new file holds the rows that remain, not the deleted row.' },
          { t: 'Nothing, because the data file is edited in place', fb: 'A data file is never edited. The old file stays where it is, and the log stops naming it.' }
        ],
        ok: 0,
        why: 'The recording shows commit 3 as `DELETE` with **' + DW.delete.removes + '** file removed and **' + DW.delete.adds + '** file added. It copied **' + DW.delete.copied + '** rows into the new file and dropped **' + DW.delete.deleted + '**. The old file of **' + file('f1')[3] + '** rows was not touched. Mission 4 compares this with the other designs.'
      }),

      B.order({
        id: 'm3-ord', t: 1, q: 'Put the steps of a read of a Delta table in order.',
        items: [
          'List the `_delta_log` folder',
          'Find the newest checkpoint at or before the version you want',
          'Read the checkpoint to get the live files at that version',
          'Replay the JSON commits after the checkpoint, in order',
          'Skip the files that the statistics rule out, and open the rest'
        ],
        why: 'The checkpoint is a shortcut for the old commits. In the recording a read of version **' + LAST + '** started at the checkpoint of version **' + RP.checkpoint + '** and replayed the commits **' + (RP.checkpoint + 1) + '** to **' + LAST + '**, which is **' + AFTER_CP + '** files and not **' + RP.versions + '**. Without a checkpoint the reader starts with the first commit. The statistics come last: they decide which of the live files a query opens.'
      }),

      B.bug({
        id: 'm3-bug-remove', t: 1, q: 'This function lists the live files of a Delta table from its log. Click the line that gives wrong answers after a delete.',
        file: 'live_files.py', lang: 'python',
        code: 'def live_files(log_dir):\n    live = set()\n    for f in sorted(log_dir.glob("*.json")):\n        for line in f.read_text().splitlines():\n            action = json.loads(line)\n            if "add" in action:\n                live.add(action["add"]["path"])\n            if "remove" in action:\n                live.add(action["remove"]["path"])\n    return live\n',
        bad: [9],
        hint: 'What should a `remove` do to the live list?',
        why: 'A `remove` takes a file **off** the list. This line puts it on. In the recording, commit 3 added f4 and removed f1. With this bug the function lists f1, f2, f3 and f4, and the rows add up to **' + n(SUM_BUG) + '** and not **' + n(ver(3)[5]) + '**: the day of the deleted order is counted twice.',
        fix: 'def live_files(log_dir):\n    live = set()\n    for f in sorted(log_dir.glob("*.json")):\n        for line in f.read_text().splitlines():\n            action = json.loads(line)\n            if "add" in action:\n                live.add(action["add"]["path"])\n            if "remove" in action:\n                live.discard(action["remove"]["path"])   # a remove takes the file off the list\n    return live\n',
        cheer: 'Add puts a file in, remove takes it out.'
      }),

      B.quiz({
        id: 'm3-q-ckpt', t: 2, src: 'rec',
        q: 'A reader opens version ' + LAST + ' of the recorded table. The newest checkpoint is at version ' + RP.checkpoint + '. Which log files does the reader open to learn the live files?',
        opts: [
          { t: 'The checkpoint and the commit files ' + (RP.checkpoint + 1) + ' to ' + LAST, fb: '' },
          { t: 'Only the checkpoint', fb: 'The checkpoint holds the state at version ' + RP.checkpoint + '. The later commits changed it afterwards.' },
          { t: 'The commit files 0 to ' + LAST + ', and the checkpoint is ignored', fb: 'That is the read without a checkpoint. The checkpoint exists so that the reader can skip the old commits.' },
          { t: 'The commit files 0 to ' + RP.checkpoint + ', then the checkpoint', fb: 'The checkpoint replaces those commits. Reading both applies the same changes twice.' }
        ],
        ok: 0,
        why: 'The recording says that versions ' + RP.checkpoint + ' to ' + LAST + ' were replayed from the checkpoint of version ' + RP.checkpoint + '. For version ' + LAST + ' that is the checkpoint plus **' + AFTER_CP + '** commit files instead of **' + RP.versions + '**. The JSON files 0 to ' + RP.checkpoint + ' were still in the folder, because a checkpoint does not delete anything.'
      }),

      B.decide({
        id: 'm3-dec-ckpt', t: 2, src: 'rec', title: 'Decision: a job commits every minute. What do you do about the log?',
        scenario: 'A streaming job appends to a Delta table once a minute. That is **' + n(24 * 60) + '** commits a day. Dashboards read the table all day, and new readers start often. After a month the log has about **' + n(30 * 24 * 60) + '** files. What do you do?',
        opts: [
          { t: 'Let the writer write a checkpoint every few commits, and keep the old commits for time travel', d: 'A reader starts from the newest checkpoint and replays only the commits after it. In the recording version ' + LAST + ' needed the checkpoint and **' + AFTER_CP + '** commits, and not **' + RP.versions + '**.', lose: 'A checkpoint lists every live file. In my other recording **' + DH.stream.files + '** small files made a checkpoint with **' + DH.checkpoint.adds + '** add actions. Many small files mean a large checkpoint, so compact them too (mission 6).' },
          { t: 'Delete the oldest log files by hand to keep the folder short', d: 'The folder gets smaller at once.', lose: 'Time travel to those versions stops working, and a reader that needs them fails. Delta removes log files itself after a retention period (documentation, I did not run it). Do not do it by hand.' },
          { t: 'Commit less often: collect a batch for ten minutes', d: 'Ten times fewer commits and fewer log files. The data files are bigger.', lose: 'The data arrives ten minutes later. That is fine for a daily report and wrong for a check that must react in a minute.' },
          { t: 'Do nothing: readers are fast enough today', d: 'No work now.', lose: 'Without a checkpoint every new reader replays every commit, and the cost grows with the age of the table. Without a checkpoint, version ' + LAST + ' of the recorded table would need all ' + RP.versions + ' commit files.' }
        ],
        pick: 0,
        why: 'The log is read by replaying, so the cost of a read is the number of commits since the last checkpoint. Keep checkpoints regular, and keep the number of small files down. Time travel needs the old commits, so the retention of log files is a decision about **how far back** you can read, not a way to save space.',
        when: 'If a commit every minute is not needed, a batch every few minutes is better than any clean up. If the table has few commits, you do not need to think about checkpoints at all.'
      }),

      B.qa({
        id: 'qa-delta-log', t: 1, tag: 'Delta Lake', secs: 90,
        q: 'How does Delta Lake know which files make up a table?',
        pts: ['A `_delta_log` folder with numbered JSON files', 'Actions: add, remove, metaData, protocol, commitInfo', 'Replay: added and not removed means live', 'Checkpoints shorten the replay', 'Statistics sit in the add actions'],
        short: 'A Delta table is a folder of Parquet files plus a **`_delta_log`** folder. Every commit is one JSON file in the log, numbered from 0. A commit is a list of **actions**: `add` for a file that joins the table, `remove` for a file that leaves it, `metaData` for the schema and the partition columns, `protocol` for the versions a client needs and `commitInfo` for what the commit did. To read the table, a reader **replays** the log: the live files are the files that were added and not removed. A checkpoint is a Parquet file with the whole state at one version, so a reader can start from the newest one. In my recording, three loads made **' + DT.log_files + '** log files, and replaying them gave **' + DT.replay_files + '** live files and **' + DT.replay_rows + '** rows, the same as delta-rs. Each `add` carries the statistics of its file, so a reader skips files before it opens them.',
        fu: [['Where is the schema?', 'In the `metaData` action: in the first commit, and again whenever the schema changes.'], ['What does a delete change?', 'No data file is edited. The log removes the old file and adds a new one with the remaining rows. In my recording a delete of one order removed a file of **' + file('f1')[3] + '** rows and added a file of **' + file('f4')[3] + '**.']],
        trap: 'Saying that the log holds the data or a copy of the rows. It lists files and their statistics.',
        real: 'Tell about a time you read a `_delta_log` or the history of a Delta table to find out what changed.'
      }),

      B.qa({
        id: 'qa-delta-commit', t: 2, tag: 'Delta Lake', secs: 90,
        q: 'How does a commit work in Delta Lake, and what happens when two writers commit at the same time?',
        pts: ['Write the data files first', 'The commit is the next numbered log file', 'Only one writer can create a given number', 'The loser checks for conflicts, then retries or fails', 'Appends and deletes in other files pass'],
        short: 'A writer writes its data files first. Then it tries to create the next numbered file in the log, and that file is the commit. The store must let only one writer create a given file (documentation). The writer that loses looks at the commits that arrived while it worked. If they do not conflict with its own change, it retries on top of them. In my recording two writers that appended **50** orders each both succeeded, and the log shows the commits **' + DR.appends.log + '**. Two deletes in **different** files both worked. Two deletes in the **same** file made the second writer fail with `CommitFailedError`, and the message said `a concurrent transactions added new data`. After a reload the change worked. Mission 7 shows the cases.',
        fu: [['What about S3?', 'A commit needs a create that fails if the file exists. S3 did not offer that for a long time, so engines used a lock table or another trick, and newer S3 has conditional writes. I did not run S3, so check what your engine uses (documentation).'], ['Does a failed writer leave files?', 'Yes: its data files stay on disk and no commit lists them. In my recording a failed delete left **1** such file. Mission 6 shows how to clean up.']],
        trap: 'Saying that Delta locks the table. Writers do not lock. They check for conflicts when they commit.',
        real: 'Describe a commit that failed because of a conflict, and what you did.'
      }),

      B.qa({
        id: 'qa-delta-checkpoint', t: 2, tag: 'Delta Lake', secs: 90,
        q: 'What is a checkpoint in Delta Lake, and why does it matter?',
        pts: ['A Parquet file with the whole state at one version', 'A reader starts at the newest checkpoint', 'Without one, every reader replays every commit', 'The old JSON files stay', 'Many small files make a large checkpoint'],
        short: 'A checkpoint is a Parquet file in `_delta_log` that holds the **whole state of the table at one version**: the live files as `add` actions, the schema and the protocol. A reader that wants a later version starts from the newest checkpoint and replays only the commits after it. The cost of a read then depends on the commits since the last checkpoint, and not on the age of the table. In my recording of ten versions, the checkpoint at version **' + RP.checkpoint + '** held **' + RP.checkpoint_adds + '** add actions, one metaData and one protocol, and a read of version **' + LAST + '** opened the checkpoint and **' + AFTER_CP + '** commits. The JSON files 0 to ' + RP.checkpoint + ' were still in the folder. In my other recording **' + DH.stream.versions + '** appends made a checkpoint with **' + DH.checkpoint.adds + '** add actions, so a table with many small files has a large checkpoint.',
        fu: [['Who writes checkpoints?', 'The writer does, every N commits, set by a table property (documentation). I asked for mine with `create_checkpoint()` and did not test the automatic rule.'], ['What if the checkpoint is huge?', 'Newer protocol versions can split a checkpoint into several files (documentation, not run). The better fix is fewer small files: compact the table.']],
        trap: 'Saying that a checkpoint deletes the old commits. It does not: in my recording the JSON files 0 to ' + RP.checkpoint + ' were still there.',
        real: 'Name a table whose log grew large, and what you did about it.'
      }),

      B.qa({
        id: 'qa-iceberg-vs-delta-structure', t: 2, tag: 'Table formats', secs: 90,
        q: 'How do Iceberg and Delta Lake differ in how they keep their metadata?',
        pts: ['Iceberg: a tree of files and one pointer in a catalog', 'Delta: a log of numbered commits in the table folder', 'Both: Parquet data files and statistics for each file', 'Delta reads from a path, Iceberg needs a catalog', 'The plans were the same in my recording'],
        short: '**Iceberg** keeps a tree: a catalog pointer to a metadata file, which names a manifest list, which names manifests, which list the data files. A commit writes new files and moves the pointer. **Delta Lake** keeps a log: the table folder has a `_delta_log` of numbered JSON files, each a list of `add` and `remove` actions, and a commit is a new numbered file. A reader replays the log, with a checkpoint as a shortcut. Both keep the rows in Parquet and the statistics of each file in the metadata. For the same three loads I recorded **' + IT.tree_size + '** files for Iceberg and **' + DT.tree_size + '** for Delta, and both listed **1** of **3** files for `order_id = 75` and **3** of **3** for `customer_id = 7`. I read the Delta table from its folder path, and the Iceberg table needed a catalog. Choose by the engines, the catalog and the platform that you run, and not by the file layout.',
        fu: [['Which one is faster?', 'I did not measure speed. My recordings check correctness and layout on a table of 150 rows, so do not choose on them.']],
        trap: 'Declaring one format better without naming the engine, the catalog and the workload.',
        real: 'Say which format your team uses, and why it was chosen.'
      }),

      B.recap({
        id: 'm3-recap', n: 3, badge: 'Log Reader', color: '#0369A1',
        pts: [
          'A Delta table is a folder of Parquet files and a `_delta_log` of numbered JSON files. Three loads made **' + DT.tree_size + '** files, and Iceberg needed **' + IT.tree_size + '**.',
          'A commit is a list of actions: `add`, `remove`, `metaData`, `protocol` and `commitInfo`. The first commit holds the protocol and the schema.',
          'Reading is replaying: the live files are the files that were added and not removed. My replay matched delta-rs at all **' + RP.versions + '** versions, with **' + RP.differences + '** differences.',
          'A checkpoint holds the state at one version. A read of version **' + LAST + '** started at the checkpoint of version **' + RP.checkpoint + '** and opened **' + AFTER_CP + '** commits.',
          'The partition column is a real column in Delta (**' + COL.rows.length + '** columns) and hidden in Iceberg (**' + IT.columns + '**). The plans were the same: **' + P_ID.read + '** of **' + P_ID.total + '** files for `order_id = 75`, and **' + P_CUST.read + '** of **' + P_CUST.total + '** for `customer_id = 7`.'
        ],
        lines: [
          'I can name the files of a Delta table and the five actions of its log.',
          'I can replay a log by hand and say which files are live.',
          'I can say what a checkpoint saves a reader, and how Delta and Iceberg differ in structure.'
        ]
      })
    ]
  });
})();
