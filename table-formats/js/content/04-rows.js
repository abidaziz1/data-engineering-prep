/* Mission 4: changing rows. A commit swaps files.
   Every number in the recorded scenes comes from js/real.js: what iceberg_rows.py and delta_rows.py printed, and the Delta log files that plain Python read back.
   Merge on read and deletion vectors did not run. The scenes about them say so, and every statement there is from documentation. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var IR = C('ice_rows'), DR = C('delta_rows'), IH = C('ice_health'), DH = C('delta_health'), IRC = C('ice_race'), DRC = C('delta_race');
  var ENT = G.table('ice_rows.entries'), CHG = G.table('delta_rows.changes');
  var IPY = G.file('iceberg_rows.py'), DPY = G.file('delta_rows.py');

  function text(k) { return X(k).replace(/\n+$/, ''); }
  var L3 = text('delta.rows.log3'), L5 = text('delta.rows.log5'), L7 = text('delta.rows.log7');
  var OLD_ROWS = IR.delete.records_deleted, NEW_ROWS = IR.delete.records_added;

  /* the lessons rely on these facts in the recording */
  G.expect(IR.time_travel.join() === DR.time_travel.join() && IR.time_travel.join() === '50,100,150', 'both tables read 50, 100 and 150 rows at their first three snapshots and versions');
  G.expect(IR.delete.files_deleted === 1 && IR.delete.files_added === 1 && OLD_ROWS === 50 && NEW_ROWS === 49 && IR.delete.rows === 149, 'the Iceberg delete swaps one file of 50 rows for one file of 49');
  G.expect(DR.delete.removes === 1 && DR.delete.adds === 1 && DR.delete.copied === 49 && DR.delete.deleted === 1 && DR.delete.rows === 149 && DR.delete.version === 3, 'the Delta delete swaps one file for one file, at version 3');
  G.expect(DR.update.copied + DR.update.updated === DR.delete.added_records, 'the update rewrote the whole file of 49 rows: 40 copied and 9 changed');
  G.expect(IR.upsert.snapshots === 3 && IR.upsert.commits === 1 && IR.upsert.updated === DR.merge.updated && IR.upsert.inserted === DR.merge.inserted && IR.upsert.rows === DR.merge.rows, 'both formats merged the same 15 rows to 155');
  G.expect(DR.merge.rows - DR.delete.rows === DR.merge.inserted && DR.merge.order5_back === true && IR.upsert.order5_back === true, 'the merge inserted six rows, and order 5 was one of them');
  G.expect(DR.restore.rows === DR.delete.rows && DR.restore.order5 === 'gone' && DR.restore.versions === 7 && IR.rollback.rows === 149 && IR.rollback.order5 === 'gone' && IR.rollback.snapshots === 7, 'a restore and a rollback went back to 149 rows and kept all the history');
  G.expect(IR.incremental === 100 && DR.incremental.rows === 100 && DR.incremental.files === 2, 'an incremental read of the first three loads sees 100 rows');
  G.expect(DR.feed.changes === DR.feed.inserts + CHG.rows.length && DR.feed.versions === 3 && DR.feed.change_files === 2, 'the feed holds 10 inserts and the 7 changes of the table');
  G.expect(IR.drop_day.rows === 99 && DR.drop_day.rows === 99 && DR.drop_day.file_still_on_disk === true && IR.drop_day.files_added === 0 && DR.drop_day.adds === 0, 'a dropped day removes one file and adds none');
  var PRE = CHG.rows.filter(function (r) { return r[1] === 'update_preimage'; }).length, POST = CHG.rows.filter(function (r) { return r[1] === 'update_postimage'; }).length, DEL = CHG.rows.filter(function (r) { return r[1] === 'delete'; }).length;
  G.expect(PRE === 3 && POST === 3 && DEL === 1, 'the feed has the update of three orders as pre and post images, and one delete');
  var NEW_ORDERS = IR.upsert.inserted - 1;
  G.expect(NEW_ORDERS === 5, 'the batch had five new orders of day 4, and order 5 came back as the sixth insert');
  G.expect(/"num_target_files_scanned": 3,/.test(L5) && /"num_target_files_skipped_during_scan": 0,/.test(L5) && /"num_target_files_added": 2,/.test(L5) && /"num_target_files_removed": 1,/.test(L5), 'the merge scanned 3 files, skipped none, added 2 and removed 1');
  G.expect(/"predicate": "ordered_day = '2026-03-03'::date"/.test(L7) && /"num_removed_files": 1/.test(L7), 'the dropped day is the 3rd of March and one file left');
  G.expect(IRC.reader.before === IRC.reader.after && DRC.reader.before === DRC.reader.after && IRC.reader.new > IRC.reader.after && DRC.reader.new > DRC.reader.after, 'a reader that held a version read the same count after another commit');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Changing rows: a commit swaps files', short: 'Rows', blurb: 'Delete, update, merge, time travel and the change feed, in both formats', minutes: 55,
    focus: ['ing'],
    goals: [
      'Say what a **delete**, an **update** and a **merge** do to the files of a table, with the numbers of the recording.',
      'Explain **copy on write**, and what **merge on read** and deletion vectors change.',
      'Read an old version of a table, and say what a **restore** or a **rollback** does to the history.',
      'Read only the **changes** of a table, and say what each format can show.'
    ],
    say: 'A data file is never edited. This mission shows what a delete, an update and a merge do instead, in both formats, on the same three days of orders.',
    scenes: [
      B.flow({
        id: 'm4-flow', t: 1, src: 'rec', title: 'A delete rewrites a file and swaps it in', g: 'cow', legend: true,
        steps: [
          { say: 'Order 5 was entered twice, so the file of day 1 has to lose one row. Nobody edits a Parquet file. The writer reads the old file, writes a new one and swaps one for the other in a single commit. This is **copy on write**. Press Next.', focus: ['old', 'wri', 'new', 'cmt', 'rdr'], cap: 'Read, write a new file, swap.' },
          { say: 'Step 1. The writer reads the old file of day 1. It holds **' + OLD_ROWS + '** rows.', on: ['e1'], focus: ['old', 'wri'], cap: 'The old file has ' + OLD_ROWS + ' rows.' },
          { say: 'Step 2. It writes a new file with the **' + NEW_ROWS + '** rows that stay. Iceberg recorded **' + IR.delete.records_added + '** records added, and Delta recorded **' + DR.delete.copied + '** copied rows and **' + DR.delete.deleted + '** deleted row.', on: ['e2'], focus: ['wri', 'new'], cap: 'The new file has ' + NEW_ROWS + ' rows.' },
          { say: 'Step 3. The commit lists two changes at once: the old file leaves the table and the new file joins it. Iceberg made **1** snapshot, with the operation `' + IR.delete.operation + '`, **' + IR.delete.files_deleted + '** file deleted and **' + IR.delete.files_added + '** added. Delta made version **' + DR.delete.version + '**, a `DELETE` with **' + DR.delete.removes + '** remove and **' + DR.delete.adds + '** add.', on: ['e3'], focus: ['new', 'cmt'], tags: ['tg_one'], cap: 'One commit, two changes.' },
          { say: 'Step 4. The old file stays on disk, so a reader that opened the table before the commit finishes on it, and a reader that opens the table later gets the new file. Mission 7 records this in both formats.', on: ['e4'], focus: ['cmt', 'rdr'], tags: ['tg_disk', 'tg_old'], cap: 'Old readers and new readers.' }
        ]
      }),

      B.term({
        id: 'm4-term-ice', t: 1, src: 'rec', title: 'Changing rows in the Iceberg table',
        say: 'I ran `iceberg_rows.py` on the three-day table. It reads old snapshots, deletes an order, upserts a batch, tags a snapshot, rolls back and drops a day. Press Next to read what each change did.',
        lines: function () { return G.plain(X('ice.rows.run')); },
        after: 'Read the numbers. The delete made one snapshot with the operation `' + IR.delete.operation + '`: **' + IR.delete.files_deleted + '** data file deleted, **' + IR.delete.files_added + '** added, **' + OLD_ROWS + '** records out and **' + NEW_ROWS + '** in. The upsert of **' + IR.upsert.rows_in + '** rows updated **' + IR.upsert.updated + '** and inserted **' + IR.upsert.inserted + '**, and made **' + IR.upsert.snapshots + '** snapshots in **' + IR.upsert.commits + '** commit. The rollback kept all **' + IR.rollback.snapshots + '** snapshots. Dropping a day deleted **' + IR.drop_day.files_deleted + '** file and added none.',
        afterKind: 'tip',
        doneSay: 'Every change was a commit that swapped files. No data file was edited.'
      }),

      B.term({
        id: 'm4-term-delta', t: 1, src: 'rec', title: 'Changing rows in the Delta table',
        say: 'I ran `delta_rows.py` on the three-day Delta table. It deletes, updates, merges, restores, drops a day and reads a change feed. Press Next to read what each change did.',
        lines: function () { return G.plain(X('delta.rows.run')); },
        after: 'The delete made version **' + DR.delete.version + '** with **' + DR.delete.removes + '** remove and **' + DR.delete.adds + '** add. The update of **' + DR.update.updated + '** orders copied **' + DR.update.copied + '** rows that did not change. The merge was **' + DR.merge.versions + '** version. The restore made version **' + DR.restore.version + '**, so the log has **' + DR.restore.versions + '** versions. The dropped day left its data file on disk. The change feed listed **' + DR.feed.changes + '** changes in **' + DR.feed.versions + '** versions.',
        afterKind: 'tip',
        doneSay: 'The same story as Iceberg, in a different log.'
      }),

      B.rows({
        id: 'm4-rows-entries', t: 1, src: 'rec', title: 'Old versions and the entries of a delete',
        steps: [
          {
            say: 'Both formats keep old versions, so a table can be read as it was. After each of the three loads the table held **' + IR.time_travel.join('**, **') + '** rows, in Iceberg and in Delta.',
            tabs: [{ layer: 'RECORDED', name: 'Rows at the first three versions', c: 'raw', cols: ['after load', 'Iceberg snapshot', 'Delta version'], rows: IR.time_travel.map(function (r, i) { return [i + 1, n(r) + ' rows (sequence ' + (i + 1) + ')', n(DR.time_travel[i]) + ' rows (version ' + i + ')']; }) }],
            notes: ['Time travel needs the old data files. Mission 6 records what happens when they are removed.']
          },
          {
            say: 'After the delete, the new Iceberg snapshot lists **' + IR.delete.manifests + '** manifests. The entries show the new file with **' + NEW_ROWS + '** records, the old file with **' + OLD_ROWS + '** records marked `DELETED` (the shaded row), and the two days that did not change.',
            tabs: [{ layer: 'RECORDED', name: 'The manifest entries after the delete', c: 'stg', cols: ENT.cols, rows: ENT.rows, trk: ENT.rows.findIndex(function (r) { return r[0] === 'DELETED'; }) }],
            notes: ['A `DELETED` entry is a note in the metadata. The file itself is not touched, and older snapshots still list it.']
          }
        ]
      }),

      B.code({
        id: 'm4-log3', t: 1, src: 'rec', title: 'The Delta log of the delete: a remove and an add', file: '_delta_log/00000000000000000003.json', lang: 'json', code: L3,
        steps: [
          { say: 'This is the commit that deleted order 5. The `commitInfo` says `DELETE`, with the predicate `order_id = 5`. The metrics say it all: **' + DR.delete.adds + '** file added, **' + DR.delete.removes + '** removed, **' + DR.delete.copied + '** rows copied and **' + DR.delete.deleted + '** row deleted. Press Next.', lines: G.span(L3, /^    "commitInfo"/, /^    \}$/) },
          { say: 'The `add` is the new file of day 1. Its statistics start with `numRecords`: **' + DR.delete.added_records + '**. The old file had **' + OLD_ROWS + '**, so one row is gone.', lines: [G.at(L3, /^    "add"/), G.at(L3, /"numRecords": 49/)] },
          { say: 'The `remove` names the old file. It holds `' + DR.delete.remove_keys.join('`, `') + '`. The commit only stops listing the file. After the commit of version ' + DR.drop_day.version + ' I checked the disk, and the removed data file was still there.', lines: G.span(L3, /^    "remove"/, /^    \}$/) }
        ],
        note: 'The recorder replaced the sizes with `<bytes>`, the times with `<ms>` and the random parts of the file names with `u2`, `u3`.'
      }),

      B.widget({ id: 'm4-lab-rows', kind: 'rowlab', t: 1, src: 'rec', title: 'Lab: what does a change do to the files' }),

      B.order({
        id: 'm4-ord', t: 1, q: 'Put the steps of a delete by copy on write in order.',
        items: [
          'Read the old file and drop the rows that match',
          'Write the remaining rows to a new file with a new name',
          'Commit: remove the old file and add the new file in one step',
          'Let the readers that started earlier finish on the old file',
          'Clean up the old file later, when no version needs it'
        ],
        why: 'A new name means that no reader ever opens a half written file. The commit swaps the two files in **one step**: Iceberg made one `' + IR.delete.operation + '` snapshot and Delta made one `DELETE` version. The old file stays on disk, because older versions still list it. In my other recording a plain read of the folder still found **' + IH.erase.disk_rows + '** rows of a customer who had been erased, in **' + IH.erase.disk_files + '** old files, until a clean up ran. Mission 6 shows the clean up.'
      }),

      B.quiz({
        id: 'm4-q-delete', t: 1, src: 'rec',
        q: 'A job deletes order 5 from a table where each day is one file of ' + OLD_ROWS + ' rows. What did the commit do to the files, in both formats of the recording?',
        opts: [
          { t: 'It wrote a new file with ' + NEW_ROWS + ' rows and removed the old file from the table, in one commit', fb: '' },
          { t: 'It marked the row as deleted inside the old file', fb: 'Neither format edited the old file. The commit removed the file from the list and added a new one.' },
          { t: 'It wrote a new file that holds only the deleted row', fb: 'The new file holds the rows that stay: ' + NEW_ROWS + ' of ' + OLD_ROWS + '.' },
          { t: 'It changed no file, so the table has the same files as before', fb: 'The data file is immutable, but the list of files changed: one file out and one in.' }
        ],
        ok: 0,
        why: 'Iceberg recorded one `' + IR.delete.operation + '` snapshot with **' + IR.delete.files_deleted + '** file deleted, **' + IR.delete.files_added + '** added, **' + OLD_ROWS + '** records out and **' + NEW_ROWS + '** in. Delta recorded version **' + DR.delete.version + '**, a `DELETE`, with **' + DR.delete.removes + '** remove, **' + DR.delete.adds + '** add, **' + DR.delete.copied + '** rows copied and **' + DR.delete.deleted + '** deleted. The table had **' + IR.delete.rows + '** rows afterwards in both.'
      }),

      B.quiz({
        id: 'm4-q-update', t: 1, src: 'rec',
        q: 'Delta sets orders 1 to 10 to `SHIPPED`. Order 5 is gone, so **' + DR.update.updated + '** of them are in the table, all in the file of day 1. That file holds ' + DR.delete.added_records + ' rows. How many rows does the commit write into the new file?',
        opts: [
          { t: DR.delete.added_records + ': the ' + DR.update.updated + ' updated rows and the ' + DR.update.copied + ' rows that did not change', fb: '' },
          { t: String(DR.update.updated) + ': only the rows that changed', fb: 'Copy on write writes the whole file again. A file holds the changed rows and the rows around them.' },
          { t: String(DR.update.copied) + ': only the rows that did not change', fb: 'The changed rows go into the new file too, with their new status.' },
          { t: (DR.delete.added_records + DR.update.updated) + ': the old rows plus the new rows', fb: 'The old file is removed, so its rows are not written twice. The new file holds one version of each row.' }
        ],
        ok: 0,
        why: 'The recording shows version **' + DR.update.version + '** as an `UPDATE` with **1** file removed and **1** added. It changed **' + DR.update.updated + '** rows and copied **' + DR.update.copied + '** rows that it did not change. Changing a few rows of a big file rewrites the big file. That is the cost of copy on write.'
      }),

      B.quiz({
        id: 'm4-q-restore', t: 1, src: 'rec',
        q: 'A bad batch was merged into the Delta table. You restore the table to the version before the merge. What happens to the log?',
        opts: [
          { t: 'The restore is a new version that undoes the merge, and the older versions stay', fb: '' },
          { t: 'The version of the merge is deleted from the log', fb: 'Nothing is deleted. In the recording the log has ' + DR.restore.versions + ' versions after the restore, and the merge is one of them.' },
          { t: 'The log is cut back to the version before the merge', fb: 'A log only grows. A restore adds a version that has the old state.' },
          { t: 'A restore is not possible after a merge', fb: 'It worked: ' + DR.restore.rows + ' rows, and order 5 gone.' }
        ],
        ok: 0,
        why: 'The restore is version **' + DR.restore.version + '**, with the operation `' + DR.restore.operation + '`. The table reads **' + DR.restore.rows + '** rows and order 5 is gone, as before the merge. Iceberg did the same with a rollback: **' + IR.rollback.rows + '** rows, and all **' + IR.rollback.snapshots + '** snapshots are still there. History grows, and going back is one more commit.'
      }),

      B.cmp({
        id: 'm4-cmp-costs', t: 1, src: 'rec', title: 'What each change cost, in both formats',
        say: 'The same changes on the same orders. Press Next to read the table.',
        cols: ['Change', 'Iceberg (PyIceberg)', 'Delta Lake (delta-rs)'],
        hl: 2,
        rows: [
          ['Delete order 5', '1 snapshot, `' + IR.delete.operation + '`: ' + IR.delete.files_deleted + ' file out, ' + IR.delete.files_added + ' in. Records ' + OLD_ROWS + ' out, ' + NEW_ROWS + ' in', '1 version, `DELETE`: ' + DR.delete.removes + ' file out, ' + DR.delete.adds + ' in. ' + DR.delete.copied + ' rows copied, ' + DR.delete.deleted + ' deleted'],
          ['Set ' + DR.update.updated + ' orders to SHIPPED', 'Not recorded. PyIceberg 0.12 has no `UPDATE` statement, so you send the new rows to `upsert` or `overwrite`. Spark has `UPDATE` (documentation, not run)', '1 version, `UPDATE`: 1 file out, 1 in. ' + DR.update.copied + ' rows copied, ' + DR.update.updated + ' updated'],
          ['Merge ' + IR.upsert.rows_in + ' rows: ' + IR.upsert.updated + ' known, ' + IR.upsert.inserted + ' new', IR.upsert.snapshots + ' snapshots in ' + IR.upsert.commits + ' commit: ' + IR.upsert.operations.join(', ') + '. ' + IR.upsert.rows + ' rows', DR.merge.versions + ' version, `' + DR.merge.operation + '`. ' + DR.merge.rows + ' rows'],
          ['Drop a whole day', '1 snapshot, `' + IR.drop_day.operation + '`: ' + IR.drop_day.files_deleted + ' file out, none in. ' + IR.drop_day.rows + ' rows', '1 version, `DELETE`: ' + DR.drop_day.removes + ' file out, none in. The file is still on disk. ' + DR.drop_day.rows + ' rows'],
          ['Go back', 'A tag and a rollback: ' + IR.rollback.rows + ' rows, ' + IR.rollback.snapshots + ' snapshots kept', 'A restore, version ' + DR.restore.version + ': ' + DR.restore.rows + ' rows, ' + DR.restore.versions + ' versions kept'],
          ['See what changed', 'An incremental read of appends: ' + IR.incremental + ' rows', 'The change feed: ' + DR.feed.changes + ' changes in ' + DR.feed.versions + ' versions']
        ],
        steps: [
          { upto: 2, say: 'A delete and an update **rewrite a file**. The write copies every row that stays: **' + DR.delete.copied + '** for one deleted row, **' + DR.update.copied + '** for **' + DR.update.updated + '** changed rows. The cost of a change is the size of the files it touches.' },
          { upto: 4, say: 'A merge is one call, but not one commit in PyIceberg: it made **' + IR.upsert.snapshots + '** snapshots. A dropped day is the cheap case: every row of the file matches, so no file is written.' },
          { upto: 6, say: 'Going back is a commit in both formats and loses nothing. Reading **changes** differs: Delta records them if you switch the feed on, and PyIceberg shows appended rows only.' }
        ]
      }),

      B.code({
        id: 'm4-code-ice', t: 2, src: 'rec', title: 'iceberg_rows.py: six changes to the same table', file: 'iceberg_rows.py', lang: 'python', code: IPY,
        steps: [
          { say: 'The program reads every snapshot as it was. `snapshot_id` is the argument of `scan`. Press Next.', lines: G.span(IPY, /^# 1\. Every append made a snapshot/, /^first, third = /) },
          { say: 'The delete is one call with a filter. PyIceberg rewrites the file that holds order 5, and the program prints the summary of the new snapshot and the entries of the manifests.', lines: G.span(IPY, /^# 2\. Order 5 was entered twice/, /^    print\('entry: /) },
          { say: 'The upsert takes a batch and a join column. The batch comes from a source that never heard of the delete, so it holds order 5 too. The program counts the snapshots and the metadata files that one call made.', lines: G.span(IPY, /^# 3\. A batch of status changes/, /^print\('upsert: order 5 is/) },
          { say: 'A tag names the snapshot before the upsert. A rollback makes it the current snapshot again.', lines: G.span(IPY, /^# 4\. Name the snapshot/, /^print\('rollback:/) },
          { say: 'An incremental scan returns the rows that were appended between two snapshots.', lines: G.span(IPY, /^# 5\. What a reader can see/, /^print\('incremental:/) },
          { say: 'Deleting a whole day needs no new file, because every row of the file matches the filter.', lines: G.span(IPY, /^# 6\. Delete a whole day/, /^    rows\(table\), table\.current_snapshot/) }
        ],
        note: 'PyIceberg 0.12 has no `UPDATE` statement and no compaction call. Mission 6 shows the compaction that I wrote by hand.'
      }),

      B.code({
        id: 'm4-code-delta', t: 2, src: 'rec', title: 'delta_rows.py: the same changes in the Delta table', file: 'delta_rows.py', lang: 'python', code: DPY,
        steps: [
          { say: 'Two helpers read a log file with plain `json`: the actions of one commit, and a one line description of it. Press Next.', lines: G.span(DPY, /^def commit/, /^        version, info\['operation'\]/) },
          { say: 'Time travel is the `version` argument of `DeltaTable`.', lines: G.span(DPY, /^# 1\. Every commit made a version/, /^    print\('time travel:/) },
          { say: 'The delete takes a SQL predicate. The program prints the commit and the keys of a `remove` action.', lines: G.span(DPY, /^# 2\. Order 5 was entered twice/, /^print\('delete: the file added holds/) },
          { say: 'The update sets one column for the rows that match the predicate.', lines: G.span(DPY, /^# 3\. A status change/, /^print\('update: %s'/) },
          { say: 'The merge matches on `order_id` **and** `ordered_day`. Matches are updated, and the rest are inserted. Documentation says the partition column lets an engine skip the files of other days. The metrics here say **3** files scanned and **0** skipped, so this small table skipped nothing.', lines: G.span(DPY, /^# 4\. The same batch/, /^print\('merge: order 5 is/) },
          { say: 'A restore goes back to the version before the merge, and it is a new commit.', lines: G.span(DPY, /^# 5\. Go back to the version/, /^print\('restore: %s'/) },
          { say: 'A reader can also add up what the commits added. The program reads the log files of versions 1 and 2 with plain `json` and sums the records of their `add` actions: **' + DR.incremental.files + '** files and **' + DR.incremental.rows + '** rows.', lines: G.span(DPY, /^# 6\. What a reader sees/, /^print\('incremental:/) },
          { say: 'Deleting a whole partition writes no file, and the data file stays on disk.', lines: G.span(DPY, /^# 7\. Delete a whole day/, /^print\('drop day: the data file is/) },
          { say: 'A second table with `delta.enableChangeDataFeed` records its changes. `load_cdf` reads them with the version and the type of each change.', lines: G.span(DPY, /^# 8\. A table that records/, /^print\('feed: %d files are in the change folder'/) }
        ]
      }),

      B.code({
        id: 'm4-log5', t: 2, src: 'rec', title: 'A merge is one Delta commit', file: '_delta_log/00000000000000000005.json', lang: 'json', code: L5,
        steps: [
          { say: 'The merge of **' + DR.merge.rows_in + '** rows is one log file. The `commitInfo` says `MERGE`, and it keeps the merge condition, which includes the partition column. Press Next.', lines: G.span(L5, /^    "commitInfo"/, /"mergePredicate"/) },
          { say: 'The metrics say what the merge did: **' + DR.merge.rows_in + '** source rows, **' + DR.merge.updated + '** updated, **' + DR.merge.inserted + '** inserted and **' + DR.update.copied + '** copied. It scanned **3** files and skipped **0**, removed **1** and added **2**. The **' + DR.merge.updated + '** updated rows were already `SHIPPED` from version ' + DR.update.version + ', so their values did not change.', lines: G.span(L5, /^      "operationMetrics"/, /^      \},$/) },
          { say: 'The first `add` is the file of day 1 again. It holds **' + (DR.delete.added_records + 1) + '** records: the **' + DR.delete.added_records + '** that stayed after the delete, and order 5 that came back.', lines: [G.at(L5, /^    "add"/), G.at(L5, /"numRecords": 50,/)] },
          { say: 'The second `add` is a new day, with **' + NEW_ORDERS + '** records. The batch had ' + NEW_ORDERS + ' new orders of day 4. With order 5 that makes the **' + DR.merge.inserted + '** inserted rows.', lines: [G.at(L5, /"path": "ordered_day=2026-03-04/) - 1, G.at(L5, /"numRecords": 5,/)] },
          { say: 'The `remove` is the file of day 1 as it was before the merge. One commit holds the file out, two files in and the metrics. A reader sees all of it or none of it.', lines: G.span(L5, /^    "remove"/, /^    \}$/) }
        ],
        note: 'The recorder replaced the sizes with `<bytes>`, the times with `<ms>` and the random parts of the file names with `u5`, `u6`, `u7`.'
      }),

      B.code({
        id: 'm4-log7', t: 2, src: 'rec', title: 'Dropping a day: a remove and no add', file: '_delta_log/00000000000000000007.json', lang: 'json', code: L7,
        steps: [
          { say: 'The delete of a whole day has the predicate `ordered_day = \'2026-03-03\'::date`. The metrics say **' + DR.drop_day.adds + '** files added, **0** rows copied and **' + DR.drop_day.deleted + '** rows deleted. Press Next.', lines: G.span(L7, /^    "commitInfo"/, /^    \}$/) },
          { say: 'The commit holds one `remove` and no `add`. Every file of the partition matches, so nothing has to be written.', lines: G.span(L7, /^    "remove"/, /^    \}$/) },
          { say: 'The program then checked the disk: the data file of this `remove` is ' + (DR.drop_day.file_still_on_disk ? 'still there' : 'gone') + ', so version ' + (DR.drop_day.version - 1) + ' can still read it. The table has **' + DR.drop_day.rows + '** rows now.', lines: [G.at(L7, /"path"/), G.at(L7, /"path"/)] }
        ]
      }),

      B.rows({
        id: 'm4-rows-feed', t: 2, src: 'rec', title: 'The change feed of a Delta table',
        steps: [
          {
            say: 'A table that has `delta.enableChangeDataFeed` on writes its changes to a folder of their own. These are the changes of the versions 1 and 2. An update is a **pair**: the row before and the row after. A delete is one row, as it was.',
            tabs: [{ layer: 'RECORDED', name: 'The changes after version 0', c: 'raw', cols: CHG.cols, rows: CHG.rows }],
            notes: ['The feed starts with the inserts of version 0, which are not shown here.']
          },
          {
            say: 'The feed holds **' + DR.feed.changes + '** changes in **' + DR.feed.versions + '** versions: **' + DR.feed.inserts + '** inserts, **' + PRE + '** rows before an update, **' + POST + '** rows after it and **' + DEL + '** delete. The change rows are in **' + DR.feed.change_files + '** files of a `_change_data` folder.',
            tabs: [{ layer: 'RECORDED', name: 'Where the ' + DR.feed.changes + ' changes come from', c: 'stg', cols: ['kind', 'rows'], rows: [['insert, version 0', DR.feed.inserts], ['update_preimage', PRE], ['update_postimage', POST], ['delete', DEL]] }],
            notes: ['Documentation: the feed records the changes that happen after you switch it on, and not the ones before.']
          }
        ]
      }),

      B.talk({
        id: 'm4-talk-mor', t: 2, src: 'docs', title: 'Copy on write, merge on read and deletion vectors',
        say: 'Everything in this mission was copy on write. These are the other ways to write a change. The statements about them are from documentation, and I did not run them. Press Next.',
        items: [
          ['Copy on write', 'A change rewrites the files that hold the changed rows, and the commit swaps them in. Reads are simple, because every file is complete. A write costs the size of the files it touches. In the recording a delete of one row copied **' + DR.delete.copied + '** rows, and an update of **' + DR.update.updated + '** rows copied **' + DR.update.copied + '**.', 'Writes cost more.', 'think'],
          ['Merge on read: delete files', 'A change writes a small file that says which rows are gone, and the big file stays. Iceberg format version 2 has position deletes (a file and a row number) and equality deletes (a column value). A reader applies them while it reads.', 'Reads cost more.', 'think'],
          ['Deletion vectors', 'Delta Lake can keep a bitmap of the deleted row positions next to a file. The data file stays, and a reader skips the marked rows. A table that uses them needs a newer protocol, so every reader must support it.', 'A bitmap beside the file.', 'happy'],
          ['What to measure', 'The files that a change touches, the rows it copies, and the time a read takes after many changes. My counts are tiny, so they show the mechanism and not the cost at scale. Measure on your data before you choose.', 'Measure first.', 'cheer']
        ],
        cols: 2
      }),

      B.quiz({
        id: 'm4-q-upsert', t: 2, src: 'rec',
        q: 'One call of PyIceberg `upsert` takes **' + IR.upsert.rows_in + '** rows: **' + IR.upsert.updated + '** that the table has and **' + IR.upsert.inserted + '** that it does not. What does the call add to the table history?',
        opts: [
          { t: IR.upsert.snapshots + ' snapshots in ' + IR.upsert.commits + ' commit: ' + IR.upsert.operations.join(', '), fb: '' },
          { t: '1 snapshot, ' + IR.upsert.operations[0], fb: 'The recording has ' + IR.upsert.snapshots + ' snapshots, not one: ' + IR.upsert.operations.join(', ') + '.' },
          { t: IR.upsert.rows_in + ' snapshots, one for each row', fb: 'A snapshot is a commit of many rows. The call does not make one per row.' },
          { t: '2 snapshots, one for the updates and one for the inserts', fb: 'The recording has three: ' + IR.upsert.operations.join(', ') + '.' }
        ],
        ok: 0,
        why: 'The recording shows **' + IR.upsert.snapshots + '** new snapshots (' + IR.upsert.operations.join(', ') + ') and **' + IR.upsert.commits + '** new metadata file, so the call is one commit. Delta made **' + DR.merge.versions + '** version, `' + DR.merge.operation + '`, for the same batch. Both ended at **' + IR.upsert.rows + '** rows. If you read the history of an Iceberg table, expect a merge to show as more than one snapshot.'
      }),

      B.decide({
        id: 'm4-dec-mor', t: 2, src: 'docs', title: 'Decision: a nightly job corrects 2,000 old orders',
        scenario: 'Every night a job corrects the status of about **2,000** orders from the last 30 days. In production each day is many large files. With copy on write, every file that holds one of those orders is rewritten. The corrections are a few hundred kilobytes and the rewritten files are gigabytes. What do you choose?',
        opts: [
          { t: 'Keep copy on write, and lay the data out so that the corrections fall into few files', d: 'Reads stay simple. In the recording an update of ' + DR.update.updated + ' rows rewrote a file of ' + DR.delete.added_records + ' rows.', lose: 'If the orders sit in 30 days of files, every night rewrites at least 30 files. Sorting or partitioning cannot gather orders that change at random.' },
          { t: 'Use merge on read, and compact the deletes into the data files on a schedule', d: 'A correction writes a small file, not a copy of the big one.', lose: 'Readers do more work until the compaction runs, and every engine that reads the table must support the mode (documentation). I did not run it.' },
          { t: 'Append the corrected rows as new rows, and read the latest row of each order', d: 'No rewrite at all. Writes are cheap.', lose: 'Every read needs a step that picks the latest row, and the table grows until it is compacted. It is a different data model, often a good one.' },
          { t: 'Rebuild the whole table every night', d: 'The simplest logic, and the result is always clean.', lose: 'The cost grows with the table. It is small today and large next year.' }
        ],
        pick: 1,
        why: 'Corrections that fall on a few rows of many old files are the case that merge on read was made for: the write is small and the compaction pays later, in a window that you choose. Choose it only after you check which engines read the table and which protocol version they support. Before that, measure how many files one night really touches.',
        when: 'If the corrections cluster in the newest files, copy on write is fine and simpler. If the table is read by tools that you cannot upgrade, copy on write or a history table may be the only safe choice.'
      }),

      B.incident({
        id: 'm4-inc-order5', t: 2, src: 'rec', title: 'Incident: the deleted order is back', time: '08:40',
        alert: '**Order 5 is back in the orders table. Customer support deleted it on Monday, because it was entered twice.** The nightly merge from the source system ran at 02:00. This case is built from the recorded merge.',
        clues: ['The table had **' + DR.delete.rows + '** rows before the merge and **' + DR.merge.rows + '** after', 'The batch updated **' + DR.merge.updated + '** orders and inserted **' + DR.merge.inserted + '**', 'The source system still holds order 5, because nobody deleted it there', 'The merge inserts every row that the table does not have'],
        opts: [
          { t: 'Delete order 5 again, and change the merge so that deleted orders cannot come back: the source sends a delete flag, or the merge skips a list of deleted ids', fb: '' },
          { t: 'Restore the table to the version before the merge', fb: 'A restore works: the recording went back to ' + DR.restore.rows + ' rows with order 5 gone. It also drops the ' + NEW_ORDERS + ' new orders that the merge inserted and any other change of that night, so the table is wrong in another way.' },
          { t: 'Delete order 5 again and leave the merge as it is', fb: 'The source still sends order 5, so the next merge brings it back.' },
          { t: 'Report a bug in the table format: a merge must never insert a deleted row', fb: 'The format did what it was told. A deleted row has no match, so the merge inserts it. The rule has to come from the data.' }
        ],
        best: 0,
        why: 'In the recording the same thing happened in both formats. The batch came from a source that never heard of the delete, **' + IR.upsert.updated + '** rows matched, and **' + IR.upsert.inserted + '** did not: the **' + NEW_ORDERS + '** new orders of a new day and order 5. Both tables ended at **' + IR.upsert.rows + '** rows with order 5 back. A merge keeps what the source says, so a delete has to be something that the source says.',
        checks: [
          ['Find the rows that the merge inserted', 'Compare the table before and after the merge. Order 5 is one of the **' + DR.merge.inserted + '**.'],
          ['Read the history of the merge', 'Delta shows one `' + DR.merge.operation + '` version with its metrics. PyIceberg shows ' + IR.upsert.snapshots + ' snapshots: ' + IR.upsert.operations.join(', ') + '.'],
          ['Ask the source team', 'If the source never deletes rows, it sends them every night.'],
          ['Fix the cause', 'A delete flag in the feed, or a list of deleted ids that the merge filters out.']
        ],
        tell: 'Order 5 came back because the nightly merge inserts every order that the table does not have, and the source system still has it. I deleted it again. I will change the merge so that deleted orders stay deleted, with a delete flag from the source or a list of deleted ids. Until then I check the merge numbers every morning.',
        prevent: ['Make **deletes** part of the data feed: a flag, or a list of deleted ids', 'Read the numbers of every merge: **rows in, updated and inserted**', 'Keep a merge as **one commit**, so that a bad night can be found and reversed']
      }),

      B.qa({
        id: 'qa-time-travel', t: 1, tag: 'Table formats', secs: 75,
        q: 'How does time travel work in Iceberg and Delta Lake, and what limits it?',
        pts: ['Every commit is a snapshot or a version', 'Read an old one by id, number, time or tag', 'The old data files must still exist', 'Expiry and vacuum remove them'],
        short: 'Every commit makes a new **snapshot** in Iceberg or a new **version** in Delta, and the older ones stay listed in the metadata. A reader names a snapshot id, a version number or a time, and reads the files that were live then. In my recordings a table that was loaded in three steps read **' + IR.time_travel.join('**, **') + '** rows at its first three snapshots and versions. I also made a tag in Iceberg, `before-upsert`, that named a snapshot and read **' + IR.tag.rows + '** rows. Time travel is limited by the files. It works while the old data files exist, and expiry in Iceberg and `VACUUM` in Delta remove them. In my recordings Iceberg then said `' + IH.expire.error.split(':')[0] + '` for an expired snapshot, and Delta gave `' + DH.vacuum.time_travel_error + '` for a version whose files were gone. Time travel is also a way to read data that you promised to delete, which mission 6 shows with an erase request.',
        fu: [['Is time travel a backup?', 'No. It lives in the same storage and goes when the files go. Keep real backups.'], ['How do you go back for good?', 'In Delta, a restore is a new version that has the old state. In Iceberg, a rollback makes an old snapshot the current one. Both keep the history, as the recordings show.']],
        trap: 'Saying that time travel keeps data forever. It lasts as long as the old files and the old metadata do.',
        real: 'Tell about a time you read an old version of a table to explain a number.'
      }),

      B.qa({
        id: 'qa-cow-vs-mor', t: 2, tag: 'Table formats', secs: 90,
        q: 'What is the difference between copy on write and merge on read, and how do you choose?',
        pts: ['Copy on write rewrites the files that hold changed rows', 'Merge on read writes small delete files and applies them at read time', 'Copy on write: dear writes, simple reads', 'Merge on read: cheap writes, more work per read, needs compaction', 'I only ran copy on write'],
        short: 'With **copy on write** a change rewrites the data files that hold the changed rows, and the commit swaps the files. Reads stay simple, and a write costs the size of the files it touches. In my recording a delete of one order copied **' + DR.delete.copied + '** rows into a new file, and an update of **' + DR.update.updated + '** orders copied **' + DR.update.copied + '** rows that had not changed. With **merge on read** a change writes a small file that marks rows as deleted or replaced, and the reader applies it. Iceberg uses position and equality delete files, and Delta Lake can use deletion vectors. Writes get cheaper, reads do more work, and a compaction has to fold the deletes back into the data files. I ran copy on write only, so I have no read times for the other mode. The choice follows the workload: rare changes to many rows suit copy on write, and frequent changes to a few rows of big files suit merge on read.',
        fu: [['What do you do about the small delete files?', 'Compact them into the data files on a schedule. A table that is never compacted gets slower to read (documentation).'], ['Does the engine matter?', 'Yes. The engine must support the mode and the protocol version, or it cannot read the table correctly (documentation).']],
        trap: 'Giving a rule without a workload, such as "always use merge on read".',
        real: 'Describe a table with frequent updates, and how its changes were written.'
      }),

      B.qa({
        id: 'qa-upsert-merge', t: 2, tag: 'Table formats', secs: 90,
        q: 'How do you upsert into a Delta Lake or an Iceberg table, and what can go wrong?',
        pts: ['Match on a key: update the matches, insert the rest', 'Put the partition column in the match condition, then read the files it skipped', 'A source that never heard of a delete brings the row back', 'The key must be unique in the source', 'One commit in Delta, several snapshots in PyIceberg'],
        short: 'Match the source to the table on a **key**, update the rows that match and insert the rest. In my recording both formats took **' + IR.upsert.rows_in + '** rows, **' + IR.upsert.updated + '** known and **' + IR.upsert.inserted + '** new, and ended at **' + IR.upsert.rows + '** rows. Delta did it in **' + DR.merge.versions + '** version, `' + DR.merge.operation + '`. PyIceberg `upsert` made **' + IR.upsert.snapshots + '** snapshots in **' + IR.upsert.commits + '** commit. Put the partition column in the match condition, which is the documented way to let an engine skip the files of other days. My Delta merge matched on `order_id` and `ordered_day`, and its metrics still say **3** files scanned and **0** skipped, so read those two numbers for your own table. The failure I recorded is a logic failure. A source that never heard of a delete sent order 5 again, the table no longer had it, and the merge inserted it. Send deletes as data, with a flag or a list of ids, and do not rely on silence. A source with two rows for one key is a second risk, and engines handle it in their own way (documentation).',
        fu: [['How do you check a merge?', 'Compare the rows in, updated and inserted with what you expect. My merge printed all three, and the table total matched: **' + DR.delete.rows + '** + **' + DR.merge.inserted + '** = **' + DR.merge.rows + '**.']],
        trap: 'Describing a merge as a simple update. It is an update, an insert and a rule about what a missing row means.',
        real: 'Tell about a merge that put back a row that you had removed, or one that did something else that you did not expect.'
      }),

      B.qa({
        id: 'qa-changes-since', t: 2, tag: 'Table formats', secs: 90,
        q: 'How do you read only what changed in a table since yesterday?',
        pts: ['Delta: the change data feed, with before and after rows', 'Iceberg: an incremental read of appended rows', 'The feed must be switched on before the change', 'Spark can show more for Iceberg (documentation)'],
        short: 'It depends on the format, and on what you need. Delta Lake has a **change data feed**. With `delta.enableChangeDataFeed` on, every update and delete writes change rows, and a reader gets them with the version they happened in. My recording had **' + DR.feed.changes + '** changes in **' + DR.feed.versions + '** versions: **' + DR.feed.inserts + '** inserts, the update of three orders as **' + PRE + '** `update_preimage` rows and **' + POST + '** `update_postimage` rows, and **' + DEL + '** delete. The feed must be on before the change, and the change rows sit in their own `_change_data` folder (**' + DR.feed.change_files + '** files in my recording). PyIceberg gave me an **incremental append scan**: the rows appended between two snapshots, **' + IR.incremental + '** in my recording. It sees appends only, and not updates or deletes. Spark can show more for Iceberg tables (documentation, I did not run it).',
        fu: [['Can you use the feed for a downstream table?', 'Yes, that is its main use: apply the inserts, updates and deletes to a copy. Read from the version after the last one that you processed, and store that number.']],
        trap: 'Saying that every table can tell you what changed. A feed has to be on, and an append scan sees appends only.',
        real: 'Describe how you moved only the changed rows from one table to another.'
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Row Changer', color: '#0369A1',
        pts: [
          'A data file is never edited. A change is a commit that **swaps files**: one file out, one file in. The delete of order 5 swapped a file of **' + OLD_ROWS + '** rows for a file of **' + NEW_ROWS + '**.',
          'Copy on write costs the size of the files that a change touches. An update of **' + DR.update.updated + '** rows copied **' + DR.update.copied + '** rows that had not changed. Merge on read and deletion vectors write less at the price of a heavier read, and I did not run them.',
          'A merge of **' + IR.upsert.rows_in + '** rows was **1** version in Delta and **' + IR.upsert.snapshots + '** snapshots in **1** commit in PyIceberg. Both brought deleted order 5 back, because the source never heard of the delete.',
          'Old versions stay readable: **' + IR.time_travel.join('**, **') + '** rows at the first three versions. A restore or a rollback is one more commit, and the history stays (**' + DR.restore.versions + '** versions).',
          'Delta can record changes with a feed (**' + DR.feed.changes + '** changes in **' + DR.feed.versions + '** versions). PyIceberg showed me appended rows only (**' + IR.incremental + '**).'
        ],
        lines: [
          'I can say what a delete, an update and a merge do to the files of a table.',
          'I can explain copy on write and say what merge on read changes.',
          'I can read an old version, go back with one commit, and read only the changes.'
        ]
      })
    ]
  });
})();
