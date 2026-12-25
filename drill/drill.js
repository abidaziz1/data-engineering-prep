/* Interview drill. It reads shared/data/library.js (the tutorials) and drill/data/<tutorial>.js (their questions); both are written by dev/build-library.js.
   Progress is one object in localStorage ('dep.drill.v1'): for each question s (the run of clean answers), d (the day it is due), l (the last grade) and n (the number of tries).
   A question you nail comes back after 2, 4, 8, 16 and then 32 days. A question you answer in part comes back tomorrow, and a question you miss comes back today.
   The same object holds the days you practiced (for the streak) and the scores of your last mock rounds. A mock round asks every question first and shows the answers
   at the end. A recording of your answer lives in memory only, until the set ends. A pasted job posting is read in this page and is not kept.
   Nothing here is sent anywhere. */
(function () {
  'use strict';
  var LAB = window.LAB, LIB = window.LIB;
  var root = document.getElementById('drill');
  if (!LAB || !LIB || !root) { if (root) root.innerHTML = '<p class="msg err">The drill could not load shared/data/library.js.</p>'; return; }
  var esc = LAB.esc, md = LAB.md, mdb = LAB.mdBlock, $ = function (s, r) { return (r || document).querySelector(s); };

  var KEY = 'dep.drill.v1';
  var AFTER = [0, 2, 4, 8, 16, 32];                     /* days until a question returns after this many clean answers in a row */
  var LEVELS = [
    { id: 1, name: 'Junior', text: 'What a junior data engineer is asked.' },
    { id: 2, name: 'Senior', text: 'Adds design, trade-offs and running it in production.' },
    { id: 3, name: 'Everything', text: 'Adds the finer follow-up points.' }
  ];
  var MODES = [
    { id: 'spaced', name: 'Today\'s set', text: 'Questions that are due first, then new ones.' },
    { id: 'random', name: 'Random mix', text: 'Any question from your tutorials, in a random order.' },
    { id: 'weak', name: 'Weak spots', text: 'Only questions you graded Missed or Partly.' },
    { id: 'mock', name: 'Mock interview', text: 'A timed round. No answers until the end, then you grade every one.' }
  ];

  /* the words of a job posting that point to a tutorial. Names that are also everyday words are matched with their capital letter. */
  var TOOLS = [
    ['aws', [/\b(AWS|Redshift|Kinesis|Athena)\b|Amazon Web Services/gi, /\b(S3|Glue|Lambda|EMR)\b/g]],
    ['azure', [/\bAzure\b|Data Factory|Synapse|\bADLS\b|Event Hubs/gi, /\bADF\b/g]],
    ['gcp', [/\bGCP\b|Google Cloud|BigQuery|Dataproc|Cloud Composer/gi, /\b(Dataflow|Pub\/Sub)\b/g]],
    ['databricks', [/Databricks|Unity Catalog|Delta Live/gi]],
    ['snowflake', [/Snowflake|Snowpipe|Snowpark/gi]],
    ['fabric', [/Microsoft Fabric|OneLake|Fabric (lakehouse|warehouse|capacity)/gi]],
    ['table-formats', [/\bIceberg\b|Delta Lake|table formats?|\bHudi\b/gi]],
    ['spark', [/\bpyspark\b/gi, /\bSpark\b/g]],
    ['kafka', [/\bKafka\b|event streaming/gi]],
    ['flink', [/\bFlink\b/gi]],
    ['dbt', [/\bdbt\b/gi]],
    ['airflow', [/\bAirflow\b|\bMWAA\b|Cloud Composer/gi]],
    ['dagster-prefect', [/\b(Dagster|Prefect)\b/gi]],
    ['ingestion', [/Fivetran|Airbyte|data ingestion/gi]],
    ['modeling', [/data model(l)?ing|dimensional model(l)?ing|star schema|\bKimball\b|Data Vault|slowly changing/gi]],
    ['quality', [/data quality|data governance|data contracts?|data lineage|Great Expectations|\bGDPR\b/gi, /\bPII\b/g]],
    ['migration', [/\bmigrat(e|ing|ion|ions)\b|reconciliation|cutover/gi]],
    ['system-design', [/system design|data architecture|distributed systems/gi]],
    ['ai', [/\b(AI|LLMs?|RAG)\b/g, /agentic|vector (database|search)|embeddings/gi]],
    ['python', [/\bPython\b|\bpandas\b|\bPolars\b/gi]],
    ['sql', [/\bSQL\b|T-SQL|PL\/SQL/gi]],
    ['scala', [/\bScala\b/gi]],
    ['java', [/\bJava\b/gi]],
    ['docker', [/\bDocker\b|containeri[sz]ation|\bcontainers\b/gi]],
    ['kubernetes', [/Kubernetes|\bK8s\b|\b(EKS|AKS|GKE)\b/gi, /\bHelm\b/g]],
    ['terraform', [/\bTerraform\b|infrastructure as code/gi, /\bIaC\b/g]],
    ['git', [/\bGit(Hub|Lab)?\b|CI\/CD|version control/gi]],
    ['postgresql', [/\bPostgres(QL)?\b/gi]],
    ['mongodb', [/\bMongo(DB)?\b/gi]],
    ['bi', [/Power ?BI|\bTableau\b|\bLooker\b|dashboards?/gi]]
  ];
  /* tools that postings name and that no tutorial here covers */
  var ELSEWHERE = ['Hadoop', 'Oracle', 'Terraform', 'Informatica', 'Talend', 'SSIS', 'Cassandra', 'Elasticsearch', 'NiFi', 'Hive', 'Trino', 'Presto'];
  var CAN_REC = !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  var SIZES = [5, 10, 20, 30];
  var BY = {};
  LIB.courses.forEach(function (c) { BY[c.id] = c; });

  var seed = (/[?&]seed=([\w-]+)/.exec(location.search) || [])[1] || String(Date.now());
  var sessionNo = 0, run = null, timer = null, rec = null, posting = '', matchedHtml = '';

  /* ---------- progress in this browser ---------- */
  function read() {
    var s = LAB.store.get(KEY, null);
    if (!s || s.v !== 1 || !s.items || typeof s.items !== 'object' || Array.isArray(s.items)) s = { v: 1, items: {}, prefs: {} };
    var p = s.prefs = (s.prefs && typeof s.prefs === 'object') ? s.prefs : {};
    p.sel = Array.isArray(p.sel) ? p.sel.filter(function (id) { return BY[id]; }) : [];
    if ([1, 2, 3].indexOf(p.level) < 0) p.level = 2;
    if (!MODES.some(function (m) { return m.id === p.mode; })) p.mode = 'spaced';
    if (SIZES.indexOf(p.size) < 0) p.size = 10;
    s.days = Array.isArray(s.days) ? s.days.filter(function (d) { return typeof d === 'number'; }) : [];
    s.mocks = Array.isArray(s.mocks) ? s.mocks.filter(function (m) { return m && typeof m.pct === 'number'; }) : [];
    return s;
  }
  var store = read();
  /* a link from a list of questions can ask for one tutorial: ?course=sql. It is saved only when you start a session. */
  var asked = (/[?&]course=([a-z0-9-]+)(?:&|$)/.exec(location.search) || [])[1];
  if (asked && BY.hasOwnProperty(asked)) store.prefs.sel = [asked];
  function save() { LAB.store.set(KEY, store); }
  function today() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function courseOf(key) { return key.slice(0, key.indexOf('/')); }
  function shortName(c) { return c.short || c.title; }
  function lvlName(t) { return t === 1 ? 'Junior' : t === 2 ? 'Senior' : 'Extra'; }

  /* ---------- the questions of the chosen tutorials ---------- */
  function loadQuestions(ids) {
    window.LIBQ = window.LIBQ || {};
    return Promise.all(ids.map(function (id) {
      if (window.LIBQ[id]) return Promise.resolve();
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'data/' + id + '.js';
        s.onload = function () { window.LIBQ[id] ? resolve() : reject(new Error('The questions of ' + id + ' are empty.')); };
        s.onerror = function () { reject(new Error('Could not load the questions of ' + shortName(BY[id]) + '. Check your connection and try again.')); };
        document.head.appendChild(s);
      });
    }));
  }

  /* a link to the question inside its tutorial; it widens the path of the tutorial only when the question is not on the path that the learner uses */
  function linkTo(w) {
    var c = BY[w.c], st = LAB.store.get(c.key, null), tid = st && st.track ? st.track : c.defaultTrack, cur = 2;
    c.tracks.forEach(function (t) { if (t.id === tid) cur = t.level; });
    var qs = '';
    if (w.q.t > cur) {
      var need = c.tracks.filter(function (t) { return t.level >= w.q.t; }).sort(function (a, b) { return a.level - b.level; })[0];
      if (need) qs = '?path=' + encodeURIComponent(need.id);
    }
    return '../' + c.id + '/index.html' + qs + '#' + encodeURIComponent(w.q.id) + ':1';
  }

  /* ---------- setup ---------- */
  function counts() {
    var p = store.prefs, td = today(), answered = 0, nailed = 0, due = 0;
    Object.keys(store.items).forEach(function (k) {
      var it = store.items[k];
      if (!it || !it.n) return;
      answered++; if (it.l === 3) nailed++;
      if (it.d <= td && p.sel.indexOf(courseOf(k)) >= 0) due++;
    });
    var inScope = 0;
    p.sel.forEach(function (id) { inScope += BY[id].byLevel[p.level] || 0; });
    return { answered: answered, nailed: nailed, due: due, inScope: inScope };
  }
  function statsHtml() {
    var c = counts();
    return '<div class="st due"><b>' + fmt(c.due) + '</b><span>due now in your tutorials</span></div>' +
      '<div class="st"><b>' + fmt(c.answered) + '</b><span>questions answered so far</span></div>' +
      '<div class="st"><b>' + (c.answered ? Math.round(c.nailed / c.answered * 100) + '%' : 'none yet') + '</b><span>clear on the last try, by your own rating</span></div>' +
      '<div class="st"><b>' + fmt(c.inScope) + '</b><span>questions in your choice</span></div>' +
      '<div class="st streak"><b>' + fmt(streak()) + '</b><span>days in a row with practice</span></div>';
  }
  /* days in a row with at least one graded answer. A day without practice yet does not end the run until tomorrow. */
  function streak() {
    var has = {}, td = today(), n = 0;
    store.days.forEach(function (d) { has[d] = 1; });
    for (var d = has[td] ? td : td - 1; has[d]; d--) n++;
    return n;
  }
  function mocksHtml() {
    if (!store.mocks.length) return '';
    return 'Your last mock rounds: ' + store.mocks.slice(-5).map(function (m) { return '<b>' + m.pct + '%</b>'; }).join(', ') + '.';
  }
  function progressHtml() {
    var rows = LIB.courses.map(function (c) {
      var id = c.id, r = { id: id, total: c.byLevel[3] || c.questions, solid: 0, learn: 0, miss: 0 };
      Object.keys(store.items).forEach(function (k) {
        var it = store.items[k];
        if (courseOf(k) !== id || !it || !it.n) return;
        if (it.l === 1) r.miss++; else if ((it.s || 0) >= 2) r.solid++; else r.learn++;
      });
      return r;
    }).filter(function (r) { return r.solid + r.learn + r.miss > 0; })
      .sort(function (a, b) { return (b.miss - a.miss) || (b.learn - a.learn); });
    if (!rows.length) return '';
    function row(r) {
      var part = function (n) { return Math.min(100, n / r.total * 100) + '%'; };
      return '<div data-course="' + esc(r.id) + '"><span>' + esc(shortName(BY[r.id])) + '</span><span class="meter" aria-hidden="true"><i class="a" style="width:' + part(r.solid) + '"></i><i class="b" style="width:' + part(r.learn) + '"></i><i class="c" style="width:' + part(r.miss) + '"></i></span>' +
        '<span>' + r.solid + ' solid, ' + r.learn + ' learning, ' + r.miss + ' missed, of ' + r.total + '</span></div>';
    }
    var rest = rows.slice(6);
    return '<div class="panel"><h2>Where you stand</h2><p class="hint">Weakest first. Solid means clear twice or more in a row, and the empty part of a bar is what you have not tried.</p>' +
      '<div class="bycourse progress">' + rows.slice(0, 6).map(row).join('') + '</div>' +
      (rest.length ? '<details class="more"><summary>' + rest.length + ' more tutorial' + (rest.length === 1 ? '' : 's') + '</summary><div class="bycourse progress">' + rest.map(row).join('') + '</div></details>' : '') + '</div>';
  }

  /* which tutorials a posting asks for, most mentioned first */
  function matchPosting(text) {
    var found = [];
    TOOLS.forEach(function (t) {
      if (!BY[t[0]]) return;
      var n = t[1].reduce(function (sum, re) { return sum + (text.match(re) || []).length; }, 0);
      if (n) found.push({ id: t[0], n: n });
    });
    var has = function (id) { return found.filter(function (f) { return f.id === id; })[0]; };
    if (BY['snowflake-dbt'] && has('snowflake') && has('dbt')) found.push({ id: 'snowflake-dbt', n: Math.min(has('snowflake').n, has('dbt').n) });
    found.sort(function (a, b) { return b.n - a.n; });
    var other = ELSEWHERE.filter(function (name) { return !BY[name.toLowerCase()] && new RegExp('\\b' + name + '\\b', 'i').test(text); });
    return { found: found, other: other };
  }
  function applyPosting() {
    posting = $('#jd').value;
    var m = matchPosting(posting), other = m.other.length ? ' <span class="other">No tutorial here covers: ' + esc(m.other.join(', ')) + '.</span>' : '';
    if (!m.found.length) {
      matchedHtml = (posting.trim() ? 'No tool in that text matches a tutorial, so your choice is unchanged.' : 'Paste the text of a posting first.') + other;
    } else {
      store.prefs.sel = m.found.map(function (f) { return f.id; }); save();
      matchedHtml = 'Chosen from your posting: ' + m.found.map(function (f) { return '<b>' + esc(shortName(BY[f.id])) + '</b> (' + f.n + ')'; }).join(', ') + '. The number counts the mentions. Press a button below to add or remove one.' + other;
    }
    refreshSetup(); $('#matched').innerHTML = matchedHtml;
  }
  function groupsHtml() {
    var p = store.prefs;
    return LIB.groups.map(function (g) {
      var cs = LIB.courses.filter(function (c) { return c.group === g.id; });
      if (!cs.length) return '';
      return '<div class="groupbox"><h3>' + esc(g.title) + '<button type="button" data-a="grp" data-g="' + esc(g.id) + '">All of these</button></h3><div class="chips">' +
        cs.map(function (c) {
          return '<button type="button" class="cb" data-c="' + esc(c.id) + '" aria-pressed="' + (p.sel.indexOf(c.id) >= 0 ? 'true' : 'false') + '">' + esc(shortName(c)) + '<small>' + c.byLevel[p.level] + '</small></button>';
        }).join('') + '</div></div>';
    }).join('');
  }
  function radios(items, cur, attr, label) {
    return '<div class="opts' + (items.length === 4 ? ' square' : '') + '" role="radiogroup" aria-label="' + esc(label) + '">' + items.map(function (o) {
      return '<button type="button" class="opt" role="radio" aria-checked="' + (o.id === cur ? 'true' : 'false') + '" data-' + attr + '="' + esc(o.id) + '"><b>' + esc(o.name) + '</b><span>' + esc(o.text) + '</span></button>';
    }).join('') + '</div>';
  }
  function viewSetup(note) {
    endRun();
    var p = store.prefs, total = LIB.courses.reduce(function (s, c) { return s + c.questions; }, 0);
    root.innerHTML =
      '<div class="pagehead"><h1>Interview drill</h1><p>' + fmt(total) + ' questions from ' + LIB.courses.length + ' tutorials. Say each answer out loud, check the model answer, then rate yourself. The rating is practice feedback for you. ' +
      'A question you miss comes back today. A clear one comes back after 2, 4, 8, 16 and then 32 days. Your progress stays in this browser.</p></div>' +
      '<div class="stats" id="dstats" aria-label="Your drill so far">' + statsHtml() + '</div>' +
      '<p class="mocks" id="mocks">' + mocksHtml() + '</p>' +
      '<div class="panel"><h2>1. Choose the tutorials</h2><p class="hint">The number on each button is how many questions it has at the level you choose below.</p>' +
      '<div class="row"><button type="button" class="btn small" data-a="all">Every tutorial</button><button type="button" class="btn small" data-a="started">The ones I started</button><button type="button" class="btn small" data-a="none">Clear</button></div>' +
      '<details class="match"' + (posting ? ' open' : '') + '><summary>Have a job posting? Paste it and let the drill choose</summary>' +
      '<label for="jd">The text of the posting. It is read in this page and is not kept or sent.</label>' +
      '<textarea id="jd" rows="5">' + esc(posting) + '</textarea>' +
      '<div class="row"><button type="button" class="btn small" data-a="match">Choose the tutorials it names</button></div>' +
      '<p id="matched" role="status">' + matchedHtml + '</p></details>' +
      '<div id="groups">' + groupsHtml() + '</div></div>' +
      '<div class="panel"><h2>2. Choose a level</h2>' + radios(LEVELS, p.level, 'l', 'Level') + '</div>' +
      '<div class="panel"><h2>3. Choose how to pick the questions</h2>' + radios(MODES, p.mode, 'm', 'How to pick the questions') + '</div>' +
      '<div class="panel"><h2>4. How many questions</h2><div class="row"><label for="size">Questions in this set:</label><select class="sel" id="size">' +
      SIZES.map(function (n) { return '<option value="' + n + '"' + (n === p.size ? ' selected' : '') + '>' + n + ' (about ' + Math.round(n * 1.5) + ' minutes)</option>'; }).join('') + '</select></div></div>' +
      '<div id="taskbox">' + taskHtml(p.sel[0], 'Beside the questions: one practical task') + '</div>' +
      '<div class="row"><button type="button" class="btn primary" id="start">Start the drill</button><span id="startinfo" role="status"></span></div>' +
      '<div id="setupmsg" class="msg' + (note && note.err ? ' err' : '') + '" role="status"' + (note ? '' : ' hidden') + '>' + (note ? esc(note.text) : '') + '</div>' +
      '<div id="progress">' + progressHtml() + '</div>' +
      '<p class="keys">While you answer: <kbd>Space</kbd> shows the model answer (in a mock round, moves on), <kbd>T</kbd> starts the timer, ' + (CAN_REC ? '<kbd>R</kbd> records you, ' : '') + '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> grade yourself.</p>' +
      '<p><button type="button" class="btn small" data-a="reset">Erase my drill progress</button></p>';
  }
  function refreshSetup() {
    $('#dstats').innerHTML = statsHtml();
    $('#groups').innerHTML = groupsHtml();
    $('#taskbox').innerHTML = taskHtml(store.prefs.sel[0], 'Beside the questions: one practical task');
    $('#progress').innerHTML = progressHtml();
  }
  function forgetMatch() { matchedHtml = ''; var m = $('#matched'); if (m) m.innerHTML = ''; }
  function note(text, err) {
    var m = $('#setupmsg'); if (!m) return;
    m.textContent = text; m.hidden = !text; m.className = 'msg' + (err ? ' err' : '');
  }
  function startedIds() {
    return LIB.courses.filter(function (c) {
      var st = LAB.store.get(c.key, null);
      return st && st.seen && typeof st.seen === 'object' && Object.keys(st.seen).length > 0;
    }).map(function (c) { return c.id; });
  }

  /* ---------- building a set ---------- */
  function shuffled(arr, tag) {
    return LAB.shuffle(arr.map(function (_, i) { return i; }), seed + ':' + sessionNo + ':' + tag).map(function (pair) { return arr[pair[0]]; });
  }
  function build() {
    var p = store.prefs, td = today(), pool = [];
    p.sel.forEach(function (cid) {
      (window.LIBQ[cid] || []).forEach(function (q) { if (q.t <= p.level) pool.push({ c: cid, q: q, k: cid + '/' + q.id, again: false }); });
    });
    sessionNo++;
    var it = function (w) { return store.items[w.k]; };
    var tried = function (w) { return it(w) && it(w).n > 0; };
    var picked;
    if (p.mode === 'mock') return buildMock(pool);
    if (p.mode === 'weak') {
      picked = pool.filter(function (w) { return tried(w) && it(w).l < 3; })
        .sort(function (a, b) { return (it(a).l - it(b).l) || (it(a).d - it(b).d); });
    } else if (p.mode === 'random') {
      picked = shuffled(pool, 'r');
    } else {
      var due = pool.filter(function (w) { return tried(w) && it(w).d <= td; }).sort(function (a, b) { return (it(a).d - it(b).d) || (it(a).l - it(b).l); });
      var fresh = shuffled(pool.filter(function (w) { return !tried(w); }), 'n');
      var later = pool.filter(function (w) { return tried(w) && it(w).d > td; }).sort(function (a, b) { return it(a).d - it(b).d; });
      picked = due.concat(fresh, later);
    }
    return picked.slice(0, p.size);
  }
  /* A mock round takes turns between the tutorials, in the order they were chosen (a posting puts the most mentioned first), and asks the easier questions first. */
  function buildMock(pool) {
    var p = store.prefs, left = {}, picked = [], more = true;
    p.sel.forEach(function (id) { left[id] = shuffled(pool.filter(function (w) { return w.c === id; }), 'm' + id); });
    function take(id) { if (picked.length < p.size && left[id].length) { picked.push(left[id].shift()); more = true; } }
    while (picked.length < p.size && more) { more = false; p.sel.forEach(take); }
    return picked.map(function (w, i) { return [w, i]; }).sort(function (a, b) { return (a[0].q.t - b[0].q.t) || (a[1] - b[1]); }).map(function (x) { return x[0]; });
  }
  function newRun(queue) {
    endRun();
    return { kind: store.prefs.mode === 'mock' ? 'mock' : 'drill', queue: queue, i: 0, step: 0, results: [], ticks: {}, mode: 'short', review: false, times: [], clips: [], t0: 0, saved: false };
  }
  /* leaving a set stops the clock and the microphone and forgets the recordings */
  function endRun() {
    stopTimer();
    if (rec) { rec.run = null; stopRec(); }
    if (run) run.clips.forEach(function (u) { if (u) URL.revokeObjectURL(u); });
    run = null;
  }
  function begin() {
    var p = store.prefs;
    if (!p.sel.length) { note('Choose at least one tutorial first.', true); return; }
    $('#start').disabled = true; $('#startinfo').textContent = ' Loading the questions...';
    loadQuestions(p.sel).then(function () {
      var queue = build();
      if (!queue.length) {
        viewSetup({ text: p.mode === 'weak' ? 'You have no Missed or Partly questions in these tutorials at this level yet. Use Today\'s set first, then come back here.' : 'There are no questions for this choice. Pick another level or more tutorials.', err: true });
        return;
      }
      run = newRun(queue);
      viewQuestion();
    }).catch(function (e) {
      $('#start').disabled = false; $('#startinfo').textContent = '';
      note(e.message, true);
    });
  }

  /* ---------- one question ---------- */
  function chips(w) {
    return '<div class="chipline"><span class="tag course">' + esc(shortName(BY[w.c])) + '</span>' + (w.q.tag ? '<span class="tag">' + esc(w.q.tag) + '</span>' : '') +
      '<span class="tag lvl">' + lvlName(w.q.t) + '</span>' + (w.again ? '<span class="tag again">second try</span>' : '') + '</div>';
  }
  function runbar() {
    var n = run.queue.length;
    var mock = run.kind === 'mock';
    return '<div class="runbar"><span class="count">' + (mock ? (run.review ? 'Review ' : 'Mock interview: question ') : 'Question ') + (run.i + 1) + ' of ' + n + '</span><span class="bar"><i style="width:' + Math.round(run.i / n * 100) + '%"></i></span>' +
      '<button type="button" class="btn small" data-a="stop">' + (mock && !run.review ? 'End the round' : 'Stop') + '</button></div>';
  }
  function viewQuestion() {
    stopTimer();
    var w = run.queue[run.i];
    if (!w) { viewSummary(); return; }
    var q = w.q, secs = q.secs || 60, h;
    run.step = 0; run.mode = 'short';
    if (run.kind === 'mock') { viewMockQuestion(w, q, secs); return; }
    h = runbar() + '<div class="qcard">' + chips(w) +
      '<h2 class="qtext" id="qt" tabindex="-1">&ldquo;' + md(q.q) + '&rdquo;</h2>' +
      '<div class="think"><b>Your turn.</b> Say your answer out loud. Aim for about ' + secs + ' seconds, and try to cover ' + q.pts.length + ' things.' +
      '<div class="timer"><button type="button" class="btn small" data-a="timer">Start ' + secs + '-second timer</button><span class="tbar"><i></i></span><span class="tout" role="timer"></span></div>' + recHtml() + '</div>' +
      '<div class="row" style="margin-top:1rem"><button type="button" class="btn primary" data-a="reveal">Show the model answer</button><button type="button" class="btn small" data-a="skip">Skip this one</button></div>' +
      '<p class="keys"><kbd>Space</kbd> shows the answer, <kbd>T</kbd> starts the timer' + (CAN_REC ? ', <kbd>R</kbd> records' : '') + '.</p></div>';
    root.innerHTML = h;
    measureAll();
    focusHeading('#qt');
  }
  /* a mock round: the clock starts by itself and the answer stays hidden */
  function viewMockQuestion(w, q, secs) {
    var last = run.i === run.queue.length - 1;
    root.innerHTML = runbar() + '<div class="qcard">' + chips(w) +
      '<h2 class="qtext" id="qt" tabindex="-1">&ldquo;' + md(q.q) + '&rdquo;</h2>' +
      '<div class="think"><b>Answer out loud, as you would to the interviewer.</b> The model answer stays hidden until the round ends.' +
      '<div class="timer"><span class="tbar"><i></i></span><span class="tout" role="timer"></span></div>' + recHtml() + '</div>' +
      '<div class="row" style="margin-top:1rem"><button type="button" class="btn primary" data-a="next">' + (last ? 'Finish the round' : 'Next question') + '</button></div>' +
      '<p class="keys"><kbd>Space</kbd> moves on' + (CAN_REC ? ', <kbd>R</kbd> records' : '') + '.</p></div>';
    focusHeading('#qt');
    run.t0 = Date.now();
    var bar = $('.tbar i'), out = $('.tout');
    function tick() {
      var e = (Date.now() - run.t0) / 1000;
      bar.style.width = Math.min(100, e / secs * 100) + '%';
      bar.className = e > secs ? 'late' : '';
      out.textContent = clock(e) + ' of about ' + clock(secs);
    }
    tick(); timer = setInterval(tick, 250);
  }
  function clock(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function mockNext() {
    if (!run || run.kind !== 'mock' || run.review || run.step !== 0 || run.moving) return;
    var at = run, secs = (Date.now() - run.t0) / 1000;
    at.moving = true;
    stopRec().then(function () {
      if (run !== at) return;
      at.moving = false; at.times[at.i] = secs; at.i++;
      if (at.i >= at.queue.length) startReview(); else viewQuestion();
    });
  }
  function startReview() { stopTimer(); run.review = true; run.i = 0; viewAnswer(); }
  /* after an answer is graded or skipped: the next one of the review, or the next question of a drill */
  function advance() {
    run.i++;
    run.mode = 'short';
    if (!run.review) { viewQuestion(); return; }
    if (run.i >= run.queue.length) viewSummary(); else viewAnswer();
  }
  function reveal() {
    if (!run || run.step !== 0) return;
    var at = run, i = run.i;
    if (!rec) { viewAnswer(); return; }
    stopRec().then(function () { if (run === at && at.i === i && at.step === 0) viewAnswer(); });
  }

  /* ---------- recording your own answer ---------- */
  function recHtml() {
    if (!CAN_REC) return '';
    var url = run.clips[run.i];
    return '<div class="rec"><button type="button" class="btn small" data-a="rec">Record my answer</button><span class="recout" role="status"></span>' +
      (url ? '<audio controls src="' + url + '" aria-label="Your recorded answer"></audio>' : '') + '</div>';
  }
  function recNote(text) { var e = $('.recout'); if (e) e.textContent = text; }
  /* Chrome writes no length into a recording, so its player says 0:00. Seeking past the end makes it measure the sound. */
  function measure(a) {
    a.addEventListener('loadedmetadata', function () {
      if (a.duration !== Infinity) return;
      a.addEventListener('timeupdate', function back() { a.removeEventListener('timeupdate', back); a.currentTime = 0; });
      a.currentTime = 1e101;
    });
  }
  function measureAll() { Array.prototype.forEach.call(root.querySelectorAll('.rec audio'), measure); }
  function paintRec() {
    var b = $('[data-a="rec"]'); if (!b) return;
    b.textContent = rec ? 'Stop recording' : (run && run.clips[run.i] ? 'Record it again' : 'Record my answer');
    b.classList.toggle('live', !!rec);
    var box = b.parentNode, old = box.querySelector('audio');
    if (rec) { if (old) old.remove(); recNote('Recording. It stays in this page and is not saved.'); return; }
    recNote('');
    if (run && run.clips[run.i] && !old) {
      var a = document.createElement('audio'); measure(a); a.controls = true; a.src = run.clips[run.i]; a.setAttribute('aria-label', 'Your recorded answer'); box.appendChild(a);
    }
  }
  function startRec() {
    if (!CAN_REC || !run || run.step !== 0 || rec) return;
    var at = run, i = run.i;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var off = function () { stream.getTracks().forEach(function (t) { t.stop(); }); };
      if (run !== at || at.i !== i || at.step !== 0 || rec) { off(); return; }
      var chunks = [], mr, r;
      try {
        mr = new MediaRecorder(stream);
        r = { mr: mr, run: at, i: i };
        r.done = new Promise(function (resolve) {
          mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          mr.onstop = function () {                       /* also runs when the microphone goes away by itself */
            off();
            if (rec === r) rec = null;
            if (r.run && r.run === run) {
              if (chunks.length) {
                if (run.clips[r.i]) URL.revokeObjectURL(run.clips[r.i]);
                run.clips[r.i] = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType }));
              }
              if (run.i === r.i) paintRec();
            }
            resolve();
          };
        });
        mr.start();
      } catch (e) { off(); recNote('This browser could not start a recording. You can answer without one.'); return; }
      rec = r;
      paintRec();
    }).catch(function () { recNote('The browser did not give access to the microphone. You can answer without recording.'); });
  }
  function stopRec() {
    if (!rec) return Promise.resolve();
    var r = rec; rec = null;
    if (r.mr.state !== 'inactive') r.mr.stop();
    return r.done;
  }
  function viewAnswer() {
    stopTimer();
    var w = run.queue[run.i], q = w.q, it = store.items[w.k] || { s: 0 }, ticks = run.ticks[w.k] || (run.ticks[w.k] = {});
    run.step = 1;
    var cnt = Object.keys(ticks).filter(function (k) { return ticks[k]; }).length;
    var nextDays = AFTER[Math.min(5, (it.s || 0) + 1)];
    var h = runbar() + '<div class="qcard">' + chips(w) +
      '<p class="qmini" id="qt" tabindex="-1">&ldquo;' + md(q.q) + '&rdquo;</p>';
    if (run.review) h += '<p class="took">You took <b>' + clock(run.times[run.i] || 0) + '</b>. The target was ' + clock(q.secs || 60) + '.</p>';
    if (run.clips[run.i]) h += '<div class="rec"><span>Your answer:</span><audio controls src="' + run.clips[run.i] + '" aria-label="Your recorded answer"></audio></div>';
    if (q.long) {
      h += '<div class="tabs"><button type="button" class="btn small" data-a="mode" data-v="short" aria-pressed="' + (run.mode === 'short') + '">' + esc(q.shortLabel || '60-second answer') + '</button>' +
        '<button type="button" class="btn small" data-a="mode" data-v="long" aria-pressed="' + (run.mode === 'long') + '">2-minute answer</button></div>';
    }
    h += '<div class="answer" id="ans">' + mdb(run.mode === 'long' && q.long ? q.long : q.short) + '</div>' +
      '<div class="pts-h">Did you cover these? <span id="cnt">' + cnt + ' of ' + q.pts.length + '</span></div>' +
      q.pts.map(function (pt, k) { return '<label class="chk' + (ticks[k] ? ' on' : '') + '"><input type="checkbox" data-pt="' + k + '"' + (ticks[k] ? ' checked' : '') + '><span>' + md(pt) + '</span></label>'; }).join('');
    if (q.fu && q.fu.length) {
      h += '<div class="pts-h">Likely follow-ups</div>' + q.fu.map(function (f) { return '<details class="fu"><summary>' + md(f[0]) + '</summary><div>' + mdb(f[1]) + '</div></details>'; }).join('');
    }
    if (q.trap) h += '<div class="callout warn"><b>Common mistake.</b> ' + md(q.trap) + '</div>';
    if (q.real) h += '<div class="callout tip"><b>Make it yours.</b> ' + md(q.real) + '</div>';
    h += '<p class="suggest" id="suggest" role="status"></p>' +
      '<div class="pts-h">How did it go? Be strict. Nobody is watching.</div>' +
      '<div class="grade"><button type="button" class="g1" data-g="1">Missed<small>comes back today</small></button>' +
      '<button type="button" class="g2" data-g="2">Partly<small>comes back tomorrow</small></button>' +
      '<button type="button" class="g3" data-g="3">Clear<small>comes back in ' + (w.again ? 1 : nextDays) + (nextDays === 1 || w.again ? ' day' : ' days') + '</small></button></div>' +
      (run.review ? '<div class="row"><button type="button" class="btn small" data-a="skip">Do not rate this one</button></div>' : '') +
      '<p class="keys"><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> grade it. <a href="' + esc(linkTo(w)) + '" target="_blank" rel="noopener">Open this question in the tutorial</a></p></div>';
    root.innerHTML = h;
    measureAll();
    suggest();
    focusHeading('#qt');
  }
  /* a hint from the points you ticked. You still choose. */
  function suggest() {
    var out = $('#suggest'), w = run && run.queue[run.i]; if (!out || !w) return;
    var ticks = run.ticks[w.k] || {}, n = w.q.pts.length, c = Object.keys(ticks).filter(function (k) { return ticks[k]; }).length;
    var g = c === 0 ? 0 : c / n >= 0.75 ? 3 : 2;
    out.textContent = g ? 'You ticked ' + c + ' of ' + n + ' points. That reads like ' + (g === 3 ? 'Clear.' : 'Partly.') : '';
    Array.prototype.forEach.call(root.querySelectorAll('.grade button'), function (b) { b.classList.toggle('suggested', +b.getAttribute('data-g') === g); });
  }
  function refocus(sel) { var e = $(sel); if (e && e.focus) e.focus(); }
  function focusHeading(sel) { var e = $(sel); if (e && e.focus) { try { e.focus({ preventScroll: false }); } catch (x) { e.focus(); } } }

  function grade(g) {
    var w = run.queue[run.i], td = today();
    var it = store.items[w.k] || (store.items[w.k] = { s: 0, d: td, l: 0, n: 0 });
    it.n++; it.l = g;
    if (w.again) {
      it.d = g === 3 ? td + 1 : td;                      /* a second try on the same day does not move the question up or down */
    } else if (g === 3) {
      it.s = Math.min(5, (it.s || 0) + 1); it.d = td + AFTER[it.s];
    } else if (g === 2) {
      it.d = td + 1;
    } else {
      it.s = 0; it.d = td;
    }
    if (store.days.indexOf(td) < 0) { store.days.push(td); if (store.days.length > 400) store.days.shift(); }
    save();
    run.results.push({ w: w, g: g, i: run.i });
    if (g === 1 && !w.again && run.kind !== 'mock') run.queue.push({ c: w.c, q: w.q, k: w.k, again: true });     /* a missed question returns at the end of this set, once */
    advance();
  }

  /* ---------- the report of a mock round ---------- */
  function mockReport() {
    var res = run.results, used = 0, target = 0, over = 0;
    var sc = EVID.mock(res.map(function (r) { return r.g; }));          /* the same scale as the practice interviews of the tutorials */
    run.times.forEach(function (t, i) { var s = run.queue[i].q.secs || 60; used += t; target += s; if (t > s) over++; });
    var gaps = res.filter(function (r) { return r.g < 3; }).map(function (r) {
      var ticks = run.ticks[r.w.k] || {};
      return { q: r.w.q.q, course: shortName(BY[r.w.c]), g: r.g, href: linkTo(r.w), pts: r.w.q.pts.filter(function (_, k) { return !ticks[k]; }) };
    });
    return { pct: sc.pct || 0, words: EVID.words(res.map(function (r) { return { tag: tagOf(r.w), g: r.g }; })), open: Math.max(0, run.times.length - res.length), graded: res.length, asked: run.times.length, used: used, target: target, over: over, gaps: gaps };
  }
  function tagOf(w) { return w.q.tag ? w.q.tag.charAt(0).toLowerCase() + w.q.tag.slice(1) + ' (' + shortName(BY[w.c]) + ')' : shortName(BY[w.c]); }
  function openText(m) { return m.open ? m.open + (m.open === 1 ? ' answer has' : ' answers have') + ' no rating and ' + (m.open === 1 ? 'does' : 'do') + ' not count' : ''; }
  function reportText(m) {
    var plain = function (s) { return String(s).replace(/\*\*|`|==/g, ''); };
    return ['Mock interview, my own rating: ' + m.pct + '% on ' + m.graded + ' rated answers' + (m.open ? ' (' + openText(m) + ')' : ''), m.words,
      'Time: ' + clock(m.used) + ' used, ' + clock(m.target) + ' planned, ' + m.over + ' over time', '']
      .concat(m.gaps.map(function (g) { return g.course + ': ' + plain(g.q) + (g.pts.length ? '\n' + g.pts.map(function (p) { return '  - ' + plain(p); }).join('\n') : ''); })).join('\n');
  }
  function mockHtml(m) {
    return '<div class="panel report"><h2>Your mock interview</h2><p class="words"><b>' + esc(m.words) + '</b></p>' +
      '<div class="stats"><div class="st"><b id="score">' + m.pct + '%</b><span>your own rating: Clear counts 1, Partly a half, Missed 0' + (m.open ? '. ' + openText(m) : '') + '</span></div>' +
      '<div class="st"><b>' + clock(m.used) + '</b><span>on the questions, ' + clock(m.target) + ' planned</span></div>' +
      '<div class="st"><b>' + m.over + '</b><span>of ' + m.asked + ' answers ran over time</span></div></div>' +
      (m.gaps.length ? '<h3>Say these next time</h3><ul class="review gaps">' + m.gaps.map(function (g) {
        return '<li><b>' + md(g.q) + '</b><span>' + esc(g.course) + ', ' + (g.g === 1 ? 'missed' : 'answered in part') + '. </span><a href="' + esc(g.href) + '" target="_blank" rel="noopener">Open in the tutorial</a>' +
          (g.pts.length ? '<ul>' + g.pts.map(function (p) { return '<li>' + md(p) + '</li>'; }).join('') + '</ul>' : '') + '</li>';
      }).join('') + '</ul>' : '') +
      '<div class="row"><button type="button" class="btn small" data-a="copy">Copy this report</button><span id="copied" role="status"></span></div></div>';
  }

  function share(c) { return (c[3] + c[2] / 2) / (c[1] + c[2] + c[3]); }
  /* talking is half of an interview: one practical task from the same tutorial */
  function taskHtml(id, title) {
    var c = BY[id]; if (!c || !c.task) return '';
    var st = LAB.store.get(c.key, null), e = st && EVID.of(st, c.task[0]), t = c.tracks[0];
    return '<div class="panel task" id="task"><h2>' + esc(title) + '</h2><p><a href="../' + esc(c.href) + '?path=' + esc(t.id) + '#' + esc(c.task[0]) + ':0">' + md(c.task[1]) + '</a>. ' + esc(shortName(c)) + ', about ' + c.task[2] + ' minutes, in your browser.' + (e ? ' <b>' + EVID.NAMES[e.s] + '.</b>' : '') + '</p></div>';
  }

  /* ---------- the end of a set ---------- */
  function viewSummary() {
    stopTimer();
    if (rec) { rec.run = null; stopRec(); }
    run.step = 2;                                        /* the end of the set: 1, 2 and 3 have nothing to grade here */
    var res = run.results, td = today(), mock = run.kind === 'mock' ? mockReport() : null;
    if (mock && mock.graded && !run.saved) {
      run.saved = true;
      store.mocks.push({ d: td, n: mock.graded, pct: mock.pct, secs: Math.round(mock.used) });
      if (store.mocks.length > 20) store.mocks.shift();
      save();
    }
    var tally = { 1: 0, 2: 0, 3: 0 }, perCourse = {}, weak = {};
    res.forEach(function (r) {
      tally[r.g]++;
      var c = perCourse[r.w.c] || (perCourse[r.w.c] = { 1: 0, 2: 0, 3: 0 });
      c[r.g]++;
      if (r.g < 3) weak[r.w.k] = r; else delete weak[r.w.k];
    });
    var weakList = Object.keys(weak).map(function (k) { return weak[k]; });
    var dueTomorrow = 0, dueNow = 0;
    Object.keys(store.items).forEach(function (k) {
      var it = store.items[k];
      if (!it || !it.n || store.prefs.sel.indexOf(courseOf(k)) < 0) return;
      if (it.d <= td) dueNow++; else if (it.d === td + 1) dueTomorrow++;
    });
    var h = '<div class="pagehead"><h1>' + (res.length ? 'Set finished' : 'Set stopped') + '</h1><p>' +
      (res.length ? 'You rated ' + res.length + (res.length === 1 ? ' answer. ' : ' answers. ') : 'You did not rate any question. ') +
      fmt(dueNow) + ' question' + (dueNow === 1 ? ' is' : 's are') + ' due now and ' + fmt(dueTomorrow) + ' tomorrow in your tutorials.</p></div>' +
      '<div class="sumgrid stats"><div class="st g1"><b>' + tally[1] + '</b><span>Missed</span></div><div class="st g2"><b>' + tally[2] + '</b><span>Partly</span></div><div class="st g3"><b>' + tally[3] + '</b><span>Clear</span></div></div>';
    if (mock && mock.graded) h += mockHtml(mock);
    var cids = Object.keys(perCourse);
    if (cids.length) {
      h += '<div class="panel"><h2>By tutorial</h2><div class="bycourse">' + cids.map(function (id) {
        var c = perCourse[id], n = c[1] + c[2] + c[3];
        return '<div><span>' + esc(shortName(BY[id])) + '</span><span class="meter" aria-hidden="true"><i class="a" style="width:' + c[3] / n * 100 + '%"></i><i class="b" style="width:' + c[2] / n * 100 + '%"></i><i class="c" style="width:' + c[1] / n * 100 + '%"></i></span><span>' + c[3] + ' of ' + n + '</span></div>';
      }).join('') + '</div></div>';
    }
    if (weakList.length && !mock) {
      h += '<div class="panel"><h2>Go back to these</h2><p class="hint">Each link opens the question inside its tutorial, on the screen with the model answer. The lessons before it explain the idea.</p><ul class="review">' +
        weakList.map(function (r) {
          return '<li><b>' + md(r.w.q.q) + '</b><span>' + esc(shortName(BY[r.w.c])) + ', ' + esc(r.w.q.tag || '') + ', ' + (r.g === 1 ? 'missed' : 'answered in part') + '. </span><a href="' + esc(linkTo(r.w)) + '" target="_blank" rel="noopener">Open in the tutorial</a></li>';
        }).join('') + '</ul></div>';
    }
    if (cids.length) {                                   /* the tutorial with the weakest answers, or the first one of the set */
      var worst = cids.slice().sort(function (a, b) { return share(perCourse[a]) - share(perCourse[b]); })[0];
      h += taskHtml(worst, 'Now do one task');
    }
    h += '<div class="row"><button type="button" class="btn primary" data-a="again">Another set</button><button type="button" class="btn" data-a="setup">Change my choices</button></div>';
    root.innerHTML = h;
    var hd = $('h1'); if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
  }

  /* ---------- the timer ---------- */
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() {
    stopTimer();
    var w = run && run.queue[run.i]; if (!w || run.step !== 0) return;
    var secs = w.q.secs || 60, t0 = Date.now(), bar = $('.tbar i'), out = $('.tout');
    bar.className = ''; bar.style.width = '0';
    function tick() {
      var e = (Date.now() - t0) / 1000, left = secs - e;
      bar.style.width = Math.min(100, e / secs * 100) + '%';
      if (left > 0) { out.textContent = Math.ceil(left) + ' seconds left'; return; }
      out.textContent = 'Time is up. Finish your sentence.'; bar.className = 'late'; stopTimer();
    }
    tick(); timer = setInterval(tick, 250);
  }

  /* ---------- events ---------- */
  root.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('button') : null;
    if (!el || !root.contains(el)) return;
    var a = el.getAttribute('data-a'), p = store.prefs;
    if (el.hasAttribute('data-c')) {
      var id = el.getAttribute('data-c'), i = p.sel.indexOf(id);
      if (i >= 0) p.sel.splice(i, 1); else p.sel.push(id);
      forgetMatch(); save(); refreshSetup(); refocus('[data-c="' + id + '"]'); return;
    }
    if (el.hasAttribute('data-l')) { p.level = +el.getAttribute('data-l'); save(); viewSetup(); refocus('[data-l="' + p.level + '"]'); return; }
    if (el.hasAttribute('data-m')) { p.mode = el.getAttribute('data-m'); save(); viewSetup(); refocus('[data-m="' + p.mode + '"]'); return; }
    if (el.hasAttribute('data-g')) { if (run && run.step === 1) grade(+el.getAttribute('data-g')); return; }
    if (a === 'grp') {
      var g = el.getAttribute('data-g');
      LIB.courses.forEach(function (c) { if (c.group === g && p.sel.indexOf(c.id) < 0) p.sel.push(c.id); });
      forgetMatch(); save(); refreshSetup();
    } else if (a === 'all') { p.sel = LIB.courses.map(function (c) { return c.id; }); forgetMatch(); save(); refreshSetup(); }
    else if (a === 'none') { p.sel = []; forgetMatch(); save(); refreshSetup(); }
    else if (a === 'started') {
      var s = startedIds();
      if (!s.length) { note('You have not started a tutorial in this browser yet.', true); return; }
      p.sel = s; forgetMatch(); save(); refreshSetup(); note('');
    }
    else if (a === 'reset') {
      if (confirm('Erase the drill progress (grades, due dates, streak and mock scores) in this browser? Your progress in the tutorials stays.')) { LAB.store.del(KEY); store = read(); viewSetup(); }
    }
    else if (a === 'match') applyPosting();
    else if (a === 'reveal') reveal();
    else if (a === 'skip') advance();
    else if (a === 'next') mockNext();
    else if (a === 'rec') { if (rec) stopRec(); else startRec(); }
    else if (a === 'timer') startTimer();
    else if (a === 'stop') {
      if (run.kind === 'mock' && !run.review) {                    /* ending a round early: review what was answered */
        if (!run.times.length) { viewSetup(); return; }
        if (rec) { rec.run = null; stopRec(); }
        run.queue = run.queue.slice(0, run.times.length); startReview();
      } else if (run.results.length) viewSummary(); else viewSetup();
    }
    else if (a === 'copy') {
      var text = reportText(mockReport()), done = function (ok) { $('#copied').textContent = ok ? ' Copied.' : ' Your browser did not allow copying.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); }); else done(false);
    }
    else if (a === 'mode') { run.mode = el.getAttribute('data-v'); viewAnswer(); }
    else if (a === 'again') { begin2(); }
    else if (a === 'setup') viewSetup();
    else if (el.id === 'start') begin();
  });
  function begin2() {
    var queue = build();
    if (!queue.length) { viewSetup({ text: 'There are no more questions for this choice.', err: true }); return; }
    run = newRun(queue);
    viewQuestion();
  }
  root.addEventListener('input', function (e) { if (e.target.id === 'jd') posting = e.target.value; });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'size') { store.prefs.size = +t.value; save(); return; }
    if (t.hasAttribute && t.hasAttribute('data-pt') && run) {
      var w = run.queue[run.i], ticks = run.ticks[w.k] || (run.ticks[w.k] = {});
      ticks[t.getAttribute('data-pt')] = t.checked;
      var lab = t.closest('.chk'); if (lab) lab.classList.toggle('on', t.checked);
      var cnt = Object.keys(ticks).filter(function (k) { return ticks[k]; }).length;
      $('#cnt').textContent = cnt + ' of ' + w.q.pts.length;
      suggest();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!run || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target && e.target.tagName;
    if ((tag === 'INPUT' && e.target.type !== 'checkbox') || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'SUMMARY') return;     /* a ticked box still lets 1, 2 and 3 grade the answer */
    var onButton = tag === 'BUTTON' || tag === 'A';
    var k = e.key;
    if (run.step === 0) {
      var mock = run.kind === 'mock';
      if ((k === ' ' || k === 'Enter') && !onButton) { e.preventDefault(); if (mock) mockNext(); else reveal(); }
      else if ((k === 't' || k === 'T') && !mock) { startTimer(); }
      else if (k === 'r' || k === 'R') { if (rec) stopRec(); else startRec(); }
    } else if (run.step === 1) {
      if (k === '1' || k === '2' || k === '3') { e.preventDefault(); grade(+k); }
    }
  });

  /* ---------- start ---------- */
  /* the first visit starts with the tutorials that every interview touches, or with the ones you started */
  if (!store.prefs.sel.length) {
    var began = startedIds();
    store.prefs.sel = began.length ? began : ['sql', 'python'].filter(function (id) { return BY[id]; });
  }
  viewSetup();
})();
