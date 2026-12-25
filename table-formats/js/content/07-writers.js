/* Mission 7: two writers on one table. Both writers load the same state, the first one commits, and the second one is refused or retries.
   Every number in the recorded scenes comes from js/real.js: what iceberg_race.py and delta_race.py printed, and the counts of files on disk.
   The writers were two table handles in one Python process, one after the other, and the second was prepared before the first committed.
   Isolation levels, retry settings, conflict rules for other engines and the atomic step on an object store did not run. The scenes about them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var IR = C('ice_race'), DR = C('delta_race');
  var IA = IR.appends, IO = IR.deletes_other, IS = IR.deletes_same, ISC = IR.schema, IRD = IR.reader, ICR = IR.crash;
  var DA = DR.appends, DOT = DR.deletes_other, DSM = DR.deletes_same, DDA = DR.delete_append, DU = DR.updates, DRT = DR.retry, DRD = DR.reader, DVC = DR.vacuum, DST = DR.stale;
  var IPY = G.file('iceberg_race.py'), DPY = G.file('delta_race.py');
  var NEVER = G.table('delta_race.files');

  /* the first line of a catalog message, without the word that the program put in front of it */
  var REFUSED = IA.message.replace(/^refused: /, '');
  var REFUSED_SHORT = REFUSED.replace(/^Requirement failed: /, '');

  /* the lessons rely on these facts in the recording */
  G.expect(IA.refused === 1 && IA.retried === 1 && IA.rows === 250 && IA.snapshots === 5 && IA.unlisted === 'none' && /branch main has changed: expected id s1, found s2/.test(IA.message), 'Iceberg: two appends, the second refused once and retried once, 250 rows');
  G.expect(IO.accepted === true && IO.rows === 248 && IO.unlisted === 'none', 'Iceberg: two deletes in different files, both accepted, 248 rows');
  G.expect(/^ValidationException/.test(IS.error) && IS.rows === 247 && IS.unlisted === '1 data file', 'Iceberg: two deletes in the same file, the second failed, 247 rows and 1 file left behind');
  G.expect(ISC.error === 'CommitFailedException: Requirement failed: current schema id has changed: expected 0, found 1' && ISC.same_object_failed === 3 && ISC.object_schema_id === 0 && ISC.catalog_schema_id === 1 && /region$/.test(ISC.columns), 'Iceberg: the second schema change failed, three more tries failed, a reload worked');
  G.expect(IRD.before === 247 && IRD.after === 247 && IRD.new === 267, 'Iceberg: the held reader read 247, 247 and a new reader 267');
  G.expect(ICR.message === 'the writer was killed before the commit' && ICR.rows === 267 && ICR.left === '1 data file, 1 manifest, 1 manifest list' && ICR.unlisted_before === '1 data file' && ICR.unlisted_after === '2 data files, 1 manifest, 1 manifest list', 'Iceberg: a writer killed before the commit left 1 data file, 1 manifest and 1 manifest list');
  G.expect(DA.loaded === 2 && DA.version === 4 && DA.rows === 250 && DA.log === '3 WRITE, 4 WRITE', 'Delta: two appends became versions 3 and 4, 250 rows');
  G.expect(DOT.accepted === true && DOT.rows === 248 && DOT.version === 6, 'Delta: two deletes in different files, both accepted, 248 rows at version 6');
  G.expect(/^CommitFailedError/.test(DSM.error) && DSM.rows === 247 && DSM.version === 7 && DU.error === DSM.error, 'Delta: two deletes in the same file, the second failed, 247 rows, and the update gave the same message');
  G.expect(DDA.accepted === true && DRT.version === 11 && DRT.log === '9 DELETE, 10 UPDATE, 11 UPDATE', 'Delta: a delete with an append was accepted, and the log after the reload');
  G.expect(DRD.before === 251 && DRD.after === 251 && DRD.new === 271, 'Delta: the held reader read 251, 251 and a new reader 271');
  G.expect(DVC.would_delete === 6 && DVC.rows === 271 && DVC.files_before === '7 in the current version, 6 removed by a commit, 2 listed by no commit', 'Delta: the vacuum would delete 6 files, and 2 files that no commit lists');
  G.expect(DST.tries === 3 && DST.failed === 3 && DST.object_version === 14 && DST.log_version === 15 && DST.left === 3 && DST.after_reload === 16, 'Delta: three tries on a stale table object failed and left 3 files');
  G.expect(JSON.stringify(NEVER.rows) === JSON.stringify([['deletes in different files', 5, 2, 0], ['deletes in the same file', 5, 3, 1], ['updates', 6, 5, 2], ['vacuum', 7, 6, 2], ['after vacuum', 7, 0, 2]]), 'Delta: the files on disk by group');

  /* the files on disk after each step of the Delta program, with the words that a reader needs */
  var NEVER_COLS = ['stage', 'live files', 'removed by a commit', 'listed by no commit'];
  var NEVER_ROWS = NEVER.rows.map(function (r) { return [{ 'deletes in different files': 'Two deletes, different files', 'deletes in the same file': 'Two deletes, same file', 'updates': 'Two updates, same file', 'vacuum': 'Before the vacuum', 'after vacuum': 'After the vacuum' }[r[0]], r[1], r[2], r[3]]; });

  /* the cases of the comparison, and the messages that each format gave */
  var MSG_COLS = ['Case', 'Iceberg said', 'Delta Lake said'];
  var MSG_ROWS = [
    ['Two appends', REFUSED + ', and then the retry was accepted', 'Accepted as version ' + DA.version + ', with no message'],
    ['Two deletes, same file', IS.error, DSM.error],
    ['Two schema changes', ISC.error, 'Not run'],
    ['Two updates, same file', 'Not run', DU.error]
  ];
  var READER_COLS = ['format', 'rows before the commit', 'same reader after the commit', 'a new reader'];
  var READER_ROWS = [['Iceberg', IRD.before, IRD.after, IRD.new], ['Delta Lake', DRD.before, DRD.after, DRD.new]];

  LAB.addChapter({
    id: 'm7', n: 7, title: 'Two writers at once: commits, conflicts and readers', short: 'Writers', blurb: 'What happens when two jobs commit to one table, and what a refused writer leaves behind', minutes: 55,
    focus: ['mart'],
    goals: [
      'Say how each format lets only one of two writers commit first.',
      'Predict which pairs of writes both commit, and read the error when one fails.',
      'Say what a reader sees while a writer commits, and what a refused or killed writer leaves on disk.',
      'Retry the right way: reload the table first.'
    ],
    say: 'Two jobs often write one table. This mission starts both from the same state, lets one commit first, and reads what the other one gets.',
    scenes: [
      B.flow({
        id: 'm7-flow', t: 1, src: 'rec', title: 'Two writers, one table', g: 'race', legend: true,
        steps: [
          { say: 'Two writers read the same version of a table, and each prepares a change. This mission lets one commit first and records what the other one gets, in both formats. Press Next.', focus: ['wa', 'wb', 'chk', 'tab'], cap: 'Two writers, one table.' },
          { say: 'Step 1. Writer A sends its commit first. Neither format locks the table while a writer prepares its files, so Writer B prepared its change at the same time and sends it second.', on: ['e1'], focus: ['wa', 'chk'], tags: ['tg_first'], cap: 'The first commit arrives.' },
          { say: 'Step 2. The check passes, because the table is still where Writer A read it. The table moves on by one version. In my Delta recording that was version **' + (DA.loaded + 1) + '**.', on: ['e2'], focus: ['chk', 'tab'], cap: 'The table moves on.' },
          { say: 'Step 3. Writer B sends its commit, built on the old version. The check finds that the table has moved, and refuses. The Iceberg catalog said: `' + REFUSED_SHORT + '`.', on: ['e3'], focus: ['wb', 'chk'], tags: ['tg_refuse'], cap: 'The second commit is refused.' },
          { say: 'Step 4. Writer B reloads the table and checks whether its change touches what Writer A changed. Two appends: accepted after **' + IA.retried + '** retry. Two deletes in the same file: failed.', on: ['e4'], focus: ['wb', 'chk'], tags: ['tg_retry'], cap: 'Reload, check, retry or fail.' }
        ]
      }),

      B.term({
        id: 'm7-term-ice', t: 1, src: 'rec', title: 'Two writers on the Iceberg table',
        say: 'I ran `iceberg_race.py`. Two handles load the same table, the first one commits, and the second one was prepared before that commit. It runs five parts. Press Next.',
        lines: function () { return G.plain(X('ice.race.run')); },
        after: 'Read the five parts. Two appends: the second writer was refused **' + IA.refused + '** time and retried **' + IA.retried + '** time, and the table has **' + IA.rows + '** rows. Two deletes in different files: accepted after **1** retry. Two deletes in the same file: `ValidationException`, and the table keeps **' + IS.rows + '** rows. Two schema changes: the second failed, and so did **' + ISC.same_object_failed + '** more tries on the same table object. A reader that held the table read **' + IRD.before + '** rows before and after another commit, and a new reader read **' + IRD.new + '**. A writer that was killed before its commit left **' + ICR.left + '**, and the table still read **' + ICR.rows + '** rows.',
        afterKind: 'tip',
        doneSay: 'One swap wins. The second writer reloads, and an append can go again. Two deletes in one file cannot.'
      }),

      B.term({
        id: 'm7-term-delta', t: 1, src: 'rec', title: 'Two writers on the Delta table',
        say: 'I ran `delta_race.py` the same way. It adds a delete with an append, two updates, a vacuum, and a writer that tries again on an old table object. Press Next.',
        lines: function () { return G.plain(X('delta.race.run')); },
        after: 'Two appends: the log has `' + DA.log + '`, and the table has **' + DA.rows + '** rows. Two deletes in different files: accepted. Two deletes in the same file: `CommitFailedError`, and **' + DSM.rows + '** rows. A delete with an append: accepted. Two updates in the same file: `CommitFailedError`, and a reload fixed it. A reader that held the table read **' + DRD.before + '** rows twice, and a new reader read **' + DRD.new + '**. `VACUUM` would delete **' + DVC.would_delete + '** files, and the **2** files that no commit lists stayed. A writer that tried again **' + DST.tries + '** times on the same table object failed **' + DST.failed + '** times and left **' + DST.left + '** more files.',
        afterKind: 'tip',
        doneSay: 'The first commit takes the next version number. The second one retries or fails, and a retry starts with a reload.'
      }),

      B.cmp({
        id: 'm7-cmp-pairs', t: 1, src: 'rec', title: 'Which pairs of writes both commit',
        say: 'The same pairs of writes in both formats. Press Next to read the table.',
        cols: ['Two writers', 'Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'],
        hl: 1,
        rows: [
          ['Two appends', 'Accepted after ' + IA.retried + ' retry', 'Accepted, as version ' + DA.version],
          ['Two deletes in different files', 'Accepted after 1 retry', 'Accepted'],
          ['Two deletes in the same file', 'Failed after 1 retry', 'Failed'],
          ['A delete and an append', 'Not run', 'Accepted'],
          ['Two updates in the same file', 'Not run', 'Failed. A reload fixed it'],
          ['Two schema changes', 'Failed. A reload fixed it', 'Not run']
        ],
        steps: [
          { upto: 2, say: 'Two appends cannot clash, and neither can two deletes in different files. Iceberg was refused once and retried. Delta Lake gave the second append the next version number.' },
          { upto: 4, say: 'Two deletes in the same file fail in both formats: the first writer rewrote the file that the second one wanted to rewrite. A delete with an append was accepted in Delta Lake. I did not run it in Iceberg.' },
          { upto: 6, say: 'Two updates in one file failed in Delta Lake, and a reload fixed it. Two schema changes failed in Iceberg, and a reload fixed it. Cells that say Not run are not recorded.' }
        ]
      }),

      B.cmp({
        id: 'm7-cmp-msgs', t: 1, src: 'rec', title: 'What the second writer was told',
        say: 'The first line of each message that the second writer got. Press Next to read one row at a time.',
        cols: MSG_COLS,
        rows: MSG_ROWS,
        steps: [
          { upto: 1, say: 'Two appends. The Iceberg catalog holds the snapshot that the table is at, and the writer says which one it built on. They differ, so the catalog refused, and PyIceberg reloaded and committed again. Delta Lake gave no message. The labels s1 and s2 stand for snapshot ids.' },
          { upto: 2, say: 'Two deletes in the same file. After the retry PyIceberg found a data file that Writer A had added, and that file matches the filter of Writer B. It stopped after **1** retry instead of guessing. Delta Lake gave a message about new data.' },
          { upto: 3, say: 'Two schema changes. The writer says which schema id it built on: **' + ISC.object_schema_id + '**. The catalog was at **' + ISC.catalog_schema_id + '**. No retry fixes that without a reload.' },
          { upto: 4, say: 'Two updates in the same file gave Delta Lake the same message as the two deletes: a concurrent transaction added new data. Writer A had removed the file and added a new one.' }
        ]
      }),

      B.rows({
        id: 'm7-rows-reader', t: 1, src: 'rec', title: 'A reader that holds the table',
        steps: [
          {
            say: 'A reader loaded the Iceberg table and read **' + IRD.before + '** rows. A writer then committed **20** orders. The same reader read again and found **' + IRD.after + '**. A new reader found **' + IRD.new + '**.',
            tabs: [{ layer: 'RECORDED', name: 'One reader, one commit in between', c: 'raw', cols: READER_COLS, rows: READER_ROWS, trk: 0 }]
          },
          {
            say: 'Delta Lake did the same. The reader that held the table read **' + DRD.before + '** rows before and **' + DRD.after + '** after the commit, and a new reader read **' + DRD.new + '**. Nobody saw half of a commit.',
            tabs: [{ layer: 'RECORDED', name: 'One reader, one commit in between', c: 'raw', cols: READER_COLS, rows: READER_ROWS, trk: 1 }],
            notes: ['The reader keeps working because the files of its state stay on disk. Mission 6 showed time travel failing once a clean up removed such files. The retention time is also there for running readers (documentation).']
          }
        ]
      }),

      B.widget({ id: 'm7-lab-race', kind: 'racelab', t: 1, src: 'rec', title: 'Lab: what the second writer gets' }),

      B.quiz({
        id: 'm7-q-append', t: 1, src: 'rec',
        q: 'Two jobs each append **50** orders to the same table, and both started from the same state. What happens?',
        opts: [
          { t: 'Both commit. The second one is refused, reloads, and commits again, and the table has ' + IA.rows + ' rows', fb: '' },
          { t: 'The second job replaces the work of the first one, and the table has ' + (IA.rows - 50) + ' rows', fb: 'An append adds files and never replaces the files that another commit added. The recording shows ' + IA.rows + ' rows.' },
          { t: 'The second job fails, and a person must run it again', fb: 'In both recordings the second append committed without a person. Iceberg refused it ' + IA.refused + ' time and retried ' + IA.retried + ' time. Delta Lake wrote it as version ' + DA.version + '.' },
          { t: 'Both jobs commit as the same version number', fb: 'Only one commit can take a version number. The Delta Lake log has `' + DA.log + '`.' }
        ],
        ok: 0,
        why: 'The table had **150** orders and both writers added **50**: **' + IA.rows + '** rows. Iceberg refused the second writer **' + IA.refused + '** time with `' + REFUSED_SHORT + '`, and PyIceberg committed again on top of the new state. Delta Lake gave the second commit the next version number: the log has `' + DA.log + '`. An append cannot clash with another append, so neither format asked a person.'
      }),

      B.quiz({
        id: 'm7-q-same', t: 1, src: 'rec',
        q: 'Orders **6** and **7** are in the same file. Writer A deletes order 6. Writer B, started from the same state, deletes order 7. What happens?',
        opts: [
          { t: 'The second delete fails in both formats. Order 6 is gone, order 7 is still there, and the table has ' + IS.rows + ' rows', fb: '' },
          { t: 'Both deletes work, and the table has ' + (IS.rows - 1) + ' rows', fb: 'Writer B had prepared a new version of the file that Writer A rewrote. The recording shows ' + IS.rows + ' rows, and order 7 still in the table.' },
          { t: 'The second delete works, and the first one is undone', fb: 'A later commit never undoes an earlier one. Order 6 stayed deleted.' },
          { t: 'Both deletes fail, and the table still has ' + IO.rows + ' rows', fb: 'Writer A committed first. The table read ' + IS.rows + ' rows afterwards, not ' + IO.rows + '.' }
        ],
        ok: 0,
        why: 'Both formats refused the second delete. Iceberg tried again and then stopped with `ValidationException`, because the first delete had added a file that matches the filter of the second. Delta Lake said `CommitFailedError`. The table read **' + IS.rows + '** rows, and the file that Writer B had written stayed on disk: **1** file that no snapshot or commit lists.'
      }),

      B.quiz({
        id: 'm7-q-reader', t: 1, src: 'rec',
        q: 'A reader loads the Iceberg table and reads **' + IRD.before + '** rows. A writer commits **20** more orders. The reader reads again with the same table object. How many rows does it find?',
        opts: [
          { t: IRD.after + '. The reader still holds the state that it loaded', fb: '' },
          { t: IRD.new + '. Every read sees the newest commit', fb: 'A new reader read ' + IRD.new + '. The reader that held the table read ' + IRD.after + ' both times.' },
          { t: 'Something between ' + IRD.before + ' and ' + IRD.new + ', because a commit writes file by file', fb: 'A commit is one swap. A reader sees all of it or none of it, and in the recording it saw none of it.' },
          { t: 'An error, because the table changed under the reader', fb: 'No error. The old files stay on disk, so the reader finished on them.' }
        ],
        ok: 0,
        why: 'The recording shows **' + IRD.before + '** rows before the commit and **' + IRD.after + '** after it for the reader that held the table, and **' + IRD.new + '** for a new reader. Delta Lake gave **' + DRD.before + '**, **' + DRD.after + '** and **' + DRD.new + '**. A reader works on one state until it loads the table again.'
      }),

      B.quiz({
        id: 'm7-q-crash', t: 1, src: 'rec',
        q: 'A writer dies after it wrote its files and before the catalog swaps the pointer. The table read **' + ICR.rows + '** rows before. What does the table read afterwards, and what is on disk?',
        opts: [
          { t: 'The same ' + ICR.rows + ' rows. The files of the writer stay on disk, and no snapshot lists them', fb: '' },
          { t: (ICR.rows + 30) + ' rows, because the files were written', fb: 'The table is what the pointer names. Nothing names the new files, so no reader reads them.' },
          { t: 'The table is broken until somebody repairs it', fb: 'The recording read ' + ICR.rows + ' rows, as before. The pointer never moved.' },
          { t: 'The catalog deletes the files of the writer', fb: 'Nobody deleted them. The recording found ' + ICR.left + ' that the writer left.' }
        ],
        ok: 0,
        why: 'The pointer is the commit. The writer died before the swap, so the table read **' + ICR.rows + '** rows, as before. The recording found **' + ICR.left + '** left by the writer. With the **1** file from the refused delete earlier, that made **' + ICR.unlisted_after + '** that no snapshot lists. Mission 6 shows how a clean up finds them.'
      }),

      B.quiz({
        id: 'm7-q-schema', t: 1, src: 'rec',
        q: 'Two Iceberg writers start from schema **' + ISC.object_schema_id + '**. Writer A adds the column `channel`. Writer B adds the column `region`. What does Writer B get?',
        opts: [
          { t: 'A refusal, because the schema changed while it prepared. After a reload the same change works', fb: '' },
          { t: 'Success, because two different columns cannot clash', fb: 'The writer says which schema id it built on, and the catalog compares it with the current one. In PyIceberg 0.12 with a SQL catalog it said: ' + ISC.error.replace(/^CommitFailedException: /, '') + '.' },
          { t: 'Success, and the table loses the column `channel`', fb: 'The recording lists both columns at the end: ' + ISC.columns.split(', ').slice(-2).join(' and ') + '.' },
          { t: 'A silent failure, and the column is missing', fb: 'The second change raised `CommitFailedException`. Nothing failed in silence.' }
        ],
        ok: 0,
        why: 'The second change failed with `' + ISC.error + '`. The table object of Writer B still believed that the schema id was **' + ISC.object_schema_id + '**, and the catalog was at **' + ISC.catalog_schema_id + '**. After a reload the change worked, and the table has both columns: `' + ISC.columns.split(', ').slice(-2).join('` and `') + '`.'
      }),

      B.bug({
        id: 'm7-bug-retry', t: 1, q: 'This job retries a refused schema change up to three times. Click the line that makes every retry fail.',
        file: 'add_region.py', lang: 'python',
        code: 'def add_region(table):\n    for attempt in range(3):\n        try:\n            with table.update_schema() as change:\n                change.add_column("region", StringType())\n            return\n        except CommitFailedException:\n            pass\n    raise RuntimeError("could not add the column")\n',
        bad: [8],
        hint: 'What does the table object know after the first refusal?',
        why: 'The table object keeps the state that it loaded. In the recording its schema id stayed **' + ISC.object_schema_id + '** while the catalog was at **' + ISC.catalog_schema_id + '**. The first change failed, and so did **' + ISC.same_object_failed + '** more tries on the same object, all with the same message. The change worked only after the program loaded the table again. Delta Lake did the same: **' + DST.failed + '** of **' + DST.tries + '** tries on a stale table object failed, and each one left a file behind.',
        fix: 'def add_region(catalog, name):\n    for attempt in range(3):\n        table = catalog.load_table(name)   # read the current state first\n        try:\n            with table.update_schema() as change:\n                change.add_column("region", StringType())\n            return\n        except CommitFailedException:\n            continue\n    raise RuntimeError("could not add the column")\n',
        cheer: 'A retry starts with a reload.'
      }),

      B.order({
        id: 'm7-ord', t: 1, q: 'Put the steps of an optimistic commit in order.',
        items: [
          'Read the current state of the table',
          'Write the new data files',
          'Ask the catalog or the log to commit, on top of the state that you read',
          'If it is refused, reload, check for a clash, and try again or fail'
        ],
        why: 'The writer prepares its files before it knows whether it will be refused, which is why a refused writer leaves files behind: **' + IS.unlisted + '** after the refused Iceberg delete, and **' + DST.left + '** more after the refused Delta tries. The commit is the last step, and the reload comes before every new try.'
      }),

      B.qa({
        id: 'qa-two-writers', t: 1, tag: 'Table formats', secs: 90,
        q: 'What happens when two jobs write to the same Iceberg or Delta table at once?',
        pts: ['Optimistic: no lock while a writer prepares', 'One commit wins, the other is refused', 'Appends retry and succeed', 'Deletes or updates of the same file fail', 'A retry starts with a reload'],
        short: 'Both formats are optimistic. Nobody locks the table. Each writer reads the current state, writes its data files, and then asks to commit on top of that state. One commit wins. In **Iceberg** the catalog swaps the pointer only if the table is still at the snapshot that the writer read. In **Delta Lake** only one writer can create the next numbered log file (documentation). The loser reloads and checks whether its change clashes. In my recordings two appends of 50 orders both committed: Iceberg refused the second one **' + IA.refused + '** time and retried, Delta Lake wrote it as version **' + DA.version + '**, and the table had **' + IA.rows + '** rows. Two deletes in the same file did not both commit: the second one failed in both formats, and the table kept **' + IS.rows + '** rows. A retry on the same table object failed **' + ISC.same_object_failed + '** times out of **' + ISC.same_object_failed + '**. A retry starts with a reload.',
        fu: [['Is there a lock?', 'No. A writer prepares its files with no lock, and only the commit is atomic.'], ['What if two jobs update the same rows all day?', 'They will clash often. Give each job its own partition or its own time slot, or put one writer in front of the table.']],
        trap: 'Saying that the table locks, or that the second write silently wins.',
        real: 'Describe two jobs that wrote to one table, and what you did about the failures.'
      }),

      B.code({
        id: 'm7-code-ice', t: 2, src: 'rec', title: 'iceberg_race.py: five parts', file: 'iceberg_race.py', lang: 'python', code: IPY,
        steps: [
          { say: 'The catalog answers every commit. This wrapper records each answer, `accepted` or `refused: ...`, so the program can print what the second writer was told. Press Next.', lines: G.span(IPY, /^# The catalog answers every commit/, /^catalog\.commit_table = watched_commit/) },
          { say: 'This helper lists the files of the table folder that no snapshot lists. It is the idea of `orphans` in mission 6, and it is how the program finds what a refused or killed writer left behind.', lines: G.span(IPY, /^def unlisted\(t\)/, /^    return sorted\(str\(p\.relative_to/) },
          { say: 'Part 1. Two handles load the same table. Writer A appends, then Writer B appends from the old state. B was refused **' + IA.refused + '** time and retried **' + IA.retried + '** time, and the table has **' + IA.rows + '** rows.', lines: G.span(IPY, /^# 1\. Two appends/, /^print\('appends: files that no snapshot lists/) },
          { say: 'Part 2. One loop runs twice: orders 5 and 75 in different files, then orders 6 and 7 in the same file. The second delete sits in a `try`, because it may fail.', lines: G.span(IPY, /^# 2\. Two deletes/, /^    print\('deletes in %s: files that no snapshot lists/) },
          { say: 'Part 3. Both writers start from schema ' + ISC.object_schema_id + '. A adds a column. B fails, tries **' + ISC.same_object_failed + '** more times on the same object, and works only after `load()` gives it a new one.', lines: G.span(IPY, /^# 3\. Two writers change the schema/, /^print\('schema: after a reload the same change works/) },
          { say: 'Part 4. A reader loads the table and counts the rows. A writer commits **20** more orders. The reader counts again on the same object, and a new reader counts too.', lines: G.span(IPY, /^# 4\. A reader that holds the table/, /^print\('reader:/) },
          { say: 'Part 5. The writer dies on purpose: the program replaces `commit_table` with a function that raises. The files are written and the pointer never moves.', lines: G.span(IPY, /^# 5\. A writer dies/, /^print\('crash: files that no snapshot lists now/) }
        ],
        note: 'The two writers are two table handles in one Python process. A real pair of writers are two processes or two machines, and the catalog does the same refusal.'
      }),

      B.code({
        id: 'm7-code-delta', t: 2, src: 'rec', title: 'delta_race.py: eight parts', file: 'delta_race.py', lang: 'python', code: DPY,
        steps: [
          { say: 'This helper sorts the data files on disk into three groups: the files of the current version, the files that a commit removed, and the files that no commit ever listed. Press Next.', lines: G.span(DPY, /^def accounting\(\)/, /^    print\('%s: data files on disk/) },
          { say: 'Part 1. Both writers load version ' + DA.loaded + '. A appends, then B appends from the old state. B became version **' + DA.version + '**, and the table has **' + DA.rows + '** rows.', lines: G.span(DPY, /^# 1\. Two appends/, /^print\('appends: the log has the commits/) },
          { say: 'Part 2. One loop runs twice: different files, then the same file. The second delete sits in a `try`. After each pair the helper counts the files on disk.', lines: G.span(DPY, /^# 2\. Two deletes/, /^    say_files\('deletes in %s' % label\)/) },
          { say: 'Part 3. A delete races with an append to the same day. Writer B deletes order 9 after Writer A appended other orders. It was accepted.', lines: G.span(DPY, /^# 3\. A delete that races with an append/, /^    print\('delete and append: the delete failed/) },
          { say: 'Parts 4 and 5. Two updates in the same file: the second one fails. Then Writer B loads the table again and the update works. The log shows `' + DRT.log + '`.', lines: G.span(DPY, /^# 4\. Two updates/, /^print\('retry: after a reload/) },
          { say: 'Part 6. A reader loads the table and counts the rows. A writer appends **20** orders. The reader counts again on the same object: **' + DRD.after + '** rows, and a new reader finds **' + DRD.new + '**.', lines: G.span(DPY, /^# 6\. A reader that holds the table/, /^print\('reader:/) },
          { say: 'Part 7. A vacuum with a retention of 0 and the check off. A dry run says how many files it would delete. After the real run the helper counts again.', lines: G.span(DPY, /^# 7\. A refused commit leaves its files behind/, /^print\('vacuum: the table still reads/) },
          { say: 'Part 8. Writer B tries the same update **' + DST.tries + '** times on a stale table object. All fail with the same message, and the helper counts **' + DST.left + '** more files that no commit lists. A reload makes it work.', lines: G.span(DPY, /^# 8\. A refused writer that tries again/, /^print\('stale handle: after a reload/) }
        ]
      }),

      B.rows({
        id: 'm7-rows-never', t: 2, src: 'rec', title: 'Files that no commit lists',
        steps: [
          {
            say: 'Two deletes in different files: both committed. Commits removed **' + NEVER.rows[0][2] + '** files, and **' + NEVER.rows[0][3] + '** files on disk are listed by no commit. Clean commits leave nothing to find. Live files are the ones that the current version lists.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake files on disk', c: 'stg', cols: NEVER_COLS, rows: NEVER_ROWS, trk: 0 }],
            notes: ['The program counted the data files on disk with plain Python, and compared them with every `add` action in the log.']
          },
          {
            say: 'Two deletes in the same file: the loser had written its new file before it learned that it was refused. That file is on disk and no commit lists it: **' + NEVER.rows[1][3] + '** file.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake files on disk', c: 'stg', cols: NEVER_COLS, rows: NEVER_ROWS, trk: 1 }]
          },
          {
            say: 'The refused update left another one: **' + NEVER.rows[2][3] + '** files that no commit lists. **' + NEVER.rows[2][2] + '** files that commits removed are still on disk too.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake files on disk', c: 'stg', cols: NEVER_COLS, rows: NEVER_ROWS, trk: 2 }]
          },
          {
            say: 'Before the vacuum: **' + NEVER.rows[3][1] + '** files in the current version, **' + NEVER.rows[3][2] + '** removed by a commit, **' + NEVER.rows[3][3] + '** listed by no commit. A dry run with a retention of 0 would delete **' + DVC.would_delete + '**.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake files on disk', c: 'stg', cols: NEVER_COLS, rows: NEVER_ROWS, trk: 3 }]
          },
          {
            say: 'After the vacuum the **' + NEVER.rows[3][2] + '** removed files were gone. The **' + NEVER.rows[4][3] + '** files that no commit lists stayed. That is what delta-rs 1.7 did here. Ask what your engine does.',
            tabs: [{ layer: 'RECORDED', name: 'Delta Lake files on disk', c: 'stg', cols: NEVER_COLS, rows: NEVER_ROWS, trk: 4 }],
            notes: ['Documentation: the Spark VACUUM of Delta Lake deletes files that the table does not reference and that are older than the retention time. I did not run it. In Iceberg my walk over the folder deleted such files (mission 6): the refused delete left ' + IS.unlisted + ', and the killed writer left ' + ICR.left + '.']
          }
        ]
      }),

      B.quiz({
        id: 'm7-q-vacuum', t: 2, src: 'rec',
        q: 'The Delta table has **' + NEVER.rows[3][3] + '** files that no commit lists, left by refused writers, and **' + NEVER.rows[3][2] + '** files that commits removed. You run `VACUUM` with a retention of 0 hours and the check switched off. What is left on disk in the recording?',
        opts: [
          { t: NEVER.rows[4][1] + ' files of the current version, and the ' + NEVER.rows[4][3] + ' that no commit lists. The vacuum deleted the ' + NEVER.rows[3][2] + ' removed files only', fb: '' },
          { t: 'Only the ' + NEVER.rows[4][1] + ' files of the current version. A vacuum deletes everything that is not live', fb: 'Some engines do that (documentation). In the recording delta-rs left ' + NEVER.rows[4][3] + ' files that no commit lists after the real vacuum.' },
          { t: 'All ' + (NEVER.rows[3][1] + NEVER.rows[3][2] + NEVER.rows[3][3]) + ' files, because a vacuum with a retention of 0 deletes nothing', fb: 'The dry run listed ' + DVC.would_delete + ' files, and the real run deleted them.' },
          { t: (NEVER.rows[4][1] + NEVER.rows[3][3] + NEVER.rows[3][2]) + ' files: the refused retention of 0 stopped the vacuum', fb: 'A retention of 0 is refused while the check is on. In this part of the recording the check was switched off, and the vacuum ran.' }
        ],
        ok: 0,
        why: 'The dry run said **' + DVC.would_delete + '** files, and after the real run the helper counted **' + NEVER.rows[4][1] + '** files of the current version, **' + NEVER.rows[4][2] + '** removed by a commit and **' + NEVER.rows[4][3] + '** listed by no commit. In this recording delta-rs removed the files that commits had removed. It left the files that no commit ever listed, so a refused or killed writer needs a clean up of its own.'
      }),

      B.talk({
        id: 'm7-talk-docs', t: 3, src: 'docs', title: 'Isolation, retries and the atomic step: documentation',
        say: 'These parts did not run here. The statements are from documentation. Press Next.',
        items: [
          ['Isolation in Iceberg', 'Iceberg describes serializable isolation: a reader uses one committed snapshot, and a write is never partly visible. For row-level operations in Spark, table properties such as `write.delete.isolation-level` choose `serializable` or `snapshot`. The default is `serializable`. A refused commit is tried again 4 times by default, set with `commit.retry.num-retries`. Check your engine and version.', 'Serializable or snapshot.', 'think'],
          ['Isolation in Delta Lake', 'The default depends on where you run it. In open-source Delta Lake the table property accepts one level, `Serializable`, and the commits recorded for the Databricks course say so. Databricks has a second, weaker level, `WriteSerializable`, and uses it by default (from memory, so check its page). In Spark the conflicts have names such as `ConcurrentAppendException` and `ConcurrentDeleteReadException`. The message in my recording speaks of added data, which looks like the first one by its wording.', 'The default differs by platform.', 'happy'],
          ['Where the atomic step lives', 'Iceberg asks the catalog to swap the pointer, and catalogs do that in different ways: a row in a database, a REST service, a lock. Delta Lake needs a create that fails if the file exists. Plain S3 did not offer that for a long time, so engines used a lock table, and newer S3 can do a conditional write. My recordings used a local disk and a SQL catalog.', 'The swap must be atomic.', 'wow'],
          ['What the checks let through', 'Under snapshot isolation two writers can each check a rule on their own snapshot and both commit, so a rule that spans both writes can break. That is called write skew. A stricter level checks more and refuses more. In my recording a delete and an append to the same day were both accepted. A weaker level such as `WriteSerializable` lets that happen, and I did not test why delta-rs accepted it.', 'Check the level for rules that span writes.', 'oops']
        ],
        cols: 2
      }),

      B.decide({
        id: 'm7-dec-jobs', t: 2, src: 'rec', title: 'Decision: two nightly jobs and a stream',
        scenario: 'A stream appends orders to one table every minute. Two nightly jobs also write to it: one deletes the orders of customers who asked to be forgotten, and one corrects statuses. Both nightly jobs rewrite files of the last month, and both start at 02:00. What do you change?',
        opts: [
          { t: 'Run the two nightly jobs one after the other, and let each one reload and retry once if it is refused. Leave the stream alone', d: 'The stream appends and the jobs rewrite, and that pair was accepted in the Delta recording. The two jobs clash with each other, so they take turns.' },
          { t: 'Add a lock table outside the table format and make every writer take it', d: 'No refusals any more.', lose: 'The lock blocks the stream for as long as a nightly job runs. In the recordings appends retried and committed without any lock.' },
          { t: 'Let a failed job try again on the same table object until it works', d: 'No code to change.', lose: 'In the recording ' + DST.failed + ' of ' + DST.tries + ' tries on a stale object failed with the same message, and each Delta try left a file behind. A retry starts with a reload.' },
          { t: 'Stop the stream while the nightly jobs run', d: 'No clash at all.', lose: 'It trades a gap in the stream for peace in the nightly jobs. Use it only if the jobs cannot be separated in time or in files.' }
        ],
        pick: 0,
        why: 'The recordings sort the pairs: two appends commit, a delete with an append committed in Delta Lake, and two deletes or two updates in one file fail. Two nightly jobs that rewrite the same files are the failing pair. Run them one after the other, and keep the stream as it is.',
        when: 'If the two jobs touch different days, they can run together, because deletes in different files were accepted. If the stream also updates old rows, it will clash with them too, and one writer in front of the table is worth the delay.'
      }),

      B.incident({
        id: 'm7-inc-conflict', t: 2, src: 'rec', title: 'Incident: the nightly job fails and the retries fail too', time: '03:10',
        alert: '**The nightly status correction failed with CommitFailedError, and the on call engineer ran it again twice. Both runs failed with the same message.** This case is built from the recorded update conflict.',
        clues: ['The message says that a concurrent transaction added new data', 'The nightly delete job committed one minute before the failure', 'The correction job loads the table once and retries inside a loop', 'Each failed run left a data file in the table folder'],
        opts: [
          { t: 'Reload the table inside the retry loop, run the two nightly jobs one after the other, and clean up the files that the failed tries left behind', fb: '' },
          { t: 'Raise the number of retries to ten', fb: 'In the recording ' + DST.failed + ' of ' + DST.tries + ' tries on a stale table object failed with the same message. More tries on the same object fail the same way, and each one writes a file again.' },
          { t: 'Delete the stray files in the table folder by hand, right now', fb: 'A file that no commit lists may belong to a writer that is still busy. Clean up with an age limit, and fix the cause first.' },
          { t: 'Switch the nightly delete off for good', fb: 'The delete is a privacy duty. Move it in time, and keep it.' }
        ],
        best: 0,
        why: 'The recording explains all four clues. The two jobs rewrote the same file, so the second was refused. The table object of the failing job was at version **' + DST.object_version + '** while the log was at version **' + DST.log_version + '**, so every try on it failed the same way and left **1** file behind: **' + DST.left + '** files in **' + DST.tries + '** tries. After a reload the update worked, as version **' + DST.after_reload + '**.',
        checks: [
          ['Read the log', 'Which commits came between the version that the job loaded and the current version?'],
          ['Check the retry', 'Does the loop load the table again before every try?'],
          ['Count the strays', 'List the files that no commit lists, and plan a clean up with an age limit.'],
          ['Move one job', 'Run the two nightly jobs one after the other.']
        ],
        tell: 'The status correction failed at 03:10 because the delete job committed a rewrite of the same file a minute earlier. Our retry loop kept the old table object, so every try failed the same way and left a file behind. I will reload before each try, run the two jobs one after the other, and clean up the stray files with an age limit.',
        prevent: ['**Reload** the table at the start of every try', 'Run jobs that rewrite the **same files** one after the other', 'Count the files that **no commit lists**, and clean them up with an age limit']
      }),

      B.qa({
        id: 'qa-commit-atomic', t: 2, tag: 'Table formats', secs: 90,
        q: 'How does each format make a commit atomic when two writers race?',
        pts: ['Iceberg: the catalog swaps one pointer if the base is unchanged', 'Delta Lake: only one writer creates the next log file', 'Both rely on one atomic step in the storage or the catalog', 'The loser reloads and retries or fails'],
        short: 'Each format reduces the commit to one atomic step. In **Iceberg** the commit is the swap of the pointer to the current metadata file, and the catalog does it only if the pointer still has the value that the writer started from. In my recording the catalog answered `' + REFUSED_SHORT + '`, and PyIceberg reloaded and committed again. In **Delta Lake** the commit is a new numbered JSON file, and only one writer can create a given number (documentation). In my recording both appends landed, as versions **' + (DA.loaded + 1) + '** and **' + DA.version + '**: the log has `' + DA.log + '`. The catch is the storage. A local disk and a SQL catalog gave an atomic step here. On an object store you rely on the catalog, a lock table or a conditional write (documentation), and I did not run that.',
        fu: [['What if the catalog is slow?', 'Every commit waits for it, so a busy table with many writers is limited by the catalog. I did not measure that.'], ['Why did the second Delta writer not fail?', 'Its change was an append, which cannot clash with another append. A change that rewrites the same file did fail.']],
        trap: 'Saying that a format locks the table while a writer prepares its files.',
        real: 'Explain what a commit is in the table format that you use, and where it is atomic.'
      }),

      B.qa({
        id: 'qa-conflicts', t: 2, tag: 'Table formats', secs: 90,
        q: 'Which concurrent writes conflict in Iceberg and Delta Lake, and which do not?',
        pts: ['Appends do not conflict with appends', 'Deletes in different files do not conflict', 'Deletes or updates that rewrite the same file conflict', 'A schema change from a stale table is refused', 'The isolation level decides the rest'],
        short: 'It depends on what the two commits touch. In my recordings two appends both committed, and so did two deletes in different files. Two deletes of orders in the same file did not: the second writer got `ValidationException` in Iceberg and `CommitFailedError` in Delta Lake, and the table kept **' + IS.rows + '** rows. Two updates in the same file failed in Delta Lake, and a reload fixed it. Two schema changes failed in Iceberg, because the second writer built on schema **' + ISC.object_schema_id + '** and the catalog was at **' + ISC.catalog_schema_id + '**. A delete with an append to the same day was accepted in Delta Lake. The rule of thumb is that commits conflict when they rewrite the same files or change the same metadata. Which cases a level of isolation lets through is a setting (documentation), so I test the pairs that matter for my jobs.',
        fu: [['Does a retry always help?', 'No. It helps for changes that cannot clash, such as appends. For a clash the retry must reload, and then the change may still fail.']],
        trap: 'Saying that any two writes to one table conflict, or that none do.',
        real: 'Tell about two jobs that clashed on a table, and how you separated them.'
      }),

      B.qa({
        id: 'qa-isolation', t: 2, tag: 'Table formats', secs: 90,
        q: 'What isolation do Iceberg and Delta Lake give a reader and a writer?',
        pts: ['A reader sees one committed state', 'A commit is all or nothing', 'Writers use optimistic checks', 'Serializable or snapshot is a setting', 'Write skew is possible under snapshot isolation'],
        short: 'A reader works on one committed state and never sees half of a commit. In my recordings a reader that held the table read **' + IRD.before + '** rows before and **' + IRD.after + '** after another commit in Iceberg, and **' + DRD.before + '** and **' + DRD.after + '** in Delta Lake, while a new reader read **' + IRD.new + '** and **' + DRD.new + '**. Writers are optimistic: they commit, and a clash is refused. Both formats document levels of isolation for writes, serializable and a weaker one (documentation). Under a weaker level two writers can each check a rule on their own snapshot and both commit, so a rule that spans both writes can break. If a rule like that matters, I choose the stricter level or I put one writer in front of the table.',
        fu: [['Is time travel the same as isolation?', 'No. Time travel reads an old state on purpose. Isolation says which state a running reader or writer sees.']],
        trap: 'Saying that a lake table is as safe as a database table, with no word about the level.',
        real: 'Say which guarantee you rely on when a job reads a table that other jobs write.'
      }),

      B.recap({
        id: 'm7-recap', n: 7, badge: 'Conflict Solver', color: '#0369A1',
        pts: [
          'Both formats are optimistic. Writers prepare their files with no lock, and the commit is one atomic step: a pointer swap in Iceberg, a new log file in Delta Lake.',
          'Two appends of 50 orders both committed: Iceberg refused the second one **' + IA.refused + '** time and retried, Delta Lake wrote it as version **' + DA.version + '**, and the table had **' + IA.rows + '** rows.',
          'Two deletes in the same file did not both commit: `ValidationException` in Iceberg, `CommitFailedError` in Delta Lake, and **' + IS.rows + '** rows. A retry on the same table object failed **' + ISC.same_object_failed + '** times out of **' + ISC.same_object_failed + '**, so a retry starts with a reload.',
          'A reader that held the table read **' + IRD.before + '** rows twice, and a new reader read **' + IRD.new + '**. A writer killed before its commit changed nothing for readers.',
          'Refused and killed writers leave files that no commit lists: **' + NEVER.rows[4][3] + '** in Delta Lake after the vacuum, and **' + ICR.unlisted_after + '** in Iceberg.'
        ],
        lines: [
          'I can say how each format lets only one of two writers commit first.',
          'I can predict which pairs of writes both commit, and read the error when one fails.',
          'I can say what a refused or killed writer leaves on disk, and that a retry starts with a reload.'
        ]
      })
    ]
  });
})();
