/* Terraform labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what Terraform and the AWS provider printed against moto, an AWS emulator.
   Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags.
   Nothing ran on AWS. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var W = (LAB.W = LAB.W || {});
  var esc = LAB.esc, md = LAB.md, G = LAB.get;

  function chips(list, cur, act, fmt) {
    return '<div class="sel-chips">' + list.map(function (k) { return '<button type="button" class="sel-chip' + (String(k) === String(cur) ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(String(k)) + '" aria-pressed="' + (String(k) === String(cur)) + '">' + esc(fmt ? fmt(k) : String(k)) + '</button>'; }).join('') + '</div>';
  }
  function row(label, inner) { return '<div class="lab-row"><span class="lab-l">' + esc(label) + '</span>' + inner + '</div>'; }
  function table(cols, rows, cellCls) {
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, ri) { return '<tr>' + r.map(function (c, ci) { var k = cellCls ? cellCls(c, ci, ri) : ''; return '<td' + (k ? ' class="' + k + '"' : '') + '>' + esc(String(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function big(items) {
    return '<div class="lab-out n' + items.length + '">' + items.map(function (x) {
      var len = String(x[0]).length;
      return '<div class="big' + (len > 24 ? ' xlong' : len > 12 ? ' long' : len > 8 ? ' mid' : '') + (x[2] ? ' ' + x[2] : '') + '"><b>' + esc(String(x[0])) + '</b><span>' + esc(x[1]) + '</span></div>';
    }).join('') + '</div>';
  }
  function callout(kind, text) { return '<div class="callout ' + kind + '">' + md(text) + '</div>'; }
  function note(recorded, computed) {
    return '<p class="lab-note">' + (recorded ? '<span class="pill real">Recorded</span>' + md(recorded) : '') + (computed ? ' <span class="pill">Computed</span>' + md(computed) : '') + '</p>';
  }
  function pre(text) { return '<pre class="lab-pre">' + esc(text) + '</pre>'; }

  /* the lines of a plan that a reviewer looks for: each resource header, what forces a replacement, errors and the summary */
  function brief(text) {
    var keep = /^\s*# |forces replacement|^Plan:|^Error:|Instance cannot be destroyed|^\s*(?:-\/\+|\+\/-|~|\+|-|\.|<=)? ?resource "/;
    return text.split('\n').filter(function (l) { return keep.test(l) && !/__generated__|^\s*# \(/.test(l); }).join('\n');
  }

  /* what a plan does to the real world, worked out from the actions that the recording holds */
  function verdict(k) {
    if (k.error) return 'error';
    var acts = k.touched.map(function (t) { return t[1]; });
    var has = function (a) { return acts.some(function (x) { return x.split('/').indexOf(a) >= 0; }); };
    if (has('delete') && has('create')) return 'replace';
    if (has('delete')) return 'destroy';
    if (has('create')) return 'create';
    if (has('update')) return 'update';
    return 'none';
  }
  var VERDICTS = { update: 'Changes something in place', replace: 'Destroys and creates', destroy: 'Destroys only', create: 'Creates only', none: 'Changes nothing in AWS', error: 'Stops with an error' };

  /* ====================== 1. Predict the plan ====================== */
  W.planlab = (function () {
    var CASES = [
      { id: 'tag', name: 'Change a tag', what: 'In `loader.tf`, the tag `team = "data"` becomes `team = "data-platform"`.', why: 'A tag can change on a live role, so the plan has `~` and nothing is lost.' },
      { id: 'rename', name: 'Rename the bucket', what: 'In `lake.tf`, `bucket = "brewline-raw"` becomes `bucket = "brewline-raw-v2"`.', why: 'S3 cannot rename a bucket. The provider knows that and plans `-/+`: delete the old one, then make a new, **empty** one. The line says `forces replacement`.' },
      { id: 'rename_cbd', name: 'Rename, create first', what: 'The same rename, and the bucket has `lifecycle { create_before_destroy = true }`.', why: 'Now the order is `+/-`: the new bucket first, then the old one goes. That keeps something in place during the change. **It still copies no data.**' },
      { id: 'rename_guarded', name: 'Rename, guarded', what: 'The same rename, and the bucket has `lifecycle { prevent_destroy = true }`.', why: '`prevent_destroy` makes the plan fail, so no apply can follow. It guards only while the block stays in the code.' },
      { id: 'drop_db', name: 'Delete the database block', what: 'The `aws_glue_catalog_database` block is removed from `lake.tf`.', why: 'Code that is gone means "this should not exist". Terraform plans to delete the database.' },
      { id: 'forget', name: 'Remove it, keep it', what: 'The block is replaced by `removed { from = aws_glue_catalog_database.lake ... lifecycle { destroy = false } }`.', why: 'The database leaves the state and stays in AWS. Use this to hand an object to another team or another state file.' },
      { id: 'drift_versioning', name: 'Console: suspend versioning', what: 'No code changes. Someone suspends versioning on the raw bucket by hand.', why: 'The plan reads the real bucket, sees the difference and plans to put your setting back.' },
      { id: 'drift_deleted', name: 'Console: delete the database', what: 'No code changes. Someone deletes the Glue database by hand.', why: 'State says it exists and AWS says it does not. The plan creates it again. The tables that were in it do not come back.' },
      { id: 'rename_code', name: 'Rename in code only', what: 'The block `aws_s3_bucket "landing"` is renamed to `"inbox"`. The bucket name stays `brewline-landing`.', why: 'Terraform joins code to real things by **address**. A new address looks like one thing gone and another one new.' },
      { id: 'moved', name: 'Rename with moved', what: 'The same rename, plus `moved { from = aws_s3_bucket.landing  to = aws_s3_bucket.inbox }`.', why: 'The `moved` block tells Terraform that the two addresses are one object. The state changes and the bucket is left alone.' },
      { id: 'import', name: 'Import an old bucket', what: 'A bucket made by hand, `brewline-legacy`, gets a resource block and an `import` block.', why: 'Import writes the object into state. With a block that matches, nothing in AWS changes.' }
    ];
    CASES.forEach(function (c) { c.k = G.kase(c.id); c.v = verdict(c.k); });
    G.expect(G.kase('rename').touched.some(function (t) { return t[0] === 'aws_s3_bucket.raw' && t[1] === 'delete/create'; }), 'the rename replaces the raw bucket, old one first');
    G.expect(G.kase('rename_cbd').touched.some(function (t) { return t[0] === 'aws_s3_bucket.raw' && t[1] === 'create/delete'; }), 'create_before_destroy turns the order around');
    G.expect(G.kase('rename_guarded').error && !G.kase('moved').error, 'prevent_destroy fails the plan');
    G.expect(verdict(G.kase('rename_code')) === 'replace' && verdict(G.kase('moved')) === 'none' && verdict(G.kase('forget')) === 'none' && verdict(G.kase('import')) === 'none', 'rename without moved replaces; moved, removed and import leave AWS alone');

    return {
      steps: function () { return 1; },
      hint: 'Pick a change, predict, then read the plan.',
      say: function () { return 'I made ' + CASES.length + ' changes to the lake and ran `terraform plan` after each one. Pick a change and say what the plan does **before** you look. That habit is the job.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.pl || (A.local.pl = { id: 'tag', picks: {} });
        var c = CASES.filter(function (x) { return x.id === st.id; })[0], picked = st.picks[c.id];
        var right = Object.keys(st.picks).filter(function (id) { return st.picks[id] === G_case(id).v; }).length;
        var html = row('Change', chips(CASES.map(function (x) { return x.id; }), st.id, 'case', function (id) { return G_case(id).name + (st.picks[id] ? (st.picks[id] === G_case(id).v ? ' ✓' : ' ✗') : ''); })) +
          callout('tip', c.what) +
          row('The plan', chips(Object.keys(VERDICTS), picked, 'guess', function (v) { return VERDICTS[v]; }));
        if (picked) {
          var ok = picked === c.v;
          html += '<p><span class="stamp ' + (ok ? 'good' : 'bad') + '">' + (ok ? 'Right' : 'Not this time') + '</span> ' + esc('The plan: ' + VERDICTS[c.v].toLowerCase() + '.') + '</p>' +
            pre(brief(G.text(c.id === 'import' ? 'case.import' : 'case.' + c.id))) +
            (c.k.error ? '' : note('Summary line of this plan: ' + G.sum(c.k.totals) + '.')) +
            callout(ok ? 'good' : 'warn', c.why);
        } else {
          html += '<p class="lab-note">Choose an answer to see what Terraform printed.</p>';
        }
        html += note('', right + ' of ' + CASES.length + ' predicted right.');
        box.innerHTML = '<div class="lab">' + html + '</div>';
        box.onclick = function (e) {
          var b = e.target.closest('[data-act]'); if (!b) return;
          var v = b.getAttribute('data-v');
          if (b.getAttribute('data-act') === 'case') st.id = v;
          else if (!st.picks[c.id]) st.picks[c.id] = v;       /* the first guess counts */
          else return;
          A.render(true);
        };
        function G_case(id) { return CASES.filter(function (x) { return x.id === id; })[0]; }
      }
    };
  })();

  /* ====================== 2. Remove one item: count against for_each ====================== */
  W.countlab = (function () {
    var LAYERS = ['raw', 'clean', 'mart'];
    function addr(kind, i, name) { return 'aws_s3_bucket.layer[' + (kind === 'count' ? i : '"' + name + '"') + ']'; }
    function short(a) { return a.replace('aws_s3_bucket.', ''); }
    /* what must happen: with count the address is the position in the list, with for_each it is the name */
    function predict(kind, gone) {
      var after = LAYERS.filter(function (x) { return x !== gone; }), out = [];
      if (kind === 'count') {
        LAYERS.forEach(function (name, i) {
          if (i >= after.length) out.push([addr(kind, i, name), 'delete']);
          else if (after[i] !== name) out.push([addr(kind, i, name), 'delete/create']);
        });
      } else out.push([addr(kind, LAYERS.indexOf(gone), gone), 'delete']);
      return out;
    }
    ['count', 'for_each'].forEach(function (kind) {
      LAYERS.forEach(function (gone) {
        G.expect(JSON.stringify(predict(kind, gone).sort()) === JSON.stringify(G.kase(kind + '_' + gone).touched.slice().sort()), 'the plan for ' + kind + ' without ' + gone + ' is what the addresses say');
      });
    });
    var WORD = { 'delete': 'destroyed', 'delete/create': 'replaced' };

    return {
      steps: function () { return 1; },
      hint: 'Pick count or for_each, then remove a layer.',
      say: function () { return 'Three buckets from one block: `raw`, `clean` and `mart`. Now the list loses one name. Which buckets does the plan destroy? Try `count` and remove the **first** name.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.cn || (A.local.cn = { kind: 'count', gone: 'raw' });
        var after = LAYERS.filter(function (x) { return x !== st.gone; });
        var k = G.kase(st.kind + '_' + st.gone);
        var doing = {};
        k.touched.forEach(function (t) { doing[t[0]] = t[1]; });
        var rows = LAYERS.map(function (name, idx) {
          var a = addr(st.kind, idx, name);
          var now = st.kind === 'count' ? (idx < after.length ? after[idx] : 'nothing') : (name === st.gone ? 'nothing' : name);
          return [short(a), name, now, doing[a] ? WORD[doing[a]] : 'left alone'];
        });
        var lost = k.touched.length;
        box.innerHTML = '<div class="lab">' +
          row('The block uses', chips(['count', 'for_each'], st.kind, 'kind')) +
          row('Remove from the list', chips(LAYERS, st.gone, 'gone')) +
          table(['Address', 'Holds', 'Code wants', 'The plan'], rows, function (c, ci) { return ci === 3 ? (c === 'left alone' ? 'wgood' : 'wbad') : ''; }) +
          big([[lost, lost === 1 ? 'bucket loses its data' : 'buckets lose their data', lost > 1 ? 'bad' : 'warn'], [G.sum(k.totals), 'the summary line', '']]) +
          note('Each address starts with `aws_s3_bucket.` and each bucket name with `brewline-`. The result in each row is what `terraform plan` printed for this case.') +
          callout(st.kind === 'count' && lost > 1 ? 'warn' : 'tip', st.kind === 'count'
            ? (lost > 1 ? 'With `count`, the address is a **position**. Remove a name near the front and every later bucket moves down one place, so Terraform rebuilds them.' : 'Removing the last name is the one safe case for `count`. Nobody can promise that lists only ever change at the end.')
            : 'With `for_each`, the address is the **name**. Only the name that you removed goes. Use it for anything that holds data.') +
          '</div>';
        box.onclick = function (e) {
          var b = e.target.closest('[data-act]'); if (!b) return;
          st[b.getAttribute('data-act')] = b.getAttribute('data-v');
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 3. Where does the password end up ====================== */
  W.secretlab = (function () {
    var C = G.counts('secrets');
    var WAYS = [
      { id: 'generated', name: 'random_password', code: 'resource "random_password" "warehouse" { length = 20 }\nsecret_string = random_password.warehouse.result' },
      { id: 'variable', name: 'sensitive variable', code: 'variable "warehouse_password" { sensitive = true }\nsecret_string = var.warehouse_password' },
      { id: 'writeonly', name: 'ephemeral + write-only', code: 'ephemeral "random_password" "warehouse" { length = 20 }\nsecret_string_wo         = ephemeral.random_password.warehouse.result\nsecret_string_wo_version = 1' }
    ];
    var PLACES = [['screen', 'Screen output'], ['state', 'State file'], ['saved_plan', 'Saved plan file'], ['manager', 'Secrets Manager']];
    G.expect(C.writeonly.manager && !C.writeonly.state && !C.writeonly.saved_plan && !C.writeonly.screen, 'a write-only value reaches the secret and no file');
    G.expect(C.generated.state && C.generated.saved_plan !== undefined && !C.generated.screen, 'a generated password is in state and not on the screen');
    G.expect(C.variable.state && C.variable.saved_plan && !C.variable.screen, 'a sensitive variable is hidden on screen and written to both files');

    return {
      steps: function () { return 1; },
      hint: 'Pick a way to set the password and guess where it lands.',
      say: function () { return 'Three ways to put a warehouse password into Secrets Manager. After each run I searched the output, the state file and the saved plan for the password itself. Say for each place whether it is there, then look.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.sc || (A.local.sc = { way: 'generated', seen: {}, guess: {} });
        var w = WAYS.filter(function (x) { return x.id === st.way; })[0], r = C[st.way], shown = st.seen[st.way];
        var g = st.guess[st.way] || (st.guess[st.way] = {});
        var rows = PLACES.map(function (p) {
          var inside = r[p[0]];
          return '<tr><td>' + esc(p[1]) + '</td><td><button type="button" class="sel-chip' + (g[p[0]] ? ' on' : '') + '" data-act="guess" data-v="' + p[0] + '" aria-pressed="' + !!g[p[0]] + '"' + (shown ? ' disabled' : '') + '>' + (g[p[0]] ? 'Yes' : 'No') + '</button></td>' +
            (shown ? '<td class="' + (inside && p[0] !== 'manager' ? 'wbad' : 'wgood') + '">' + (inside ? 'Found' : 'Not found') + '</td>' : '<td>?</td>') + '</tr>';
        }).join('');
        var right = PLACES.filter(function (p) { return !!g[p[0]] === r[p[0]]; }).length;
        box.innerHTML = '<div class="lab">' +
          row('Set the password with', chips(WAYS.map(function (x) { return x.id; }), st.way, 'way', function (id) { return WAYS.filter(function (x) { return x.id === id; })[0].name; })) +
          pre(w.code) +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Place</th><th>There?</th><th>Search</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
          '<div class="lab-row"><button type="button" class="sel-chip" data-act="show">' + (shown ? 'Guess this one again' : 'Show what the search found') + '</button></div>' +
          (shown ? '<p><span class="stamp ' + (right === PLACES.length ? 'good' : 'warn') + '">' + right + ' of ' + PLACES.length + '</span></p>' +
            note('The state of this run, with the password replaced by a placeholder:') + pre(G.text('secret_' + st.way + '_state')) +
            callout(st.way === 'writeonly' ? 'good' : 'warn', st.way === 'writeonly'
              ? 'The value went to the provider and **was not written down**. The price: Terraform cannot see when it changed. You raise `secret_string_wo_version` to send a new one.'
              : '`sensitive` hides a value on the screen. It does **not** keep it out of state or out of a saved plan. Treat both files as secrets.') : '') +
          '</div>';
        box.onclick = function (e) {
          var b = e.target.closest('[data-act]'); if (!b) return;
          var act = b.getAttribute('data-act'), v = b.getAttribute('data-v');
          if (act === 'way') st.way = v;
          else if (act === 'guess' && !shown) g[v] = !g[v];
          else if (act === 'show') { st.seen[st.way] = !shown; if (shown) st.guess[st.way] = {}; }
          A.render(true);
        };
      }
    };
  })();
})();
