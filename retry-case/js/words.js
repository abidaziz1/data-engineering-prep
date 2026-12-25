/* The words of this case, each with one plain sentence and, where rows say it better, "Show me with rows". Every value comes from js/real.js. */
(function () {
  var LAB = window.LAB, S = LAB.retry, m = S.money, one = S.shown('runs')[0], two = S.shown('runs')[1], p = S.shown('paid').slice(0, 2);
  LAB.words = {
    list: {
      job: { w: 'job', s: 'Work that a computer runs on a schedule, such as every night at 02:10.' },
      retry: { w: 'retry', s: 'Running a failed job again. A scheduler does this for you, often without asking.', cols: ['time', 'run', 'rows in the report'], rows: [['02:10', 'first', String(one[0])], ['02:15', 'retry', String(two[0])]], end: 'The retry wrote the same rows again.' },
      append: { w: 'append', s: 'Adding new rows below the rows that are there. `INSERT` appends.', cols: ['order_id', 'total'], rows: p.concat(p).map(function (r) { return [String(r[0]), m(r[1])]; }), end: 'Two orders, appended two times, give four rows.' },
      txn: { w: 'transaction', s: 'A group of statements that all happen, or none of them. It starts with `BEGIN` and ends with `COMMIT`.' },
      rollback: { w: 'roll back', s: 'Take back every change of a transaction that did not reach `COMMIT`.' },
      safe: { w: 'safe to run again', s: 'Running it two times gives the same result as running it one time. Engineers call this **idempotent**.' },
      lock: { w: 'lock', s: 'A sign on a table that says: wait, I am writing. Another job stops at it until the first one is done.' }
    },
    on: {
      'm1-see': ['job', 'retry', 'append'], 'm1-pick': ['retry', 'append', 'txn'], 'm1-word': ['safe', 'txn', 'rollback'], 'm1-q': ['safe'],
      'm2-job': ['append', 'job'], 'm2-load': ['txn', 'rollback', 'safe'], 'm2-clean': ['retry'], 'm2-bug': ['txn', 'rollback'],
      'm3-dec': ['retry'], 'm3-safe': ['safe', 'txn'], 'm3-two': ['lock', 'txn']
    }
  };
})();
