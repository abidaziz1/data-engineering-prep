/* The labs of the retry case. Every number comes from js/real.js, which three engines wrote. */
(function () {
  var LAB = window.LAB, W = LAB.W, esc = LAB.esc, md = LAB.md, S = LAB.retry, money = S.money;
  var RUNS = S.shown('runs'), ONE = RUNS[0], TWO = RUNS[1], T = S.task('load');
  function mark(A, id, how) { if (window.EVID) window.EVID.mark(A.state, id, how); }
  function big(v, t, k) { return '<div class="big' + (k ? ' ' + k : '') + '"><b>' + esc(v) + '</b><span>' + esc(t) + '</span></div>'; }

  /* ---------- 1. the night, step by step ---------- */
  W.runs = {
    steps: function () { return 4; },
    say: function (s, i) {
      return ['At 02:10 the night job starts. It writes the sales of the day into the report, and then it sends the message "the report is ready". How many rows does the report have after a failure and a retry?',
        'The first run writes nine rows, one for each paid order. The report says **127.00**, and it is right.',
        'The last step fails: the message cannot be sent. The job is marked as failed. The nine rows stay in the table, because writing them was already done.',
        'At 02:15 the scheduler runs the whole job again. It appends the same nine rows. Now every order is there two times: **254.00**. Then the message goes out, and the job turns green.'][i];
    },
    mood: function (s, i) { return i === 0 ? 'think' : i >= 2 ? 'oops' : 'happy'; },
    hint: function (s, i) { return i === 0 ? 'Choose an answer, then press Next.' : i < 3 ? 'Press Next for the next step.' : 'Press Next. Then you choose a better way to write.'; },
    render: function (box, s, i, A) {
      var g = A.local['g:' + s.id], rows = i >= 3 ? TWO : i >= 1 ? ONE : [0, 0, 0];
      var h = '<div class="lab"><div class="lab-out">' + big(String(rows[0]), 'rows in the report') + big(money(rows[2]), 'the report says', rows[2] > ONE[2] ? 'bad' : rows[0] ? 'good' : '') + big(money(ONE[2]), 'the register says') + '</div>';
      h += '<div class="runs"><div class="run' + (i >= 1 ? ' on' : '') + '"><h3>02:10, first run</h3><ul><li>Read the paid orders</li><li>' + (i >= 1 ? 'Wrote ' + ONE[0] + ' rows' : 'Write the rows') + '</li><li' + (i >= 2 ? ' class="no"' : '') + '>' + (i >= 2 ? 'Send the message: failed' : 'Send the message') + '</li></ul></div>' +
        '<div class="run' + (i >= 3 ? ' on' : '') + '"><h3>02:15, retry</h3><ul><li>Read the paid orders</li><li>' + (i >= 3 ? 'Wrote ' + ONE[0] + ' more rows' : 'Write the rows') + '</li><li>' + (i >= 3 ? 'Send the message: done' : 'Send the message') + '</li></ul></div></div>';
      if (i === 0) {
        h += '<div class="lab-h" id="rn-q">The first run fails after writing its ' + ONE[0] + ' rows, and runs again. How many rows are in the report?</div><div class="choice" role="group" aria-labelledby="rn-q">' + [[String(ONE[0]), ONE[0] + ' rows'], [String(TWO[0]), TWO[0] + ' rows'], ['0', 'I am not sure']].map(function (o) { return '<button type="button" class="btn-sm' + (g === o[0] ? ' on' : '') + '" data-act="rn" data-v="' + o[0] + '" aria-pressed="' + (g === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><div class="fb" role="status">' +
          (g ? '<div class="callout ' + (g === String(TWO[0]) ? 'good' : 'tip') + '">' + (g === String(TWO[0]) ? '<b>Yes, for this job.</b> It only adds rows, and it never looks at what is there. Press Next to watch.' : g === '0' ? '<b>That is fine.</b> Press Next and watch the night.' : '<b>That is what you want to happen.</b> This job does something else: it adds rows and never looks at what is there. Press Next to watch.') + '</div>' : '') + '</div>';
      } else if (i === 3) h += '<div class="callout warn">Nothing crashed this time, and every step is green. A number that is <b>exactly double</b> often means that a load ran two times.</div>';
      if (i) h += '<div><button type="button" class="btn-play" data-act="auto">Play all steps</button></div>';
      box.innerHTML = h + '</div>';
      A.bindWidget = function (act, el) { if (act === 'rn') { A.local['g:' + s.id] = el.getAttribute('data-v'); A.render(true); } };
    }
  };

  /* ---------- 2. four ways to write, three bad nights ---------- */
  var WAYS = [
    ['append', 'Add the rows', 'INSERT the day, as the job does now.', 'Keep the job as it is: append'],
    ['new', 'Add only new order numbers', 'INSERT the orders that the report does not have yet.', 'Append only the order numbers that are not there yet'],
    ['bare', 'Empty the report, then add', 'DELETE, then INSERT, as two separate steps.', 'Delete everything, then insert'],
    ['one', 'Empty and add as one step', 'DELETE and INSERT inside one transaction: both happen, or neither.', 'Delete and insert inside one transaction']
  ];
  var NIGHTS = [
    ['retry', 'The job runs, then runs again'],
    ['fix', 'Order 1004 changes to 24.00 and order 1006 is cancelled before the next run'],
    ['broken', 'A broken row of 999.00 arrives, the report refuses it and the run fails']
  ];
  function outcome(way, night) {
    var r = S.ready('load', way[3]), got = r.rows[night], want = T.expect[night], ok = r.bad.indexOf(night) < 0, total = S.sum(got, 1);
    var why = ok ? { retry: 'Each order is there one time.', fix: 'The report shows the new total and drops the cancelled order.', broken: 'The run failed, and readers still see the numbers they had.' }[night]
      : !got.length ? 'The report is empty. The old rows were deleted, and the new ones never arrived.'
        : night === 'retry' ? 'Every order is there two times.'
          : got.length > want.length + 1 ? 'The old rows stayed, and the new ones came on top.' : 'The old total of order 1004 stayed, and the cancelled order is still counted.';
    return { ok: ok, rows: got.length, total: total, want: S.sum(want, 1), why: why };
  }
  LAB.retry.ways = WAYS; LAB.retry.outcome = outcome;
  W.loader = {
    steps: function () { return 1; },
    say: function () { return 'The job can write its rows in four ways. Choose one, and I run it through three bad nights. Find the way that holds on all three.'; },
    mood: function () { return 'think'; },
    hint: function () { return 'Try the way the job works now first. Then change one thing.'; },
    render: function (box, s, i, A) {
      var a = A.state.ans[s.id] || (A.state.ans[s.id] = { tries: 0, ok: false }), pick = a.way;
      var h = '<div class="lab"><div class="lab-h" id="ld-q">How should the job write?</div><div class="checks" role="group" aria-labelledby="ld-q">' + WAYS.map(function (w) {
        return '<label><input type="radio" name="way" data-way="' + w[0] + '"' + (pick === w[0] ? ' checked' : '') + '><span>' + w[1] + '<small>' + w[2] + '</small></span></label>'; }).join('') + '</div><div class="fb" role="status">';
      var w = WAYS.filter(function (x) { return x[0] === pick; })[0];
      if (w) {
        var res = NIGHTS.map(function (n) { return outcome(w, n[0]); }), bad = res.filter(function (r) { return !r.ok; }).length;
        h += '<div class="callout ' + (bad ? 'bad' : 'good') + '"><b>' + (bad ? '"' + w[1] + '" breaks on ' + bad + ' of 3 nights.' : 'It holds on all three nights.') + '</b> ' + (bad ? 'Read what happened, then try another way.' : 'The report is replaced as one step, so a second run does no harm and a failed run changes nothing.') + '</div></div><ul class="nights">' +
          res.map(function (r, k) { return '<li class="' + (r.ok ? '' : 'bad') + '"><b>' + (r.ok ? 'Right' : 'Wrong') + ': ' + NIGHTS[k][1] + '.</b><p>' + r.rows + ' rows, ' + money(r.total) + (r.ok ? '' : '. It should be ' + money(r.want)) + '. ' + r.why + '</p></li>'; }).join('') + '</ul>';
      } else h += '</div>';
      box.innerHTML = h + (a.ok ? '<div class="choice"><button type="button" class="btn-sm" data-act="clear">Clear my answer and try again</button></div>' : '') + '</div>';
      Array.prototype.forEach.call(box.querySelectorAll('[data-way]'), function (c) {
        c.onchange = function () {
          a.way = c.getAttribute('data-way'); var right = a.way === 'one';
          if (right && !a.ok) { a.ok = true; mark(A, s.id, a.tries ? 'help' : 'solo'); A.award(s.id, a.tries ? 5 : 15); A.say('One step, all or nothing. Next, you write it in SQL.', 'cheer'); }
          else if (!right && !a.ok) { a.tries++; mark(A, s.id, 'tried'); A.say('One of the nights broke it. Read which one, and ask what that way does with the rows already there.', 'think'); }
          A.save(); A.render(true);
          var again = document.querySelector('[data-way="' + a.way + '"]'); if (again) again.focus();
        };
      });
      A.bindWidget = function (act) { if (act === 'clear') { A.state.ans[s.id] = { tries: 0, ok: false }; A.save(); A.render(true); } };
    }
  };

  /* ---------- 3. where to go from here ---------- */
  W.nexts = {
    steps: function () { return 1; },
    say: function (s) { return s.say; },
    mood: function () { return 'happy'; },
    hint: function () { return 'Open one now, or press Next.'; },
    render: function (box, s) {
      box.innerHTML = '<div class="lab"><ul class="nexts">' + s.items.map(function (x) { return '<li><a href="' + x.href + '">' + esc(x.t) + '</a><p>' + md(x.d) + '</p><small>' + esc(x.m) + '</small></li>'; }).join('') + '</ul></div>';
    }
  };
})();
