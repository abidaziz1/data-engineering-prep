/* Mission 1: grain, facts and dimensions. grain.py and star.py ran in DuckDB on the Brewline source tables. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var GR = C('grain'), ST = C('star'), GF = G.file('grain.py'), SQ = G.file('star.sql'), SALES = G.table('star.sales');
  G.expect(GR.orders === 2000 && GR.lines === 5000 && GR.order_repeats === 0 && GR.pair_repeats === 0 && GR.lines_repeat_order > 0, 'order_id is the key of orders, (order_id, line_no) is the key of the lines, and order_id repeats on the lines');
  G.expect(GR.sum_lines === GR.sum_orders && GR.sum_orders === GR.sum_stores, 'money adds up to the same total at the grain of the line, the order and the store');
  G.expect(GR.avg_of_avgs !== GR.avg_order && GR.customers_summed > GR.customers, 'an average of averages and a sum of distinct counts are wrong');
  G.expect(ST.fact_rows === GR.lines && ST.grain_repeats === 0 && ST.discount_source === ST.discount_fact && ST.same_answer && ST.guest_orders === 100, 'the star has one row for each line, no repeated grain, the whole discount and the guest orders');
  G.expect(SALES.rows.length === 12, 'the star answers the region and category question with 12 rows');

  LAB.addChapter({
    id: 'm1', n: 1, title: 'Grain, facts and dimensions', short: 'Grain and star', blurb: 'What one row means, what adds up, and a star that you can read', minutes: 38,
    focus: ['src'],
    goals: [
      'Say the **grain** of a table in one sentence, and check it with a query.',
      'Tell a **measure** from a **description**, and say which measures **add up**.',
      'Build a **star**: a fact table with a key for each dimension, and a stand-in row for the unknown.',
      'Split an order **discount** across lines so that nothing is lost.'
    ],
    say: 'Before a table has columns, it has a grain: one sentence that says what one row is. Most wrong numbers start with a grain that nobody wrote down. I ran the Brewline data through DuckDB at four grains, then built a star from it.',
    scenes: [
      B.term({
        id: 'm1-term-grain', t: 1, src: 'rec', title: 'The same orders at four grains',
        say: 'I ran `grain.py`. It counts the rows of the same sales at four grains, checks which key never repeats, and adds up money and other numbers in several ways.',
        lines: function () { return G.plain(X('grain.run')); },
        after: 'The same sales are **' + n(GR.orders) + '** rows when a row is an order, **' + n(GR.lines) + '** when it is a line, **' + n(GR.store_day) + '** when it is a store and a day, and **' + n(GR.customer_month) + '** when it is a customer and a month. `order_id` repeats in **' + n(GR.lines_repeat_order) + '** orders on the lines, so it is not the key there. The pair `(order_id, line_no)` repeats **' + GR.pair_repeats + '** times: that pair is the key of the grain.',
        afterKind: 'tip',
        doneSay: 'The key that never repeats is the grain.'
      }),

      B.code({
        id: 'm1-code-grain', t: 1, src: 'rec', title: 'grain.py: count rows, check the key, add up', file: 'grain.py', lang: 'python', code: GF,
        steps: [
          { say: 'One Python file, ten queries. It asks the same questions of four tables. Press Next.', lines: null },
          { say: 'Four counts. Each one says what **one row** is in the print line: an order, a line, a store and a day, a customer and a month.', lines: G.span(GF, /^# four grains/, /^    'WHERE customer_id IS NOT NULL GROUP BY 1, 2\)'\)\)$/) },
          { say: 'The check of a grain is a query for **keys that repeat**: `GROUP BY` the key and keep the groups with more than one row. It prints `0` for a key that is unique.', lines: G.span(GF, /^# the check of a grain/, /order_id, line_no FROM order_lines GROUP BY 1, 2 HAVING/) },
          { say: 'Money is **additive**: the sum of the lines, the sum of the order totals and the sum of the store totals are the same number.', lines: G.span(GF, /^# money adds up/, /^      % \(line_total, order_total, store_totals\)\)$/) },
          { say: 'An **average** of averages and a **sum of distinct counts** are not the same as the real value. Each one prints two numbers that you can compare.', lines: G.span(GF, /^# a rate does not/, /customers of each store is/) }
        ],
        note: 'The orders and the lines come from `source.sql`, built from fixed rules. The first line of the file says what it does, as every file of the project does.'
      }),

      B.widget({ id: 'm1-lab', kind: 'grainlab', t: 1, src: 'rec', title: 'Lab: four grains of the same sales' }),

      B.bug({
        id: 'm1-bug', t: 1, q: 'A report must show the number of orders. It reads `order_lines`, which has one row for each line. Click the line that gives the wrong number.',
        file: 'orders_report.sql', lang: 'sql',
        code: 'SELECT count(*) AS orders,\n       sum(qty * unit_price_cents) AS gross_cents\nFROM order_lines;\n',
        bad: [1],
        hint: 'What does one row of order_lines stand for?',
        why: 'One row of `order_lines` is **a line**, not an order. `count(*)` returns **' + n(GR.lines) + '**, and the stores had **' + n(GR.orders) + '** orders: `order_id` repeats in **' + n(GR.lines_repeat_order) + '** orders. Count the thing that you mean: `count(DISTINCT order_id)`.',
        fix: 'SELECT count(DISTINCT order_id) AS orders,\n       sum(qty * unit_price_cents) AS gross_cents\nFROM order_lines;\n',
        cheer: 'Count what a row is, or count what you mean.'
      }),

      B.bug({
        id: 'm1-bug2', t: 1, q: 'A dashboard shows the average order value of the whole company. It averages the averages of the stores. Click the line that gives the wrong number.',
        file: 'average_order.sql', lang: 'sql',
        code: 'SELECT avg(store_avg) AS avg_order_cents\nFROM (SELECT store_id, avg(order_total_cents) AS store_avg\n      FROM orders GROUP BY store_id);\n',
        bad: [1],
        hint: 'Do all 12 stores sell the same number of orders?',
        why: 'An average does not add up. The 12 stores have different numbers of orders, so the average of their averages is **' + n(GR.avg_of_avgs) + '** cents and the average order is **' + n(GR.avg_order) + '**. Keep the **sum** and the **count** at the lowest grain, and divide at the end: `sum(total) / count(orders)`.',
        fix: 'SELECT avg(order_total_cents) AS avg_order_cents\nFROM orders;\n',
        cheer: 'Divide last.'
      }),

      B.quiz({
        id: 'm1-q1', t: 1,
        q: 'What is the grain of a table?',
        opts: [
          { t: 'The thing that one row stands for, said in one sentence', fb: '' },
          { t: 'The number of rows in the table', fb: 'The count changes every day. The grain does not.' },
          { t: 'The primary key, whatever it is', fb: 'A key is a way to check the grain. The grain is the meaning.' },
          { t: 'The size of the table on disk', fb: 'That is storage, not meaning.' }
        ],
        ok: 0, why: 'In the recording a row was an order, a line, a store and a day, or a customer and a month. The sentence comes first, and the key follows from it.'
      }),

      B.quiz({
        id: 'm1-q2', t: 1,
        q: 'Which number can you add up across the 12 stores and get the right company total?',
        opts: [
          { t: 'The revenue of each store', fb: '' },
          { t: 'The average order value of each store', fb: 'The stores have different numbers of orders. The recording gave ' + n(GR.avg_of_avgs) + ' against ' + n(GR.avg_order) + '.' },
          { t: 'The number of distinct customers of each store', fb: 'A customer can order in several stores. The sum was ' + n(GR.customers_summed) + ' for ' + n(GR.customers) + ' customers.' },
          { t: 'The share of orders that used an app', fb: 'A share is a ratio, so it does not add up.' }
        ],
        ok: 0, why: 'Money adds up: the line amounts, the order totals and the store totals all gave **' + n(GR.sum_lines) + '**. Ratios, averages and distinct counts do not add up.'
      }),

      B.quiz({
        id: 'm1-q3', t: 1,
        q: 'In `fact_sales` one row is one order line. What does `count(*)` count?',
        opts: [
          { t: 'Lines', fb: '' },
          { t: 'Orders', fb: 'An order with three lines is three rows.' },
          { t: 'Customers', fb: 'A customer has many rows.' },
          { t: 'It depends on the query', fb: 'It counts rows, and a row is a line. Say what you mean in the query.' }
        ],
        ok: 0, why: 'The table has **' + n(ST.fact_rows) + '** rows for **' + n(GR.orders) + '** orders. To count orders you count `DISTINCT order_id`.'
      }),

      B.cmp({
        id: 'm1-cmp', t: 1, src: 'docs', title: 'A fact table and a dimension table',
        say: 'Almost every model is made of these two. Press Next to read them side by side.',
        cols: ['', 'Fact table', 'Dimension table'],
        hl: 1,
        rows: [
          ['What it holds', 'Numbers that you add up: quantity, amount, discount', 'Words that describe: the name, the city, the tier'],
          ['One row is', 'One event at the declared grain, such as an order line', 'One thing, such as a store or a product'],
          ['Size', 'Large, and it grows with every sale', 'Small, and it grows slowly'],
          ['Keys', 'A key for each dimension, and a key that says which row is which', 'One key that the fact points to'],
          ['In Brewline', '`fact_sales`, ' + n(ST.fact_rows) + ' rows', '`dim_store`, ' + ST.dim_store + ' rows. `dim_product`, ' + ST.dim_product + ' rows']
        ],
        steps: [
          { upto: 3, say: 'A fact holds what you measure and a dimension holds what you filter and group by. A report puts a dimension column in `GROUP BY` and a fact column in `SUM`.' },
          { upto: 5, say: 'The fact is large and the dimensions are small. That is why a bad join to a dimension is cheap to fix, and a bad fact is expensive.' }
        ]
      }),

      B.term({
        id: 'm1-term-star', t: 1, src: 'rec', title: 'Building the star of Brewline',
        say: 'I ran `star.py`. It builds four dimensions and the fact table from the source tables, checks the grain, and asks a question of the star and of the source.',
        lines: function () { return G.plain(X('star.run')); },
        after: 'The fact has **' + n(ST.fact_rows) + '** rows, the same as the lines in the source, and **' + ST.grain_repeats + '** rows repeat the grain. **' + ST.guest_orders + '** orders have no customer, and they point to customer **0**, the stand-in for guest checkout. The discount of the source, **' + n(ST.discount_source) + '** cents, is **' + n(ST.discount_fact) + '** in the fact. The star and the source tables gave the **same answer** to the question about regions and categories: two joins against three.',
        afterKind: 'tip',
        doneSay: 'Same answer, fewer joins.'
      }),

      B.code({
        id: 'm1-code-star', t: 1, src: 'rec', title: 'star.sql: four dimensions and a fact', file: 'star.sql', lang: 'sql', code: SQ,
        steps: [
          { say: 'The whole star is one SQL file. Each block has a name, and `star.py` runs them in order. Press Next.', lines: null },
          { say: '`dim_date` has one row for each **day** from 1 January to 10 April, with the key `20260131` style, the weekday and the month. A date dimension is built, not loaded.', lines: G.span(SQ, /^-- name: dim_date/, /t\(x\)\);$/) },
          { say: '`dim_store` and `dim_product` number the source rows with `row_number()`. That number is the **surrogate key**: it belongs to the warehouse, not to the source.', lines: G.span(SQ, /^-- name: dim_store/, /FROM products;$/) },
          { say: '`dim_customer` starts with a row of **key 0**, the stand-in for a customer who is unknown, such as a guest. Without it, a join would lose every guest order.', lines: G.span(SQ, /^-- name: dim_customer/, /FROM customers;$/) },
          { say: 'The fact joins each line to its order and to the **keys** of the dimensions. `COALESCE(c.customer_key, 0)` sends a missing customer to key 0.', lines: G.span(SQ, /^-- name: fact_sales/, /LEFT JOIN dim_customer c/) },
          { say: 'The order discount belongs to the **order**. Each line gets its share, rounded **down**, and the remainder goes to line 1, so the shares add up to the discount.', lines: G.span(SQ, /\(o\.discount_cents \* l\.qty/, /FROM base b JOIN rest r/) }
        ]
      }),

      B.bug({
        id: 'm1-bug3', t: 1, q: 'A report counts the orders of each tier. The stores say 2,000 orders and the report says fewer. Click the line that loses orders.',
        file: 'orders_by_tier.sql', lang: 'sql',
        code: 'SELECT c.tier, count(*) AS orders\nFROM orders o\nJOIN customers c ON c.customer_id = o.customer_id\nGROUP BY c.tier;\n',
        bad: [3],
        hint: 'What is the customer of a guest order?',
        why: 'A guest order has **no** `customer_id`, so the inner join finds no row and drops it: the report lost **' + n(ST.guest_orders) + '** of the **' + n(GR.orders) + '** orders. Keep them with a `LEFT JOIN` and a label for the unknown, or give the dimension a stand-in row, as `dim_customer` does with key 0.',
        fix: "SELECT coalesce(c.tier, 'unknown') AS tier, count(*) AS orders\nFROM orders o\nLEFT JOIN customers c ON c.customer_id = o.customer_id\nGROUP BY 1;\n",
        cheer: 'An unknown is still a row.'
      }),

      B.order({
        id: 'm1-ord', t: 1, q: 'Put the steps in order to model a new business process.',
        items: ['Name the business process, such as selling an order', 'Declare the grain in one sentence', 'Choose the dimensions that describe each row', 'Choose the measures and check which ones add up', 'Build it, and compare the totals with the source'],
        why: 'The grain comes before the columns. The dimensions and the measures follow from the sentence, and the totals of the source tell you that the build is right.'
      }),

      B.decide({
        id: 'm1-dec', t: 2, src: 'docs', title: 'Decision: one row for each order, or for each line?',
        scenario: 'Finance wants revenue by day. Marketing wants revenue by product category. The discount is given on the whole order, not on a line. There are two million orders a year and about five million lines.',
        opts: [
          { t: 'One fact at the grain of the order line, with the order discount split across the lines', d: 'Every question about product, store, day and customer can be answered, and the pieces add up to the order.', lose: 'You need a rule for the split, and a reader must know that the discount of a line is a share.' },
          { t: 'One fact at the grain of the order', d: 'Simple: one row for each order, and no split.', lose: 'No question about products can ever be answered from it.' },
          { t: 'Both, in two fact tables', d: 'Order questions are fast, and product questions are possible.', lose: 'Two facts to keep equal, and someone will add them up together.' }
        ],
        pick: 0,
        why: 'The line is the lowest grain that was sold, and any higher grain can be added up from it. In the recording the discount of the source was **' + n(ST.discount_source) + '** cents and the fact held **' + n(ST.discount_fact) + '** after the split: each share is rounded down and the remainder goes to line 1. The choice is a design judgement from documentation.',
        when: 'When nobody will ever ask about products, for example a table of payments for finance, the order grain is enough.'
      }),

      B.incident({
        id: 'm1-inc', t: 1, src: 'rec', title: 'Incident: the chart shows 2.5 times the orders that the stores report', time: '09:20',
        alert: '**The orders chart shows 5,000 orders for the quarter, and the stores report 2,000.** The chart counts the rows of `fact_sales`. The revenue on the next chart is right. Nothing failed.',
        clues: ['The chart uses `count(*)`', 'The fact has one row for each order line', 'The revenue matches the source'],
        opts: [
          { t: 'Count `DISTINCT order_id`, and write the grain on the dashboard', fb: '' },
          { t: 'Divide the count by 2.5', fb: 'The number of lines is not the same for every order.' },
          { t: 'Delete the repeated rows of each order', fb: 'They are not repeats. Each row is a different line, and the revenue needs them.' },
          { t: 'Add an `orders` column to the fact', fb: 'A column that repeats in every line has the same problem.' }
        ],
        best: 0,
        why: 'The recording shows it: `order_lines` has **' + n(GR.lines) + '** rows, `orders` has **' + n(GR.orders) + '**, and `order_id` repeats in **' + n(GR.lines_repeat_order) + '** orders. The grain of the fact is the line, so `count(*)` counts lines.',
        checks: [
          ['Compare with the source', 'The chart says 5,000 and the stores say 2,000. The revenue matches.'],
          ['Read the grain', 'The fact has one row for each line.'],
          ['Read the query', 'It counts rows with `count(*)`.'],
          ['Fix and prevent', 'Count distinct orders, and write the grain next to every chart.']
        ],
        tell: 'The chart counted rows of a table whose grain is the order line, so it counted lines and not orders. I changed it to count distinct order ids, and I added the grain to the description of the table so that the next chart does not repeat it.',
        prevent: ['Write the **grain** on every fact table', 'Count the **thing you mean**, not the rows', 'Add a **test** that compares the order count with the source']
      }),

      B.qa({
        id: 'qa-grain', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is the grain of a fact table, and why do you declare it first?',
        pts: ['One sentence: what one row is', 'It decides what you can ask', 'Check it with a key that never repeats', 'Declare it before the columns'],
        short: 'The **grain** is what one row of the fact table stands for, said in one sentence: in my model, **one order line**. I declare it first because it decides everything else: which dimensions describe a row, which measures make sense, and which questions can be answered. I check it with a query: group by the key and look for **repeats**. In my run `(order_id, line_no)` repeated nowhere, and `order_id` repeated in **' + n(GR.lines_repeat_order) + '** orders, so a `count(*)` counted **' + n(GR.lines) + '** lines and not **' + n(GR.orders) + '** orders. A fact at a **higher** grain cannot give back the lines, and a fact at the **lowest** grain can always be added up to a higher one.',
        fu: [['What if the grain changes later?', 'You build a second table at the new grain. Changing the meaning of a table in place breaks every report that reads it.'], ['Two grains in one table?', 'Never. A row must mean one thing.']],
        trap: 'Mixing two grains in one table.',
        real: 'Describe a table whose grain was unclear.'
      }),

      B.qa({
        id: 'qa-star', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is a star schema, and when would you not use one?',
        pts: ['A fact in the middle, dimensions around', 'Few joins, easy to read', 'Dimensions are denormalized', 'Not for every system'],
        short: 'A **star schema** has one **fact** table in the middle, with a key for each **dimension** around it. Reports join the fact to the dimensions they need and add up the measures. It is easy to read, and it needs few joins: in my run the same question took **2** joins on the star and **3** on the source tables, with the same answer. The dimensions are **denormalized**: the region sits on the store row, and the category on the product row. I would not use it for the raw landing of data, where I keep the source as it came, and I would not force it on a question that is not about events and their descriptions, for example a graph of relationships. This comes from experience and documentation.',
        fu: [['Star or snowflake?', 'A snowflake splits a dimension in several tables. It saves a little space and costs joins, so I start with the star.'], ['Where do you build it?', 'In the warehouse, after the raw and the clean layers.']],
        trap: 'Joining dimensions to each other.',
        real: 'Describe a star that you built or used.'
      }),

      B.qa({
        id: 'qa-additive', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is an additive measure? Name one that is not.',
        pts: ['Adds up across every dimension', 'Semi-additive: not across time', 'Not additive: ratios and averages', 'Keep the parts, divide last'],
        short: 'An **additive** measure can be added up across **every** dimension and gives the right total: the amount of a line, the quantity, the discount. A **semi-additive** measure adds up across some dimensions but not across **time**, such as a stock balance: adding thirty daily balances gives a meaningless number. A **non-additive** measure never adds up: a ratio, an average, a distinct count. In my run the 12 store averages gave **' + n(GR.avg_of_avgs) + '** where the true average was **' + n(GR.avg_order) + '**, and the customers of each store added up to **' + n(GR.customers_summed) + '** for **' + n(GR.customers) + '** customers. I keep the **parts**, the sum and the count, in the fact, and I **divide last**.',
        fu: [['How do you store a ratio?', 'Store the numerator and the denominator as two additive measures, and divide in the report.'], ['Distinct customers?', 'Count them at the lowest grain, or keep a table of the customers for the period.']],
        trap: 'Averaging averages.',
        real: 'Describe a number that was wrong because it was added.'
      }),

      B.qa({
        id: 'qa-surrogate', t: 2, tag: 'Modeling', secs: 45,
        q: 'Why does a dimension have a surrogate key, and what is key 0 for?',
        pts: ['The warehouse owns the key', 'The source key can change or be missing', 'Needed for history', 'Key 0 is the unknown member'],
        short: 'A **surrogate key** is a number that the warehouse makes for each dimension row, so the fact does not depend on the key of the source. It is the same when two sources use different ids, it survives a change in the source, and it is the only way to keep **several versions** of one customer, which mission 3 does. Key **0** is the **unknown member**: **' + n(ST.guest_orders) + '** orders had no customer, and without a stand-in row an inner join would have lost them. I keep the source key as a column too, for lookups and for tests.',
        fu: [['Natural key or surrogate key?', 'A natural key from the source is fine when it is stable and unique. History and unknown members need a surrogate.'], ['Do you use a hash instead of a number?', 'A hash of the business key is stable when rows arrive in any order. Mission 3 shows why that matters.']],
        trap: 'Dropping orders with an inner join.',
        real: 'Describe how you handled a missing dimension row.'
      }),

      B.qa({
        id: 'qa-discount', t: 2, tag: 'Modeling', secs: 60,
        q: 'The discount belongs to the whole order. How do you put it in a fact at the grain of the line?',
        pts: ['Split it across the lines', 'Pro rata by amount', 'Round down, remainder on one line', 'Check the total against the source'],
        short: 'I **allocate** it. Each line gets a share of the order discount in proportion to its amount, rounded **down** to a whole cent, and the **remainder** goes to one line, here line 1, so the shares add up **exactly**. Then I compare: the source had **' + n(ST.discount_source) + '** cents of discount and the fact held **' + n(ST.discount_fact) + '**. I write the rule on the table, because a reader will see a discount on a line that nobody typed. The alternative is a separate fact for order-level amounts at the grain of the order, and I avoid it when it makes people add two facts together.',
        fu: [['Why not divide equally?', 'A cheap line would get as much discount as an expensive one, and net revenue by product would be wrong.'], ['What about tax and shipping?', 'The same rule. Allocate, and reconcile to the order.']],
        trap: 'A rounded share that loses a cent.',
        real: 'Describe an amount that you had to allocate.'
      }),

      B.recap({
        id: 'm1-recap', n: 1, badge: 'Star Builder', color: '#D9F99D',
        pts: [
          'The **grain** is what one row means. The same sales were **' + n(GR.orders) + '**, **' + n(GR.lines) + '**, **' + n(GR.store_day) + '** or **' + n(GR.customer_month) + '** rows, depending on the grain.',
          'Check a grain with a query for **repeated keys**. `order_id` repeated in **' + n(GR.lines_repeat_order) + '** orders of the lines, and `(order_id, line_no)` repeated **' + GR.pair_repeats + '** times.',
          '**Money adds up** (**' + n(GR.sum_lines) + '** at every grain). **Averages and distinct counts do not**: **' + n(GR.avg_of_avgs) + '** against **' + n(GR.avg_order) + '**.',
          'A **star** has a fact with a key for each dimension. Key **0** is the unknown member, and it kept **' + n(ST.guest_orders) + '** guest orders.',
          'An order discount is **split across the lines**, rounded down, with the remainder on one line: **' + n(ST.discount_fact) + '** cents, the same as the source.'
        ],
        lines: [
          'I say the grain before I write a column.',
          'I count what I mean, and I divide last.',
          'I give the unknown a row.'
        ]
      })
    ]
  });
})();
