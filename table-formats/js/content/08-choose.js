/* Mission 8: adopt the files that you already have, move a table, and choose a format.
   Every recorded number comes from js/real.js: what adopt.py printed, and the counts that the earlier missions recorded for the review page.
   Catalogs, engines, Hudi, UniForm and XTable did not run. The scenes about them say so, and their claims come from the documentation of the projects:
   the Iceberg Spark procedures, the Delta protocol and the Apache XTable readme, read on the day of the recording. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var M = function (k) { return G.meta(k); };
  var AD = C('adopt'), ADL = AD.delta, AIC = AD.iceberg, AST = AD.stray, ADE = AD.delete, AMV = AD.move;
  var LISTED = G.table('adopt.listed');
  var APY = G.file('adopt.py');
  var PL = C('plain'), IT = C('ice_tour'), DT = C('delta_tour'), RP = C('replay');
  var IRW = C('ice_rows'), DRW = C('delta_rows'), IEV = C('ice_evolve'), DEV = C('delta_evolve');
  var IH = C('ice_health'), DH = C('delta_health'), IR = C('ice_race'), DR = C('delta_race');

  /* the lessons rely on these facts in the recording */
  G.expect(AD.plain_files === 3 && AD.plain_bytes === 8564, 'adopt: the plain folder held 3 files and 8564 bytes');
  G.expect(ADL.version === 0 && ADL.operation === 'CONVERT' && ADL.live === 3 && ADL.rows === 150 && ADL.same_bytes === true && ADL.log_files === 1 && ADL.stats === true && ADL.paths === 'relative' && ADL.opens === 1 && ADL.of === 3, 'adopt: the Delta conversion');
  G.expect(AIC.snapshots === 1 && AIC.operation === 'append' && AIC.added === 3 && AIC.rows === 150 && AIC.own_files === 0 && AIC.same_bytes === true && AIC.paths === 'full' && AIC.no_ids === true && AIC.mapping_entries === 6 && AIC.opens === 1 && AIC.of === 3, 'adopt: the Iceberg add_files');
  G.expect(LISTED.rows.length === 3 && LISTED.rows.every(function (r) { return r[1] === 50 && /^lake\/plain\/day=2026-03-0[1-3]\/part-0\.parquet$/.test(r[0]); }), 'adopt: the manifest lists the three plain files with 50 records each');
  G.expect(AST.delta_on_disk === 4 && AST.delta_listed === 3 && AST.delta_rows === 150 && AST.iceberg_on_disk === 4 && AST.iceberg_listed === 3 && AST.iceberg_rows === 150 && AST.added_snapshots === 2 && AST.added_listed === 4 && AST.added_rows === 200, 'adopt: a plain job that keeps writing');
  G.expect(ADE.error === 'FileNotFoundError' && ADE.where === 'lake/plain', 'adopt: the deleted plain folder');
  G.expect(AMV.delta_rows === 150 && /^FileNotFoundError/.test(AMV.iceberg_error) && /00003-u1\.metadata\.json/.test(AMV.iceberg_error) && AMV.catalog_points === 'lake/iceberg/warehouse/sales/orders' && AMV.edit_loads === true && AMV.edit_error === 'FileNotFoundError' && AMV.edit_where === 'lake/iceberg', 'adopt: the move and the edited catalog row');

  /* the numbers of the earlier missions that the review page quotes */
  G.expect(JSON.stringify(PL.half) === '[50,100,150]' && IT.data_files === 3 && IT.metadata_files === 4 && IT.manifests === 3 && IT.manifest_lists === 3 && DT.log_files === 3 && RP.compared === 10 && RP.differences === 0 && DH.checkpoint.adds === 60 && DH.checkpoint.version === 59, 'the numbers of missions 1 to 3 that the review page quotes');
  G.expect(IRW.delete.files_added === 1 && IRW.delete.files_deleted === 1 && IRW.delete.records_added === 49 && DRW.merge.rows_in === 15 && DRW.merge.updated === 9 && DRW.merge.inserted === 6 && DRW.merge.rows === 155 && IEV.rename.same_files === true && IEV.add.nulls === 150 && IEV.append.filled === 50, 'the numbers of missions 4 and 5 that the review page quotes');
  G.expect(IH.stream.files === 60 && IH.stream.opens === 20 && IH.stream.of === 60 && DH.stream.opens === 20 && IH.rewrite.files === 3 && IH.erase.had === 12 && IH.erase.rows_after === 288 && DH.vacuum.dry_run === 0 && DH.vacuum.deleted === 60 && DH.vacuum.retention === 168, 'the numbers of mission 6 that the review page quotes');
  G.expect(IR.appends.rows === 250 && IR.deletes_same.rows === 247 && IR.deletes_other.rows === 248 && DR.stale.tries === 3 && DR.stale.failed === 3 && IR.schema.same_object_failed === 3, 'the numbers of mission 7 that the review page quotes');

  /* The coding round: one replay of a Delta log that is right and seven that are not, run on nine real logs and two listings of the folder (js/round.js). Nothing in it ran Spark or Iceberg. */
  var RD = G.round, SOL = RD.file('solution'), STARTER = RD.file('starter'), CASE = {};
  RD.cases().forEach(function (c) { CASE[c.id] = c; });
  var WRONG_AT = {
    adds_only: ['delete', 'overwrite', 'restore', 'compaction', 'vacuum', 'checkpoint', 'history'], set_difference: ['restore'], skips_nodata: ['compaction', 'history'],
    first_schema: ['evolve'], no_sort: ['delete', 'overwrite', 'restore', 'compaction', 'evolve', 'vacuum', 'checkpoint', 'history'], reads_every_file: ['checkpoint', 'history'],
    stats_as_object: ['append', 'delete', 'overwrite', 'restore', 'compaction', 'evolve', 'vacuum', 'checkpoint', 'history']
  };
  var ASKS = RD.cases().reduce(function (a, c) { return a + c.asks.length; }, 0);
  function noun(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function answer(e) { return 'version ' + e.version + ': ' + noun(e.files, 'file') + ', ' + noun(e.rows, 'row') + ', ' + noun(e.columns, 'column'); }
  function newest(k, id, listing) { return RD.run(k, id, listing || 'ascending').returned[0]; }
  /* the cases that a wrong replay gets wrong, in words: 7 of 9: delete, overwrite, ... */
  function which(k) {
    var ids = RD.failedCases(k), listings = [];
    RD.failed(k).forEach(function (r) { if (listings.indexOf(r.listing) < 0) listings.push(r.listing); });
    return (ids.length === 9 ? 'All 9' : ids.length + ' of 9: ' + ids.join(', ')) + (listings.length === 1 ? ', with the ' + listings[0] + ' listing only' : '');
  }
  G.expect(RD.checks('solution').length === 18 && RD.failed('solution').length === 0, 'the solution is right on all nine cases with both listings');
  G.expect(RD.order().length === 8 && RD.cases().length === 9 && ASKS === 22, 'eight replays, nine cases and 22 asks');
  G.expect(Object.keys(WRONG_AT).every(function (k) { return JSON.stringify(RD.failedCases(k)) === JSON.stringify(WRONG_AT[k]); }), 'each wrong replay fails the cases that the lesson names');
  var NOSORT = RD.diff('no_sort').added.map(function (l) { return l.trim(); }), WASSORTED = RD.diff('no_sort').removed.map(function (l) { return l.trim(); });
  G.expect(NOSORT.length === 3 && WASSORTED.length === 3 && /^commits = \[/.test(NOSORT[0]) && /^commits = sorted\(/.test(WASSORTED[0]) && /^version = max\(/.test(NOSORT[1]) && WASSORTED[1] === 'version = commits[-1][0]' &&
    NOSORT[2] === 'continue' && WASSORTED[2] === 'break', 'the replay that does not sort differs from the solution in three lines');
  G.expect(RD.failed('no_sort').length === 8 && RD.failed('no_sort').every(function (r) { return r.listing === 'descending'; }), 'the replay that does not sort is right with the ascending listing and wrong in eight cases with the descending one');
  G.expect(CASE.restore.operations.join() === 'WRITE,WRITE,WRITE,DELETE,RESTORE' && CASE.compaction.operations[4] === 'OPTIMIZE' && CASE.vacuum.operations.slice(4).join() === 'VACUUM START,VACUUM END', 'the operations of the restore, compaction and vacuum cases');
  G.expect(CASE.evolve.expected[0].columns === 8 && CASE.evolve.expected[1].columns === 7 && CASE.checkpoint.folder.checkpoint && CASE.checkpoint.folder.last_checkpoint && CASE.history.folder.checkpoint && !CASE.delete.folder.checkpoint, 'the columns of the evolve case and the checkpoint files of two cases');
  G.expect(CASE.delete.expected[0].files === 3 && newest('no_sort', 'delete', 'descending').files === 4 && CASE.restore.expected[0].files === 3 && newest('set_difference', 'restore').files === 2, 'the file counts of the delete and restore cases');
  G.expect(CASE.compaction.expected[0].files === 1 && CASE.compaction.expected[1].files === 4 && CASE.compaction.expected[0].rows === 40 && newest('skips_nodata', 'compaction').files === 4 && newest('skips_nodata', 'compaction').rows === 40, 'the compaction case: four files become one, and the rows stay');
  G.expect(newest('first_schema', 'evolve').columns === 7 && /UnicodeDecodeError/.test(RD.run('reads_every_file', 'checkpoint', 'ascending').said) && /string indices must be integers/.test(RD.run('stats_as_object', 'append', 'ascending').said), 'the first schema, the checkpoint file and the statistics as an object');

  /* the questions of the boss round, in the order of the course. The number is the tier: 1 for everyone, 2 for the senior path. */
  var QA = [
    ['qa-folder-vs-table', 1], ['qa-iceberg-structure', 1], ['qa-delta-log', 1], ['qa-iceberg-commit', 2], ['qa-time-travel', 1], ['qa-cow-vs-mor', 2],
    ['qa-schema-change', 1], ['qa-partition-change', 2], ['qa-small-files', 1], ['qa-expire-vacuum', 1], ['qa-erase-request', 2], ['qa-two-writers', 1],
    ['qa-conflicts', 2], ['qa-isolation', 2], ['qa-adopt-folder', 1], ['qa-move-table', 2], ['qa-catalogs', 2], ['qa-iceberg-or-delta', 1]
  ];

  LAB.addChapter({
    id: 'm8', n: 8, title: 'Adopt, move and choose', short: 'Choose', blurb: 'Turn a folder that you already have into a table, move a table, choose between Iceberg, Delta Lake and the rest, and read a Delta log by hand', minutes: 75,
    focus: ['mon'],
    goals: [
      'Turn a folder of Parquet files into a table without rewriting a file, in both formats.',
      'Say what a plain writer, a deleted folder and a move do to each table.',
      'Choose a format from the engines, the platform and the catalog that you have, and say what you check first.',
      'Answer the table format questions of an interview in two minutes each.',
      'Write the replay of a Delta log from a blank file, and say why each rule is there.'
    ],
    say: 'Brewline has a folder of Parquet files that was written before any table format. This mission adopts it in both formats, breaks the result in three ways, moves the tables, and ends with the choice between Iceberg and Delta Lake and a coding round: read a Delta log by hand.',
    scenes: [
      B.flow({
        id: 'm8-flow', t: 1, src: 'rec', title: 'Adopt the files that you already have', g: 'adopt', legend: true,
        steps: [
          { say: 'Brewline already has three days of orders as plain Parquet files in a folder. You do not have to write them again. Each format can adopt them where they are, and this mission records both. Press Next.', focus: ['pq', 'dl', 'ic'], cap: 'Three Parquet files, already there.' },
          { say: 'Step 1. Delta Lake converts the folder in place. One command writes a log next to the files and lists them. The result is version **' + ADL.version + '** with the operation `' + ADL.operation + '`, and **' + ADL.live + '** live files.', on: ['e1'], focus: ['pq', 'dl'], tags: ['tg_conv'], cap: 'Convert: a log appears in the folder.' },
          { say: 'Step 2. Iceberg registers the same files in a new table. The table keeps its own folder for the metadata, and the metadata lists the files where they are: **' + AIC.added + '** files added in **' + AIC.snapshots + '** snapshot.', on: ['e2'], focus: ['pq', 'ic'], tags: ['tg_add'], cap: 'Add files: a table lists them.' },
          { say: 'Neither format wrote a data file. The program hashed the Parquet files before and after, and the bytes matched in both cases. The Iceberg table folder holds **' + AIC.own_files + '** data files of its own.', focus: ['pq'], tags: ['tg_same'], cap: 'No data file changed.' },
          { say: 'The statistics were already inside the files. A query for `order_id = 75` opens **' + ADL.opens + '** of **' + ADL.of + '** files in Delta Lake and **' + AIC.opens + '** of **' + AIC.of + '** in Iceberg.', focus: ['pq', 'dl', 'ic'], cap: 'The same pruning, from the footers.' }
        ]
      }),

      B.term({
        id: 'm8-term-adopt', t: 1, src: 'rec', title: 'Adopting the files, and what went wrong afterwards',
        say: 'I ran `adopt.py`. It converts a copy of the folder to Delta Lake, registers the same files in Iceberg, lets a plain job write one more file, deletes the plain folder, and moves both tables. Press Next.',
        lines: function () { return G.plain(X('adopt.run')); },
        after: 'Read it in four parts. Convert and add files: no data file was written. A plain job: **' + AST.delta_on_disk + '** files on disk and **' + AST.delta_listed + '** listed. A deleted folder: the Iceberg table failed. A move: Delta Lake read **' + AMV.delta_rows + '** rows, and the Iceberg table did not load.',
        afterKind: 'tip',
        doneSay: 'Adopting is cheap, because nothing is rewritten. The cost is in what still writes, deletes or moves the files.'
      }),

      B.cmp({
        id: 'm8-cmp-adopt', t: 1, src: 'rec', title: 'What each format wrote',
        say: 'The same folder, adopted in both formats. Press Next to read the table.',
        cols: ['What you look at', 'Delta Lake: convert in place', 'Iceberg: add files'],
        rows: [
          ['Where the table state lives', 'In the folder, in a log next to the files', 'In a table folder of its own, with a catalog row'],
          ['What the commit says', 'Version ' + ADL.version + ', operation ' + ADL.operation, AIC.snapshots + ' snapshot, operation ' + AIC.operation + ', ' + AIC.added + ' files added'],
          ['Data files written', 'None. The bytes are the same as before', 'None. The table folder holds ' + AIC.own_files + ' data files'],
          ['How the files are listed', 'By path relative to the folder', 'By full path, in the manifest'],
          ['A query for one order', 'Opens ' + ADL.opens + ' of ' + ADL.of + ' files', 'Opens ' + AIC.opens + ' of ' + AIC.of + ' files']
        ],
        steps: [
          { upto: 3, say: 'Delta Lake keeps its state in the folder, and Iceberg keeps it in a table folder of its own. Each wrote one commit, and neither wrote a data file. The Parquet files are the same bytes in both cases.' },
          { upto: 5, say: 'The files are listed in different ways. The Delta log uses paths relative to the folder, and the Iceberg manifest uses full paths. That difference decides what a move does to each table. A query for one order opened one file of three in both.' }
        ]
      }),

      B.rows({
        id: 'm8-rows-listed', t: 1, src: 'rec', title: 'What the Iceberg manifest lists',
        steps: [
          {
            say: 'The manifest of the new table lists the three files of the plain folder, with **' + LISTED.rows[0][1] + '** records each. The table folder holds metadata and no data. The table depends on the folder that it lists.',
            tabs: [{ layer: 'RECORDED', name: 'Files in the manifest', c: 'stg', cols: LISTED.cols, rows: LISTED.rows, trk: 0 }]
          },
          {
            say: 'The plain files hold no column ids, because a plain writer does not know about them. The table added a name mapping with **' + AIC.mapping_entries + '** entries, one for each column, and it reads the files by column name.',
            tabs: [{ layer: 'RECORDED', name: 'Files in the manifest', c: 'stg', cols: LISTED.cols, rows: LISTED.rows, trk: 1 }],
            notes: ['In mission 5 a rename worked because the files carry column ids. Files that a plain writer made have none, and the mapping stands in for them.']
          }
        ]
      }),

      B.rows({
        id: 'm8-rows-stray', t: 1, src: 'rec', title: 'A plain job keeps writing',
        steps: [
          {
            say: 'A plain job writes day 4 into the folder that was converted. The folder now holds **' + AST.delta_on_disk + '** Parquet files, the log lists **' + AST.delta_listed + '**, and the table still reads **' + AST.delta_rows + '** rows. The log is the table.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake, the converted folder', c: 'ing', cols: ['moment', 'files on disk', 'files listed', 'rows read'], rows: [['After the convert', AD.plain_files, ADL.live, ADL.rows], ['Plain job writes day 4', AST.delta_on_disk, AST.delta_listed, AST.delta_rows]], trk: 1 }]
          },
          {
            say: 'The same job wrote day 4 into the plain folder that the Iceberg table lists. The folder holds **' + AST.iceberg_on_disk + '** files, the table lists **' + AST.iceberg_listed + '**, and it reads **' + AST.iceberg_rows + '** rows. Nothing told the table about the new file.',
            tabs: [{ layer: 'RECORDED', name: 'Iceberg, the table and its plain folder', c: 'stg', cols: ['moment', 'files on disk', 'files listed', 'rows read'], rows: [['After add_files', AD.plain_files, AIC.added, AIC.rows], ['Plain job writes day 4', AST.iceberg_on_disk, AST.iceberg_listed, AST.iceberg_rows], ['add_files for day 4', AST.iceberg_on_disk, AST.added_listed, AST.added_rows]], trk: 1 }]
          },
          {
            say: 'You can register the new file yourself: `add_files` made a second snapshot, and the table lists **' + AST.added_listed + '** files and reads **' + AST.added_rows + '** rows. A plain writer skips the table, so stop it and write through the table.',
            tabs: [{ layer: 'RECORDED', name: 'Iceberg, the table and its plain folder', c: 'stg', cols: ['moment', 'files on disk', 'files listed', 'rows read'], rows: [['After add_files', AD.plain_files, AIC.added, AIC.rows], ['Plain job writes day 4', AST.iceberg_on_disk, AST.iceberg_listed, AST.iceberg_rows], ['add_files for day 4', AST.iceberg_on_disk, AST.added_listed, AST.added_rows]], trk: 2 }]
          }
        ]
      }),

      B.cmp({
        id: 'm8-cmp-move', t: 1, src: 'rec', title: 'Both tables moved to a new folder',
        say: 'Both tables were moved with all their files. Press Next to see which one still reads.',
        cols: ['What you look at', 'Delta Lake', 'Iceberg'],
        rows: [
          ['What the table lists', 'Files by path relative to the table folder', 'Files and metadata by full path, and those are the old ones'],
          ['Reading from the new folder', 'Read ' + AMV.delta_rows + ' rows', 'Failed: no metadata file at the old path'],
          ['After the catalog row is edited', 'Not needed', 'The table loads, and the read fails: files in the old folder are gone']
        ],
        steps: [
          { upto: 1, say: 'The platform team moved both table folders with every file in them. Delta Lake lists its files relative to the table folder. Iceberg lists full paths, and those are the old ones.' },
          { upto: 2, say: 'The Delta table read **' + AMV.delta_rows + '** rows from its new folder. The Iceberg table did not load: `' + AMV.iceberg_error.split(':')[0] + '`, for a metadata file under the old path. The catalog row still pointed to the old folder.' },
          { upto: 3, say: 'Editing the catalog row made the table load, and then the read failed again with `' + AMV.edit_error + '`, for a file under the old folder. The manifests list full paths too (mission 2), so the row alone is not a fix.' }
        ]
      }),

      B.quiz({
        id: 'm8-q-convert', t: 1, src: 'rec',
        q: 'You convert a folder of **' + AD.plain_files + '** Parquet files to a Delta table in place. What happens to the data files?',
        opts: [
          { t: 'Nothing. One commit lists them, and the bytes are the same as before', fb: '' },
          { t: 'They are rewritten into a new layout, with statistics', fb: 'The program hashed the files before and after, and the bytes matched. The statistics came from the footers that were already there.' },
          { t: 'They are copied into the log folder', fb: 'The log holds small JSON files that list the data files. The data files stay where they are.' },
          { t: 'The folder must be empty first, and the files are loaded again', fb: 'A conversion works on a folder that already holds files. Nothing is loaded again.' }
        ],
        ok: 0,
        why: 'The recording shows version **' + ADL.version + '**, the operation `' + ADL.operation + '`, **' + ADL.live + '** live files and **' + ADL.rows + '** rows. The log has **' + ADL.log_files + '** file, and the `add` actions hold statistics from the footers. That is why `order_id = 75` opened **' + ADL.opens + '** of **' + ADL.of + '** files straight away.'
      }),

      B.quiz({
        id: 'm8-q-addfiles', t: 1, src: 'rec',
        q: 'Iceberg `add_files` registered the same **' + AD.plain_files + '** files in a new table. How many data files does the table folder hold of its own?',
        opts: [
          { t: '**' + AIC.own_files + '**. The manifest lists the three files where they are, in the plain folder', fb: '' },
          { t: '3, a copy of each file', fb: 'The table does not copy anything. The recording counted ' + AIC.own_files + ' data files in the table folder.' },
          { t: '1, one merged file', fb: 'Nothing merged the files. The commit was one `' + AIC.operation + '` snapshot with ' + AIC.added + ' added files.' },
          { t: 'It depends on the size of the files', fb: 'The count was ' + AIC.own_files + '. The size of the files did not matter.' }
        ],
        ok: 0,
        why: 'The commit was one `' + AIC.operation + '` snapshot with **' + AIC.added + '** added files. The manifest lists `' + LISTED.rows[0][0] + '` and two more, **' + LISTED.rows[0][1] + '** records each. The data stays in the plain folder, and the program also hashed those files: the bytes were the same as before.'
      }),

      B.quiz({
        id: 'm8-q-stray', t: 1, src: 'rec',
        q: 'A plain job writes day 4 into the folder that you converted to Delta Lake. What does the Delta table read next?',
        opts: [
          { t: '**' + AST.delta_rows + '** rows. The folder holds ' + AST.delta_on_disk + ' Parquet files, but the log lists ' + AST.delta_listed, fb: '' },
          { t: '200 rows, because a reader lists the folder', fb: 'A Delta reader replays the log and reads the files that it lists. It does not list the folder.' },
          { t: 'An error, because one file is not in the log', fb: 'The recording read ' + AST.delta_rows + ' rows with no error. The extra file is ignored.' },
          { t: 'The log gets a new version by itself', fb: 'A plain writer does not commit. The log lists the same ' + AST.delta_listed + ' files.' }
        ],
        ok: 0,
        why: 'The recording shows **' + AST.delta_on_disk + '** files in the folder, **' + AST.delta_listed + '** in the log and **' + AST.delta_rows + '** rows. The log is the table. A job that keeps writing plain files next to it adds files that no commit lists, and the table ignores them.'
      }),

      B.quiz({
        id: 'm8-q-delete', t: 1, src: 'rec',
        q: 'The Iceberg table was made with `add_files`. Somebody deletes the old plain folder, because it looks like a copy. What happens when you read the table?',
        opts: [
          { t: 'The read fails with `' + ADE.error + '`, because the manifest lists files in the folder that is gone', fb: '' },
          { t: 'It reads the copy in the table folder', fb: 'The table folder held ' + AIC.own_files + ' data files of its own. There was no copy.' },
          { t: 'It reads 0 rows, with no error', fb: 'The recording failed with an error that names the folder.' },
          { t: 'The catalog rebuilds the files from its history', fb: 'No history holds the rows. The plain files were the only copy.' }
        ],
        ok: 0,
        why: 'The recording failed with `' + ADE.error + '`: a data file in `' + ADE.where + '` was gone. A table that was made with `add_files` owns no copy of its data. Keep the folder, or rewrite the data into the table with a compaction (mission 6). The Iceberg documentation also warns that later table operations can delete such files (documentation).'
      }),

      B.quiz({
        id: 'm8-q-move', t: 1, src: 'rec',
        q: 'The platform team copies both tables to a new folder and removes the old one. Which table still reads?',
        opts: [
          { t: 'Delta Lake. In the recording its log lists the files relative to the table folder', fb: '' },
          { t: 'Iceberg, because the catalog finds the new folder', fb: 'The catalog row still pointed to the old folder, and the load failed with `' + AMV.iceberg_error.split(':')[0] + '`. After the row was edited, the read failed with `' + AMV.edit_error + '`.' },
          { t: 'Both, because Parquet files do not depend on a path', fb: 'The data files are fine. The Iceberg metadata lists full paths, and those paths were wrong.' },
          { t: 'Neither, because a table format needs a metastore', fb: 'The Delta table has no catalog row, and it read ' + AMV.delta_rows + ' rows from its new folder.' }
        ],
        ok: 0,
        why: 'The Delta table read **' + AMV.delta_rows + '** rows from its new folder. The Iceberg table did not load: its catalog row still pointed to `' + AMV.catalog_points + '`, and the metadata lists full paths. The Delta protocol also allows a full path in an `add` action, so check that your own log lists relative ones (documentation).'
      }),

      B.bug({
        id: 'm8-bug-cleanup', t: 1, q: 'This script adopts the plain folder into an Iceberg table and then cleans up. Click the line that breaks the table.',
        file: 'adopt_orders.py', lang: 'python',
        code: 'table.add_files(files)\nrows = len(table.scan().to_arrow())\nassert rows == 150\n# the plain folder is the old copy now\nshutil.rmtree("lake/plain")\n',
        bad: [5],
        hint: 'Where does the table read its data from?',
        why: 'The manifest lists the three files in `lake/plain`, and the table folder holds **' + AIC.own_files + '** data files. In the recording the read failed with `' + ADE.error + '` after the folder was deleted. The comment on line 4 is the mistake: the plain folder is not a copy, it is the data.',
        fix: 'table.add_files(files)\nrows = len(table.scan().to_arrow())\nassert rows == 150\n# keep lake/plain: the table lists these files\n',
        cheer: 'The table lists the files where they are.'
      }),

      B.order({
        id: 'm8-ord', t: 1, q: 'Put the steps of adopting a live folder in order.',
        items: [
          'Stop the plain jobs that write into the folder',
          'Convert the folder, or register its files in a new table',
          'Compare the files on disk with the files that the table lists, and the row counts',
          'Point the readers at the table',
          'Start the writers again, through the table'
        ],
        why: 'A plain job that keeps writing adds files that the table does not list: **' + AST.delta_on_disk + '** on disk and **' + AST.delta_listed + '** listed in the recording. So the writers stop first and start again last, through the table. The check in the middle compares **' + AD.plain_files + '** files with **' + ADL.live + '** and **' + ADL.rows + '** rows with **' + AIC.rows + '**. The readers move before the writers restart, so that no reader counts the files of a rewrite twice (mission 1).'
      }),

      B.decide({
        id: 'm8-dec-adopt', t: 1, src: 'rec', title: 'Decision: three years of files already in a folder',
        scenario: 'Brewline has three years of orders in about 1,100 daily folders. The files are 100 to 200 MB each, a Spark job writes one folder a day, and the readers are Spark and Trino. You want atomic writes and time travel from now on. What do you do with the old files?',
        opts: [
          { t: 'Adopt them in place, and write every new day through the table. Compare files and rows before you switch the readers', d: 'One metadata commit, and no data is rewritten.' },
          { t: 'Rewrite every file into a new table, and keep the old folder for a month', d: 'A clean start, with a table that owns its files.', lose: 'It moves terabytes to learn nothing new. Files of 100 to 200 MB are a good size already, and the recordings show that adopting costs one commit. Rewrite when the files are tiny or badly laid out (mission 6).' },
          { t: 'Leave the old files alone, and put only new days into the table', d: 'The old data stays untouched.', lose: 'Every query that spans the old and the new days needs two places, and time travel starts on the first day of the table. It fits an archive that nobody reads together with new data.' },
          { t: 'Keep the folder and add a metastore', d: 'Partitions are listed, and nothing else changes.', lose: 'A metastore lists partitions. It adds no commit and no history (mission 1). It fits only when one job writes and no reader needs more than a list of days.' }
        ],
        pick: 0,
        why: 'Both formats adopted the files with no rewrite: one commit with the operation `' + ADL.operation + '` in Delta Lake, one `' + AIC.operation + '` snapshot in Iceberg. The statistics came from the footers, and a query for one order opened **' + ADL.opens + '** of **' + ADL.of + '** files. Compare files and rows, then move the readers, then the writers.',
        when: 'Rewrite instead when the files are tiny or badly partitioned, because the rewrite then pays for itself. If you adopt into Iceberg with `add_files`, keep the plain folder: the table lists the files in it.'
      }),

      B.qa({
        id: 'qa-adopt-folder', t: 1, tag: 'Migration', secs: 90,
        q: 'You have years of Parquet files in a folder. How do you turn it into a table without rewriting the data?',
        pts: ['Delta Lake: convert in place, one commit', 'Iceberg: register the files in a table, one snapshot', 'Stop the plain writers first', 'Compare files and rows, then move the readers', 'Keep the old folder if the table lists it'],
        short: 'Both formats can adopt the files where they are. In **Delta Lake** a conversion writes a log next to the files. In my recording it was version **' + ADL.version + '** with the operation `' + ADL.operation + '`, the **' + ADL.live + '** files were byte for byte the same, and the statistics came from the footers. In **Iceberg**, `add_files` registers the files in a table: **' + AIC.snapshots + '** `' + AIC.operation + '` snapshot, **' + AIC.added + '** files added, and **' + AIC.own_files + '** data files in the table folder, because the manifest lists the files in the plain folder. Then the traps. A plain job that keeps writing adds files that the table does not list: **' + AST.delta_on_disk + '** on disk and **' + AST.delta_listed + '** listed. Delete the plain folder, and an Iceberg table made with `add_files` fails with `' + ADE.error + '`. So I stop the plain writers, convert or register, compare the files on disk with the files listed and the rows, move the readers, and start the writers again through the table.',
        fu: [['What about a Hive table with partitions?', 'Iceberg has procedures named `snapshot` and `migrate` for that, and Delta Lake has `CONVERT TO DELTA` for Parquet tables (documentation). I ran the file level versions of both, not those.'], ['Why do the files need no rewrite?', 'The Parquet footers already hold the smallest and the largest value of each column. In my recording a query for one order opened **' + ADL.opens + '** of **' + ADL.of + '** files in both tables.']],
        trap: 'Saying that you must rewrite all the data, or that nothing can go wrong because no file changes.',
        real: 'Describe a migration to a table format, and how you kept the writers and the readers in step.'
      }),

      B.qa({
        id: 'qa-iceberg-or-delta', t: 1, tag: 'Choosing', secs: 90,
        q: 'Iceberg or Delta Lake: which one would you choose?',
        pts: ['Same base: Parquet, metadata, a commit rule', 'Four facts decide: engines, platform, catalog, how the table is written', 'Check what each engine supports for each format', 'Say what you checked and what you did not'],
        short: 'I start with what they share. Both keep the rows in **Parquet**, and both add metadata that lists the files and a commit rule that changes the list in one atomic step. In my recordings a commit was the swap of a pointer in Iceberg and a new numbered log file in Delta Lake, and both gave a reader one state and refused clashing writers. So the choice is not about whether it works. Four facts decide it. The **engines** that must read and write the table, and what each version of each engine supports for each format (documentation). The **platform** you run on: Delta Lake is the native format on Databricks, and many other engines read and write Iceberg (documentation). The **catalog** that you have or can run. And **how the table is written**: streams, many small commits, merges. I check the first two before I compare features, and I test the pairs of writes that matter. If it is still open, I pick the format that my main engine supports best and write down what leaving would cost.',
        fu: [['What if you need both?', 'Delta UniForm makes a Delta table write Iceberg metadata too, and Apache XTable translates the metadata of a table between formats (documentation). I did not run either, and I would test them on a copy of my own table first.'], ['Which one is faster?', 'I did not measure speed, and it depends on the engine, the file sizes and the maintenance. In my recordings the same layout problem hurt both formats alike: a query for one day opened **' + IH.stream.opens + '** of **' + IH.stream.of + '** files in each.']],
        trap: 'Naming a winner with no word about the engines and the catalog.',
        real: 'Describe how you chose a table format, or how you would defend the choice that you inherited.'
      }),

      B.code({
        id: 'm8-code-adopt', t: 2, src: 'rec', title: 'adopt.py: six parts', file: 'adopt.py', lang: 'python', code: APY,
        steps: [
          { say: 'The setup writes three plain Parquet files, one for each day, into `lake/plain`. They are Parquet files and nothing else: no log and no metadata. Press Next.', lines: G.span(APY, /^HERE = /, /^    pq\.write_table\(shop\.orders\(day\)/) },
          { say: '`fingerprint` lists the Parquet files below a folder with their size and a hash of their bytes. The program hashes the plain folder first: **' + AD.plain_files + '** files and **' + n(AD.plain_bytes) + '** bytes. That hash is how it proves that no file changed.', lines: G.span(APY, /^def fingerprint\(root\)/, /^print\('plain:/) },
          { say: 'Part 1. The program copies the plain folder and converts the copy. It reads the operation from the first log file, counts the live files and the rows, and compares the hashes before and after.', lines: G.span(APY, /^# 1\. Delta/, /^print\('delta: the log has/) },
          { say: 'The `add` actions give the paths and the statistics. A filter on `order_id` counts the files that it would open: **' + ADL.opens + '** of **' + ADL.of + '**.', lines: G.span(APY, /^added = /, /^print\('delta: order_id = 75/) },
          { say: 'Part 2. A new Iceberg table starts empty. `add_files` takes the full paths of the three files and writes one snapshot. The table folder gets metadata only, and the hash of the plain files stays the same.', lines: G.span(APY, /^# 2\. Iceberg/, /^print\('iceberg: the plain files are/) },
          { say: 'The manifest is read back with `inspect.files()`: the paths, the record counts and whether the paths are full. The footers of the plain files hold no column ids, and the table added a name mapping with **' + AIC.mapping_entries + '** entries.', lines: G.span(APY, /^for f in sorted\(table\.inspect\.files/, /^print\('iceberg: the plain files hold/) },
          { say: 'Part 3. A plain writer adds day 4 to both folders. The Delta table reads **' + AST.delta_rows + '** rows, and the Iceberg table reads **' + AST.iceberg_rows + '** until `add_files` runs again for the new file: **' + AST.added_rows + '** rows.', lines: G.span(APY, /^# 3\. A plain job/, /^print\('stray: add_files for the new file/) },
          { say: 'Part 4. Somebody deletes the plain folder. The read raises an error, and the program prints the folder that the missing file was in.', lines: G.span(APY, /^# 4\. Somebody deletes/, /^    print\('delete: the Iceberg table does not read/) },
          { say: 'Part 5. Both tables are built again with `lakes.py` and moved with `shutil.move`. The Delta table opens at its new path. The Iceberg catalog is the SQLite file that moved along, and its row still has the old location.', lines: G.span(APY, /^# 5\. Move both tables/, /^print\('move: the catalog still points/) },
          { say: 'Part 6. The program edits the catalog row to name the new folder. The table loads, and the read fails again, because the manifests list the old full paths.', lines: G.span(APY, /^# 6\. Edit the catalog row/, /^    print\('edit: the read fails/) }
        ],
        note: 'The Delta table is converted from a copy, so that the same plain files can feed Iceberg too. A real conversion works on the folder itself.'
      }),

      B.quiz({
        id: 'm8-q-namemap', t: 2, src: 'rec',
        q: 'The plain Parquet files hold no column ids. What does the Iceberg table do with them after `add_files`?',
        opts: [
          { t: 'It adds a name mapping to its properties and reads the columns of these files by name', fb: '' },
          { t: 'It rewrites the footers of the files to add the ids', fb: 'No file was rewritten. The program hashed the plain files after the call, and the bytes matched.' },
          { t: 'It refuses to read the files, because they have no ids', fb: 'The table read ' + AIC.rows + ' rows with no error.' },
          { t: 'It matches the columns by position', fb: 'The mapping lists each column by name, with its id.' }
        ],
        ok: 0,
        why: 'The footers carry no column ids, and an Iceberg table finds columns by id. The table added the property `schema.name-mapping.default` with **' + AIC.mapping_entries + '** entries, one for each column, and the **' + AIC.rows + '** rows read fine. Files that the table writes itself carry ids, which is why a rename worked in mission 5.'
      }),

      B.talk({
        id: 'm8-talk-catalogs', t: 2, src: 'docs', title: 'Catalogs and engines: documentation',
        say: 'These parts did not run here. The statements are from documentation, so check them for your versions. Press Next.',
        items: [
          ['What an Iceberg catalog does', 'An Iceberg catalog stores the pointer to the current metadata file of each table, and it makes the commit atomic. A catalog can be a Hive Metastore, AWS Glue, a database through JDBC, or a REST service. My recordings used a SQL catalog in a SQLite file. The catalog is also what makes a table known by name.', 'The catalog holds the pointer.', 'think'],
          ['What a Delta Lake catalog does', 'A Delta table is a folder with a log, so a path is enough to read it, and my recordings read the Delta tables by path. A catalog is optional. It gives the table a name and a place for permissions. Engines can register Delta tables in a Hive Metastore, in Glue or in the catalog of a platform.', 'A path can be enough.', 'happy'],
          ['Where a commit needs the catalog or the store', 'In Iceberg the catalog swaps the pointer, so it decides what is safe when two writers commit. In Delta Lake the storage must create the next log file only if it does not exist yet. My recordings used a local disk and a SQL catalog. I did not run an object store (mission 7).', 'The atomic step lives somewhere.', 'wow'],
          ['Engines', 'Spark, Flink, Trino and other engines read both formats, but the support differs by engine, version and feature. A table works for a reader only if it knows the format version and the features that the table uses. In my recordings the Delta table had reader version **' + DT.reader_version + '** and writer version **' + DT.writer_version + '**, and the Iceberg table had format version **' + IT.format_version + '**. Check the support list of each engine, and test on a copy.', 'Support differs by engine and version.', 'think']
        ],
        cols: 2
      }),

      B.cmp({
        id: 'm8-cmp-checks', t: 2, src: 'docs', title: 'Six checks before you choose',
        say: 'These are the checks that I would run before I name a format. They are from my reading and from the recordings, not from a run. Press Next.',
        cols: ['Check', 'What you find out', 'What it can decide'],
        rows: [
          ['Engines', 'Which engines must read and which must write each table, and which versions', 'An engine that cannot write a format rules it out for that job'],
          ['Platform', 'Whether you run on a managed platform with a native format or on open engines over object storage', 'The native format is the best supported one on its platform'],
          ['Catalog', 'Which catalog you have, and which formats it can serve', 'Iceberg needs one for the commit. A Delta table needs one for names and permissions'],
          ['How it is written', 'Appends, streams with many small commits, merges, deletes', 'It decides how often writers clash, and how much compaction you run (missions 6 and 7)'],
          ['Features', 'Row-level deletes, partition changes, time travel, a change feed', 'Compare only the features that your engines support'],
          ['Cost of leaving', 'How hard it is to move to the other format or to plain files', 'The rows are Parquet in both, so the data is not locked in. The metadata is']
        ],
        steps: [
          { upto: 2, say: 'Start with the engines and the platform. They decide who can read and write the table at all, and a feature list means nothing for an engine that cannot use it.' },
          { upto: 4, say: 'Then the catalog and the way the table is written. A stream of small commits needs maintenance and meets conflicts. Missions 6 and 7 gave the numbers.' },
          { upto: 6, say: 'Last, the features and the cost of leaving. The data files are Parquet in both formats, so what binds you is the metadata, the catalog and the features that you use.' }
        ]
      }),

      B.talk({
        id: 'm8-talk-others', t: 3, src: 'docs', title: 'Hudi and the bridges: documentation',
        say: 'These parts did not run here either. The statements come from the documentation of each project. Press Next.',
        items: [
          ['Apache Hudi', 'Hudi is the third widely used open table format. It keeps a timeline of commits and was built around upserts of single records and incremental reads. This course does not cover it, and neither does the library lakehouse project. If a team uses Hudi, ask the same questions: which files, which commit rule, which maintenance.', 'The same questions apply.', 'think'],
          ['Delta UniForm', 'UniForm lets a Delta table also write the metadata that Iceberg readers need, so an Iceberg reader can read the Delta table. It keeps a second set of metadata next to the log and writes it a little later than the commit. It needs column mapping, and the open-source version needs a Hive Metastore. Hudi readers are in preview. Check the limits of your platform.', 'One table, two sets of metadata.', 'wow'],
          ['Apache XTable', 'XTable is an incubating Apache project. It reads the metadata of a table in one format and writes the metadata of another format next to the same data files, across Hudi, Iceberg and Delta Lake. I did not run it, and I would test it on a copy of my own table.', 'A translator of metadata.', 'happy'],
          ['What binds you', 'In the formats of my recordings the rows are plain Parquet files, and after an adoption the bytes were the same as before. What binds you is the metadata, the catalog and the features that you use, so a bridge or a conversion moves metadata, not data.', 'Metadata binds, data does not.', 'cheer']
        ],
        cols: 2
      }),

      B.decide({
        id: 'm8-dec-choose', t: 2, src: 'docs', title: 'Decision: which format for the lake',
        scenario: 'Brewline will run Spark for the pipelines, Trino for the analysts and Snowflake for finance. The platform team asks you to pick the table format for the lake, in one meeting. What do you do first?',
        opts: [
          { t: 'List which engines must read and write each table, check what those versions support for each format, and check which catalog they can all reach', d: 'Two checks and an afternoon of reading.' },
          { t: 'Pick the format with the longest list of features in a comparison table', d: 'Fast, and it feels objective.', lose: 'A feature that none of your engines supports is not a feature for you. Features come after support.' },
          { t: 'Pick the format of the biggest vendor in the room', d: 'The integration is the best supported there.', lose: 'That is right when you run only on that vendor (documentation). With three engines, check what the other two support first.' },
          { t: 'Run both formats for a month on a copy of your largest table', d: 'Real numbers from your own data.', lose: 'A good second step. It costs weeks, so narrow the candidates with the engine and the catalog check first.' }
        ],
        pick: 0,
        why: 'Both formats keep the rows in Parquet and commit in one atomic step, so both work: the recordings of this course show it. What differs is who can read and write them, and through which catalog. An engine that cannot write a format rules it out for that job, and that fact costs an afternoon to check.',
        when: 'If you run on one platform only, pick its native format and write down what leaving would cost. If the choice has to stand against a strong opponent, test the pairs of writes that matter on a copy of your own table, as mission 7 did.'
      }),

      B.decide({
        id: 'm8-dec-move', t: 2, src: 'rec', title: 'Decision: move an Iceberg table to another bucket',
        scenario: 'A 2 TB Iceberg table has to move to a bucket in another account. Readers use it all day, and the old bucket will be deleted at the end of the month. What do you do?',
        opts: [
          { t: 'Stage a copy of the metadata with the old prefix replaced by the new one, copy the files, and register the table in the new catalog (documentation)', d: 'Keeps the history and rewrites no data.' },
          { t: 'Copy the folder and the catalog row, and point the catalog at the new folder', d: 'Two copies and one edit.', lose: 'This is the recorded failure. The metadata lists full paths of the old folder: the load failed, and after the row was edited the read failed with `' + AMV.edit_error + '`.' },
          { t: 'Write the table again in the new bucket with a query', d: 'No path rewrite, and a clean layout.', lose: 'It rewrites every row and starts a new history, so time travel to the old versions is gone. It fits a small table, or a table whose layout you want to change anyway.' },
          { t: 'Do nothing: paths in object storage are portable', d: 'No work.', lose: 'A full path names one bucket. The recording failed for a folder on a local disk, and a bucket name inside a path fails the same way.' }
        ],
        pick: 0,
        why: 'The documentation of Iceberg describes a procedure that stages a copy of the metadata with every full path rewritten from a source prefix to a target prefix. You copy the files with a tool of your own and register the copied table in the catalog (documentation). I did not run it. The recording shows what the plain copy does: **' + AMV.edit_error + '** after the move, even with an edited catalog row.',
        when: 'If the table is small, or its layout is wrong anyway, a rewrite with a query is simpler and gives a clean start. A Delta table that lists relative paths moves with a copy of its folder, as in the recording.'
      }),

      B.incident({
        id: 'm8-inc-stray', t: 2, src: 'rec', title: 'Incident: yesterday is missing from the new table', time: '09:20',
        alert: '**The orders table is missing one day of orders. The old export job says that it ran, and the dashboard reads ' + AST.delta_rows + ' rows where the folder holds files for ' + (AST.delta_on_disk * 50) + '.** This case is built from the recorded plain job after a conversion.',
        clues: ['The folder holds **' + AST.delta_on_disk + '** Parquet files, and the log lists **' + AST.delta_listed + '**', 'The old export job still writes into the folder that was converted', 'The table reads **' + AST.delta_rows + '** rows with no error', 'Nobody committed anything for the new day'],
        opts: [
          { t: 'Stop the old job, make it write through the table, and load the missing day through the table too', fb: '' },
          { t: 'Run the conversion again every night', fb: 'The folder is a table already, and a job that writes plain files is the cause. A second conversion would only hide it. I did not test one, so I cannot say what it would do.' },
          { t: 'Delete the stray file and run the export again', fb: 'The file holds the rows of the missing day, and you may not be able to produce them again. Deleting it loses data.' },
          { t: 'Add a view that reads the whole folder', fb: 'A view over the folder reads files that the table does not list, including files that a later rewrite leaves behind. The two readers would disagree.' }
        ],
        best: 0,
        why: 'The recording shows the same picture: **' + AST.delta_on_disk + '** Parquet files in the converted folder, **' + AST.delta_listed + '** in the log, and **' + AST.delta_rows + '** rows with no error. The log is the table, so a file that nobody committed is invisible. For Iceberg, `add_files` for the new file made **' + AST.added_snapshots + '** snapshots, **' + AST.added_listed + '** listed files and **' + AST.added_rows + '** rows. In both formats the cure is the same: no plain writers.',
        checks: [
          ['Compare', 'Count the Parquet files in the folder and the files that the table lists.'],
          ['Find the writer', 'Which job still writes plain files into the folder?'],
          ['Move the writer', 'Write through the table from now on.'],
          ['Load the missing day', 'Write its rows through the table, or register the file in Iceberg.']
        ],
        tell: 'The table is missing one day because the old export job still writes plain Parquet files into the folder that we converted. The log lists 3 files and the folder holds 4, so the table ignores the new file. I will stop the job, make it write through the table, and load the missing day through the table too.',
        prevent: ['Stop the **plain writers** before you adopt a folder', 'After every adoption, **compare** the files on disk with the files that the table lists', 'Point **readers and writers** at the table, never at the folder']
      }),

      B.qa({
        id: 'qa-adopt-check', t: 2, tag: 'Migration', secs: 90,
        q: 'How do you check that an adoption of existing files worked?',
        pts: ['Files: on disk against listed', 'Rows: folder against table', 'Bytes: hash before and after', 'One filtered read: how many files it opens', 'A difference means a writer outside the table'],
        short: 'I compare four things before I switch a reader. The **files**: on disk and in the table, **' + AD.plain_files + '** and **' + ADL.live + '** in my recording, and **' + AST.delta_on_disk + '** against **' + AST.delta_listed + '** after a plain job kept writing. The **rows**: **' + ADL.rows + '** in the folder and **' + ADL.rows + '** in the table. The **bytes**, when a format claims that it did not rewrite: the program hashed every Parquet file before and after, and they matched in both formats. And a **filtered read**: a query for one order opened **' + ADL.opens + '** of **' + ADL.of + '** files, which shows that the statistics came across. If the numbers differ, I look for a writer that works outside the table before I look at the table.',
        fu: [['What if the counts differ?', 'Find the writer first. A difference means that something still writes outside the table, or that a file was added after the adoption.'], ['Can you run the check again later?', 'Yes, and I would, on a schedule: count the files on disk and the files that the table lists. A growing gap is the alarm.']],
        trap: 'Saying that the adoption worked because the command returned with no error.',
        real: 'Describe how you proved that a migrated table matched its source.'
      }),

      B.qa({
        id: 'qa-move-table', t: 2, tag: 'Migration', secs: 90,
        q: 'How do you move a table to another folder, bucket or account?',
        pts: ['Check how the table lists its files: relative or full paths', 'Delta Lake: copy the folder', 'Iceberg: rewrite the paths, copy, register', 'Editing the catalog row is not enough', 'Or write the table again with a query'],
        short: 'It depends on how the table lists its files. In my recording I moved a Delta table and an Iceberg table to a new folder. The Delta table read **' + AMV.delta_rows + '** rows, because its log lists the files relative to the table folder (the protocol also allows a full path, documentation). The Iceberg table did not load: its catalog row still pointed to the old folder, and the metadata lists full paths. After I edited the row, the table loaded and the read failed with `' + AMV.edit_error + '`, because the manifests list the old paths too. For Iceberg the documented route is to stage a copy of the metadata with the old prefix replaced by the new one, copy the files, and register the table in the new catalog. For a small table the simpler route is to write it again with a query, which costs a rewrite and the history. I did not run the documented procedures.',
        fu: [['Can you just edit the catalog row?', 'No. In my recording the table loaded after the edit and the read still failed, because the manifests list full paths of the old folder.'], ['What about the old folder?', 'Keep it until every reader uses the new table. If it goes first, a table that still lists it fails, as in my recording of a deleted plain folder.']],
        trap: 'Saying that a table is just files, so copying the folder always works.',
        real: 'Describe a table or dataset that you moved between locations, and what broke.'
      }),

      B.qa({
        id: 'qa-catalogs', t: 2, tag: 'Choosing', secs: 90,
        q: 'What is the catalog for, and do you need one?',
        pts: ['Iceberg: it holds the pointer and makes the commit atomic', 'Delta Lake: the log is in the folder, so a path can be enough', 'A catalog gives names and permissions', 'It decides how you move a table', 'One table in two catalogs is dangerous'],
        short: 'In **Iceberg** the catalog holds the pointer to the current metadata file of each table, and it makes the commit atomic: it swaps the pointer only if the table did not move (mission 7). My recordings used a SQL catalog in a SQLite file. Catalogs can be a Hive Metastore, AWS Glue, a database through JDBC or a REST service (documentation). A **Delta Lake** table needs no catalog to be read, because the log is in the table folder: I read my Delta tables by path. A catalog adds names and permissions. Either way, the catalog decides who can see a table and how you move it, so I name the catalog in the design before I name the format.',
        fu: [['What happens if two catalogs point to one Iceberg table?', 'The documentation warns that the same metadata file registered in more than one catalog can lead to missing updates, loss of data and table corruption. It says to use `register_table` only when the table is no longer registered elsewhere, or when you move a table between catalogs (documentation).'], ['Does the catalog hold the data?', 'No. It holds a pointer, and in the Delta case a name. The rows are in Parquet files in your storage.']],
        trap: 'Saying that the catalog stores the data, or that a table format needs no place for its pointer.',
        real: 'Say which catalog your tables use, and what would change if you replaced it.'
      }),

      B.qa({
        id: 'qa-hudi-bridges', t: 2, tag: 'Choosing', secs: 75,
        q: 'What about Hudi, UniForm and XTable?',
        pts: ['Hudi is a third open table format', 'Ask the same three questions of any format', 'UniForm: a Delta table that also exposes Iceberg metadata', 'XTable: translates metadata between formats', 'Test a bridge on a copy before you promise it'],
        short: 'Hudi is a third open table format, built around upserts of single records and incremental reads (documentation). I did not cover it. If a team uses Hudi, I ask the same questions as for the other two: which files make the table, what is the commit rule, and what maintenance does it need. For two formats at once there are two bridges in the documentation. UniForm lets a Delta table also write the metadata that Iceberg readers need. Apache XTable, an incubating project, translates the metadata of a table between Hudi, Iceberg and Delta Lake. Both leave the data files as they are and write metadata. I did not run either, so I would test one on a copy of my own table, with my engines, before I promised anything.',
        fu: [['Is a bridge better than choosing?', 'It suits a transition, or a second engine that reads the other format. It adds a second set of metadata to keep in step, so I would still pick one format as the home of the table.']],
        trap: 'Dismissing a format that you have not used, or promising that a bridge loses nothing.',
        real: 'Tell about a time that two teams needed the same data in two formats, and what you did.'
      }),

      B.challenge({
        id: 'm8-ch', sec: 900, t: 1, title: 'Coding round: read a Delta table by hand', file: 'my_replay.py', lang: 'python',
        say: 'Coding round. Write the replay on paper, or say it out loud, before you open a hint. The solution comes with what a checker said about it on nine real logs and two listings of the folder.',
        q: 'The log is the table, so a reader that can replay it can answer questions without an engine. **Write** a Python function `read_log(log_dir, version=None)` that reads the `_delta_log` folder of a Delta table and says what the table held at one version. `version=None` means the newest version. Use only the standard library.\n\n' +
          'Return a dict with **four keys**:\n\n' +
          '- `version`: the version that you read, as an int.\n' +
          '- `files`: the paths of the live data files as the log writes them, in **sorted** order.\n' +
          '- `rows`: the sum of `numRecords` in the statistics of the live files.\n' +
          '- `columns`: the names of the columns, in order, from the newest `metaData` action up to that version.\n\n' +
          'Three things in a real folder are easy to get wrong. A commit is a file that is named by its version, like `00000000000000000003.json`, and the folder can also hold a **checkpoint** and `_last_checkpoint`, which are not commits. A folder has **no order**: the checker lists it in ascending order on one run and in descending order on the other. And `stats` is a **text** inside the `add` action, not an object.',
        data: [
          { name: 'One commit file: version ' + RD.sample().version + ' of the delete case, one line for each action. The paths show the file name only', mono: false, cols: RD.sample().cols, rows: RD.sample().rows },
          {
            name: 'The nine logs that the checker runs, each with the folder listed in two orders. The last column is the right answer for the newest version', mono: false, cols: ['Case', 'Commits', 'What the log holds', 'Versions asked', 'Newest answer'],
            rows: RD.cases().map(function (c) {
              var e = c.expected[0];
              return [c.title, String(c.operations.length) + (c.folder.checkpoint ? ' and a checkpoint' : ''), c.what, c.asks.map(function (a) { return a === null ? 'newest' : String(a); }).join(', '), answer(e)];
            })
          }
        ],
        starter: STARTER,
        hints: [
          'Keep the live files in a **dict** from the path to the `add` action. An `add` puts a path in, and a `remove` takes it out. Read the lines of a commit in the order that they are written.',
          'The commits are the files that are named by 20 digits and `.json`. Match that name, take the **number** from it, and sort by the number: a checkpoint and `_last_checkpoint` sit in the same folder, and the listing has no order.',
          'Read the commits with a number **up to** `version`, and stop there. With `version=None`, take the highest number that you found.',
          '`stats` and `schemaString` are texts that hold JSON, so parse them with `json.loads` before you read a number or a name. The columns come from the last `metaData` that you read before you stopped.'
        ],
        sol: SOL,
        solSay: 'Compare it with your own. The pieces that matter: only the files named by a version, a sort by that number, a dict of live files, the last metaData, and the statistics read as a text. Your syntax can differ.',
        res: {
          msg: 'what the solution returned on nine real logs, each listed in two orders, run by round/roundlib.py. Nothing ran Spark or Iceberg', mono: false,
          cols: ['Case', 'Newest version', 'Asks right'],
          rows: RD.cases().map(function (c) {
            var r = newest('solution', c.id);
            return [c.title, answer(r), c.asks.length + ' of ' + c.asks.length + ', with both listings'];
          })
        },
        expl: [
          '**Sort the commits by the number in their name.** A folder has no order that code may rely on: some file systems list the names in order and some do not. The checker lists the folder both ways, and a replay that skips the sort is right with the ascending listing and wrong with the descending one. In the delete case the descending listing makes it read version **3** first: the new file joins, the remove finds nothing to take out, and version **0** then adds the old file again. The replay lists **' + newest('no_sort', 'delete', 'descending').files + '** files and the table has **' + CASE.delete.expected[0].files + '**.',
          '**A later add can bring a path back.** In the restore case version **3** deleted an order and removed a file, and version **4** restored the table: it added that same path again. A replay that collects every add and every remove and subtracts at the end loses the file. It lists **' + newest('set_difference', 'restore').files + '** files and the table has **' + CASE.restore.expected[0].files + '**. Apply the actions one at a time, in order, and the last action for a path wins.',
          '**`dataChange` false does not mean that the file list stayed the same.** The compaction replaced **' + CASE.compaction.expected[1].files + '** files of 10 rows with **' + CASE.compaction.expected[0].files + '** file of **' + CASE.compaction.expected[0].rows + '** rows, and every action said `dataChange` false because no row changed. A replay that skips those actions lists **' + newest('skips_nodata', 'compaction').files + '** files where the table has **' + CASE.compaction.expected[0].files + '**, and it still gets the rows right. A reader that only follows the changes between two versions can skip these actions (documentation, not run here). A reader that lists the files cannot, so the replay needs every add and every remove.',
          '**The columns come from the log too.** The evolve case writes a second `metaData` action in version **3**, with **' + CASE.evolve.expected[0].columns + '** columns. The replay keeps the last `metaData` that it reads up to the version: **' + CASE.evolve.expected[1].columns + '** columns at version 2 and **' + CASE.evolve.expected[0].columns + '** at version 3. A replay that keeps the first one returns **' + newest('first_schema', 'evolve').columns + '** at version 3.',
          '**Only the files that are named by a version are commits.** The checkpoint and history cases hold a checkpoint file and `_last_checkpoint` next to the commits. A replay that reads every file that starts with a digit meets the Parquet checkpoint and stops with a `UnicodeDecodeError`. The commits before the checkpoint are still in these folders, so a replay from version 0 gives the right answer, as in the recording of mission 3. Once old commits are cleaned up, a replay has to start from the checkpoint (documentation, not run here).',
          '**The statistics are a text.** `add["stats"]` is a string that holds a JSON document, so `json.loads` comes first. A replay that reads it as an object stops in all **9** cases with `TypeError: string indices must be integers`. The rows come from the log alone: no data file was opened.',
          'The checker does not read your code. It runs `read_log` in a new process for each of the **9** cases and each of the **2** listings. A case asks for two or three versions, **' + ASKS + '** in all, and the checker compares the four values of each answer with what delta-rs says about that version. Any replay that behaves correctly passes. It also ran **seven other replays**: each is wrong where the lesson says, and the one that skips the sort is wrong only with the descending listing.'
        ],
        cx: 'Time: one step for each action of each commit up to the version, so the work grows with the length of the log. The longest case here has **' + CASE.history.operations.length + '** commits, and a table that commits every minute adds **1,440** a day. A checkpoint lets a reader start near the end of a long log. Memory: one dict entry for each live file. No data file is opened, so the size of the data does not matter.'
      }),

      B.term({
        id: 'm8-ch-run', t: 1, src: 'rec', title: 'The checker on a replay that does not sort',
        say: 'This replay is the solution with three lines changed. It passes every case with the ascending listing. Read what the checker says about the descending one.',
        lines: function () { return G.plain(RD.cli('no_sort')); },
        after: 'The change is **three lines** of the solution. `' + NOSORT[0] + '` has no `sorted`, `' + NOSORT[1] + '` replaces `' + WASSORTED[1].replace('version = ', '') + '`, and `' + NOSORT[2] + '` replaces `' + WASSORTED[2] + '`. The replay keeps the commits in the order of the listing. With the ascending listing the order of the listing is the order of the versions, so it is right in all **9** cases. With the descending listing it reads version **3** of the delete case before versions **0** to **2**: the new file joins, the remove finds nothing to take out, and version **0** adds the old file again. It lists **' + newest('no_sort', 'delete', 'descending').files + '** files where the table has **' + CASE.delete.expected[0].files + '**. Only the loads case survives, because it has no remove and one `metaData` action.',
        afterKind: 'warn',
        doneSay: 'A folder has no order. The version in the name is the order.'
      }),

      B.cmp({
        id: 'm8-ch-cmp', t: 2, src: 'rec', title: 'Seven other replays, and what the checker said',
        say: 'A checker that never failed would prove nothing, so I ran seven other replays through it. Each one is the solution with a few lines changed. Press Next.',
        cols: ['The change', 'Cases that it gets wrong', 'What the checker said first'],
        hl: 2,
        rows: RD.order().slice(1).map(function (k) {
          var NAME = {
            adds_only: 'Reads the add actions and ignores the removes',
            set_difference: 'Collects every add and every remove, and subtracts at the end',
            skips_nodata: 'Looks only at the actions with dataChange true',
            first_schema: 'Keeps the first metaData and ignores the later ones',
            no_sort: 'Reads the commits in the order of the listing',
            reads_every_file: 'Reads every file that starts with a digit as a commit',
            stats_as_object: 'Reads the statistics as an object'
          }[k];
          return [NAME, which(k), RD.failed(k)[0].said];
        }),
        steps: [
          { upto: 3, say: 'The first three get the **file list** wrong. Ignoring the removes lists every file that was ever added, in **' + RD.failedCases('adds_only').length + '** of 9 cases. Subtracting at the end loses the file that a restore adds back. Skipping the actions with `dataChange` false misses the compaction, and the ten-version history that holds one.' },
          { upto: 4, say: 'The fourth has the files and the rows right and gets one thing wrong: the **columns**. The first `metaData` wins, so the new column of the evolve case never shows.' },
          { upto: 6, say: 'The next two are about the **folder**. Without a sort the replay is right with one listing and wrong with the other, in **' + RD.failedCases('no_sort').length + '** of 9 cases. Reading every file that starts with a digit stops on the checkpoint file, in the two cases that have one.' },
          { upto: 7, say: 'The last one fails **everywhere**. The statistics are a text, and the checker prints the error of the first ask and counts the others. Run your own replay through the checker early: an error like this one shows on the first run.' }
        ]
      })
    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      B.cheat({
        id: 'm8-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from the recording with PyIceberg ' + M('pyiceberg') + ', delta-rs ' + M('deltalake') + ', DuckDB ' + M('duckdb') + ' and Python ' + M('python') + ' on made-up Brewline orders. The last section is from documentation and did not run. Take a screenshot or print the page.',
        sections: [
          { h: 'A table format in one line', items: [
            'A table format is **metadata** that lists the Parquet files of a table, plus a **commit rule** that changes the list in one atomic step. The rows stay in Parquet',
            'A plain folder has neither. A reader counted **' + PL.half.join('**, **') + '** rows while a job wrote three days of **' + PL.per_day + '** orders',
            'The formats on this page: Apache Iceberg and Delta Lake (run), Apache Hudi (not covered)'
          ] },
          { h: 'Iceberg: a chain of pointers', items: [
            'Catalog, then a **metadata file**, a **manifest list**, **manifests**, and the data files. After 3 commits: **' + IT.metadata_files + '** metadata files, **' + IT.manifest_lists + '** manifest lists, **' + IT.manifests + '** manifests, **' + IT.data_files + '** data files',
            'A commit writes new files and swaps one pointer. Old snapshots stay: time travel read **' + IRW.time_travel.join('**, **') + '** rows',
            'Statistics sit in the manifests, so a query skips files without opening them'
          ] },
          { h: 'Delta Lake: a log', items: [
            'A `_delta_log` folder of numbered JSON files with `add`, `remove`, `metaData`, `protocol` and `commitInfo` actions. Readers replay them',
            'My replay by hand matched delta-rs on **' + RP.compared + '** of **' + RP.compared + '** versions. A checkpoint at version **' + DH.checkpoint.version + '** held **' + DH.checkpoint.adds + '** `add` actions, about **' + DH.checkpoint.kb + '** KB'
          ] },
          { h: 'Change rows and schema', items: [
            'A delete rewrites the files that hold the row: **' + IRW.delete.files_deleted + '** file removed, **' + IRW.delete.files_added + '** added with **' + IRW.delete.records_added + '** rows copied',
            'A merge of **' + DRW.merge.rows_in + '** rows: **' + DRW.merge.updated + '** updated, **' + DRW.merge.inserted + '** inserted, **' + DRW.merge.rows + '** rows after',
            'A new column left **' + IEV.add.nulls + '** nulls in old rows, and the old files stayed. A rename kept the same files: **' + (IEV.rename.same_files ? 'yes' : 'no') + '**'
          ] },
          { h: 'Keep it healthy', items: [
            'A stream of **' + IH.stream.files + '** commits of **' + IH.stream.rows_per_file + '** rows made **' + IH.stream.files + '** files. A query for one day opened **' + IH.stream.opens + '** of **' + IH.stream.of + '**. Compaction rewrote them into **' + IH.rewrite.files + '** files',
            'Expiry and clean up decide how far back time travel goes. Delta `VACUUM`: dry run at **' + DH.vacuum.retention + '** hours deleted **' + DH.vacuum.dry_run + '**, and with the check off it deleted **' + DH.vacuum.deleted + '**',
            'Erasing a customer: **' + IH.erase.had + '** orders gone from the table (**' + IH.erase.rows_after + '** rows left), but the old files hold them until a clean up'
          ] },
          { h: 'Two writers', items: [
            'Optimistic: no lock while a writer prepares. One commit wins. Two appends of 50 orders gave **' + IR.appends.rows + '** rows. Two deletes in different files: **' + IR.deletes_other.rows + '**. In the same file one failed: **' + IR.deletes_same.rows + '**',
            'A retry on a stale table object failed **' + DR.stale.failed + '** of **' + DR.stale.tries + '** times. Reload first',
            'A refused or killed writer leaves files that no commit lists. Count them and clean them up with an age limit'
          ] },
          { h: 'Adopt and move', items: [
            'Delta Lake convert: version **' + ADL.version + '**, operation `' + ADL.operation + '`, **' + ADL.live + '** files, same bytes. Iceberg `add_files`: **' + AIC.snapshots + '** snapshot, **' + AIC.own_files + '** data files in the table folder',
            'A plain job that keeps writing: **' + AST.delta_on_disk + '** files on disk, **' + AST.delta_listed + '** listed. Stop plain writers first, then compare files and rows',
            'Delete the plain folder and the Iceberg table fails. Move the folders: Delta Lake read **' + AMV.delta_rows + '** rows, and the Iceberg table failed even after the catalog row was edited'
          ] },
          { h: 'The coding round: read a Delta log', items: [
            'The commits are the files that are named by their version in **20 digits**, like `00000000000000000003.json`. Sort by that number: a folder has no order. A checkpoint and `_last_checkpoint` are not commits',
            'Apply the actions in order. An `add` puts a path in, a `remove` takes it out, and the last action for a path wins: a restore adds a removed path back',
            '`dataChange` false still changes the file list: a compaction swapped **' + CASE.compaction.expected[1].files + '** files for **' + CASE.compaction.expected[0].files + '** and no row changed',
            'The rows come from the statistics: `json.loads(add["stats"])["numRecords"]`. The columns come from the last `metaData` up to the version'
          ] },
          { h: 'Choose (docs, not run here)', items: [
            'Check first: the **engines** that read and write, the **platform**, the **catalog**, and **how the table is written**',
            'Delta Lake is the native format on Databricks. Many other engines read and write Iceberg. Check the version of each engine',
            'Bridges: UniForm (a Delta table with Iceberg metadata) and Apache XTable (metadata translation). Hudi is the third format',
            'Say what you checked, and what you did not run'
          ] }
        ]
      }),

      B.recap({
        id: 'm8-recap', n: 8, badge: 'Format Chooser', color: '#0369A1',
        pts: [
          'A table format is metadata plus a commit rule over Parquet files. Iceberg is a chain of pointers, and Delta Lake is a log, and both keep the rows in plain Parquet.',
          'You change and keep a table: a delete rewrites files, a new column leaves old files alone, small files cost **' + IH.stream.opens + '** of **' + IH.stream.of + '** files in a query, and expiry and clean up limit time travel.',
          'Two writers commit with no lock: appends go through, and two deletes in one file do not. A retry starts with a reload, and refused writers leave files behind.',
          'You adopt a folder with one commit and no rewrite: version **' + ADL.version + '** in Delta Lake, **' + AIC.snapshots + '** snapshot in Iceberg. A plain writer, a deleted folder or a move can still break the result.',
          'You choose from the engines, the platform, the catalog and the way the table is written, and you say what you checked and what you did not run.',
          'You read a Delta table by hand: sort the commits by the number in the name, let the last action for a path win, take the rows from the statistics and the columns from the last `metaData`.'
        ],
        lines: [
          'I can walk a query from the catalog or the log to a data file.',
          'I can say what a commit, a conflict and a clean up do to the files.',
          'I can adopt a folder, move a table, and defend a choice of format.',
          'I can write the replay of a Delta log and say why each rule is there.'
        ]
      })
    ])
  });
})();
