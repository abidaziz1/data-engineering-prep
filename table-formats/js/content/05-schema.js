/* Mission 5: changing the table itself. A column is an id, a write is checked against the schema, and a new partitioning has a cost.
   Every number in the recorded scenes comes from js/real.js: what iceberg_evolve.py and delta_evolve.py printed, what pyarrow read from a Parquet file, and the Delta log file that plain Python read back.
   Column mapping, type changes and liquid clustering did not run. The scenes about them say so, and every statement there is from documentation. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var IE = C('ice_evolve'), DE = C('delta_evolve'), PL = C('plain');
  var COLS = G.table('ice_evolve.columns'), SPECS = G.table('ice_evolve.specs'), PLAN = G.table('ice_evolve.plan'), DCOLS = G.table('delta_evolve.columns');
  var IPY = G.file('iceberg_evolve.py'), DPY = G.file('delta_evolve.py');

  function text(k) { return X(k).replace(/\n+$/, ''); }
  var L3 = text('delta.evolve.log3');

  /* the columns of the Iceberg table by id: one column of the table for each state of the schema */
  function ids(s) { return s.split(', ').map(function (x) { var p = x.split(' '); return { id: +p[0], name: p.slice(1).join(' ') }; }); }
  var STATES = COLS.rows.map(function (r) { return { step: r[0], cols: ids(r[1]) }; });
  var ALL = [];
  STATES.forEach(function (s) { s.cols.forEach(function (c) { if (ALL.indexOf(c.id) < 0) ALL.push(c.id); }); });
  ALL.sort(function (a, b) { return a - b; });
  function nameAt(state, id) { var c = STATES[state].cols.filter(function (x) { return x.id === id; })[0]; return c ? c.name : 'none'; }
  var IDCOLS = ['id'].concat(STATES.map(function (s) { return s.step; }));
  var IDROWS = ALL.map(function (id) { return [id].concat(STATES.map(function (s, k) { return nameAt(k, id); })); });
  var R6 = ALL.indexOf(6), R7 = ALL.indexOf(7), R8 = ALL.indexOf(8);
  var NEWID = ALL[ALL.length - 1];
  var FIELDS = DE.extra_column.match(/(\d+) vs (\d+)/);
  var TABLE_COLS = DCOLS.rows[0][1].split(', ').length;
  var OLD_FILES = IE.add.files;

  /* the lessons rely on these facts in the recording */
  G.expect(STATES.length === 4 && STATES[0].step === 'start' && STATES[1].step === 'add column' && STATES[2].step === 'rename' && STATES[3].step === 'drop and add', 'four states of the Iceberg schema');
  G.expect(nameAt(0, 6) === 'total_cents' && nameAt(2, 6) === 'amount_cents' && nameAt(1, 7) === 'channel' && nameAt(2, 7) === 'channel' && nameAt(3, 7) === 'none' && nameAt(2, 8) === 'none' && nameAt(3, 8) === 'channel' && NEWID === 8, 'a rename keeps id 6, and a column that is dropped and added moves from id 7 to id 8');
  G.expect(IE.add.rows === 150 && IE.add.nulls === 150 && IE.add.files === 3 && IE.add.schema === 1, 'a new column read as null in the 150 old rows, and the 3 files were the same');
  G.expect(IE.rename.same_files === true && IE.rename.sum === 240000 && IE.rename.old_file_name === 'total_cents' && IE.rename.schema_name === 'amount_cents' && IE.append.new_file_name === 'amount_cents', 'the old file still calls id 6 total_cents, the schema and the new file call it amount_cents, and the sum over the old files is 240000');
  G.expect(IE.append.rows === 200 && IE.append.filled === 50 && IE.append.nulls === 150, 'day 4 added 50 rows with a value in the new column');
  G.expect(IE.drop_add.filled === 0 && IE.drop_add.rows === 200, 'a column that was dropped and added again is filled in no row');
  G.expect(IE.layout.length === 2 && IE.layout[0].spec === 0 && IE.layout[1].spec === 1 && SPECS.rows[0][0] === 0 && SPECS.rows[1][0] === 1 && IE.layout[0].files + IE.layout[1].files === PLAN.rows[0][2], 'two layouts that add up to the files of the plan');
  G.expect(PLAN.rows[0][0] === 'store_id = 3' && PLAN.rows[0][1] === 6 && PLAN.rows[0][3] === 4 && PLAN.rows[0][4] === 4 && PLAN.rows[0][5] === 2 && PLAN.rows[0][6] === 8 && PLAN.rows[1][1] === 12, 'the plan for one store opened the 4 old files and 2 of the 8 new ones');
  G.expect(DE.start.version === 2 && DE.start.rows === 150 && DE.start.writer === 2 && DE.enforce_after.version === 2 && DE.enforce_after.rows === 150, 'the refused writes left version 2 with 150 rows');
  G.expect(FIELDS && +FIELDS[1] === TABLE_COLS + 1 && +FIELDS[2] === TABLE_COLS && TABLE_COLS === 7 && /Cannot cast string/.test(DE.bad_text), 'the batch has one column more than the table, and the text in a number column is refused too');
  G.expect(DE.merge_schema.version === 3 && DE.merge_schema.actions === '1 metaData, 1 add' && DE.merge_schema.nulls + DE.merge_schema.filled === DE.merge_schema.rows && DE.merge_schema.old_files_live === true, 'the schema merge was one commit and the old files stayed live');
  G.expect(DE.constraint.writer_before === 2 && DE.constraint.writer_after === 3 && /1 rows failed/.test(DE.constraint.violation) && DE.constraint.after_rows === 200 && DE.constraint.after_version === 4, 'a constraint raised the writer version and refused one batch');
  G.expect(DE.repartition.actions === '1 metaData, 12 add, 4 remove' && DE.repartition.files_before === 4 && DE.repartition.files_after === 12 && DE.repartition.on_disk === 16 && DE.repartition.old_rows === 200 && DE.repartition.old_version === 4 && DE.repartition.version === 5 && DE.repartition.partition === 'store_id', 'a new partitioning rewrote every file and left the old ones on disk');
  G.expect(/"name": "channel"/.test(L3) && /"mode": "Append"/.test(L3) && /"numRecords": 50,/.test(L3) && /"channel": "counter"/.test(L3), 'the schema merge log holds the channel field, an append and a file of 50 rows');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Changing the table: columns and partitions', short: 'Schema', blurb: 'Add, rename and drop a column, refused writes, constraints and a new partitioning', minutes: 50,
    focus: ['ing'],
    goals: [
      'Say what an added, a renamed and a dropped column do to the data files of an **Iceberg** table.',
      'Explain why a column that is dropped and added again does not get its values back.',
      'Say what **schema enforcement**, a **schema merge** and a **constraint** do in a Delta table.',
      'Compare what a new partitioning costs in Iceberg and in Delta Lake.'
    ],
    say: 'A table changes over the years. This mission shows what a new column, a new name and a new partitioning cost in both formats, on the same orders.',
    scenes: [
      B.flow({
        id: 'm5-flow', t: 1, src: 'rec', title: 'A column is a number', g: 'evolve', legend: true,
        steps: [
          { say: 'In an Iceberg table a column is a number, and the name is a label that the table schema keeps for that number. That is why a rename needs no rewrite. Press Next.', focus: ['qry', 'sch', 'old', 'new'], cap: 'The name is a label.' },
          { say: 'Step 1. A query asks for `amount_cents`. The reader looks the name up in the table schema.', on: ['e1'], focus: ['qry', 'sch'], tags: ['tg_id'], cap: 'The schema maps a name to an id.' },
          { say: 'Step 2. The schema says that id **6** is `' + IE.rename.schema_name + '`. The file of day 1 still calls id 6 `' + IE.rename.old_file_name + '`, so the reader finds the values by the id. In the recording the **' + OLD_FILES + '** old files were not touched.', on: ['e2'], focus: ['sch', 'old'], tags: ['tg_nor'], cap: 'Old files, same id.' },
          { say: 'Step 3. A file written after the rename calls the id `' + IE.append.new_file_name + '`. Two files hold one column under two names, and the reader matches on the id, so the names do not matter.', on: ['e3'], focus: ['sch', 'new'], cap: 'New files, same id.' },
          { say: 'A column that is dropped and added again is a new column. It got id **' + NEWID + '** in the recording, and **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows held a value, because the old values sit under id 7.', focus: ['sch', 'old'], tags: ['tg_drop'], cap: 'A new id for a new column.' }
        ]
      }),

      B.term({
        id: 'm5-term-ice', t: 1, src: 'rec', title: 'Changing the schema of the Iceberg table',
        say: 'I ran `iceberg_evolve.py` on the three-day table. It adds, renames, drops and adds a column, then changes the partitioning. Press Next to read what each change did.',
        lines: function () { return G.plain(X('ice.evolve.run')); },
        after: 'Read the numbers. The new column read as null in **' + IE.add.nulls + '** of **' + IE.add.rows + '** rows, and the data files were the same **' + OLD_FILES + '**. After the rename the file of day 1 still called id 6 `' + IE.rename.old_file_name + '`, and the sum over the old files was **' + n(IE.rename.sum) + '**. The column that was dropped and added again was filled in **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows. The new partitioning made a second layout: **' + IE.layout[0].files + '** old files and **' + IE.layout[1].files + '** new ones.',
        afterKind: 'tip',
        doneSay: 'Adding and renaming a column touched no data file. Dropping a column and adding it again lost its values.'
      }),

      B.rows({
        id: 'm5-rows-ice', t: 1, src: 'rec', title: 'The ids of the columns after each change',
        steps: [
          {
            say: 'Each column has an id. The table shows the schema after each change, one column for each state. Adding `channel` gave it id **7**, and no other id changed.',
            tabs: [{ layer: 'RECORDED', name: 'The columns by id, after each change', c: 'raw', cols: IDCOLS, rows: IDROWS, chg: [[R7, 2]] }],
            notes: ['The six columns of the first schema have the ids 1 to 6.']
          },
          {
            say: 'The rename changed the name of id **6**, and nothing else. The ids 1 to 5 and 7 kept their names.',
            tabs: [{ layer: 'RECORDED', name: 'The columns by id, after each change', c: 'raw', cols: IDCOLS, rows: IDROWS, chg: [[R6, 3]] }]
          },
          {
            say: 'I opened two data files with pyarrow. The shaded row is the file of day 1, written before the rename. It still calls id **6** `' + IE.rename.old_file_name + '`. The file of day 4 calls it `' + IE.append.new_file_name + '`.',
            tabs: [{ layer: 'RECORDED', name: 'What each file and the schema call field id 6', c: 'stg', cols: ['where', 'name of field id 6'], rows: [['File of day 1 (before the rename)', IE.rename.old_file_name], ['File of day 4 (after it)', IE.append.new_file_name], ['The table schema now', IE.rename.schema_name]], trk: 0 }],
            notes: ['The id is stored in the Parquet schema of each data file, as the field id of the column.']
          },
          {
            say: 'Dropping `channel` and adding it again made id **' + NEWID + '**, and not 7. The old values sit in the files under id 7, so the new column finds none of them.',
            tabs: [{ layer: 'RECORDED', name: 'The columns by id, after each change', c: 'raw', cols: IDCOLS, rows: IDROWS, chg: [[R7, 4], [R8, 4]] }],
            notes: ['Documentation: the Iceberg specification says that the id of a dropped column is never used again.']
          }
        ]
      }),

      B.widget({ id: 'm5-lab-evolve', kind: 'evolvelab', t: 1, src: 'rec', title: 'Lab: what does a schema change do to the files' }),

      B.quiz({
        id: 'm5-q-rename', t: 1, src: 'rec',
        q: 'An Iceberg table with **' + OLD_FILES + '** data files has its column `total_cents` renamed to `amount_cents`. What does the rename do to the data files?',
        opts: [
          { t: 'Nothing. A new metadata file says that id 6 is now called `amount_cents`', fb: '' },
          { t: 'It writes the ' + OLD_FILES + ' files again with the new name inside them', fb: 'The recording shows the same files after the rename, and the file of day 1 still calls the column `' + IE.rename.old_file_name + '`.' },
          { t: 'It adds a new column and copies the values into it', fb: 'The id is the same, 6. There is no copy.' },
          { t: 'It renames the files on disk', fb: 'The names of the files hold a day and a random id. They do not hold column names.' }
        ],
        ok: 0,
        why: 'A file knows a column by its id, and the schema maps the id to a name. In the recording the file of day 1 still called id 6 `' + IE.rename.old_file_name + '` after the rename, the sum of `amount_cents` over the old files was **' + n(IE.rename.sum) + '**, and the data files were the same files. A plain folder gave **' + n(PL.rename_sum) + '** where the real total was **' + n(PL.rename_real) + '**, with `union_by_name` on and with no error (another recording).'
      }),

      B.quiz({
        id: 'm5-q-dropadd', t: 1, src: 'rec',
        q: 'In the Iceberg table, **' + IE.append.filled + '** of **' + IE.append.rows + '** rows hold a value in `channel`. The team drops `channel` and adds a column with the same name. How many rows hold a value in the new `channel`?',
        opts: [
          { t: IE.drop_add.filled + ' rows. The new column has a new id, and the old values sit under the old id', fb: '' },
          { t: IE.append.filled + ' rows, because the name matches', fb: 'Iceberg matches a column by its id and not by its name. The new column has id ' + NEWID + '.' },
          { t: IE.append.rows + ' rows, because a new column is filled for every row', fb: 'A new column has no value in the files that exist. It reads as null.' },
          { t: 'The add fails, because the name was used before', fb: 'The add works. The schema lists `channel` with id ' + NEWID + '.' }
        ],
        ok: 0,
        why: 'The recording shows **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows filled. The id went from 7 to ' + NEWID + ', so the reader asked the old files for a column that they do not have. A name that comes back must not pick up old data by accident. If you need the old values, read an older snapshot, as in mission 4.'
      }),

      B.bug({
        id: 'm5-bug-rename', t: 1, q: 'This migration renames `channel` to `source` in an Iceberg table. Click a line that loses the values.',
        file: 'rename_channel.py', lang: 'python',
        code: 'def rename_channel(table):\n    with table.update_schema() as change:\n        change.delete_column("channel")\n    with table.update_schema() as change:\n        change.add_column("source", StringType())\n',
        bad: [3, 5],
        hint: 'What happens to the old values when a column is dropped?',
        why: 'A drop and an add make a **new** column with a new id. In the recording the same pattern left **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows filled, so every old value became invisible. A rename keeps the id, and the values stay.',
        fix: 'def rename_channel(table):\n    with table.update_schema() as change:\n        change.rename_column("channel", "source")   # the id stays, so the values stay\n',
        cheer: 'A rename is one call. A drop and an add is a different column.'
      }),

      B.term({
        id: 'm5-term-delta', t: 1, src: 'rec', title: 'Changing the schema of the Delta table',
        say: 'I ran `delta_evolve.py` on the three-day Delta table. It sends writes that do not fit, merges a new column, adds a constraint and changes the partitioning. Press Next to read what each step did.',
        lines: function () { return G.plain(X('delta.evolve.run')); },
        after: 'Two writes were refused, and the table stayed at version **' + DE.enforce_after.version + '** with **' + DE.enforce_after.rows + '** rows. The merge was one commit: **' + DE.merge_schema.actions + '**. The constraint raised the writer version from **' + DE.constraint.writer_before + '** to **' + DE.constraint.writer_after + '** and refused a batch with one bad total. The new partitioning was a rewrite: **' + DE.repartition.actions + '**.',
        afterKind: 'tip',
        doneSay: 'Delta checks every write against the schema. A change of the schema is a commit that says so.'
      }),

      B.code({
        id: 'm5-log3', t: 1, src: 'rec', title: 'The Delta log of a schema merge', file: '_delta_log/00000000000000000003.json', lang: 'json', code: L3,
        steps: [
          { say: 'This commit appended the **' + DE.merge_schema.filled + '** orders of day 4, which have a column that the table did not have. The `commitInfo` says `WRITE` with the mode `Append`, and it does not mention the schema. Press Next.', lines: [G.at(L3, /^    "commitInfo"/), G.at(L3, /^      \},$/)] },
          { say: 'The `metaData` action is written again. It holds the id of the table, the format and the whole new schema.', lines: [G.at(L3, /^    "metaData"/), G.at(L3, /"schemaString"/)] },
          { say: 'The last field of the schema is `channel`, a nullable string. Nullable is what lets the old rows read as null.', lines: [G.at(L3, /"name": "channel"/) - 2, G.at(L3, /"name": "channel"/) + 3] },
          { say: 'The `add` is the file of day 4. Its statistics hold **' + DE.merge_schema.filled + '** records and a smallest value for `channel`: `app`. The older files are not in this commit. They stay live, and **' + DE.merge_schema.nulls + '** of their rows read as null.', lines: [G.at(L3, /^    "add"/), G.at(L3, /"channel": "app"/)] }
        ],
        note: 'For reading, the recorder opened the `schemaString` and the `stats`, which are JSON texts inside the JSON, and sorted the keys. It replaced the sizes with `<bytes>`, the times with `<ms>` and the random parts of the names with `u1`, `u2`, `u3`.'
      }),

      B.quiz({
        id: 'm5-q-enforce', t: 1, src: 'rec',
        q: 'A nightly load writes a batch with a column that the Delta table does not have. The load has no schema option. What happens?',
        opts: [
          { t: 'The write is refused with a `SchemaMismatchError`, and the table stays at version ' + DE.enforce_after.version, fb: '' },
          { t: 'The column is added, and the batch is written', fb: 'That is what the merge option does. This load did not ask for it.' },
          { t: 'The batch is written without the new column', fb: 'The write does not drop a column for you. It refuses.' },
          { t: 'The batch is written, and the table has a half changed schema', fb: 'The recording shows the same version and the same ' + DE.enforce_after.rows + ' rows after the refused write.' }
        ],
        ok: 0,
        why: 'The recording shows a `SchemaMismatchError`: the batch had **' + FIELDS[1] + '** columns and the table **' + FIELDS[2] + '**. A text value in a number column was refused too, with a cast error. After both, the table was still at version **' + DE.enforce_after.version + '** with **' + DE.enforce_after.rows + '** rows, so nothing half written was visible. Keep this check on in production loads.'
      }),

      B.order({
        id: 'm5-ord', t: 1, q: 'Put the steps of a Delta schema merge in order.',
        items: [
          'A batch arrives with a column that the table does not have',
          'The write has the merge option on, so it is not refused',
          'The writer saves the data file of day 4, with the new column',
          'One commit lists a `metaData` action with the new schema and an `add` action for the file',
          'A reader of the new version reads the older files with null for the new column'
        ],
        why: 'The option decides first: without it the write is refused. The data file comes before the commit, as in every Delta write, and the commit names it. In the recording version **' + DE.merge_schema.version + '** holds **' + DE.merge_schema.actions + '**. The older files were not touched: they stayed live, and **' + DE.merge_schema.nulls + '** rows read as null.'
      }),

      B.cmp({
        id: 'm5-cmp-changes', t: 1, src: 'rec', title: 'What each change did, in both formats',
        say: 'The same kinds of change on the same orders. Press Next to read the table.',
        cols: ['Change', 'Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'],
        hl: 1,
        rows: [
          ['Add a column', 'Schema ' + IE.add.schema + '. The ' + OLD_FILES + ' files are the same, and ' + IE.add.nulls + ' old rows read as null', 'Version ' + DE.merge_schema.version + ': ' + DE.merge_schema.actions + '. The old files stay live, and ' + DE.merge_schema.nulls + ' old rows read as null'],
          ['Rename a column', 'Schema only. The sum over the old files is ' + n(IE.rename.sum) + ', and the files are the same', 'Not recorded. delta-rs 1.7 has no rename call. Column mapping does it (documentation, not run)'],
          ['Drop a column and add the same name', 'A new id, ' + NEWID + '. The new column is filled in ' + IE.drop_add.filled + ' of ' + IE.drop_add.rows + ' rows', 'Not recorded. delta-rs 1.7 has no drop call'],
          ['A write with an extra column', 'Not recorded. PyIceberg checks the schema (documentation)', 'Refused with a schema error. Still version ' + DE.enforce_after.version],
          ['A bad value', 'Not recorded. A column can be required, and the format has no check such as `total_cents > 0` (documentation)', 'The constraint `total_cents > 0` refused a batch with one total of 0. Still version ' + DE.constraint.after_version],
          ['A new partitioning', 'A second spec. The ' + IE.layout[0].files + ' old files keep spec 0, and ' + IE.layout[1].files + ' new files use spec 1', 'A rewrite: ' + DE.repartition.actions + '. Version ' + DE.repartition.old_version + ' still reads ' + DE.repartition.old_rows + ' rows']
        ],
        steps: [
          { upto: 2, say: 'Adding and renaming a column is cheap in Iceberg: the schema changes and no data file does. Delta needs a commit with a `metaData` action for a new column, and delta-rs 1.7 has no rename call.' },
          { upto: 4, say: 'A column that is dropped and added again is a new column in Iceberg. Delta refuses a write that does not match its schema with a `SchemaMismatchError`, and the table stays as it was.' },
          { upto: 6, say: 'Delta also checks values with a constraint. A new partitioning is where the formats differ most: Iceberg adds a second spec and leaves the old files alone, and Delta writes every file again.' }
        ]
      }),

      B.rows({
        id: 'm5-rows-spec', t: 2, src: 'rec', title: 'Two layouts in one Iceberg table',
        steps: [
          {
            say: 'Adding `bucket[4](store_id)` made a second partition spec. The **' + IE.layout[0].files + '** old files keep the layout that they were written with. The new files use spec 1: **' + IE.layout[1].files + '** files for two days in four buckets each.',
            tabs: [{ layer: 'RECORDED', name: 'The partition specs and the files written under each', c: 'stg', cols: ['spec', 'partitioned by', 'files', 'rows'], rows: SPECS.rows.map(function (r, k) { return [r[0], r[1], IE.layout[k].files, n(IE.layout[k].rows)]; }) }],
            notes: ['A file of spec 1 lives in a folder for each bucket, for example `' + IE.layout[1].example + '`.']
          },
          {
            say: 'One query is planned over both layouts. For `store_id = 3` the planner opened all **' + PLAN.rows[0][3] + '** old files and **' + PLAN.rows[0][5] + '** of the **' + PLAN.rows[0][6] + '** new files. No layout is by customer, so `customer_id = 7` opened all **' + PLAN.rows[1][2] + '**.',
            tabs: [{ layer: 'RECORDED', name: 'The files that a plan opens', c: 'mart', cols: ['filter', 'files opened', 'old layout', 'new layout'], rows: PLAN.rows.map(function (r) { return [r[0], r[1] + ' of ' + r[2], r[3] + ' of ' + r[4], r[5] + ' of ' + r[6]]; }) }],
            notes: ['The change helps the files that are written after it. The old files keep spec 0 until something rewrites them.']
          }
        ]
      }),

      B.code({
        id: 'm5-code-ice', t: 2, src: 'rec', title: 'iceberg_evolve.py: five changes to the table', file: 'iceberg_evolve.py', lang: 'python', code: IPY,
        steps: [
          { say: 'This helper opens the Parquet file of one day with pyarrow and looks for a field id in its schema. It returns the name that the file gives the id. Press Next.', lines: G.span(IPY, /^def column_in_file/, /^            return f\.name/) },
          { say: 'A new column is one call inside `update_schema`. The program reads every row and counts the nulls, and compares the list of data files with the list from before.', lines: G.span(IPY, /^# 1\. A new column is metadata only/, /^    all_rows\.num_rows, all_rows\.column\('channel'\)\.null_count/) },
          { say: 'A rename names the old and the new name. The program sums the renamed column over the old files, compares the file list again, and asks the file of day 1 what it calls id 6.', lines: G.span(IPY, /^# 2\. A rename is metadata only too/, /^print\('rename: the file of day 1 still calls field id 6/) },
          { say: 'Day 4 arrives with the new column name and values for `channel`. The table now has **' + IE.append.rows + '** rows, **' + IE.append.filled + '** of them with a value, and the new file calls id 6 `' + IE.append.new_file_name + '`.', lines: G.span(IPY, /^# 3\. Day 4 arrives/, /^print\('append: the file of day 4 calls field id 6/) },
          { say: 'The program drops `channel` and adds it again, in two separate commits. Then it counts the rows that hold a value.', lines: G.span(IPY, /^# 4\. A column that is dropped and added again/, /^print\('drop and add: channel is filled in/) },
          { say: 'The partitioning changes with `update_spec`. Two more days are written, and the program counts the files of each layout.', lines: G.span(IPY, /^# 5\. The partitioning can change too/, /^    print\('layout: spec/) },
          { say: 'A last loop plans two queries and counts the files opened under each layout.', lines: G.span(IPY, /^# 6\. One query is planned over both layouts/, /^        label, len\(planned\), len\(files\)/) }
        ],
        note: 'PyIceberg 0.12 needs `pyiceberg-core` for the bucket transform. The recording pins the versions.'
      }),

      B.code({
        id: 'm5-code-delta', t: 2, src: 'rec', title: 'delta_evolve.py: four changes to the table', file: 'delta_evolve.py', lang: 'python', code: DPY,
        steps: [
          { say: 'The first two writes do not fit: one has an extra column and one has text in a number column. Each raises an error, and the program prints the first line. Press Next.', lines: G.span(DPY, /^# 1\. A write with a column that the table does not have is refused/, /^print\('enforce: the table is still at version/) },
          { say: 'The same write with `schema_mode="merge"` extends the schema in the commit that adds the data. The program reads the actions of that commit and checks that the old files are still live.', lines: G.span(DPY, /^# 2\. The same write with schema_mode merge/, /^print\('merge schema: the %d files of versions 0 to 2/) },
          { say: 'A constraint is a SQL condition that every later write must meet. The program adds one, reads the protocol before and after, and sends a batch with one bad total.', lines: G.span(DPY, /^# 3\. A constraint is checked on every write/, /^print\('constraint: the table is still at version/) },
          { say: 'A new partition column means that the whole table is written again, in `overwrite` mode. The program counts the actions of that commit and the files on disk.', lines: G.span(DPY, /^# 4\. A new partitioning is a new table/, /^print\('repartition: version %d still reads/) }
        ]
      }),

      B.rows({
        id: 'm5-rows-repart', t: 2, src: 'rec', title: 'A new partitioning in Delta is a rewrite',
        steps: [
          {
            say: 'Changing the partition column to `' + DE.repartition.partition + '` rewrote the table. Version ' + DE.repartition.version + ' holds **' + DE.repartition.actions + '**: every row is written again into new files, and the old files only leave the log.',
            tabs: [{ layer: 'RECORDED', name: 'The files before and after the new partitioning', c: 'ing', cols: ['version', 'files in the table', 'rows'], rows: [[DE.repartition.old_version + ', before', DE.repartition.files_before, DE.repartition.old_rows], [DE.repartition.version + ', after', DE.repartition.files_after, DE.repartition.rows]] }],
            notes: ['Version ' + DE.repartition.old_version + ' still reads **' + DE.repartition.old_rows + '** rows, because its files were not deleted. **' + DE.repartition.on_disk + '** data files are on disk until a clean up removes the old ones. Mission 6 shows that clean up.']
          }
        ]
      }),

      B.talk({
        id: 'm5-talk-docs', t: 3, src: 'docs', title: 'Rename, type changes and clustering: documentation',
        say: 'These changes did not run here. The statements are from documentation. Press Next.',
        items: [
          ['Delta column mapping', 'With the table property `delta.columnMapping.mode` set to `name`, a Delta table stores each column under a physical name. A rename or a drop is then a change of the metadata and not of the files. The table needs a newer protocol version, so every reader must support it.', 'Rename without a rewrite.', 'happy'],
          ['Type changes in Iceberg', 'An Iceberg column can be promoted from `int` to `long` or from `float` to `double`, and a `decimal` can get more digits, without a rewrite. Any other change of type needs a new column and a copy of the values.', 'Only wider types.', 'think'],
          ['Liquid clustering in Delta', 'The documentation describes it as a replacement for partition columns and for a fixed sort, and says that the clustering columns can be changed later. I did not run it, so read the documentation of your engine and version before you rely on it.', 'Layout without folders.', 'think'],
          ['What to check', 'The protocol version of the table, and the engines that read it. A feature that an old reader does not know can make the table unreadable for it. My constraint did that in a small way: the writer version went from **' + DE.constraint.writer_before + '** to **' + DE.constraint.writer_after + '**.', 'Check every reader.', 'cheer']
        ],
        cols: 2
      }),

      B.decide({
        id: 'm5-dec-part', t: 2, src: 'rec', title: 'Decision: dashboards now filter by store',
        scenario: 'The `orders` table is partitioned by day and holds **6 months** of data (made-up numbers). Most dashboards now filter by store. Each file of a day holds all **12** stores, so a store filter opens every file of the days that it needs. Two engineers disagree about the fix.',
        opts: [
          { t: 'Add a bucket on `store_id` for new data, and rewrite old days only if people still query them', d: 'No rewrite today, and every new file benefits. In the recording a filter on one store opened **' + PLAN.rows[0][5] + '** of the **' + PLAN.rows[0][6] + '** new files.' },
          { t: 'Rewrite the whole table into the new layout', d: 'One clean layout, and every query benefits.', lose: 'Every file is written again. In the Delta recording that meant ' + DE.repartition.files_before + ' files removed and ' + DE.repartition.files_after + ' added for ' + DE.repartition.rows + ' rows, and the old files stayed on disk. For 6 months of data that is a large job.' },
          { t: 'Keep the layout and sort the rows inside each file by store', d: 'No new folders, and nothing to rewrite today.', lose: 'The statistics of a file still span all 12 stores (mission 3 shows them), so a store filter opens every file of the day. Sorting helps only inside a file.' },
          { t: 'Ask the dashboard team to filter by day only', d: 'No work for the data team.', lose: 'The question is about a store. The cost moves to every dashboard, and it stays.' }
        ],
        pick: 0,
        why: 'A second spec needs no rewrite today, and every new file benefits. Old files keep their layout, as the recording shows: the planner opened all **' + PLAN.rows[0][3] + '** old files and **' + PLAN.rows[0][5] + '** of the **' + PLAN.rows[0][6] + '** new ones. Rewrite the old days that people still query, when they ask for it.',
        when: 'If most queries read old months, the gain comes only after a rewrite of those months, so plan one. If the table is small, rewrite all of it: it is simpler and it costs little. A Delta table has no second spec. There the change is a rewrite, or a different layout such as clustering (documentation).'
      }),

      B.incident({
        id: 'm5-inc-night', t: 2, src: 'rec', title: 'Incident: the nightly load refuses the batch', time: '07:50',
        alert: '**The nightly load of `orders` failed with `SchemaMismatchError: Cannot cast schema, number of fields does not match: ' + FIELDS[1] + ' vs ' + FIELDS[2] + '`.** The source team added a column called `channel` on Friday, and the dashboards miss the orders of the night. This case is built from the recorded refusal.',
        clues: ['The batch has **' + FIELDS[1] + '** columns and the table has **' + FIELDS[2] + '**', 'The table is still at version **' + DE.enforce_after.version + '** with **' + DE.enforce_after.rows + '** rows, so nothing was committed', 'The load code has no schema option', 'Nobody told the data team about the new column'],
        opts: [
          { t: 'Agree the new column with the source team, then write this batch with the schema merge option, and keep the load strict for everything else', fb: '' },
          { t: 'Turn the merge option on for every load from now on', fb: 'It stops this failure and every later one, including a column that appears by mistake or with a typo. The table then changes without anyone deciding.' },
          { t: 'Drop the new column from the batch and load the rest', fb: 'The load passes, and the data of the new column is lost until someone notices. The source team added it for a reason.' },
          { t: 'Retry the job until it passes', fb: 'The batch has the same ' + FIELDS[1] + ' columns on every try. The refusal is not a timeout.' }
        ],
        best: 0,
        why: 'Enforcement did its job. In the recording the refused write left the table at version ' + DE.enforce_after.version + ' with ' + DE.enforce_after.rows + ' rows. The decision about a new column belongs to people. With the merge option one commit added it (version ' + DE.merge_schema.version + ', **' + DE.merge_schema.actions + '**), the older files stayed live, and the **' + DE.merge_schema.nulls + '** old rows read as null.',
        checks: [
          ['Read the error', 'The batch has ' + FIELDS[1] + ' columns and the table has ' + FIELDS[2] + ': one column more.'],
          ['Check the table', 'The version and the row count did not change, so no commit happened.'],
          ['Ask the source team', 'What the column means, and what the older rows should hold.'],
          ['Decide the schema', 'Add the column on purpose, or ask the source to take it out.']
        ],
        tell: 'The nightly load stopped because the source added a column that the table does not have. The table is unchanged: version ' + DE.enforce_after.version + ', ' + DE.enforce_after.rows + ' rows. I agreed the column with the source team and loaded the batch with the schema merge option, so the old rows read as null. The load stays strict. I will ask the source team to announce a new column before they add it.',
        prevent: ['Keep **enforcement on** for production loads, and change the schema in a reviewed step', 'Check the **columns of the source** against a contract before the load starts', 'Agree with the source teams how a **new column** is announced']
      }),

      B.qa({
        id: 'qa-schema-change', t: 1, tag: 'Table formats', secs: 75,
        q: 'What happens to the data files when you add or rename a column in an Iceberg table?',
        pts: ['Nothing: a new metadata file holds the new schema', 'A file knows a column by its id', 'Old rows read as null for an added column', 'Drop and add makes a new id'],
        short: 'Nothing happens to the data files. A schema change is a new metadata file with the new schema, and the catalog pointer moves to it. Iceberg tracks every column by an **id**, and the name is a label in the schema. In my recording an added column read as null in **' + IE.add.nulls + '** of **' + IE.add.rows + '** old rows, and the **' + OLD_FILES + '** data files stayed the same. After a rename the file of day 1 still called id **6** `' + IE.rename.old_file_name + '`, the schema called it `' + IE.rename.schema_name + '`, and the sum over the old files was **' + n(IE.rename.sum) + '**. A column that is dropped and added again is a different column. It got id **' + NEWID + '**, and **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows held a value. For the old values, read an older snapshot.',
        fu: [['Why not match columns by name?', 'A name can change or come back. A plain folder, in which a fourth day used the new name, added up to ' + n(PL.rename_sum) + ' with `union_by_name` on where the real total was ' + n(PL.rename_real) + ', with no error (another recording).'], ['Does a Delta table work the same way?', 'Not by default. In my recording a new column was a commit with a `metaData` action. A rename or a drop needs column mapping (documentation, not run).']],
        trap: 'Saying that a rename rewrites the files, or that dropping and adding a column is a rename.',
        real: 'Tell about a schema change that you made to a live table, and how you checked the old rows.'
      }),

      B.qa({
        id: 'qa-schema-enforcement', t: 1, tag: 'Table formats', secs: 75,
        q: 'What is schema enforcement, and how is it different from schema evolution?',
        pts: ['Enforcement refuses a write that does not match', 'Evolution changes the schema on purpose', 'Delta: the merge option adds a column in the same commit', 'A constraint checks values on every write'],
        short: 'Enforcement means that the table refuses a write that does not match its schema. In my Delta recording a batch with an extra column was refused with a `SchemaMismatchError`: **' + FIELDS[1] + '** columns against **' + FIELDS[2] + '**. A text value in a number column was refused with a cast error. The table stayed at version **' + DE.enforce_after.version + '** with **' + DE.enforce_after.rows + '** rows. Evolution is the other side: you change the schema on purpose. With `schema_mode="merge"` the same write became version **' + DE.merge_schema.version + '** with **' + DE.merge_schema.actions + '**, and the old rows read as null. A **constraint** checks values. `total_cents > 0` refused a batch with one total of 0, and it raised the writer version from **' + DE.constraint.writer_before + '** to **' + DE.constraint.writer_after + '**. Keep enforcement on in production loads and evolve the schema in a reviewed step.',
        fu: [['Why not always merge?', 'A typo or a bad source column would change the table without anyone deciding.'], ['What does the writer version mean?', 'A writer must support that version to write the table. A client that does not is refused (documentation).']],
        trap: 'Saying that the table accepts anything and fixes it later.',
        real: 'Describe a load that failed because the source changed, and what you did about it.'
      }),

      B.qa({
        id: 'qa-partition-change', t: 2, tag: 'Table formats', secs: 90,
        q: 'How do you change the partitioning of a big table?',
        pts: ['Iceberg: a new partition spec, old files keep the old one', 'Delta: a rewrite of the table', 'Iceberg plans over both layouts', 'Rewrite the old data only if it is queried'],
        short: 'It depends on the format. In **Iceberg** you add a field to the partition spec, and only the files that are written afterwards use it. In my recording the new spec had **' + IE.layout[1].files + '** files and the old spec kept its **' + IE.layout[0].files + '**. One query is planned over both layouts: for one store the planner opened all **' + PLAN.rows[0][3] + '** old files and **' + PLAN.rows[0][5] + '** of the **' + PLAN.rows[0][6] + '** new ones. So the gain starts with new data, and old data needs a rewrite. In **Delta Lake** a new partition column is a rewrite of the table. My version **' + DE.repartition.version + '** held **' + DE.repartition.actions + '**, and all **' + DE.repartition.on_disk + '** files stayed on disk until a clean up. For a big table I add the new layout for new data, and I rewrite the old days that people still query.',
        fu: [['What about clustering?', 'Delta liquid clustering and Iceberg sort orders are other ways to lay out data (documentation, not run).']],
        trap: 'Saying that a new layout makes old queries fast at once.',
        real: 'Describe a table that you partitioned again, and what the rewrite cost.'
      }),

      B.qa({
        id: 'qa-rename-drop', t: 2, tag: 'Table formats', secs: 90,
        q: 'How do Iceberg and Delta Lake differ when you rename or drop a column?',
        pts: ['Iceberg: ids, so a rename is a schema change only', 'Delta: column mapping, a newer protocol (documentation)', 'Drop and add in Iceberg makes a new column', 'Check the readers before you change the protocol'],
        short: 'Iceberg tracks columns by id, so a rename is a schema change only. In my recording the sum over the old files was **' + n(IE.rename.sum) + '** after the rename, and the **' + OLD_FILES + '** files were the same. A column that is dropped and added with the same name is a new column: id **' + NEWID + '**, filled in **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows. Delta Lake finds columns by name unless **column mapping** is on. With the property set to `name`, a rename or a drop is a change of the metadata, and it raises the protocol, so every reader must support it (documentation). delta-rs 1.7 had no call for either, so I did not run them. Before you turn it on, list the engines that read the table and check their versions.',
        fu: [['What happens to the old files after a drop?', 'They still hold the column. Nothing removes it until the files are rewritten (documentation).']],
        trap: 'Describing a rename as a change that every engine handles in the same way.',
        real: 'Tell about a column that you renamed in a table that other teams read.'
      }),

      B.recap({
        id: 'm5-recap', n: 5, badge: 'Schema Keeper', color: '#0369A1',
        pts: [
          'An Iceberg column is an **id**, and the name is a label. Adding and renaming touched no data file: **' + IE.add.nulls + '** old rows read as null, and the sum over the old files was **' + n(IE.rename.sum) + '** after the rename.',
          'The file of day 1 still called id 6 `' + IE.rename.old_file_name + '`, and the schema called it `' + IE.rename.schema_name + '`. A column that is dropped and added again got id **' + NEWID + '**, and **' + IE.drop_add.filled + '** of **' + IE.drop_add.rows + '** rows held a value.',
          'Delta refuses a write that does not fit (**' + FIELDS[1] + '** columns against **' + FIELDS[2] + '**) and stays at version **' + DE.enforce_after.version + '**. A schema merge is one commit with **' + DE.merge_schema.actions + '**. A constraint raised the writer version from **' + DE.constraint.writer_before + '** to **' + DE.constraint.writer_after + '**.',
          'A new partitioning is a second spec in Iceberg (**' + IE.layout[0].files + '** old files, **' + IE.layout[1].files + '** new ones) and a full rewrite in Delta (**' + DE.repartition.actions + '**).',
          'Rename and type changes in Delta, and liquid clustering, are documentation. I did not run them.'
        ],
        lines: [
          'I can say what an added, a renamed and a dropped column do to the files.',
          'I can explain enforcement, a schema merge and a constraint.',
          'I can compare what a new partitioning costs in the two formats.'
        ]
      })
    ]
  });
})();
