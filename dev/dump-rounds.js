// Prints the coding rounds of a course as JSON: id, starter, solution, language and file name, the way the page shows them.
// dev/capture_python.py reads this, so that the answers it runs are the answers on the screen.
// Run: node dev/dump-rounds.js python [lang]
const fs = require('fs'), path = require('path');
const name = process.argv[2], want = process.argv[3] || 'python', dir = path.join(__dirname, '..', name);
global.window = global; global.LAB = {};
const shared = path.join(__dirname, '..', 'shared', 'js') + '/', tut = path.join(dir, 'js') + '/';
const load = f => { (0, eval)(fs.readFileSync(f, 'utf8')); }, has = f => fs.existsSync(f), page = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
load(tut + 'config.js'); ['real.js', 'round.js'].forEach(f => has(tut + f) && load(tut + f));
load(shared + 'util.js'); if (has(tut + 'helpers.js')) load(tut + 'helpers.js');
load(shared + 'graph.js'); load(shared + 'term.js'); load(tut + 'graphs.js'); load(shared + 'render1.js'); load(shared + 'render2.js');
fs.readdirSync(tut).filter(f => /^widgets\d*\.js$/.test(f)).sort().forEach(f => load(tut + f)); load(shared + 'build.js');
['sql-lab.js', 'note.js', 'pack.js'].forEach(f => { if (page.includes('shared/js/' + f)) load(shared + f); });
fs.readdirSync(tut + 'content').filter(f => f.endsWith('.js')).sort().forEach(f => load(tut + 'content/' + f));
const out = [];
LAB.chapters.forEach(ch => ch.scenes.forEach(s => { if (s.type === 'challenge' && (s.lang || '').toLowerCase() === want) out.push({ id: s.id, file: s.file, starter: s.starter, sol: s.sol, q: s.q, data: s.data, t: s.t }); }));
process.stdout.write(JSON.stringify({ practice: (LAB.config && LAB.config.practice) || null, rounds: out }));
