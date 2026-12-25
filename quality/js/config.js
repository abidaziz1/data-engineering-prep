/* Data quality and governance for data engineers: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-vera.js). This course uses Coach Vera.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'quality',
  storageKey: 'dep.quality.v1',
  coachPhoto: '',
  coach: { id: 'vera', name: 'Vera', role: 'your data quality coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Data quality and governance<br><span>for data engineers</span>',
    sub: 'Find bad data · Gate a pipeline · Contracts · Lineage · Privacy',
    say: 'Hi, I am Coach Vera. Bad data rarely fails a job. It loads, the dashboard draws a chart, and a number is wrong for a month. I broke a Brewline order feed in 13 known ways, then ran real checks against it, so every count on a screen says how many defects a check found and how many it missed. Pick a path first.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. Great Expectations, Soda, dbt tests, a data catalog, a schema registry and the masking policies of a warehouse did not run, and the screens say so. The outputs come from one real recording.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch real checks find the defects, and miss some' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked about quality, and expected to build: the six dimensions, a few checks in SQL, a table for rejected rows, and the habit of counting before and after.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions: severity and a circuit breaker, volume and drift checks, a data contract with a version, column lineage, and personal data in a pipeline.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds the finer points: a z-score that a bad day spoils, rules that cannot fail, a schema that sees only part of the problem, and what erasure leaves behind.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'Defect Finder', 'Gate Keeper', 'Contract Writer', 'Lineage Reader', 'Privacy Guard', 'Quality Partner'],
  miniMap: {
    caption: 'You are here in the Brewline data quality course:',
    row1: [['src', 'Bad data'], ['stg', 'Checks'], ['ing', 'Contracts']],
    row2: [['mart', 'Lineage'], ['mon', 'Privacy']]
  },
  /* why a coding round has no editor here (shared/js/render2.js shows it) */
  practice: {
    paper: {
      'm6-ch': 'This round stays on paper. It needs DuckDB, and the Python in your browser has the standard library only.'
    }
  },
  langLabels: { sql: 'SQL', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
