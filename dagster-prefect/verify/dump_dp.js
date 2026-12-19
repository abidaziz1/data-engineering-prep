// Dumps what verify_dp.py needs from the Dagster and Prefect course: the code of every code, bug and challenge scene with its language and file name, the fixes of the bug hunts, the solution and the
// starter of the coding round, the commands and the lines of every terminal replay, the facts of every scene, the labs, and every text string of the lessons.
// Run: node dagster-prefect/verify/dump_dp.js > out.json
const fs = require('fs'), path = require('path');
global.window = global; global.LAB = {};
const root = path.join(__dirname, '..', '..');
const shared = path.join(root, 'shared', 'js') + '/';
const tut = path.join(root, 'dagster-prefect', 'js') + '/';
const load = f => { (0, eval)(fs.readFileSync(f, 'utf8')); };
load(tut + 'config.js'); load(tut + 'real.js'); load(tut + 'round.js'); load(shared + 'util.js'); load(tut + 'helpers.js');
load(shared + 'graph.js'); load(tut + 'graphs.js'); load(shared + 'coach.js'); load(tut + 'coach-orla.js');
load(shared + 'term.js'); load(shared + 'render1.js'); load(shared + 'render2.js');
load(tut + 'widgets.js');
load(shared + 'build.js');
fs.readdirSync(tut + 'content').filter(f => f.endsWith('.js')).sort().forEach(f => load(tut + 'content/' + f));

const out = { code: [], commands: [], terms: [], strings: [], scenes: [], bugs: [], widgets: [], challenge: [] };
LAB.chapters.forEach(ch => ch.scenes.forEach(sc => {
  out.scenes.push({ id: sc.id, type: sc.type, t: sc.t, src: sc.src || null, chapter: ch.id });
  if (sc.code) out.code.push({ id: sc.id, type: sc.type, lang: sc.lang || 'text', file: sc.file || null, code: sc.code, src: sc.src || null });
  if (sc.fix) out.code.push({ id: sc.id + ':fix', type: 'fix', lang: sc.lang || 'text', file: sc.file || null, code: sc.fix, src: null });
  if (sc.sol) out.code.push({ id: sc.id + ':sol', type: 'sol', lang: sc.lang || 'text', file: sc.file || null, code: sc.sol, src: null });
  if (sc.starter) out.code.push({ id: sc.id + ':starter', type: 'starter', lang: sc.lang || 'text', file: sc.file || null, code: sc.starter, src: null });
  if (sc.type === 'bug') out.bugs.push({ id: sc.id, lang: sc.lang, file: sc.file, code: sc.code, bad: [].concat(sc.bad), fix: sc.fix || null, src: sc.src || null });
  if (sc.type === 'challenge') out.challenge.push({ id: sc.id, file: sc.file, lang: sc.lang, starter: sc.starter, sol: sc.sol, hints: sc.hints, data: sc.data, res: sc.res });
  if (sc.type === 'widget') out.widgets.push({ id: sc.id, kind: sc.kind || sc.w || null });
  if (sc.type === 'term') {
    const lines = typeof sc.lines === 'function' ? sc.lines() : sc.lines;
    lines.filter(l => l.c === 'cmd').forEach(l => out.commands.push({ id: sc.id, cmd: l.t.replace(/^\$ /, '') }));
    out.terms.push({ id: sc.id, lines: lines.map(l => ({ c: l.c, t: l.t })) });
  }
}));
(function walk(o, p) {
  if (typeof o === 'string') out.strings.push([p, o]);
  else if (Array.isArray(o)) o.forEach((x, i) => walk(x, p + '[' + i + ']'));
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => { if (k !== 'lines') walk(o[k], p + '.' + k); });
})(LAB.chapters, 'ch');
process.stdout.write(JSON.stringify(out));
