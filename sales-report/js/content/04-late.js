/* Mission 4: a paid order whose payment has not arrived. Two numbers for each store, the uniqueness check and the gate. */
(function () {
  var B = LAB.b, S = LAB.sales, m = S.money, L = S.shown('late'), ST = S.task('stores'), TW = S.shown('twice'), U = S.task('unique');
  var LATE = S.set('late').tables;
  S.expect(TW.rows === 18 && TW.orders === 9 && TW.total === 254 && TW.copies.length === 9, 'a doubled refresh has 18 rows for 9 orders and 254.00');
  S.expect(ST.ready[1].bad.join() === 'late' && ST.ready[3].bad.indexOf('three') >= 0, 'the inner join fails on the late payment and DISTINCT on three payments');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'A sale whose payment is late', short: 'Late', blurb: 'Sales and payments for each store, and a gate for bad nights', minutes: 14,
    goals: ['Say what a report should do with a sale whose payment has not arrived', 'Return sales and payment counts for each store without losing or repeating an order', 'Choose the checks that stop a bad refresh'],
    say: 'Order 1013 is paid at the till. Its payment row arrives tomorrow. Is it a sale today? The answer changes which join you write.',
    scenes: [
      B.rows({
        id: 'm4-late', t: 1, src: 'rec', title: 'Order 1013 has no payment row yet',
        steps: [
          { say: 'The last row is new. Order 1013: store 3, paid, 15.00. The register counts it, so the register says ' + m(L.right) + ' now.', tabs: [{ layer: 'ORDERS', name: 'orders (the last four rows)', c: 'stg', cols: S.cols('orders'), rows: S.rows('late', 'orders', -4), trk: 3 }], notes: ['The order system sends its rows every hour.'] },
          { say: 'Look for order 1013 in the payments. It is not there. The payment company sends its file tomorrow morning.', tabs: [{ layer: 'PAYMENTS', name: 'payments (the last three rows)', c: 'int', cols: S.cols('payments'), rows: S.rows('late', 'payments', -3) }], notes: ['Two systems, two delivery times. This is normal.'] },
          { say: 'A query that joins the payments with a plain JOIN drops the order. The report says ' + m(L.inner) + ', and 15.00 of real sales are missing. A LEFT JOIN keeps the order and leaves the payment empty: ' + m(L.left) + '.', tabs: [{ layer: 'REPORT', name: 'sales total', c: 'mart', cols: ['query', 'total', 'order 1013'], rows: [['register', m(L.right), 'counted'], ['JOIN', m(L.inner), 'dropped'], ['LEFT JOIN', m(L.left), 'counted']], trk: 1 }], notes: ['The payments are at one row for each order here, so nothing is counted twice.'] }
        ]
      }),
      B.quiz({
        id: 'm4-q', t: 1, q: 'The report must count every paid order, also when its payment is late. Payments have one row for each order now. Which join do you write between orders and payments?',
        opts: [
          { t: 'JOIN, because it is the safe default', fb: 'A plain JOIN keeps only orders that have a payment. Order 1013 disappears.' },
          { t: 'LEFT JOIN from orders to payments', fb: '' },
          { t: 'LEFT JOIN from payments to orders', fb: 'This keeps every payment. Order 1013 has no payment, so it is still missing.' },
          { t: 'CROSS JOIN', fb: 'This pairs every order with every payment. The total explodes.' }
        ],
        ok: 1, why: 'LEFT JOIN keeps every row of the table on its left side. Put the table that you must not lose on the left: `orders`. The payment columns are NULL for order 1013 until the row arrives.'
      }),
      B.widget({
        id: 'm4-stores', t: 2, src: 'rec', kind: 'sqltask', key: 'stores', task: true, title: 'Sales and payments for each store',
        q: 'Return one row for each store: `store_id`, `paid_orders`, `sales`, `payments`.',
        lead: 'Count paid orders only. A store with no sales shows 0, 0 and 0. A late payment must not remove a sale. `payments` is the number of payment rows of the paid orders.',
        say: 'Now you need numbers from both tables, so you cannot drop the join. I test your query on six versions of the tables. One has a late payment, one has a payment that belongs to no order.',
        hints: ['Three tables, three grains: a store, an order, a payment. Bring the lower ones up before you join.', 'First make one row per order from the payments: `SELECT order_id, COUNT(*) AS n FROM payments GROUP BY order_id`.', 'Start FROM stores and use LEFT JOIN. A store or an order without a match gives NULL. `COALESCE(x, 0)` turns it into 0.'],
        wrong: function (c) {
          if (c.rows.length === 3) return 'Store 3 is missing. It sold nothing, and the report must still show it with zeros.';
          var one = c.rows.filter(function (r) { return +r[0] === 1; })[0];
          if (one && +one[1] === 6) return 'Store 1 shows 6 orders. It sold 5. Order 1002 has two payment rows, and the join repeats it.';
          var three = c.rows.filter(function (r) { return +r[0] === 3; })[0];
          if (three && three.some(function (v) { return v === null; })) return 'Store 3 sold nothing. The report asks for 0, and your query returns NULL.';
          if (three && +three[1] === 1) return 'Store 3 shows one order. `COUNT(*)` counts the row, also when the order side is empty. Order 1005 of store 3 was cancelled.';
          return 'Compare the marked rows. Ask for each one: did I lose a row, or did I repeat one?';
        },
        almost: 'It is right today. Open the wrong case, and find the row that your join lost or repeated.',
        why: 'Each table came to the grain of the next one before the join, so nothing repeats. LEFT JOIN keeps stores and orders that have no match.',
        how: 'One subquery for each number is right too, and easier to read for some people. Both hold on all six versions.',
        cheer: 'Six versions, no lost sale.'
      }),
      B.widget({
        id: 'm4-unique', t: 2, src: 'rec', kind: 'sqltask', key: 'unique', task: true, title: 'Write the check: does an order repeat?',
        q: 'The table `report` holds one row for each order, or so we hope. Return each `order_id` that appears more than one time, with the number of `copies`.',
        lead: 'A good report returns no rows. This is how data tests work: the query looks for mistakes, and an empty answer means that the test passed.',
        say: 'Tomorrow somebody will add a join again. Write the check that catches it. It returns the bad rows, so an empty answer is good news.',
        hints: ['GROUP BY gives one row for each order number. You want only the groups with more than one row.', 'A condition on a group goes in HAVING, after GROUP BY.'],
        wrong: function (c) { return c.rows.length > 1 ? 'Your check returns ' + c.rows.length + ' rows. Only order 1002 repeats. Keep the groups with more than one row.' : 'Order 1002 is in the report two times, so the answer is one row: 1002 and 2.'; },
        almost: 'Two different orders can cost the same. The check has to look at the order number.',
        why: 'It finds an order that is there two or three times, stays quiet for two orders with the same price, and returns nothing for an empty report. Another check has to notice the empty one.',
        cheer: 'In dbt this check is one word: unique.'
      }),
      B.widget({ id: 'm4-gate', t: 2, src: 'rec', kind: 'gate', task: true, title: 'Build the gate that stops a bad refresh' }),
      B.decide({
        id: 'm4-dec', t: 2, title: 'Decision: Wednesday, and one payment is late',
        scenario: 'It is 06:00. The refresh has 10 orders and 142.00. The register agrees. One order has no payment row yet. The finance team opens the dashboard at 08:00. What do you do?',
        opts: [
          { t: 'Publish the sales, and show "1 order waits for its payment" next to the total', d: 'The number is right, and the gap is visible.', lose: '' },
          { t: 'Stop the refresh until every payment is there', d: 'No open question on the dashboard.', lose: 'A payment is late almost every day. The dashboard would show old numbers most mornings, for a total that was right.' },
          { t: 'Leave the order out until its payment arrives', d: 'Sales and payments always agree.', lose: 'The report would say 127.00 while the shop sold 142.00. And the total of Wednesday would change on Thursday, with no note.' },
          { t: 'Write a payment row by hand', d: 'All checks turn green.', lose: 'You would invent data. Tomorrow the real row arrives, and the order has two payments.' }
        ],
        pick: 0,
        why: 'Sales and payments answer two questions. The sale is known, so publish it. The payment is open, so count it and show it. Stop the refresh for a wrong number, and not for a late one.',
        when: 'If the report is about money received, for example for the bank, turn it around: count the payments, and list the orders without one.'
      }),
      B.qa({
        id: 'm4-say', t: 2, tag: 'Data quality', secs: 60,
        q: 'You built the report of sales for each store. Which checks run before it is published, and why those?',
        pts: ['Every order number appears one time', 'No paid order is missing, compared with the order system', 'The total agrees with a source outside the report', 'Late payments are counted and shown, and do not stop the report', 'What happens when a check fails: keep the old table and tell the owner'],
        short: 'Three checks stop the refresh. An order number may appear only once, which catches a join that repeats rows. Every paid order from the order system must be there, which catches a load that stopped early. And the total must match the register. I need the first two because a repeated order and a missing one with the same price cancel out in the total.\n\nA late payment does not stop it. The sale is real, so I publish it and show how many orders wait for a payment.\n\nThe refresh writes to a new table and swaps it in only when the checks pass. If one fails, readers keep the numbers of yesterday with a date on them, and the owner gets a message with the failing order numbers.',
        fu: [['The register is wrong one day. What then?', 'The check still tells you that two sources disagree. I compare order by order, find the difference, and write down which source was right. I do not loosen the check.'], ['How much difference do you allow?', 'None for a count of orders. For money I allow one cent when currencies are converted, and I say why in the check.'], ['Who gets the message?', 'The team that owns the table, with the failing rows in it. A message without rows makes somebody start from zero at 6 in the morning.']],
        trap: 'Only comparing totals. On Saturday order 1002 was there twice and order 1013 was missing. Both cost 18.50, so the total was right.',
        real: 'Name one check that you have today, and the mistake that made somebody write it.'
      }),
      B.incident({
        id: 'm4-inc', t: 3, time: '07:15', title: 'Incident: the total is exactly double',
        alert: 'The dashboard says ' + m(TW.total) + '. The register says 127.00. Nobody changed a query. The log shows that the refresh failed at 02:10, on its last step, and ran again at 02:15.',
        clues: ['The number is exactly two times the right one.', 'No new join was added.', 'The refresh adds its rows to the table with INSERT.'],
        opts: [
          { t: 'Look for a new join to the payments', fb: 'A join repeats only the orders with more than one payment. Here every order is doubled.' },
          { t: 'Count how many times each order number is in the report', fb: '' },
          { t: 'Divide the dashboard by two', fb: 'It hides the problem. The next retry makes it three times.' },
          { t: 'Run the refresh again', fb: 'It would add the same rows a third time.' }
        ],
        best: 1,
        why: 'Exactly double points to a load that ran two times. One query proves it: every order number has two copies. I ran it: ' + TW.rows + ' rows for ' + TW.orders + ' orders.',
        checks: [['Count rows and different orders', TW.rows + ' rows, ' + TW.orders + ' orders.'], ['Count the copies of each order', 'All ' + TW.copies.length + ' orders have 2 copies. After a join, only order 1002 would.'], ['Read the log of the refresh', 'The first run wrote its rows, then failed on the last step. The second run wrote them again.']],
        tell: 'One morning a sales total was exactly double. Exactly double made me think of a load that ran twice, so I counted copies for each order and found two for all of them. The first run had written its rows before it failed. I removed the second copy, and changed the refresh to replace the day in one transaction. I ran it twice on purpose, and the total stayed at 127.00.',
        prevent: ['Replace the rows of the day, and do not append them.', 'Write and check in a new table, then swap.', 'Keep the check that an order number appears one time. It catches both mistakes.']
      }),
      B.recap({
        id: 'm4-recap', n: 4, badge: 'Gate Keeper', color: '#FBCFE8',
        pts: ['Put the table that you must not lose on the left of a LEFT JOIN.', 'Bring each table to the grain of the next one before you join.', 'A check returns the bad rows. An empty answer means that it passed.', 'Totals can agree while rows are wrong. Check the order numbers.', 'Stop the report for a wrong number. Show a late one.'],
        lines: ['The sale is real today, and I show that its payment is open.', 'A repeated order and a missing one can cancel out, so I check keys and totals.']
      })
    ]
  });
})();
