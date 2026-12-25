/* The words of this case, each with one plain sentence and, where rows say it better, "Show me with rows".
   shared/js/app.js puts them at the foot of a screen, closed. You open a word where you are, and you stay on the same step.
   Every value comes from js/real.js. */
(function () {
  var LAB = window.LAB, S = LAB.sales, m = S.money;
  var o = S.rows('base', 'orders'), p = S.rows('base', 'payments'), pay = p.filter(function (r) { return r[1] === '1002'; }), two = o.filter(function (r) { return r[0] === '1002'; })[0], ca = S.rows('late', 'orders', -1)[0];
  var twin = S.rows('same', 'orders', -1)[0];
  S.expect(pay.length === 2 && two[3] === '18.50' && twin[3] === '18.50' && ca[0] === '1013', 'order 1002 has two payments, a second order costs 18.50, and order 1013 is late');
  LAB.words = {
    list: {
      row: { w: 'row', s: 'One line of a table. In the table `orders`, one row is one order.', cols: ['order_id', 'status', 'total'], rows: [o[0], two, o[2]].map(function (r) { return [r[0], r[2], r[3]]; }), end: 'Three rows. Three orders.' },
      join: { w: 'join', s: 'A join puts rows of two tables next to each other when a value is the same in both. Here the value is the order number.', cols: ['order_id', 'total', 'payment', 'paid'], rows: pay.map(function (r) { return ['1002', two[3], r[0], r[3]]; }), end: 'One order, two payments, so two rows. The total ' + two[3] + ' is there twice.' },
      grain: { w: 'grain', s: 'What one row stands for. Say it in a sentence: one row is one ...', cols: ['table', 'one row is', 'rows for 1002'], rows: [['orders', 'one order', '1'], ['payments', 'one payment', '2'], ['orders joined to payments', 'one payment', '2']], end: 'The join changed the grain. After it, one row is one payment.' },
      sum: { w: 'SUM', s: 'Adds one column over all rows that are left. It does not know which rows belong together.', cols: ['order_id', 'total'], rows: [['1002', two[3]], ['1002', two[3]], ['**SUM**', '**' + m(2 * two[3]) + '**']], end: 'The customer paid ' + two[3] + '. SUM says ' + m(2 * two[3]) + '.' },
      distinct: { w: 'DISTINCT', s: 'Keeps each different value one time. It looks at the value, and not at the order.', cols: ['order_id', 'total'], rows: [['1002', two[3]], [twin[0], twin[3]], ['**SUM(DISTINCT total)**', '**' + two[3] + '**']], end: 'Two real orders cost ' + two[3] + '. Together they are ' + m(2 * two[3]) + ', and DISTINCT counts only one.' },
      group: { w: 'GROUP BY', s: 'Makes one row for each different value. You must count or add the other columns.', cols: ['order_id', 'payments', 'paid'], rows: [['1002', '2', m(+pay[0][3] + +pay[1][3])]], end: 'The two payments of order 1002 became one row.' },
      left: { w: 'LEFT JOIN', s: 'Keeps every row of the first table. When the second table has no match, its columns are empty.', cols: ['order_id', 'total', 'payment'], rows: [['1011', o[10][3], p[p.length - 1][0]], [ca[0], ca[3], 'NULL']], end: 'Order ' + ca[0] + ' has no payment yet, and it is still here. A plain JOIN drops it.' },
      nul: { w: 'NULL', s: 'An empty cell. The value is not known. NULL is different from zero.', cols: ['order_id', 'payment', 'paid'], rows: [[ca[0], 'NULL', 'NULL']], end: 'The payment row has not arrived. NULL says so, and 0.00 would be false.' },
      gate: { w: 'gate', s: 'A check that runs before people see new numbers. When it fails, the report keeps the old numbers and somebody gets a message.' }
    },
    on: {
      'm1-see': ['row', 'join'], 'm1-pick': ['row', 'sum'], 'm1-grain': ['row', 'join', 'grain'], 'm1-q': ['join', 'sum'],
      'm2-query': ['join', 'sum'], 'm2-fix': ['join', 'sum', 'group'], 'm2-tempt': ['distinct', 'sum'], 'm2-ways': ['grain', 'distinct', 'left'], 'm2-bug': ['join', 'group', 'sum'],
      'm3-ship': ['row', 'join', 'group'], 'm3-say': ['grain', 'join'], 'm3-prove': ['grain'],
      'm4-late': ['join', 'left', 'nul'], 'm4-q': ['left', 'nul'], 'm4-stores': ['left', 'group', 'nul', 'grain'], 'm4-unique': ['group'], 'm4-gate': ['gate'], 'm4-dec': ['gate', 'nul'], 'm5-note': ['grain']
    }
  };
})();
