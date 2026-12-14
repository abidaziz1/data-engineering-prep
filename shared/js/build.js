/* Content builders. Chapters are written with these short helpers. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var B = (LAB.b = {});
  LAB.chapters = [];

  function mk(type, o) { o = o || {}; o.type = type; return o; }
  function items(list) {
    return list.map(function (x) {
      return Array.isArray(x) ? { h: x[0], t: x[1], say: x[2], mood: x[3] } : x;
    });
  }

  /* The right answer is not always A. The options of a quiz, an incident and a decision are put in a fixed order that depends only on the scene id,
     so a reload shows the same letters and the tests read the new index from the scene. A scene whose text points at other options
     ("none of the above", "option B", "the first option") keeps the order in which it was written. */
  var POINTS_AT_OPTIONS = [
    /\b(?:all|none|both|neither|any) of (?:the )?(?:above|options|answers|choices)\b|\bthe above\b/i,
    /\b(?:[Oo]ption|[Aa]nswer|[Cc]hoice)s? [A-D1-4]\b/,
    /\b[A-D] (?:and|or|&) [A-D]\b/,
    /\([A-D]\)/,
    /\b(?:the )?(?:first|second|third|fourth|last|previous|next|former|latter) (?:option|answer|choice)\b/i,
    /\b(?:options?|answers?|choices?) (?:above|below)\b/i,
    /\b(?:all|none|both|neither) of these\b/i
  ];
  var RIGHT_KEY = { quiz: 'ok', incident: 'best', decide: 'pick' };
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }
  function random(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) >>> 0;
      var t = Math.imul(seed ^ (seed >>> 15), seed | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mixOptions(o) {
    var key = RIGHT_KEY[o.type];
    if (!key || o.mixed || o.keepOrder || !o.id || !o.opts || o.opts.length < 3 || o[key] == null || o[key] >= o.opts.length) return;
    var text = [o.why, o.when].concat(o.opts.map(function (x) { return typeof x === 'string' ? x : [x.t, x.fb, x.d, x.lose].join('\n'); })).join('\n');
    if (POINTS_AT_OPTIONS.some(function (re) { return re.test(text); })) return;
    var next = random(hash('options:' + ((LAB.config && LAB.config.id) || '') + ':' + o.id)), order = o.opts.map(function (_, k) { return k; });
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(next() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t;
    }
    o.opts = order.map(function (k) { return o.opts[k]; });
    o[key] = order.indexOf(o[key]);
    o.perm = order;   /* order[j] is the place that option j had in the file: saved answers use it to find their option again */
    o.mixed = true;
  }

  B.welcome = function (o) { if (o.t == null) o.t = 1; return mk('welcome', o); };
  B.talk = function (o) { if (o.items) o.items = items(o.items); return mk('talk', o); };
  B.flow = function (o) { return mk('flow', o); };
  B.rows = function (o) { return mk('rows', o); };
  B.code = function (o) { return mk('code', o); };
  B.sql = function (o) { o.lang = 'sql'; return mk('sql', o); };
  B.term = function (o) { return mk('term', o); };
  B.cmp = function (o) { return mk('cmp', o); };
  B.cheat = function (o) { return mk('cheat', o); };
  B.widget = function (o) { return mk('widget', o); };
  B.quiz = function (o) { return mk('quiz', o); };
  B.bug = function (o) { return mk('bug', o); };
  B.order = function (o) { return mk('order', o); };
  B.decide = function (o) { return mk('decide', o); };
  B.challenge = function (o) { return mk('challenge', o); };
  B.incident = function (o) { return mk('incident', o); };
  B.qa = function (o) { return mk('qa', o); };
  B.recap = function (o) { if (o.t == null) o.t = 1; return mk('recap', o); };

  /* Boss round: re-uses Q&A scenes by id */
  B.mockRound = function (ids, tiers) {
    var out = ids.map(function (id, k) { return mk('mock', { id: 'mock-' + id, qid: id, k: k + 1, of: ids.length, t: tiers ? tiers[k] : 1 }); });
    out.push(mk('score', { id: 'mock-score', qids: ids, t: 1 }));
    return out;
  };

  LAB.addChapter = function (ch) {
    ch.index = LAB.chapters.length;
    var scenes = ch.scenes.slice();
    if (!ch.noIntro) {
      scenes.unshift(mk('intro', { n: ch.n, title: ch.title, goals: ch.goals, minutes: ch.minutes, focus: ch.focus || [], say: ch.say, t: 1 }));
    }
    scenes.forEach(function (s, k) { if (!s.id) s.id = ch.id + '.' + k; s.ch = ch.index; });
    scenes.forEach(mixOptions);
    ch.scenes = scenes;
    LAB.chapters.push(ch);
  };
})();
