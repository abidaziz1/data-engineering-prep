/* Mission 5: other modeling styles, and tests of a model. styles.sql, styles.py, tests.sql and tests.py ran in DuckDB on the Brewline source tables. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var S = C('styles'), T = C('tests'), GR = C('grain'), ST = C('star');
  var SQ = G.file('styles.sql'), SP = G.file('styles.py'), TQ = G.file('tests.sql'), TP = G.file('tests.py'), CASES = G.table('tests.cases'), VAULT = G.table('styles.vault');
  var usd = function (c) { return '$' + n(Math.floor(c / 100)) + '.' + ('0' + (c % 100)).slice(-2); };
  var lostPct = Math.round(100 * (T.left - T.inner) / T.left);
  var caseText = function (k) { return CASES.rows.filter(function (r) { return r[0].indexOf(k) === 0; })[0][1]; };
  var orphanRows = +(/orphan_product \((\d+) bad rows\)/.exec(caseText('the gift card')) || [])[1];
  var failN = function (k) { return +(/^(\d+) of/.exec(caseText(k)) || [])[1]; };
  G.expect(S.hub_customer === 200 && S.hub_order === 2000 && S.link < S.hub_order && S.sat_tier === 264 && S.sat_order === 2000, 'the hubs hold each business key once, the link holds the orders that have a customer, and the satellites hold the tier log and the orders');
  G.expect(S.sat_after === S.sat_before + 1 && S.sat_untouched && S.same_answer && S.vault_joins > S.star_joins && S.vault_tables > S.star_tables, 'a change adds a satellite row and touches no old row, and the vault gives the star answer with more tables and joins');
  G.expect(S.obt_rows === ST.fact_rows && S.obt_cols > S.fact_cols && S.region_text_obt === S.obt_rows && S.region_text_dim === 12 && S.rename_obt > 100 * S.rename_dim / 4 && S.name_obt > S.name_dim, 'the big table repeats the text of the region in every row, and a rename changes many more rows than in the star');
  G.expect(T.tests === 12 && /all 12 tests pass/.test(caseText('the model as built')) && T.inner < T.source && T.left === T.source && T.double_rows === 250 && T.lost_rows === 20, 'the model passes all 12 tests, each break is caught, and an inner join to a dimension with a missing row loses revenue');
  G.expect(failN('double load') === 3 && failN('the gift card') === 1 && failN('the store key') === 2 && failN('a second current') === 3 && failN('the load stops') === 2 && orphanRows > 0, 'each of the five breaks fails the number of tests that the course says');
  G.expect(T.no_pk_rows === 2 && T.no_pk_found === 1 && /violates primary key constraint/.test(T.pk_message) && GR.lines_repeat_order === 1500, 'DuckDB stops a duplicate key when a primary key exists, a grain test finds it when there is none, and order_id repeats in 1500 orders');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Other styles, and testing a model', short: 'Styles and tests', blurb: 'A star, a Data Vault and one big table on one question, and twelve tests on five breaks', minutes: 44,
    focus: ['mon'],
    goals: [
      'Compare a **star**, a **Data Vault** and **one big table** on the same question and the same change.',
      'Write a **test** as a query that returns the **bad rows**, and say what each test protects.',
      'Break a model on purpose, and see **which test** catches which break.',
      'Say what a **primary key** does and does not do in a warehouse.'
    ],
    say: 'The star is one way to model data. I built a Data Vault and one big table from the same Brewline tables, asked each the same question, and changed the same value in each. Then I broke the star five ways and ran twelve tests on it, to see which test catches which break.',
    scenes: [
      B.flow({
        id: 'm5-flow', t: 1, src: 'rec', title: 'How a Data Vault splits the data', g: 'vault', legend: true,
        steps: [
          { say: 'A **Data Vault** splits each table in three kinds of table. The Brewline customers and orders went through it. Press Next.', focus: ['ho', 'hc'], cap: 'Hubs, links, satellites.' },
          { say: 'Step 1. A **hub** holds a business key **once**: **' + n(S.hub_order) + '** orders and **' + n(S.hub_customer) + '** customers. A **link** holds a relationship between hubs: **' + n(S.link) + '** orders that have a customer. The **' + n(S.hub_order - S.link) + '** guest orders have no link.', on: ['e1', 'e2'], focus: ['ho', 'lk', 'hc'], cap: 'The keys and what joins them.' },
          { say: 'Step 2. A **satellite** holds the descriptions, with a load time. The order satellite has **' + n(S.sat_order) + '** rows, and the tier satellite **' + n(S.sat_tier) + '**, one row for each tier that a customer had.', on: ['e3', 'e4'], focus: ['so', 'sc'], cap: 'Descriptions with a time.' },
          { say: 'Step 3. **Nothing is updated.** Customer 7 gets a new tier, and the tier satellite grows from **' + n(S.sat_before) + '** to **' + n(S.sat_after) + '** rows. The old rows are untouched: **' + (S.sat_untouched ? 'true' : 'false') + '**.', on: ['e5'], focus: ['sc', 'hc'], tags: ['tg_nu'], cap: 'A change is a new row.' },
          { say: 'Step 4. The cost is **joins**. The same question reads **' + S.vault_tables + '** tables with **' + S.vault_joins + '** joins in the vault, and **' + S.star_tables + '** tables with **' + S.star_joins + '** join in the star. The answer is the same.', focus: ['ho', 'lk', 'hc', 'so', 'sc'], tags: ['tg_jn'], cap: 'More tables to read.' }
        ]
      }),

      B.term({
        id: 'm5-term-styles', t: 1, src: 'rec', title: 'A star, a vault and one big table, run on Brewline',
        say: 'I ran `styles.py`. It builds the vault from the same source tables, asks the vault and the star the same question, builds one big table from the star, and changes a value in each.',
        lines: function () { return G.plain(X('styles.run')); },
        after: 'The vault gave the tiers of the star: **' + VAULT.rows.map(function (r) { return r[0] + ' ' + n(r[1]); }).join('**, **') + '**. It read **' + S.vault_tables + '** tables with **' + S.vault_joins + '** joins. The big table has **' + n(S.obt_rows) + '** rows and **' + S.obt_cols + '** columns, and renaming the region changed **' + S.rename_dim + '** rows in the star and **' + n(S.rename_obt) + '** in the big table.',
        afterKind: 'tip',
        doneSay: 'Same data, three shapes, three costs.'
      }),

      B.code({
        id: 'm5-code-styles', t: 1, src: 'rec', title: 'styles.sql: hubs, a link, satellites and one big table', file: 'styles.sql', lang: 'sql', code: SQ,
        steps: [
          { say: 'One file with the vault, the same question asked twice, and the big table. Press Next.', lines: null },
          { say: 'The **hubs**. Each one has a hash of the business key, the key itself, a load time and the source of the row. A key appears **once**.', lines: G.span(SQ, /^-- name: hub_customer/, /^FROM orders;$/) },
          { say: 'The **link** holds one row for each order and customer pair, with a hash of the pair. Guest orders have no customer, so the `WHERE` leaves them out.', lines: G.span(SQ, /^-- name: link_order_customer/, /WHERE customer_id IS NOT NULL;$/) },
          { say: 'The **satellites** hold the descriptions. The tier satellite is the tier log, one row for each change, and a `hash_diff` to tell whether a change is new. A new tier is one more row.', lines: G.span(SQ, /^-- name: sat_customer_tier/, /JOIN stores s USING \(store_id\);$/) },
          { say: 'The question in the **vault**: revenue by the tier on the day of the order. Four tables and three joins, and an `ASOF` join for the version of the tier.', lines: G.span(SQ, /^-- name: vault_by_tier/, /^GROUP BY 1 ORDER BY 1;$/) },
          { say: 'The same question in the **star**: two tables and one join. It uses the type 2 dimension of mission 3.', lines: G.span(SQ, /^-- name: star_by_tier/, /^GROUP BY 1 ORDER BY 1;$/) },
          { say: '**One big table**: the fact and every dimension joined once, so that a query needs no join at all.', lines: G.span(SQ, /^-- name: obt_sales/, /JOIN dim_customer c USING \(customer_key\);$/) }
        ],
        note: 'The hash of a key here is `md5`, to keep the example short. A real vault chooses the hash and its length with care.'
      }),

      B.code({
        id: 'm5-code-styles-py', t: 2, src: 'rec', title: 'styles.py: the same question, the same change', file: 'styles.py', lang: 'python', code: SP,
        steps: [
          { say: 'The Python file runs the question on each style, and then makes the same change in each. Press Next.', lines: null },
          { say: 'Build the vault, then add **one tier** for customer 7 and compare the table before and after. Every old row must still be there.', lines: G.span(SP, /^for name in \('hub_customer'/, /^con.execute\("DELETE FROM sat_customer_tier/) },
          { say: 'The question goes to both and the answers are compared. A regular expression counts the tables and the joins in the text of each query.', lines: G.span(SP, /^v = con.execute\(st\['vault_by_tier'\]\)/, /^print\('the question reads/) },
          { say: 'The **changes**: rename a region and correct a customer name, in the star dimensions and in the big table. The number of changed rows is printed for each.', lines: G.span(SP, /^n_dim = con.execute/, /^print\('the name of customer 7 is corrected/) }
        ]
      }),

      B.cmp({
        id: 'm5-cmp', t: 1, src: 'docs', title: 'Four modeling styles, side by side',
        say: 'No style wins everywhere. Each one is cheap in one place and costly in another. Press Next.',
        cols: ['Style', 'Built for', 'A change is', 'Reading it is', 'The weak spot'],
        hl: 3,
        rows: [
          ['Star schema', 'Reports, BI tools, one question with few joins', 'An update of a row, or a new version', 'Few joins', 'Needs a clear grain, and rework when a source changes a lot'],
          ['Data Vault', 'Many sources, full history, audit', 'A new row, old rows untouched', 'Many joins', 'Hard to read, so a star is built on top'],
          ['One big table', 'A single dashboard, a fast scan', 'A rewrite of every row that holds the value', 'No joins', 'Repeats every description in every row'],
          ['Normalized (3NF)', 'The source system, many small writes', 'One row', 'Many joins', 'Slow for reports that join a dozen tables']
        ],
        steps: [
          { upto: 1, say: 'The **star** is the default for reports. In the recording the tier question read **' + S.star_tables + '** tables with **' + S.star_joins + '** join.' },
          { upto: 2, say: 'The **vault** is built to load fast and to remember. The same question read **' + S.vault_tables + '** tables with **' + S.vault_joins + '** joins, and gave the same answer.' },
          { upto: 3, say: '**One big table** reads fast and changes slowly: a rename touched **' + n(S.rename_obt) + '** rows, where the star touched **' + S.rename_dim + '**.' },
          { upto: 4, say: 'A **normalized** model is what the source system keeps. It avoids repeating anything, and a report pays for that with joins.' }
        ]
      }),

      B.quiz({
        id: 'm5-q1', t: 1,
        q: 'The region Central is renamed Midwest. How many rows change in the store dimension of the star, and in one big table?',
        opts: [
          { t: S.rename_dim + ' rows in the dimension, and ' + n(S.rename_obt) + ' rows in the big table', fb: '' },
          { t: n(S.rename_obt) + ' rows in both', fb: 'The dimension keeps each store once.' },
          { t: S.rename_dim + ' rows in both', fb: 'The big table repeats the region in every row of its fact.' },
          { t: 'One row in each', fb: 'Four stores are in the Central region, so four dimension rows change.' }
        ],
        ok: 0, why: 'A star keeps a description **once**. The big table repeats it in every row: the text of the region was stored **' + n(S.region_text_obt) + '** times, against **' + S.region_text_dim + '** in the dimension.'
      }),

      B.quiz({
        id: 'm5-q2', t: 1,
        q: 'What does a **hub** hold in a Data Vault?',
        opts: [
          { t: 'A business key, once', fb: '' },
          { t: 'The descriptions of the key, with a load time', fb: 'That is a satellite.' },
          { t: 'The relationship between two keys', fb: 'That is a link.' },
          { t: 'The totals of a fact', fb: 'A vault keeps no totals. A report adds them up.' }
        ],
        ok: 0, why: 'The recording had **' + n(S.hub_order) + '** orders and **' + n(S.hub_customer) + '** customers in two hubs. Each key is there once, and the rest is in links and satellites.'
      }),

      B.flow({
        id: 'm5-flow-tests', t: 1, src: 'rec', title: 'How tests guard a model', g: 'tests', legend: true,
        steps: [
          { say: 'A model is not published after a load until it passes **tests**. A test is a **query that returns the bad rows**. Press Next.', focus: ['ld', 'ts'], cap: 'Load, then test.' },
          { say: 'Step 1. The load builds the fact and the dimensions. In the recording **' + T.tests + '** tests ran on them: the grain, the keys, the dimensions and the totals.', on: ['e1'], focus: ['ld', 'ts'], cap: 'Twelve tests.' },
          { say: 'Step 2. Some tests compare with the **source**: the number of rows, **' + n(ST.fact_rows) + '**, and the sum of the amounts, **' + n(T.source) + '** cents.', on: ['e2'], focus: ['sr', 'ts'], cap: 'The totals of the source.' },
          { say: 'Step 3. **No rows is a pass.** The model as built had **0** bad rows in all **' + T.tests + '** tests, and it was published.', on: ['e3'], focus: ['ts', 'pb'], tags: ['tg_zero'], cap: 'A pass is empty.' },
          { say: 'Step 4. A failed test **stops the publish**. The double load failed **' + failN('double load') + '** tests, with **' + n(T.double_rows) + '** bad rows in the grain test. People kept reading the last good model.', on: ['e4'], focus: ['ts', 'st'], tags: ['tg_stop'], cap: 'A failure blocks.' }
        ]
      }),

      B.term({
        id: 'm5-term-tests', t: 1, src: 'rec', title: 'Twelve tests, five breaks, run on Brewline',
        say: 'I ran `tests.py`. It runs the twelve tests on the model as built, then breaks the model five ways, one at a time, and runs the twelve tests again.',
        lines: function () { return G.plain(X('tests.run')); },
        after: 'The model as built passed all **' + T.tests + '** tests. Each break was caught by at least one test. The deleted product gave **' + n(orphanRows) + '** orphan rows, and an inner join to that dimension showed **' + n(T.inner) + '** cents where the source has **' + n(T.source) + '**. Without a primary key the table held **' + T.no_pk_rows + '** equal rows, and only the grain test found them.',
        afterKind: 'warn',
        doneSay: 'A break that nobody tests for is a break that nobody sees.'
      }),

      B.code({
        id: 'm5-code-tests', t: 1, src: 'rec', title: 'tests.sql: queries that return the bad rows', file: 'tests.sql', lang: 'sql', code: TQ,
        steps: [
          { say: 'Twelve queries and two reports. Each test returns rows when something is wrong. Press Next.', lines: null },
          { say: 'The **grain** test: group by the grain and keep the groups with more than one row. The **key** tests: no key is empty, and every key finds a row in its dimension.', lines: G.span(TQ, /^-- name: grain/, /WHERE d.date_key IS NULL;$/) },
          { say: 'The **totals** tests compare the fact with the **source**: the number of rows, and the sum of the gross amount. A test that compares a table with itself would never fail.', lines: G.span(TQ, /^-- name: reconcile_rows/, /^WHERE \(SELECT sum\(gross_cents\) FROM fact_sales\)/) },
          { say: 'A rule of the data: **gross minus discount equals net** on every row.', lines: G.span(TQ, /^-- name: net_adds_up/, /WHERE gross_cents - discount_cents <> net_cents;$/) },
          { say: 'Three tests for the **type 2 dimension**: exactly one current row for each customer, no two versions that overlap, and no gap between the end of one version and the start of the next.', lines: G.span(TQ, /^-- name: one_current/, /WHERE next_from IS NOT NULL AND next_from <> valid_to;$/) },
          { say: 'The last two are **reports**, not tests. The inner join gives a total that is too low when a dimension row is missing, and the left join shows it.', lines: G.span(TQ, /^-- name: revenue_by_category_inner/, /^FROM fact_sales f LEFT JOIN dim_product p USING \(product_key\)$/) }
        ]
      }),

      B.code({
        id: 'm5-code-tests-py', t: 2, src: 'rec', title: 'tests.py: break the model, run the tests', file: 'tests.py', lang: 'python', code: TP,
        steps: [
          { say: 'The Python file builds a fresh model for every break, so one break cannot hide another. Press Next.', lines: null },
          { say: '`run_all` runs the twelve tests and prints the ones that fail with their number of bad rows.', lines: G.span(TP, /^def run_all/, /^    return dict\(failed\)/) },
          { say: 'The **five breaks**: a double load, a deleted dimension row, a lost key, a second current version and a load that stops early.', lines: G.span(TP, /^con = fresh\(\)$/, /^run_all\(con, 'the load stops at order 1900'\)$/) },
          { say: 'The last part asks whether the **database** stops duplicates by itself. With a primary key it does. Without one the table holds both rows.', lines: G.span(TP, /^# does the database stop duplicates by itself\?/, /db\.execute\('SELECT count\(\*\) FROM \(SELECT order_id, line_no FROM without_pk/) }
        ]
      }),

      B.cmp({
        id: 'm5-cmp-breaks', t: 1, src: 'rec', title: 'Which test caught which break',
        say: 'Each break is caught by a different test, and some by several. Press Next.',
        cols: ['What I broke', 'What the tests said'],
        hl: 1,
        rows: CASES.rows.map(function (r) { return [r[0], r[1]]; }),
        steps: [
          { upto: 1, say: 'The model as built passed all **' + T.tests + '** tests. That is the baseline: a test that fails here is noise.' },
          { upto: 3, say: 'A **double load** repeats rows, and three tests see it. A **deleted dimension row** leaves **' + n(orphanRows) + '** fact rows with no product, and only the orphan test sees it.' },
          { upto: 6, say: 'A **lost key**, a **second current version** and a **load that stopped early** each fail the tests that were written for them. Every break was caught, and none was caught by chance.' }
        ]
      }),

      B.bug({
        id: 'm5-bug', t: 1, src: 'rec', q: 'A page shows revenue by product category. A product row is missing from the dimension, and the page is a quarter below finance. Click the line that drops the revenue.',
        file: 'revenue_by_category.sql', lang: 'sql',
        code: 'SELECT p.category, sum(f.gross_cents) AS gross_cents\nFROM fact_sales f JOIN dim_product p USING (product_key)\nGROUP BY 1 ORDER BY 1;\n',
        bad: [2],
        hint: 'What does an inner join do with a fact row whose key has no dimension row?',
        why: 'An **inner join** keeps only the fact rows that find a row in the dimension, so the rows of the missing product vanish, and no error appears. The page added up to **' + n(T.inner) + '** cents and the source says **' + n(T.source) + '**. A left join gives **' + n(T.left) + '**, and an orphan test returns the **' + n(orphanRows) + '** fact rows that have no product.',
        fix: 'SELECT coalesce(p.category, \'no product\') AS category, sum(f.gross_cents) AS gross_cents\nFROM fact_sales f LEFT JOIN dim_product p USING (product_key)\nGROUP BY 1 ORDER BY 1;\n',
        cheer: 'A missing row must show, not vanish.'
      }),

      B.bug({
        id: 'm5-bug2', t: 1, src: 'rec', q: 'A new grain test fails on the model that is right, and the team starts to ignore it. The grain of `fact_sales` is an order and a line number. Click the line that checks the wrong grain.',
        file: 'test_grain.sql', lang: 'sql',
        code: 'SELECT order_id, count(*) AS n\nFROM fact_sales\nGROUP BY order_id\nHAVING count(*) > 1;\n',
        bad: [3],
        hint: 'How many lines can one order have?',
        why: 'The grain is **(order_id, line_no)**, and `order_id` alone repeats in **' + n(GR.lines_repeat_order) + '** orders that have several lines. Grouped by the order, the test returns those orders as bad rows, on a model that is right. A test that fails when nothing is wrong teaches people to ignore it. Group by the whole grain.',
        fix: 'SELECT order_id, line_no, count(*) AS n\nFROM fact_sales\nGROUP BY order_id, line_no\nHAVING count(*) > 1;\n',
        cheer: 'A test must pass when the model is right.'
      }),

      B.bug({
        id: 'm5-bug3', t: 2, src: 'rec', q: 'After the double load of 100 orders, this totals test returned no rows, and the model was published with a gross amount that was too high. Click the line that makes the test unable to fail.',
        file: 'test_gross.sql', lang: 'sql',
        code: 'SELECT a.in_fact, b.in_source\nFROM (SELECT sum(gross_cents) AS in_fact FROM fact_sales) a,\n     (SELECT sum(gross_cents) AS in_source FROM fact_sales) b\nWHERE a.in_fact <> b.in_source;\n',
        bad: [3],
        hint: 'Where do the two sums come from?',
        why: 'Both sides read `fact_sales`, so the two sums are **always equal** and the test can never fail. The test that reads the source returned **1** bad row after the double load, because the fact held **' + n(T.double_cents) + '** gross cents more than the source. A reconciliation must compare two tables that come from **different places**.',
        fix: 'SELECT a.in_fact, b.in_source\nFROM (SELECT sum(gross_cents) AS in_fact FROM fact_sales) a,\n     (SELECT sum(qty * unit_price_cents) AS in_source FROM order_lines) b\nWHERE a.in_fact <> b.in_source;\n',
        cheer: 'Compare with the source, not with yourself.'
      }),

      B.quiz({
        id: 'm5-q3', t: 1,
        q: 'What does a test of a model return when it **passes**?',
        opts: [
          { t: 'No rows', fb: '' },
          { t: 'One row with the word true', fb: 'A test that returns a row for a pass is easy to read the wrong way round. Here the rows are the bad ones.' },
          { t: 'The number of rows in the table', fb: 'That is a count, not a test.' },
          { t: 'An error message', fb: 'An error means the test could not run.' }
        ],
        ok: 0, why: 'A test is a query that returns the **bad rows**. The model as built returned none in all **' + T.tests + '** tests, and a break returned some.'
      }),

      B.quiz({
        id: 'm5-q4', t: 1,
        q: 'A product row is deleted from `dim_product`. Which test finds the **' + n(orphanRows) + '** fact rows that are now left without one?',
        opts: [
          { t: 'The orphan test: fact rows that have no row in the dimension', fb: '' },
          { t: 'The grain test', fb: 'The grain of the fact did not change. No row repeats.' },
          { t: 'The test that the net is gross minus discount', fb: 'The fact rows are still correct. The dimension lost a row.' },
          { t: 'The test for one current row of a customer', fb: 'That test reads the customer dimension.' }
        ],
        ok: 0, why: 'Only the orphan test saw it, with **' + n(orphanRows) + '** bad rows. A report with an inner join to that dimension showed **' + n(T.inner) + '** cents and the source has **' + n(T.source) + '**.'
      }),

      B.quiz({
        id: 'm5-q5', t: 3,
        q: 'You add a `PRIMARY KEY` to a table in your warehouse. Does that protect the grain?',
        opts: [
          { t: 'It depends on the engine: some enforce it and some only record it, so the grain test stays', fb: '' },
          { t: 'Yes, every database refuses a duplicate key', fb: 'DuckDB did. The documentation of several cloud warehouses says that they do not enforce it.' },
          { t: 'No, a primary key is only a comment', fb: 'In DuckDB it stopped the second insert. Engines differ.' },
          { t: 'Yes, and so the tests are not needed', fb: 'A key says nothing about totals, orphans or a double load of different keys.' }
        ],
        ok: 0, why: 'In the recording DuckDB refused the second insert: "' + T.pk_message + '" Without the key the table held **' + T.no_pk_rows + '** equal rows, and the grain test found **' + T.no_pk_found + '** repeated key. Check the documentation of your engine.'
      }),

      B.order({
        id: 'm5-ord', t: 1, q: 'Put the steps of a nightly model load with tests in order.',
        items: ['Load the sources into staging tables', 'Build the fact and the dimensions in a new schema, not the one that people read', 'Run the grain, key and orphan tests on the new schema', 'Compare the rows and the sums with the source', 'Switch the new schema in only when every test returned no rows'],
        why: 'People read the old schema while the new one is built and tested, so a failed test costs them nothing. In the recording the double load failed **' + failN('double load') + '** tests and would never have reached the managers.'
      }),

      B.decide({
        id: 'm5-dec', t: 2, src: 'docs', title: 'Decision: a test fails at 03:00. Do people see the new model?',
        scenario: 'The load finishes at 03:00 and the grain test returns ' + n(T.double_rows) + ' bad rows. The store managers open the dashboard at 07:00, and the on-call engineer starts at 08:00.',
        opts: [
          { t: 'Stop the publish, keep the last good model and alert the team', d: 'Wrong numbers do not reach the managers. They see yesterday\'s numbers, clearly dated.', lose: 'The data is a day old, and somebody must fix the load before the next night.' },
          { t: 'Publish and send a warning to the team', d: 'The managers see the latest data, and the team knows about the problem.', lose: 'The double load added ' + n(T.double_cents) + ' gross cents. The managers read that number at 07:00, before anyone reads the warning.' },
          { t: 'Publish only the tables whose tests passed', d: 'Part of the data is fresh.', lose: 'The dashboard now mixes tables of two days, and two pages that should agree no longer do.' }
        ],
        pick: 0,
        why: 'The deciding fact is **what a wrong number costs against a late number**. For a dashboard that managers use to order stock, a day-old number is safe and a wrong one is not. The numbers come from the recording. The rule is a design judgement from documentation.',
        when: 'For a table that analysts use to explore and not to decide, publishing with a visible warning on the page can be right. State it in the contract of the table.'
      }),

      B.incident({
        id: 'm5-inc', t: 1, src: 'rec', title: 'Incident: revenue by category is a quarter below finance', time: '07:45',
        alert: '**The revenue by category page shows ' + usd(T.inner) + '. Finance reports ' + usd(T.source) + '.** The page was right yesterday, nobody changed it, and the load finished without an error. The loss is ' + lostPct + '% of the revenue.',
        clues: ['The page joins the fact to `dim_product` with an inner join', 'A product row is missing from the dimension', 'The total of all products in the fact is still right'],
        opts: [
          { t: 'Find the fact rows without a dimension row, restore the product and add an orphan test that stops the publish', fb: '' },
          { t: 'Run last night\'s load again', fb: 'The load builds the same model from the same sources, so the product is missing again.' },
          { t: 'Change the page to a left join and leave it there', fb: 'It restores the total, and the revenue of the product sits under "no product". Use it as a stop-gap, then fix the dimension.' },
          { t: 'Add the missing amount by hand to the page', fb: 'The next load changes the number again, and nobody knows that the figure is made up.' }
        ],
        best: 0,
        why: 'The recording shows the same gap: **' + n(T.inner) + '** cents with the inner join and **' + n(T.source) + '** at the source. The orphan test returns **' + n(orphanRows) + '** fact rows with no product, and it would have stopped the publish.',
        checks: [
          ['Compare with the source', usd(T.inner) + ' against ' + usd(T.source) + '.'],
          ['Count the fact rows without a dimension row', 'The orphan test: ' + n(orphanRows) + ' bad rows.'],
          ['Find what changed', 'A product row was deleted from the dimension.'],
          ['Fix and prevent', 'Restore the row, add a stand-in row for the unknown, and let the orphan test block the publish.']
        ],
        tell: 'An inner join dropped the fact rows of a product whose row had been deleted from the dimension, so the page was a quarter low and no error appeared. I restored the row, I added a stand-in row for unknown products, and an orphan test now stops the publish when a fact row has no dimension row.',
        prevent: ['Add an **orphan test** for every key of the fact', 'Keep a **stand-in row** for the unknown in every dimension', 'Compare each report **total with the source**']
      }),

      B.qa({
        id: 'qa-vault', t: 2, tag: 'Modeling', secs: 75,
        q: 'What is a Data Vault, and when would you choose it over a star?',
        pts: ['Hubs, links and satellites', 'Insert only, nothing is updated', 'Many sources and audit', 'A star on top for reading'],
        short: 'A **Data Vault** splits data in three kinds of table. A **hub** holds a business key once, a **link** holds a relationship between hubs, and a **satellite** holds the descriptions with a load time. A change is a **new row**, and nothing is updated. In my run the hubs held **' + n(S.hub_order) + '** orders and **' + n(S.hub_customer) + '** customers, the link **' + n(S.link) + '** order and customer pairs, and the tier satellite **' + n(S.sat_tier) + '** rows. A new tier grew the satellite by one row and left the old rows alone. The cost is joins: revenue by tier read **' + S.vault_tables + '** tables with **' + S.vault_joins + '** joins, against **' + S.star_tables + '** tables and **' + S.star_joins + '** join in the star, with the **same answer**. I choose a vault when many sources load at different times and when audit asks what we knew and when. Analysts read a star built on top of it.',
        fu: [['Why not read the vault directly?', 'It has many tables and joins, and each question needs the right satellite and the right time. A star hides that.'], ['What is a hash diff?', 'A hash of the columns of a satellite row. A load compares it with the latest row to see whether anything changed.']],
        trap: 'A vault for one source and one team.',
        real: 'Describe a model that had to keep every change.'
      }),

      B.qa({
        id: 'qa-style', t: 1, tag: 'Modeling', secs: 60,
        q: 'Star schema or one big table: how do you decide?',
        pts: ['One big table: no joins, simple, fast to scan', 'Star: each description once', 'The cost of a change', 'Build the big table from the star'],
        short: 'A **one big table** has every column of the fact and its dimensions on every row. Reading it needs **0** joins. The cost is repetition. In my run the big table had **' + n(S.obt_rows) + '** rows and **' + S.obt_cols + '** columns against **' + S.fact_cols + '** in the fact, and the text of the region was stored **' + n(S.region_text_obt) + '** times, against **' + S.region_text_dim + '** in the store dimension. Renaming a region changed **' + S.rename_dim + '** rows in the star and **' + n(S.rename_obt) + '** in the big table, and correcting one customer name changed **' + S.name_dim + '** row against **' + S.name_obt + '**. I use one big table for a dashboard where the scan is the whole cost, and I build it **from** the star, so the star stays the source of truth. When many reports share customers and products, I keep the star.',
        fu: [['Is the repeated text a storage problem?', 'Rarely. Columnar storage compresses repeated values well. The problem is the cost of a change, and the risk that two copies disagree.'], ['Who updates the big table?', 'A job that rebuilds it from the star after each load. Nobody edits it by hand.']],
        trap: 'Editing the big table by hand.',
        real: 'Describe a wide table that you maintained.'
      }),

      B.qa({
        id: 'qa-tests', t: 1, tag: 'Modeling', secs: 60,
        q: 'What tests do you put on a fact table and its dimensions?',
        pts: ['The grain is unique', 'Keys are not empty', 'Every key points to a row', 'Totals match the source', 'Rules of a dimension'],
        short: 'I write each test as a query that **returns the bad rows**, so no rows means a pass. For a fact: the **grain is unique**, the keys are **not empty**, every key **points to a dimension row**, the row count and the sum of an amount **match the source**, and the parts of a measure add up, such as gross minus discount equals net. For a type 2 dimension: each customer has **one current row**, the ranges do not **overlap**, and there is no **gap**. I ran **' + T.tests + '** such tests. The model as built passed all of them. A double load of 100 orders failed **' + failN('double load') + '** tests, with **' + n(T.double_rows) + '** bad rows in the grain test. The tests run after each load, and a failure stops the publish.',
        fu: [['How many tests are enough?', 'One for each way the model can be wrong that you have seen or can name. More tests of the same kind add run time and no safety.'], ['Where do you keep them?', 'Next to the model code, in the same repository, and they run in the same job as the load.']],
        trap: 'Tests that only count rows.',
        real: 'Describe a test that caught a real problem.'
      }),

      B.qa({
        id: 'qa-orphan', t: 1, tag: 'Modeling', secs: 60,
        q: 'What happens to revenue when a dimension row is missing?',
        pts: ['An inner join drops the fact rows', 'The total goes down without an error', 'A left join and a stand-in row', 'An orphan test'],
        short: 'An **inner join** from the fact to the dimension drops every fact row whose key has no dimension row, and no error appears. In my run I deleted the gift card row from `dim_product`. Revenue by category with an inner join was **' + n(T.inner) + '** cents, and the source said **' + n(T.source) + '**: **' + n(orphanRows) + '** fact rows had disappeared from the report. With a left join the total was right, and the lost rows showed under a label such as "no product". The better fix is upstream: a **stand-in row** for the unknown in every dimension, and an **orphan test** that returns the fact rows without a dimension row. The orphan test returned **' + n(orphanRows) + '** bad rows. I also compare the total of every report with the source.',
        fu: [['Why not a foreign key?', 'Where the engine enforces it, it stops the delete. Several cloud warehouses only record it, so the test stays.'], ['What is the stand-in row?', 'A row with a key such as -1 and the text "unknown". A fact with no match points to it, and the revenue stays in the total.']],
        trap: 'Inner join to every dimension.',
        real: 'Describe numbers that vanished after a join.'
      }),

      B.qa({
        id: 'qa-constraints', t: 3, tag: 'Modeling', secs: 75,
        q: 'Do primary and foreign keys protect your tables in a warehouse?',
        pts: ['It depends on the engine', 'DuckDB and PostgreSQL enforce', 'Several cloud warehouses do not enforce', 'The tests do what the constraints would'],
        short: 'It depends on the engine, so I read the documentation. **DuckDB** enforces a primary key: in my run the second insert of `(1, 1)` failed with "' + T.pk_message + '". Without the key the table accepted both rows, and the grain test found **' + T.no_pk_found + '** repeated key. PostgreSQL enforces keys as well. The documentation of Snowflake, BigQuery and Redshift says that they accept the constraints and **do not enforce** them: they are information for tools and for the optimizer. On those engines the **tests** do the work: a grain test and an orphan test do what the constraints would do. Even where the engine enforces a key, it says nothing about totals or a double load of different keys, so I keep the other tests.',
        fu: [['Why define them if they are not enforced?', 'BI tools read them to draw joins, and some optimizers use them to skip work. Declare them, and test them.'], ['Is a NOT NULL enforced?', 'Usually yes, even where keys are not. Check your engine.']],
        trap: 'Trusting a constraint that is not enforced.',
        real: 'Describe a duplicate that got through.'
      }),

      B.qa({
        id: 'qa-test-trust', t: 2, tag: 'Modeling', secs: 60,
        q: 'How do you know that your tests would catch a real problem?',
        pts: ['Break the model on purpose', 'Check which test fails', 'A test that cannot fail', 'Keep the break cases'],
        short: 'I **break the model on purpose** and check that the right test fails. In my run I made five breaks: a double load, a deleted dimension row, a lost key, a second current version and a load that stopped early. Each one was caught. The double load failed **' + failN('double load') + '** tests, the deleted product failed the orphan test with **' + n(orphanRows) + '** bad rows, the lost key failed **' + failN('the store key') + '**, the second current version failed **' + failN('a second current') + '**, and the stopped load failed the **' + failN('the load stops') + '** reconciliation tests. A test that compares a table with itself can never fail, so I check first that both sides of a comparison come from different places. I keep the break cases as a test of the tests, and I run them when a test changes.',
        fu: [['Is it a lot of work?', 'Each break is one or two statements on a copy. Write one when a real incident teaches you a new way to be wrong.'], ['What about a test that fails too often?', 'Fix it or delete it. A test that people ignore is worse than none, because it looks like protection.']],
        trap: 'Tests that were never seen to fail.',
        real: 'Describe how you checked a test.'
      }),

      B.recap({
        id: 'm5-recap', n: 5, badge: 'Model Tester', color: '#65A30D',
        pts: [
          'A **vault** adds rows and updates none: the tier satellite went from **' + n(S.sat_before) + '** to **' + n(S.sat_after) + '** rows. It read **' + S.vault_tables + '** tables with **' + S.vault_joins + '** joins for an answer that the star gave with **' + S.star_joins + '**.',
          '**One big table** needs no join and repeats everything: **' + n(S.region_text_obt) + '** copies of the region text. A rename changed **' + S.rename_dim + '** rows in the star and **' + n(S.rename_obt) + '** in the big table.',
          'A **test** is a query that returns the bad rows. **' + T.tests + '** tests passed on the model as built, and each of five breaks was caught.',
          'An **inner join** to a dimension with a missing row showed **' + n(T.inner) + '** cents for **' + n(T.source) + '**. Test for orphans, and keep a stand-in row.',
          'A primary key is **enforced** in DuckDB and only recorded in several cloud warehouses. A grain test works on both.'
        ],
        lines: [
          'I pick the style for the question and the cost of change.',
          'I write tests as queries for the bad rows, and I break the model to try them.',
          'I never trust a key that the engine does not enforce.'
        ]
      })
    ]
  });
})();
