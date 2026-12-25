/* The case "Why is the sales report 18.50 too high?": settings. Edit and reload.
   The coach is the one of the SQL course (sql/js/coach-tomas.js). */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'sales-report',
  storageKey: 'dep.sales-report.v1',
  coachPhoto: '',
  coach: { id: 'tomas', name: 'Tomas', role: 'your guide' },
  defaultTrack: 'junior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Why is the sales report<br><span>18.50 too high?</span>',
    sub: 'One coffee shop · One wrong number · Real SQL in your browser · No sign-in, no install, no cost',
    say: 'Hi, I am Coach Tomas. Brewline sells coffee. The register says 127.00 and the dashboard says 145.50. You find the reason, fix it, and prove that the fix holds. You need no code for the first mission.',
    question: 'How far do you want to go?',
    note: 'Change this any time with the Map button. Your progress and your queries are saved in this browser only. All data is made up. Every number was recorded on DuckDB, PostgreSQL 16 and SQLite, and your own queries run in SQLite on this page.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch one order become two rows' },
    { k: 'try', b: 'TRY', t: 'Fix the number, first without code, then in SQL' },
    { k: 'say', b: 'SAY', t: 'Explain it in one sentence, and do it again on new data' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Quick path', text: 'Find the extra 18.50, fix it, explain it. Start here if you are new.' },
    { id: 'senior', level: 2, name: 'Go deeper', text: 'Adds a paid order with a late payment, a report for each store, and the checks that stop a bad refresh.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds an incident after a retry and one more hard question.' }
  ],
  tierLabels: { 2: 'Go deeper', 3: 'Extra' },
  srcLabels: { rec: 'Recorded' },
  levels: ['New here', 'Row Reader', 'Number Fixer', 'Explainer', 'Gate Keeper', 'Case Closed'],
  sql: { role: 'analyst', wh: 'DuckDB', db: 'brewline' },
  langLabels: { sql: 'SQL', yaml: 'YAML', text: 'Text' }
};
