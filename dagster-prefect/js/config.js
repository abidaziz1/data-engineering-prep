/* Dagster and Prefect: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-orla.js). This course uses Coach Orla.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'dagster-prefect',
  storageKey: 'dep.dagster-prefect.v1',
  coachPhoto: '',
  coach: { id: 'orla', name: 'Orla', role: 'your orchestration coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Dagster and Prefect<br><span>orchestration beside Airflow</span>',
    sub: 'Assets · Time · Trust · Flows · Running · Choice',
    say: 'Hi, I am Coach Orla. Brewline loads its partner orders with three Python functions and a cron line. It worked until the partner API failed at 02:00 and nobody knew until noon, a rerun loaded a day twice, and a late file was never processed. You will run the same job as Dagster assets and as Prefect flows, watch retries, partitions, backfills, sensors, checks, caches and a deployment do real things, break each one on purpose, and choose between the tools.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. Every number comes from one recording of Dagster and Prefect on one computer. The Dagster daemon and web server, Dagster+, Prefect Cloud, Docker, Kubernetes and Airflow did not run, and the screens say so.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Watch real runs: events, states, ticks, retries and a worker' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked about orchestration, and expected to do: say what an orchestrator adds to a script, explain an asset and a flow, read a run history, explain a retry and why a retried step must be safe to repeat, and explain a backfill.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions: partitions, schedules and sensors with a cursor, checks that block a run, caching and the failures that Prefect does not show, deployments and workers, tests, and how to choose between Dagster, Prefect and Airflow.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds a few screens of finer points, all from documentation and none of them run: declarative automation, concurrency limits, events and automations, work pool types, and the managed products.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'Asset Builder', 'Time Keeper', 'Trust Builder', 'Flow Writer', 'Deployer', 'Tool Chooser'],
  miniMap: {
    caption: 'You are here in the orchestration course:',
    row1: [['src', 'Why orchestrate'], ['stg', 'Dagster assets'], ['ing', 'Dagster time']],
    row2: [['mart', 'Trust and tests'], ['mon', 'Prefect and choice']]
  },
  /* the coding rounds in Python run in the browser (shared/js/py-lab.js). verify/practice has their tests, and dev/capture_python.py records what they accept. */
  practice: { python: 'js/practice-py.js' },
  langLabels: { sql: 'SQL', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
