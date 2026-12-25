/* Data migration and reconciliation for data engineers: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-wren.js). This course uses Coach Wren.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'migration',
  storageKey: 'dep.migration.v1',
  coachPhoto: '',
  coach: { id: 'wren', name: 'Wren', role: 'your data migration coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Data migration and reconciliation<br><span>for data engineers</span>',
    sub: 'Read a legacy extract · Map and load · Reconcile · Cut over · Operate',
    say: 'Hi, I am Coach Wren. Brewline bought Kaffeehaus Nord, a chain of nine cafes, and its order system BrewDesk is switched off soon. Three months of orders must reach the warehouse, and the revenue per day must still match. I planted 256 problems of 15 kinds in the BrewDesk files.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. AWS DMS, Azure Database Migration Service, Datastream, Fivetran, Airbyte, Qlik Replicate, GoldenGate, Debezium and a real legacy database did not run, and the screens say so. The outputs come from one real recording.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch a real load, real checks, and real faults that the checks miss' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked about a migration, and expected to do: read a file with the right encoding, convert dates and amounts, count rows before and after, and keep a table of the rows that were left out.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions: a signed mapping, a load that a rerun cannot double, four reconciliation checks and the faults that the cheap ones miss, a change feed that arrives out of order, and a cutover plan with a way back.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds the finer points: the hour that happened twice, a check that reuses the mapping and cannot fail, a hash comparison that pulls only what differs, and what a second run of a catch-up does.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'Extract Reader', 'Mapper', 'Reconciler', 'Cutover Lead', 'Operator', 'Migration Lead'],
  miniMap: {
    caption: 'You are here in the Brewline data migration course:',
    row1: [['src', 'Extract'], ['stg', 'Load'], ['ing', 'Reconcile']],
    row2: [['mart', 'Cut over'], ['mon', 'Operate']]
  },
  /* why a coding round has no editor here (shared/js/render2.js shows it) */
  practice: {
    paper: {
      'm6-ch': 'This round stays on paper. It needs DuckDB, and the Python in your browser has the standard library only.'
    }
  },
  langLabels: { sql: 'SQL', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
