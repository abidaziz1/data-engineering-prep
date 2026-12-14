/* Mission 2: an Iceberg table is a chain of pointers.
   Every name, count and file in the recorded scenes comes from js/real.js: what iceberg_tour.py printed and what plain Python (json, sqlite3, fastavro) read back from the files that PyIceberg wrote.
   The transforms, the catalogs and the engines are from documentation, and the scenes that use them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var IT = C('ice_tour'), RC = C('ice_race'), HE = C('ice_health'), AD = C('adopt');
  var SNAP = G.table('ice_tour.snapshots'), MANI = G.table('ice_tour.manifests'), BND = G.table('ice_tour.bounds');
  var P_DAY = G.row('ice_tour.plan', 'ordered_at on 2026-03-02'), P_ID = G.row('ice_tour.plan', 'order_id = 75'), P_CUST = G.row('ice_tour.plan', 'customer_id = 7');
  var PY = G.file('iceberg_tour.py');

  function text(k) { return X(k).replace(/\n+$/, ''); }
  var TREE = text('ice.tour.tree'), CAT = text('ice.tour.catalog_row'), META = text('ice.tour.metadata'), LIST = text('ice.tour.manifest_list'), MAN = text('ice.tour.manifest');
  function last(t) { return t.split('\n').length; }
  /* the hex string that a manifest keeps for one column, in the section lower_bounds or upper_bounds */
  function hexOf(t, section, key) {
    var l = t.split('\n'), s = G.at(t, new RegExp('"' + section + '": \\{')), i, m;
    for (i = s; i < l.length; i++) {
      m = l[i].match(new RegExp('^\\s+"' + key + '": "(0x[0-9a-f]+)"'));
      if (m) return m[1];
      if (/^      \}/.test(l[i])) break;
    }
    throw new Error('no ' + section + ' ' + key + ' in the manifest');
  }
  /* a little endian integer from the hex that the manifest shows: 0x3200000000000000 is 50 */
  function leInt(hex) {
    var b = hex.replace(/^0x/, '').match(/../g), v = 0, i;
    for (i = b.length - 1; i >= 0; i--) v = v * 256 + parseInt(b[i], 16);
    return v;
  }
  function num(t, re) { var m = t.match(re); G.expect(m, 'the recorded text has ' + re); return Number(m[1]); }

  /* the lessons rely on these facts in the recording */
  G.expect(IT.data_files + IT.metadata_files + IT.manifest_lists + IT.manifests === IT.tree_size, 'the four kinds of file add up to the files of the table');
  G.expect(IT.metadata_files === SNAP.rows.length + 1, 'one metadata file for the creation of the table and one for each load');
  G.expect(IT.list_names === IT.manifests && IT.manifests === SNAP.rows.length, 'every load added one manifest, and the last list names all of them');
  G.expect(HE.stream.snapshots === HE.stream.manifests && HE.stream.snapshots === HE.stream.files, 'every append of the stream made one snapshot, one manifest and one data file');
  G.expect(P_ID.read === 1 && P_DAY.read === 1 && P_CUST.read === P_CUST.total, 'the order and the day filters open one file, the customer filter opens all');
  var FIRST_BYTES = num(MAN, /"file_size_in_bytes": (\d+)/), FIRST_RECORDS = num(MAN, /"record_count": (\d+)/);
  var LO = hexOf(MAN, 'lower_bounds', '1'), HI = hexOf(MAN, 'upper_bounds', '1');
  G.expect(leInt(LO) === BND.rows[0][1] && leInt(HI) === BND.rows[0][2], 'the bytes of the manifest hold the order ids of the first day');
  var STATUS_LO = hexOf(MAN, 'lower_bounds', '5'), STATUS_HI = hexOf(MAN, 'upper_bounds', '5');
  G.expect(STATUS_LO === STATUS_HI && STATUS_LO === '0x504c41434544', 'every order of the first day has the status PLACED');
  var PART_HEX = LIST.match(/"lower_bound": "(0x[0-9a-f]+)"/)[1], PART_DAYS = leInt(PART_HEX);
  G.expect(new Date(PART_DAYS * 86400000).toISOString().slice(0, 10) === MANI.rows[0][4], 'the first partition range of the manifest list is the day of the first manifest');
  var PTR = IT.pointer.replace(/^metadata\//, ''), PREV = IT.previous.replace(/^metadata\//, '');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Iceberg: a table is a chain of pointers', short: 'Iceberg', blurb: 'Follow one Iceberg table from the catalog down to a data file', minutes: 50,
    focus: ['stg'],
    goals: [
      'Name the **five levels** of an Iceberg table, from the catalog pointer to the data file, and say what each one holds.',
      'Say what a **commit** changes in Iceberg, and why a reader never sees half of one.',
      'Read a **manifest**: the size, the row count and the smallest and largest value of each column.',
      'Say when a filter **skips files** and when it opens all of them, with the numbers of the recording.'
    ],
    say: 'This mission opens one Iceberg table. I loaded three days of orders, then read every file back with plain Python. You will see the names, the pointers and the numbers that a reader uses.',
    scenes: [
      B.flow({
        id: 'm2-flow', t: 1, src: 'rec', title: 'Five names between the catalog and the rows', g: 'icechain', legend: true,
        steps: [
          { say: 'I loaded three days of Brewline orders into an Iceberg table, one commit for each day. A reader that opens this table follows five names: a **catalog**, a **metadata file**, a **manifest list**, a **manifest** and a **data file**. Press Next to follow them in order.', focus: ['cat', 'met', 'lst', 'man', 'dat'], cap: 'Five names, one chain.' },
          { say: 'Step 1. The catalog keeps one row for the table, and the row holds one pointer: `' + IT.pointer + '`. The row also keeps the pointer from before the last commit, `' + IT.previous + '`. A commit replaces this pointer and nothing else in the catalog.', on: ['e1'], focus: ['cat', 'met'], tags: ['tg_swap'], cap: 'The catalog holds one pointer.' },
          { say: 'Step 2. The metadata file lists the schema with **' + IT.columns + '** columns, the partition rule and **' + SNAP.rows.length + '** snapshots. Every snapshot names its own manifest list. A commit writes a new metadata file, so the folder holds **' + IT.metadata_files + '** of them: one for the creation of the table and one for each load.', on: ['e2'], focus: ['met', 'lst'], tags: ['tg_new'], cap: 'A commit makes a new metadata file.' },
          { say: 'Step 3. The manifest list of the current snapshot names **' + IT.list_names + '** manifests. For each one it keeps the range of the partition values inside it, so a reader can skip a whole manifest. Here each manifest holds one day.', on: ['e3'], focus: ['lst', 'man'], tags: ['tg_part'], cap: 'The list names the manifests.' },
          { say: 'Step 4. A manifest lists data files. For every file it keeps the path, the size, the number of rows and the smallest and largest value of every column. A reader compares a filter with those values and skips the files it does not need. Then it opens the Parquet files that are left.', on: ['e4'], focus: ['man', 'dat'], tags: ['tg_stats'], cap: 'The manifest keeps the statistics.' }
        ]
      }),

      B.term({
        id: 'm2-term', t: 1, src: 'rec', title: 'One Iceberg table, followed from the catalog',
        say: 'I ran `iceberg_tour.py`. It builds the table, then reads the catalog, the metadata, the manifest list and a manifest back with plain Python, not with PyIceberg. Press Next to read what it printed.',
        lines: function () { return G.plain(X('ice.tour.run')); },
        after: 'Read the numbers in order. Three loads left **' + IT.data_files + '** data files, **' + IT.metadata_files + '** metadata files, **' + IT.manifest_lists + '** manifest lists and **' + IT.manifests + '** manifests on disk. The catalog points to `' + PTR + '`. The current snapshot has the sequence number **' + IT.sequence + '** and names **' + IT.list_names + '** manifests. The plan for `order_id = 75` lists **' + P_ID.read + '** of **' + P_ID.total + '** files, and the plan for `customer_id = 7` lists **' + P_CUST.read + '** of **' + P_CUST.total + '**.',
        afterKind: 'tip',
        doneSay: 'Four kinds of file and one catalog row describe the whole table.'
      }),

      B.code({
        id: 'm2-tree', t: 1, src: 'rec', title: 'The ' + IT.tree_size + ' files of the table', file: 'sales/orders (the table folder)', lang: 'text', code: TREE,
        steps: [
          { say: 'This is every file in the table folder after three loads. The first three are the data files, one for each day. The folder name `ordered_day=2026-03-01` comes from the partition rule. Press Next.', lines: G.span(TREE, /^data\//, /ordered_day=2026-03-03/) },
          { say: 'Four metadata files, numbered `00000` to `00003`: one for the creation of the table and one for each load. The catalog points to the last one. The three older ones stay in the folder.', lines: G.span(TREE, /00000-/, /00003-/) },
          { say: 'Three manifest lists, one for each snapshot. The name holds the label of the snapshot: `s1`, `s2`, `s3`.', lines: G.span(TREE, /snap-s1/, /snap-s3/) },
          { say: 'Three manifests, one for each load. The files of one load share a label: `u3` in the first load, `u4` in the second and `u5` in the third. You find it in the data file, the manifest list and the manifest.', lines: G.span(TREE, /u3-m0/, /u5-m0/) },
          { say: 'That is all of it: **' + IT.data_files + '** + **' + IT.metadata_files + '** + **' + IT.manifest_lists + '** + **' + IT.manifests + '** = **' + IT.tree_size + '** files. The catalog is a SQLite file next to the table, outside this list.', lines: [1, last(TREE)] }
        ],
        note: 'The real names hold random ids. The recorder replaced each id by a short label (u3, s1), so every run prints the same names.'
      }),

      B.code({
        id: 'm2-catalog', t: 1, src: 'rec', title: 'The catalog row: one pointer', file: 'catalog.db, table iceberg_tables', lang: 'text', code: CAT,
        steps: [
          { say: 'The catalog of this recording is a SQLite database with one row for each table. I read the row with the `sqlite3` module, so PyIceberg did not decide what to show. Press Next.', lines: [1, 2] },
          { say: 'The column `metadata_location` is the pointer. It names `' + PTR + '`, the newest of the **' + IT.metadata_files + '** metadata files. A reader that wants the table starts here.', lines: [2, 2] },
          { say: 'The column `previous_metadata_location` holds the pointer that the table had before the last commit: `' + PREV + '`. The last commit moved the pointer from `00002` to `00003`, and nothing else in the catalog changed.', lines: [2, 2] },
          { say: 'This is the whole idea of a commit in Iceberg. The writer prepares new files first. Then it replaces this one value. Readers that started earlier keep the old chain, and readers that start later get the new one.', lines: [2, 2] }
        ],
        note: 'A production catalog, such as a Hive metastore, AWS Glue or a REST catalog, keeps the same fact in its own way. I did not run one.'
      }),

      B.code({
        id: 'm2-meta', t: 1, src: 'rec', title: 'The metadata file: schema, rule and snapshots', file: PTR, lang: 'json', code: META,
        steps: [
          { say: 'The metadata file is one JSON file. It opens with the identity of the table: where it lives, an id, the time of the last change and the highest column id that was ever used. Press Next.', lines: G.span(META, /^  "location":/, /^  "last-column-id"/) },
          { say: 'The schema lists each column with an **id**, a name, a type and a flag for required. `order_id` is column **1** and is required. Iceberg tracks a column by its id, so a rename changes a name and keeps the id. Mission 5 records it.', lines: G.span(META, /^  "schemas": \[/, /^  "current-schema-id"/) },
          { say: 'The partition rule: the field `ordered_day` is the `day` of the column with id **4**, and column 4 is `ordered_at`. The folder names `ordered_day=2026-03-01` come from this field. The schema has **' + IT.columns + '** columns and `ordered_day` is not one of them.', lines: G.span(META, /^  "partition-specs": \[/, /^  "last-partition-id"/) },
          { say: 'Each snapshot is one entry: an id, its parent, a sequence number, a time, the path of its manifest list and a summary. This is snapshot 3. Its summary says that it added **1** file and **50** records, and that the table has **' + IT.data_files + '** files and **' + n(SNAP.rows[2][4]) + '** records in total.', lines: G.span(META, /^      "snapshot-id": s3,$/, /^    \}$/) },
          { say: 'The metadata keeps the history in two lists. The `snapshot-log` has the three snapshots in order, and the `metadata-log` names the three older metadata files. This is where time travel finds an older version of the table.', lines: [G.at(META, /^  "snapshot-log"/), G.span(META, /^  "metadata-log"/, /^  \],$/)[1]] },
          { say: 'The branch `main` names the current snapshot, `s3`. A branch or a tag is a name for a snapshot. Mission 4 makes a tag.', lines: G.span(META, /^  "refs": \{/, /^  \},$/) },
          { say: 'The file ends with the format version, **' + IT.format_version + '**, and the last sequence number, **' + IT.sequence + '**. The sequence number goes up by one with every commit.', lines: [G.at(META, /^  "format-version"/), last(META) - 1] }
        ],
        note: 'The labels s1, s2 and s3 stand for 19 digit snapshot ids, and `<ms>` stands for a time in milliseconds. The recorder replaced them, so the text is not valid JSON.'
      }),

      B.code({
        id: 'm2-list', t: 1, src: 'rec', title: 'The manifest list of the current snapshot', file: 'snap-s3-0-u5.avro, read with fastavro', lang: 'json', code: LIST,
        steps: [
          { say: 'The manifest list is an Avro file. I decoded it with `fastavro` and printed it as JSON. It holds one entry for each manifest, **' + IT.list_names + '** in all. This is the first entry, and it is the newest manifest.', lines: G.span(LIST, /^  \{$/, /^  \},$/) },
          { say: 'The counts of an entry say what the manifest did: **1** file added, **50** rows added, and no existing or deleted files. The entry also names the snapshot that wrote the manifest and the sequence number.', lines: G.span(LIST, /"added_snapshot_id"/, /"deleted_rows_count"/) },
          { say: 'The `partitions` field keeps the smallest and the largest partition value inside the manifest, here `' + PART_HEX + '` for both. It is a day counted from 1970-01-01, written as a little endian integer: `0x5023` is **' + PART_DAYS + '**, which is **' + MANI.rows[0][4] + '**. A reader that wants another day compares it with this range and skips the manifest.', lines: G.span(LIST, /"partitions": \[/, /^    \],$/) },
          { say: 'The other two entries are the manifests of the first two loads. The third commit did not write them again. It wrote **one** new manifest and a new list that names all three, so the folder holds **' + IT.manifests + '** manifests for **' + SNAP.rows.length + '** commits.', lines: [G.span(LIST, /^  \{$/, /^  \},$/)[1] + 1, last(LIST) - 1] }
        ],
        note: 'Every path in this file is absolute: it starts with `file:///work/`. Mission 8 shows what that does when a table moves.'
      }),

      B.code({
        id: 'm2-manifest', t: 1, src: 'rec', title: 'A manifest: one data file with its statistics', file: 'u3-m0.avro, the manifest of the first load', lang: 'json', code: MAN,
        steps: [
          { say: 'This is the manifest of the **first** load, the oldest of the three. It has one entry, for one data file. `status` **1** means that this commit added the file. Press Next.', lines: G.span(MAN, /^    "status": 1,$/, /^    "file_sequence_number"/) },
          { say: 'The data file: its path, the format `PARQUET`, the partition value `2026-03-01`, **' + FIRST_RECORDS + '** records and **' + n(FIRST_BYTES) + '** bytes.', lines: G.span(MAN, /^      "file_path"/, /^      "file_size_in_bytes"/) },
          { say: 'For each column the manifest keeps the bytes it takes in the file, the number of values and the number of nulls. Every null count is **0**, so a reader knows that this file holds no null in any column.', lines: G.span(MAN, /^      "column_sizes"/, /^      "nan_value_counts"/) },
          { say: 'The bounds: the smallest and the largest value of each column, as bytes in hex. Column **1**, `order_id`, runs from `' + LO + '` to `' + HI + '`. Read the bytes from the right: `0x32` is **' + leInt(HI) + '** and `0x01` is **' + leInt(LO) + '**. The file holds the orders **' + leInt(LO) + '** to **' + leInt(HI) + '**, which is day 1.', lines: [G.at(MAN, /^      "lower_bounds"/), G.span(MAN, /^      "upper_bounds"/, /^      \},$/)[1]] },
          { say: 'Column **5** is `status`, and both bounds are `' + STATUS_LO + '`. Those are the letters `PLACED`. Every order of the day has the same status, so a filter on any other status skips the file, and a filter on `PLACED` cannot.', lines: [G.at(MAN, /^      "lower_bounds"/), G.span(MAN, /^      "upper_bounds"/, /^      \},$/)[1]] },
          { say: 'These bounds are what a reader compares a filter with. For `order_id = 75` the reader sees that 75 is outside **1 to 50** and does not open this file. The same check on the other two files leaves **' + P_ID.read + '** of **' + P_ID.total + '**, as the plan said.', lines: [G.at(MAN, /^      "lower_bounds"/), G.span(MAN, /^      "upper_bounds"/, /^      \},$/)[1]] }
        ],
        note: 'The program printed the first entry of the newest manifest (day 3, ' + n(IT.entry.bytes) + ' bytes). This screen shows the oldest manifest, so the numbers differ by day.'
      }),

      B.rows({
        id: 'm2-rows', t: 1, src: 'rec', title: 'The same files as tables',
        steps: [
          {
            say: 'Here are the snapshots of the metadata file as a table. Each load added **1** file and **50** records, and the totals grow **' + SNAP.rows.map(function (r) { return r[4]; }).join('**, **') + '**.',
            tabs: [{ layer: 'RECORDED', name: 'The snapshots in the metadata file', c: 'raw', cols: SNAP.cols, rows: SNAP.rows, chg: [], trk: -1 }],
            notes: ['The totals come from the summary of each snapshot. Nobody counted rows to get them.']
          },
          {
            say: 'The manifest list of the current snapshot names three manifests. Each one was added by one snapshot and holds one day.',
            tabs: [{ layer: 'RECORDED', name: 'The manifests that the current snapshot names', c: 'stg', cols: MANI.cols, rows: MANI.rows, chg: [], trk: -1 }],
            notes: ['The newest manifest comes first in the list.']
          },
          {
            say: 'The manifests keep the bounds of each data file. The order ids and the times do not overlap from one file to the next. The customers and the stores do: every file holds customers **1 to ' + BND.rows[0][4] + '** and stores **1 to ' + BND.rows[0][6] + '**.',
            tabs: [{ layer: 'RECORDED', name: 'The smallest and largest value of each data file', c: 'ing', cols: ['day', 'order_id', 'customer_id', 'store_id', 'ordered_at'], rows: BND.rows.map(function (r) { return [r[0], r[1] + ' to ' + r[2], r[3] + ' to ' + r[4], r[5] + ' to ' + r[6], r[7] + ' to ' + r[8]]; }), chg: [], trk: -1 }],
            notes: ['These are the numbers a filter is compared with. The next table shows what that decided.']
          },
          {
            say: 'This is what PyIceberg decided for three filters. A filter on one order id or one day opens **1** file. A filter on one customer opens **' + P_CUST.read + '**, because the range of customers is the same in every file.',
            tabs: [{ layer: 'RECORDED', name: 'The files that a plan lists', c: 'mart', cols: ['filter', 'files opened', 'files in the table'], rows: G.table('ice_tour.plan').rows, chg: [], trk: -1 }],
            notes: ['The plan is made from the metadata. No Parquet file was opened to make it.']
          }
        ]
      }),

      B.widget({ id: 'm2-lab-pointer', kind: 'pointerlab', t: 1, src: 'rec', title: 'Lab: which files does a filter open' }),

      B.code({
        id: 'm2-code', t: 2, src: 'rec', title: 'iceberg_tour.py: the table and the readers of its files', file: 'iceberg_tour.py', lang: 'python', code: PY,
        steps: [
          { say: 'The program makes a SQLite catalog, a schema with six columns and a partition rule `day` on `ordered_at`, then appends three days. Press Next.', lines: G.span(PY, /^# 1\. A catalog/, /^table = catalog\.load_table/) },
          { say: 'It counts what is on disk by file name. The data files are the Parquet files, and the manifest lists start with `snap-`.', lines: G.span(PY, /^# 2\. What is on disk/, /^print\('disk: the data files hold/) },
          { say: 'It reads the catalog row with `sqlite3`, not with PyIceberg, and prints the pointer and the previous pointer.', lines: G.span(PY, /^# 3\. The catalog holds one pointer/, /^print\('catalog: the pointer was/) },
          { say: 'It opens the metadata file named by the pointer with `json` and prints the schema, the partition rule and the snapshots.', lines: G.span(PY, /^# 4\. The metadata file/, /^print\('metadata: the table is at snapshot/) },
          { say: 'The manifest list is Avro, so `fastavro` reads it. The partition bounds are little endian integers, and the program turns them into days.', lines: G.span(PY, /^# 5\. The manifest list/, /^    print\('manifest: /) },
          { say: 'One manifest lists a data file with its record count, its size and its bounds. The program decodes the bytes of the bounds.', lines: G.span(PY, /^# 6\. One manifest lists/, /^    print\('entry: ordered_at from/) },
          { say: 'The same decoding for all three manifests gives the bounds table that you saw.', lines: G.span(PY, /^# 6b\./, /^    print\('bounds:/) },
          { say: 'Last, the program asks PyIceberg which files a scan would open for three filters. The answer comes from the metadata, before any data file is read.', lines: G.span(PY, /^# 7\. A query is planned/, /^    print\('plan:/) }
        ],
        note: 'Only the last step uses PyIceberg to read. The steps before it read the files with `sqlite3`, `json` and `fastavro`.'
      }),

      B.cmp({
        id: 'm2-cmp-levels', t: 1, src: 'rec', title: 'The five levels in one table',
        say: 'The chain on one screen, with the file of each level in the recording. Press Next to read what a reader does at each level.',
        cols: ['Level and its file', 'What it holds', 'What a reader does with it'],
        hl: 2,
        rows: [
          ['Catalog: a row in `catalog.db`', 'The pointer `' + PTR + '` and the previous pointer', 'Finds the current metadata file'],
          ['Metadata: `' + PTR + '`', IT.columns + ' columns with ids, the partition rule, ' + SNAP.rows.length + ' snapshots, the history', 'Picks the snapshot to read'],
          ['Manifest list: `snap-s3-0-u5.avro`', IT.list_names + ' manifests, each with a partition range', 'Skips manifests that cannot match'],
          ['Manifest: `u5-m0.avro`', 'One data file, with its rows, its size and the bounds of each column', 'Skips files that cannot match'],
          ['Data file: `' + IT.entry.file.split('/').pop() + '`', n(IT.entry.records) + ' rows in ' + n(IT.entry.bytes) + ' bytes of Parquet', 'Reads the rows']
        ],
        steps: [
          { upto: 2, say: 'The first two levels answer **which version** of the table to read. The catalog says where the metadata is, and the metadata says which snapshot is current. Every commit changes both: a new metadata file and a new pointer.' },
          { upto: 5, say: 'The last three levels answer **which files** to read. In the recording each load added one manifest, one manifest list and one data file, and the older ones were named again by the newest list. The statistics at the last two levels are what let a reader skip work.' }
        ]
      }),

      B.quiz({
        id: 'm2-q-pointer', t: 1, src: 'rec',
        q: 'What does the catalog store for the Brewline orders table in the recording?',
        opts: [
          { t: 'One pointer to the current metadata file, and the pointer from before the last commit', fb: '' },
          { t: 'The list of the data files of the table', fb: 'The list of data files is in the manifests. The catalog row holds one path and one earlier path.' },
          { t: 'The schema and the partition rule', fb: 'They are in the metadata file that the pointer names, not in the catalog.' },
          { t: 'A copy of the rows, for fast reads', fb: 'The catalog holds no rows. The rows are in the Parquet files.' }
        ],
        ok: 0,
        why: 'The row holds `' + IT.pointer + '` and `' + IT.previous + '`. That is all. The schema, the snapshots, the manifests and the data files are reached through the pointer. A commit swaps this one value, and that is why a commit shows a reader all of a change or none of it.'
      }),

      B.quiz({
        id: 'm2-q-skip', t: 1, src: 'rec',
        q: 'A dashboard filters the orders table on `customer_id = 7`. The table has three files, one for each day, and the manifests keep the smallest and largest value of every column. How many files does the plan list?',
        opts: [
          { t: P_CUST.read + ' of ' + P_CUST.total + ' files', fb: '' },
          { t: '1 of 3 files, because the statistics rule out the others', fb: 'Each file holds customers 1 to 25, so the range of every file contains 7. A range can rule a file out only when 7 is outside it.' },
          { t: '0 of 3 files, because the customer is not in the metadata', fb: 'The metadata holds the smallest and the largest customer id of each file, not the list of customers. A file whose range contains 7 may hold customer 7.' },
          { t: 'Only the newest file, because the manifest list puts it first', fb: 'The order of the manifest list is not a filter. The reader decides from the ranges.' }
        ],
        ok: 0,
        why: 'The recording lists **' + P_CUST.read + '** of **' + P_CUST.total + '** files for `customer_id = 7`, **' + P_ID.read + '** of **' + P_ID.total + '** for `order_id = 75`, and **' + P_DAY.read + '** of **' + P_DAY.total + '** for one day of `ordered_at`. The smallest and the largest value help when the files hold **different ranges**. The orders of one day sit in one file and the order ids do not overlap, so those filters skip. Every file holds every customer, so the customer filter skips nothing.'
      }),

      B.order({
        id: 'm2-ord', t: 1, q: 'Put the steps of an Iceberg commit in the order that keeps readers safe.',
        items: [
          'Write the new data files',
          'Write a manifest that lists them',
          'Write a manifest list for the new snapshot',
          'Write a new metadata file that names the new snapshot',
          'Replace the catalog pointer with the new metadata file'
        ],
        why: 'Every step before the last one writes a **new file** that nobody reads yet, because no pointer names it. The swap of the pointer is the commit. In the recording of mission 7 a writer was killed before the swap. It left **' + RC.crash.left + '** on disk, and the table read the same **' + RC.crash.rows + '** rows as before. A writer that swapped the pointer first would leave a table that names files that do not exist.'
      }),

      B.bug({
        id: 'm2-bug-order', t: 1, q: 'This function commits a change to a table. Click the line that makes the new snapshot visible too early.',
        file: 'commit.py', lang: 'python',
        code: 'def commit(catalog, table, new_files):\n    metadata = write_metadata(table, new_files)\n    catalog.swap_pointer(table, metadata.path)\n    write_files(new_files)\n',
        bad: [3],
        hint: 'A reader follows the pointer from the moment it changes. What exists at that moment?',
        why: 'After line 3 a reader follows the new pointer to a metadata file that names manifests and data files that **do not exist yet**. The read fails, or it finds nothing. The safe order writes every file first and replaces the pointer **last**. The recording shows the safe order from the other side: a writer killed before the swap left **' + RC.crash.left + '**, and the table still read **' + RC.crash.rows + '** rows.',
        fix: 'def commit(catalog, table, new_files):\n    write_files(new_files)                                # data files, manifest, manifest list\n    metadata = write_metadata(table, new_files)          # a new metadata file\n    catalog.swap_pointer(table, metadata.path)           # the commit: one step, and last\n',
        cheer: 'Files first, pointer last.'
      }),

      B.talk({
        id: 'm2-transforms', t: 2, src: 'docs', title: 'Hidden partitioning and the transforms',
        say: 'The table of this mission is partitioned by the day of `ordered_at`. Iceberg calls this hidden partitioning. Press Next for each point.',
        items: [
          ['Hidden partitioning', 'An Iceberg partition is a **transform of a column**, such as `day(ordered_at)`. The rule is stored in the metadata. A query filters on `ordered_at`, and the engine applies the rule. In the recording the table has ' + IT.columns + ' columns, and none of them is `ordered_day`.', 'The rule is in the table, not in the query.', 'think'],
          ['The transforms', '`identity` keeps the value. `year`, `month`, `day` and `hour` cut a timestamp. `bucket(N, column)` hashes a value into one of N groups. `truncate(W, column)` keeps the first W characters of a string or rounds a number down. The Iceberg documentation lists them. I used `day` only.', 'Choose the transform for the filter you see most.', 'happy'],
          ['More than one rule', 'A table can have several partition fields, for example `day(ordered_at)` and `bucket(8, store_id)`. Each file then belongs to one value of each field. More rules mean more folders and smaller files.', 'Each rule multiplies the folders.', 'think'],
          ['Hive-style tables', 'In a Hive-style table the partition is a real column and a folder name. A query must filter on that column to skip folders, and a query that filters on the time alone reads everything. This is the difference that people mean by "hidden".', 'In Hive style you must know the layout.', 'cheer']
        ],
        cols: 2
      }),

      B.decide({
        id: 'm2-dec-part', t: 2, src: 'rec', title: 'Decision: how do you partition the orders table?',
        scenario: 'Brewline loads orders into an Iceberg table all day. Most dashboards filter on the time of the order. A few reports look at one customer. The table will hold years of orders. You can choose the partition rule now. What do you set?',
        opts: [
          { t: '`day(ordered_at)`', d: 'The recorded table uses this. One folder and one manifest range for each day, and a filter on `ordered_at` for one day lists **' + P_DAY.read + '** of **' + P_DAY.total + '** files.', lose: 'A report for one customer still opens every day in its range. In the recording `customer_id = 7` listed **' + P_CUST.read + '** of **' + P_CUST.total + '** files.' },
          { t: '`hour(ordered_at)`', d: 'A finer cut for filters on a time of day.', lose: 'Twenty four times more folders. At the rate of the recording, **' + (BND.rows[0][2] - BND.rows[0][1] + 1) + '** orders a day, an hour holds about **2** orders, and the files become tiny. Mission 6 measures what many small files cost.' },
          { t: '`bucket(16, customer_id)` alone', d: 'A customer filter lists about one file in 16.', lose: 'A filter on the day can no longer skip by partition, and the files of every day share the same 16 folders.' },
          { t: '`identity(status)`', d: 'The simplest rule to explain.', lose: 'In the recorded files the lower and the upper bound of `status` are both `PLACED`. A column with one value splits nothing.' }
        ],
        pick: 0,
        why: 'Partition by the column that most queries filter on, with a transform that gives files of a useful size. For a time column that is usually the **day**. Iceberg keeps the rule in the metadata, so analysts filter on `ordered_at` and never learn the folder layout. If customer reports matter later, add a second rule or sort the data. A new rule applies to new files, and mission 5 records what happens to the old ones.',
        when: 'If most queries filter on a key and not on time, put a `bucket` on the key first. If the table is small, leave it unpartitioned and let the statistics in the manifests do the work.'
      }),

      B.incident({
        id: 'm2-inc-moved', t: 2, src: 'rec', title: 'Incident: the orders table does not load after the warehouse moved', time: '08:15',
        alert: '**The nightly job fails with `FileNotFoundError` when it loads `sales.orders`. It worked on Friday.** The platform team copied the warehouse folder to a new location over the weekend. This case is built from the recorded move of mission 8.',
        clues: ['The files of the table are all in the new folder, and the data is intact', 'The error names a metadata file under the **old** path', 'The catalog still has one row for `sales.orders`', 'A Delta table that was moved in the same way read **' + AD.move.delta_rows + '** rows from its new folder (recorded in mission 8)'],
        opts: [
          { t: 'Read the catalog row. The pointer still holds the old absolute path, so every reader asks for a file that is not there. Repoint the catalog to the new metadata file, then check the paths inside the metadata too', fb: '' },
          { t: 'Run the job again, because a retry fixes a missing file', fb: 'The file is not late. It is under another path. A retry reads the same pointer and fails in the same way.' },
          { t: 'Drop the table in the catalog and create it again', fb: 'A new table starts empty and has no history. The data files and the metadata are intact: only the pointer is wrong.' },
          { t: 'Copy the folder back to the old place so that both paths work', fb: 'Two copies of one table drift apart after the next commit, and a catalog row can name only one of them.' }
        ],
        best: 0,
        why: 'In the recording the move left the catalog row pointing to `' + AD.move.catalog_points + '`, and the table failed to load with `' + AD.move.iceberg_error.split(':')[0] + '`. The path of the pointer is absolute, and so are the paths in the metadata, the manifest list and the manifests: you saw `file:///work/` in all four screens of this mission. A table that moves needs the pointer **and** the paths changed together.',
        checks: [
          ['Read the catalog row', 'The pointer names the old folder. It is the single place where every reader starts.'],
          ['Open the metadata file in the new folder', 'The `location`, the `manifest-list` paths and the paths inside the manifests are absolute. Check what they name.'],
          ['List what is left in the old folder', 'If a copy is still there, it is a stale table. Make sure that no job writes into it.'],
          ['Choose the repair', 'Either move the table back, or repoint the catalog and make the paths in the metadata match the new folder. The Iceberg documentation describes a way to rewrite paths. I did not run it, so test a read before any write.']
        ],
        tell: 'The load fails because the table moved and the catalog still points to the old folder. The data and the history are safe. I will repoint the catalog, check the paths inside the metadata, and test a read before any job writes. Moves of a table will go through the catalog from now on.',
        prevent: ['Treat the **location of a table** as part of the catalog, and change both together', 'Test a **read** of the new location before any job writes to it', 'Write down every place that holds an absolute path: the catalog row, the metadata, the manifest lists and the manifests']
      }),

      B.qa({
        id: 'qa-iceberg-structure', t: 1, tag: 'Iceberg', secs: 90,
        q: 'How does an Iceberg table keep track of its data files?',
        pts: ['The catalog holds one pointer', 'The metadata file lists schema, rule and snapshots', 'Each snapshot names a manifest list', 'Manifests list the data files with statistics', 'A commit writes new files and swaps the pointer'],
        short: 'An Iceberg table is a chain of files with one pointer at the start. The **catalog** holds a pointer to the current **metadata file**. That file lists the schema, the partition rule and every snapshot. Each snapshot names one **manifest list**, the list names **manifests**, and each manifest lists **data files** with their size, their row count and the smallest and largest value of each column. In my recording of three loads the catalog pointed to the fourth metadata file, the current snapshot named **' + IT.list_names + '** manifests, and the folder held **' + IT.tree_size + '** files: **' + IT.data_files + '** data files, **' + IT.metadata_files + '** metadata files, **' + IT.manifest_lists + '** manifest lists and **' + IT.manifests + '** manifests. A reader follows the chain, skips what a filter rules out and opens the rest. A commit writes new files and replaces the pointer.',
        fu: [['Where is the schema?', 'In the metadata file, with an id for each column. The Parquet files hold the data, and the table says what the columns are.'], ['What changes on a commit?', 'A new metadata file, a new manifest list and at least one new manifest, and the catalog pointer. The older metadata files stay: the recorded folder kept all ' + IT.metadata_files + '.']],
        trap: 'Saying that the catalog stores the list of files. It stores one pointer.',
        real: 'Name an Iceberg table that you worked with, and say where its metadata folder was.'
      }),

      B.qa({
        id: 'qa-iceberg-commit', t: 2, tag: 'Iceberg', secs: 90,
        q: 'How does a commit work in Iceberg, and what makes it atomic?',
        pts: ['Write data files, manifest, manifest list and metadata first', 'Replace the catalog pointer in one step', 'A reader sees the old pointer or the new one', 'A failed writer leaves unlisted files, not a broken table'],
        short: 'A writer first writes everything that is new: the data files, a manifest that lists them, a manifest list for the new snapshot and a new metadata file that names it. No reader sees these files, because no pointer names them yet. The last step is the **replacement of the catalog pointer** from the old metadata file to the new one, and that one step is the commit. A reader sees the old table or the new table. In my recording the row held `' + PTR + '` and, before the last commit, `' + PREV + '`. A writer that was killed before the swap left **' + RC.crash.left + '** and the table read the same **' + RC.crash.rows + '** rows as before. If another writer replaced the pointer first, the swap is refused and the writer has to retry. The catalog must therefore be able to replace a value only if it still holds the value that the writer started from.',
        fu: [['What if two writers commit at once?', 'One swap wins. The other is refused because the table changed, and it retries on top of the new state if its change does not conflict. Mission 7 records both cases with the error messages.'], ['Why does the catalog matter so much?', 'It is the one place where a change has to be atomic. Object stores may not offer an atomic replace of a value, so the format asks the catalog for it. If a catalog cannot do it, two writers can both believe that they won (documentation).']],
        trap: 'Saying that a commit locks the table. A commit is a swap, and readers are never blocked.',
        real: 'Describe a write that failed halfway, and what the table looked like afterwards.'
      }),

      B.qa({
        id: 'qa-iceberg-pruning', t: 2, tag: 'Iceberg', secs: 90,
        q: 'How does Iceberg skip data files without opening them?',
        pts: ['The manifest list keeps a partition range for each manifest', 'The manifest keeps the smallest and largest value of each column for each file', 'Hidden partitioning: filter on the source column', 'It works when the files hold different ranges', 'A customer filter opened every file'],
        short: 'It keeps statistics at two levels. The manifest list holds the range of the partition values of each manifest, so a reader skips whole manifests. Each manifest holds the smallest and the largest value of every column for each data file, so a reader skips files whose range cannot contain the value. In my recording a filter on `order_id = 75` listed **' + P_ID.read + '** of **' + P_ID.total + '** files, and a filter on one day of `ordered_at` listed **' + P_DAY.read + '** of **' + P_DAY.total + '**. A filter on `customer_id = 7` listed **' + P_CUST.read + '** of **' + P_CUST.total + '**, because every file held customers 1 to 25 and every range contained 7. Skipping works when the files hold different ranges of the column. To help a customer filter, change the layout: sort the data, or add a bucket rule. The partition is a transform of a column, so a query filters on `ordered_at` and the engine applies the rule. That is hidden partitioning.',
        fu: [['What is hidden partitioning?', 'The partition is a transform of a source column, stored in the metadata. Analysts filter on the source column and need not know the layout. In a Hive-style table they must filter on the partition column.'], ['Does an engine read the Parquet footer too?', 'It may, once it opens a file. The statistics in the manifests save the open itself, which is the expensive part on object storage (documentation).']],
        trap: 'Saying that statistics always skip files. They skip only when the ranges differ, and a column spread over every file skips nothing.',
        real: 'Describe a query that was slow because it opened every file, and what you changed in the layout.'
      }),

      B.qa({
        id: 'qa-iceberg-manifests', t: 2, tag: 'Iceberg', secs: 75,
        q: 'Why does Iceberg have manifest lists and manifests, and not one list of files?',
        pts: ['A commit adds one manifest and names the old ones again', 'A small write rewrites little metadata', 'Manifests carry statistics for each file', 'The list carries a range for each manifest', 'Many small commits make many small manifests'],
        short: 'One list of every file would be written again in full on every commit, and it would grow with the table. With manifests, a commit writes **one** new manifest for the files it adds and a new manifest list that names the new manifest and the old ones. In my recording three loads gave **' + IT.manifests + '** manifests, one for each load, and the list of the last snapshot named all of them: nothing was written again. The list also keeps a partition range for each manifest, so a reader can skip manifests before it opens them. The cost is that many small commits make many small manifests. In my other recording **' + HE.stream.snapshots + '** appends gave **' + HE.stream.manifests + '** manifests, and a query for one day opened **' + HE.stream.opens + '** of **' + HE.stream.files + '** files. Mission 6 shows how a rewrite and an expiry bring that down.',
        fu: [['What happens to the old manifests?', 'They stay while any snapshot names them. After the snapshots are expired and the files are cleaned up, they can go. Mission 6 records what stays on disk at each step.']],
        trap: 'Saying that the manifests hold the data. They hold paths and statistics, and the rows stay in the Parquet files.',
        real: 'Tell about a table that became slow to plan, and what you found in its metadata.'
      }),

      B.recap({
        id: 'm2-recap', n: 2, badge: 'Pointer Follower', color: '#0369A1',
        pts: [
          'An Iceberg table is a chain: **catalog pointer**, **metadata file**, **manifest list**, **manifests**, **data files**. Three days of orders made **' + IT.tree_size + '** files.',
          'The catalog holds one pointer: `' + PTR + '`, and `' + PREV + '` before the last commit. A commit writes new files and then replaces the pointer in one step.',
          'The metadata holds the schema with column ids, the partition rule and every snapshot. Each commit made a new metadata file, so the folder kept **' + IT.metadata_files + '**.',
          'A manifest keeps the rows, the size and the smallest and largest value of each column for each data file. `order_id = 75` listed **' + P_ID.read + '** of **' + P_ID.total + '** files, and `customer_id = 7` listed **' + P_CUST.read + '** of **' + P_CUST.total + '**.',
          'Every path in the chain is absolute, so a table that moves needs the pointer and the paths changed together.'
        ],
        lines: [
          'I can follow an Iceberg table from the catalog to a data file and name each level.',
          'I can say what a commit changes, and why a reader never sees half of one.',
          'I can say when a filter skips files and when it opens all of them.'
        ]
      })
    ]
  });
})();
