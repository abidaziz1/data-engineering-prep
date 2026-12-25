/* The labs of the sales report case. Every number comes from js/real.js, which three engines wrote. */
(function () {
  var LAB = window.LAB, W = LAB.W, H = LAB.H, esc = LAB.esc, md = LAB.md, S = LAB.sales, money = S.money;
  var J = S.shown('joined').rows, RIGHT = S.shown('before').right, WRONG = S.shown('before').join;
  var VAL = J.map(function (r) { return r[1]; });
  function mark(A, id, how) { if (window.EVID) window.EVID.mark(A.state, id, how); }
  function table(cols, rows, cls, o) {
    return '<div class="tbl-wrap" tabindex="0"><table class="tbl mono">' + (o && o.cap ? '<caption class="sr">' + esc(o.cap) + '</caption>' : '') + '<thead><tr>' + cols.map(function (c) { return '<th scope="col">' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, i) { return '<tr class="' + (cls ? cls(r, i) : '') + '">' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function big(v, t, k) { return '<div class="big' + (k ? ' ' + k : '') + '"><b>' + esc(v) + '</b><span>' + esc(t) + '</span></div>'; }

  /* ---------- 1. one order, two payments, two rows ---------- */
  var P = J.filter(function (r) { return r[0] === 1002; });
  W.twice = {
    steps: function () { return 4; },
    say: function (s, i) {
      return ['Brewline sells coffee. The register says the shops sold **127.00**. The dashboard says **145.50**. It shows 18.50 too much. Look at order 1002: one customer, 18.50, paid in two parts. How many times should this order count in the sales total?',
        'The report takes order 1002 and looks for its payments. It finds the first one: 10.00 by card. The report writes one row. The row carries the order total, 18.50.',
        'The report keeps looking. It finds the second payment: 8.50 from the wallet. It writes a second row. This row carries 18.50 again.',
        'Now the report adds up the column. 18.50 is in it twice. That is the extra 18.50 on the dashboard. The table below says the same as the picture.'][i];
    },
    mood: function (s, i) { return i === 0 ? 'think' : i === 3 ? 'oops' : 'happy'; },
    hint: function (s, i) { return i === 0 ? 'Choose an answer, then press Next.' : i < 3 ? 'Press Next for the next step.' : 'Press Next. Then you fix it, without code.'; },
    render: function (box, s, i, A) {
      var g = A.local['g:' + s.id], h = '<div class="lab">' + (i === 0 || i === 3 ? '<div class="lab-out">' + big(money(RIGHT), 'the register', 'good') + big(money(WRONG), 'the dashboard', 'bad') + '</div>' : '');
      h += '<div class="twice"><div class="tw-card"><h3>Order 1002</h3><p class="amt">' + money(P[0][1]) + '</p><p>One customer bought beans and a latte.</p></div><div class="tw-pay">' + P.map(function (p, k) {
        var on = i > k;
        return '<div class="tw-card' + (on ? ' on' : '') + '"><h3>Payment ' + p[2] + '</h3><p>' + money(p[4]) + ' by ' + p[3] + '</p>' + (on ? '<span class="tag">The report writes a row with ' + money(p[1]) + '</span>' : '') + '</div>'; }).join('') + '</div></div>';
      if (i === 0) {
        h += '<div class="lab-h" id="tw-q">How many times should order 1002 count?</div><div class="choice" role="group" aria-labelledby="tw-q">' + [['1', 'One time'], ['2', 'Two times'], ['0', 'I am not sure']].map(function (o) { return '<button type="button" class="btn-sm' + (g === o[0] ? ' on' : '') + '" data-act="tw" data-v="' + o[0] + '" aria-pressed="' + (g === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><div class="fb" role="status">' +
          (g ? '<div class="callout ' + (g === '1' ? 'good' : 'tip') + '">' + (g === '1' ? '<b>Yes.</b> It is one sale of 18.50. How the customer paid does not change what the shop sold. Press Next to see what the report does.' : g === '2' ? '<b>Think of the shop.</b> The customer bought one bag of beans and one latte. They paid 10.00 and then 8.50, which is 18.50 in all. So the sale counts one time. The report counts it two times. Press Next to see how.' : '<b>That is fine.</b> Press Next and watch what the report does with this order.') + '</div>' : '') + '</div>';
      } else {
        h += '<div class="lab-h">The rows that the report has written for this order</div>' + table(['order_id', 'total', 'payment_id', 'amount'], P.slice(0, Math.min(i, 2)).map(function (p) { return [p[0], money(p[1]), p[2], money(p[4])]; }), function (r, k) { return k === Math.min(i, 2) - 1 && i < 3 ? 'hit' : i === 3 ? 'dup' : ''; }, { cap: 'Rows for order 1002' });
        if (i === 3) h += '<div class="callout warn">The report adds the column <code>total</code>: 18.50 + 18.50 = <b>37.00</b> for one order of <b>18.50</b>. The two payments are right: 10.00 + 8.50 = 18.50.</div>';
        h += '<div><button type="button" class="btn-play" data-act="auto">Play all steps</button></div>';
      }
      box.innerHTML = h + '</div>';
      A.bindWidget = function (act, el) { if (act === 'tw') { A.local['g:' + s.id] = el.getAttribute('data-v'); A.render(true); } };
    }
  };

  /* ---------- 2. leave out the row that counts twice ---------- */
  function lost(out) {                                      /* orders that have no row left */
    var left = {}; J.forEach(function (r, k) { if (!out[k]) left[r[0]] = 1; });
    var o = []; J.forEach(function (r) { if (!left[r[0]] && o.indexOf(r[0]) < 0) o.push(r[0]); }); return o;
  }
  function sum(out) { return VAL.reduce(function (t, v, k) { return t + (out[k] ? 0 : v); }, 0); }
  W.pick = {
    steps: function () { return 1; },
    say: function () { return 'These are the ten rows behind the dashboard. Leave out one row, so that every order counts one time. You can put a row back whenever you like. There is nothing to break.'; },
    mood: function () { return 'think'; },
    hint: function () { return 'Press "Leave out" on one row and look at the total.'; },
    render: function (box, s, i, A) {
      var a = A.state.ans[s.id] || (A.state.ans[s.id] = { tries: 0, ok: false, out: {} }); if (!a.out) a.out = {};
      var out = a.out, t = sum(out), gone = lost(out), n = Object.keys(out).filter(function (k) { return out[k]; }).length, dup = !(out[1] || out[2]), last = A.local['last:' + s.id], fb = '';
      if (a.ok) fb = '<div class="callout good"><b>127.00. The dashboard and the register agree.</b> Order 1002 has one row now, and every other order still has its row. It does not matter which of the two rows you left out: both carry 18.50.</div>';
      else if (n) {
        if (gone.length) { var r = J.filter(function (x) { return x[0] === gone[gone.length - 1]; })[0]; fb = '<div class="callout bad"><b>Order ' + r[0] + ' is gone now.</b> This was its only row: order ' + r[0] + ', total ' + money(r[1]) + ', payment ' + r[2] + '. The shop really sold it, so the row must stay.' + (Math.abs(t - RIGHT) < 0.005 && dup ? ' The total says 127.00, and the rows are still wrong: two real orders are missing and order 1002 is still there twice. A right total can hide wrong rows.' : '') + ' Put it back.</div>'; }
        else fb = '<div class="callout warn">Order 1002 still needs one row.</div>';
      }
      else if (last === 'back') fb = '<div class="callout tip">All ten rows are back. Look for an order number that you see twice.</div>';
      box.innerHTML = '<div class="lab picklab"><div class="lab-out">' + big(money(t), 'your total', a.ok ? 'good' : 'bad') + big(money(RIGHT), 'the register', '') + big((J.length - n) + ' rows', (J.length - n === 10 ? 'for 9 orders' : 'for ' + (9 - gone.length) + ' orders'), '') + '</div><div class="fb" role="status">' + fb + '</div>' +
        table(['Change', 'order_id', 'total', 'payment'], J.map(function (r, k) {
          return ['<button type="button" class="btn-sm" data-act="row" data-k="' + k + '" aria-label="' + (out[k] ? 'Put back' : 'Leave out') + ' order ' + r[0] + ', payment ' + money(r[4]) + ' by ' + r[3] + '">' + (out[k] ? 'Put back' : 'Leave out') + '</button>', r[0], money(r[1]), money(r[4]) + ' ' + r[3]]; }), function (r, k) { return out[k] ? 'off' : a.ok && r[0] === 1002 ? 'hit' : ''; }, { cap: 'The ten rows behind the dashboard' }) +
        '<div class="choice"><button type="button" class="btn-sm" data-act="undo"' + (n ? '' : ' disabled') + '>Undo everything</button>' + (a.ok ? '' : '<button type="button" class="btn-sm" data-act="help">Show me where to look</button>') + '</div></div>';
      A.bindWidget = function (act, el) {
        if (act === 'undo') { a.out = {}; a.ok = false; A.local['last:' + s.id] = 'back'; A.save(); A.render(true); return; }
        if (act === 'help') { a.help = true; mark(A, s.id, 'tried'); A.save(); A.say('Read the first column from top to bottom. One order number is there two times. Leave out one of the two.', 'think'); return; }
        if (act !== 'row') return;
        var k = +el.getAttribute('data-k'), was = a.ok; if (out[k]) delete out[k]; else out[k] = 1;
        A.local['last:' + s.id] = out[k] ? 'out' : 'back';
        var g = lost(out), m = Object.keys(out).length; a.ok = m === 1 && !g.length;
        if (a.ok && !was) { mark(A, s.id, a.tries || a.help ? 'help' : 'solo'); A.award(s.id, a.tries || a.help ? 5 : 10); A.say('You fixed the number. Now you know what the SQL has to do: one row for each order.', 'cheer'); }
        else if (!a.ok && out[k]) { a.tries++; if (!was) mark(A, s.id, 'tried'); A.say(g.length ? 'That row was the only one for its order. Put it back and look for an order that is there two times.' : 'Look at the total and at the rows.', 'oops'); }
        A.save(); A.render(true);
      };
    }
  };

  /* ---------- 3. the tempting fix ---------- */
  var PR = S.shown('prices'), BEF = S.shown('before');
  W.tempt = {
    steps: function () { return 1; },
    say: function () { return 'Here is a quick fix that many people try: `SUM(DISTINCT total)`. It adds every different total one time. Today it gives 127.00, so it looks right. Now one more customer comes in. Choose what they pay, and watch the three numbers.'; },
    mood: function () { return 'think'; },
    hint: function () { return 'Add the order of 18.50 first.'; },
    render: function (box, s, i, A) {
      var v = A.local['p:' + s.id] || '', n = v ? PR[v] : BEF, seen = A.local['ps:' + s.id] || (A.local['ps:' + s.id] = {});
      if (v) seen[v] = 1;
      var rows = [['The register', 'adds every order', n.right], ['<code>SUM(DISTINCT total)</code>', 'adds every different total', n.distinct], ['The first report', 'adds every row after the join', n.join]];
      var why = !v ? 'No new order yet. The quick fix and the register agree, because no two orders have the same total today.' :
        n.distinct === n.right ? '<b>Right, by luck.</b> No other order costs ' + v + ', so the quick fix still works. It will fail on the day that two orders cost the same.' :
          '<b>Wrong now.</b> The new order costs ' + v + ', and ' + (v === '18.50' ? 'order 1002 also costs 18.50' : 'order 1006 also costs 14.00') + '. The quick fix sees the same number and throws one real order away. Two orders with the same price are still two orders. The correct total is <b>' + money(n.right) + '</b>.';
      box.innerHTML = '<div class="lab">' + H.code({ file: 'the quick fix', lang: 'sql', code: S.sql('distinct') }) +
        '<div class="lab-h" id="tp-q">A new customer buys something for:</div><div class="choice" role="group" aria-labelledby="tp-q">' + ['18.50', '14.00', '21.00'].map(function (p) { return '<button type="button" class="btn-sm' + (v === p ? ' on' : '') + '" data-act="price" data-v="' + p + '" aria-pressed="' + (v === p) + '">' + p + '</button>'; }).join('') + (v ? '<button type="button" class="btn-sm" data-act="price" data-v="">Remove the new order</button>' : '') + '</div>' +
        table(['How it adds', 'What it does', 'Total', 'Check'], rows.map(function (r) { var ok = r[2] === n.right; return [r[0], r[1], '<b>' + money(r[2]) + '</b>', ok ? 'correct' : money(Math.abs(r[2] - n.right)) + (r[2] > n.right ? ' too high' : ' too low')]; }), function (r) { return r[3] === 'correct' ? '' : 'dup'; }, { cap: 'Three ways to add up the sales' }) +
        '<div class="callout ' + (!v ? 'tip' : n.distinct === n.right ? 'warn' : 'bad') + '" role="status">' + why + '</div></div>';
      H.bindCode(box, S.sql('distinct'));
      A.bindWidget = function (act, el) { if (act === 'price') { A.local['p:' + s.id] = el.getAttribute('data-v'); A.render(true); } };
    }
  };

  /* ---------- 4. the gate: which checks stop a bad refresh? ---------- */
  var G = S.shown('gate');
  var CHECKS = [
    ['unique', 'Every order appears one time', 'rows = different order numbers', function (d) { return d.rows === d.orders; }],
    ['missing', 'No paid order is missing', 'every paid order of the register is in the report', function (d) { return d.missing === 0; }],
    ['total', 'The totals agree', 'the total of the report = the total of the register', function (d) { return Math.abs(d.total - d.register) < 0.005; }],
    ['some', 'The report is not empty', 'at least one row', function (d) { return d.rows > 0; }],
    ['paid', 'Every order has a payment row', 'no order waits for its payment', function (d) { return d.unpaid === 0; }]
  ];
  LAB.sales.checks = CHECKS; LAB.sales.gate = G;
  W.gate = {
    steps: function () { return 1; },
    say: function () { return 'The report refreshes every night. A check can stop a bad refresh, and then the dashboard keeps the numbers of yesterday. Here are six nights. Two are good and four are bad. Switch on the checks that stop all four bad nights and let both good nights through.'; },
    mood: function () { return 'think'; },
    hint: function () { return 'Switch checks on and off. Then test your gate.'; },
    render: function (box, s, i, A) {
      var a = A.state.ans[s.id] || (A.state.ans[s.id] = { tries: 0, ok: false }), on = a.on || (a.on = {}), run = a.ran;
      function stops(d) { return CHECKS.filter(function (c) { return on[c[0]] && !c[3](d); }); }
      var h = '<div class="lab"><fieldset class="checks"><legend>Your checks</legend>' + CHECKS.map(function (c) { return '<label><input type="checkbox" data-chk="' + c[0] + '"' + (on[c[0]] ? ' checked' : '') + '><span>' + c[1] + '<small>' + c[2] + '</small></span></label>'; }).join('') + '</fieldset><div class="choice"><button type="button" class="btn-run" data-act="gate" style="margin-left:0">Test my gate on six nights</button></div><div class="fb" role="status">';
      if (run) {
        var wrong = G.filter(function (d) { return (stops(d).length === 0) !== d.good; });
        h += !wrong.length ? '<div class="callout good"><b>Your gate holds.</b> It stops all four bad nights and lets both good nights through. Two checks are enough: "Every order appears one time", with "No paid order is missing" or "The totals agree". Totals alone would miss Saturday, because two mistakes of 18.50 cancel out.</div>' :
          '<div class="callout bad"><b>' + (wrong[0].good ? wrong[0].day + ' was a good night, and your gate stopped it.' : wrong[0].day + ' was a bad night, and your gate let it through.') + '</b> ' + esc(wrong[0].why) + (wrong[0].good && wrong[0].unpaid ? ' Count late payments and show the number. Do not hide a real sale because of them.' : '') + '</div>';
      }
      h += '</div>';
      if (run) h += table(['Night', 'Your gate', 'Rows', 'Orders', 'Report', 'Register', 'Missing', 'Late payment'], G.map(function (d) {
        var st = stops(d), ok = (st.length === 0) === d.good; return [d.day, (st.length ? 'stopped' : 'let through') + (ok ? '' : ', <b>wrong</b>'), d.rows, d.orders, money(d.total), money(d.register), d.missing, d.unpaid]; }), function (r) { return /wrong/.test(r[1]) ? 'dup' : ''; }, { cap: 'Six nights and what your gate did' });
      else h += table(['Night', 'Rows', 'Orders', 'Report', 'Register', 'Missing', 'Late payment'], G.map(function (d) { return [d.day, d.rows, d.orders, money(d.total), money(d.register), d.missing, d.unpaid]; }), null, { cap: 'Six nights of the report' });
      box.innerHTML = h + (a.ok ? '<div class="choice"><button type="button" class="btn-sm" data-act="clear">Clear my answer and try again</button></div>' : '') + '</div>';
      Array.prototype.forEach.call(box.querySelectorAll('[data-chk]'), function (c) { c.onchange = function () { var k = c.getAttribute('data-chk'); if (c.checked) on[k] = 1; else delete on[k]; if (!a.ok) a.ran = false; A.save(); if (run && !a.ok) A.render(true); }; });
      A.bindWidget = function (act) {
        if (act === 'clear') { A.state.ans[s.id] = { tries: 0, ok: false }; A.save(); A.render(true); return; }
        if (act !== 'gate') return;
        a.ran = true; var good = G.every(function (d) { return (stops(d).length === 0) === d.good; });
        if (good) { if (!a.ok) { a.ok = true; mark(A, s.id, a.tries ? 'help' : 'solo'); A.award(s.id, a.tries ? 10 : 25); A.say('That gate holds. Now say what each check is for. A check that nobody can explain gets switched off.', 'cheer'); } }
        else if (!a.ok) { a.tries++; mark(A, s.id, 'tried'); A.say('Read the night that went wrong. Which number on that row looks odd?', 'think'); }
        A.save(); A.render(true);
      };
    }
  };

  /* ---------- 5. the same problem in other places ---------- */
  W.nexts = {
    steps: function () { return 1; },
    say: function (s) { return s.say; },
    mood: function () { return 'happy'; },
    hint: function () { return 'Open one now, or press Next to write your note.'; },
    render: function (box, s) {
      box.innerHTML = '<div class="lab">' + s.groups.map(function (g) { return '<div><h3 class="lab-h">' + esc(g.h) + '</h3><ul class="nexts">' + g.items.map(function (x) { return '<li><a href="' + x.href + '">' + esc(x.t) + '</a><p>' + md(x.d) + '</p><small>' + esc(x.m) + '</small></li>'; }).join('') + '</ul></div>'; }).join('') + '</div>';
    }
  };
})();
