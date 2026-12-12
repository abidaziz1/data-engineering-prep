/* What the library pages share: how far a learner is through a tutorial, and how long a path takes.
   It reads shared/data/library.js and what a tutorial saved in this browser (the object under dep.<id>.v1). Nothing is sent anywhere. */
(function () {
  'use strict';
  var LIB = window.LIB;
  if (!LIB) return;
  var X = (window.LIBX = { byId: {} });
  LIB.courses.forEach(function (c) { X.byId[c.id] = c; });

  /* the state a tutorial saved, or null */
  X.state = function (c) {
    try { var s = JSON.parse(localStorage.getItem(c.key)); return s && typeof s === 'object' ? s : null; } catch (e) { return null; }
  };
  X.track = function (c, id) { return c.tracks.filter(function (t) { return t.id === id; })[0] || null; };
  /* how many of the frames of a path were seen. A frame is one press of Next; the frame logic is the one of shared/js/app.js. */
  X.progress = function (c, trackId, st) {
    var tr = X.track(c, trackId) || c.tracks[1] || c.tracks[0], seen = 0, total = 0;
    var map = st && st.seen && typeof st.seen === 'object' ? st.seen : {};
    c.frames.split(';').forEach(function (s) {
      var p = s.split(','), t = +p[1], n = +p[2];
      if (t > tr.level) return;
      total += n;
      for (var i = 0; i < n; i++) if (map[p[0] + ':' + i]) seen++;
    });
    return { seen: seen, total: total, pct: total ? Math.min(100, Math.round(seen / total * 100)) : 0, track: tr };
  };
  X.DONE = 99;
  /* the same wording as the welcome screen of a tutorial (trackCounts in shared/js/app.js) */
  X.hours = function (sec) {
    var m = Math.round(sec / 60 / 5) * 5;
    return m >= 120 ? (Math.round(m / 30) / 2) + ' hours' : m + ' minutes';
  };
  X.today = function () { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
})();
