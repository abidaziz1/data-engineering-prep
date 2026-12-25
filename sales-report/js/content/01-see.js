/* Mission 1: see one order become two rows, and fix the number by hand. No code. */
(function () {
  var B = LAB.b, S = LAB.sales, P = S.set('three').tables.payments.filter(function (r) { return r[1] === 1004; });
  S.expect(P.length === 3, 'order 1004 has three payments in the changed data');
  var three = S.ready('total', 'Keep the join as it is').rows.three[0][0];
  S.expect(three === 197.5, 'a join with three payments for order 1004 gives 197.50');       /* 127.00 + 18.50 + 2 x 26.00 */

  LAB.addChapter({
    id: 'm1', n: 1, noIntro: true, title: 'Find the order that counts twice', short: 'Find it', blurb: 'One order, two payments, two rows. No code.', minutes: 5,
    scenes: [
      B.widget({ id: 'm1-see', t: 1, src: 'rec', kind: 'twice', title: 'The dashboard is 18.50 too high' }),
      B.widget({ id: 'm1-pick', t: 1, src: 'rec', kind: 'pick', task: true, title: 'Fix the number without code' }),
      B.talk({
        id: 'm1-grain', t: 1, src: 'rec', title: 'What does one row stand for?', cols: 1,
        say: 'You fixed it. Now the idea behind it, in three short steps.',
        items: [
          ['In the table `orders`, one row is one order', 'Order 1002 has **one** row. Its total is 18.50. You can add this column safely.', 'One row is one order.'],
          ['In the table `payments`, one row is one payment', 'Order 1002 has **two** rows here: 10.00 and 8.50. That is right too. The customer paid two times.', 'One row is one payment.'],
          ['Put them together, and one row is one payment again', 'The order total 18.50 is now written on **both** rows. Add the column, and you add it two times.\n\nWhat one row stands for has a name: the ==grain== of the table. Ask it every time: **what is one row here?**', 'The word for this is grain. It means: what one row stands for.']
        ]
      }),
      B.quiz({
        id: 'm1-q', t: 1, q: 'Order 1004 costs 26.00. The customer pays it in three parts: 10.00, 10.00 and 6.00. The report joins orders to payments and adds the order totals. How much does order 1004 add to the report?',
        opts: [
          { t: '26.00', fb: 'That is what the shop sold. The report adds the total one time for each payment row.' },
          { t: '78.00', fb: '' },
          { t: '52.00', fb: 'That would be two rows. This order has three payment rows.' },
          { t: '0.00', fb: 'The order has payments, so it has rows in the report.' }
        ],
        ok: 1, why: 'Three payments make three rows, and each row carries 26.00. 3 x 26.00 is **78.00** for a sale of 26.00. I ran it: the report said ' + S.money(three) + ' that day, and the register said 127.00.'
      }),
      B.recap({
        id: 'm1-recap', n: 1, badge: 'Row Reader', color: '#FDE68A',
        pts: ['The register says 127.00. The dashboard said 145.50. Order 1002 was in the report two times.', 'The order has one total and two payments. The join wrote one row for each payment.', '**Grain** means: what one row stands for.', 'A right total can still hide wrong rows. Look at the rows too.'],
        lines: ['One order is one sale, however the customer pays.', 'Before I add a column, I ask what one row stands for.']
      })
    ]
  });
})();
