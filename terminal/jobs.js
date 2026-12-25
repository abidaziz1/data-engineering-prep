/* The jobs of the Brewline terminal and the pretend server they happen on. Every person, price and file is made up.
   The orders and payments are the tables of the lessons (desk/data.js), written out as CSV files.
   A job is solved when your command gives the right answer on your files, and also on the files of another day:
   the page replays everything you typed on that second machine. So a command that has the answer typed into it does not count.
     TERM.world(change) -> { files, facts }        TERM.jobs[i] = { id, title, task, hints, answer, lesson, other, accept(out, facts, machine) } */
(function (root) {
  'use strict';
  var TERM = (root.TERM = root.TERM || {});
  var HOME = '/home/engineer';
  function money(x) { return x.toFixed(2); }
  function table(name) { return root.DESK.tables.filter(function (t) { return t.name === name; })[0]; }
  function csv(cols, rows) { return [cols.join(',')].concat(rows.map(function (r) { return r.join(','); })).join('\n') + '\n'; }

  /* the day you see, and what another day changes */
  var DAY = { split: 1002, refunded: 1008, bump: 0, more: 0, errors: { duplicate_key: 6, bad_date: 3, timeout: 2, missing_column: 1 }, badId: 1018, badAt: 4, badTotal: '1,250.00', empty: '05' };

  TERM.world = function (change) {
    var o = {}, k; for (k in DAY) o[k] = DAY[k]; for (k in change || {}) o[k] = change[k];
    var i, T = table('orders'), P = table('payments');

    var orders = T.rows.map(function (r) { return r.slice(0, 6).concat([money(r[6])]); });
    var later = [[1, 1, 41], [2, 4, 33.5], [3, 2, 6], [4, 3, 13], [1, 2, 4.5]];
    for (i = 0; i < o.more; i++) orders.push([1013 + i, later[i][0], later[i][1], '2026-03-04 0' + (7 + i) + ':15:00', 'paid', 'app', money(later[i][2])]);

    /* the payments of the lessons: order 1002 is paid in two parts and order 1008 was refunded. Another day moves both. */
    var pays = P.rows.map(function (r) { return r.slice(0); });
    var pick = function (order, f) { return pays.filter(function (r) { return r[1] === order && (!f || f(r)); }); };
    if (o.split !== 1002) {
      pays = pays.filter(function (r) { return !(r[1] === 1002 && r[0] === 3) && r[5] !== 'refund'; });
      var first = pick(o.split)[0], full = first[4]; first[4] = full - 2; pays.push([13, o.split, '2026-03-04 10:00:00', 'wallet', 2, 'ok']);
      pays.push([14, o.refunded, '2026-03-04 11:00:00', 'card', -pick(o.refunded)[0][4], 'refund']);
    }
    pick(o.split).concat(pick(o.refunded)).forEach(function (r) { r[4] += r[4] < 0 ? -o.bump : o.bump; });
    var payRows = pays.map(function (r) { return r.slice(0, 4).concat([money(r[4]), r[5]]); });

    var log = ['2026-03-06 02:00:01 INFO start nightly_load'], codes = Object.keys(o.errors), left = {}, n = 0, sec = 3;
    codes.forEach(function (c) { left[c] = o.errors[c]; });
    function at(level, text) { sec += 7; log.push('2026-03-06 02:' + (sec < 600 ? '0' : '') + Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60) + ' ' + level + ' ' + text); }
    for (i = 0; i < 14; i++) {
      at('INFO', 'loaded batch=' + (i + 1) + ' rows=' + (180 + i * 7));
      if (i < 9) at('WARN', 'slow_query seconds=' + (31 + i));
      var c = codes[(n++) % codes.length];
      for (var t = 0; t < codes.length && !left[c]; t++) c = codes[(n++) % codes.length];
      if (left[c]) { left[c]--; at('ERROR', c + ' order_id=' + (1001 + (i * 5) % 12)); }
    }
    at('INFO', 'end nightly_load');

    var header = T.cols.map(function (c) { return c[0]; });
    var day = function (d, first) { return [[first, 3, 1, d + ' 08:05:00', 'paid', 'store', '7.00'], [first + 1, 5, 2, d + ' 09:20:00', 'paid', 'app', '12.50']]; };
    var files = {};
    function put(name, data, mode) { files[HOME + '/' + name] = { data: data, mode: mode || 420 }; }      /* 420 is 644 */
    put('notes.txt', 'exports/ holds what the dashboard reads.\nincoming/ holds files that wait to be loaded.\nlogs/load.log is the log of last night\'s load.\n');
    put('exports/stores.csv', csv(table('stores').cols.map(function (c) { return c[0]; }), table('stores').rows));
    put('exports/orders.csv', csv(header, orders));
    put('exports/payments.csv', csv(P.cols.map(function (c) { return c[0]; }), payRows));
    put('logs/load.log', log.join('\n') + '\n');
    ['04', '05'].forEach(function (d, j) { put('incoming/orders_2026-03-' + d + '.csv', d === o.empty ? '' : csv(header, day('2026-03-' + d, 1013 + j * 2))); });
    if (o.empty !== '04' && o.empty !== '05') put('incoming/orders_2026-03-' + o.empty + '.csv', '');
    var six = [];
    for (i = 0; i < 6; i++) six.push([1017 + i, 1 + i % 6, 1 + i % 4, '2026-03-06 1' + i + ':30:00', 'paid', i % 2 ? 'web' : 'store', money(6 + i * 2.5)]);
    var bad = [o.badId, 2, 1, '2026-03-06 1' + (o.badId - 1017) + ':30:00', 'paid', 'web', o.badTotal];
    six[o.badId - 1017] = bad;
    put('incoming/orders_2026-03-06.csv', csv(header, six));
    put('scripts/run_load.sh', '#!/bin/sh\necho "loading incoming files"\n');

    var seen = {}, twice = [];
    pays.forEach(function (r) { seen[r[1]] = (seen[r[1]] || 0) + 1; if (seen[r[1]] === 2) twice.push(r[1]); });
    twice.sort();
    return {
      files: files,
      facts: {
        orders: orders.length, twice: twice.map(String),
        pairs: payRows.filter(function (r) { return twice.indexOf(r[1]) >= 0; }).map(function (r) { return r.join(','); }).sort(),
        top: orders.slice().sort(function (a, b) { return b[6] - a[6]; }).slice(0, 3).map(function (r) { return String(r[0]); }),
        header: header.join(','), bad: bad.join(','), empty: 'incoming/orders_2026-03-' + o.empty + '.csv',
        code: codes.slice().sort(function (a, b) { return o.errors[b] - o.errors[a]; })[0], codes: codes
      }
    };
  };
  TERM.HOME = HOME;
  TERM.machine = function (shell, world) { return shell.machine({ user: 'engineer', home: HOME, files: world.files }); };

  function said(out) { return out.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  /* a name that a command printed, seen from your home folder, wherever you stood when you asked */
  function path(l, m) {
    var p = l.replace(/^~(?=\/)/, HOME), out = [];
    if (p.charAt(0) !== '/') p = m.cwd + '/' + p;
    p.split('/').forEach(function (s) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); });
    p = '/' + out.join('/');
    return p.indexOf(HOME + '/') === 0 ? p.slice(HOME.length + 1) : p;
  }
  /* "12" or "ERROR_CODE", with or without the count that uniq -c puts in front */
  function words(l) { return l.split(/\s+/).filter(Boolean); }
  /* a row as grep prints it, without the file name or line number in front */
  function row(l) { return l.replace(/^([^,:]*\.csv:)?(\d+:)?/, ''); }

  TERM.jobs = [
    { id: 'count', title: 'How many orders?', task: 'exports/orders.csv has one line for each order, after a header line. How many orders are in it? Print the number and nothing else.',
      hints: ['wc -l counts lines. It counts the header too, so leave the header out first.', 'tail -n +2 prints a file from its second line on. Send that to wc -l with a pipe: |'], answer: 'tail -n +2 exports/orders.csv | wc -l',
      lesson: 'A header is not data. Counting it is a small mistake that makes a row count check fail every time.', other: { more: 5 },
      accept: function (out, f) { return out.trim() === String(f.orders); } },
    { id: 'twice', title: 'Which orders have two rows?', task: 'In exports/payments.csv, the second column is the order number. Print each order number that appears on more than one row.',
      hints: ['Cut out the second column, sort it, and ask for the repeats.', "cut -d , -f 2 takes the second column. uniq -d prints what repeats, and it only sees repeats that are next to each other."], answer: 'cut -d , -f 2 exports/payments.csv | sort | uniq -d',
      lesson: 'Check this before any join: a key that repeats on the other side makes your totals grow.', other: { split: 1004, refunded: 1010 },
      accept: function (out, f) {
        var got = said(out).map(function (l) { var w = words(l); return w.length === 1 ? w[0] : w.length === 2 && w[0] === '2' ? w[1] : ''; }).sort();
        return got.join(',') === f.twice.join(',');
      } },
    { id: 'rows', title: 'Look before you decide', task: 'Show the payment rows of those two orders, so that you can see why each has two.',
      hints: ['grep keeps the lines that match. With -E, one pattern can name two order numbers.', "Write the numbers between commas, with | for or: grep -E ',(1002|1008),' and then the file."], answer: "grep -E ',(1002|1008),' exports/payments.csv",
      lesson: 'One order was paid in two parts. The other was paid and then refunded. Same shape, and each needs its own rule.', other: { bump: 1 },
      accept: function (out, f) { var got = said(out).map(row).filter(function (l) { return l.indexOf('payment_id,') !== 0; }).sort(); return got.join('\n') === f.pairs.join('\n'); } },
    { id: 'top', title: 'The three largest orders', task: 'The total is the last column of exports/orders.csv. Show the three orders with the largest totals, biggest first.',
      hints: ['sort can sort by one column: -t , says that commas separate them, and -k picks the column.', 'The total is column 7. -n compares numbers and -r puts the biggest first. Then head -n 3.'], answer: 'tail -n +2 exports/orders.csv | sort -t , -k 7 -rn | head -n 3',
      lesson: 'Without -n, sort compares text, and 9.50 comes out bigger than 26.00. Try it.', other: { more: 2 },
      accept: function (out, f) { var l = said(out); return l.length === 3 && f.top.every(function (id, i) { return new RegExp('(^|[,:\\s])' + id + '([,\\s]|$)').test(l[i]); }); } },
    { id: 'empty', title: 'The empty file', task: 'One file in incoming/ arrived with nothing in it. Print its name.',
      hints: ['find searches a folder and can test each file.', 'find has a test called -empty.'], answer: 'find incoming -type f -empty',
      lesson: 'An empty file loads without an error and leaves a hole in the report. Check for it before the load starts.', other: { empty: '07' },
      accept: function (out, f, m) { var l = said(out).map(function (x) { return path(x, m); }); return l.length === 1 && l[0] === f.empty; } },
    { id: 'bad', title: 'The row that broke', task: 'One row in incoming/orders_2026-03-06.csv has the wrong number of columns. It should have 7. Show that row.',
      hints: ['A good row is 7 pieces with commas between them. grep -v keeps the lines that do not match a pattern.', "([^,]*,){6} means six times: anything but a comma, then a comma. After that comes one more piece and the end of the line: grep -vE '^([^,]*,){6}[^,]*$'"],
      answer: "grep -vE '^([^,]*,){6}[^,]*$' incoming/orders_2026-03-06.csv",
      lesson: 'Somebody wrote a thousand with a comma and did not quote it, so one column became two. Ask the sender to quote text or drop the separator.', other: { badId: 1020, badTotal: '2,000.00' },
      accept: function (out, f) { var got = said(out).map(row).filter(function (l) { return l !== f.header; }); return got.length === 1 && got[0] === f.bad; } },
    { id: 'errors', title: 'What failed most?', task: 'logs/load.log has lines marked INFO, WARN and ERROR. Which error code appears on the most ERROR lines? Print that code.',
      hints: ['Keep only the ERROR lines first. The code is the fourth word of each.', "cut -d ' ' -f 4 takes the fourth word. Then: sort | uniq -c | sort -rn | head -n 1."], answer: "grep ERROR logs/load.log | cut -d ' ' -f 4 | sort | uniq -c | sort -rn | head -n 1",
      lesson: 'Fix the most frequent cause first. There were more warnings than errors here, and they did not stop the load.', other: { errors: { duplicate_key: 2, bad_date: 3, timeout: 7, missing_column: 1 } },
      accept: function (out, f) { var l = said(out); if (l.length !== 1) return false; var w = words(l[0]); return w.length <= 2 && w[w.length - 1] === f.code && (w.length === 1 || /^\d+$/.test(w[0])); } },
    { id: 'run', title: 'Permission denied', task: 'Last night the scheduler said "Permission denied" for scripts/run_load.sh. Change the file so that its owner may run it. Leave reading and writing as they are.',
      hints: ['ls -l shows who may do what. The letter x means run.', 'chmod +x adds the right to run.'], answer: 'chmod +x scripts/run_load.sh',
      lesson: 'A file copied from a laptop or a zip often loses its run bit. Set it in Git too, so the next checkout keeps it.', other: null,
      accept: function (out, f, m) { var s = m.stat(TERM.HOME + '/scripts/run_load.sh'); return !!s && (s.mode & 64) !== 0 && (s.mode & 511 & ~73) === 420; } }
  ];
  /* the day that checks a job */
  TERM.other = function (job) { return job.other ? TERM.world(job.other) : null; };
  if (typeof module !== 'undefined' && module.exports) module.exports = TERM;
})(typeof window !== 'undefined' ? window : globalThis);
