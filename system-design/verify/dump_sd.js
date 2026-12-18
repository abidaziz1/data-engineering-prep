// Dumps what verify_system_design.py needs from the system design course: the code of every code, bug and challenge scene with its language,
// the fixes of the bug hunts, the solution and the starter of every challenge, the commands of every terminal replay, the answers of the quizzes,
// and every text string of the lessons.
// Run: node system-design/verify/dump_sd.js > out.json
const fs = require('fs'), path = require('path');
global.window = global; global.LAB = {};
const root = path.join(__dirname, '..', '..');
const shared = path.join(root, 'shared', 'js') + '/';
const tut = path.join(root, 'system-design', 'js') + '/';
const load = f => { (0, eval)(fs.readFileSync(f, 'utf8')); };
load(tut + 'config.js'); load(tut + 'real.js'); load(tut + 'round.js'); load(shared + 'util.js'); load(tut + 'helpers.js');
load(shared + 'graph.js'); load(tut + 'graphs.js'); load(shared + 'coach.js'); load(tut + 'coach-dara.js');
load(shared + 'term.js'); load(shared + 'render1.js'); load(shared + 'render2.js');
load(tut + 'widgets.js');
load(shared + 'build.js');
fs.readdirSync(tut + 'content').filter(f => f.endsWith('.js')).sort().forEach(f => load(tut + 'content/' + f));

const out = { code: [], commands: [], strings: [], scenes: [], bugs: [], challenges: [], widgets: [] };
LAB.chapters.forEach(ch => ch.scenes.forEach(sc => {
  out.scenes.push({ id: sc.id, type: sc.type, t: sc.t, src: sc.src || null });
  if (sc.code) out.code.push({ id: sc.id, type: sc.type, lang: sc.lang || 'text', file: sc.file || null, code: sc.code, src: sc.src || null });
  if (sc.fix) out.code.push({ id: sc.id + ':fix', type: 'fix', lang: sc.lang || 'text', file: sc.file || null, code: sc.fix, src: null });
  if (sc.sol) out.code.push({ id: sc.id + ':sol', type: 'sol', lang: sc.lang || 'text', file: sc.file || null, code: sc.sol, src: null });
  if (sc.starter) out.code.push({ id: sc.id + ':starter', type: 'starter', lang: sc.lang || 'text', file: sc.file || null, code: sc.starter, src: null });
  if (sc.type === 'bug') out.bugs.push({ id: sc.id, lang: sc.lang, file: sc.file, code: sc.code, bad: [].concat(sc.bad), fix: sc.fix || null, src: sc.src || null });
  if (sc.type === 'challenge') out.challenges.push({ id: sc.id, lang: sc.lang, file: sc.file, q: sc.q, starter: sc.starter, sol: sc.sol, res: sc.res || null, hints: sc.hints || [] });
  if (sc.type === 'widget') out.widgets.push({ id: sc.id, kind: sc.kind || sc.w || null });
  if (sc.type === 'term') (typeof sc.lines === 'function' ? sc.lines() : sc.lines).filter(l => l.c === 'cmd').forEach(l => out.commands.push({ id: sc.id, cmd: l.t.replace(/^\$ /, '') }));
}));
(function walk(o, p) {
  if (typeof o === 'string') out.strings.push([p, o]);
  else if (Array.isArray(o)) o.forEach((x, i) => walk(x, p + '[' + i + ']'));
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => { if (k !== 'lines') walk(o[k], p + '.' + k); });
})(LAB.chapters, 'ch');
process.stdout.write(JSON.stringify(out));
