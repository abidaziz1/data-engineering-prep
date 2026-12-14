/* Mission 6: looking after a table. A stream of small writes, a compaction, expiring versions, vacuum, and an erase request.
   Every number in the recorded scenes comes from js/real.js: what iceberg_health.py and delta_health.py printed, and the Delta log files that plain Python read back.
   The files on disk were counted with plain Python, and the orders of customer 7 in the Parquet files were counted with DuckDB, with no table. Nothing was timed.
   Spark procedures, automatic compaction, deletion vectors and retention settings did not run. The scenes about them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var IH = C('ice_health'), DH = C('delta_health');
  var IS = IH.stream, IR = IH.rewrite, IX = IH.expire, IC = IH.cleanup, IEr = IH.erase;
  var DS = DH.stream, DK = DH.checkpoint, DO = DH.compact, DV = DH.vacuum, DEr = DH.erase;
  var IPY = G.file('iceberg_health.py'), DPY = G.file('delta_health.py');

  function text(k) { return X(k).replace(/\n+$/, ''); }
  /* the three commits around the second vacuum, one JSON object each, written out over several lines for reading */
  var VL_LINES = text('delta.health.vacuum_log').split('\n');
  var VL = VL_LINES.map(function (l) { var i = l.indexOf(': '); return l.slice(0, i) + ':\n' + JSON.stringify(JSON.parse(l.slice(i + 2)), null, 2); }).join('\n');

  /* the removes in the log: the compaction removed some files, and the delete of customer 7 removed some more */
  var REMOVES = DO.removes + DEr.files_removed;
  /* the two vacuum commits that the log gained, and the size of a checkpoint for each live file (computed from the recorded size) */
  var VAC_COMMITS = DV.disk['log files'] - DO.disk['log files'];
  var CP_PER_FILE = Math.round(DK.kb / DK.adds * 10) / 10;
  var CP_100K = Math.round(DK.kb / DK.adds * 100000 / 10000) * 10;

  /* the stages of each format, as the programs printed them */
  var ICE_COLS = ['stage', 'data files listed', 'data files on disk', 'manifests on disk', 'snapshots'];
  var ICE_ROWS = [
    ['60 small appends', IS.files, IS.disk['data files'], IS.disk.manifests, IS.snapshots],
    ['After the rewrite', IR.files, IR.disk['data files'], IR.disk.manifests, IR.snapshots],
    ['After the expiry', IX.of, IX.disk['data files'], IX.disk.manifests, IX.left],
    ['After the clean up', IC.of, IC.disk['data files'], IC.disk.manifests, IX.left]
  ];
  var DELTA_COLS = ['stage', 'data files listed', 'data files on disk', 'log files', 'checkpoint files'];
  var DELTA_ROWS = [
    ['60 small appends', DS.files, DS.disk['data files'], DS.disk['log files'], DS.disk['checkpoint files']],
    ['After the checkpoint', DS.files, DK.disk['data files'], DK.disk['log files'], DK.disk['checkpoint files']],
    ['After OPTIMIZE', DO.live, DO.disk['data files'], DO.disk['log files'], DO.disk['checkpoint files']],
    ['After VACUUM', DO.live, DV.disk['data files'], DV.disk['log files'], DV.disk['checkpoint files']]
  ];

  /* the lessons rely on these facts in the recording */
  G.expect(IS.files === 60 && IS.snapshots === 60 && IS.manifests === 60 && IS.rows === 300 && IS.rows_per_file === 5 && IS.opens === 20 && IS.of === 60 && IS.disk['data files'] === 60, 'Iceberg: 60 appends of 5 rows made 60 files, snapshots and manifests, and a one day query opened 20 of 60');
  G.expect(DS.files === 60 && DS.versions === 60 && DS.rows === 300 && DS.rows_per_file === 5 && DS.opens === 20 && DS.of === 60 && DS.disk['data files'] === 60 && DS.disk['log files'] === 60 && DS.disk['checkpoint files'] === 0, 'Delta: 60 appends of 5 rows made 60 files and 60 log files, and a one day query opened 20 of 60');
  G.expect(IR.files === 3 && IR.opens === 1 && IR.snapshots === 62 && IR.last_two.join() === 'delete,append' && IR.disk['data files'] === 63 && IR.unlisted === 0, 'Iceberg: the rewrite made 3 files and 2 snapshots, left 63 data files on disk and 0 unlisted files');
  G.expect(DO.live === 3 && DO.removed === 60 && DO.added === 3 && DO.removes === 60 && DO.opens === 1 && DO.version === 60 && DO.operation === 'OPTIMIZE' && DO.disk['data files'] === 63 && DO.remove_data_change === 'False', 'Delta: OPTIMIZE removed 60 files, added 3 and left 63 on disk');
  G.expect(IX.left === 1 && /Snapshot not found/.test(IX.error) && IX.disk['data files'] === 63 && IX.unlisted === 182 && IX.unlisted_data === 60 && IX.opens === 1 && IX.of === 3, 'Iceberg: the expiry left 1 snapshot, deleted no data file and left 182 unlisted files');
  G.expect(IC.disk['data files'] === 3 && IC.disk.manifests === 1 && IC.disk['metadata files'] === 63 && IC.orphans === 0 && IC.rows === 300 && IC.opens === 1 && IC.of === 3, 'Iceberg: the clean up left 3 data files, 63 metadata files and no orphans');
  G.expect(DK.version === 59 && DK.adds === 60 && DK.removes === 0 && DK.metadata === 1 && DK.protocol === 1 && DK.disk['checkpoint files'] === 1, 'Delta: the checkpoint held 60 add actions');
  G.expect(DV.dry_run === 0 && DV.dry_run_off === 60 && DV.deleted === 60 && DV.retention === 168 && /Invalid retention period/.test(DV.error) && DV.time_travel_error === 'FileNotFoundError' && DV.time_travel_version === 59 && DV.disk['data files'] === 3 && DV.disk['log files'] === 63 && DV.opens === 1 && DV.commits.join() === 'VACUUM START,VACUUM END', 'Delta: the dry run listed 0 files, retention 0 was refused, the vacuum deleted 60 and version 59 failed');
  G.expect(IEr.had === 12 && IEr.operation === 'overwrite' && IEr.files_deleted === 3 && IEr.files_added === 3 && IEr.records_deleted === 300 && IEr.records_added === 288 && IEr.rows_after === 288 && IEr.rows_customer === 0 && IEr.time_travel === 12 && IEr.disk_rows === 12 && IEr.disk_files === 3 && IEr.after_cleanup_rows === 0 && IEr.after_cleanup_table === 288 && IEr.after_error === 'ValueError', 'Iceberg: the erase of customer 7');
  G.expect(DEr.had === 12 && DEr.operation === 'DELETE' && DEr.files_removed === 3 && DEr.files_added === 3 && DEr.rows_deleted === 12 && DEr.rows_copied === 288 && DEr.rows_after === 288 && DEr.time_travel === 300 && DEr.time_travel_version === 62 && DEr.disk_rows === 12 && DEr.disk_files === 3 && DEr.after_vacuum_rows === 0 && DEr.after_vacuum_table === 288 && DEr.after_error === 'FileNotFoundError', 'Delta: the erase of customer 7');
  G.expect(DEr.before_vacuum_disk['data files'] === 6 && DEr.disk['data files'] === 3 && DV.disk['data files'] === 3, 'Delta: 6 data files on disk before the second vacuum and 3 after');
  G.expect(IR.time_travel === 300 && DO.time_travel === 300 && DO.time_travel_version === 59, 'both formats: a read of the old version before the clean up finds 300 rows');
  G.expect(DK.kb === 43 && DO.cp_version === 60 && DO.cp_adds === 3 && DO.cp_removes === 60 && DO.cp_kb === 23 && DO.disk['checkpoint files'] === 2 && VAC_COMMITS === 2, 'Delta: the second checkpoint holds 3 adds and 60 removes, and the vacuum added 2 commits');
  G.expect(CP_PER_FILE === 0.7 && CP_100K === 70, 'the checkpoint estimate: 0.7 KB for each file, 70 MB for 100,000 files');
  G.expect(VL_LINES.length === 3 && /"numFilesToDelete": 63/.test(VL) && /"numDeletedFiles": 63/.test(VL) && /"retentionCheckEnabled": "false"/.test(VL) && REMOVES === 63, 'the vacuum log says 63, and 60 + 3 removes explain it');

  LAB.addChapter({
    id: 'm6', n: 6, title: 'Looking after a table: small files, clean up and erasure', short: 'Health', blurb: 'Small files, compaction, expiring versions, vacuum and an erase request', minutes: 55,
    focus: ['mart'],
    goals: [
      'Say what many small writes cost a table, and measure it by the files a query opens.',
      'Compare how **Iceberg** and **Delta Lake** join small files, and what each leaves on disk.',
      'Explain what expiring snapshots and `VACUUM` remove, and what time travel does afterwards.',
      'Handle an erase request: the table stops showing a customer long before the files do.'
    ],
    say: 'A table that gets one small write at a time slowly gets worse. This mission measures it, fixes it, and then shows what a delete request leaves behind.',
    scenes: [
      B.flow({
        id: 'm6-flow', t: 1, src: 'rec', title: 'The life of a table with many small writes', g: 'health', legend: true,
        steps: [
          { say: 'A stream that writes **' + IS.rows_per_file + '** orders at a time adds a file, a version and some metadata with every write. This mission measures what that costs and what each clean up step removes. Press Next.', focus: ['stm', 'cmp', 'old', 'exp', 'dsk'], cap: 'Small writes make many files.' },
          { say: 'Step 1. The stream made **' + IS.files + '** files of **' + IS.rows_per_file + '** rows, and a query for one day opened **' + IS.opens + '** of them. A compaction joined them into **' + IR.files + '** files, and the same query opened **' + IR.opens + '**.', on: ['e1'], focus: ['stm', 'cmp'], tags: ['tg_slow'], cap: 'Join the small files.' },
          { say: 'Step 2. Old versions still list the **' + IS.files + '** small files, so the compaction deleted nothing. **' + IR.disk['data files'] + '** data files were on disk in both formats, and a read of an old version still found **' + IR.time_travel + '** rows.', on: ['e2'], focus: ['cmp', 'old'], tags: ['tg_grow'], cap: 'Nothing is deleted yet.' },
          { say: 'Step 3. A clean up forgets the old versions: `expire_snapshots` in Iceberg, and `VACUUM` in Delta Lake. The files that no version lists can then go.', on: ['e3'], focus: ['old', 'exp'], cap: 'Forget the old versions.' },
          { say: 'Step 4. **' + IC.disk['data files'] + '** data files were left on disk, and a read of an old version failed. You can no longer read the old state, and that is the point of the clean up.', on: ['e4'], focus: ['exp', 'dsk'], tags: ['tg_gone'], cap: 'Time travel ends here.' }
        ]
      }),

      B.term({
        id: 'm6-term-ice', t: 1, src: 'rec', title: 'Looking after the Iceberg table',
        say: 'I ran `iceberg_health.py` on an empty table. It writes **' + IS.files + '** small batches, joins the files, expires old snapshots, deletes the files that nothing lists, and erases one customer. Press Next.',
        lines: function () { return G.plain(X('ice.health.run')); },
        after: 'Read the stages in order. **' + IS.files + '** appends made **' + IS.files + '** files, and a query for one day opened **' + IS.opens + '** of them. The rewrite made **' + IR.files + '** files and left **' + IR.disk['data files'] + '** on disk, and a read of the snapshot before it still found **' + IR.time_travel + '** rows. The expiry left **' + IX.left + '** snapshot and deleted nothing: **' + IX.unlisted + '** files were listed by no snapshot. My program deleted them, and **' + IC.disk['data files'] + '** data files were left. Customer 7 had **' + IEr.had + '** orders. A plain read of the files found **' + IEr.disk_rows + '** after the delete and **' + IEr.after_cleanup_rows + '** after the clean up.',
        afterKind: 'tip',
        doneSay: 'Joining files deleted nothing. Expiring snapshots deleted nothing either. The files went when my program deleted what no snapshot lists.'
      }),

      B.term({
        id: 'm6-term-delta', t: 1, src: 'rec', title: 'Looking after the Delta table',
        say: 'I ran `delta_health.py` on an empty table. It writes **' + DS.files + '** small batches, makes a checkpoint, runs `OPTIMIZE` and `VACUUM`, and erases one customer. Press Next.',
        lines: function () { return G.plain(X('delta.health.run')); },
        after: '**' + DS.files + '** appends made **' + DS.files + '** files, and a query for one day opened **' + DS.opens + '** of them. The checkpoint held **' + DK.adds + '** `add` actions and was about **' + DK.kb + '** KB. `OPTIMIZE` removed **' + DO.removed + '** files and added **' + DO.added + '**, and **' + DO.disk['data files'] + '** data files stayed on disk. A second checkpoint held **' + DO.cp_adds + '** `add` and **' + DO.cp_removes + '** `remove` actions, about **' + DO.cp_kb + '** KB. `VACUUM` was refused at 0 hours, and with the check off it deleted **' + DV.deleted + '** files. A plain read found **' + DEr.disk_rows + '** orders of customer 7 after the delete and **' + DEr.after_vacuum_rows + '** after the vacuum.',
        afterKind: 'tip',
        doneSay: '`OPTIMIZE` deleted nothing. `VACUUM` deleted the files, and time travel to the old version failed.'
      }),

      B.rows({
        id: 'm6-rows-ice', t: 1, src: 'rec', title: 'Iceberg: what is on disk at each stage',
        steps: [
          {
            say: 'Sixty appends made **' + IS.files + '** data files of **' + IS.rows_per_file + '** rows, **' + IS.manifests + '** manifests and **' + IS.snapshots + '** snapshots. A query for the orders of one day opened **' + IS.opens + '** of the **' + IS.of + '** files.',
            tabs: [{ layer: 'RECORDED', name: 'Iceberg, counted on disk with plain Python', c: 'raw', cols: ICE_COLS, rows: ICE_ROWS, trk: 0 }]
          },
          {
            say: 'The rewrite wrote **' + IR.files + '** files of **100** rows. The table lists **' + IR.files + '**, but **' + IR.disk['data files'] + '** are on disk, because the old snapshots still list the small ones. A query for one day now opens **' + IR.opens + '** of **' + IR.files + '**, and the snapshot before the rewrite still reads **' + IR.time_travel + '** rows.',
            tabs: [{ layer: 'RECORDED', name: 'Iceberg, counted on disk with plain Python', c: 'raw', cols: ICE_COLS, rows: ICE_ROWS, trk: 1 }]
          },
          {
            say: 'Expiring left **' + IX.left + '** snapshot, and PyIceberg 0.12 deleted no file. **' + IX.unlisted + '** files on disk were listed by no snapshot, **' + IX.unlisted_data + '** of them data files. The query still opens **' + IX.opens + '** of **' + IX.of + '**.',
            tabs: [{ layer: 'RECORDED', name: 'Iceberg, counted on disk with plain Python', c: 'raw', cols: ICE_COLS, rows: ICE_ROWS, trk: 2 }]
          },
          {
            say: 'My program then deleted every file that no snapshot lists. **' + IC.disk['data files'] + '** data files and **' + IC.disk.manifests + '** manifest were left, and the table still read **' + IC.rows + '** rows. The **' + IC.disk['metadata files'] + '** metadata files stayed.',
            tabs: [{ layer: 'RECORDED', name: 'Iceberg, counted on disk with plain Python', c: 'raw', cols: ICE_COLS, rows: ICE_ROWS, trk: 3 }],
            notes: ['Every commit wrote a metadata file, and nothing here removed one. Documentation: a table property can delete the old ones after each commit.']
          }
        ]
      }),

      B.rows({
        id: 'm6-rows-delta', t: 1, src: 'rec', title: 'Delta Lake: what is on disk at each stage',
        steps: [
          {
            say: 'Sixty appends made **' + DS.files + '** data files, **' + DS.disk['log files'] + '** log files and no checkpoint. A query for one day opened **' + DS.opens + '** of the **' + DS.of + '** files.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake, counted on disk with plain Python', c: 'stg', cols: DELTA_COLS, rows: DELTA_ROWS, trk: 0 }]
          },
          {
            say: 'A checkpoint at version **' + DK.version + '** is one Parquet file with **' + DK.adds + '** `add` actions, one for each live file, and it is about **' + DK.kb + '** KB. That is **' + CP_PER_FILE + '** KB for each file, so **100,000** small files would give about **' + CP_100K + '** MB.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake, counted on disk with plain Python', c: 'stg', cols: DELTA_COLS, rows: DELTA_ROWS, trk: 1 }],
            notes: ['The size for 100,000 files is computed from the recorded size, and it assumes files of the same shape. Every reader that starts at this checkpoint reads all of it.']
          },
          {
            say: '`OPTIMIZE` made version **' + DO.version + '**: **' + DO.removed + '** files removed, **' + DO.added + '** added. **' + DO.disk['data files'] + '** data files are on disk, a query opens **' + DO.opens + '** of **' + DO.live + '**, and version **' + DO.time_travel_version + '** still reads **' + DO.time_travel + '** rows. A second checkpoint holds **' + DO.cp_adds + '** `add` and **' + DO.cp_removes + '** `remove` actions.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake, counted on disk with plain Python', c: 'stg', cols: DELTA_COLS, rows: DELTA_ROWS, trk: 2 }],
            notes: ['The second checkpoint is about ' + DO.cp_kb + ' KB. It also keeps the ' + DO.cp_removes + ' removed files as `remove` actions, so it holds ' + (DO.cp_adds + DO.cp_removes) + ' file actions where the first held ' + DK.adds + '. How long it keeps them is a table setting (documentation).']
          },
          {
            say: '`VACUUM` deleted **' + DV.deleted + '** files and left **' + DV.disk['data files'] + '**. The log kept every commit and gained **' + VAC_COMMITS + '**: `VACUUM START` and `VACUUM END`. A query for one day still opens **' + DV.opens + '** of **' + DO.live + '**.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake, counted on disk with plain Python', c: 'stg', cols: DELTA_COLS, rows: DELTA_ROWS, trk: 3 }]
          }
        ]
      }),

      B.widget({ id: 'm6-lab-health', kind: 'healthlab', t: 1, src: 'rec', title: 'Lab: what stays on disk at each step' }),

      B.quiz({
        id: 'm6-q-compact', t: 1, src: 'rec',
        q: 'A compaction joined the **' + IS.files + '** small files into **' + IR.files + '** in both formats. How many data files were on disk afterwards?',
        opts: [
          { t: IR.disk['data files'] + '. The old versions still list the ' + IS.files + ' small files, so none was deleted', fb: '' },
          { t: IR.files + '. The compaction deleted the small files', fb: 'The recording counted ' + IR.disk['data files'] + ' data files on disk after the compaction, in both formats.' },
          { t: IS.files + '. The new files replace the old ones in the same place', fb: 'A file is never replaced. The ' + IR.files + ' new files are new files on disk.' },
          { t: 'It depends on the format, because only Delta Lake keeps the old files', fb: 'Both formats kept them. The recording shows ' + IR.disk['data files'] + ' data files on disk in Iceberg and in Delta Lake.' }
        ],
        ok: 0,
        why: 'After the compaction the table lists **' + IR.files + '** files and the disk holds **' + IR.disk['data files'] + '**: the **' + IR.files + '** new files and the **' + IS.files + '** small ones. Iceberg did it with a rewrite of two snapshots, `' + IR.last_two.join('` and `') + '`. Delta Lake did it with `OPTIMIZE`: **' + DO.removes + '** removes and **' + DO.added + '** adds in one version. A reader of an old version still needs the small files, so they stay until a clean up.'
      }),

      B.quiz({
        id: 'm6-q-expire', t: 1, src: 'rec',
        q: 'In PyIceberg 0.12 you expire every snapshot but the current one. What happens to the data files on disk?',
        opts: [
          { t: 'None are deleted. The metadata forgets the old snapshots, and the files stay until something deletes them', fb: '' },
          { t: 'The ' + IS.files + ' small files are deleted, and the ' + IR.files + ' large files stay', fb: 'Spark procedures can delete files when they expire snapshots (documentation). PyIceberg 0.12 only changed the metadata: ' + IX.disk['data files'] + ' data files were still on disk.' },
          { t: 'The old manifests and manifest lists are deleted, and no data file', fb: 'The recording counted ' + IX.disk.manifests + ' manifests and ' + IX.disk['manifest lists'] + ' manifest lists on disk after the expiry, as before.' },
          { t: 'The table is written again into one new file', fb: 'The expiry wrote no data file. The ' + IX.disk['data files'] + ' data files stayed.' }
        ],
        ok: 0,
        why: 'The recording shows **' + IX.left + '** snapshot left and **' + IX.disk['data files'] + '** data files on disk, as before. **' + IX.unlisted + '** files were listed by no snapshot, **' + IX.unlisted_data + '** of them data files. In PyIceberg 0.12 a second step must delete them: my program walked the folder. Spark has a procedure for it, `remove_orphan_files` (documentation, not run).'
      }),

      B.bug({
        id: 'm6-bug-orphans', t: 1, q: 'This clean up deletes the files that no snapshot lists, and it runs every night while a stream writes. Click the line that can destroy a live write.',
        file: 'delete_orphans.py', lang: 'python',
        code: 'def delete_orphans(root, listed):\n    for path in root.rglob("*"):\n        if path.is_file() and path not in listed:\n            path.unlink()\n',
        bad: [3],
        hint: 'A writer that is busy has files in the folder that no snapshot lists yet.',
        why: 'A writer puts its data files in the folder first, and the commit that lists them comes later. This test deletes every file that no snapshot lists, so it deletes the files of a write that is still running, and the commit then names files that are gone. In the recording nothing wrote during the clean up, so the walk was safe. A real clean up skips files that are younger than a few days. Spark skips files younger than 3 days by default (documentation).',
        fix: 'def delete_orphans(root, listed, min_age=timedelta(days=3)):\n    for path in root.rglob("*"):\n        age = datetime.now() - datetime.fromtimestamp(path.stat().st_mtime)\n        if path.is_file() and path not in listed and age > min_age:   # a busy writer is not touched\n            path.unlink()\n',
        cheer: 'No listing yet does not mean no use. Check the age.'
      }),

      B.order({
        id: 'm6-ord', t: 1, q: 'Put the steps of a table health job in order.',
        items: [
          'Join the small files into a few large ones',
          'Expire the versions that you no longer need',
          'Delete the files that no version lists',
          'Read the table again and count the orphans'
        ],
        why: 'The recording follows this order. After the rewrite **' + IR.unlisted + '** files were listed by no snapshot, so a clean up would have found nothing. After the expiry **' + IX.unlisted + '** were unlisted, **' + IX.unlisted_data + '** of them data files. After the walk **' + IC.disk['data files'] + '** data files were left, the table read **' + IC.rows + '** rows, and **' + IC.orphans + '** orphans were left.'
      }),

      B.quiz({
        id: 'm6-q-travel', t: 1, src: 'rec',
        q: 'Before the clean up, a read of an old version found all **' + IR.time_travel + '** rows in both formats. After it, the same read fails in both. Which statement is true?',
        opts: [
          { t: 'Iceberg no longer knows the snapshot, and says `ValueError`. Delta Lake still lists the version, but its data files are gone, and it says `FileNotFoundError`', fb: '' },
          { t: 'Both fail with `FileNotFoundError`, because the data files are gone', fb: 'Iceberg failed earlier. After the expiry it said "Snapshot not found", before a single file was deleted.' },
          { t: 'Both fail with `ValueError`, because the version is gone from the metadata', fb: 'Delta Lake kept every commit: the log still had ' + DV.disk['log files'] + ' files. It found version ' + DV.time_travel_version + ' and then failed to open a file.' },
          { t: 'Delta Lake fails because its log was deleted, and Iceberg because its data files were deleted', fb: 'The log is what Delta Lake kept. The vacuum deleted data files only, and the log gained two commits.' }
        ],
        ok: 0,
        why: 'The recording shows `' + IX.error.replace(/: s\d+$/, '') + '` for Iceberg, already after the expiry and before a single file was deleted. For Delta Lake it shows `' + DV.time_travel_error + '` for version **' + DV.time_travel_version + '**, after the vacuum. The log still held **' + DV.disk['log files'] + '** files, so the version was listed and its files were not there.'
      }),

      B.cmp({
        id: 'm6-cmp-health', t: 1, src: 'rec', title: 'The same upkeep in both formats',
        say: 'The same jobs on the same orders. Press Next to read the table.',
        cols: ['Step', 'Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'],
        hl: 1,
        rows: [
          ['Join small files', 'No call in PyIceberg 0.12. My program read the table and overwrote it: ' + IR.files + ' files, ' + IR.last_two.length + ' snapshots (' + IR.last_two.join(', ') + ')', '`OPTIMIZE`: ' + DO.removed + ' files removed, ' + DO.added + ' added, in version ' + DO.version],
          ['On disk after that', IR.disk['data files'] + ' data files', DO.disk['data files'] + ' data files'],
          ['Forget old versions', '`expire_snapshots`: ' + IX.left + ' snapshot left. No file deleted', 'No step of its own. The log kept every commit'],
          ['Delete the files that nothing lists', 'No call in PyIceberg 0.12. My program walked the folder: ' + IC.disk['data files'] + ' data files left', '`VACUUM`: ' + DV.deleted + ' files deleted, ' + DV.disk['data files'] + ' data files left'],
          ['A safety check', 'None in my walk. Spark skips files younger than 3 days (documentation)', 'Retention 0 was refused. The check had to be switched off'],
          ['Time travel afterwards', 'Fails: the snapshot is gone', 'Fails: the files are gone']
        ],
        steps: [
          { upto: 2, say: 'Both formats join the small files, and both leave the small files on disk: **' + IR.disk['data files'] + '** data files for **' + IR.files + '** that the table lists. PyIceberg 0.12 has no compaction call, so my program wrote one by hand.' },
          { upto: 4, say: 'Forgetting old versions and deleting files are different steps. Iceberg expired snapshots without deleting a file. Delta Lake keeps its log and deletes files with `VACUUM`.' },
          { upto: 6, say: 'Delta Lake guards the deletion with a retention time. My walk over the Iceberg folder had no guard. Both ended time travel, with two errors: `' + IX.error.split(':')[0] + '` in Iceberg and `' + DV.time_travel_error + '` in Delta Lake.' }
        ]
      }),

      B.widget({ id: 'm6-lab-erase', kind: 'eraselab', t: 1, src: 'rec', title: 'Lab: is the customer really gone' }),

      B.quiz({
        id: 'm6-q-erase', t: 1, src: 'rec',
        q: 'Customer 7 asks to be forgotten. You delete the customer with one statement, in either format. A plain read of the Parquet files, with no table involved, finds how many orders of customer 7?',
        opts: [
          { t: IEr.disk_rows + ' orders in ' + IEr.disk_files + ' files. The delete wrote new files and left the old ones on disk', fb: '' },
          { t: '0. The delete removed the rows from the files', fb: 'A file is never edited. The delete wrote ' + IEr.files_added + ' new files, and the ' + IEr.files_deleted + ' old files kept all ' + IEr.had + ' orders.' },
          { t: IEr.rows_after + '. A plain read finds the rows that stay', fb: 'The table reads ' + IEr.rows_after + ' rows. A plain read opens every Parquet file that it finds, the old ones too.' },
          { t: 'The read fails, because the table does not list the old files', fb: 'A plain read ignores the table. It does not ask what the table lists.' }
        ],
        ok: 0,
        why: 'The recording shows the table at **' + IEr.rows_after + '** rows with **' + IEr.rows_customer + '** orders of customer 7, and a plain read of the files that still found **' + IEr.disk_rows + '** in **' + IEr.disk_files + '** files. The old files stay until the old versions are expired (Iceberg) or vacuumed (Delta Lake). Time travel finds them too: **' + IEr.time_travel + '** orders in Iceberg, and **' + DEr.time_travel + '** rows in the Delta Lake version before the delete.'
      }),

      B.qa({
        id: 'qa-small-files', t: 1, tag: 'Table formats', secs: 75,
        q: 'What is the small files problem, and how do you fix it in Iceberg and in Delta Lake?',
        pts: ['Every small write makes a file, a version and metadata', 'A query opens many files', 'Delta: OPTIMIZE', 'Iceberg: a rewrite of the data files', 'Compaction deletes nothing'],
        short: 'A stream that writes a few rows at a time makes one data file, one version and some metadata for every write. In my recording **' + IS.files + '** appends of **' + IS.rows_per_file + '** rows made **' + IS.files + '** files in both formats, plus **' + IS.manifests + '** manifests and **' + IS.snapshots + '** snapshots in Iceberg. A query for one day opened **' + IS.opens + '** of the **' + IS.of + '** files. The fix is compaction. Delta Lake has `OPTIMIZE`: it removed **' + DO.removed + '** files and added **' + DO.added + '** in one version. PyIceberg 0.12 has no compaction call, so my program read the table and wrote it back: **' + IR.files + '** files of **100** rows, and the same query opened **' + IR.opens + '** of **' + IR.files + '**. Spark has `rewrite_data_files` for Iceberg (documentation). Compaction deletes nothing: **' + IR.disk['data files'] + '** data files stayed on disk.',
        fu: [['Did you time it?', 'No. On a local disk the cost of 60 files is small. I counted the files that a query opens, and that count is what grows with a real table.'], ['Why not write bigger batches?', 'That is the first fix. A batch every ten minutes makes ten times fewer files, and the data arrives later.']],
        trap: 'Saying that compaction frees disk space. It does not: the old files stay until a clean up.',
        real: 'Describe a table that got slow because of small files, and how you found out.'
      }),

      B.qa({
        id: 'qa-expire-vacuum', t: 1, tag: 'Table formats', secs: 90,
        q: 'What do expiring snapshots and VACUUM do, and what do you lose?',
        pts: ['Both end time travel to old versions', 'Iceberg: expiring drops snapshots from the metadata', 'Delta: VACUUM deletes removed files after the retention time', 'Orphan files need their own clean up in PyIceberg'],
        short: 'Both remove the way to read old versions. In **Iceberg**, expiring snapshots drops them from the metadata. In my recording **' + IX.left + '** snapshot was left, and a read of the first one failed with `ValueError: Snapshot not found`. PyIceberg 0.12 deleted no file: **' + IX.unlisted + '** files on disk were listed by no snapshot, so my program deleted them with a walk over the folder, and **' + IC.disk['data files'] + '** data files were left. In **Delta Lake**, `VACUUM` deletes the files that the log removed and that are older than the retention time, **' + DV.retention + '** hours by default. Right after the compaction the dry run listed **' + DV.dry_run + '** files. With the retention at 0 and the check off it deleted **' + DV.deleted + '**, the log kept every commit, and a read of version **' + DV.time_travel_version + '** failed with `' + DV.time_travel_error + '`. You lose time travel. Choose the retention with the people who need it.',
        fu: [['Why does Delta Lake refuse a retention of 0?', 'A reader that opened an old version may still be reading its files (documentation). In my recording the call was refused until I switched the check off.'], ['Which files does Iceberg keep?', 'The metadata files: my recording kept all **' + IC.disk['metadata files'] + '** of them. A table property can delete old ones after each commit (documentation).']],
        trap: 'Saying that expiring a snapshot always deletes files. In my recording PyIceberg 0.12 deleted none, and Spark procedures can behave differently (documentation).',
        real: 'Tell about a time that an expiry or a vacuum removed something that somebody still needed.'
      }),

      B.code({
        id: 'm6-code-ice', t: 2, src: 'rec', title: 'iceberg_health.py: helpers and six stages', file: 'iceberg_health.py', lang: 'python', code: IPY,
        steps: [
          { say: 'Plain Python counts the files in the table folder by kind: data files, manifests, manifest lists and metadata files. Every number about the disk comes from here. Press Next.', lines: G.span(IPY, /^def on_disk\(\)/, /^    print\('%s: on disk/) },
          { say: 'PyIceberg 0.12 does not tell you which files nothing lists, so two helpers do it. `listed` collects what every snapshot names. `orphans` is every file on disk that is not in that set.', lines: G.span(IPY, /^def listed\(t\)/, /^    return \[p for kind in/) },
          { say: 'Expiring is one call. With a time after now, every snapshot but the current one is older than the limit, so only the current one stays.', lines: G.span(IPY, /^def expire_all_but_current/, /^    return reload\(\)/) },
          { say: 'The last helper reads the Parquet files with DuckDB and counts one customer. It opens no table, no snapshot and no metadata, so it sees what a person with access to the folder sees.', lines: G.span(IPY, /^def customer_rows_on_disk/, /^        "select count/) },
          { say: 'Stage 1. Sixty appends of five orders. The program counts the files, the snapshots and the manifests, plans a query for one day, and counts the files on disk by kind.', lines: G.span(IPY, /^# 1\. A stream writes five orders every time/, /^say_disk\('stream'\)/) },
          { say: 'Stage 2. PyIceberg 0.12 has no compaction call, so the program reads the whole table and overwrites it, sorted by `order_id`. That is a `delete` and an `append`. The old snapshots still list the small files.', lines: G.span(IPY, /^# 2\. Join the small files/, /^print\('rewrite: time travel/) },
          { say: 'Stage 3. The program expires, then tries time travel to the first snapshot, counts the files that nothing lists, and plans the query again.', lines: G.span(IPY, /^# 3\. Expire the old snapshots/, /^print\('expire: a query for one day opens/) },
          { say: 'Stage 4. The clean up is a loop that deletes every file that no snapshot lists. A real clean up skips files younger than a few days. Here no writer was running.', lines: G.span(IPY, /^# 4\. Delete the orphans/, /^print\('cleanup: a query for one day opens/) },
          { say: 'Stage 5. Customer 7 has orders on every day, so the delete rewrites all **' + IEr.files_deleted + '** files. Then the program reads the Parquet files with DuckDB, with no table, to see who can still find the orders.', lines: G.span(IPY, /^# 5\. A customer asks to be forgotten/, /^print\('erase: a plain read of the Parquet files finds/) },
          { say: 'Stage 6. Expire and clean up again, and ask the same two questions. This is the step that makes the delete final.', lines: G.span(IPY, /^# 6\. The delete is not the end/, /^say_disk\('erase'\)/) }
        ],
        note: 'PyIceberg 0.12 has no compaction call and its `expire_snapshots` deletes no file. The rewrite and the walk over the folder are written by hand.'
      }),

      B.code({
        id: 'm6-code-delta', t: 2, src: 'rec', title: 'delta_health.py: helpers and six stages', file: 'delta_health.py', lang: 'python', code: DPY,
        steps: [
          { say: 'Plain Python counts the data files, the log files and the checkpoint files on disk. Every number about the disk comes from here. Press Next.', lines: G.span(DPY, /^def data_files\(\)/, /^    print\('%s: on disk/) },
          { say: 'Two more helpers. One reads a checkpoint file and counts its actions. The other reads the Parquet files with DuckDB and counts one customer, with no log and no version.', lines: G.span(DPY, /^def checkpoint_actions/, /^    return con\.execute/) },
          { say: 'Stage 1. Sixty appends of five orders, and a count of the files that a query for one day opens.', lines: G.span(DPY, /^# 1\. A stream writes five orders every time/, /^say_disk\('stream'\)/) },
          { say: 'Stage 2. A checkpoint writes the live files of version 59 into one Parquet file. The program reads it back, counts its actions and its size, and reads `_last_checkpoint`.', lines: G.span(DPY, /^# 2\. A checkpoint writes the live files of version 59/, /^say_disk\('checkpoint'\)/) },
          { say: 'Stage 3. `optimize.compact()` joins the small files. The program reads the commit and counts the removes. `dataChange` is `False` in all of them, so a streaming reader does not see the compaction as new data.', lines: G.span(DPY, /^# 3\. Join the small files/, /^print\('compact: a query for one day opens/) },
          { say: 'Then it reads version 59, which still works, and writes a second checkpoint. That one holds the **' + DO.cp_adds + '** new files and the **' + DO.cp_removes + '** removed ones.', lines: G.span(DPY, /^print\('compact: time travel/, /^say_disk\('compact'\)/) },
          { say: 'Stage 4. `vacuum` runs four times: a dry run at the default retention, a dry run with a retention of 0 that is refused, a dry run with the check off, and a real one. Last, the program tries version 59.', lines: G.span(DPY, /^# 4\. Vacuum deletes the files that the log no longer lists/, /^    print\('vacuum: time travel to version %d fails/) },
          { say: 'Stage 5. The delete of customer 7 is one call. The program reads the commit, then reads the Parquet files with DuckDB, with no log, to see who can still find the orders.', lines: G.span(DPY, /^# 5\. A customer asks to be forgotten/, /^print\('erase: a plain read of the Parquet files finds/) },
          { say: 'Stage 6. A second vacuum, with the disk counted before it. Then the same two questions: who finds the orders now, and does version **' + DEr.time_travel_version + '** still read.', lines: G.span(DPY, /^# 6\. The delete is not the end/, /^say_disk\('erase'\)/) }
        ]
      }),

      B.code({
        id: 'm6-log-vacuum', t: 2, src: 'rec', title: 'The commits around the second VACUUM', file: 'the last three commits of _delta_log', lang: 'json', code: VL,
        steps: [
          { say: 'The commit before the vacuum is the delete of customer 7, version **63**: `DELETE`, **' + DEr.files_added + '** files added, **' + DEr.files_removed + '** removed, **' + DEr.rows_deleted + '** rows deleted. Press Next.', lines: [G.at(VL, /^0+63\.json:/), G.at(VL, /^0+64\.json:/) - 1] },
          { say: 'Version **64** is `VACUUM START`. The retention check was off, so the retention was **0** hours. The metric `numFilesToDelete` says **' + REMOVES + '**.', lines: [G.at(VL, /^0+64\.json:/), G.at(VL, /^0+65\.json:/) - 1] },
          { say: 'Version **65** is `VACUUM END`, and `numDeletedFiles` says **' + REMOVES + '** too. The disk held **' + DEr.before_vacuum_disk['data files'] + '** data files before this vacuum and **' + DEr.disk['data files'] + '** after it.', lines: [G.at(VL, /^0+65\.json:/), VL.split('\n').length] },
          { say: 'The log holds **' + REMOVES + '** `remove` actions: **' + DO.removes + '** from the compaction and **' + DEr.files_removed + '** from the delete. The first vacuum had deleted the **' + DO.removes + '** already. Count the files on disk, and do not read the metric as a count of deleted files.', lines: [G.at(VL, /"numDeletedFiles"/), G.at(VL, /"numDeletedFiles"/)] }
        ],
        note: 'The recorder cut the three commits out of the log, left out the times, and wrote each one over several lines for reading.'
      }),

      B.quiz({
        id: 'm6-q-dryrun', t: 2, src: 'rec',
        q: 'Right after the compaction you run a `VACUUM` dry run with the default retention. How many files does it list?',
        opts: [
          { t: DV.dry_run + '. The removed files are younger than the retention time of ' + DV.retention + ' hours', fb: '' },
          { t: DV.dry_run_off + '. The files that the compaction removed', fb: 'That is what the dry run listed with the retention set to 0 hours and the check switched off. With the default it listed none.' },
          { t: DO.disk['data files'] + '. Every data file on disk', fb: 'The ' + DO.live + ' live files are never listed. The default retention protects the files that were removed less than ' + DV.retention + ' hours ago.' },
          { t: DO.live + '. The new files', fb: 'The new files are live. A vacuum never lists a file that the table lists.' }
        ],
        ok: 0,
        why: 'The recording shows **' + DV.dry_run + '** files at the default retention of **' + DV.retention + '** hours, and **' + DV.dry_run_off + '** with `retention_hours=0` and the check switched off. A retention of 0 was refused: `DeltaError: ... minimum retention for vacuum is configured to be greater than ' + DV.retention + ' hours, got 0 hours`. The wait is there for readers and for time travel: a reader of an older version needs its files (documentation).'
      }),

      B.quiz({
        id: 'm6-q-checkpoint', t: 2, src: 'rec',
        q: 'The first checkpoint held **' + DK.adds + '** `add` actions. After the compaction you write a second one. What does it hold?',
        opts: [
          { t: DO.cp_adds + ' `add` actions for the live files, and ' + DO.cp_removes + ' `remove` actions for the files that the compaction removed', fb: '' },
          { t: DO.cp_adds + ' `add` actions and nothing else about files', fb: 'The recording shows **' + DO.cp_removes + '** `remove` actions in the checkpoint of version ' + DO.cp_version + '. A removed file stays in a checkpoint until the retention time has passed (documentation).' },
          { t: (DO.cp_adds + DO.cp_removes) + ' `add` actions, because the old files are still on disk', fb: 'A file on disk is not a live file. The ' + DO.removed + ' small files are not live, so they are `remove` actions, and only the ' + DO.cp_adds + ' new files are `add` actions.' },
          { t: DK.adds + ' `add` actions, the same as before, because a checkpoint is never written again', fb: 'A checkpoint is the state at one version. The second one is the state at version ' + DO.cp_version + ', and it is a new file next to the first.' }
        ],
        ok: 0,
        why: 'The recording shows **' + DO.cp_adds + '** `add` and **' + DO.cp_removes + '** `remove` actions in the second checkpoint, about **' + DO.cp_kb + '** KB against about **' + DK.kb + '** KB for the first. It holds **' + (DO.cp_adds + DO.cp_removes) + '** file actions where the first held **' + DK.adds + '**, until the removed files age out (documentation). A compaction shortens the list of live files, and a checkpoint shrinks with it only in time.'
      }),

      B.talk({
        id: 'm6-talk-docs', t: 2, src: 'docs', title: 'Spark procedures, retention and deletes that leave the file: documentation',
        say: 'These parts did not run here. The statements are from documentation. Press Next.',
        items: [
          ['Compaction in Spark', 'Iceberg has a procedure, `rewrite_data_files`, that joins small files and can sort them. Delta Lake engines can also compact after a write, with a setting such as auto compaction. The names and defaults depend on the engine and its version.', 'Both have a built in way.', 'happy'],
          ['Orphans in Spark', 'The Iceberg procedures `expire_snapshots` and `remove_orphan_files` delete files. `remove_orphan_files` skips files younger than 3 days by default, so it leaves the files of a busy writer alone. PyIceberg 0.12 expired snapshots in my recording and deleted no file.', 'Skip the young files.', 'think'],
          ['Retention in Delta Lake', 'A removed file is kept for 7 days by default, which matches the **' + DV.retention + '** hours of my recording, and the log is kept for 30 days. Both are table properties. Leave the check on in production, and change the numbers on purpose.', 'Retention is a setting.', 'cheer'],
          ['Deletes that leave the file', 'With deletion vectors in Delta Lake, or delete files in Iceberg, a delete can leave the big file alone and record the deleted rows beside it. The rows then stay in the file until a rewrite. For an erase request, ask your engine how it removes them for good.', 'The row may still be in the file.', 'oops']
        ],
        cols: 2
      }),

      B.decide({
        id: 'm6-dec-plan', t: 2, src: 'rec', title: 'Decision: the nightly upkeep of a streaming table',
        scenario: 'A stream writes to the `orders` table every minute, which is about **1,440** small files a day (made-up numbers). Dashboards read the table all day. Finance reads last month for audits. What nightly upkeep do you schedule?',
        opts: [
          { t: 'Compact the closed days, expire versions older than 7 days, then delete the files that nothing lists and that are older than 3 days', d: 'Dashboards open a few large files, an audit can read a week back, and a busy writer is never touched.' },
          { t: 'Compact after every write', d: 'No small files at all.', lose: 'Every write then rewrites files, which costs write time on the busiest path, and the old files still need a clean up. In the recording a compaction deleted nothing: ' + IR.disk['data files'] + ' data files stayed on disk.' },
          { t: 'Vacuum with a retention of 0 after every compaction, to keep the disk small', d: 'The smallest disk.', lose: 'Time travel ends at once. In the recording version ' + DV.time_travel_version + ' failed with `' + DV.time_travel_error + '`, and a reader of an older version loses its files. In the recording Delta Lake refused 0 hours until the check was switched off.' },
          { t: 'Never clean up, because storage is cheap', d: 'Nothing can break tonight.', lose: 'The disk keeps all ' + IR.disk['data files'] + ' files after a compaction of ' + IS.files + ', the metadata keeps growing, and an erase request cannot be met, because deleted rows stay in the old files.' }
        ],
        pick: 0,
        why: 'Compaction fixes the reads: **' + IS.opens + '** of **' + IS.of + '** files became **' + IR.opens + '** of **' + IR.files + '**. Expiry and a clean up fix the disk, and the order matters: after the rewrite **' + IR.unlisted + '** files were listed by no snapshot, so there was nothing to delete before the expiry. The retention is a promise about how far back you can read. Agree it with the people who audit and with the people who answer erase requests.',
        when: 'If the table is small, run the clean up weekly. If your engine compacts by itself, check what it does and still plan the expiry. If an audit needs older data, keep that data as its own table and do not keep every version of a busy table.'
      }),

      B.incident({
        id: 'm6-inc-forgotten', t: 2, src: 'rec', title: 'Incident: the customer is still in the files', time: '09:15',
        alert: '**Customer 7 asked to be forgotten, and the delete ran on Monday. Today an analyst read the Parquet files and found ' + IEr.disk_rows + ' orders of customer 7.** The table shows none. This case is built from the recorded erase.',
        clues: ['The table reads **' + IEr.rows_after + '** rows and **' + IEr.rows_customer + '** orders of customer 7', 'A plain read of the Parquet files finds **' + IEr.disk_rows + '** orders in **' + IEr.disk_files + '** files', 'Time travel to the version before the delete still shows them', 'Nobody expired old versions or ran a vacuum after the delete'],
        opts: [
          { t: 'Expire the old versions and delete the files that no version lists (Iceberg), or vacuum with a short retention (Delta Lake). Then read the files again and check that no order of the customer is left', fb: '' },
          { t: 'Delete the customer again with another DELETE', fb: 'The table already shows none. The delete wrote new files and left the old ones on disk, and a second delete does not touch them.' },
          { t: 'Tell the analyst to read the table and not the files', fb: 'Anybody with access to the storage, a backup or a time travel query can read the old files. The data is still there.' },
          { t: 'Delete the old Parquet files by hand', fb: 'The metadata would still list them. A reader of an old version would fail, and you may delete a file that a writer is using. Use the clean up of the format.' }
        ],
        best: 0,
        why: 'In the recording the table stopped showing customer 7 at once, and the files did not: **' + IEr.disk_rows + '** orders sat in **' + IEr.disk_files + '** old files until the old versions were expired (Iceberg) or vacuumed (Delta Lake). After the clean up a plain read found **' + IEr.after_cleanup_rows + '**, and time travel to the old version failed. Check the backups and the copies too.',
        checks: [
          ['Read the files', 'A plain read of the Parquet files, with no table, shows what a person with access to the storage can see.'],
          ['List what keeps the old files', 'Old snapshots or versions, the retention time, and every copy of the table.'],
          ['Clean up', 'Expire the versions before the delete, delete the files that nothing lists, and read again.'],
          ['Ask the privacy team', 'Whether the request is finished when the files are gone, or only when the backups are gone too.']
        ],
        tell: 'I deleted customer 7 on Monday, and the table shows no orders. The old files still held ' + IEr.disk_rows + ' orders, because the old versions were kept. I expired them, deleted the files that nothing lists, and checked with a plain read of the files: ' + IEr.after_cleanup_rows + ' orders. Backups and copies are next. I will add the clean up to the process for erase requests.',
        prevent: ['Make the **clean up** part of every erase request, and check with a plain read of the files', 'Keep the **retention** short for tables with personal data, and agree it with the privacy team', 'List the **copies** of the table: backups, exports and downstream tables']
      }),

      B.qa({
        id: 'qa-orphan-files', t: 2, tag: 'Table formats', secs: 90,
        q: 'What are orphan files, and how do you remove them safely?',
        pts: ['Files in the folder that no snapshot or commit lists', 'A failed write leaves them, an expiry creates them', 'Delete only files older than a few days', 'Check the count afterwards'],
        short: 'Orphan files are files in the table folder that no snapshot or commit lists. A writer that failed leaves its data files behind (mission 7 records it). After an expiry the old data files, manifests and manifest lists become unlisted too: in my Iceberg recording **' + IX.unlisted + '** files on disk were listed by no snapshot, **' + IX.unlisted_data + '** of them data files. Delete only files that are older than a few days, because a writer that is still busy has files that no snapshot lists yet. Spark has `remove_orphan_files` for Iceberg, and it skips files younger than 3 days by default (documentation). My program did the walk itself, and nothing was writing then. Afterwards I counted the orphans again: **' + IC.orphans + '**.',
        fu: [['Why not delete every unlisted file?', 'A write puts its files in the folder first and commits later, so a busy writer has unlisted files that are in use.'], ['What does Delta Lake do?', '`VACUUM` deletes the files that the log removed, after the retention time. In my recording it listed **' + DV.dry_run + '** files at the default retention.']],
        trap: 'Deleting every file that no snapshot lists, with no age check.',
        real: 'Tell about a clean up job that you wrote or reviewed, and how it protected running writes.'
      }),

      B.qa({
        id: 'qa-erase-request', t: 2, tag: 'Table formats', secs: 90,
        q: 'A customer asks you to delete their data from an Iceberg or Delta table. What do you do?',
        pts: ['Delete the rows', 'Old versions and files still hold them', 'Expire or vacuum, then check the files', 'Backups, exports and downstream copies', 'A legal question: ask the privacy team'],
        short: 'Deleting the rows is the first step, and it is not the last. In my recording customer 7 had **' + IEr.had + '** orders in **' + IEr.disk_files + '** files. The delete wrote **' + IEr.files_added + '** new files, and the table read **' + IEr.rows_after + '** rows and **' + IEr.rows_customer + '** orders of the customer. The old files stayed on disk: a plain read of the Parquet files still found **' + IEr.disk_rows + '** orders, and time travel read the old version. Only after the old versions were expired (Iceberg) or vacuumed (Delta Lake), and the files deleted, did the plain read find **' + IEr.after_cleanup_rows + '**. Then time travel to the old version failed. Next come the copies: backups, exports and downstream tables. Whether the request is finished when the table stops showing the customer is a legal question, so I ask the privacy team.',
        fu: [['What about deletion vectors?', 'A delete can leave the data file and record the deleted rows beside it, so the rows stay in the file until a rewrite (documentation, not run).'], ['How do you check?', 'Read the Parquet files with no table, as my recording did with DuckDB, and count the orders of the customer.']],
        trap: 'Saying that the delete statement finishes the job.',
        real: 'Tell about an erase request that you handled, and what you checked afterwards.'
      }),

      B.qa({
        id: 'qa-retention', t: 2, tag: 'Table formats', secs: 90,
        q: 'How long do you keep old versions of a table?',
        pts: ['A choice about how far back you can read', 'Audits and recovery want long, erasure and cost want short', 'Expiry and vacuum end time travel', 'Agree it, write it down, schedule the clean up'],
        short: 'It is a decision about how far back you can read, and how long deleted data stays. Time travel, audits and recovery from a bad load want a long retention. Erase requests, storage cost and the size of the metadata want a short one. In my recordings, expiry and vacuum ended time travel at once: Iceberg said `Snapshot not found`, and Delta Lake said `' + DV.time_travel_error + '`. Delta Lake refused a retention of 0 hours, and its message names **' + DV.retention + '** hours as the minimum, until I switched a check off. I pick a number with the people who audit and with the privacy team, and I start with seven days for a table that changes every day. I write it down and run the clean up on a schedule. Data that must live longer I keep as its own table.',
        fu: [['What if an audit needs last year?', 'Keep that data as a separate table or a copy. Do not keep every version of a busy table for a year.']],
        trap: 'Choosing a retention to save space without asking who needs to read old data.',
        real: 'Say what retention your tables have, and who chose it.'
      }),

      B.recap({
        id: 'm6-recap', n: 6, badge: 'Table Doctor', color: '#0369A1',
        pts: [
          '**' + IS.files + '** appends of **' + IS.rows_per_file + '** rows made **' + IS.files + '** files in both formats. A query for one day opened **' + IS.opens + '** of the **' + IS.of + '**, and after the compaction **' + IR.opens + '** of **' + IR.files + '**.',
          'The compaction deleted nothing: **' + IR.disk['data files'] + '** data files were on disk. PyIceberg 0.12 needed a hand written rewrite. Delta Lake used `OPTIMIZE`, and its second checkpoint held **' + DO.cp_adds + '** `add` and **' + DO.cp_removes + '** `remove` actions.',
          'The expiry left **' + IX.left + '** snapshot and deleted no file in PyIceberg 0.12: **' + IX.unlisted + '** files were listed by no snapshot. `VACUUM` deleted **' + DV.deleted + '** files, and only with the retention check off.',
          'Time travel ended with the clean up: `Snapshot not found` in Iceberg, `' + DV.time_travel_error + '` in Delta Lake.',
          'The delete of customer 7 left **' + IEr.disk_rows + '** orders in **' + IEr.disk_files + '** old files until the old versions were cleaned up. A plain read of the files found them.'
        ],
        lines: [
          'I can measure the cost of small files by the files that a query opens.',
          'I can say what a compaction, an expiry and a vacuum delete, and what time travel does afterwards.',
          'I can handle an erase request and check it with a plain read of the files.'
        ]
      })
    ]
  });
})();
