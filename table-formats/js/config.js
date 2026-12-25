/* Iceberg and Delta Lake: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-theo.js). This course uses Coach Theo.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'table-formats',
  storageKey: 'dep.table-formats.v1',
  coachPhoto: '',
  coach: { id: 'theo', name: 'Theo', role: 'your table formats coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Iceberg and Delta Lake<br><span>how a table lives in files</span>',
    sub: 'Folder · Pointers · Log · Rows · Schema · Health · Writers · Choice',
    say: 'Hi, I am Coach Theo. Brewline keeps its orders as Parquet files in a folder, and the folder has started to cause trouble: a half-written day, a customer who asked to be forgotten and is still in the files, two jobs that overwrite each other. You will open the files that Apache Iceberg and Delta Lake write, follow the pointers, replay the log, change rows, break a commit with two writers, and choose between the two.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. Every number comes from one recording of PyIceberg and delta-rs on a local folder. Spark, Trino, Flink, Databricks, Snowflake, object stores and catalog services did not run, and the screens say so.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Open the real files, replay a log, and watch two writers collide' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked about table formats, and expected to do: say why a folder of Parquet files is not a table, name the files that Iceberg and Delta write, explain time travel, and explain what a delete does to the files.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions: the commit and the conflicts of two writers, schema and partition changes, small files and maintenance, deleting one customer for real, and how to choose between Iceberg, Delta Lake and the rest.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds four screens of finer points, all from documentation and none of them run: merge on read and deletion vectors, column mapping, type changes and clustering, isolation levels and the atomic step, and Hudi with the bridges between formats.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'Folder Skeptic', 'Pointer Follower', 'Log Reader', 'Row Changer', 'Schema Keeper', 'Table Doctor', 'Conflict Solver', 'Format Chooser'],
  miniMap: {
    caption: 'You are here in the table formats course:',
    row1: [['src', 'Folder to table'], ['stg', 'Iceberg and Delta'], ['ing', 'Rows and schema']],
    row2: [['mart', 'Health and writers'], ['mon', 'Choose and run']]
  },
  /* the coding rounds in Python run in the browser (shared/js/py-lab.js). verify/practice has their tests, and dev/capture_python.py records what they accept. */
  practice: { python: 'js/practice-py.js' },
  langLabels: { sql: 'SQL', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
