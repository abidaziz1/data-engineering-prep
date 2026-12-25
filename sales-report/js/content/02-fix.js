/* Mission 2: the same fix in SQL, and the fix that only looks right. */
(function () {
  var B = LAB.b, S = LAB.sales, m = S.money;
  var JOIN = S.sql('join'), BEF = S.shown('before'), P = S.shown('prices'), L = S.shown('late');
  S.expect(BEF.join === 145.5 && BEF.right === 127 && P['18.50'].distinct === 127 && P['18.50'].right === 145.5, 'the numbers of the case');
  S.expect(L.right === 142 && L.inner === 127, 'a late payment drops out of an inner join');
  var BUG = ['SELECT o.store_id,', '       COUNT(*)     AS orders,', '       SUM(o.total) AS sales', 'FROM orders o', 'JOIN payments p', '  ON p.order_id = o.order_id', "WHERE o.status = 'paid'", 'GROUP BY o.store_id;'].join('\n');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Fix it with SQL', short: 'Fix it', blurb: 'Change one real query, and test the tempting fix', minutes: 9,
    goals: ['Read the query behind the report', 'Change it so that every order counts one time', 'Say why `SUM(DISTINCT total)` is a trap'],
    say: 'Now the same fix in SQL. You will read the query of the report, change it, and run it in your browser. New to SQL? Read along. You can choose a ready query in place of typing.',
    scenes: [
      B.sql({
        id: 'm2-query', t: 1, src: 'rec', title: 'The query behind the dashboard', file: 'sales_report.sql', code: JOIN, ctx: { wh: 'DuckDB', db: 'brewline' },
        result: { cols: ['sales'], rows: [[m(BEF.join)]], msg: '1 row' },
        steps: [
          { say: 'This is the query that the dashboard runs. It has four lines. We read them one by one.' },
          { say: 'FROM says where the rows come from: the table `orders`. The letter `o` is a short name for it.', lines: S.span(JOIN, /^FROM/) },
          { say: 'JOIN looks for every payment with the same order number. Two payments give two rows. **This line makes the extra row.**', lines: S.span(JOIN, /^JOIN/) },
          { say: 'WHERE keeps the paid orders only.', lines: S.span(JOIN, /^WHERE/) },
          { say: 'SUM adds the column `total` over all rows that are left. It cannot know that two rows belong to one order.', lines: S.span(JOIN, /^SELECT/) },
          { say: 'Press Run. The answer is 145.50, and there is no error message. A wrong number looks the same as a right one.', run: true }
        ],
        note: 'These rows were recorded on DuckDB, PostgreSQL and SQLite. All three said 145.50.'
      }),
      B.widget({
        id: 'm2-fix', t: 1, src: 'rec', kind: 'sqltask', key: 'total', task: true, title: 'Your turn: make the total 127.00',
        q: 'Change the query so that every paid order counts one time.',
        lead: 'The register says **127.00**. Return one row with one column, `sales`.',
        say: 'Your turn. Change the query and press Run. If you get stuck, take a hint. If you do not want to type, choose a ready query.',
        hints: ['Which of the two tables knows the total of an order? Does this report need the other one?', 'The total lives in `orders`, and each order has one row there. Try the query with no JOIN line.', 'Keep three parts: `SELECT SUM(total) AS sales`, `FROM orders`, `WHERE status = \'paid\'`.'],
        wrong: function (c) {
          var v = c.rows.length === 1 ? c.rows[0][0] : null;
          if (c.rows.length > 1) return 'Your query returns ' + c.rows.length + ' rows. The report needs one number, so add the totals with SUM and leave out GROUP BY.';
          if (v === 145.5) return 'Still 145.50. Order 1002 still has two rows, because the query still joins the payments.';
          if (v === 156 || v === 164 || v === 168) return 'This is more than the register says. Do you still keep only the paid orders?';
          return 'The register says 127.00. Open the rows above and look for the orders that your query leaves out or counts twice.';
        },
        almost: 'The number is right today and wrong on a changed table. Read the first wrong case, and ask what your query does with those rows.',
        why: 'It counts each paid order one time: with a second order of 18.50, with three payments, with a cancelled order, with a missing total, and on an empty day.',
        later: 'Your query needs a payment row before it counts a sale. Mission 4 on the path "Go deeper" is about this choice.',
        cheer: 'That is the whole skill.'
      }),
      B.widget({ id: 'm2-tempt', t: 1, src: 'rec', kind: 'tempt', title: 'The quick fix that looks right' }),
      B.cmp({
        id: 'm2-ways', t: 1, src: 'rec', title: 'Four fixes, side by side',
        say: 'Three of these fixes hold. One is a trap. The last column shows a day on which a paid order of 15.00 still waits for its payment row. Press Next to read them.',
        cols: ['Fix', 'What one row is', 'A second order of 18.50', 'A payment that is late'],
        rows: [
          ['Read `orders` only', 'One order', m(P['18.50'].right) + ', correct', m(L.right) + ', correct'],
          ['Join, and keep an order `WHERE EXISTS` a payment', 'One order', m(P['18.50'].right) + ', correct', m(L.inner) + ', leaves the order out'],
          ['Add up the payments for each order first, then join', 'One order', m(P['18.50'].right) + ', correct', m(L.inner) + ' with JOIN, ' + m(L.left) + ' with LEFT JOIN'],
          ['`SUM(DISTINCT total)`', 'One payment, still', m(P['18.50'].distinct) + ', **wrong**', 'Right only while no two orders cost the same']
        ],
        steps: [
          { upto: 1, say: 'The first fix is the simplest one. The report does not need the payments, so it does not read them.' },
          { upto: 3, say: 'Use one of these when the report needs something from the payments too. They bring the payments down to one row for each order before the join, or only ask if one exists.' },
          { upto: 4, say: 'The trap changes how the numbers are added. The rows are still wrong. Fix the rows, and the sum takes care of itself.' }
        ],
        pick: 'Take the simplest query that answers the question. The question was "what did we sell?", and the table `orders` knows that alone.'
      }),
      B.bug({
        id: 'm2-bug', t: 1, title: 'Bug hunt: sales for each store', q: 'A colleague made a report for each store. Store 1 shows 100.50, and its register says 82.00. Choose the line that makes an order appear more than one time.',
        file: 'store_sales.sql', lang: 'sql', code: BUG, bad: [S.span(BUG, /^JOIN/)[0], S.span(BUG, /ON p/)[0]],
        hint: 'Which line brings in a table where one order can have more than one row?',
        why: 'The join to `payments` writes one row for each payment. Order 1002 belongs to store 1, so store 1 gets 18.50 too much: 100.50 in place of 82.00. `COUNT(*)` is wrong too. It says 6 orders, and store 1 sold 5.',
        fix: ['SELECT store_id,', '       COUNT(*)   AS orders,', '       SUM(total) AS sales', 'FROM orders', "WHERE status = 'paid'", 'GROUP BY store_id;'].join('\n'),
        cheer: 'You saw it in a new query.'
      }),
      B.recap({
        id: 'm2-recap', n: 2, badge: 'Number Fixer', color: '#BBF7D0',
        pts: ['A join writes one row for each match. Two payments give two rows.', 'Read only the tables that the question needs.', 'If you need the payments, bring them to **one row for each order** first.', '`SUM(DISTINCT total)` throws away real orders that cost the same.', 'No error message appears. You have to compare the number with one you trust.'],
        lines: ['The join changed what one row stands for, so the sum counted an order twice.', 'I fix the rows first, and then I add them up.']
      })
    ]
  });
  var st = S.task('stores').startRows.filter(function (r) { return r[0] === 1; })[0], ok = S.task('stores').expect.base.filter(function (r) { return r[0] === 1; })[0];
  S.expect(st[1] === 6 && st[2] === 100.5 && ok[1] === 5 && ok[2] === 82, 'store 1 shows 6 orders and 100.50 after the join, and 5 orders and 82.00 without it');
})();
