// Builds the data that the library pages read: shared/data/library.js (every tutorial, its paths and the shape of its frames)
// and drill/data/<tutorial>.js (the interview questions of one tutorial). Both are generated: do not edit them by hand.
//
//   node dev/build-library.js            write the files
//   node dev/build-library.js --check    exit 1 when the files on disk are not what the tutorials would give today
//
// The tutorials and the order of the hub come from index.html: every ready card is a tutorial or a project.
// The frame logic mirrors shared/js/app.js: a scene is on a path when (scene.t || 3) <= the level of the path,
// each scene has R[type].steps(scene) frames, and a frame is worth secOf(scene, step) seconds.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const check = process.argv.includes('--check');

/* ---------- the hub: groups, order, titles ---------- */
const hub = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const groups = [], order = [];
{
  const re = /<h3 class="cat" id="([a-z-]+)">([^<]+)<\/h3>|<h2 id="(projects)">([^<]+)<\/h2>|<a class="card ready" href="([a-z0-9-]+)\/index\.html">[\s\S]*?<h3>([^<]+)<\/h3>/g;
  let m, g = null;
  while ((m = re.exec(hub))) {
    if (m[1]) { g = { id: m[1], title: m[2] }; groups.push(g); }
    else if (m[3]) { g = { id: m[3], title: m[4] }; groups.push(g); }
    else order.push({ id: m[5], title: m[6].replace(/&amp;/g, '&'), group: g ? g.id : null });
  }
}
if (!order.length) throw new Error('no tutorial cards found in index.html');
order.forEach(o => { if (!o.group) throw new Error('card before the first group: ' + o.id); });

/* ---------- load one tutorial the way dev/lint-content.js does ---------- */
function loadCourse(name) {
  const shared = path.join(root, 'shared', 'js') + '/', tut = path.join(root, name, 'js') + '/';
  const g = global;
  g.window = g; g.LAB = {};
  const load = f => { (0, eval)(fs.readFileSync(f, 'utf8')); }, has = f => fs.existsSync(f);
  load(tut + 'config.js'); if (has(tut + 'real.js')) load(tut + 'real.js'); if (has(tut + 'round.js')) load(tut + 'round.js');
  load(shared + 'util.js'); if (has(tut + 'helpers.js')) load(tut + 'helpers.js');
  load(shared + 'graph.js'); load(shared + 'term.js'); load(tut + 'graphs.js'); load(shared + 'render1.js'); load(shared + 'render2.js');
  fs.readdirSync(tut).filter(f => /^widgets\d*\.js$/.test(f)).sort().forEach(f => load(tut + f));
  load(shared + 'build.js');
  fs.readdirSync(tut + 'content').filter(f => f.endsWith('.js')).sort().forEach(f => load(tut + 'content/' + f));
  return g.LAB;
}
/* the seconds one frame is worth: the same table as secOf in shared/js/app.js */
function secOf(R, sc, i) {
  if (sc.type === 'qa') return [70, 45, 25][i];
  if (sc.type === 'mock') return [95, 35][i];
  if (sc.type === 'incident') return [50, 40, 45][i];
  return R[sc.type].sec || 25;
}

/* a short name for buttons: the card title without "for data engineers" and what follows; a few titles need their own */
const SHORT = {
  databricks: 'Databricks', 'snowflake-dbt': 'Snowflake and dbt', ai: 'AI and agents',
  'project-elt': 'Project: ELT pipeline', 'project-lakehouse': 'Project: lakehouse', 'project-cdc': 'Project: CDC pipeline'
};
const shortName = o => SHORT[o.id] || o.title.replace(/^Apache /, '').replace(/ for data engineers.*$/, '').replace(/: .*$/, '');

