/* Mission 3: slowly changing dimensions. scd.sql and scd.py ran in DuckDB on the Brewline source tables. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var S = C('scd'), SC = G.file('scd.sql'), T1 = G.table('scd.type1'), T2 = G.table('scd.type2'), TB = G.table('scd.between'), TN = G.table('scd.nodates'), C10 = G.table('scd.customer10');
  var row = function (t, tier) { return t.rows.filter(function (r) { return r[0] === tier; })[0]; };
  var sumOrders = function (t) { return t.rows.reduce(function (a, r) { return a + r[2]; }, 0); };
  var extra = sumOrders(TB) - S.orders_total;
  G.expect(S.type1_rows === S.customers && S.type3_rows === S.customers && S.type2_rows === S.log_rows && S.type2_current === S.customers, 'type 1 and type 3 keep one row for each customer, and type 2 keeps one row for each logged version, with one current row for each customer');
  G.expect(S.type1_total === S.gross_total && S.type2_total === S.gross_total && S.asof_same, 'type 1 and type 2 add up to the true total, and the ASOF join gives the same answer as the range join');
  G.expect(S.between_total > S.gross_total && S.nodates_total > S.between_total && extra > 0 && sumOrders(T2) === S.orders_total, 'BETWEEN counts some orders twice, a join with no dates counts every version, and the half-open range counts each order once');
  G.expect(row(T1, 'gold')[1] > row(T2, 'gold')[1] && C10.rows.length === 3, 'the tier of today gives gold more than the tier on the day of the order, and customer 10 has three versions');
  G.expect(S.late_stale > 0 && S.late_fixed === 0, 'a late record leaves stale fact keys until they are corrected');
  G.expect(S.unstable_changed > 200 && S.stable_changed === 0 && S.unstable_total === S.type2_rows, 'keys from row_number() change when an older row arrives, and keys from the business key do not');
  G.expect(S.c17_before === 1 && S.c17_after === 2 && S.c17[1][3] === true, 'a change closes one row and adds one current row');
  var birthday = Math.round(1000000 * 999999 / 2 / Math.pow(2, 32));
  G.expect(birthday === 116, 'a million keys of 32 bits give about 116 pairs with the same key');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Slowly changing dimensions', short: 'History', blurb: 'Type 1, 2 and 3, the join with a date, late records and stable keys', minutes: 42,
    focus: ['ing'],
    goals: [
      'Choose between **type 1, 2 and 3** for an attribute that changes.',
      'Join a fact to a **type 2** dimension with the **date**, and an end that is **not included**.',
      'Fix the facts that point to the wrong version when a **late record** arrives.',
      'Build a **surrogate key** that does not change when the dimension is rebuilt.'
    ],
    say: 'A customer moves from bronze to silver to gold. The tier is a fact about the customer on a day, and a table with one row for each customer forgets the days. I built the customer dimension three ways in DuckDB, joined the 2,000 orders to each, and compared the totals with the true one.',
    scenes: [
      B.flow({
        id: 'm3-flow', t: 1, src: 'rec', title: 'How a dimension keeps history', g: 'scd', legend: true,
        steps: [
          { say: 'A customer can change tier. The report must show the tier **on the day of the order**. Press Next.', focus: ['log', 'dim'], cap: 'A tier changes.' },
          { say: 'Step 1. The **tier log** has **' + n(S.log_rows) + '** rows for **' + n(S.customers) + '** customers: every change, with its date.', on: ['e1'], focus: ['log', 'dim'], cap: 'The log.' },
          { say: 'Step 2. A **type 2** dimension keeps one row for each version: **' + n(S.type2_rows) + '** rows, **' + n(S.type2_current) + '** of them current. A row is valid **from** a day, and **up to, not including**, the day of the next version.', on: ['e2'], focus: ['dim', 'fct'], tags: ['tg_valid'], cap: 'One row for each version.' },
          { say: 'Step 3. An order finds the version that was valid **on its day**. Each order meets one version, so the tiers add up to the true total, **' + n(S.gross_total) + '** cents.', on: ['e3'], focus: ['fct', 'rep'], tags: ['tg_key'], cap: 'The tier at the time.' },
          { say: 'Step 4. A record can arrive **late**, with a date in the past. The facts that were loaded already point to a version that is no longer the right one: **' + n(S.late_stale) + '** rows in the recording, until their keys were corrected.', on: ['e4'], focus: ['late', 'dim'], cap: 'The past changes.' }
        ]
      }),

      B.term({
        id: 'm3-term', t: 1, src: 'rec', title: 'One customer dimension, four joins, run on Brewline',
        say: 'I ran `scd.py`. It builds the dimension as type 1, 2 and 3, then joins the same 2,000 orders to it in four ways, and checks each total against the true one.',
        lines: function () { return G.plain(X('scd.run')); },
        after: 'The tier log has **' + n(S.log_rows) + '** rows for **' + n(S.customers) + '** customers, so type 2 has **' + n(S.type2_rows) + '** rows. Gold is worth **' + n(row(T1, 'gold')[1]) + '** cents with the tier of today and **' + n(row(T2, 'gold')[1]) + '** with the tier on the day of the order. `BETWEEN` adds up to **' + n(S.between_total) + '** and a join with no date to **' + n(S.nodates_total) + '**, and the true total is **' + n(S.gross_total) + '**.',
        afterKind: 'warn',
        doneSay: 'Same orders, four totals. One is right.'
      }),

      B.code({
        id: 'm3-code', t: 1, src: 'rec', title: 'scd.sql: three dimensions, and the join', file: 'scd.sql', lang: 'sql', code: SC,
        steps: [
          { say: 'One file with a block for each way to build the dimension, and the queries that read it. Press Next.', lines: null },
          { say: '**Type 1**: one row for each customer, with the tier that the customer has **now**. A change overwrites the value, so the past is gone.', lines: G.span(SC, /^-- name: dim_customer_1/, /FROM customers;$/) },
          { say: '**Type 2**: one row for each version. `lead()` looks at the next change of the same customer. Its date is where this version **stops**, and a version with no next change runs to `9999-12-31`. The key is made from the business key and the start date.', lines: G.span(SC, /^-- name: dim_customer_2/, /^WINDOW w AS/) },
          { say: '**Type 3**: one row for each customer, with the tier now and the tier **before**. It keeps one step of history and no more.', lines: G.span(SC, /^-- name: dim_customer_3/, /WHERE rn = 1;$/) },
          { say: 'The join to a type 2 dimension has **two conditions** on the date: on or after `valid_from`, and **before** `valid_to`. A day on which a version ends belongs to the next version.', lines: G.span(SC, /^-- name: by_tier_2$/, /o\.order_date < d\.valid_to$/) },
          { say: 'A change arrives. Two statements: **close** the current row by giving it an end, then **insert** the new version, valid from that day.', lines: G.span(SC, /^-- name: close_and_insert/, /^VALUES \(left\(md5/) },
          { say: 'A key that is a **row number** depends on the order of all the rows. When an older row arrives, the numbers after it move, and the facts keep the old numbers.', lines: G.span(SC, /^-- name: key_build_unstable/, /FROM dim_customer_2;$/) }
        ],
        note: 'The `order_days` table has one row for each order and its day in the time zone of the store. Mission 4 shows why the day must be the local one.'
      }),

      B.widget({ id: 'm3-lab', kind: 'scdlab', t: 1, src: 'rec', title: 'Lab: four joins to a customer dimension' }),

      B.cmp({
        id: 'm3-cmp', t: 1, src: 'docs', title: 'Type 1, type 2 and type 3, side by side',
        say: 'The type decides what a report can still see after a change. Press Next.',
        cols: ['Type', 'What the table keeps', 'History', 'The cost'],
        hl: 2,
        rows: [
          ['Type 1: overwrite', 'One row for each customer, with the value now', 'None', 'An old order shows the value of today'],
          ['Type 2: a row for each version', 'A row for each version, with valid from and valid to', 'All of it', 'More rows, and a join with a date'],
          ['Type 3: a column for the previous value', 'One row for each customer, with the value now and the one before', 'One step', 'The older values are lost']
        ],
        steps: [
          { upto: 1, say: 'Type 1 is the simplest, and right for a **correction**. Used for a tier, it gave gold **' + n(row(T1, 'gold')[1]) + '** cents in the recording, because every order took the tier of today.' },
          { upto: 2, say: 'Type 2 answers "what was true **then**". It had **' + n(S.type2_rows) + '** rows for **' + n(S.customers) + '** customers. Customer **10** went from bronze to silver to gold and has three rows.' },
          { upto: 3, say: 'Type 3 keeps **one** step. The type 3 row of customer 10 says gold, with previous tier silver. The bronze period is gone.' }
        ]
      }),

      B.bug({
        id: 'm3-bug', t: 1, src: 'rec', q: 'A report shows revenue by the tier of the customer on the day of the order. The orders add up to more than the order system has. Click the line that makes some orders count twice.',
        file: 'revenue_by_tier.sql', lang: 'sql',
        code: 'SELECT coalesce(d.tier, \'unknown\') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\n                          AND o.order_date BETWEEN d.valid_from AND d.valid_to\nGROUP BY 1 ORDER BY 1;\n',
        bad: [4],
        hint: 'What happens on the day when a version ends and the next one starts?',
        why: 'The `valid_to` of a version is the `valid_from` of the next, and `BETWEEN` **includes both ends**. An order on that day matches both versions. The report counted **' + n(sumOrders(TB)) + '** orders for **' + n(S.orders_total) + '** orders, and the total was **' + n(S.between_total) + '** instead of **' + n(S.gross_total) + '**. Use `>= valid_from` and `< valid_to`.',
        fix: 'SELECT coalesce(d.tier, \'unknown\') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\n                          AND o.order_date >= d.valid_from AND o.order_date < d.valid_to\nGROUP BY 1 ORDER BY 1;\n',
        cheer: 'The end of a range is not part of it.'
      }),

      B.bug({
        id: 'm3-bug2', t: 1, src: 'rec', q: 'The gold row of the tier report shows 200 orders. The customers that were gold when they ordered placed far fewer. Click the line that matches every version of a customer.',
        file: 'revenue_by_tier.sql', lang: 'sql',
        code: 'SELECT coalesce(d.tier, \'unknown\') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\nGROUP BY 1 ORDER BY 1;\n',
        bad: [3],
        hint: 'How many rows does a customer with three versions have in the dimension?',
        why: 'With only the customer in the condition, an order meets **every** version of its customer: three rows for a customer with three versions. Gold showed **' + n(row(TN, 'gold')[2]) + '** orders where the right number is **' + n(row(T2, 'gold')[2]) + '**, and the total was **' + n(S.nodates_total) + '** instead of **' + n(S.gross_total) + '**. A join to a type 2 dimension needs the date in the condition.',
        fix: 'SELECT coalesce(d.tier, \'unknown\') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\n                          AND o.order_date >= d.valid_from AND o.order_date < d.valid_to\nGROUP BY 1 ORDER BY 1;\n',
        cheer: 'A type 2 join always has a date.'
      }),

      B.bug({
        id: 'm3-bug3', t: 3, src: 'rec', q: 'A job rebuilds the customer dimension every night and numbers the rows for the key. Last night an older change arrived for one customer, and the facts now show the wrong customers. Click the line that makes the key unstable.',
        file: 'build_dim_customer.sql', lang: 'sql',
        code: 'CREATE TABLE dim_customer AS\nSELECT row_number() OVER (ORDER BY customer_id, valid_from) AS customer_key,\n       customer_id, tier, valid_from, valid_to\nFROM customer_versions;\n',
        bad: [2],
        hint: 'What happens to the number of every row after a new row is inserted before them?',
        why: 'A `row_number()` depends on **all the rows before it**. One older row for customer 3 moved **' + n(S.unstable_changed) + ' of ' + n(S.unstable_total) + '** keys in the recording, and the fact rows still held the old numbers. A key made from the business key and the start date changed **' + n(S.stable_changed) + '** of them.',
        fix: 'CREATE TABLE dim_customer AS\nSELECT left(md5(customer_id || \'|\' || valid_from), 8) AS customer_key,\n       customer_id, tier, valid_from, valid_to\nFROM customer_versions;\n',
        cheer: 'A key that others store must not move.'
      }),

      B.quiz({
        id: 'm3-q1', t: 1,
        q: 'A customer moved from silver to gold on 1 March. A report by tier reads a **type 1** dimension. Which tier does an order from February get?',
        opts: [
          { t: 'Gold, the tier of today', fb: '' },
          { t: 'Silver, the tier at the time', fb: 'Type 1 has no memory of silver. It overwrote it.' },
          { t: 'Both, in two rows', fb: 'That needs two rows for the customer. Type 1 has one.' },
          { t: 'None, the join fails', fb: 'The join runs and returns the tier that is in the table.' }
        ],
        ok: 0, why: 'Type 1 keeps the value of today. In the recording gold showed **' + n(row(T1, 'gold')[1]) + '** cents, and the tier on the day of the order gave **' + n(row(T2, 'gold')[1]) + '**.'
      }),

      B.quiz({
        id: 'm3-q2', t: 1,
        q: 'Which condition picks the version of the customer that was valid on the day of the order?',
        opts: [
          { t: '`o.order_date >= d.valid_from AND o.order_date < d.valid_to`', fb: '' },
          { t: '`o.order_date BETWEEN d.valid_from AND d.valid_to`', fb: 'The end is included, so the day of a change matches two versions.' },
          { t: '`d.is_current`', fb: 'That is always the newest version, which is what type 1 gives.' },
          { t: '`d.customer_id = o.customer_id`', fb: 'That matches every version of the customer.' }
        ],
        ok: 0, why: 'Open at the end, the ranges of one customer do not overlap and leave no gap. In the recording this gave **' + n(sumOrders(T2)) + '** orders for **' + n(S.orders_total) + '** orders.'
      }),

      B.quiz({
        id: 'm3-q3', t: 1,
        q: 'A customer has three versions in a type 2 dimension. How many rows does the customer have in a type 3 dimension?',
        opts: [
          { t: 'One, with the tier now and the tier before', fb: '' },
          { t: 'Three, the same as type 2', fb: 'That is type 2.' },
          { t: 'Two, the first and the last', fb: 'Type 3 does not keep the first version.' },
          { t: 'None, type 3 keeps only a count', fb: 'Type 3 keeps values, not counts.' }
        ],
        ok: 0, why: 'Customer 10 has **' + C10.rows.length + '** rows in type 2, and one row in type 3: ' + S.type3_gold + '. The first tier, bronze, is lost.'
      }),

      B.order({
        id: 'm3-ord', t: 1, q: 'A change arrives for a customer in a type 2 dimension. Put the steps in order.',
        items: ['Read the change, with the day it took effect', 'Skip it when the current row already has this tier', 'Close the current row: give it an end on that day', 'Insert a new row that starts on that day and has no end', 'Check that each customer has exactly one current row'],
        why: 'Skipping a change that is already there makes a second load of the same file change nothing. Closing before inserting keeps the ranges from overlapping. In the recording customer 17 had **' + S.c17_before + '** row and **' + S.c17_after + '** after the change of 1 April: the old row ends on that day and the new one starts on it.'
      }),

      B.decide({
        id: 'm3-dec', t: 2, src: 'docs', title: 'Decision: which columns of the customer keep history?',
        scenario: 'The customer has a name, an e-mail, a city and a tier. Marketing reports revenue by the tier at the time of the order. Support wants the e-mail that works today. Names are corrected now and then.',
        opts: [
          { t: 'Type 2 for the tier. Type 1 for the name and the e-mail', d: 'History for the column that a report needs, and an overwrite for the ones where only today matters.', lose: 'You decide for each column, and you write the decision down, so that the next person does not make a version for every typo.' },
          { t: 'Type 2 for every column', d: 'Nothing is ever lost, and no choice has to be made.', lose: 'Every correction of a name makes a version. The dimension grows, and every report has to pick a version for columns that nobody reports by.' },
          { t: 'Type 1 for every column', d: 'One row for each customer, and the simplest join.', lose: 'Gold showed ' + n(row(T1, 'gold')[1]) + ' cents in the recording, and the tier on the day of the order gave ' + n(row(T2, 'gold')[1]) + '.' }
        ],
        pick: 0,
        why: 'The deciding fact is **which question needs the past**. Revenue by the tier at the time of the order does, so the tier gets a version. The name and the e-mail answer "who is this now", so they are overwritten. The numbers come from the recording. The rule of thumb is a design judgement from documentation.',
        when: 'When an auditor needs the old name or address, for example in a regulated business, keep versions of those columns too. Or keep the change log of the source.'
      }),

      B.incident({
        id: 'm3-inc', t: 1, src: 'rec', title: 'Incident: the revenue by tier report counts orders that do not exist', time: '10:20',
        alert: '**The revenue by tier report shows ' + n(sumOrders(TB)) + ' orders and $' + n(Math.round(S.between_total / 100)) + '. The order system has ' + n(S.orders_total) + ' orders and $' + n(Math.round(S.gross_total / 100)) + '.** The report joins the orders to the customer dimension with the date of the order. Nobody changed the query this week. Only the bronze row is off.',
        clues: ['The join uses BETWEEN on the validity dates', 'The extra orders are on the days when a tier changed', 'Only the tier that customers leave is too high'],
        opts: [
          { t: 'Use `>= valid_from` and `< valid_to`, and add a test that each order matches exactly one version', fb: '' },
          { t: 'Remove duplicate rows with `DISTINCT`', fb: 'Two rows of the same order may differ in the tier, so `DISTINCT` keeps both.' },
          { t: 'Subtract ' + extra + ' orders from the bronze row', fb: 'The number changes when a new day has a change, so a fixed number is wrong again tomorrow.' },
          { t: 'Make `valid_to` one day earlier in the dimension', fb: 'It leaves a gap of one day, and an order on that day matches no version.' }
        ],
        best: 0,
        why: 'On the day of a change the old version ends and the new one starts. `BETWEEN` includes both ends, so the order matched both. The recording shows **' + n(sumOrders(TB)) + '** orders for **' + n(S.orders_total) + '**, and the extra **' + n(extra) + '** are all in the tier that customers leave.',
        checks: [
          ['Compare with the source', n(sumOrders(TB)) + ' orders against ' + n(S.orders_total) + '.'],
          ['Find the orders that matched twice', '`GROUP BY order_id HAVING count(*) > 1`: ' + extra + ' orders.'],
          ['Look at the dates', 'The end of one version is the start of the next.'],
          ['Fix and prevent', 'A half-open range, and a test that counts the matches of each order.']
        ],
        tell: 'The report used `BETWEEN` on the validity dates, so an order on the day of a change matched two versions and was counted twice. I changed the condition to `>= valid_from AND < valid_to`, and I added a test that fails when an order matches more or less than one version.',
        prevent: ['Make the end of a range **not included**', 'Test that each fact row matches **exactly one** version', '**Count the rows** of the join against the fact table']
      }),

      B.qa({
        id: 'qa-scd', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is a slowly changing dimension? Explain type 1, 2 and 3.',
        pts: ['An attribute that changes over time', 'Type 1 overwrites', 'Type 2 adds a row for each version', 'Type 3 adds a column for the previous value'],
        short: 'A **slowly changing dimension** is a dimension whose attributes change now and then, such as the tier of a customer. **Type 1** overwrites the value, so the past is lost and every old order gets the tier of today. **Type 2** adds a **row for each version**, with the day it became valid and the day it stopped. **Type 3** adds a column for the **previous** value and keeps one step. In my run the tier log had **' + n(S.log_rows) + '** rows for **' + n(S.customers) + '** customers. With type 1, gold showed **' + n(row(T1, 'gold')[1]) + '** cents, and with type 2, which uses the tier on the day of the order, it showed **' + n(row(T2, 'gold')[1]) + '**. I use type 2 for what a report must see as it was, and type 1 for corrections and for columns that nobody reports by.',
        fu: [['Why not type 2 for every column?', 'Every change makes a row, and the fix of a typo is not history. The dimension grows and every report has to pick a version.'], ['What is type 6?', 'A mix of types 1, 2 and 3: each version row also carries the current value. I use it only when one report needs both views.']],
        trap: 'Type 2 for every column.',
        real: 'Describe a dimension where history mattered.'
      }),

      B.qa({
        id: 'qa-scd-join', t: 1, tag: 'Modeling', secs: 60,
        q: 'How do you join a fact table to a type 2 dimension?',
        pts: ['Match the business key', 'Match the date to the validity range', 'The end of the range is not included', 'Check one match for each fact row'],
        short: 'I join on the **business key** and on the **date**: the day of the fact must be on or after `valid_from` and **before** `valid_to`. The range is open at the end, so the day on which a version ends belongs to the next version. In my run this gave one version for each of **' + n(S.orders_total) + '** orders, and the tiers added up to **' + n(S.gross_total) + '** cents, the true total. `BETWEEN` includes both ends, so **' + n(extra) + '** orders on the day of a change matched two versions, and the total was **' + n(S.between_total) + '**. A join with no date matched every version: **' + n(S.nodates_total) + '**. For a large fact I store the **key of the version** when I load it, so the report needs no date condition. I test that every fact row has exactly one match.',
        fu: [['What does an ASOF join do?', 'It picks the latest dimension row at or before the date of the fact. It needs no end date, and in my run it gave the same result as the range join.'], ['What about a customer with no row?', 'A left join and a stand-in row for the unknown. **' + n(row(T2, 'unknown')[2]) + '** guest orders showed as unknown.']],
        trap: 'BETWEEN on the validity dates.',
        real: 'Describe a join to a dimension with history.'
      }),

      B.qa({
        id: 'qa-late', t: 3, tag: 'Modeling', secs: 75,
        q: 'A dimension row arrives late, after the facts that depend on it. What do you do?',
        pts: ['Facts point to an older version', 'Find them by date', 'Correct their keys and the end of the row before', 'Check again', 'Count how often it happens'],
        short: 'A late row means the facts that I already loaded point to the **wrong version**. In my run the gold change of 1 March was missing when the facts were loaded, and after it arrived **' + n(S.late_stale) + '** fact rows pointed to a version that was no longer right. I find them by joining each fact to the dimension on its date and comparing the keys, correct the keys with one `UPDATE`, and check again: **' + n(S.late_fixed) + '** rows were wrong afterwards. The row before the late one also gets a new `valid_to`. If a fact arrives **before** its dimension row, I insert a placeholder row for the key and fill it when the real row comes. I count both cases and alert when the count grows, because a source that is late every day needs a fix at the source.',
        fu: [['What is an inferred member?', 'A placeholder dimension row, made when a fact arrives before its dimension row. You mark it, and a later load fills it in.'], ['Can you avoid the correction?', 'Wait for the dimension before you load the facts, when the delay is short. Otherwise you load now and correct later.']],
        trap: 'Leaving the old keys in the facts.',
        real: 'Describe data that arrived late.'
      }),

      B.qa({
        id: 'qa-keys', t: 3, tag: 'Modeling', secs: 60,
        q: 'How do you generate the surrogate key of a type 2 dimension?',
        pts: ['A fact stores the key, so it must not change', 'A row number moves when rows are added', 'A hash of the business key and the start date is stable', 'Or a sequence that you store'],
        short: 'The key must **never change** after a fact table points to it. A key numbered with `row_number()` depends on the **order of all the rows**, so when an older row arrives, the numbers after it move. In my run **' + n(S.unstable_changed) + ' of ' + n(S.unstable_total) + '** keys changed after one older row for customer 3, and the facts pointed to the wrong versions. A key made from the **business key and the start date**, here the first 8 characters of `md5(customer_id || valid_from)`, changed **' + n(S.stable_changed) + '**. A hash needs enough length: 8 hex characters are 32 bits, and a million rows give about **' + n(birthday) + '** pairs with the same key, so at that size I use the whole hash. The other choice is a **sequence that I store**, and only add to.',
        fu: [['Why not use the business key and the date in the fact table?', 'A wide key makes every fact row larger and every join slower. One short key is smaller and gives one column to join on.'], ['Does every warehouse have a sequence?', 'Not every one. PostgreSQL and Snowflake do. A sequence can leave gaps, and that is fine for a key.']],
        trap: 'A key from row_number().',
        real: 'Describe a key that changed.'
      }),

      B.recap({
        id: 'm3-recap', n: 3, badge: 'History Keeper', color: '#A3E635',
        pts: [
          '**Type 1** overwrites. Every old order gets the tier of today: gold showed **' + n(row(T1, 'gold')[1]) + '** cents, and the tier at the time of the order gives **' + n(row(T2, 'gold')[1]) + '**.',
          '**Type 2** keeps a row for each version: **' + n(S.type2_rows) + '** rows for **' + n(S.customers) + '** customers, **' + n(S.type2_current) + '** current. The start is included and the end is **not**.',
          'Join on the key **and** the date. `BETWEEN` counted **' + n(extra) + '** orders twice (**' + n(S.between_total) + '**), and no date counted every version (**' + n(S.nodates_total) + '**). The true total is **' + n(S.gross_total) + '**.',
          'A **late** record leaves facts on the wrong version: **' + n(S.late_stale) + '** rows, until their keys were corrected.',
          'Build keys from the **business key and the start date**: **' + n(S.stable_changed) + '** of ' + n(S.unstable_total) + ' keys changed, against **' + n(S.unstable_changed) + '** with `row_number()`.'
        ],
        lines: [
          'I keep history for the columns that a report needs.',
          'I join on the key and the date, and the end is not included.',
          'I build keys that never change.'
        ]
      })
    ]
  });
})();
