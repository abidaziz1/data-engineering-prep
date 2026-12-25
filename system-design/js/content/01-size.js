/* Mission 1: ask the questions that fix a design, and size it.
   The rates come from traffic.py on one made-up day with the size of Brewline today, the bytes from formats.py on the 30-day sample, the queue from backlog.py.
   The scale ladder multiplies today by 50 (year 3) and by 100 more (global). Those two factors are assumptions of the course, and the screens say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var LA = C('ladder'), EV = C('events'), BK = C('backlog'), TR = C('traffic');
  var T1 = G.row('ladder', 'today'), T3 = G.row('ladder', 'year 3'), TG = G.row('ladder', 'global');
  var X3 = LA.scales[1][2], XG = LA.scales[2][2] / LA.scales[1][2];
  var SEC = G.row('traffic.today', 'second'), MIN = G.row('traffic.today', 'minute'), FIVE = G.row('traffic.today', 'five minutes'), HR = G.row('traffic.today', 'hour');
  var AVG = TR.today.average, RHY = TR.rhythm;
  var SZ = G.table('formats.sizes').rows, JSONL = G.row('formats.sizes', 'json lines'), CSV = G.row('formats.sizes', 'csv'), AVRO = G.row('formats.sizes', 'avro, deflate'), PQ = G.row('formats.sizes', 'parquet, zstd');
  var UUID = G.row('formats.sizes', 'parquet, zstd, ids as 16-byte uuid'), SORTED = G.row('formats.sizes', 'parquet, zstd, sorted by user and time');
  var COLS = G.table('formats.columns').rows, DIST = G.table('formats.distinct').rows;
  var FMS = X('formats.run'), FPY = G.file('formats.py');
  var CT = G.table('backlog.consumers');
  function cons(i) { var r = CT.rows[i], o = {}; CT.cols.forEach(function (c, k) { o[c] = r[k]; }); return o; }
  var C0 = cons(0), C3 = cons(3), C5 = cons(CT.rows.length - 1);
  var PEAKX = MIN.times_average, SECX = SEC.times_average;
  var COLID = G.row('formats.columns', 'event_id'), COLTYPE = G.row('formats.columns', 'event_type');
  function under(x) { return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '_'); }
  function mil(x) { return one(x / 1e6); }
  var YEAR_CEIL = Math.ceil(T3.avg_per_s / 500), YEAR_PEAK_CEIL = Math.ceil(T3.peak_per_s / 500);
  var SIZE30 = { avg: 30e6 / 86400 };
  SIZE30.peak = SIZE30.avg * PEAKX;
  var PARQ_DAY30 = 30e6 * PQ.per_event, JSON_DAY30 = 30e6 * JSONL.per_event;
  var SIZE_PEAK3 = Math.round(T3.events_per_day / 86400 * PEAKX * 10) / 10, GAP3 = (SIZE_PEAK3 / T3.peak_per_s - 1) * 100;
  G.expect(SIZE_PEAK3 === 1657.1 && T3.peak_per_s === 1645 && GAP3 > 0 && GAP3 < 1, 'the peak of size_it is within 1% of the peak of the ladder: ' + SIZE_PEAK3 + ' and ' + T3.peak_per_s);

  LAB.addChapter({
    id: 'm1', n: 1, title: 'Ask, then size it', short: 'Size', blurb: 'The questions that fix a design, and the numbers that size it', minutes: 55,
    focus: ['src', 'raw'],
    goals: [
      'Ask the **six questions** that fix a design, and turn each answer into a number.',
      'Turn **events a day** into **events a second**, and size for the **peak**, not the average.',
      'Compare **file formats** by bytes an event, and say where the bytes go.',
      'Size a design at **today**, **year 3** and **global** scale, and say what changes first.'
    ],
    say: 'A design round starts with one sentence, such as "show me what customers do in the app". Before you draw a box, you ask six questions and you size the traffic. The numbers in this mission come from real files that I wrote and measured, so you can say them aloud and defend them.',
    scenes: [
      B.talk({
        id: 'm1-ask', t: 1, src: 'docs', title: 'The request is vague on purpose',
        say: 'Six questions fix almost every design. Ask them in this order, and write each answer as a number. Press Next for each one.',
        items: [
          ['Who reads it?', 'A store manager on a tablet needs one number that is fresh. An analyst needs every event and does not mind waiting. A model in production needs one value in a few milliseconds. The reader sets the speed and the shape of everything after.', 'The reader decides the design.', 'think'],
          ['How fresh must it be?', 'Seconds, minutes or tomorrow morning. This one answer chooses between a stream job and a nightly job. Ask what a person does when the number changes. If the answer is "nothing before tomorrow", you have a batch job.', 'Ask what the person does with the number.', 'think'],
          ['How right must it be?', 'May an event be lost, counted twice or counted late? A revenue total may not be wrong by a cent. A count of people in the app now may be wrong by 5% and nobody cares. Ask what a wrong number costs in money or in trust.', 'Right has a price.', 'think'],
          ['How long do you keep it?', 'Seven days, 13 months or for ever. The answer sets the storage, the replay that you can do and what you must delete when a customer asks. Ask whether a law or a contract fixes it.', 'Keeping is a decision, not a default.', 'think'],
          ['How big is it, now and later?', 'Events a day today, in a year, and in the busiest minute. If nobody knows, estimate from users, sessions and events per session, say that it is an estimate, and write down what you would measure first.', 'An estimate with its assumptions beats a guess.', 'think'],
          ['What may it cost, and who runs it?', 'A budget a month, and the number of engineers who will be on call. The best design for a team of two is not the best design for a team of twenty.', 'The team is part of the design.', 'think']
        ],
        cols: 2
      }),

      B.quiz({
        id: 'm1-q-ask', t: 1,
        q: 'The request says: "show me what customers do in the app, live". Which question changes the design the most?',
        opts: [
          { t: 'How fresh must it be, and what does someone do when the number changes?', fb: '' },
          { t: 'Which cloud do we use?', fb: 'The cloud changes the product names and the price. It does not change whether the design needs a stream job.' },
          { t: 'Which file format do we prefer?', fb: 'A format is a choice that you make after you know the freshness, the size and the questions.' },
          { t: 'How many engineers know Kafka?', fb: 'It is a fair question about who runs the design. It comes after you know whether you need a stream at all.' }
        ],
        ok: 0,
        why: 'Freshness picks the shape. A number that someone acts on within a minute needs a queue, a stream job and a store that answers fast. A number that someone reads tomorrow needs a nightly job and a table. The first costs more to build and to run, and it has more ways to be wrong, as the next missions show. Ask what the person does when the number changes, because "live" often means "every few minutes", or "when I open it".'
      }),

      B.decide({
        id: 'm1-dec-live', t: 2, src: 'docs', title: 'Decision: the head of product says "live"',
        scenario: 'The head of product says: "I want the app dashboard live." You have one meeting today and two weeks after it. What do you do first?',
        opts: [
          { t: 'Ask what live means: who looks at the dashboard, what they do when a number changes, and what a minute of delay costs. Write the answers down as a freshness target, a size and a budget', d: 'The first big decision, stream or batch, then has a number behind it, and the product owner has signed that number.', lose: 'You show no boxes in the first meeting, and some people read that as slow.' },
          { t: 'Build a stream pipeline with a queue and a stream job now, because live means streaming', d: 'The first numbers appear within seconds.', lose: 'A stream job is the most expensive way to answer a question that may be read once an hour. You also own late events, restarts and duplicates from day one.' },
          { t: 'Build an hourly batch job, because it is safe and cheap', d: 'It is simple to run and to rerun.', lose: 'If a store manager has to react within five minutes to a queue at the till, a number that is up to 60 minutes old is no use.' },
          { t: 'Draw three architectures and let the team vote', d: 'Everybody talks, and you learn what people prefer.', lose: 'Without a freshness target the three drawings differ in style and not in what they must do. The vote picks a favourite, not a fit.' }
        ],
        pick: 0,
        why: 'The words "live", "real time" and "fast" mean different things to different people: a few seconds, five minutes, or "I do not wait for an email". The answer fixes the first big choice. A senior engineer turns the word into a target that can be checked, for example **the number on the store tablet is never more than 60 seconds old for 99% of the day**, and says what follows from it (mission 2).',
        when: 'Skip the questions only when a freshness target, a size and a budget are already written down and signed. Then you design.'
      }),

      B.term({
        id: 'm1-term-traffic', t: 1, src: 'rec', title: 'One Brewline day, counted',
        say: 'I ran `traffic.py`. It counts one day of app events at the size of Brewline today: how many in the whole day, and how many in the busiest second, minute, five minutes and hour. Press Next to read the lines.',
        lines: function () { return G.plain('python traffic.py | grep "^today"\n' + G.grep(X('traffic.run'), /^today/)); },
        after: 'One day has **86,400** seconds, so **' + n(T1.events_per_day) + '** events is **' + one(AVG.second) + '** events a second on average. The busiest **second** holds **' + n(SEC.events) + '** events, **' + one(SEC.times_average) + '** times the average. The busiest **minute** (starting ' + MIN.starts.slice(11, 16) + ') holds **' + n(MIN.events) + '**, which is **' + one(MIN.per_second) + '** a second and **' + one(MIN.times_average) + '** times the average. The busiest **hour** holds **' + n(HR.events) + '**, **' + one(RHY.busiest_share) + '%** of the day. The average is the day divided by 86,400. No single second looks like it.',
        afterKind: 'tip',
        doneSay: 'Say the busiest minute, not the average.'
      }),

      B.cmp({
        id: 'm1-cmp-peak', t: 1, src: 'rec', title: 'Average, busiest hour, busiest minute, busiest second',
        say: 'Four windows of the same day, from one run of `traffic.py`. Press Next to read what each one means for a design.',
        cols: ['Window', 'Starts', 'Events', 'Events a second', 'Times the average'],
        hl: 4,
        rows: [
          ['The day, on average', 'all day', n(T1.events_per_day), one(AVG.second), '1'],
          ['Busiest hour', HR.starts.slice(11, 16), n(HR.events), one(HR.per_second), one(HR.times_average)],
          ['Busiest five minutes', FIVE.starts.slice(11, 16), n(FIVE.events), one(FIVE.per_second), one(FIVE.times_average)],
          ['Busiest minute', MIN.starts.slice(11, 16), n(MIN.events), one(MIN.per_second), one(MIN.times_average)],
          ['Busiest second', SEC.starts.slice(11, 19), n(SEC.events), one(SEC.per_second), one(SEC.times_average)]
        ],
        steps: [
          { upto: 1, say: 'The average is the day divided by 86,400. It is the number that people say first, and the number that no consumer ever sees.' },
          { upto: 3, say: 'The busiest hour is **' + one(HR.times_average) + '** times the average and the busiest five minutes **' + one(FIVE.times_average) + '**. Storage and a nightly job care about the day. A consumer must keep up with these.' },
          { upto: 5, say: 'The busiest minute is **' + one(MIN.times_average) + '** times the average, **' + one(MIN.per_second) + '** a second, and the busiest second **' + one(SEC.times_average) + '** times. A queue can hold the busiest second for later. It cannot hold an hour of **' + one(HR.times_average) + '** times the average for ever. I use the busiest minute as the rate that a design must survive.' }
        ]
      }),

      B.quiz({
        id: 'm1-q-peak', t: 1,
        q: 'You size a consumer for the average: **' + C0.per_second + '** events a second (' + one(AVG.second) + ' rounded up). How does the queue look at the end of the Brewline day?',
        opts: [
          { t: 'It never catches up: **' + n(C0.most_waiting) + '** events are waiting at ' + C0.at.slice(0, 5) + ', the longest wait is **' + G.dur(C0.longest_wait_s) + '**, and the queue is empty only at **' + C0.empty_from + '**', fb: '' },
          { t: 'It keeps up, because the average is the rate of the whole day', fb: 'The day is not flat. In the morning more than ' + C0.per_second + ' events a second arrive for a long time, and a consumer cannot work off events in advance.' },
          { t: 'It falls behind a little in the morning and is empty again by 10:00', fb: 'The recording says otherwise. The queue grows to **' + n(C0.most_waiting) + '** events. A consumer that is exactly as fast as the average has no spare speed to work off a backlog.' },
          { t: 'The queue drops events when it is full', fb: 'A queue keeps events until its retention ends (mission 2). A slow consumer makes the wait grow, and the events are still there.' }
        ],
        ok: 0,
        why: 'I ran a consumer that handles **' + C0.per_second + '** events a second on the recorded day. At its worst it had **' + n(C0.most_waiting) + '** events waiting. The longest wait was **' + n(C0.longest_wait_s) + '** seconds (**' + G.dur(C0.longest_wait_s) + '**), and for **' + G.dur(C0.seconds_over_a_minute) + '** of the day an event waited more than a minute. A consumer that handles **' + C3.per_second + '** a second, the rate of the busiest minute, had at most **' + n(C3.most_waiting) + '** events waiting. Mission 2 lets you try every speed.'
      }),

      B.widget({ id: 'm1-lab-size', kind: 'sizelab', t: 1, src: 'rec', title: 'Lab: size it' }),

      B.cmp({
        id: 'm1-cmp-ladder', t: 1, src: 'rec', title: 'Today, year 3 and global',
        say: 'Three sizes of the same app. The peak is the busiest minute of the day, in events a second. The first row is recorded. The other two multiply it by **' + X3 + '** and by **' + XG + '** more. Those two factors are assumptions, and the rest is arithmetic. Press Next.',
        cols: ['Scale', 'Events a day', 'Average a second', 'Peak a second', 'Parquet a day', 'Parquet a year'],
        hl: 3,
        rows: [T1, T3, TG].map(function (r) { return [r.scale + ' (' + n(r.stores) + ' stores)', n(r.events_per_day), n(r.avg_per_s), n(r.peak_per_s), G.bytes(r.parquet_bytes_day), G.bytes(r.parquet_bytes_year)]; }),
        steps: [
          { upto: 1, say: 'Today: **' + n(T1.events_per_day) + '** events a day, **' + one(T1.avg_per_s) + '** a second on average and **' + one(T1.peak_per_s) + '** in the busiest minute. One small consumer handles it. A year of Parquet is **' + G.bytes(T1.parquet_bytes_year) + '**, and a laptop holds that.' },
          { upto: 2, say: 'Year 3, with 400 stores: **' + mil(T3.events_per_day) + ' million** events a day, **' + n(T3.avg_per_s) + '** a second on average and **' + n(T3.peak_per_s) + '** at the busiest minute. A year of Parquet is **' + G.bytes(T3.parquet_bytes_year) + '**. That still fits on one disk. It no longer fits in one consumer, so you need partitions (mission 3).' },
          { upto: 3, say: 'Global, with **' + XG + '** times year 3: **' + n(TG.events_per_day) + '** events a day, **' + n(TG.avg_per_s) + '** a second on average and **' + n(TG.peak_per_s) + '** at the busiest minute. A year of Parquet is **' + G.bytes(TG.parquet_bytes_year) + '**, and a day of JSON lines is **' + G.bytes(TG.json_bytes_day) + '**. Now every choice has a bill.' }
        ]
      }),

      B.term({
        id: 'm1-term-formats', t: 1, src: 'rec', title: 'The same events in eleven files',
        say: 'I ran `formats.py`. It wrote the same **' + n(C('formats').events) + '** events as CSV, JSON lines, Avro and Parquet, and counted the real bytes of each file. Press Next to read the lines.',
        lines: function () { return G.plain('python formats.py | grep "^format:"\n' + G.grep(FMS, /^format:/)); },
        after: 'The columns are `format | bytes | bytes an event`. JSON lines take **' + one(JSONL.per_event) + '** bytes an event, because every row repeats the name of every column. CSV takes **' + one(CSV.per_event) + '**. Avro with deflate takes **' + one(AVRO.per_event) + '** and Parquet with zstd **' + one(PQ.per_event) + '**, which is **' + one(JSONL.per_event / PQ.per_event) + '** times smaller than JSON lines. The sizes belong to these events. The order of the formats is what you carry to your own data, and you check it there.',
        afterKind: 'tip',
        doneSay: 'Measure your own events before you pick a format.'
      }),

      B.cmp({
        id: 'm1-cmp-formats', t: 1, src: 'rec', title: 'Eleven files, in bytes an event',
        say: 'The same table as the terminal, with one more column: how many times smaller than JSON lines. Press Next to read it in four parts.',
        cols: ['Format', 'Bytes in the file', 'Bytes an event', 'Times smaller than JSON lines'],
        hl: 2,
        rows: SZ.map(function (r) { return [r[0], G.bytes(r[1]), one(r[2]), one(JSONL.per_event / r[2])]; }),
        steps: [
          { upto: 3, say: 'Text. CSV has no types and no schema in the file. JSON lines repeat every column name in every row, so they are the biggest at **' + one(JSONL.per_event) + '** bytes an event. They are easy to read and to write from almost any language.' },
          { upto: 6, say: 'Compression makes text small: gzip takes JSON lines to **' + one(G.row('formats.sizes', 'json lines, gzip').per_event) + '** bytes. Avro is binary and row by row with the schema in the file, and it is **' + one(G.row('formats.sizes', 'avro, no compression').per_event) + '** bytes without compression and **' + one(AVRO.per_event) + '** with deflate. Compressed text and Avro are close.' },
          { upto: 9, say: 'Parquet stores each column on its own, so values of one kind sit together and compress well, even with no compression at **' + one(G.row('formats.sizes', 'parquet, no compression').per_event) + '** bytes. Snappy gives **' + one(G.row('formats.sizes', 'parquet, snappy').per_event) + '** and zstd **' + one(PQ.per_event) + '**. Parquet also keeps a minimum and a maximum for every column, which mission 3 uses to skip data.' },
          { upto: 11, say: 'Two changes to the zstd file. Writing the ids as 16-byte UUIDs instead of 36-character text gives **' + one(UUID.per_event) + '**, **' + Math.round((1 - UUID.per_event / PQ.per_event) * 100) + '%** smaller. Sorting by user and time gives **' + one(SORTED.per_event) + '**, almost no change. The next screen shows why the ids matter so much.' }
        ]
      }),

      B.rows({
        id: 'm1-rows-columns', t: 2, src: 'rec', title: 'Where the bytes of one Parquet event go',
        steps: [
          {
            say: 'I read the footer of the zstd file and added up the bytes of each column. The **`event_id` column is ' + one(COLID.share) + '%** of the file: **' + one(COLID.per_event) + '** of **' + one(PQ.per_event) + '** bytes an event. Everything else together is smaller.',
            tabs: [{
              layer: 'RECORDED', name: 'Bytes of each column in the zstd Parquet file', c: 'raw',
              cols: ['Column', 'Bytes', 'Share of the file', 'Bytes an event'],
              rows: COLS.map(function (r) { return [r[0], n(r[1]), one(r[2]) + '%', one(r[3])]; }),
              chg: [[0, 2], [0, 3]], trk: -1
            }],
            notes: ['The column bytes add up to **' + G.bytes(C('formats').column_data_bytes) + '**, and the file is **' + G.bytes(C('formats').file_bytes) + '**. The difference is the footer and the headers.']
          },
          {
            say: 'Why? A column with few different values is stored as a short list of the values and small codes. `event_type` has **' + n(G.row('formats.distinct', 'event_type').distinct) + '** different values and costs **' + one(COLTYPE.per_event) + '** bytes an event. `event_id` has **' + n(G.row('formats.distinct', 'event_id').distinct) + '**, one for every row, and costs **' + one(COLID.per_event) + '**.',
            tabs: [{
              layer: 'RECORDED', name: 'Different values and bytes an event', c: 'stg',
              cols: ['Column', 'Different values', 'Bytes an event'],
              rows: DIST.slice().sort(function (a, b) { return b[1] - a[1]; }).map(function (r) { return [r[0], n(r[1]), one(G.row('formats.columns', r[0]).per_event)]; }),
              chg: [[0, 1], [0, 2]], trk: -1
            }],
            notes: ['A random id cannot be guessed or compressed. A time that is close to the one before it, or a country that is one of 20, can. Before you tune a codec, look at which columns hold the bytes.']
          }
        ]
      }),

      B.bug({
        id: 'm1-bug-size', t: 1, q: 'This function says how many consumers a design needs at year 3. One consumer handles 500 events a second in this example. Click the line that sizes the consumers for the wrong rate.',
        file: 'consumers.py', lang: 'python',
        code: 'import math\n\nevents_per_day = ' + under(T3.events_per_day) + '\nper_second = events_per_day / 86_400\nconsumers = math.ceil(per_second / 500)\nprint(per_second, consumers)\n',
        bad: [5],
        hint: 'Which rate does the busiest minute of the day need, and which rate is `per_second`?',
        why: '`per_second` is the **average**: **' + one(T3.avg_per_s) + '** events a second, so `ceil(' + one(T3.avg_per_s) + ' / 500)` is **' + YEAR_CEIL + '** consumer. The busiest minute is **' + one(PEAKX) + '** times the average, **' + one(T3.peak_per_s) + '** a second, and it needs `ceil(' + one(T3.peak_per_s) + ' / 500)` = **' + YEAR_PEAK_CEIL + '** consumers. With one consumer the queue grows every morning, as the consumer at the average speed did on the recorded day.',
        fix: 'import math\n\nevents_per_day = ' + under(T3.events_per_day) + '\nper_second = events_per_day / 86_400\npeak_per_second = per_second * ' + one(PEAKX) + '\nconsumers = math.ceil(peak_per_second / 500)\nprint(per_second, peak_per_second, consumers)\n',
        cheer: 'Size for the busiest minute, or agree a delay on purpose.'
      }),

      B.order({
        id: 'm1-ord', t: 1, q: 'Put the steps of a sizing answer in order.',
        items: ['Write down the events a day that you were given, or your estimate and its assumptions', 'Divide by 86,400 for the average events a second', 'Multiply by the peak factor for the rate that the design must survive', 'Multiply the events by the bytes an event for the bytes a day', 'Multiply by the days that you keep the data, and by the copies', 'Say what you assumed, and what you would measure first'],
        why: 'Each step uses the one before it. The average comes before the peak because the peak is a multiple of it. The bytes come after the events because they are events times a size. The last step is the one that interviewers listen for: every number has an assumption behind it, and a senior engineer names it and says how to check it.'
      }),

      B.code({
        id: 'm1-code-formats', t: 3, src: 'rec', title: 'formats.py: measure, do not guess', file: 'formats.py', lang: 'python', code: FPY,
        steps: [
          { say: 'This is the program that wrote the eleven files. Its first lines say what it measures and what it does not: real bytes of real files, made-up events, and nothing timed. Press Next.', lines: G.span(FPY, /^"""Write the same/, /^"""$/) },
          { say: 'One thread, so a Parquet file has the same bytes on every run. Then the events are loaded into a DuckDB table.', lines: G.span(FPY, /^con = duckdb\.connect/, /^ev\.load\(con, work\)/) },
          { say: 'One helper writes a file with `COPY` and prints the format, the bytes and the bytes an event.', lines: G.span(FPY, /^def duck/, /return path/) },
          { say: 'The text formats are one line each: CSV and JSON lines, with and without gzip.', lines: G.span(FPY, /^duck\(\'e\.csv\'/, /^duck\(\'e\.jsonl\.gz\'/) },
          { say: 'Avro has a schema with the type of each column. The columns that can be empty are written as a choice between `null` and a type. `fastavro` writes the file, with no compression and with deflate.', lines: G.span(FPY, /^SCHEMA = fastavro/, /print\(\'format: %s \| %d \| %\.1f\' % \(label/) },
          { say: 'Parquet with three codecs, then two changes to the zstd file: ids as 16-byte UUIDs, and rows sorted by user and time.', lines: G.span(FPY, /^PQ = /, /^duck\(\'e_sorted/) },
          { say: 'The footer of a Parquet file lists the bytes of each column. That is where the table of the previous screen comes from.', lines: G.span(FPY, /^# where the bytes/, /^print\(\'columns:/) },
          { say: 'And the number of different values in every column, because a column with few values costs almost nothing.', lines: G.span(FPY, /^# how many different values/, /print\(\'distinct/) }
        ],
        note: 'About 60 lines. The point is not the code. It is that a size that you can reproduce is a size that you can argue about.'
      }),

      B.decide({
        id: 'm1-dec-format', t: 2, src: 'docs', title: 'Decision: which format for the lake?',
        scenario: 'Brewline events arrive from the queue and land in the lake. Analysts query them with SQL and a warehouse reads them. Which format do you write?',
        opts: [
          { t: 'Parquet with zstd, written in hourly files from the stream', d: 'In the recording it takes **' + one(PQ.per_event) + '** bytes an event, **' + one(JSONL.per_event / PQ.per_event) + '** times smaller than JSON lines, and a query reads only the columns that it needs.', lose: 'You write in batches, not one event at a time, so a file is complete only after its hour. The files need compaction if you write often (mission 3).' },
          { t: 'JSON lines, because everyone can read them', d: 'Any language reads them, and you can open one in an editor.', lose: 'They take **' + one(JSONL.per_event) + '** bytes an event, and a query reads the whole row to find one column. At year 3 a day is **' + G.bytes(T3.json_bytes_day) + '** against **' + G.bytes(T3.parquet_bytes_day) + '** in Parquet.' },
          { t: 'CSV, because the warehouse loads it easily', d: 'Small, simple and universal for tables with fixed columns.', lose: 'There are no types and no schema in the file, and a comma in a value breaks a row. **' + one(CSV.per_event) + '** bytes an event, still **' + one(CSV.per_event / PQ.per_event) + '** times Parquet.' },
          { t: 'Avro for everything, because the schema travels with the file', d: 'Fast to append one record at a time, and good for the stream between systems (docs). **' + one(AVRO.per_event) + '** bytes an event with deflate.', lose: 'It is a row format: a query reads whole rows, and it has no minimum and maximum per column to skip data.' }
        ],
        pick: 0,
        why: 'The deciding facts are **what the reader needs** and **what the bytes cost**. Analysts scan a few columns of many rows, which is what a columnar file does well, and the recording shows **' + one(PQ.per_event) + '** against **' + one(JSONL.per_event) + '** bytes an event. For the stream between systems and for writing one record at a time, a row format such as Avro is a common choice, with the schema stored next to the data (docs).',
        when: 'Choose JSON lines for a small, rare stream that people read by eye, and Avro on the queue when many teams share one schema. Choose Parquet for the tables that analysts query.'
      }),

      B.challenge({
        id: 'm1-ch-size', sec: 420, t: 2, title: 'Coding round: size it', file: 'size_it.py', lang: 'python',
        q: 'Brewline will have **' + X3 + '** times today\'s events in three years. **Write** `size_it(events_per_day, peak_times, bytes_per_event, keep_days)`. It returns a dict with `average_per_s`, `peak_per_s`, `bytes_per_day` and `bytes_kept`. Round the two rates to one decimal and the bytes to whole bytes. Then call it for today (**' + n(T1.events_per_day) + '** events a day) and for year 3 (**' + n(T3.events_per_day) + '**), with a peak factor of **' + one(PEAKX) + '**, **' + one(PQ.per_event) + '** bytes an event and **395** days.',
        starter: 'def size_it(events_per_day, peak_times, bytes_per_event, keep_days):\n    # 1. the average rate: events a day over the seconds in a day\n    # 2. the rate to survive: the average times the peak factor\n    # 3. the bytes a day, and the bytes kept for keep_days\n    return {}\n',
        hints: [
          'A day has `24 * 60 * 60` = 86,400 seconds.',
          'The rate that the design must survive is the average times `peak_times`. Do not add the peak to the average.',
          'Bytes a day is events a day times bytes an event. Round with `round(x)`.'
        ],
        sol: 'def size_it(events_per_day, peak_times, bytes_per_event, keep_days):\n    average = events_per_day / 86_400\n    bytes_per_day = events_per_day * bytes_per_event\n    return {\n        \'average_per_s\': round(average, 1),\n        \'peak_per_s\': round(average * peak_times, 1),\n        \'bytes_per_day\': round(bytes_per_day),\n        \'bytes_kept\': round(bytes_per_day * keep_days),\n    }\n\n\nfor events in (' + under(T1.events_per_day) + ', ' + under(T3.events_per_day) + '):\n    print(events, size_it(events, ' + one(PEAKX) + ', ' + one(PQ.per_event) + ', 395))\n',
        res: { cols: ['Events a day', 'average_per_s', 'peak_per_s', 'bytes_per_day', 'bytes_kept'], rows: [T1, T3].map(function (r) {
          var avg = r.events_per_day / 86400, day = r.events_per_day * PQ.per_event;
          return [n(r.events_per_day), String(Math.round(avg * 10) / 10), String(Math.round(avg * PEAKX * 10) / 10), n(Math.round(day)), n(Math.round(day * 395))];
        }), msg: 'two calls' },
        expl: [
          'The average is the day over 86,400 seconds. The peak is a multiple of it, so one number is enough to carry the shape of the day: the factor from the busiest minute.',
          'Bytes are events times a size, and the size depends on the format. The same call with **' + one(JSONL.per_event) + '** bytes an event shows what JSON lines would cost.',
          'The average and the bytes a day are the ladder of this mission at year 3: **' + one(T3.avg_per_s) + '** a second and **' + G.bytes(T3.parquet_bytes_day) + '** a day. The peak is **' + n(SIZE_PEAK3) + '** here and **' + n(T3.peak_per_s) + '** in the ladder. The ladder takes the busiest minute itself, and this function takes the factor **' + one(PEAKX) + '**, which is that minute over the average, rounded to one decimal. A gap of **' + one(GAP3) + '%** is small next to the assumptions, and it is a reason to say "about" aloud.',
          'The checker is you: say the two rates and the two sizes aloud, name the assumptions (the factor, the event size, one copy), and say what you would measure first.'
        ],
        cx: 'The follow-up: **what changes if the app doubles?** The rates double, and the day and the storage double. The factor and the bytes an event do not change, unless the new events have another shape.'
      }),

      B.qa({
        id: 'qa-ask', t: 1, tag: 'Requirements', secs: 75,
        q: 'A product manager says: "build a dashboard that shows what customers do in the app." What do you do first?',
        pts: ['Ask who reads it and what they do with it', 'Turn "live" into a freshness number', 'Ask how right it must be and how long it is kept', 'Size it, then choose'],
        short: 'I ask before I draw. Who reads the dashboard, and what do they do when a number changes? That gives the **freshness target**: seconds for a store tablet, a day for a weekly review. Then how right it must be: a revenue total may not be off by a cent, a count of people in the app can be off by 5%. Then how long we keep events and what it may cost. Then I size it. Brewline today sends **' + n(T1.events_per_day) + '** events a day, which is **' + one(T1.avg_per_s) + '** a second on average and **' + one(T1.peak_per_s) + '** in the busiest minute. Only then do I choose batch or stream. The target decides the shape, and the numbers decide how big each part must be.',
        fu: [['What if the manager says "real time"?', 'I ask what happens when the number changes. If nobody acts within a few minutes, "real time" means "not tomorrow", and a job every five minutes may be enough.'], ['What if nobody knows the volume?', 'I estimate from users, sessions and events per session, say that it is an estimate, and write down what I would measure in the first week.']],
        trap: 'Starting with tools (a queue, Spark, a cloud) before you know the freshness and the size.',
        real: 'Describe a request where one question changed the design.'
      }),

      B.qa({
        id: 'qa-size', t: 1, tag: 'Sizing', secs: 90,
        q: 'Size a pipeline for 30 million events a day.',
        pts: ['Divide by 86,400 for the average rate', 'Multiply by a peak factor for the rate to survive', 'Multiply by bytes an event for a day of storage', 'Multiply by the days kept, and say what you assumed'],
        short: '30 million events a day is **' + n(Math.round(SIZE30.avg)) + '** events a second on average. That is not the number that I design for. In my measurement the busiest minute of a day was **' + one(PEAKX) + '** times the average, so I plan for about **' + n(Math.round(SIZE30.peak)) + '** events a second, and I say that the factor comes from one made-up day and that I would measure ours in week one. For bytes, I measured one event at **' + one(JSONL.per_event) + '** bytes in JSON lines and **' + one(PQ.per_event) + '** in Parquet with zstd. So a day is about **' + G.bytes(JSON_DAY30) + '** of JSON lines or **' + G.bytes(PARQ_DAY30) + '** of Parquet, and 395 days of Parquet are about **' + G.bytes(PARQ_DAY30 * 395) + '**. I name my assumptions: the peak factor, the event size and one copy of the data.',
        fu: [['Why ' + one(PEAKX) + ' and not 2?', 'Because the day has a rhythm: **' + one(RHY.busiest_share) + '%** of the events come in the hour that starts at ' + RHY.busiest_hour + ', and the busiest minute is **' + one(PEAKX) + '** times the average. A flat 2 would be wrong for an app that people open at breakfast. I measure the factor on our own data.'], ['What breaks first when it grows 50 times?', 'The consumers and the number of partitions, before the storage. At year 3 the busiest minute is **' + n(T3.peak_per_s) + '** events a second, and a year of Parquet is **' + G.bytes(T3.parquet_bytes_year) + '**.']],
        trap: 'Giving the average rate as the answer.',
        real: 'Describe a system that you sized, and how close you were.'
      }),

      B.qa({
        id: 'qa-peak', t: 2, tag: 'Sizing', secs: 75,
        q: 'Why not size the consumers for the average rate?',
        pts: ['The average hides the rhythm of the day', 'A consumer as fast as the average never catches up', 'Quote the recorded queue', 'Size for the peak, or agree a delay on purpose'],
        short: 'Because a day is not flat. On the Brewline day the average is **' + one(AVG.second) + '** events a second and the busiest minute is **' + one(MIN.per_second) + '**. I ran a consumer that handles exactly **' + C0.per_second + '** a second against that day. At ' + C0.at.slice(0, 5) + ' it had **' + n(C0.most_waiting) + '** events waiting, an event waited up to **' + G.dur(C0.longest_wait_s) + '**, and the queue was empty only at ' + C0.empty_from + '. A consumer that handles **' + C3.per_second + '** a second, the busiest minute, never had more than **' + n(C3.most_waiting) + '** events waiting. So I size for the peak, or I agree a freshness target that allows a delay at the peak and I size for what the target needs. It is a choice with a cost, and I say it aloud.',
        fu: [['What if the peak is rare?', 'A queue can hold a rare peak, and the consumer works it off afterwards. The question is how long an event may wait, and the answer is the freshness target.'], ['How do you handle a peak that is 10 times the average?', 'I scale the consumers with the load (documented in most platforms) and keep a spare for the first minutes, or I accept a delay for that case and say so.']],
        trap: 'Saying that the queue absorbs everything. It absorbs the peak only if the consumer is faster than the average afterwards.',
        real: 'Describe a pipeline that fell behind at a peak.'
      }),

      B.qa({
        id: 'qa-format', t: 1, tag: 'Storage', secs: 75,
        q: 'Which file format would you use for the lake, and why?',
        pts: ['Parquet for tables that people query', 'Avro for the stream, with the schema in the file', 'JSON lines are readable and large', 'Quote what you measured'],
        short: 'For tables that analysts query, Parquet with a modern codec. I wrote the same **' + n(C('formats').events) + '** app events in each format and counted the bytes: JSON lines **' + one(JSONL.per_event) + '** bytes an event, CSV **' + one(CSV.per_event) + '**, Avro with deflate **' + one(AVRO.per_event) + '**, Parquet with zstd **' + one(PQ.per_event) + '**. That is **' + one(JSONL.per_event / PQ.per_event) + '** times smaller than JSON lines, and a query reads only the columns that it needs. For the stream between systems I would use Avro, because a row format is cheap to write one record at a time and the schema travels with the data (documentation, not run here). One more finding: **' + one(COLID.share) + '%** of the Parquet bytes are the random `event_id`, so a smaller id type saves more than a better codec.',
        fu: [['Why not JSON everywhere?', 'It is the easiest to read and the largest. At year 3 a day is **' + G.bytes(T3.json_bytes_day) + '** of JSON lines against **' + G.bytes(T3.parquet_bytes_day) + '** of Parquet, and every query reads whole rows.'], ['When would you pick Avro for the lake?', 'When events arrive one at a time, many teams share one schema, and the readers mostly read whole records.']],
        trap: 'Naming a format without a number or a reader.',
        real: 'Describe a format change that you made, and what it saved.'
      }),

      B.recap({
        id: 'm1-recap', n: 1, badge: 'Sizer', color: '#7C2D12',
        pts: [
          'Six questions fix a design: **who reads it**, **how fresh**, **how right**, **how long kept**, **how big** and **what it may cost**. Write each answer as a number.',
          'Brewline today sends **' + n(T1.events_per_day) + '** events a day: **' + one(T1.avg_per_s) + '** a second on average, **' + one(MIN.per_second) + '** in the busiest minute (**' + one(PEAKX) + '** times the average) and **' + n(SEC.events) + '** in the busiest second.',
          'A consumer sized for the average had **' + n(C0.most_waiting) + '** events waiting and was empty only at ' + C0.empty_from + '. Size for the peak, or agree a delay on purpose.',
          'One event takes **' + one(JSONL.per_event) + '** bytes in JSON lines and **' + one(PQ.per_event) + '** in Parquet with zstd. **' + one(COLID.share) + '%** of the Parquet bytes are the random id.',
          'The ladder is arithmetic with named assumptions: year 3 is **' + X3 + '** times today and global is **' + XG + '** times year 3. At year 3 the busiest minute is **' + n(T3.peak_per_s) + '** events a second.'
        ],
        lines: [
          'I can ask the six questions and write each answer as a number.',
          'I can turn events a day into a rate that a design must survive.',
          'I can name the assumptions behind every size that I say.'
        ]
      })
    ]
  });
})();