const files = {};          // relative path -> text
const courses = [];
for (const o of order) {
  const LAB = loadCourse(o.id), R = LAB.R, cfg = LAB.config;
  R.welcome = R.welcome || { sec: 40, steps: () => 1 };      /* the welcome scene is defined inside shared/js/app.js: one frame of 40 seconds */
  if (cfg.id !== o.id) throw new Error(o.id + ': config.id is ' + cfg.id);
  const tracks = (cfg.tracks || []).map(t => ({ id: t.id, level: t.level, name: t.name, secs: new Array(LAB.chapters.length).fill(0) }));
  const counts = {}, scenes = [], qas = [], seenIds = new Set();
  LAB.chapters.forEach((ch, ci) => {
    ch.scenes.forEach(sc => {
      if (/[,;|]/.test(sc.id)) throw new Error(o.id + ': scene id with a separator character: ' + sc.id);
      if (seenIds.has(sc.id)) throw new Error(o.id + ': duplicate scene id ' + sc.id);
      seenIds.add(sc.id);
      const n = R[sc.type].steps(sc), t = sc.t || 3;
      counts[sc.type] = (counts[sc.type] || 0) + 1;
      scenes.push(sc.id + ',' + t + ',' + n);
      for (let i = 0; i < n; i++) tracks.forEach(tr => { if (t <= tr.level) tr.secs[ci] += secOf(R, sc, i); });
      if (sc.type === 'qa') {
        const q = { id: sc.id, t, tag: sc.tag || '', secs: sc.secs || 60, q: sc.q, pts: sc.pts, short: sc.short, fu: sc.fu || [], trap: sc.trap || '', real: sc.real || '' };
        if (sc.long) q.long = sc.long;
        if (sc.shortLabel) q.shortLabel = sc.shortLabel;
        qas.push(q);
      }
    });
  });
  const track = tracks.map(t => ({ id: t.id, level: t.level, name: t.name, sec: t.secs.reduce((a, x) => a + x, 0) }));   /* all the seconds of the path: the welcome screen of the tutorial rounds this once (trackCounts in shared/js/app.js) */
  const byLevel = { 1: 0, 2: 0, 3: 0 };
  qas.forEach(q => { for (let l = q.t; l <= 3; l++) byLevel[l]++; });
  courses.push({
    id: o.id, title: o.title, short: shortName(o), group: o.group, key: cfg.storageKey, href: o.id + '/index.html',
    defaultTrack: cfg.defaultTrack || (cfg.tracks[Math.min(1, cfg.tracks.length - 1)] || {}).id,
    chapters: LAB.chapters.length, scenes: scenes.length, questions: qas.length, byLevel, counts, tracks: track, frames: scenes.join(';')
  });
  const body = JSON.stringify(qas);
  files['drill/data/' + o.id + '.js'] =
    '/* Generated by node dev/build-library.js from the ' + o.id + ' tutorial. Do not edit by hand. */\n' +
    'window.LIBQ = window.LIBQ || {};\nwindow.LIBQ[' + JSON.stringify(o.id) + '] = ' + body + ';\n';
}

files['shared/data/library.js'] =
  '/* Generated by node dev/build-library.js from the tutorials and the cards of index.html. Do not edit by hand.\n' +
  '   courses[].frames lists every scene as "id,tier,frames" so a page can count the frames a learner has seen on a path. */\n' +
  'window.LIB = { v: 1,\n groups: ' + JSON.stringify(groups) + ',\n courses: [\n' + courses.map(c => JSON.stringify(c)).join(',\n') + '\n ] };\n';

/* ---------- the times on the hub cards are the times the tutorial shows on its own welcome screen ---------- */
const fmtTime = sec => { const m = Math.round(sec / 60 / 5) * 5; return m >= 120 ? (Math.round(m / 30) / 2) + ' hours' : m + ' minutes'; };    /* fmt in trackCounts, shared/js/app.js */
let cardProblems = 0;
courses.forEach(c => {
  const m = hub.match(new RegExp('href="' + c.id + '/index\\.html"[\\s\\S]*?<div class="paths">([\\s\\S]*?)</div>'));
  const text = m ? m[1].replace(/<[^>]+>/g, ' | ').replace(/\s+/g, ' ') : '';
  [c.tracks[0], c.tracks[1]].forEach(t => {
    if (!text.includes('about ' + fmtTime(t.sec))) { cardProblems++; console.log('CARD: ' + c.id + ' says "' + text.trim() + '" but its ' + t.name + ' shows about ' + fmtTime(t.sec)); }
  });
});

/* ---------- write or check ---------- */
let stale = 0;
Object.keys(files).sort().forEach(rel => {
  const f = path.join(root, rel);
  if (check) {
    if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== files[rel]) { stale++; console.log('STALE: ' + rel); }
  } else {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, files[rel]);
  }
});
if (check) {
  /* a drill file that no tutorial owns any more */
  const dir = path.join(root, 'drill', 'data');
  if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(f => { if (!files['drill/data/' + f]) { stale++; console.log('STALE: drill/data/' + f + ' belongs to no tutorial'); } });
  if (cardProblems) process.exit(1);
  if (stale) { console.log(stale + ' generated file(s) out of date. Run: node dev/build-library.js'); process.exit(1); }
  console.log('library data is current: ' + courses.length + ' tutorials, ' + courses.reduce((s, c) => s + c.questions, 0) + ' questions');
} else {
  console.log('wrote ' + Object.keys(files).length + ' files: ' + courses.length + ' tutorials, ' + courses.reduce((s, c) => s + c.questions, 0) + ' questions, ' +
    Math.round(Object.keys(files).reduce((s, k) => s + files[k].length, 0) / 1024) + ' KB');
}
