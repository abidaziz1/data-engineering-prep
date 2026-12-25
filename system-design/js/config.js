/* System design for data engineers: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-dara.js). This course uses Coach Dara.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'system-design',
  storageKey: 'dep.system-design.v1',
  coachPhoto: '',
  coach: { id: 'dara', name: 'Dara', role: 'your system design coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'System design<br><span>for data engineers</span>',
    sub: 'Ask · Size · Choose batch or stream · Store · Make it correct · Run it',
    say: 'Hi, I am Coach Dara. Brewline wants to see what customers do in its app, live, and soon in 400 stores. Nobody has said how many events, how fast or how right. You will ask the questions, size the traffic with real numbers, and defend a design out loud.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. Kafka, Flink, Spark, S3, Snowflake and every cloud did not run, and the screens say so. The numbers come from one real recording of DuckDB, Parquet and Avro on made-up app events.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch real files get measured, a queue fall behind, and a consumer crash at every point' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked in a design round, and expected to do: ask what the numbers are, turn events a day into events a second, pick batch or stream for a reason, and explain why a partition key and a file format matter.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions: peaks against averages, a consumer that does not fall behind, delivery guarantees and idempotent writes, late events and watermarks, a layout that fits the questions, and four designs that you can defend start to finish.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds the finer points: skew and salting, row groups and sort order, small files and compaction, erasure requests against a file layout, cost levers, and the questions that follow a good answer.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'Sizer', 'Pipeline Chooser', 'Storage Planner', 'Correctness Keeper', 'Operator', 'Case Builder', 'Design Lead'],
  miniMap: {
    caption: 'You are here in the Brewline system design course:',
    row1: [['src', 'Ask and size'], ['stg', 'Batch or stream'], ['ing', 'Store and serve']],
    row2: [['mart', 'Correct'], ['mon', 'Run and pay']]
  },
  /* the coding rounds in Python run in the browser (shared/js/py-lab.js). verify/practice has their tests, and dev/capture_python.py records what they accept. */
  practice: { python: 'js/practice-py.js' },
  langLabels: { sql: 'SQL', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
