/* Look-ups into js/real.js, the file that terraform/verify/capture_tf.py writes: what Terraform and the AWS provider printed when the files of the course ran.
   Each look-up throws when a key is missing, so a typo in a lesson fails the lint instead of showing "undefined".
   The runs went against moto, an AWS emulator. Nothing ran on AWS. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var R = LAB.real;
  if (!R) throw new Error('js/real.js is missing. Run: python terraform/verify/capture_tf.py');

  function need(bag, key, what) {
    var v = bag && bag[key];
    if (v === undefined || v === null) throw new Error('real.js has no ' + what + ' "' + key + '". Re-run capture_tf.py or fix the key.');
    return v;
  }

  var G = (LAB.get = {
    meta: function (k) { return need(R.meta, k, 'meta value'); },
    /* a file of the course project that was run */
    file: function (k) { return need(R.files, k, 'file').replace(/\n+$/, ''); },
    /* recorded text: what a command printed, or a file that Terraform wrote */
    text: function (k) { return need(R.text, k, 'text'); },
    counts: function (k) { return need(R.counts, k, 'counts'); },
    /* a recorded plan as data: { format_version, resource_changes: [{ address, type, change: { actions } }] } */
    plan: function (k) { return need(R.plans, k, 'plan'); },
    /* one case of the plan lab: { error, touched: [[address, actions]], totals: { import, add, change, destroy } } */
    kase: function (k) { return need(R.counts, 'case.' + k, 'case'); },
    /* the line that sums up a plan, built from the recorded totals */
    sum: function (t) { return (t.import ? t.import + ' to import, ' : '') + t.add + ' to add, ' + t.change + ' to change, ' + t.destroy + ' to destroy'; },
    n: function (x) { return Number(x).toLocaleString('en-US'); },

    at: function (code, re) {
      var l = code.split('\n');
      for (var i = 0; i < l.length; i++) if (re.test(l[i])) return i + 1;
      throw new Error('no line matches ' + re + ' in ' + code.slice(0, 60));
    },
    /* [first, last] line numbers: from the first line that matches `a` to the first line at or after it that matches `b` */
    span: function (code, a, b) {
      var s = G.at(code, a);
      if (!b) return [s, s];
      var l = code.split('\n');
      for (var i = s - 1; i < l.length; i++) if (b.test(l[i])) return [s, i + 1];
      throw new Error('no line matches ' + b + ' after line ' + s);
    },
    /* the lines of a recorded text from the first line that matches `a` to the first line at or after it that matches `b` (or `n` lines) */
    clip: function (key, a, b) {
      var l = G.text(key).split('\n'), s = 0;
      while (s < l.length && !a.test(l[s])) s++;
      if (s === l.length) throw new Error('text "' + key + '" has no line that matches ' + a);
      if (typeof b === 'number') return l.slice(s, s + b).join('\n').replace(/\n+$/, '');
      for (var i = s; i < l.length; i++) if (b.test(l[i])) return l.slice(s, i + 1).join('\n');
      throw new Error('text "' + key + '" has no line that matches ' + b + ' after line ' + (s + 1));
    },
    grep: function (key, re) {
      var out = G.text(key).split('\n').filter(function (l) { return re.test(l); });
      if (!out.length) throw new Error('text "' + key + '" has no line that matches ' + re);
      return out.join('\n');
    },
    /* a lesson relies on a fact in the recording: fail the lint when a new recording says otherwise */
    expect: function (cond, msg) { if (!cond) throw new Error('lesson no longer matches the recording: ' + msg); return true; },

    /* terminal lines from what Terraform printed, coloured the way Terraform colours a plan. o.cmd is printed first. */
    plain: function (text, o) {
      o = o || {};
      var out = [];
      if (o.cmd) out.push({ c: 'cmd', t: '$ ' + o.cmd, d: 350 });
      text.split('\n').forEach(function (ln) {
        var c = 'out';
        if (/^\s*(?:Error\b|│ Error)|must be replaced|will be destroyed|forces replacement|\bfail$|^Failure!|Planning failed/.test(ln)) c = 'err';
        else if (/^\s*-\/\+|^\s*\+\/-|^\s*~ |^Warning|will be updated|has changed|has moved|no longer be managed|Note: Objects/.test(ln)) c = 'warn';
        else if (/^\s*\+ |will be created|will be imported|Apply complete|complete \[|\bpass$|^Success|successfully|No changes/.test(ln)) c = 'ok';
        else if (/^\s*- /.test(ln)) c = 'err';
        else if (/Refreshing state|Reading\.\.\.|Read complete/.test(ln)) c = 'dim';
        out.push({ c: c, t: ln, d: o.d || 30 });
      });
      return out;
    }
  });

  /* The coding round (js/round.js, written by verify/capture_round.py): one plan gate that is right and several that are not, each run on the recorded plans. */
  var RO = LAB.round;
  if (!RO) throw new Error('js/round.js is missing. Run: python terraform/verify/capture_round.py');
  G.round = {
    file: function (k) { return need(RO.files, k, 'round file').replace(/\n+$/, ''); },
    cases: function () { return RO.cases.slice(); },
    /* what one gate said for every case: [{ case, want, got, ok }] */
    results: function (k) { return need(RO.results, k, 'round results'); },
    failed: function (k) { return G.round.results(k).filter(function (r) { return !r.ok; }); },
    order: function () { return RO.order.slice(); },
    label: function (k) { return need(RO.labels, k, 'round label'); },
    cli: function (k) { return need(RO.cli, k, 'round output'); }
  };
})();
