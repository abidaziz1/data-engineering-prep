/* Mission 1: why a folder of Parquet files is not a table.
   Every number comes from js/real.js: what plain_folder.py printed when DuckDB read and wrote a plain folder of Brewline orders.
   What a table format adds (the comparison, the definitions and the ACID answer) is from documentation. The next missions show it running. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var P = C('plain'), SH = C('shop');
  var PY = G.file('plain_folder.py');
  function short(msg) { return String(msg).replace(/'lake\/orders_plain\//g, "'").replace(/"lake\/orders_plain\//g, '"'); }
  var INPLACE = short(P.in_place_error), MAGIC = INPLACE.replace(/^Invalid Input Error: /, '').split(' \'')[0];

  LAB.addChapter({
    id: 'm1', n: 1, title: 'Why a folder is not a table', short: 'Folder', blurb: 'Five things that go wrong in a plain folder of Parquet files', minutes: 40,
    focus: ['src'],
    goals: [
      'Say what a **reader** sees while a job is still writing a folder, and why nobody can tell the finished count.',
      'Explain why **rewriting a file** and **writing a new file first** both break a reader, with the numbers.',
      'Show how a **renamed column** gives a wrong sum with no error, and how two writers lose half a day.',
      'Say in one minute what a **table format** adds to a folder of Parquet files.'
    ],
    say: 'Before the formats, look at the folder. I ran five small jobs against a plain folder of Parquet files and measured what a reader saw each time.',
    scenes: [
      B.flow({
        id: 'm1-flow', t: 1, src: 'rec', title: 'One folder, two jobs, two readers', g: 'folder', legend: true,
        steps: [
          { say: 'Brewline keeps one Parquet file for each day of orders in a folder. Two jobs write into it and two people read it. Nothing in the folder says which files belong to the table or whether a file is finished. Press Next.', focus: ['jb1', 'jb2', 'fol', 'das', 'ana'], cap: 'A folder is a list of names.' },
          { say: 'Step 1. The nightly job writes the files of a run one after another. A reader that arrives in the middle gets the files that exist at that moment.', on: ['e1'], focus: ['jb1', 'fol'], tags: ['tg_half'], cap: 'A write has a middle.' },
          { say: 'Step 2. A second job writes into the same folder. Nobody checks that two jobs are not writing the same day, and a file name is all that keeps their files apart.', on: ['e2'], focus: ['jb2', 'fol'], tags: ['tg_two'], cap: 'Two writers, no check.' },
          { say: 'Step 3. The dashboard counts the folder while the job runs. After the first file it counts **' + n(P.half[0]) + '** rows, after the second **' + n(P.half[1]) + '**, after the third **' + n(P.half[2]) + '**. Only the last one is right, and the dashboard cannot tell which that is.', on: ['e3'], focus: ['fol', 'das'], tags: ['tg_half'], cap: 'Three counts, one is right.' },
          { say: 'Step 4. The analyst reads the folder after a new job renamed a column. The old files and the new files no longer fit, and depending on the setting the read fails or it adds up the wrong number.', on: ['e4'], focus: ['fol', 'ana'], tags: ['tg_ren'], cap: 'A name is not a column.' }
        ]
      }),

      B.term({
        id: 'm1-term', t: 1, src: 'rec', title: 'Five jobs against a plain folder',
        say: 'I ran `plain_folder.py`. DuckDB counts every Parquet file under the folder, which is what a dashboard query on a plain folder does. Press Next to read what it counted.',
        lines: function () { return G.plain(X('plain.run')); },
        after: 'Read the numbers in order. A job that writes three files of **' + P.per_day + '** rows is counted at **' + P.half.join('**, **') + '** rows. A reader that arrives while one file is rewritten fails with `No magic bytes`. Writing the new file first shows **' + P.beside_between + '** rows for a day of **' + P.per_day + '**. A renamed column gives **' + n(P.rename_sum) + '** where the real total is **' + n(P.rename_real) + '**. Two writers leave **' + P.writers_rows + '** rows of the **' + P.per_day + '** that they wrote together.',
        afterKind: 'tip',
        doneSay: 'None of these is a bug in DuckDB. A folder gives it nothing better to read.'
      }),

      B.cmp({
        id: 'm1-cmp-five', t: 1, src: 'rec', title: 'Five things that went wrong, in numbers',
        say: 'The five jobs in one table. Press Next to read what a reader got from each.',
        cols: ['What the job did', 'What the reader got', 'The right answer', 'Error?'],
        hl: 1,
        rows: [
          ['Wrote three days, one file at a time', n(P.half[0]) + ', then ' + n(P.half[1]) + ', then ' + n(P.half[2]) + ' rows', n(P.half_done) + ' rows, only when the job is done', 'No'],
          ['Rewrote a file in place', 'A file with no end', n(P.in_place_after) + ' rows for the day, after the write', 'Yes: `No magic bytes`'],
          ['Wrote the new file first, then deleted the old', n(P.beside_between) + ' rows for the day, between the two steps', n(P.per_day) + ' rows for the day', 'No'],
          ['Renamed a column in the new files', 'A sum of ' + n(P.rename_sum) + ' with `union_by_name` on', 'A sum of ' + n(P.rename_real), 'Only with the option off'],
          ['Two jobs wrote the same file name', n(P.writers_rows) + ' rows for the day', n(P.writers_each * 2) + ' rows for the day', 'No']
        ],
        steps: [
          { upto: 2, say: 'The first two rows are about **time**. A write takes time, and a reader that arrives during it sees a state that nobody intended. One reader got a count that was too low and no sign of it, and one got an error.' },
          { upto: 3, say: 'Writing beside the old file is the careful way, and it still showed **' + n(P.beside_between) + '** rows for a day with **' + n(P.per_day) + '**. For a moment both versions of the day are in the folder.' },
          { upto: 5, say: 'The last two rows are about **meaning**. A column has a name in each file, and a file name is the only key that two writers share. The folder compares neither. The wrong answers came with no error, and that is the worst kind.' }
        ]
      }),

      B.widget({ id: 'm1-lab-folder', kind: 'folderlab', t: 1, src: 'rec', title: 'Lab: what goes wrong in a folder' }),

      B.code({
        id: 'm1-code', t: 2, src: 'rec', title: 'plain_folder.py: five jobs and one reader', file: 'plain_folder.py', lang: 'python', code: PY,
        steps: [
          { say: 'The reader is one function. It asks DuckDB to count every Parquet file under the folder, which is what a dashboard query on a plain folder does. Press Next.', lines: G.span(PY, /^def count/, /fetchone\(\)\[0\]$/) },
          { say: 'The first job writes one file for each day and counts after every file. Nothing makes the three writes one step.', lines: G.span(PY, /^# 1\. A job writes three files/, /^print\('half: the job is done/) },
          { say: 'The fix of one row, done the direct way: open the live file and write over it. The program stops halfway and lets the reader try. A footer is the last thing that a Parquet file gets, so a half file has none.', lines: G.span(PY, /^with open\(target, 'wb'\)/, /f\.write\(data\[len\(data\) \/\/ 2:\]\)/) },
          { say: 'The careful way: write the fixed day to a new file, then delete the old one. The reader counts between the two lines, and the day has two versions.', lines: G.span(PY, /^new = day_dir\(1\)/, /^print\('rewrite beside: after the delete/) },
          { say: 'A new job renames `total_cents` to `amount_cents` for day 4. DuckDB with `union_by_name` reads both names as columns and fills the missing one with null, so the sum skips the whole day.', lines: G.span(PY, /^renamed = shop\.orders\(4\)/, /^print\('rename: with union_by_name/) },
          { say: 'Two jobs write the same file name for the same day. The second write replaces the first. Both jobs return success.', lines: G.span(PY, /^pq\.write_table\(shop\.orders\(5, count=25\)/, /^print\('writers:/) }
        ],
        note: 'The program is the whole recording of this mission: one reader, five jobs, no table format.'
      }),

      B.quiz({
        id: 'm1-q-half', t: 1, src: 'rec',
        q: 'A job writes three Parquet files into a folder, one after the other. A dashboard counts the folder after each file. What does the dashboard count?',
        opts: [
          { t: n(P.half[0]) + ', then ' + n(P.half[1]) + ', then ' + n(P.half[2]) + ' rows', fb: '' },
          { t: 'Nothing until the job is done, and then ' + n(P.half[2]) + ' rows', fb: 'A folder has no commit. Every file that exists is counted at once, so the dashboard sees each state in between. A table format adds the commit, and that is its main job.' },
          { t: n(P.half[2]) + ' rows every time, because DuckDB reads a consistent copy', fb: 'DuckDB reads the files that exist when it lists the folder. It cannot know that a job is still writing.' },
          { t: 'An error, because the job has not finished', fb: 'No error comes up. The files that exist are valid Parquet files, so the read works and gives a count that is too low.' }
        ],
        ok: 0,
        why: 'In the recording the reader counted **' + P.half.join('**, **') + '** rows after each file. All three counts came with no error, and all three look like a real table. Only the last one is the finished day. This is the first thing a table format fixes: the commit makes the whole change visible at once.'
      }),

      B.bug({
        id: 'm1-bug-inplace', t: 1, q: 'This job fixes one day of orders. Dashboards read the folder all day. Click the line that can break a reader.',
        file: 'fix_day.py', lang: 'python',
        code: 'def fix_day(day, fixed_rows):\n    target = FOLDER / f"day={day}" / "part-0.parquet"\n    data = parquet_bytes(fixed_rows)\n    with open(target, "wb") as f:        # open the live file for writing\n        f.write(data)\n',
        bad: [4],
        hint: 'What does a reader find if it opens the file one second after line 4 ran?',
        why: 'Opening a file for writing **empties it** at once, and the data comes a moment later. A reader that arrives in between finds a file with no content. In the recording a reader that arrived halfway through the write failed with `' + MAGIC + '`, because the footer of a Parquet file is written last.',
        fix: 'def fix_day(day, fixed_rows):\n    old = FOLDER / f"day={day}" / "part-0.parquet"\n    new = FOLDER / f"day={day}" / "part-1.parquet"\n    write_parquet(new, fixed_rows)          # a new name: the old file is untouched\n    commit_the_list_of_files(add=[new], remove=[old])   # one step that readers can trust\n',
        cheer: 'Never write over a file that a reader may open.'
      }),

      B.order({
        id: 'm1-ord', t: 1, q: 'Put the steps of a safe change to a set of files in order.',
        items: [
          'Write the new files under new names, next to the old ones',
          'Check that the new files are complete',
          'Change the list of files that readers use, in one step',
          'Let the readers that started on the old list finish',
          'Delete the old files'
        ],
        why: 'New names mean that no reader ever opens a half written file. The check keeps a broken file out of the list. The list changes in **one step**, so a reader sees the old list or the new one and never a mix. The old files stay until the last reader of the old list is done. This is what a table format does for you, and a plain folder has no list to change.'
      }),

      B.decide({
        id: 'm1-dec-fix', t: 2, src: 'rec', title: 'Decision: how do you fix yesterday while dashboards read it?',
        scenario: 'A bug put the wrong status on one order of yesterday. The fix must rewrite yesterday\'s file. Dashboards read the folder every few minutes, and some people read old days to compare. You can change the job and the layout of the folder. What do you do?',
        opts: [
          { t: 'Use a table format, so the fix is one commit that removes the old file and adds the new one', d: 'A reader sees the old day or the new day, never both, and the old version stays readable for a while.', lose: 'It is a change of platform, and someone has to run the table: small files, old versions and a catalog. The next missions cost that out.' },
          { t: 'Write the new file first and delete the old file after', d: 'Nothing is ever missing from the folder.', lose: 'In the recording a reader between the two steps counted **' + n(P.beside_between) + '** rows for a day of **' + n(P.per_day) + '**. The day was counted twice, with no error.' },
          { t: 'Rewrite the file in place, at night when nobody reads', d: 'It is the least work.', lose: 'Somebody always reads at night, and a late job runs into the morning. A reader that meets the half written file fails with `No magic bytes`. A nightly batch is also a reader.' },
          { t: 'Tell the dashboard people to refresh in an hour', d: 'No code change.', lose: 'It moves the risk to every person and every job that reads the folder. Nobody can promise that a refresh happens at the right hour.' }
        ],
        pick: 0,
        why: 'Both ways of changing the files in the folder itself show a bad state to somebody: a failed read or a day counted twice. What you need is a **list of files** that changes in one step. That list is the table format. If you cannot adopt one yet, write beside and keep a small list that you replace, but then you are building a table format by hand.',
        when: 'If the folder is read by one job that you also run, a lock and a fixed order can be enough. If you do not control all the readers, you need the commit.'
      }),

      B.quiz({
        id: 'm1-q-union', t: 1, src: 'rec',
        q: 'A new job renames `total_cents` to `amount_cents` in the files of day 4. A dashboard reads the whole folder with `union_by_name`, so the read does not fail. What does `sum(total_cents)` show?',
        opts: [
          { t: 'A sum that is too low, with no error', fb: '' },
          { t: 'The right sum, because DuckDB maps the new name to the old one', fb: 'No tool can know that two names mean the same column. `union_by_name` matches names, nothing else.' },
          { t: 'An error that says the column is missing', fb: 'That is the result without `union_by_name`. With it, a missing column is filled with null and the read goes on.' },
          { t: 'A sum that is too high, because the day is counted twice', fb: 'The day is not counted twice. Its `total_cents` is null in the new file, so the whole day adds nothing.' }
        ],
        ok: 0,
        why: 'The recording shows **' + n(P.rename_sum) + '** where the real total is **' + n(P.rename_real) + '**. The fourth day has **' + P.per_day + '** orders and its `total_cents` is null, so the sum misses all of them. A table format that tracks a column by an **id** and not by a name makes a rename a change of the label. Mission 5 shows it.'
      }),

      B.quiz({
        id: 'm1-q-two', t: 2, src: 'rec',
        q: 'Two jobs each write **25** orders for the same day to `day=2026-03-05/part-0.parquet`, at about the same time. What does the folder hold afterwards?',
        opts: [
          { t: '25 rows, from the job that wrote last, and neither job reports an error', fb: '' },
          { t: '50 rows, because the file system appends the second write', fb: 'A file is replaced when a writer opens it for writing. There is no append.' },
          { t: '25 rows from each job, in two files that DuckDB merges', fb: 'The two jobs used one name, so there is one file. Two names would give two files, and then 50 rows.' },
          { t: 'An error for the job that wrote second', fb: 'The folder does not check. Both calls return success.' }
        ],
        ok: 0,
        why: 'The recording ends with **' + P.writers_rows + '** rows where the jobs wrote **' + P.writers_each * 2 + '**, and no error on either side. A table format makes the two jobs commit, and a commit that would lose the first job\'s files is refused. Mission 7 shows that refusal with the real error messages.'
      }),

      B.cmp({
        id: 'm1-cmp-adds', t: 1, src: 'docs', title: 'What a table format adds to a folder',
        say: 'Each problem of this mission has a part of a table format that answers it. Press Next to read the pairs.',
        cols: ['Problem in a folder', 'What a table format adds', 'Where this course shows it'],
        hl: 1,
        rows: [
          ['A reader sees half of a write', 'A commit: the files of a change become visible together', 'Mission 2 and 3'],
          ['A reader opens a file that is being rewritten', 'New files get new names, and the old ones stay until nobody needs them', 'Mission 4'],
          ['No history of what the table was', 'Old versions stay listed, so you can read the table as it was', 'Mission 4'],
          ['A rename or a new column breaks readers', 'Columns are tracked by id, and the schema is a part of the table', 'Mission 5'],
          ['Every query lists and opens every file', 'Statistics in the metadata let a reader skip files it does not need', 'Mission 2 and 3'],
          ['Two writers overwrite each other', 'A commit that is refused when the table changed under the writer', 'Mission 7'],
          ['Nobody knows what is on disk', 'The list of files that belong to the table, and the tools to clean the rest', 'Mission 6']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are the guarantees: all or nothing, new files for new data, and a history. Every table format has them, and they are what people mean by **ACID tables** on a lake.' },
          { upto: 7, say: 'The last four rows are the extras that make a table cheap to read and safe to share: column ids, statistics, conflict checks and a list of what belongs. Each one costs something, and the missions after this one measure it.' }
        ]
      }),

      B.talk({
        id: 'm1-defs', t: 1, src: 'docs', title: 'File format, table format, catalog',
        say: 'Three words that people mix up. Press Next for each.',
        items: [
          ['File format', '**Parquet** (also ORC and Avro) is how the rows of one file are laid out: columns, row groups, a footer with statistics. A file format knows nothing about other files.', 'A file format describes one file.', 'think'],
          ['Table format', '**Apache Iceberg**, **Delta Lake** and **Apache Hudi** describe a table made of many files: which files belong to it, its schema, its history, and the rule for a commit. The rows stay in Parquet files.', 'A table format describes many files.', 'think'],
          ['Catalog', 'A catalog says where a table is and what it is called: a Hive metastore, AWS Glue, a REST catalog, Unity Catalog. Iceberg needs one to find the current metadata. A Delta table can be read by its folder path.', 'A catalog is a name book.', 'happy'],
          ['Engine', '**Spark**, **Trino**, **Flink**, **DuckDB** and the warehouses read and write tables. An engine needs a library for each format, and the versions of the library and the format must fit.', 'The engine does the work.', 'happy'],
          ['Hive-style folders', 'The old way: a table is a folder, a partition is a subfolder named `day=2026-03-01`, and a metastore remembers the partitions. It has no commit, no history and no column ids. It is the folder of this mission.', 'The folder of this mission.', 'cheer']
        ],
        cols: 2
      }),

      B.quiz({
        id: 'm1-q-def', t: 1, src: 'docs',
        q: 'Which of these is a **table format** in the sense of this course?',
        opts: [
          { t: 'Apache Iceberg', fb: '' },
          { t: 'Parquet', fb: 'Parquet is a **file** format. It says how one file stores columns. It has no idea which other files belong to the same table.' },
          { t: 'Amazon S3', fb: 'S3 is storage. It keeps the files and gives each one a name. It has no notion of a table.' },
          { t: 'Apache Spark', fb: 'Spark is an engine. It can read and write tables in several formats, and it is not a format.' }
        ],
        ok: 0,
        why: 'A **table format** is a specification of metadata: the list of files, the schema, the history and the commit rule. Iceberg, Delta Lake and Hudi are table formats. Parquet is the file format under them, S3 is storage, and Spark is an engine.'
      }),

      B.incident({
        id: 'm1-inc-count', t: 2, src: 'rec', title: 'Incident: the dashboard shows 100 orders for a day with 50', time: '10:05',
        alert: '**The dashboard counts 100 orders for 1 March. The sales team knows that the day had 50.** A repair job fixed one order of that day at 10:00. This case is built from the recorded rewrite that wrote the new file first.',
        clues: ['The numbers for every other day are right', 'The repair job wrote `part-1.parquet` and deleted `part-0.parquet` a moment later', 'At 10:10 the count is **' + n(P.per_day) + '** again, with no change by anybody', 'The dashboard reads the whole folder with a wildcard'],
        opts: [
          { t: 'Explain that the dashboard ran between the two steps of the repair, so it read both versions of the day. Tell the readers that 10:05 is wrong and 10:10 is right, then stop repairing a folder in two steps', fb: '' },
          { t: 'Delete every other row of the day', fb: 'The count is right again at 10:10 without any change, so there is nothing to delete. Deleting rows would damage a correct day.' },
          { t: 'Restart the dashboard, because it caches the files', fb: 'The count was too high because the folder held two files for the day for a moment. A restart changes nothing about that.' },
          { t: 'Rewrite the repair as a job that overwrites the file in place', fb: 'That swaps a double count for a failed read: the recording shows `No magic bytes` for a reader that arrives halfway.' }
        ],
        best: 0,
        why: 'The recording has this case: between the new file and the delete the reader counted **' + n(P.beside_between) + '** rows for a day of **' + n(P.per_day) + '**, and after the delete **' + n(P.beside_after) + '**. Nothing was wrong with the data. The repair changed a folder in two steps, and a reader saw the middle. The cure is a change that happens in one step.',
        checks: [
          ['Count the files of the day', 'The folder held two files for 1 March at 10:05 and one at 10:10.'],
          ['Read the repair job', 'It writes first and deletes second. The gap between the two lines is where the readers see two versions.'],
          ['Check who else reads', 'Any job that ran between 10:00 and 10:10 may have used the double count. Look at the reports of that window.'],
          ['Choose the cure', 'A table format makes the repair one commit. Without one, schedule the repair when nobody reads and say so, which is a weaker promise.']
        ],
        tell: 'The count of 100 was a read in the middle of a repair. The job wrote the fixed file first and deleted the old one a moment later, and the dashboard ran in between. The data is right and the count is right again. I will move the repair into a table commit, so a reader sees the old day or the new one and never both.',
        prevent: ['Change data with **one commit**, not with two steps in a folder', 'Name new files **new names**, so a reader never opens a half written file', 'List the jobs that read a folder before you change how it is written']
      }),

      B.qa({
        id: 'qa-folder-vs-table', t: 1, tag: 'Table formats', secs: 75,
        q: 'Why is a folder of Parquet files not a table?',
        pts: ['No commit: a reader sees any state in the middle of a write', 'No history and no way to swap files safely', 'The schema is in every file, not in the table', 'Two writers can overwrite each other'],
        short: 'A folder is a list of names. It has no commit, so a reader that arrives during a write sees part of it: in my recording a dashboard counted **' + P.half.join('**, **') + '** rows while a job wrote three files of **' + P.per_day + '**. Fixing a file is worse. Writing over it made a reader fail, and writing the new file first showed **' + P.beside_between + '** rows for a day of **' + P.per_day + '**. The schema lives in each file, so a renamed column gave a sum of **' + n(P.rename_sum) + '** instead of **' + n(P.rename_real) + '** with no error. And two jobs that used one file name left **' + P.writers_rows + '** rows of **' + P.writers_each * 2 + '**. A table format adds a metadata layer that lists the files and changes the list in one commit.',
        fu: [['Does Hive-style partitioning help?', 'It helps a reader skip folders by name. It does not give a commit, a history or column ids. A metastore remembers partitions, and a job that adds files and then registers them still has a gap between the two steps.'], ['Could you fix it with a lock?', 'A lock between your own jobs helps. A reader that you do not control still sees a half write, and a lock service is one more thing to run.']],
        trap: 'Saying that Parquet is slow or old. The problem is not the file format.',
        real: 'Describe a count that changed while a job ran, and what you did about it.'
      }),

      B.qa({
        id: 'qa-file-vs-table-format', t: 1, tag: 'Table formats', secs: 60,
        q: 'What is the difference between a file format and a table format?',
        pts: ['A file format lays out one file', 'A table format tracks many files', 'The data stays in Parquet', 'Examples of each'],
        short: 'A **file format** such as Parquet says how one file stores columns, with a footer of statistics. It knows nothing about other files. A **table format** such as Iceberg or Delta Lake says which files belong to a table, what the schema is, what versions the table had and how a commit works. The rows stay in Parquet in both. In my recordings DuckDB read the data files of an Iceberg table and of a Delta table as plain Parquet, and the table metadata was extra files next to them.',
        fu: [['Is Hudi a table format too?', 'Yes. Apache Hudi is the third widely used open table format, with its own timeline and indexes. I did not run it, and what I say about it comes from documentation.']],
        trap: 'Calling Delta Lake or Iceberg a file format.',
        real: 'Name a table you worked with, and say which files held its rows and which held its metadata.'
      }),

      B.qa({
        id: 'qa-acid-lake', t: 2, tag: 'Table formats', secs: 90,
        q: 'What does ACID mean for a table on a data lake, and which parts does a plain folder lack?',
        pts: ['Atomic: a commit shows all of a change or none', 'Consistent: the schema and constraints hold', 'Isolated: readers see a snapshot', 'Durable: files are in storage', 'A folder lacks the first three'],
        short: '**Atomic**: a commit makes every file of a change visible at once, or none of them. **Consistent**: the table keeps its schema, and a write that does not fit is refused. **Isolated**: a reader works on one version of the table while writers commit new ones. **Durable**: the files are in storage that keeps them. A plain folder has the last one only. In my recording a reader counted **' + P.half.join('**, **') + '** rows during one job, so nothing was atomic, a renamed column gave a wrong sum with no error, so nothing was consistent, and a rewrite gave a double count, so a reader was not isolated. Table formats add the first three with a list of files and an optimistic commit.',
        fu: [['Is it serializable?', 'Not by default in every engine. Iceberg and Delta Lake offer snapshot isolation for readers and optimistic checks for writers, and some operations can be set to a stricter level (documentation). Mission 7 shows what the checks catch and what they let through.']],
        trap: 'Saying that a lake table is as safe as a database table without saying which guarantees a commit gives.',
        real: 'Describe a read that saw a half finished write.'
      }),

      B.qa({
        id: 'qa-hive-vs-format', t: 2, tag: 'Table formats', secs: 75,
        q: 'What do Iceberg and Delta Lake solve that Hive-style partitioned folders did not?',
        pts: ['Atomic commits over many files', 'File lists instead of folder listings', 'Schema evolution by id', 'History and time travel', 'Row-level changes'],
        short: 'A Hive-style table is a folder with subfolders and a metastore that remembers partitions. A reader **lists directories** to plan a query, and a writer that adds files and registers them has a gap between the two steps. Iceberg and Delta Lake track **files** and not folders, so a commit is one step and a query plan reads one list: in my recording a filter on one order id opened **1** of **' + C('ice_tour').data_files + '** files from the statistics in the metadata. Both keep the schema in the table, so a rename does not break old files, and both keep old versions, so a table can be read as it was. Both can change rows with a commit that rewrites files.',
        fu: [['What did you lose by moving to a table format?', 'Simplicity. Somebody must compact small files, expire old versions and clean up files that no version lists. Mission 6 measures it.']],
        trap: 'Answering with a list of features and no example of a failure that the old way had.',
        real: 'Name a failure of a Hive-style table that you saw, and which feature would have prevented it.'
      }),

      B.recap({
        id: 'm1-recap', n: 1, badge: 'Folder Skeptic', color: '#0369A1',
        pts: [
          'A reader of a plain folder counted **' + P.half.join('**, **') + '** rows while a job wrote three files. A folder has **no commit**.',
          'Rewriting a file in place made a reader fail with `No magic bytes`. Writing the new file first showed **' + P.beside_between + '** rows for a day of **' + P.per_day + '**.',
          'A renamed column gave **' + n(P.rename_sum) + '** where the real total was **' + n(P.rename_real) + '**, with no error. Two writers left **' + P.writers_rows + '** of **' + P.writers_each * 2 + '** rows.',
          'A **file format** lays out one file. A **table format** lists many files, keeps the schema and the history, and makes a change one commit.',
          'Iceberg, Delta Lake and Hudi are table formats. Parquet is the file format under them, and the rows stay in Parquet.'
        ],
        lines: [
          'I can explain what a reader sees in the middle of a write.',
          'I can say what a table format adds, with a number for each problem.',
          'I can tell a file format, a table format, a catalog and an engine apart.'
        ]
      })
    ]
  });
})();
