/* Mission 3: store it and serve it.
   The folders, files, sort orders and compaction come from layout.py (30 days of events written by DuckDB as Parquet, zstd, and read back with EXPLAIN ANALYZE).
   The skew comes from skew.py (keys hashed into partitions and counted). The file sizes at year 3 and global size are arithmetic on the recorded bytes a day.
   The target size of a file and the serving stores are from documentation. They did not run here. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var EV = C('events'), SKC = C('skew'), CP = C('compact'), LA = C('ladder'), TR = C('traffic'), RH = TR.rhythm;
  var T1 = G.row('ladder', 'today'), T3 = G.row('ladder', 'year 3'), TG = G.row('ladder', 'global');
  var X3 = LA.scales[1][2], XG = LA.scales[2][2] / LA.scales[1][2], ST3 = LA.scales[1][1], STG = LA.scales[2][1];
  var PQ = G.row('formats.sizes', 'parquet, zstd');
  var LD = G.row('layout.layouts', 'by day'), LH = G.row('layout.layouts', 'by hour'), LF = G.row('layout.layouts', 'by five minutes');
  function qy(l, k) {
    var r = G.table('layout.queries').rows.filter(function (x) { return x[0] === l && x[1] === k; })[0];
    if (!r) throw new Error('layout.queries has no row ' + l + ' / ' + k);
    return { read: r[2], total: r[3], data: r[4], bytes: r[5], matched: r[6] };
  }
  function srt(f, k) {
    var r = G.table('layout.sorts').rows.filter(function (x) { return x[0] === f && x[1] === k; })[0];
    if (!r) throw new Error('layout.sorts has no row ' + f + ' / ' + k);
    return { groups: r[2], kept: r[3], bytes: r[4], data: G.bytes(r[4]) };
  }
  var DAY_D = qy('by day', 'one day'), DAY_H = qy('by day', 'one hour'), DAY_U = qy('by day', 'one user, all month');
  var HR_D = qy('by hour', 'one day'), HR_H = qy('by hour', 'one hour'), HR_U = qy('by hour', 'one user, all month');
  var FV_D = qy('by five minutes', 'one day'), FV_H = qy('by five minutes', 'one hour'), FV_U = qy('by five minutes', 'one user, all month');
  var SA_U = srt('in arrival order', 'one user'), SA_H = srt('in arrival order', 'one hour'), SU_U = srt('sorted by user', 'one user'), SU_H = srt('sorted by user', 'one hour');
  var ERD = G.row('layout.erase', 'by day'), ERH = G.row('layout.erase', 'by hour'), ERF = G.row('layout.erase', 'by five minutes');
  function sk(key, parts) {
    var r = G.table('skew.keys').rows.filter(function (x) { return x[0] === key && (parts === undefined || x[1] === parts); })[0];
    if (!r) throw new Error('skew.keys has no row ' + key + (parts ? ' / ' + parts : ''));
    return { key: r[0], parts: r[1], biggest: r[2], avg: r[3], ratio: r[4] };
  }
  var SK_EVT = sk('event_id, hashed'), SK_SES = sk('session_id, hashed'), SK_U64 = sk('user_id, hashed', 64), SK_U512 = sk('user_id, hashed', 512), SK_SALT = sk('user_id plus a salt of 8, hashed');
  var SK_CTRY = sk('country, one partition each'), SK_TYPE = sk('event_type, one partition each'), SK_HOUR = sk('hour of the day, one partition each');
  var SK_ST1 = sk('store_id of the orders, one partition each'), SK_ST64 = sk('store_id of the orders, hashed');
  var LRUN = X('layout.run'), SRUN = X('skew.run'), LPY = G.file('layout.py');
  var PER_USER = Math.round(EV.events / EV.users * 10) / 10;
  var DISTINCT_USERS = G.row('formats.distinct', 'user_id').distinct;
  /* file sizes: the bytes of a day at each scale, shared out over the files that a layout writes for a day */
  var FILES_PER_DAY = { 'by day': 1, 'by hour': 24, 'by five minutes': 288 };
  function fileBytes(scaleRow, layout) { return Number(scaleRow.parquet_bytes_day) / FILES_PER_DAY[layout]; }
  var TARGET_LOW = 128e6, TARGET_HIGH = 1e9;
  var HOUR_FROM = Math.round(TARGET_LOW * 24 / PQ.per_event / 1e6);        /* events a day (in millions) from which the average hour reaches the low end of the range */
  var TABLET_S = 30, READS3 = ST3 / TABLET_S, READSG = STG / TABLET_S;
  function dayBytesRow(sc) { return [sc.scale, G.bytes(sc.parquet_bytes_day), G.bytes(fileBytes(sc, 'by day')), G.bytes(fileBytes(sc, 'by hour')), G.bytes(fileBytes(sc, 'by five minutes'))]; }

  G.expect(LD.files === 30 && LH.files === 720 && LF.files === 7989, 'the layouts hold 30, 720 and 7,989 files');
  G.expect(HR_H.read === 1 && HR_H.total === 720 && DAY_H.read === 1 && FV_H.read === 12, 'one hour opens 1 of 720 files by hour, 1 of 30 by day and 12 by five minutes');
  G.expect(SA_U.kept === SA_U.groups && SU_U.kept === 1 && SU_H.kept === SU_H.groups && SA_H.kept === 2, 'sort order: arrival 59 of 59 for a user and 2 for an hour, by user 1 and 59');
  G.expect(CP.files_before === 264 && CP.files_after === 1, 'compaction turns 264 files into 1');
  G.expect(SK_U64.ratio > 2 && SK_U512.ratio > SK_U64.ratio && SK_SALT.ratio < 1.5 && SK_CTRY.biggest > 50, 'skew: the user key gets worse with more partitions, a salt fixes it, one country holds most events');
  G.expect(SK_ST64.ratio > 5 && SK_ST1.ratio < 1.2, 'twelve stores in 64 partitions are uneven, one partition each is even');
  G.expect(ERD.bytes_to_rewrite > ERH.bytes_to_rewrite && ERH.bytes_to_rewrite > ERF.bytes_to_rewrite, 'a bigger file means more bytes to rewrite for one user');
  G.expect(Math.abs(fileBytes(T3, 'by hour') - 46.5e6) < 1e6 && fileBytes(TG, 'by five minutes') > TARGET_LOW && fileBytes(TG, 'by five minutes') < TARGET_HIGH && fileBytes(T3, 'by day') > TARGET_LOW, 'file sizes at year 3 and global size');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Store it and serve it', short: 'Store', blurb: 'Folders, files and sort order, a key that is too busy, and who reads what', minutes: 60,
    focus: ['ing'],
    goals: [
      'Read a lake table as **folders, files and row groups**, and say which question each level lets the engine skip.',
      'Choose a **folder key** from the questions, and compute the **size of a file** at your scale before you commit.',
      'Explain the **small file problem**, compaction, and the **sort order** inside a file.',
      'Find a **hot key** with a number, and say what a salt costs.',
      'Pick a **serving store** for each reader from latency, readers a second and freshness.'
    ],
    say: 'The events are on a queue. Now they have to land somewhere that people can ask questions of. I wrote the same events to disk in three folder layouts and counted what each question opens. Then I hashed the keys into partitions and counted who gets the work.',
    scenes: [
      B.flow({
        id: 'm3-flow', t: 1, src: 'rec', title: 'A table in the lake: folders, files, row groups', g: 'layout', legend: true,
        steps: [
          { say: 'A table in the lake is a pile of Parquet files in folders. A question tries to skip as much of the pile as it can, and skipping is the whole game. Press Next and follow one question down.', focus: ['qry', 'fol', 'fil', 'grp', 'ftr'], cap: 'The cheapest data to read is the data that you skip.' },
          { say: 'Step 1. A question arrives: the events of one user in one hour. The engine has not opened a file yet. It starts with the **names of the folders**.', on: ['e1'], focus: ['qry', 'fol'], cap: 'Names first.' },
          { say: 'Step 2. A folder named `day=2026-03-15` is a promise about what is inside. A question for one day opens one folder and skips the others without reading them. Skipping by name costs almost nothing. In the recording a question for one day opens **' + DAY_D.read + ' of ' + DAY_D.total + '** files.', on: ['e2'], focus: ['fol', 'fil'], tags: ['tg_names'], cap: 'A folder name is a free filter.' },
          { say: 'Step 3. Inside a folder the engine lists the files. With a folder for each hour, a question for one hour opens **' + HR_H.read + ' of ' + n(HR_H.total) + '** files and reads **' + HR_H.data + '**. With a folder for each day it opens ' + DAY_H.read + ' file and reads **' + DAY_H.data + '**.', on: ['e3'], focus: ['fil', 'grp'], tags: ['tg_list'], cap: 'Smaller folders, fewer bytes.' },
          { say: 'Step 4. A file holds **row groups** of about 10,000 rows. The footer keeps the smallest and the largest value of each column in each group. A group whose range cannot hold the value is skipped without reading it. This works only when the values of a group sit close together.', on: ['e4'], focus: ['grp', 'ftr'], tags: ['tg_stats'], cap: 'The footer is a map of what is in each group.' },
          { say: 'Two things ruin it. **Too many files**: the folders by five minutes hold **' + n(LF.files) + '** files of **' + G.bytes(LF.average) + '** on average, and listing them is the cost. **Data in the wrong order**: when every row group spans every user, the footer rules out nothing. The next screens count both.', focus: ['fol', 'grp'], tags: ['tg_small', 'tg_big'], cap: 'Fewer, bigger files, in the right order.' }
        ]
      }),

      B.term({
        id: 'm3-term-layout', t: 2, src: 'rec', title: 'The same events in three layouts',
        say: 'I ran `layout.py`. It writes the **' + n(EV.events) + '** events of the 30-day sample as Parquet with zstd, in three folder layouts. Press Next to read the lines that list the files.',
        lines: function () { return G.plain(G.grep(LRUN, /^(python|events:|layout:|tree:)/)); },
        after: 'The columns of a `layout` line are: the layout, the number of files, all bytes, the average file, the smallest and the largest. The same events take **' + G.bytes(LD.bytes) + '** by day, **' + G.bytes(LH.bytes) + '** by hour and **' + G.bytes(LF.bytes) + '** by five minutes, which is **' + one(LF.bytes / LD.bytes) + '** times as much for the same rows. Every file has its own footer and its own dictionaries, and a few hundred rows compress worse than a few thousand. The `tree` lines show how a folder is named: `day=2026-03-01/hour=0/data_0.parquet`.',
        afterKind: 'tip',
        doneSay: 'More files, more bytes, and more to list.'
      }),

      B.widget({ id: 'm3-lab-layout', kind: 'layoutlab', t: 1, src: 'rec', title: 'Lab: folders, sort order and erasing one user' }),

      B.quiz({
        id: 'm3-q-partition', t: 1,
        q: 'A dashboard asks for **one hour** of one day, all day long. Which layout of the recording serves it best?',
        opts: [
          { t: 'A folder for each hour: it opens **' + HR_H.read + ' of ' + n(HR_H.total) + '** files and reads **' + HR_H.data + '**', fb: '' },
          { t: 'A folder for each day: it opens **' + DAY_H.read + ' of ' + DAY_H.total + '** files and reads **' + DAY_H.data + '**', fb: 'It reads **' + one(DAY_H.bytes / HR_H.bytes) + '** times as many bytes as the hour layout. The footer lets it skip some row groups in the day file, but the hour folder skips by name before any file is opened.' },
          { t: 'A folder for each five minutes: it opens **' + FV_H.read + ' of ' + n(FV_H.total) + '** files and reads **' + FV_H.data + '**', fb: 'An hour spans **12** of these folders, so the engine opens **12** files and lists thousands. The small files cost more than the finer folders save.' },
          { t: 'A folder for each user: one folder for each of the **' + n(DISTINCT_USERS) + '** users', fb: 'A question about an hour belongs to no folder of a user. The engine would open the folders of every user. The folder key has to be a column that the question filters on.' }
        ],
        ok: 0,
        why: 'The question names a time, so the folders carry the time. The first thing to ask about a layout is **what the questions filter on**. The lab shows the price of the same layout for a different question: one user over the month opens **' + n(HR_U.read) + ' of ' + n(HR_U.total) + '** files and reads **' + HR_U.data + '** from the hour folders. No layout serves every question, so you choose the one that the most frequent and the most urgent questions need.'
      }),

      B.bug({
        id: 'm3-bug-partition', t: 2, q: 'The dashboards ask for one day, or one hour of one day. Click the line that makes the folders wrong for them.',
        file: 'write_events.sql', lang: 'sql',
        code: '-- write the events for the dashboards\nCOPY (\n  SELECT *, CAST(ts AS DATE) AS day FROM events\n) TO \'lake/events\'\n  (FORMAT PARQUET, COMPRESSION zstd, PARTITION_BY (user_id));\n',
        bad: [5],
        hint: 'What does the dashboard put in its filter? Which column names the folders?',
        why: 'The folders are named by **user**, and the questions filter on **time**. There are **' + n(DISTINCT_USERS) + '** users and about **' + one(PER_USER) + '** events for each one in this sample, so every folder holds a tiny file, and a question for one day or one hour has to open the folders of every user. The `day` column is computed in line 3 and then not used.',
        fix: '-- write the events for the dashboards\nCOPY (\n  SELECT *, CAST(ts AS DATE) AS day FROM events\n) TO \'lake/events\'\n  (FORMAT PARQUET, COMPRESSION zstd, PARTITION_BY (day));\n',
        cheer: 'Name the folders after the question, not after the entity.'
      }),

      B.term({
        id: 'm3-term-compact', t: 2, src: 'rec', title: 'Compaction: ' + n(CP.files_before) + ' small files into one',
        say: 'The last part of `layout.py` takes the five-minute folders of one day and writes their rows into one file. Press Next to read the line that it prints.',
        lines: function () { return G.plain(G.grep(LRUN, /^(compact|done)/), { cmd: 'python layout.py   # last part' }); },
        after: 'The five-minute folders of **' + CP.day + '** held **' + n(CP.files_before) + '** files and **' + G.bytes(CP.bytes_before) + '**. One file with the same rows takes **' + G.bytes(CP.bytes_after) + '**, which is **' + one(CP.bytes_before / CP.bytes_after) + '** times less, and the file list for a question about the day shrinks from **' + n(CP.files_before) + '** to **1**. A compaction job reads the small files of a finished partition, writes files of the target size, swaps the file list in one step and deletes the old files. The swap must be one step: a reader that sees the old and the new files together counts the day twice. Mission 4 comes back to that.',
        afterKind: 'tip',
        doneSay: 'Write small and often, compact once, read big.'
      }),

      B.decide({
        id: 'm3-dec-sort', t: 2, src: 'rec', title: 'Decision: how do you sort the file?',
        scenario: 'Brewline keeps its events in Parquet. Two questions are asked all the time: the events of **one user** (support and the model), and the events of **one hour** (the dashboard). The recording wrote the same file twice, in arrival order and sorted by user, with **' + SA_U.groups + '** row groups of 10,000 rows. What do you do?',
        opts: [
          { t: 'Sort by user and time inside each file, and put the hour in the folder name', d: 'The question about one user is read from **' + SU_U.kept + ' of ' + SU_U.groups + '** row groups (**' + SU_U.data + '**), and the folder name picks the hour (the recording opens **' + HR_H.read + ' of ' + n(HR_H.total) + '** files for one hour).', lose: 'The recording did not test this exact mix: it follows from the two results. You write more folders, and the compaction job must keep the sort order every time that it runs.' },
          { t: 'Keep the arrival order', d: 'The question about one hour keeps only **' + SA_H.kept + ' of ' + SA_H.groups + '** row groups (**' + SA_H.data + '**), and no sort step runs.', lose: 'The question about one user cannot skip a single group: **' + SA_U.kept + ' of ' + SA_U.groups + '** and **' + SA_U.data + '**, **' + one(SA_U.bytes / SU_U.bytes) + '** times as much as sorted.' },
          { t: 'Sort by user and time, in one file', d: 'The question about one user reads **' + SU_U.kept + ' of ' + SU_U.groups + '** row groups.', lose: 'The question about one hour keeps **' + SU_H.kept + ' of ' + SU_H.groups + '** groups and reads **' + SU_H.data + '**, **' + one(SU_H.bytes / SA_H.bytes) + '** times as much as in arrival order. You fixed one reader and broke the other.' },
          { t: 'Write two copies of the table, one in each order', d: 'Each question is fast.', lose: 'Twice the storage, and two copies that must stay equal. Every rerun and every correction is written twice.' }
        ],
        pick: 0,
        why: 'A sort order helps the question that matches it and hurts the other one: **' + one(SA_U.bytes / SU_U.bytes) + '** times less data for one user, **' + one(SU_H.bytes / SA_H.bytes) + '** times more for one hour. A **folder name** serves a question that picks a range, such as an hour. The **sort inside the file** serves a question that picks a few rows, such as a user.',
        when: 'If only one of the two questions matters, sort for it and stop. If both matter and the table is large, a second copy of the table is worth its storage, as long as one job writes both copies from the same source.'
      }),

      B.term({
        id: 'm3-term-skew', t: 2, src: 'rec', title: 'Who gets the work: ten keys, hashed into partitions',
        say: 'I ran `skew.py`. It takes the **' + n(EV.events) + '** events and puts each one in a partition by a key, the way a queue or a shuffle does. One partition is one worker. Press Next to read the lines.',
        lines: function () { return G.plain(SRUN); },
        after: 'First the users: the heaviest of **' + n(SKC.users) + '** users sent **' + n(SKC.heaviest_events) + '** events (**' + one(SKC.heaviest_share) + '%**), the heaviest 1% (**' + n(SKC.top1_users) + '** users) sent **' + one(SKC.top1_share) + '%**, and the heaviest 10% sent **' + one(SKC.top10_share) + '%**. Then each `skew` line: the key, the partitions, the share of the biggest partition, the share of an average partition and the ratio of the two. A ratio of 1 is an even spread.',
        afterKind: 'tip',
        doneSay: 'Even is a ratio near 1.'
      }),

      B.cmp({
        id: 'm3-cmp-skew', t: 2, src: 'rec', title: 'A key that spreads, and a key that does not',
        say: 'The `skew` lines in one table. The last column is the one to read. Press Next to go down the keys.',
        cols: ['Key', 'Partitions', 'Biggest partition', 'Average partition', 'Biggest against average'],
        hl: 4,
        rows: G.table('skew.keys').rows.map(function (r) { return [r[0], n(r[1]), one(r[2]) + '%', one(r[3]) + '%', one(r[4])]; }),
        steps: [
          { upto: 2, say: 'A unique id spreads evenly. The event id gives **' + one(SK_EVT.ratio) + '** and the session id **' + one(SK_SES.ratio) + '**. Every value carries about the same weight, so no partition gets far more than another.' },
          { upto: 3, say: 'A user does not carry the same weight. The heaviest user sends **' + one(SKC.heaviest_share) + '%** of all events. With 64 partitions the biggest holds **' + one(SK_U64.biggest) + '%** against an average of **' + one(SK_U64.avg) + '%**: **' + one(SK_U64.ratio) + '** times.' },
          { upto: 4, say: 'More partitions do not fix it. With **512** the average falls to **' + one(SK_U512.avg) + '%**, and the heaviest user still sits in one partition: **' + one(SK_U512.biggest) + '%**, **' + one(SK_U512.ratio) + '** times the average. One key always lands in one partition.' },
          { upto: 5, say: 'A **salt** splits one key over several partitions: user id plus a number from 0 to 7. At 64 partitions the ratio falls to **' + one(SK_SALT.ratio) + '**. The price is that the events of a user now sit in up to 8 partitions, so a count for a user needs a second step that adds up the 8 parts.' },
          { upto: 8, say: 'A column with a few values, one of them huge, is the worst key. One country holds **' + one(SK_CTRY.biggest) + '%** of the events (**' + one(SK_CTRY.ratio) + '** times), one event type **' + one(SK_TYPE.biggest) + '%**, and the busiest hour of the day **' + one(SK_HOUR.biggest) + '%**. Do not choose a key because it appears in the question.' },
          { upto: 9, say: 'The orders only, by store, with one partition for each of the **12** stores: an even spread (**' + one(SK_ST1.ratio) + '**). But 12 partitions allow only 12 workers, so you cannot add more.' },
          { upto: 10, say: 'Hashed into **64** partitions, the same orders reach 12 of them at most, and the biggest holds **' + one(SK_ST64.biggest) + '%**: **' + one(SK_ST64.ratio) + '** times the average. A key needs at least as many values as you have workers.' }
        ]
      }),

      B.quiz({
        id: 'm3-q-hotkey', t: 2,
        q: 'A stream job is keyed by user id with 512 partitions. The busiest partition holds **' + one(SK_U512.biggest) + '%** of the events, the average partition **' + one(SK_U512.avg) + '%**. A colleague says: "add more partitions". What do you answer?',
        opts: [
          { t: 'It will not help. The heaviest user sends **' + one(SKC.heaviest_share) + '%** of all events and always lands in one partition. Add a salt for the heavy keys, or key by something with many equal values, if the job allows it', fb: '' },
          { t: 'Yes: more partitions make every partition smaller', fb: 'The average falls and the heaviest user does not. In the recording, 512 partitions give a ratio of **' + one(SK_U512.ratio) + '**, worse than **' + one(SK_U64.ratio) + '** at 64.' },
          { t: 'Delete the events of the heaviest user', fb: 'Those are real events. If the heaviest user is a bot, you filter it with a rule that you can state, you count what you filter, and you say so. You do not delete data to fix a layout.' },
          { t: 'Key by country, which has far fewer values', fb: 'One country holds **' + one(SK_CTRY.biggest) + '%** of the events, a ratio of **' + one(SK_CTRY.ratio) + '**. Fewer values make the spread worse.' }
        ],
        ok: 0,
        why: 'A partition key puts all events of one key in one place, so a key that is heavy is a partition that is heavy, whatever the number of partitions. A **salt** splits the key at the price of a second step. A **different key** removes the problem when the logic does not need all events of a user together: the session id gives a ratio of **' + one(SK_SES.ratio) + '**.'
      }),

      B.cmp({
        id: 'm3-cmp-filesize', t: 2, src: 'rec', title: 'The size of a file, at three scales',
        say: 'The recorded bytes of a day, shared out over the files of each layout. Press Next to read one scale at a time.',
        cols: ['Scale', 'Parquet bytes a day', 'By day: 1 file', 'By hour: 24 files', 'By five minutes: 288 files'],
        hl: 0,
        rows: [dayBytesRow(T1), dayBytesRow(T3), dayBytesRow(TG)],
        steps: [
          { upto: 1, say: 'Today a day is **' + G.bytes(T1.parquet_bytes_day) + '** (recorded at **' + PQ.per_event + '** bytes for each event). A folder for each hour holds files of **' + G.bytes(fileBytes(T1, 'by hour')) + '** and five-minute folders **' + G.bytes(fileBytes(T1, 'by five minutes')) + '**. Small files start on the first day.' },
          { upto: 2, say: 'At year 3 (**' + X3 + '** times today, an assumption of the course) a day is **' + G.bytes(T3.parquet_bytes_day) + '**. By day gives one file of **' + G.bytes(fileBytes(T3, 'by day')) + '**, which you write as 2 to 9 files of 128 MB to 512 MB. By hour gives **' + G.bytes(fileBytes(T3, 'by hour')) + '**, below that range, and five minutes **' + G.bytes(fileBytes(T3, 'by five minutes')) + '**.' },
          { upto: 3, say: 'At global size (**' + XG + '** times year 3, also an assumption) a day is **' + G.bytes(TG.parquet_bytes_day) + '**. By day is a folder of about **' + Math.round(TG.parquet_bytes_day / 512e6) + '** files of 512 MB. By hour gives **' + G.bytes(fileBytes(TG, 'by hour')) + '** for an average hour, and five minutes **' + G.bytes(fileBytes(TG, 'by five minutes')) + '**, which is inside the range. The same layout is right at one scale and wrong at the next.' }
        ]
      }),

      B.decide({
        id: 'm3-dec-layout', t: 2, src: 'rec', title: 'Decision: the layout at year 3',
        scenario: 'At year 3 Brewline writes **' + n(T3.events_per_day) + '** events a day, **' + G.bytes(T3.parquet_bytes_day) + '** of Parquet (the recorded bytes for each event, times the assumed growth). Dashboards ask for one day, or one hour of a day. A nightly job asks for one user over a month. Table formats in common use aim at files of **128 MB to 1 GB** (documentation: Iceberg writes 512 MB by default, Delta Lake optimizes to 1 GB). Which folders do you choose?',
        opts: [
          { t: 'A folder for each day, with 2 to 9 files of 128 MB to 512 MB each, rows in time order', d: 'The files sit in the target range and the file list is short. A question about one hour still skips row groups, because the rows are in time order (in the recording a file in arrival order keeps **' + SA_H.kept + ' of ' + SA_H.groups + '** row groups for one hour).', lose: 'A reader that cannot use the footer reads the whole file for one hour. The compaction job has to keep the time order.' },
          { t: 'A folder for each day and hour: 24 files a day of **' + G.bytes(fileBytes(T3, 'by hour')) + '**', d: 'The folder name serves a question about one hour with no footer needed.', lose: 'The files are about a third of the low end of the range, and the busiest hour holds **' + G.bytes(fileBytes(T3, 'by day') * RH.busiest_share / 100) + '** (**' + one(RH.busiest_share) + '%** of the day), so file sizes differ by **' + one(RH.busiest_times) + '** times from hour to hour.' },
          { t: 'A folder for each five minutes: 288 files a day of **' + G.bytes(fileBytes(T3, 'by five minutes')) + '**', d: 'Questions about a short window open very few files.', lose: 'The small file problem returns: **' + n(288 * 365) + '** folders a year, and a question about a day lists **288** of them. The recording measured **' + one(LF.bytes / LD.bytes) + '** times the bytes for the same rows.' },
          { t: 'No folders: one big table of numbered files', d: 'There is no folder bookkeeping.', lose: 'A question about one day has to open the footer of every file to learn what it holds. An erasure or a rerun of one day cannot find the files of that day by name.' }
        ],
        pick: 0,
        why: 'Compute the **size of a file** first. At year 3 a day is **' + G.bytes(T3.parquet_bytes_day) + '**, and a folder for each day is the finest folder that still holds files in the target range. The hour becomes the right folder when an average hour holds at least 128 MB, which is a day of about **3.1 GB**, about **' + HOUR_FROM + ' million** events at **' + PQ.per_event + '** bytes each. The recording shows the effect of going too fine: **' + one(LF.bytes / LD.bytes) + '** times the bytes.',
        when: 'If almost every question is about one hour, or the day is above about 3 GB, use a folder for each day and hour. At global size an average hour is **' + G.bytes(fileBytes(TG, 'by hour')) + '**, and an hour folder holds many files.'
      }),

      B.cmp({
        id: 'm3-cmp-serve', t: 2, src: 'docs', title: 'Four places to serve data from',
        say: 'Files in a lake are for storage. The people and programs that read the result need something that answers. These four are the usual choices. Press Next to read what each one is good for.',
        cols: ['', 'Warehouse', 'Query engine on the lake', 'Key-value store', 'OLAP store'],
        hl: 3,
        rows: [
          ['A good question', 'Joins and ad hoc SQL over history', 'The same SQL, on files that you own', 'Give me the row for this key', 'Counts and sums by a few columns, for many readers at once'],
          ['How fast it answers', 'Seconds, sometimes less', 'Seconds to minutes', 'Milliseconds', 'Milliseconds to a second'],
          ['Readers at once', 'Tens to hundreds, often queued or limited', 'A few to tens', 'Thousands a second', 'Hundreds to thousands'],
          ['How fresh', 'Minutes, as fast as the load or the ingest', 'As fresh as the files', 'Seconds: a stream job writes each key', 'Seconds, from a stream or a batch'],
          ['What you pay for', 'Compute while queries run, and storage', 'Bytes scanned, or compute time', 'Capacity for reads and writes, and storage', 'Servers that run all day'],
          ['Typical tools (not run here)', 'Snowflake, BigQuery, Redshift', 'Athena, Trino, DuckDB over Parquet', 'DynamoDB, Redis, Cassandra', 'ClickHouse, Druid, Pinot']
        ],
        steps: [
          { upto: 1, say: 'Start from the question. A **warehouse** is the default for analysts: joins, history and SQL that nobody planned in advance. A **query engine on the lake** answers the same SQL on files that you own, and you pay by the data that it scans, which makes the layout of this mission a cost.' },
          { upto: 3, say: 'A **key-value store** answers one question, a lookup by key, in milliseconds and for thousands of readers a second. It cannot join. An **OLAP store** answers counts and sums by a few columns for many readers at once, with servers that run all day.' },
          { upto: 5, say: 'The costs differ in shape. A warehouse and a query engine charge when somebody asks. A key-value store and an OLAP store charge for being ready. A reader who asks 20 times a day belongs on the first kind, and a reader who asks 20 times a second belongs on the second.' },
          { upto: 6, say: 'These ranges are orders of magnitude from documentation, and they move with the product and its settings. I did not run any of these tools. Check the limits of the one that you choose before you quote a number.' }
        ]
      }),

      B.decide({
        id: 'm3-dec-serve', t: 2, src: 'docs', title: 'Decision: what serves the store tablet?',
        scenario: 'Each store tablet shows the orders of the last five minutes and refreshes every **' + TABLET_S + '** seconds. At year 3 Brewline has **' + n(ST3) + '** stores, which is **' + one(READS3) + '** reads a second. At global size there are **' + n(STG) + '** stores, which is **' + n(Math.round(READSG)) + '** reads a second. A stream job already computes the counts. What serves the tablets?',
        opts: [
          { t: 'A key-value store, one row for each store, written by the stream job', d: 'A read is a lookup by key, it answers in milliseconds, and **' + n(Math.round(READSG)) + '** reads a second is routine for this kind of store (documentation).', lose: 'It answers only the lookup. A new question, such as the counts by hour of the week, needs another store or a job that writes another key.' },
          { t: 'The warehouse: each tablet runs a query', d: 'No new system, and the manager can change the question with SQL.', lose: 'Every refresh is a query, and **' + n(Math.round(READSG)) + '** queries a second at global size is a large bill and a long queue. A tablet that waits several seconds for each refresh is not fresh.' },
          { t: 'A query engine on the lake files', d: 'No store to run, and the files are the source of truth.', lose: 'A query scans files and answers in seconds, and the stream job writes small files all day, which is the problem of the first screens of this mission.' },
          { t: 'An OLAP store with all the events', d: 'It answers many kinds of counts with low latency.', lose: 'Servers that run all day for a number that a lookup serves. You pay for a flexibility that the tablet does not use.' }
        ],
        pick: 0,
        why: 'The reader asks **one question, many times, for one key**. That is a lookup, and a key-value store is built for it. The arithmetic decides: **' + one(READS3) + '** reads a second at year 3 and **' + n(Math.round(READSG)) + '** at global size. The refresh interval is a design choice too. At 5 minutes it would be **' + n(Math.round(STG / 300)) + '** reads a second at global size.',
        when: 'If the tablet needs to slice the counts in many ways, use an OLAP store. If 20 managers look once an hour, the warehouse is enough and nothing else is needed.'
      }),

      B.quiz({
        id: 'm3-q-erase', t: 2, src: 'rec',
        q: 'A customer asks Brewline to delete their data. They have **' + HR_U.matched + '** events in the month. Which statement about the lake is true?',
        opts: [
          { t: 'Every file that holds the customer is rewritten without their rows. In the recording that is **' + ERD.files_holding_the_user + ' of ' + ERD.files_total + '** files and **' + G.bytes(ERD.bytes_to_rewrite) + '** by day, and **' + ERF.files_holding_the_user + ' of ' + n(ERF.files_total) + '** files and **' + G.bytes(ERF.bytes_to_rewrite) + '** by five minutes', fb: '' },
          { t: 'You delete the folder of the customer', fb: 'No layout here has a folder for a customer. The events of one customer sit inside many files, next to the events of other customers.' },
          { t: 'You edit the Parquet files in place and remove the rows', fb: 'A Parquet file is written once. A delete means writing a new file without the rows and swapping it for the old one. Table formats such as Iceberg and Delta Lake automate the swap (documentation).' },
          { t: 'Deleting the customer from the warehouse table is enough', fb: 'The lake still holds the raw events, the queue holds them until its retention ends, and backups and exports hold them too. The request covers every copy.' }
        ],
        ok: 0,
        why: 'An erasure rewrites **every file that holds the customer**, so the cost is the bytes of those files: **' + G.bytes(ERD.bytes_to_rewrite) + '** by day, **' + G.bytes(ERH.bytes_to_rewrite) + '** by hour and **' + G.bytes(ERF.bytes_to_rewrite) + '** by five minutes, for the same **' + HR_U.matched + '** events. A bigger file costs more to rewrite, so the layout is also an erasure decision. Mission 5 lists every other copy to reach.'
      }),

      B.order({
        id: 'm3-ord', t: 1, q: 'Put the steps of choosing a layout in order.',
        items: [
          'List the questions, with how often each one runs and how fast it must answer',
          'Estimate the bytes of a day, and then of a year',
          'Pick the folder key from the filter that most questions share',
          'Compute the average file size at that level, and compare it with 128 MB to 1 GB',
          'Sort inside the files by the key that picks a few rows',
          'Plan the compaction job and the rewrite for an erasure request'
        ],
        why: 'The questions come first, because they decide the key. The bytes decide how fine the folders can be. The sort order and the compaction job come last, because they repair what the first choices could not do. An erasure request is a question too, and it is better to find it now than in a ticket.'
      }),

      B.code({
        id: 'm3-code-layout', t: 3, src: 'rec', title: 'layout.py: three layouts, three questions', file: 'layout.py', lang: 'python', code: LPY,
        steps: [
          { say: 'The docstring says the parts. Part 1 writes folders, part 2 writes one file twice with a different sort order, part 3 compacts. The numbers come from the files and from `EXPLAIN ANALYZE`. Nothing is timed. Press Next.', lines: G.span(LPY, /^"""Write the same Brewline events/, /^"""$/) },
          { say: 'One function reads what DuckDB says about a query: the files scanned, the files read and the data read. These are the numbers in the lab.', lines: G.span(LPY, /^def reads/, /^    return out/) },
          { say: 'Part 1 writes the same events three times. `PARTITION_BY` makes the folders, and the program prints the number of files and their sizes.', lines: G.span(LPY, /^LAYOUTS = /, /print\('layout:/) },
          { say: 'An erasure request: find the files that hold one user. `DISTINCT filename` over all the files gives the list, and the bytes of those files are what a rewrite costs.', lines: G.span(LPY, /^# the files that hold the events of one user/, /print\('erase:/) },
          { say: 'Part 2 writes the whole file twice with `ROW_GROUP_SIZE 10000`, once in arrival order and once sorted by user. A row group can be skipped when the minimum and the maximum in its footer rule the filter out, and the program counts the groups that stay.', lines: G.span(LPY, /^RG = 10000/, /print\('sort:/) },
          { say: 'Part 3 reads the 264 files of one day and writes them as one.', lines: G.span(LPY, /^day = os\.path\.join\(work, 'by_five_minutes'/, /print\('compact:/) }
        ],
        note: 'The program deletes its folders when it ends. The sizes belong to this data, and the pattern is what carries over.'
      }),

      B.qa({
        id: 'qa-partition', t: 1, tag: 'Storage', secs: 90,
        q: 'How would you partition the events table in the lake?',
        pts: ['Start from the filters of the questions', 'Compute the size of a file at your scale', 'A day, then an hour only when the files stay big', 'Sort inside the file by the key that picks few rows'],
        short: 'I start from what the questions filter on. The dashboards ask for a day or an hour, so the folders carry the **time**. Then I compute the **size of a file**. In my recording a day is **' + G.bytes(T1.parquet_bytes_day) + '** today and **' + G.bytes(T3.parquet_bytes_day) + '** at year 3, so a folder for each day gives files in the range of 128 MB to 1 GB at year 3, and a folder for each hour gives **' + G.bytes(fileBytes(T3, 'by hour')) + '**, which is too small. I add the hour only when the day passes about 3 GB. Inside the files I sort by the key that picks a few rows, such as the user: in my recording that reads **' + one(SA_U.bytes / SU_U.bytes) + '** times less for one user and **' + one(SU_H.bytes / SA_H.bytes) + '** times more for one hour, so I say what I give up.',
        fu: [['Why not partition by user?', 'Almost no question filters on one user, and a question for a day would open the folders of all **' + n(DISTINCT_USERS) + '** users, each with a tiny file.'], ['What changes at ten times the volume?', 'I compute the file size again. The partition that was right can become too big or too small, and I change the folder level, not the questions.']],
        trap: 'Choosing the partition key from the primary key of the table, with no look at the questions.',
        real: 'Describe a table that you partitioned, what the key was, and what you changed later.'
      }),

      B.qa({
        id: 'qa-small-files', t: 1, tag: 'Storage', secs: 75,
        q: 'What is the small file problem, and how do you fix it?',
        pts: ['Many tiny files: slow listing and more bytes', 'Each file has its own footer and compresses less', 'Compaction into files of the target size', 'Swap the file list in one step'],
        short: 'Too many small files make every question slower and every file bigger. In my recording the same **' + n(EV.events) + '** events took **' + G.bytes(LD.bytes) + '** in **' + LD.files + '** files and **' + G.bytes(LF.bytes) + '** in **' + n(LF.files) + '** files, **' + one(LF.bytes / LD.bytes) + '** times as much, and the engine had to list and open far more files. The fix is **compaction**: a job reads the small files of a finished partition and writes files of the target size. One day went from **' + n(CP.files_before) + '** files and **' + G.bytes(CP.bytes_before) + '** to **1** file of **' + G.bytes(CP.bytes_after) + '**. The swap has to be one step, so a reader never sees the old and the new files together.',
        fu: [['Where do small files come from?', 'A job that writes often and writes a little: a stream job that writes every minute, or a folder level that is too fine. I fix the cause too, with a larger write interval or a coarser folder.'], ['How do you compact without breaking readers?', 'A table format commits the new file list in one step (Iceberg and Delta Lake do this, from documentation). Without one I write to a new folder and switch a pointer.']],
        trap: 'Compacting forever and never asking why so many small files are written.',
        real: 'Describe a table that was slow because of its files, and how you found it.'
      }),

      B.qa({
        id: 'qa-skew', t: 2, tag: 'Skew', secs: 90,
        q: 'One partition is far busier than the rest. How do you find it, and what do you do?',
        pts: ['Compare the biggest partition with the average', 'More partitions do not move one heavy key', 'A salt splits the key, and costs a second step', 'Or choose a key with many equal values'],
        short: 'I compare the biggest partition with the average. On my events the heaviest user sends **' + one(SKC.heaviest_share) + '%** of the traffic, so keyed by user at 64 partitions the biggest holds **' + one(SK_U64.biggest) + '%** against **' + one(SK_U64.avg) + '%**, a ratio of **' + one(SK_U64.ratio) + '**. Adding partitions makes it worse: at 512 the ratio is **' + one(SK_U512.ratio) + '**, because one key always lands in one partition. I either **salt** the key, which brought the ratio to **' + one(SK_SALT.ratio) + '** and costs a second step that adds the parts, or I key by something with many equal values, like the session id (**' + one(SK_SES.ratio) + '**).',
        fu: [['How do you know it is skew and not a slow machine?', 'The lag or the run time is high on one partition only, and its share of the events is far above the average. A slow machine is slow for every key that it holds.'], ['What about a join on a skewed key?', 'Salt the large side and copy the small side to each salt value, or broadcast the small side. I did not run a join here, so I say it as a known technique and not as a measurement.']],
        trap: 'Saying that more partitions fix skew.',
        real: 'Describe a job that was slow because of one key, and how you found the key.'
      }),

      B.qa({
        id: 'qa-serving', t: 2, tag: 'Serving', secs: 90,
        q: 'Where do you serve the result: warehouse, lake, key-value store or OLAP store?',
        pts: ['Start from the question and the readers a second', 'Lookup by key: key-value store', 'Slices and counts for many readers: OLAP store', 'Ad hoc SQL for few readers: warehouse'],
        short: 'I start from **the question and how many readers ask it, how often**. A tablet that shows one store and refreshes every 30 seconds is a lookup by key: **' + n(Math.round(READSG)) + '** reads a second at 40,000 stores, which a key-value store serves in milliseconds, and a warehouse would turn into a bill. Analysts with new questions every day belong on the warehouse. A dashboard with many readers and a few fixed slices fits an OLAP store, and I accept that its servers run all day. I name the tools as examples, because the choice is by the shape of the question.',
        fu: [['How does the data get into the key-value store?', 'The stream job writes the key when a window closes or a count changes. A rerun writes the same key with the same value, so it needs no extra care (mission 4).'], ['What if the question changes?', 'The lake keeps every event, so I can build a new store from it. That is why I keep the lake even when nobody reads it directly.']],
        trap: 'Naming one product for every reader.',
        real: 'Describe a number that was served from the wrong kind of store, and what it cost.'
      }),

      B.recap({
        id: 'm3-recap', n: 3, badge: 'Storage Planner', color: '#7C2D12',
        pts: [
          'A question skips **folders by name**, **files by their list** and **row groups by the footer**. The same events took **' + G.bytes(LD.bytes) + '** in **' + LD.files + '** files and **' + G.bytes(LF.bytes) + '** in **' + n(LF.files) + '** files.',
          'The folder key comes from the **filters**. One hour opened **' + HR_H.read + ' of ' + n(HR_H.total) + '** files by hour, and one user opened **' + n(HR_U.read) + ' of ' + n(HR_U.total) + '**.',
          'Compute the **file size** at your scale. A day is **' + G.bytes(T3.parquet_bytes_day) + '** at year 3, and **' + G.bytes(fileBytes(T3, 'by hour')) + '** a file by hour is below the range of 128 MB to 1 GB.',
          'A **sort order** helps one question and hurts another: **' + one(SA_U.bytes / SU_U.bytes) + '** times less data for a user, **' + one(SU_H.bytes / SA_H.bytes) + '** times more for an hour.',
          'A heavy key stays in one partition: ratio **' + one(SK_U64.ratio) + '** at 64 partitions and **' + one(SK_U512.ratio) + '** at 512. A salt gave **' + one(SK_SALT.ratio) + '**.',
          'Serve a lookup by key from a **key-value store**: **' + n(Math.round(READSG)) + '** reads a second at 40,000 stores.'
        ],
        lines: [
          'I can read a lake table as folders, files and row groups.',
          'I can choose a folder key and compute the size of a file.',
          'I can find a hot key and say what a salt costs.'
        ]
      })
    ]
  });
})();
