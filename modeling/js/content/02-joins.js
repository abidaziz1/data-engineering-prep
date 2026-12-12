/* Mission 2: joins that count too much. fanout.sql and fanout.py ran in DuckDB on the Brewline source tables. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var F = C('fanout'), PR = G.table('fanout.promo'), FQ = G.file('fanout.sql');
  G.expect(F.tiny_wrong.Austin === 1400 && F.tiny_right.Austin === 700 && F.tiny_wrong.Boston === 5400 && F.tiny_right.Boston === 2400, 'the small example counts Austin twice (1,400 for 700) and Boston 2.25 times (5,400 for 2,400)');
  G.expect(F.join_total > 2.5 * F.true_total && F.join_rows === 5000 && F.orders === 2000, 'the join of orders to lines has 5,000 rows for 2,000 orders and a total that is about three times too high');
  G.expect(F.chasm_sales > F.pre_sales && F.chasm_refunds > F.true_refunds && F.pre_refunds === F.true_refunds, 'two facts joined directly count both too high, and added up first they are right');
  G.expect(F.promo_sum > F.promo_orders_total && F.promo_weighted_sum === F.promo_orders_total && F.multi_promo > 0, 'promotions added up exceed all orders, and the weights make them equal the orders');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Joins that lie', short: 'Joins that lie', blurb: 'A fan-out, a chasm and a many-to-many join, and how to catch each one', minutes: 36,
    focus: ['stg'],
    goals: [
      'Say why a **join** can repeat an amount, and **count the rows** before and after it.',
      'Fix a **fan-out** by adding up at the right grain **before** the join.',
      'Recognise a **chasm**: two facts joined to one parent.',
      'Use a **bridge table with weights** for a many-to-many relationship.'
    ],
    say: 'A join never fails when it lies. The query runs, the total looks plausible, and a dashboard shows it for a month. I ran the three joins that do this most often, on the Brewline orders, and wrote down how far off each one was.',
    scenes: [
      B.flow({
        id: 'm2-flow', t: 1, src: 'rec', title: 'How a join repeats an amount', g: 'fan', legend: true,
        steps: [
          { say: 'An order has **one** total, and one or more lines. Join the two and watch what happens to the total. Press Next.', focus: ['ord', 'lin'], cap: 'One order, several lines.' },
          { say: 'Step 1. The **orders** table has one row for each order. In the recording: **' + n(F.orders) + '** rows.', on: ['e1'], focus: ['ord', 'jn'], cap: 'The header.' },
          { say: 'Step 2. The **lines** table has one row for each line, **' + n(F.join_rows) + '** in all. An order with three lines has three rows here.', on: ['e2'], focus: ['lin', 'jn'], tags: ['tg_fan'], cap: 'The children.' },
          { say: 'Step 3. The join gives **one row for each line**, **' + n(F.join_rows) + '** rows, and every row carries the total of its whole order. A `SUM` of the order total now counts an order once for each of its lines.', on: ['e3'], focus: ['jn', 'sm'], cap: 'The parent is repeated.' },
          { say: 'Step 4. The result is **' + n(F.join_total) + '** cents. The orders are worth **' + n(F.true_total) + '**: about **' + F.factor.toFixed(1) + '** times too high. Nothing failed. Add up before you join, or add up the lines.', on: ['e4'], focus: ['sm', 'res'], tags: ['tg_fix'], cap: 'Too high, and quiet.' }
        ]
      }),

      B.term({
        id: 'm2-term', t: 1, src: 'rec', title: 'Three joins that lie, run on Brewline',
        say: 'I ran `fanout.py`. It starts with a tiny example of three orders, and then joins the real tables in the three ways that go wrong.',
        lines: function () { return G.plain(X('fanout.run')); },
        after: 'In the tiny example **Austin** shows **' + n(F.tiny_wrong.Austin) + '** where its sales are **' + n(F.tiny_right.Austin) + '**, and **Boston** shows **' + n(F.tiny_wrong.Boston) + '** for **' + n(F.tiny_right.Boston) + '**. On the real tables the join has **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders, and the total is **' + n(F.join_total) + '** against **' + n(F.true_total) + '**. Two facts joined to one parent gave refunds of **' + n(F.chasm_refunds) + '** where the true value is **' + n(F.true_refunds) + '**, and sales were wrong too.',
        afterKind: 'warn',
        doneSay: 'Right query, wrong grain, wrong number.'
      }),

      B.code({
        id: 'm2-code', t: 1, src: 'rec', title: 'fanout.sql: the joins, and the fixes', file: 'fanout.sql', lang: 'sql', code: FQ,
        steps: [
          { say: 'The file has the wrong query and the right one for each case. Press Next.', lines: null },
          { say: 'A tiny example: three orders and six lines. Two orders belong to Boston, one to Austin. You can add it up in your head, so you can see the lie.', lines: G.span(FQ, /^-- name: tiny$/, /t\(order_id, line_no, sku, amount_cents\);$/) },
          { say: 'The **wrong** query adds up `order_total_cents` after the join to the lines. The **right** one adds up `amount_cents`, the amount of each line.', lines: G.span(FQ, /^-- name: tiny_wrong/, /^-- name: wrong_total/) },
          { say: 'On the real tables the same two queries, and the two counts that expose the lie: `count(*)` of the join and `count(DISTINCT order_id)`.', lines: G.span(FQ, /^-- name: wrong_total/, /^SELECT count\(DISTINCT o.order_id\)/) },
          { say: 'The **chasm**: sales from the lines and refunds from the returns, both joined to the order. The fix adds each one up **per order first**, then joins the two small results.', lines: G.span(FQ, /^-- name: chasm_wrong/, /FROM s LEFT JOIN r USING/) },
          { say: 'The **many-to-many**: an order can have several promotions. A **bridge table** gives each pair a weight, here one share for each promotion of the order, and the sum uses the weight.', lines: G.span(FQ, /^-- name: promo_wrong/, /GROUP BY p.promo_name ORDER BY p.promo_name;$/) }
        ]
      }),

      B.widget({ id: 'm2-lab', kind: 'fanlab', t: 1, src: 'rec', title: 'Lab: three joins that make a total too high' }),

      B.cmp({
        id: 'm2-cmp', t: 1, src: 'docs', title: 'Three joins that lie, side by side',
        say: 'The three cases look different and have one cause: a join repeats a row, and a measure is added up after the repeat. Press Next.',
        cols: ['Case', 'What repeats', 'The fix', 'The check'],
        hl: 1,
        rows: [
          ['Fan-out: an order and its lines', 'The order total, once for each line', 'Add up the lines, or add up the orders before the join', 'Rows after the join against `count(DISTINCT key)`'],
          ['Chasm: sales and refunds on one order', 'Each child, once for each row of the other child', 'Add up each child to the order, then join', 'Each total against its own table'],
          ['Many-to-many: orders and promotions', 'An order, once for each promotion', 'A bridge table with weights', 'The parts against the total of all orders']
        ],
        steps: [
          { upto: 2, say: 'The first two cases come from a **one-to-many** relationship. Each row of the parent meets several rows of a child, and the parent amount is repeated.' },
          { upto: 3, say: 'The third case has **many on both sides**. No amount of care with the join fixes it: you must decide how an order is shared between its promotions.' }
        ]
      }),

      B.bug({
        id: 'm2-bug', t: 1, q: 'A page shows revenue by region. It joins the order lines so that a category filter can be added later. The total is far above finance. Click the line that adds the same amount many times.',
        file: 'revenue_by_region.sql', lang: 'sql',
        code: 'SELECT s.region, sum(o.order_total_cents) AS gross_cents\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id\nJOIN order_lines l ON l.order_id = o.order_id\nGROUP BY s.region;\n',
        bad: [1],
        hint: 'How many rows does an order have after the join to its lines?',
        why: 'After the join to `order_lines` an order has one row for each of its lines, and each row carries the **whole** order total. The three regions add up to **' + n(F.join_total) + '** cents, and the orders are worth **' + n(F.true_total) + '**. Add up an amount that belongs to the grain of the join: `sum(l.qty * l.unit_price_cents)`.',
        fix: 'SELECT s.region, sum(l.qty * l.unit_price_cents) AS gross_cents\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id\nJOIN order_lines l ON l.order_id = o.order_id\nGROUP BY s.region;\n',
        cheer: 'Add up at the grain of the join.'
      }),

      B.bug({
        id: 'm2-bug2', t: 1, q: 'A finance query shows sales and refunds of all orders in one row. Both numbers are above the real ones. Click the line that causes it.',
        file: 'sales_and_refunds.sql', lang: 'sql',
        code: 'SELECT sum(l.qty * l.unit_price_cents) AS sales_cents,\n       sum(r.refund_cents) AS refund_cents\nFROM orders o\nJOIN order_lines l ON l.order_id = o.order_id\nLEFT JOIN returns r ON r.order_id = o.order_id;\n',
        bad: [5],
        hint: 'What does an order with three lines and two returns turn into?',
        why: 'An order with three lines and two returns gives **six** rows, so each line is counted once for each return and each return once for each line. Sales came out as **' + n(F.chasm_sales) + '** against **' + n(F.pre_sales) + '**, and refunds as **' + n(F.chasm_refunds) + '** against **' + n(F.true_refunds) + '**. Add up each child to the order first, and join the two small results.',
        fix: 'WITH s AS (SELECT order_id, sum(qty * unit_price_cents) AS sales_cents FROM order_lines GROUP BY order_id),\n     r AS (SELECT order_id, sum(refund_cents) AS refund_cents FROM returns GROUP BY order_id)\nSELECT sum(s.sales_cents) AS sales_cents, sum(coalesce(r.refund_cents, 0)) AS refund_cents\nFROM s LEFT JOIN r USING (order_id);\n',
        cheer: 'One child at a time.'
      }),

      B.bug({
        id: 'm2-bug3', t: 2, src: 'rec', q: 'A promotion report shows the sales of each promotion with a total row. The total row is more than all the orders are worth. Click the line that makes the total wrong.',
        file: 'promo_report.sql', lang: 'sql',
        code: 'SELECT p.promo_name, sum(o.order_total_cents) AS sales_cents\nFROM order_promos op\nJOIN promos p USING (promo_id)\nJOIN orders o USING (order_id)\nGROUP BY ROLLUP (p.promo_name);\n',
        bad: [5],
        hint: 'How many promotions can one order have?',
        why: 'An order can have several promotions, and it appears in each one, so each promotion row is right on its own. The total row adds them: **' + n(F.promo_sum) + '**, where all orders with a promotion are worth **' + n(F.promo_orders_total) + '**. **' + n(F.multi_promo) + '** orders have more than one promotion. A bridge table with **weights** makes the parts add up to the whole.',
        fix: 'SELECT p.promo_name, round(sum(o.order_total_cents * b.weight)) AS sales_cents\nFROM bridge_order_promo b\nJOIN promos p USING (promo_id)\nJOIN orders o USING (order_id)\nGROUP BY ROLLUP (p.promo_name);\n',
        cheer: 'Share an order, do not repeat it.'
      }),

      B.quiz({
        id: 'm2-q1', t: 1,
        q: 'You join `orders` (one row per order) to `order_lines` (several rows per order). How many rows does an order have in the result?',
        opts: [
          { t: 'One for each of its lines', fb: '' },
          { t: 'Exactly one', fb: 'That happens only when the order has one line.' },
          { t: 'None, the join fails', fb: 'The join runs and returns rows.' },
          { t: 'Two, one from each table', fb: 'A join does not stack rows. It pairs them.' }
        ],
        ok: 0, why: 'The join in the recording had **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders. Every row repeated the amount of its order.'
      }),

      B.quiz({
        id: 'm2-q2', t: 1,
        q: 'Which is the safest way to total an order amount when you also need a column from the lines?',
        opts: [
          { t: 'Add up the orders first, in a subquery, and join the result', fb: '' },
          { t: 'Use `DISTINCT` inside the `SUM`', fb: 'It removes equal amounts, so two different orders of 700 cents would count once.' },
          { t: 'Divide the total by the number of lines', fb: 'Orders do not all have the same number of lines.' },
          { t: 'Join the tables in the other order', fb: 'The order of the tables does not change the rows.' }
        ],
        ok: 0, why: 'Add up at the grain where the amount lives, then join. `SUM(DISTINCT amount)` looks like a fix and is a second bug: it also drops real orders that happen to have the same amount.'
      }),

      B.quiz({
        id: 'm2-q3', t: 1,
        q: 'How can you tell that a join repeated rows, before you read any total?',
        opts: [
          { t: 'Compare `count(*)` of the join with `count(DISTINCT key)` of the parent', fb: '' },
          { t: 'Check that the query returned without an error', fb: 'A join that repeats rows returns without an error.' },
          { t: 'Look at the first ten rows', fb: 'The first ten rows may look fine. The repeats show in the counts.' },
          { t: 'Check the execution time', fb: 'Time says nothing about the number of rows that match.' }
        ],
        ok: 0, why: 'In the recording `count(*)` of the join was **' + n(F.join_rows) + '** and `count(DISTINCT order_id)` was **' + n(F.orders) + '**. When the first number is larger, the parent is repeated.'
      }),

      B.order({
        id: 'm2-ord', t: 1, q: 'Put the steps in order to find and fix a total that is too high after a join.',
        items: ['Notice that the total differs from the source', 'Count the rows before and after the join', 'Find the table that has several rows for one key', 'Add up that table to the key first, or add up its own amount', 'Compare the total with the source again'],
        why: 'Counting rows finds the cause. Adding up at the right grain fixes it. A comparison with the source tells you that it is fixed.'
      }),

      B.decide({
        id: 'm2-dec', t: 2, src: 'docs', title: 'Decision: how do you attribute an order to several promotions?',
        scenario: 'Marketing wants revenue by promotion. One order in ten has more than one promotion. Finance wants the promotions to add up to the revenue of all orders that had one.',
        opts: [
          { t: 'A bridge table with a weight for each order and promotion, one share for each', d: 'The promotions add up to the total, and each order is shared and not repeated.', lose: 'An equal split is an assumption, and marketing must know that it is one.' },
          { t: 'Give the whole order to every promotion that it used', d: 'Simple, and it shows how much revenue each promotion touched.', lose: 'The rows do not add up: the recording gave ' + n(F.promo_sum) + ' for orders worth ' + n(F.promo_orders_total) + '.' },
          { t: 'Pick one promotion for each order, for example the first', d: 'The rows add up, and the model stays simple.', lose: 'The choice is arbitrary, and it hides the overlap that marketing wants to see.' }
        ],
        pick: 0,
        why: 'The deciding fact is what the report is **for**. When the parts must add up to a whole, you share the order with weights. The recording showed it: **' + n(F.promo_sum) + '** when each promotion got the whole order, **' + n(F.promo_weighted_sum) + '** with weights, and **' + n(F.promo_orders_total) + '** is what the orders are worth. The choice itself is a design judgement from documentation.',
        when: 'When the question is "how many orders did this promotion reach", giving the whole order to each promotion is the right answer. Label it as reach, and do not add it up.'
      }),

      B.incident({
        id: 'm2-inc', t: 1, src: 'rec', title: 'Incident: the regional revenue page is three times the figure of finance', time: '08:45',
        alert: '**The regional revenue page shows $' + n(Math.round(F.join_total / 100)) + ', and finance reports $' + n(Math.round(F.true_total / 100)) + '.** Last week it matched. A developer added a join to `order_lines` so that the page can be filtered by category. The query still returns without an error.',
        clues: ['The page sums `order_total_cents`', 'A join to `order_lines` was added this week', 'The factor is not the same for every region'],
        opts: [
          { t: 'Sum the line amounts, or add up the orders before the join, and compare the total with the source', fb: '' },
          { t: 'Divide the page by three', fb: 'The factor is not the same for every region, because orders have different numbers of lines.' },
          { t: 'Remove the join and the category filter', fb: 'It removes the feature that was asked for, and the next join does the same.' },
          { t: 'Use `SUM(DISTINCT order_total_cents)`', fb: 'It also drops different orders that have the same total.' }
        ],
        best: 0,
        why: 'The recording shows the same number: the join has **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders, and the total is **' + n(F.join_total) + '** against **' + n(F.true_total) + '**. Each order total was added once for each line.',
        checks: [
          ['Compare with finance', 'The page is about three times too high, and it matched last week.'],
          ['Read what changed', 'A join to the lines was added.'],
          ['Count the rows', '`count(*)` of the join against `count(DISTINCT order_id)`.'],
          ['Fix and prevent', 'Sum the line amounts, and add a test that compares the page with finance.']
        ],
        tell: 'The page added the total of each order once for every line after a join to the lines. I changed it to sum the line amounts, which are at the grain of the join, and I added a test that compares the regional total with the total of the orders, so that a join cannot change it quietly.',
        prevent: ['**Count rows** before and after every join', 'Add up an amount at the **grain where it lives**', 'Add a **reconciliation test** against the source total']
      }),

      B.qa({
        id: 'qa-fanout', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is a fan-out, and how do you find and fix one?',
        pts: ['A join repeats the parent row', 'An amount is added up too often', 'Compare row counts', 'Add up at the right grain first'],
        short: 'A **fan-out** happens when you join a parent to a child that has several rows for each parent. The parent row is **repeated**, and an amount that belongs to the parent is added up once for each child. In my run the join of orders to lines had **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders, and `SUM(order_total)` gave **' + n(F.join_total) + '** instead of **' + n(F.true_total) + '**. I find it by comparing `count(*)` with `count(DISTINCT key)` after the join, and by comparing the total with the source. I fix it by adding up at the grain where the amount lives: the line amounts, or the orders before the join. I do not use `SUM(DISTINCT)`.',
        fu: [['Why not `SUM(DISTINCT)`?', 'Two different orders with the same amount count once. It hides one error with another.'], ['How do you stop it for good?', 'A test that compares the total of the report with the source total.']],
        trap: 'SUM(DISTINCT) as a fix.',
        real: 'Describe a total that was too high.'
      }),

      B.qa({
        id: 'qa-chasm', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is a chasm trap?',
        pts: ['Two one-to-many relationships on one parent', 'Joined directly, both repeat', 'Add up each one first', 'Then join the small results'],
        short: 'A **chasm trap** is a query that joins **two child tables** to the same parent, such as the lines and the returns of an order. The join makes a row for each **pair** of a line and a return, so an order with three lines and two returns gives six rows, and **both** totals come out too high. In my run sales were **' + n(F.chasm_sales) + '** instead of **' + n(F.pre_sales) + '**, and refunds **' + n(F.chasm_refunds) + '** instead of **' + n(F.true_refunds) + '**. I fix it by adding up each child to the grain of the parent, **per order**, and then joining the two small results. In a star the same rule says that two facts do not join to each other: they join through the dimensions that they share.',
        fu: [['How do two facts share a dimension?', 'Add each fact up to the shared dimension, then join the results. This is called drilling across.'], ['How do you see it?', 'The totals of both measures are too high, and each is wrong by a different factor.']],
        trap: 'Joining two facts directly.',
        real: 'Describe a report that combined two facts.'
      }),

      B.qa({
        id: 'qa-m2m', t: 2, tag: 'Modeling', secs: 60,
        q: 'How do you model a many-to-many relationship, such as orders and promotions?',
        pts: ['A bridge table', 'A weight on each pair', 'Weights add up to 1 for each order', 'Choose the rule on purpose'],
        short: 'I put a **bridge table** between the two, with one row for each order and promotion, and a **weight** on each row. The weights of one order add up to **1**, so a report that multiplies an amount by the weight shares the order between its promotions and does not repeat it. In my run **' + n(F.multi_promo) + '** orders had more than one promotion. Added up with the whole order for each promotion, the promotions gave **' + n(F.promo_sum) + '** for orders worth **' + n(F.promo_orders_total) + '**, and with the weights they gave **' + n(F.promo_weighted_sum) + '**. The weight is a **rule**, here an equal share, and I write it down, because someone may prefer a split by amount. For a question about reach I use the whole order and I do not add it up.',
        fu: [['What if there is only a primary promotion?', 'Then it is a many-to-one relationship, and a column in the fact is enough.'], ['Where does the weight come from?', 'From a rule that the business agrees. The warehouse only applies it.']],
        trap: 'Adding up an order once for each tag.',
        real: 'Describe a many-to-many relationship that you modeled.'
      }),

      B.qa({
        id: 'qa-detect', t: 2, tag: 'Modeling', secs: 45,
        q: 'How do you stop a join from changing a number without anyone seeing it?',
        pts: ['Count rows before and after', 'Reconcile the total to the source', 'A test in the build', 'Write the grain of each table'],
        short: 'A join changes a number quietly because the query still runs. So I check what the join does, not that it runs. I compare `count(*)` after the join with `count(DISTINCT key)` of the parent: in my run **' + n(F.join_rows) + '** against **' + n(F.orders) + '**. I add a **reconciliation test** to the build that compares the total of the model with the total of the source: **' + n(F.true_total) + '** cents had to come out of every query. And I write the **grain** of every table in its description, so that a person who adds a join knows which rows repeat. A test that fails the build is worth more than a note that nobody reads.',
        fu: [['Where does the test run?', 'After each load, before the model is published. Mission 5 shows it.'], ['Is the check expensive?', 'A sum and a count over the fact take seconds on a table of millions of rows.']],
        trap: 'Trusting a total because the query ran.',
        real: 'Describe a test that caught a wrong total.'
      }),

      B.recap({
        id: 'm2-recap', n: 2, badge: 'Join Checker', color: '#BEF264',
        pts: [
          'A join to a child gives **one row for each child**, and repeats the amount of the parent. The orders joined to their lines had **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders.',
          'The total was **' + n(F.join_total) + '** instead of **' + n(F.true_total) + '**. Add up **at the grain where the amount lives**, or before the join.',
          'Two facts on one parent (a **chasm**) are both wrong: refunds **' + n(F.chasm_refunds) + '** against **' + n(F.true_refunds) + '**. Add up each one to the parent, then join.',
          'A **many-to-many** relationship needs a **bridge table with weights**: **' + n(F.promo_sum) + '** without them, **' + n(F.promo_weighted_sum) + '** with them.',
          'Catch it with **row counts** before and after, and a **reconciliation test** against the source.'
        ],
        lines: [
          'I count the rows of a join before I trust it.',
          'I add up where the amount lives.',
          'I reconcile every total to the source.'
        ]
      })
    ]
  });
})();
