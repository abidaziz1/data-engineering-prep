/* System design course labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what DuckDB, fastavro and Python printed when the programs of the course ran on the made-up Brewline app events.
   Prices in the cost lab are examples that the lab says are examples. Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags.
   Kafka, Kinesis, Flink, Spark, S3, Snowflake, BigQuery and every cloud service did not run. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var W = (LAB.W = LAB.W || {});
  var esc = LAB.esc, md = LAB.md, G = LAB.get;

  function chips(list, cur, act, fmt) {
    return '<div class="sel-chips">' + list.map(function (k) { return '<button type="button" class="sel-chip' + (String(k) === String(cur) ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(String(k)) + '">' + esc(fmt ? fmt(k) : String(k)) + '</button>'; }).join('') + '</div>';
  }
  function row(label, inner) { return '<div class="lab-row"><span class="lab-l">' + esc(label) + '</span>' + inner + '</div>'; }
  function table(cols, rows, rowCls, numFrom) {
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + cols.map(function (c, ci) { return '<th' + (numFrom != null && ci >= numFrom ? ' class="rnum"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, ri) { return '<tr class="' + (rowCls ? rowCls(r, ri) || '' : '') + '">' + r.map(function (c, ci) { return '<td' + (numFrom != null && ci >= numFrom ? ' class="rnum"' : '') + '>' + esc(String(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function big(items) {
    /* n3, n5 and n6 rows break into even rows; a long number gets a smaller size so that it never splits in the middle */
    return '<div class="lab-out n' + items.length + '">' + items.map(function (x) {
      var len = String(x[0]).length;
      return '<div class="big' + (len > 12 ? ' long' : len > 8 ? ' mid' : '') + (x[2] ? ' ' + x[2] : '') + '"><b>' + esc(String(x[0])) + '</b><span>' + esc(x[1]) + '</span></div>';
    }).join('') + '</div>';
  }
  function callout(kind, text) { return '<div class="callout ' + kind + '">' + md(text) + '</div>'; }
  function note(recorded, computed, plain) {
    return '<p class="lab-note"><span class="pill real">Recorded</span>' + md(recorded) + (computed ? ' <span class="pill">Computed</span>' + md(computed) : '') + (plain ? md(plain) : '') + '</p>';
  }
  function bar(label, v, max, text, cls) {
    var pc = max > 0 ? Math.max(1, Math.min(100, v / max * 100)) : 0;
    if (v === 0) pc = 0;
    return '<div class="lane"><span class="lane-n">' + esc(label) + '</span><div class="lane-track"><i class="' + (cls || '') + '" style="width:' + pc + '%"></i></div><span class="lane-v">' + esc(text) + '</span></div>';
  }
  var n = G.n, one = G.one;
  function tenths(x) { return Math.round(Number(x) * 10); }
  function clock(sec) { return ('0' + Math.floor(sec / 3600) % 24).slice(-2) + ':' + ('0' + Math.floor(sec / 60) % 60).slice(-2); }

  /* ====================== 1. Size it ====================== */
  W.sizelab = (function () {
    var SC = ['today', 'year 3', 'global'];
    var PK = [['hour', 'busiest hour', 3600], ['five minutes', 'busiest five minutes', 300], ['minute', 'busiest minute', 60], ['second', 'busiest second', 1]];
    var FM = [['json lines', 'JSON lines'], ['avro, deflate', 'Avro, deflate'], ['parquet, zstd', 'Parquet, zstd']];
    var KEEP = [7, 30, 395], COPIES = [1, 3];
    function calc(st) {
      var L = G.row('ladder', st.sc), P = G.row('traffic.today', st.pk), F = G.row('formats.sizes', st.fm), secs = PK.filter(function (x) { return x[0] === st.pk; })[0][2];
      var perDay = Number(L.events_per_day), mult = perDay / G.counts('ladder').events_today, bT = tenths(F.per_event);
      var avgT = Math.floor((perDay * 10 + 43200) / 86400), peakT = Math.floor((Number(P.events) * mult * 20 + secs) / (2 * secs));      /* the busiest window of that size has as many times more events as the day has, in tenths of a second, rounded half up */
      G.expect(avgT / 10 === Number(L.avg_per_s), 'the average events a second of the ladder is the events a day over 86,400 seconds, rounded to one decimal');
      return {
        L: L, P: P, F: F, perDay: perDay, pk: Number(P.times_average), avg: avgT / 10, peak: peakT / 10, bT: bT, bps: peakT * bT / 100,
        dayBytes: Number(BigInt(perDay) * BigInt(bT) / 10n),
        kept: Number(BigInt(perDay) * BigInt(st.keep) * BigInt(st.cp) * BigInt(bT) / 10n)
      };
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a scale, a peak, a format and how long you keep it.',
      say: function () { return 'Brewline today, in year 3 and at global size. Pick a scale and how you measure the peak, then the format you store and how long you keep it. Read the rate a design must survive and the bytes it must hold.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.sz || (A.local.sz = { sc: 'year 3', pk: 'minute', fm: 'parquet, zstd', keep: 395, cp: 1 });
        var c = calc(st);
        if (st.pk === 'minute') G.expect(c.peak === Number(c.L.peak_per_s), 'the busiest minute of the ladder is the average rate times the factor of the busiest minute');
        var jsonB = G.row('formats.sizes', 'json lines').per_event, parqB = G.row('formats.sizes', 'parquet, zstd').per_event;
        var peakName = PK.filter(function (x) { return x[0] === st.pk; })[0][1], fmName = FM.filter(function (x) { return x[0] === st.fm; })[0][1];
        var out = '<div class="lab">' + row('Scale', chips(SC, st.sc, 'sz-sc', function (k) { return k + ' (' + n(G.row('ladder', k).stores) + ' stores)'; }));
        out += row('Peak', chips(PK.map(function (x) { return x[0]; }), st.pk, 'sz-pk', function (k) { return PK.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += row('Format', chips(FM.map(function (x) { return x[0]; }), st.fm, 'sz-fm', function (k) { return FM.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += row('Keep', chips(KEEP, st.keep, 'sz-keep', function (k) { return k + ' days'; }));
        out += row('Copies', chips(COPIES, st.cp, 'sz-cp', function (k) { return k + (k === 1 ? ' copy' : ' copies'); }));
        out += big([
          [n(c.perDay), 'events a day'],
          [n(c.avg), 'events a second, on average'],
          [n(c.peak), 'events a second at the ' + peakName + ' (' + one(c.pk) + ' times the average)', 'warn'],
          [G.bytes(c.dayBytes), 'a day, as ' + fmName],
          [G.bytes(c.kept), 'kept for ' + st.keep + ' days, ' + st.cp + (st.cp === 1 ? ' copy' : ' copies')],
          [G.bytes(c.bps) + '/s', 'written at the ' + peakName]
        ]);
        out += callout('tip', 'At **' + st.sc + '** size the **' + peakName + '** brings **' + n(c.peak) + '** events a second, **' + one(c.pk) + '** times the average of **' + n(c.avg) + '**. A design that is sized for the average falls behind at every peak. As **' + fmName + '** an event takes **' + one(c.F.per_event) +
          '** bytes. JSON lines take **' + one(jsonB / parqB) + '** times the bytes of Parquet with zstd.');
        out += note(' The events of today, of its busiest second, minute, five minutes and hour, and the bytes an event takes in each format come from `traffic.py` and `formats.py`.',
          ' Year 3 is **50** times today (400 stores is 33 times as many as 12, and each store sends 50% more events). Global is **100** times year 3. These two factors are assumptions of the course. Every other number is multiplication in this page, with the shape of the day of today at every scale.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'sz-sc') st.sc = v;
          if (act === 'sz-pk') st.pk = v;
          if (act === 'sz-fm') st.fm = v;
          if (act === 'sz-keep') st.keep = +v;
          if (act === 'sz-cp') st.cp = +v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 2. A consumer that falls behind ====================== */
  W.chainlab = (function () {
    function chart(curve, cls, markIx) {
      var wd = 720, ht = 220, l = 56, r = 12, t = 14, b = 28, pw = wd - l - r, ph = ht - t - b, mx = Math.max.apply(null, curve), N = curve.length;
      var X = function (k) { return l + pw * k / N; }, Y = function (v) { return mx > 0 ? t + ph - ph * v / mx : t + ph; };
      var d = 'M' + X(0).toFixed(1) + ' ' + Y(0).toFixed(1);
      curve.forEach(function (v, k) { d += ' L' + X(k + 1).toFixed(1) + ' ' + Y(v).toFixed(1); });
      d += ' L' + X(N).toFixed(1) + ' ' + Y(0).toFixed(1) + ' Z';
      var s = '<svg class="chart" viewBox="0 0 ' + wd + ' ' + ht + '" role="img" aria-label="Events waiting in the queue at the end of every ten minutes, over 30 hours">';
      [0, 6, 12, 18, 24, 30].forEach(function (h) {
        var x = l + pw * h / 30;
        s += '<line class="gl" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + t + '" y2="' + (t + ph) + '"/><text class="tx" x="' + x.toFixed(1) + '" y="' + (ht - 8) + '" text-anchor="' + (h === 30 ? 'end' : 'middle') + '">' + ('0' + (h % 24)).slice(-2) + ':00</text>';
      });
      s += '<line class="ax" x1="' + l + '" x2="' + (l + pw) + '" y1="' + (t + ph) + '" y2="' + (t + ph) + '"/><text class="tx" x="' + (l - 6) + '" y="' + (t + ph) + '" text-anchor="end">0</text><text class="tx" x="' + (l - 6) + '" y="' + (t + 11) + '" text-anchor="end">' + n(mx) + '</text>';
      s += '<path class="area ' + cls + '" d="' + d + '"/>';
      if (markIx != null) s += '<line class="mark" x1="' + X(markIx).toFixed(1) + '" x2="' + X(markIx).toFixed(1) + '" y1="' + t + '" y2="' + (t + ph) + '"/>';
      return s + '</svg>';
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick how many events a second the consumer handles.',
      say: function () { return 'One day of Brewline at today\'s size arrives second by second. A consumer that handles a fixed number of events a second reads the queue in order. Pick its speed and read how far behind it falls.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var B = G.counts('backlog'), rows = G.table('backlog.consumers').rows;
        var st = A.local.ch || (A.local.ch = { c: '14' });
        var r = rows.filter(function (x) { return String(x[0]) === st.c; })[0] || rows[0];
        var cap = r[0], curve = B.curve[String(cap)];
        G.expect(curve.length === 180 && Math.max.apply(null, curve) >= r[1] - cap * 600, 'the curve of the queue has 180 points of ten minutes and reaches the recorded peak');
        var avg = B.events / 86400, util = Math.round(avg / cap * 1000) / 10;
        var late = r[2] > 60, cls = r[2] > 600 ? 'bad' : r[2] > 60 ? '' : 'good';
        var at = /^(\d\d):(\d\d):(\d\d)/.exec(r[3]);
        var mark = at ? (+at[1] * 3600 + +at[2] * 60 + +at[3]) / 600 : null;
        var avgR = rows[0][0], peakR = rows[rows.length - 1][0];
        var out = '<div class="lab">' + row('Consumer speed', chips(rows.map(function (x) { return x[0]; }), cap, 'ch-c', function (k) { return k + ' a second'; }));
        out += big([
          [n(r[1]), 'most events waiting', cls],
          [r[2] ? G.dur(r[2]) : 'none', 'longest wait before an event is handled', cls],
          [r[3] === 'never' ? 'never' : r[3], 'time of the longest wait'],
          [G.dur(r[4]), 'time with a wait over a minute', r[4] ? 'bad' : 'good'],
          [r[5] === 'always' ? 'always' : r[5], 'queue empty for good from'],
          [one(util) + '%', 'busy on average, at ' + one(avg) + ' events a second']
        ]);
        out += chart(curve, cls, r[2] ? mark : null);
        var msg;
        if (cap === avgR) msg = 'A consumer as fast as the **average** (' + one(avg) + ' events a second) never catches up. The morning peak builds a queue of **' + n(r[1]) + '** events, an event waits up to **' + G.dur(r[2]) + '**, and the queue is empty only at **' + r[5] + '**. People look at a dashboard that is hours old.';
        else if (cap === peakR) msg = 'A consumer as fast as the **busiest second** never waits, and it is busy **' + one(util) + '%** of the time on average. The speed is paid for all day to cover a few seconds.';
        else if (late) msg = 'This consumer is faster than the average and still falls behind in the morning: up to **' + G.dur(r[2]) + '**, with **' + G.dur(r[4]) + '** of the day over a minute behind. Extra speed that is below the peak only makes the queue shorter and the wait shorter.';
        else msg = 'This consumer keeps up: the longest wait is **' + G.dur(r[2]) + '**. It is busy **' + one(util) + '%** of the time on average. That idle time is the price of handling the peak.';
        out += callout(late ? (r[2] > 600 ? 'bad' : 'warn') : 'good', msg);
        out += note(' One day made with the rules of the course at today\'s size (**' + n(B.events) + '** events, **' + one(avg) + '** a second on average, **' + n(B.busiest_second) + '** in the busiest second). The queue is the events that arrived and were not handled yet, second by second. The chart shows it every ten minutes.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'ch-c') st.c = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 3. Windows, a watermark and late events ====================== */
  W.windowlab = (function () {
    var STREAM = [5, 12, 48, 61, 55, 70, 118, 64, 125, 130, 40, 185, 127, 240, 61, 245];      /* event times in seconds, in the order the events arrive */
    var SIZES = [30, 60, 120], BOUNDS = [0, 10, 30, 60], ALLOW = [0, 30, 120], SPAN = 250;
    function run(size, bound, allowed) {
      var counts = {}, first = {}, fix = {}, status = [], newest = null, nxt = null;
      STREAM.forEach(function (t, k) {
        var wm = newest === null ? null : newest - bound, start = t - t % size, s;
        if (wm !== null && start + size + allowed <= wm) s = 'late';
        else {
          counts[start] = (counts[start] || 0) + 1;
          s = (wm !== null && start + size <= wm) ? 'fix' : 'ok';
          if (s === 'fix') fix[start] = (fix[start] || 0) + 1;
        }
        status.push(s);
        if (newest === null || t > newest) {
          newest = t;
          if (nxt === null) nxt = newest - newest % size;
          wm = newest - bound;
          while (nxt + size <= wm) { if (first[nxt] === undefined) first[nxt] = k + 1; nxt += size; }
        }
      });
      return { counts: counts, first: first, fix: fix, status: status };
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a window, a watermark bound and an allowed lateness.',
      say: function () { return 'Sixteen events arrive in the order of the list. Their event times are not in order. Pick the size of the window, how long the watermark waits, and how long a closed window still takes late events, then read which events are counted.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.wl || (A.local.wl = { size: 60, bound: 0, allow: 0 });
        var res = run(st.size, st.bound, st.allow), truth = {};
        STREAM.forEach(function (t) { var w = t - t % st.size; truth[w] = (truth[w] || 0) + 1; });
        var wins = Object.keys(truth).map(Number).sort(function (a, b) { return a - b; });
        var dropped = res.status.filter(function (x) { return x === 'late'; }).length, fixes = res.status.filter(function (x) { return x === 'fix'; }).length;
        var wrong = wins.filter(function (w) { return (res.counts[w] || 0) !== truth[w]; }).length;
        G.expect(dropped + Object.keys(res.counts).reduce(function (a, k) { return a + res.counts[k]; }, 0) === STREAM.length, 'every event is counted or dropped');
        var out = '<div class="lab">' + row('Window', chips(SIZES, st.size, 'wl-size', function (k) { return k + ' s'; }));
        out += row('Watermark bound', chips(BOUNDS, st.bound, 'wl-bound', function (k) { return k + ' s'; }));
        out += row('Allowed lateness', chips(ALLOW, st.allow, 'wl-allow', function (k) { return k + ' s'; }));
        out += big([[dropped + ' of ' + STREAM.length, 'events dropped as too late', dropped ? 'bad' : 'good'], [fixes, 'corrections sent after a first result', fixes ? 'warn' : ''], [wrong + ' of ' + wins.length, 'windows with a wrong count', wrong ? 'bad' : 'good']]);
        out += '<div class="evs">' + STREAM.map(function (t, k) {
          var lines = '';
          for (var w = st.size; w < SPAN; w += st.size) lines += '<span class="win" style="left:' + (w / SPAN * 100) + '%"></span>';
          var cls = res.status[k] === 'late' ? 'late' : res.status[k] === 'fix' ? 'fix' : 'counted';
          var txt = res.status[k] === 'late' ? 'dropped: its window was closed' : res.status[k] === 'fix' ? 'counted after the first result: a correction' : 'counted';
          return '<div class="ev"><span class="no">' + (k + 1) + '</span><div class="track">' + lines + '<span class="dot ' + cls + '" style="left:' + (t / SPAN * 100) + '%"></span></div><span class="what ' + (cls === 'counted' ? '' : cls) + '">t = ' + t + ' s, ' + txt + '</span></div>';
        }).join('') + '</div>';
        out += table(['Window', 'Truth', 'Counted', 'First result after event', 'Corrections'], wins.map(function (w) {
          return [w + ' to ' + (w + st.size) + ' s', truth[w], res.counts[w] || 0, res.first[w] === undefined ? 'not yet' : '#' + res.first[w], res.fix[w] || 0];
        }), function (r) { return r[1] !== r[2] ? 'dup' : (r[4] ? 'new' : ''); }, 1);
        var msg;
        if (!dropped && !fixes) msg = 'Nothing is late for this setting: every event is counted in its own window. Look at the bound: a bigger bound waits longer before a window sends its first result.';
        else if (!dropped) msg = 'No event is lost. **' + fixes + '** events arrive after their window sent a first result, and each one sends a **correction**. Whoever reads the result must accept an update.';
        else msg = '**' + dropped + '** events arrive after their window was closed and are **dropped**, so **' + wrong + '** of **' + wins.length + '** windows hold less than the truth. A bigger bound or an allowed lateness keeps them, and costs time or corrections.';
        out += callout(dropped ? 'bad' : fixes ? 'warn' : 'good', msg);
        out += note(' This is a small made-up stream. The same rules ran on **' + n(G.counts('windows').events) + '** events in `windows.py`, and the table of results is in the lesson that follows.', ' The watermark before an event is the newest event time seen so far minus the bound. A window ends at its start plus its size and sends its first result when the watermark reaches its end. An event is dropped when the watermark has passed the end of its window by more than the allowed lateness.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = +el.getAttribute('data-v');
          if (act === 'wl-size') st.size = v;
          if (act === 'wl-bound') st.bound = v;
          if (act === 'wl-allow') st.allow = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 4. Which files does a question open? ====================== */
  W.layoutlab = (function () {
    var LAY = ['by day', 'by hour', 'by five minutes'], QS = ['one day', 'one hour', 'one user, all month'];
    function q(l, k) { var r = G.table('layout.queries').rows.filter(function (x) { return x[0] === l && x[1] === k; })[0]; if (!r) throw new Error('layout.queries has no row ' + l + ' / ' + k); return { read: r[2], total: r[3], data: r[4], bytes: r[5], matched: r[6] }; }
    function sortRow(f, k) { var r = G.table('layout.sorts').rows.filter(function (x) { return x[0] === f && x[1] === k; })[0]; if (!r) throw new Error('layout.sorts has no row ' + f + ' / ' + k); return { groups: r[2], kept: r[3], bytes: r[4], data: G.bytes(r[4]) }; }
    return {
      steps: function () { return 1; },
      hint: 'Pick what to look at, then a layout and a question.',
      say: function () { return 'The same 30 days of events, written in different layouts. Ask the same question of each and read how many files DuckDB opened and how much it read. A layout that is good for one question can be bad for another.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.lo || (A.local.lo = { mode: 'folders', l: 'by hour', q: 'one hour', f: 'in arrival order', sq: 'one user' });
        var out = '<div class="lab">' + row('Look at', chips(['folders', 'sort', 'erase'], st.mode, 'lo-mode', function (k) { return { folders: 'folder layouts', sort: 'sort order inside a file', erase: 'erasing one user' }[k]; }));
        if (st.mode === 'folders') {
          var LY = G.table('layout.layouts').rows.filter(function (x) { return x[0] === st.l; })[0], c = q(st.l, st.q);
          out += row('Layout', chips(LAY, st.l, 'lo-l', function (k) { return k + ' (' + n(G.row('layout.layouts', k).files) + ' files)'; }));
          out += row('Question', chips(QS, st.q, 'lo-q'));
          out += big([[n(c.read) + ' of ' + n(c.total), 'files opened', c.read === c.total ? 'bad' : c.read === 1 ? 'good' : 'warn'], [c.data, 'data read'], [n(c.matched), 'rows that match'], [G.bytes(LY[2]), 'all files together'], [G.bytes(LY[3]), 'an average file']]);
          var mx = Math.max.apply(null, LAY.map(function (l) { return q(l, st.q).bytes; }));
          out += '<div class="lab-h">Data read for "' + esc(st.q) + '" in each layout</div>' + LAY.map(function (l) { var x = q(l, st.q); return bar(l, x.bytes, mx, x.data, l === st.l ? 'good' : ''); }).join('');
          var best = LAY.slice().sort(function (a, b) { return q(a, st.q).bytes - q(b, st.q).bytes; })[0];
          out += callout(best === st.l ? 'good' : 'warn', best === st.l ? 'For "' + st.q + '", **' + st.l + '** reads the least: **' + c.data + '** from **' + n(c.read) + '** of **' + n(c.total) + '** files.' :
            '**' + best + '** answers "' + st.q + '" with **' + q(best, st.q).data + '**. This layout reads **' + c.data + '** and opens **' + n(c.read) + '** files. The folders can skip files only by the columns in their names, day and hour here. A question about a user has to open every file.');
        } else if (st.mode === 'sort') {
          var sr = sortRow(st.f, st.sq), tot = sr.groups;
          out += row('File', chips(['in arrival order', 'sorted by user'], st.f, 'lo-f'));
          out += row('Question', chips(['one user', 'one hour'], st.sq, 'lo-sq'));
          out += big([[sr.kept + ' of ' + tot, 'row groups that the footer cannot rule out', sr.kept === tot ? 'bad' : 'good'], [sr.data, 'the two columns that the question needs, in those groups'], [n(G.counts('events').events) + ' rows', 'in ' + tot + ' row groups of about 10,000']]);
          out += callout(sr.kept === tot ? 'bad' : 'good', sr.kept === tot ? 'The minimum and maximum in every row group cover the value, so nothing can be skipped. When the file is **' + st.f + '**, the footer of each group says "from the smallest to the largest ' + (st.sq === 'one user' ? 'user id' : 'time') + '", and that is the whole range.' :
            'The footer rules out all but **' + sr.kept + '** of **' + tot + '** row groups, because in this order the values of a group sit close together. A sort order helps the question that matches it, and hurts the other one.');
        } else {
          var E = G.table('layout.erase').rows, mxe = Math.max.apply(null, E.map(function (r) { return r[3]; }));
          out += big(E.map(function (r) { return [n(r[1]) + ' of ' + n(r[2]), r[0] + ': files that hold the user, ' + G.bytes(r[3]) + ' to rewrite', r[1] === 0 ? '' : 'warn']; }));
          out += '<div class="lab-h">Bytes to rewrite to erase one user</div>' + E.map(function (r) { return bar(r[0], r[3], mxe, G.bytes(r[3]) + ' in ' + n(r[1]) + ' files', ''); }).join('');
          out += callout('tip', 'An erasure request means rewriting **every file that holds the user**. A folder for each day puts the whole day in the file, so **' + G.bytes(E[0][3]) + '** is rewritten for a user with a few dozen events. Smaller files make that cheap and make every other question open more files.');
        }
        out += note(st.mode === 'sort' ?
          ' Real files written by DuckDB ' + G.meta('duckdb') + ' with zstd. The row groups come from the minimum and maximum in the footer of each file. The bytes are the compressed size of the two columns that the question needs in the groups that stay, read from the same footer. The engine reports a "data read" too, but it differs from run to run when many groups are scanned, so it is not used. The events are made up. The sizes belong to this data, and the pattern is what carries over.' :
          ' Real files written by DuckDB ' + G.meta('duckdb') + ' with zstd, and the files and bytes that `EXPLAIN ANALYZE` reports. The events are made up. The sizes belong to this data, and the pattern is what carries over.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'lo-mode') st.mode = v;
          if (act === 'lo-l') st.l = v;
          if (act === 'lo-q') st.q = v;
          if (act === 'lo-f') st.f = v;
          if (act === 'lo-sq') st.sq = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 5. Crash a consumer ====================== */
  W.semlab = (function () {
    var DESIGNS = ['commit first, then write', 'write first, then commit', 'write first, then commit, keyed sink', 'write and commit in one transaction'];
    var CLEAN = [[1001, 450], [1002, 525], [1003, 300], [1004, 375], [1005, 600], [1006, 250]];
    var RETRY = [[1001, 450], [1002, 525], [1003, 300], [1003, 300], [1004, 375], [1005, 600], [1006, 250]];
    var POINTS = ['no crash', 'after the read', 'in the middle', 'after both steps'];
    var STEPS = [
      ['read, commit the offset, write the row', ['before the commit', 'after the commit and before the write', 'after the write']],
      ['read, write the row, commit the offset', ['before the write', 'after the write and before the commit', 'after the commit']],
      ['read, write the row by its key, commit the offset', ['before the write', 'after the write and before the commit', 'after the commit']],
      ['read, then write the row and the offset in one transaction', ['before the transaction', 'inside the transaction, before its commit', 'after the commit']]
    ];
    function sem(di, msgs, crash) {
      var sink = [], committed = 0, dbOffset = 0, keyed = di === 2;
      function write(o) { var m = msgs[o]; if (keyed) sink = sink.filter(function (r) { return r[0] !== m[0]; }); sink.push([m[0], m[1]]); }
      function consume(cr) {
        var start = di === 3 ? dbOffset : committed;
        for (var o = start; o < msgs.length; o++) {
          var here = cr && cr[0] === o ? cr[1] : 0;
          if (here === 1) return true;
          if (di === 0) { committed = o + 1; if (here === 2) return true; write(o); }
          else if (di === 3) {
            var saved = sink.slice(), savedOff = dbOffset;
            write(o); dbOffset = o + 1;
            if (here === 2) { sink = saved; dbOffset = savedOff; return true; }
          } else { write(o); if (here === 2) return true; committed = o + 1; }
          if (here === 3) return true;
        }
        return false;
      }
      if (consume(crash)) consume(null);
      return sink.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    }
    function judge(msgs, rows) {
      var want = {}, have = {}, lost = 0, dup = 0;
      msgs.forEach(function (m) { want[m[0]] = 1; });
      rows.forEach(function (r) { have[r[0]] = (have[r[0]] || 0) + 1; });
      Object.keys(want).forEach(function (k) { if (!have[k]) lost++; });
      Object.keys(have).forEach(function (k) { if (have[k] > 1) dup += have[k] - 1; });
      return { lost: lost, dup: dup };
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a design, a log and a crash point.',
      say: function () { return 'A consumer reads an order, writes it to the sink and commits its offset. It can crash at three points, and it restarts from the last committed offset. Pick a design and a crash point, and read what the sink holds after the restart.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.sm || (A.local.sm = { d: 1, retry: 0, p: 2, m: 3 });
        var msgs = st.retry ? RETRY : CLEAN, point = st.p, mi = Math.min(st.m, msgs.length);
        var rows = sem(st.d, msgs, point ? [mi - 1, point] : null), j = judge(msgs, rows);
        /* the page checks itself against the recording on every draw: all the schedules of this design, log and crash point */
        var all = point ? msgs.map(function (_, o) { return judge(msgs, sem(st.d, msgs, [o, point])); }) : [judge(msgs, sem(st.d, msgs, null))];
        var rec = G.table('semantics.matrix').rows.filter(function (r) { return r[0] === DESIGNS[st.d] && r[1] === (st.retry ? 'log with a producer retry' : 'clean log') && r[2] === POINTS[point]; })[0];
        G.expect(rec && rec[3] === all.length && rec[4] === all.filter(function (x) { return x.lost > 0; }).length && rec[5] === all.filter(function (x) { return x.dup > 0; }).length && rec[6] === all.filter(function (x) { return !x.lost && !x.dup; }).length, 'the page and the recording agree on every crash of ' + DESIGNS[st.d] + ', ' + POINTS[point]);
        var distinct = []; msgs.forEach(function (m) { if (distinct.indexOf(m[0]) < 0) distinct.push(m[0]); });
        var inSink = {}; rows.forEach(function (r) { inSink[r[0]] = (inSink[r[0]] || 0) + 1; });
        var good = !j.lost && !j.dup;
        var out = '<div class="lab">' + row('Design', chips([0, 1, 2, 3], st.d, 'sm-d', function (k) { return DESIGNS[k]; }));
        out += row('Log', chips([0, 1], st.retry, 'sm-r', function (k) { return k ? 'order 1003 sent twice' : 'each order once'; }));
        out += row('Crash', chips([0, 1, 2, 3], point, 'sm-p', function (k) { return POINTS[k]; }));
        if (point) out += row('On message', chips(msgs.map(function (_, k) { return k + 1; }), mi, 'sm-m', function (k) { return '#' + k + ' (' + msgs[k - 1][0] + ')'; }));
        out += '<p class="lab-note">' + md('Each message: **' + STEPS[st.d][0] + '**.' + (point ? ' The crash comes ' + STEPS[st.d][1][point - 1] + '.' : ' Nothing crashes.')) + '</p>';
        out += big([[rows.length, 'rows in the sink'], [distinct.length, 'orders in the log'], [j.lost, 'orders lost', j.lost ? 'bad' : 'good'], [j.dup, 'extra copies', j.dup ? 'bad' : 'good']]);
        out += '<div class="verdict-row"><span class="stamp ' + (good ? 'good' : 'bad') + '">' + (good ? 'The sink is right' : j.lost && j.dup ? 'Lost and duplicated' : j.lost ? 'A row is lost' : 'A row is duplicated') + '</span></div>';
        out += table(['Order', 'Amount in cents', 'Rows in the sink'], distinct.map(function (id) { return [id, msgs.filter(function (m) { return m[0] === id; })[0][1], inSink[id] || 0]; }), function (r) { return r[2] === 1 ? '' : 'dup'; }, 1);
        out += callout(good ? 'good' : 'bad', good ? (st.d === 2 ? 'The write is **keyed** by the order number, so a repeat replaces the row it repeats. Crashes and the producer retry both leave one row for each order.' : 'This crash leaves the sink right, because the restart does the work again and nothing was half done. Try another crash point.') :
          (j.lost ? 'The offset moved on before the row was written, so the restart never reads this message again. The order is **lost**, and nothing reports it.' : '') + (j.lost && j.dup ? ' ' : '') + (j.dup ? 'The same order is in the sink more than once. ' + (point === 2 && st.d === 1 ? 'The row was written and the offset was not, so the restart reads the message again and writes it again.' : st.retry && st.d === 3 ? 'The transaction protects the offset and the row together, and it cannot know that the producer sent order 1003 twice.' : 'An append cannot tell a repeat from a new row.') : ''));
        out += note(' The recorded results of all four designs, both logs and every crash point are in `semantics.py`, with a real DuckDB table as the sink. The page above runs the same rules and checks itself against that recording every time it draws.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = +el.getAttribute('data-v');
          if (act === 'sm-d') st.d = v;
          if (act === 'sm-r') st.retry = v;
          if (act === 'sm-p') st.p = v;
          if (act === 'sm-m') st.m = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 6. Pay for it ====================== */
  W.costlab = (function () {
    var SC = ['today', 'year 3', 'global'];
    var FM = [['json lines', 'JSON lines'], ['avro, deflate', 'Avro, deflate'], ['parquet, zstd', 'Parquet, zstd']];
    var LAY = ['by day', 'by hour', 'by five minutes'];
    var PRICE = { store: 23, scan: 5, hour: 0.1, speed: 500 };      /* example prices: dollars for a terabyte-month stored, a terabyte scanned, a consumer-hour, and the events a second that one consumer handles */
    /* bytes that the question "one day" read in the recording, for one layout; the recorded day had backfill.day_events events */
    function oneDayBytes(layout) {
      var r = G.table('layout.queries').rows.filter(function (x) { return x[0] === layout && x[1] === 'one day'; })[0];
      return Number(r[5]);
    }
    function calc(st) {
      var L = G.row('ladder', st.sc), perDay = Number(L.events_per_day), bT = tenths(G.row('formats.sizes', st.fm).per_event);
      var dayEvents = G.counts('backfill').day_events;
      var stored = Number(BigInt(perDay) * BigInt(st.keep) * BigInt(bT) / 10n);
      var perQuery = st.fm === 'parquet, zstd' ? Math.round(oneDayBytes(st.l) * perDay / dayEvents) : Number(BigInt(perDay) * BigInt(bT) / 10n);
      var scanned = perQuery * st.qd * 30;
      var rate = st.size === 'peak' ? Number(L.peak_per_s) : Number(L.avg_per_s);
      var consumers = Math.max(1, Math.ceil(rate / PRICE.speed));
      var storeCost = stored / 1e12 * PRICE.store, scanCost = scanned / 1e12 * PRICE.scan, runCost = consumers * 720 * PRICE.hour;
      return { stored: stored, perQuery: perQuery, scanned: scanned, rate: rate, consumers: consumers, storeCost: storeCost, scanCost: scanCost, runCost: runCost, total: storeCost + scanCost + runCost };
    }
    function usd(x) { return '$' + (x >= 100 ? Math.round(x) : Math.round(x * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: x >= 100 ? 0 : 2, maximumFractionDigits: x >= 100 ? 0 : 2 }); }
    return {
      calc: calc,
      usd: usd,
      steps: function () { return 1; },
      hint: 'Pick a scale, a format, a layout and how you size the consumers.',
      say: function () { return 'A bill has three parts: bytes stored, bytes scanned and machines running. Pick the levers and read which part grows. The prices are examples. Replace them with the ones in your contract.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.cl || (A.local.cl = { sc: 'year 3', fm: 'json lines', l: 'by hour', keep: 395, qd: 1000, size: 'peak' });
        var c = calc(st);
        var mx = Math.max(c.storeCost, c.scanCost, c.runCost);
        var out = '<div class="lab">' + row('Scale', chips(SC, st.sc, 'cl-sc'));
        out += row('Format', chips(FM.map(function (x) { return x[0]; }), st.fm, 'cl-fm', function (k) { return FM.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += row('Layout', chips(LAY, st.l, 'cl-l'));
        out += row('Keep', chips([30, 395], st.keep, 'cl-keep', function (k) { return k + ' days'; }));
        out += row('Questions a day', chips([100, 1000, 10000], st.qd, 'cl-qd', function (k) { return n(k); }));
        out += row('Consumers sized for', chips(['average', 'peak'], st.size, 'cl-size', function (k) { return 'the ' + k; }));
        out += big([[usd(c.total), 'a month, all three parts', 'warn'], [usd(c.storeCost), 'storage: ' + G.bytes(c.stored) + ' kept'], [usd(c.scanCost), 'scanning: ' + G.bytes(c.perQuery) + ' a question'], [usd(c.runCost), c.consumers + (c.consumers === 1 ? ' consumer' : ' consumers') + ' running all month']]);
        out += bar('storage', c.storeCost, mx, usd(c.storeCost), '') + bar('scanning', c.scanCost, mx, usd(c.scanCost), '') + bar('consumers', c.runCost, mx, usd(c.runCost), '');
        out += callout('tip', 'Each question asks for **one day**. As **' + FM.filter(function (x) { return x[0] === st.fm; })[0][1] + '**' + (st.fm === 'parquet, zstd' ? ' in a layout **' + st.l + '**' : ', which cannot skip columns or folders in this lab') + ', a question reads **' + G.bytes(c.perQuery) + '**. The consumers are sized for the **' + st.size + '** of **' + n(c.rate) + '** events a second' +
          (st.size === 'average' ? ', which saves money and lets the queue fall behind at every peak.' : '.'));
        out += '<p class="lab-note"><span class="pill">Assumed</span>' + md(' Example prices, not a quote from any provider: **$' + PRICE.store + '** a terabyte-month stored, **$' + PRICE.scan + '** a terabyte scanned, **$' + PRICE.hour.toFixed(2) + '** an hour for a consumer that handles **' + PRICE.speed + '** events a second, **720** hours in a month. The scale, the daily rhythm and the one-day data read come from the recording. Scans of other formats read the whole day.') + '</p>';
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'cl-sc') st.sc = v;
          if (act === 'cl-fm') st.fm = v;
          if (act === 'cl-l') st.l = v;
          if (act === 'cl-keep') st.keep = +v;
          if (act === 'cl-qd') st.qd = +v;
          if (act === 'cl-size') st.size = v;
          A.render(true);
        };
      }
    };
  })();
  /* ====================== 7. Which alert rule do you trust? ====================== */
  W.alertlab = (function () {
    var RULES = ['below 100 an hour', 'below 1,000 an hour', 'below half of the usual for the hour', 'below 30% of the usual for the hour'];
    var FAILS = [
      { name: 'no failure', hours: [], cut: null },
      { name: '60% of the events lost from 07:00 to 09:00', hours: [7, 8], cut: function (v) { return Math.floor(v * 2 / 5); } },
      { name: 'nothing arrives from 02:00 to 05:00', hours: [2, 3, 4], cut: function () { return 0; } },
      { name: 'nothing arrives from 12:00 to 15:00', hours: [12, 13, 14], cut: function () { return 0; } }
    ];
    var SHORT = ['below 100', 'below 1,000', 'below half of usual', 'below 30% of usual'];
    function hh(h) { return ('0' + h).slice(-2) + ':00'; }
    function median(v) { var s = v.slice().sort(function (a, b) { return a - b; }), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; }
    function load() {
      var M = G.table('volume.matrix').rows.map(function (r) { return r.slice(1); }), U = G.table('volume.usual').rows.map(function (r) { return r[1]; });
      var di = G.counts('volume').day_index;
      for (var h = 0; h < 24; h++) G.expect(median(M.map(function (r) { return r[h]; })) === U[h], 'the usual level of ' + hh(h) + ' is the median of its 30 days');
      return { M: M, U: U, day: di, dayName: G.table('volume.matrix').rows[di][0] };
    }
    function fires(ri, U, h, v) { return ri === 0 ? v < 100 : ri === 1 ? v < 1000 : ri === 2 ? v * 2 < U[h] : v * 10 < U[h] * 3; }
    function limit(ri, U, h) { return ri === 0 ? 100 : ri === 1 ? 1000 : ri === 2 ? U[h] / 2 : U[h] * 0.3; }
    return {
      steps: function () { return 1; },
      hint: 'Pick an alert rule and a failure.',
      say: function () { return 'One normal day of the recording, hour by hour. Pick an alert rule, and a failure that is put into some hours of that day. Read which hours raise an alert, and how many alerts the same rule raises in 30 normal days.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.al || (A.local.al = { r: 0, f: 1 });
        var D = load(), U = D.U, day = D.M[D.day], F = FAILS[st.f], total = 0, nDays = D.M.length;
        D.M.forEach(function (r) { r.forEach(function (v, h) { if (fires(st.r, U, h, v)) total++; }); });
        var seen = day.map(function (v, h) { return F.hours.indexOf(h) >= 0 ? F.cut(v) : v; });
        var fired = seen.map(function (v, h) { return fires(st.r, U, h, v); });
        var caught = F.hours.filter(function (h) { return fired[h]; }).length, others = fired.filter(function (x, h) { return x && F.hours.indexOf(h) < 0; }).length;
        var rec = G.table('volume.rules').rows.filter(function (r) { return r[0] === RULES[st.r]; })[0];
        G.expect(rec && rec[1] === total && rec[2] === nDays * 24, 'the page and the recording agree on the alerts of "' + RULES[st.r] + '" in 30 normal days');
        var quiet = day.map(function (v, h) { return fires(st.r, U, h, v); }).filter(Boolean).length;
        G.expect(rec[3] === quiet, 'the page and the recording agree on the alerts of "' + RULES[st.r] + '" on the normal day');
        if (F.hours.length) {
          var rf = G.table('volume.failures').rows.filter(function (r) { return r[0] === F.name && r[1] === RULES[st.r]; })[0];
          G.expect(rf && rf[2] === F.hours.length && rf[3] === caught && rf[4] === others, 'the page and the recording agree on "' + F.name + '" with "' + RULES[st.r] + '"');
        }
        var out = '<div class="lab">' + row('Alert rule', chips([0, 1, 2, 3], st.r, 'al-r', function (k) { return RULES[k]; }));
        out += row('Failure', chips([0, 1, 2, 3], st.f, 'al-f', function (k) { return FAILS[k].name; }));
        var noisy = total > 100 ? 'bad' : total > 1 ? 'warn' : 'good', perDay = total / nDays, perDayTxt = perDay >= 0.1 ? one(perDay) : perDay.toFixed(2);
        out += big(F.hours.length ?
          [[total + ' of ' + (nDays * 24), 'hours with an alert in 30 normal days', noisy], [perDayTxt, 'alerts a day when nothing is wrong', noisy], [caught + ' of ' + F.hours.length, 'failing hours with an alert', caught === F.hours.length ? 'good' : 'bad'], [others, 'other hours of that day with an alert', others ? 'warn' : 'good']] :
          [[total + ' of ' + (nDays * 24), 'hours with an alert in 30 normal days', noisy], [perDayTxt, 'alerts a day when nothing is wrong', noisy], [quiet + ' of 24', 'hours with an alert on ' + D.dayName, quiet ? 'warn' : 'good']]);
        out += '<div class="lab-h">' + esc(D.dayName) + ', events that arrived in each hour</div><div class="parts">' + seen.map(function (v, h) {
          var inF = F.hours.indexOf(h) >= 0, cls = inF ? (fired[h] ? 'hit' : 'miss') : (fired[h] ? 'noise' : 'ok');
          return '<div class="part ' + cls + '">' + hh(h) + '<small>' + n(v) + '</small></div>';
        }).join('') + '</div>';
        out += '<p class="lab-note">' + md('**Green**: a failing hour that raised an alert. **Red, dashed**: a failing hour that raised none. **Amber**: an alert in an hour where nothing failed. The failing hours show the count after the failure.') + '</p>';
        var msg, kind;
        if (!F.hours.length) {
          if (total > 100) { msg = 'Nothing is wrong on this day, and the rule alerts on **' + quiet + '** of 24 hours. Over 30 normal days it alerts **' + n(total) + '** times, **' + perDayTxt + '** a day. A page that is almost always wrong teaches people to ignore it.'; kind = 'bad'; }
          else if (total > 1) {
            var hrs = [], lo = Infinity, hi = 0, usualRows = G.table('volume.usual').rows;
            D.M.forEach(function (r) { r.forEach(function (v, h) { if (fires(st.r, U, h, v) && hrs.indexOf(h) < 0) hrs.push(h); }); });
            hrs.sort(function (a, b) { return a - b; });
            hrs.forEach(function (h) { lo = Math.min(lo, usualRows[h][2]); hi = Math.max(hi, usualRows[h][3]); });
            msg = 'In 30 normal days this rule alerts **' + total + '** times, about once every **' + one(nDays / total) + '** days, and every alert falls in the quiet hours (' + hrs.map(hh).join(', ') + '). There an hour holds as few as **' + lo + '** events on one day and as many as **' + hi + '** on another, so a normal day sometimes crosses the limit.'; kind = 'warn';
          }
          else { msg = 'In 30 normal days this rule alerts **' + total + '** time. It is quiet. Pick a failure to see what it notices.'; kind = 'good'; }
        } else if (caught === F.hours.length && !others) {
          msg = 'All **' + caught + '** failing hours alert, and no other hour of the day does. The rule compares each hour with its own usual level, so a quiet night and a busy morning both get a fair limit.'; kind = 'good';
        } else if (caught === F.hours.length) {
          msg = 'The failure is caught, and **' + others + '** other hours of the same day alert as well. The page about the failure arrives with **' + others + '** pages about nothing, and nobody knows which one is real.'; kind = 'warn';
        } else {
          var m = F.hours.filter(function (h) { return !fired[h]; })[0], lim = limit(st.r, U, m);
          msg = (caught ? '**' + (F.hours.length - caught) + '** of the **' + F.hours.length + '** failing hours' : 'The **' + F.hours.length + '** failing hours') + ' raise no alert. At **' + hh(m) + '** the hour shows **' + n(seen[m]) + '** events, and this rule alerts below **' + n(Math.round(lim)) + '**. The failure is real, and ' + (others ? 'the rule still raises **' + others + '** alerts about hours that are fine.' : 'the rule says nothing.'); kind = 'bad';
        }
        out += callout(kind, msg);
        out += note(' The events that arrived in each hour of the 30 days, the usual level of each hour (the median of the 30 days) and the alerts of every rule come from `volume.py`, run with DuckDB ' + G.meta('duckdb') + '. The page counts them again every time it draws and checks the result against the recording. The failures are made up: the program cuts the counts of some hours of one day.',
          ' The page works out each limit and the hours that fall below it.',
          ' A real check learns the usual level from earlier weeks, and from the same weekday. These events have no weekday effect, so the usual level here is easier to know than yours will be.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = +el.getAttribute('data-v');
          if (act === 'al-r') st.r = v;
          if (act === 'al-f') st.f = v;
          A.render(true);
        };
      }
    };
  })();
})();
