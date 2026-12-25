/* Loads one tutorial's content in Node, the way the page and dev/lint-content.js do, and gives back its LAB object.
   Used by dev/build-library.js and dev/build-pages.js. */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
function loadCourse(name) {
  const shared = path.join(root, 'shared', 'js') + '/', tut = path.join(root, name, 'js') + '/';
  const g = global;
  g.window = g; g.LAB = {};
  const load = f => { (0, eval)(fs.readFileSync(f, 'utf8')); }, has = f => fs.existsSync(f);
  load(tut + 'config.js'); if (has(tut + 'real.js')) load(tut + 'real.js'); if (has(tut + 'round.js')) load(tut + 'round.js');
  load(shared + 'util.js'); if (has(tut + 'helpers.js')) load(tut + 'helpers.js');
  load(shared + 'graph.js'); load(shared + 'term.js'); load(tut + 'graphs.js'); load(shared + 'render1.js'); load(shared + 'render2.js');
  ['sql-lab.js', 'note.js', 'pack.js'].forEach(f => { if (fs.readFileSync(path.join(root, name, 'index.html'), 'utf8').includes('shared/js/' + f)) load(shared + f); });      /* shared labs that a tutorial chooses to load */
  fs.readdirSync(tut).filter(f => /^widgets\d*\.js$/.test(f)).sort().forEach(f => load(tut + f));
  load(shared + 'build.js');
  fs.readdirSync(tut + 'content').filter(f => f.endsWith('.js')).sort().forEach(f => load(tut + 'content/' + f));
  return g.LAB;
}
module.exports = loadCourse;
