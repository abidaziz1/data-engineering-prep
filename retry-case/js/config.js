/* The case "The report doubled after a retry": settings. Edit and reload.
   The coach is the one of the SQL course (sql/js/coach-tomas.js). */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'retry-case',
  storageKey: 'dep.retry-case.v1',
  coachPhoto: '',
  coach: { id: 'tomas', name: 'Tomas', role: 'your guide' },
  defaultTrack: 'junior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'The report doubled<br><span>after a retry</span>',
    sub: 'One coffee shop · One failed night job · Real SQL in your browser · No sign-in, no install, no cost',
    say: 'Hi, I am Coach Tomas. Last night a job at Brewline failed and ran again. This morning the sales report says 254.00 and the register says 127.00. You find the reason, make the job safe to run again, and prove it. You need no code for the first mission.',
    question: 'How far do you want to go?',
    note: 'Change this any time with the Map button. Your progress and your SQL are saved in this browser only. All data is made up. Every number was recorded on DuckDB, PostgreSQL 16 and SQLite, and your own SQL runs in SQLite on this page.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch one job write the same day twice' },
    { k: 'try', b: 'TRY', t: 'Choose a safe way to write, then write it in SQL' },
    { k: 'say', b: 'SAY', t: 'Explain it, and put the morning in order' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Quick path', text: 'See the two runs, make the job safe, fix the number. Start here if you are new.' },
    { id: 'senior', level: 2, name: 'Go deeper', text: 'Adds the call you make at 07:15 and how to explain a safe load in an interview.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds an incident where the safe job still doubles the report.' }
  ],
  tierLabels: { 2: 'Go deeper', 3: 'Extra' },
  srcLabels: { rec: 'Recorded' },
  levels: ['New here', 'Log Reader', 'Safe Writer', 'Explainer', 'Calm Head', 'Case Closed'],
  sql: { role: 'analyst', wh: 'DuckDB', db: 'brewline' },
  langLabels: { sql: 'SQL', yaml: 'YAML', text: 'Text' }
};
