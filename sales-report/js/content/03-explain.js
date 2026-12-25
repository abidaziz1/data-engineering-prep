/* Mission 3: say it in one sentence, then do it again with shipping charges. */
(function () {
  var B = LAB.b, S = LAB.sales, m = S.money, T = S.task('shipping');
  S.expect(T.startRows[0][0] === 26 && T.expect.ship[0][0] === 15, 'the shipping report says 26.00 and the right number is 15.00');
  S.expect(T.ready[0].rows.ship[0][0] === 12, 'DISTINCT gives 12.00 for the shipping charges');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Explain it, then do it again', short: 'Explain', blurb: 'One sentence for your manager, and the same mistake on new data', minutes: 8,
    goals: ['Explain the mistake in one sentence', 'Fix the same mistake on data you have not seen', 'Show that a fix is right before you ship it'],
    say: 'You fixed one number. Now show that you own the idea. Explain it to a person, and then find the same mistake in a new place.',
    scenes: [
      B.qa({
        id: 'm3-say', t: 1, tag: 'Joins', secs: 20, shortLabel: 'One good sentence',
        say: 'Your manager is not a data person. Explain the mistake in one sentence. Say it out loud where nobody listens, or write it down. Any language is fine.',
        q: 'The dashboard said 145.50 and the register said 127.00. What went wrong? Tell me in one sentence.',
        pts: ['One order was counted two times', 'It had two payments, so the report had two rows for it', 'The extra money is 18.50, the price of that order', 'What you changed: every order has one row now'],
        short: '"Order 1002 was paid in two parts, so the report had two rows for it and counted its 18.50 twice. I changed the report to use one row for each order, and now it agrees with the register at 127.00."\n\nYour own words are better than mine. Check only that the four points below are there.',
        fu: [['How do you know that no other order is counted twice?', 'I counted the rows and the different order numbers. The old report had 10 rows for 9 orders. The new one has 9 rows for 9 orders.'], ['Could this happen again next week?', 'Yes, on any order that is paid in parts. So I would add a check that stops the report when an order number appears two times.']],
        trap: 'Saying "there were duplicates in the data". Nothing in the data was wrong. The customer really paid two times. The report asked the wrong question of it.',
        real: 'Think of a number at your own work that two people report differently. What is one row in each report?'
      }),
      B.widget({
        id: 'm3-ship', t: 1, src: 'rec', kind: 'sqltask', key: 'shipping', task: true, title: 'Skill check: the shipping total',
        q: 'The shipping report says 26.00. The customers paid 15.00 for shipping. Fix the query.',
        lead: 'This is new data. An online order has one shipping charge and one or more lines, one for each product. Return one row with one column, `shipping`.',
        say: 'Here is a new report with an old mistake. No payments this time. Read the two tables, find what one row is, and fix the query. Try it without a hint first.',
        hints: ['How many rows does order 2002 have in `order_lines`? How many shipping charges does it have?', 'The charge lives in `online_orders`, one time for each order. Does this report need the lines?'],
        wrong: function (c) {
          var v = c.rows.length === 1 ? c.rows[0][0] : null;
          if (v === 26) return 'Still 26.00. Order 2002 has three lines, so its charge of 4.00 is added three times.';
          if (v === 12) return '12.00 is too low. Orders 2001 and 2003 both paid 3.00, and `DISTINCT` kept only one of them. This is the trap of the last mission.';
          if (v === 19) return '19.00 has the cancelled order in it. Keep the paid orders only.';
          return 'The customers paid 15.00. Open the rows above and add the charges of the paid orders by hand.';
        },
        almost: 'It is right for this page and wrong after a small change. Read the first wrong case.',
        why: 'Each charge counts one time, also when a customer adds a product, when two orders pay the same charge, and when a charge is not known yet.',
        later: 'Your query needs a line before it counts the charge. Reading `online_orders` alone does not.',
        how: 'It is the same idea as before: read the table where one row is one order.',
        cheer: 'You used the idea on data you had not seen. That is the skill check of this case.'
      }),
      B.order({
        id: 'm3-prove', t: 1, title: 'Prove the fix', q: 'You changed a report at work. Put the steps in the order that proves the fix.',
        items: ['Write down the number you expect, from a source you trust', 'Count the rows and the different order numbers in the report', 'Change the query so that one row is one order', 'Compare the new total with the number you wrote down', 'Try the query on changed data, such as a second order with the same price', 'Add a check that stops the report if an order appears two times'],
        why: 'Write the expected number first, or you will believe the number you get. Find the wrong rows before you change anything. Then compare, test on changed data, and leave a check behind for the day you are on holiday.'
      }),
      B.recap({
        id: 'm3-recap', n: 3, badge: 'Explainer', color: '#C7D2FE',
        pts: ['A good explanation names the order, the two rows and the amount.', 'Shipping charges, discounts and fees belong to the order. Joining the lines repeats them.', 'Prove a fix with a number you trust, a row count and changed data.', 'Leave a check behind.'],
        lines: ['I compared it with the register, and I counted rows and different orders.', 'The charge belongs to the order, so I add it at the level of the order.']
      })
    ]
  });
})();
