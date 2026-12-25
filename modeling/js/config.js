/* Data modeling for data engineers: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-cleo.js). This course uses Coach Cleo.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'modeling',
  storageKey: 'dep.modeling.v1',
  coachPhoto: '',
  coach: { id: 'cleo', name: 'Cleo', role: 'your data modeling coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Data modeling<br><span>for data engineers</span>',
    sub: 'Grain and stars · Joins that lie · Slowly changing dimensions · Facts over time · Styles and tests',
    say: 'Hi, I am Coach Cleo. A model decides what one row means, and most wrong numbers in a dashboard start there. Every output in this course ran in real DuckDB on made-up Brewline orders, so a number you read here is a number that a database printed. Pick a path first.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. Snowflake, BigQuery, dbt and a real warehouse load did not run for this course, and the screens say so. The outputs come from one real recording.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch a real database build a model and break it' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked about modeling, and expected to build: grain, a star, joins that do not lie, a type 2 dimension, a fact over time, and a few tests.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions and the harder cases: weights for a many-to-many join, accumulating snapshots, late days, Data Vault, and tests that cannot fail by accident.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds the finer points: stable keys, a late dimension record, and what a primary key does not enforce.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'Star Builder', 'Join Checker', 'History Keeper', 'Time Keeper', 'Model Tester', 'Modeling Partner'],
  miniMap: {
    caption: 'You are here in the Brewline data modeling course:',
    row1: [['src', 'Grain'], ['stg', 'Joins'], ['ing', 'History']],
    row2: [['mart', 'Time'], ['mon', 'Tests']]
  },
  /* why a coding round has no editor here (shared/js/render2.js shows it) */
  practice: {
    paper: {
      'm6-ch': 'This round stays on paper. It needs DuckDB, and the Python in your browser has the standard library only.'
    }
  },
  langLabels: { sql: 'SQL', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
