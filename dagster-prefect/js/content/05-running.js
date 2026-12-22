/* Mission 5: the nightly flow on a schedule. A real Prefect server, a work pool and a worker ran in pf_deploy.py (Prefect 3.9.8, one machine, one pass of the worker).
   Docker and Kubernetes work pools, push pools, Prefect Cloud, variables, secrets, automations and concurrency limits did not run, and the screens that mention them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text;
  var DP = C('pf_deploy');
  var CD = G.file('pf_deploy.py');
  var PDT = X('pf_deploy').split('\n\n');
  var PTXT = X('pf_deploy');

  /* colour the recorded lines that match a pattern, and fail the lint when none does */
  function tint(lines, re, c) {
    var hit = lines.filter(function (l) { return re.test(l.t); });
    G.expect(hit.length >= 1, 'a recorded line matches ' + re);
    hit.forEach(function (l) { l.c = c; });
    return lines;
  }
  function between(code, a, b) { return G.span(code, a, b); }

  /* the lessons rely on these facts in the recording */
  G.expect(PDT.length === 6, 'pf_deploy.py printed six parts');
  G.expect(DP.cron === '0 2 * * *' && DP.entrypoint === 'pf_flows.py:nightly' && DP.planned === 3 && DP.planned_at === '02:00', 'the deployment: cron 0 2 * * *, entrypoint pf_flows.py:nightly, 3 planned runs at 02:00');
  G.expect(DP.parameters === '{"day": "2026-03-02"}' && DP.planned_params === DP.parameters, 'the deployment and every planned run carry {"day": "2026-03-02"}');
  G.expect(DP.pool_status_created === 'Not ready' && DP.pool_before === 'NOT_READY' && DP.manual_before === 'Scheduled', 'before the worker: the pool is NOT_READY and the manual run is Scheduled');
  G.expect(DP.history === 'Scheduled > Pending > Submitting > Running > Completed' && DP.tasks.length === 3 && DP.tasks.every(function (t) { return t[1] === 'Completed'; }), 'the manual run went Scheduled > Pending > Submitting > Running > Completed and its three tasks Completed');
  G.expect(/paused: no/.test(PTXT) && /active: yes/.test(PTXT) && /"timezone": null/.test(PTXT) && /the server was stopped/.test(PTXT), 'the deployment is not paused, its schedule is active and has no time zone, and the server was stopped');
  G.expect(/Type: process/.test(PTXT) && /Worker 'ProcessWorker <id>' stopped!/.test(PTXT), 'the pool has type process and the worker started and stopped');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Prefect in production: deployments, work pools and workers', short: 'Running', blurb: 'Put the flow on a schedule and read what a real server, a work pool and a worker did', minutes: 45,
    focus: ['mon'],
    goals: [
      'Describe the path from a **deployment** to a run on a **worker**.',
      'Read the **states** of a run that a worker started.',
      'Explain why a work pool can be **Not ready** and its runs stay Scheduled.',
      'Find the parameter that makes **every scheduled night** load the same day.'
    ],
    say: 'This mission puts the nightly flow on a schedule. A real Prefect server, a work pool and a worker ran for it. One line in the deployment makes every night load March 2. You will find it.',
    scenes: [
      B.flow({
        id: 'm5-flow', t: 1, src: 'rec', title: 'How a scheduled run reaches a worker', g: 'pfdeploy', legend: true,
        steps: [
          { say: 'A flow that runs by itself needs four parts: a **deployment** that names the flow and its schedule, a **server** that keeps the runs, a **work pool** that queues them and a **worker** that starts them. All four ran in the recording. Press Next.', focus: ['dep', 'srv', 'poo', 'wrk', 'prc'], cap: 'Four parts, one machine.' },
          { say: 'Step 1. `deploy` stores a **deployment** on the server: the entrypoint of the flow, its parameters and a cron schedule. The recording stored `' + DP.entrypoint + '` with the cron `' + DP.cron + '`.', on: ['e1'], focus: ['dep', 'srv'], cap: 'The server stores the deployment.' },
          { say: 'Step 2. The server plans the next runs from the schedule and puts them in the **work pool**. The recording shows **' + DP.planned + '** planned runs, all at ' + DP.planned_at + '.', on: ['e2'], focus: ['srv', 'poo'], tags: ['tg_plan'], cap: 'Planned runs wait in the pool.' },
          { say: 'Step 3. A **worker** polls the pool for runs that are due. With no worker the pool is **' + DP.pool_before + '** and the runs stay ' + DP.manual_before + '. The recording shows both.', on: ['e3'], focus: ['wrk', 'poo'], tags: ['tg_ready'], cap: 'No worker, no start.' },
          { say: 'Step 4. The worker takes a run and starts a **process** for it. That process runs the flow, task by task, on the machine of the worker.', on: ['e4'], focus: ['wrk', 'prc'], cap: 'The worker starts the run.' },
          { say: 'Step 5. The process reports every state to the server. The recorded run went `' + DP.history + '`.', on: ['e5'], focus: ['prc', 'srv'], tags: ['tg_report'], cap: 'Every state goes back to the server.' },
          { say: 'Your flow code does not run on the server. The server stores and plans, and a worker runs. When no worker polls, nothing starts.', focus: ['dep', 'srv', 'poo', 'wrk', 'prc'], cap: 'The worker is where your code runs.' }
        ]
      }),

      B.code({
        id: 'm5-code', t: 1, src: 'rec', title: 'pf_deploy.py: a real server, a pool, a deployment and a worker', file: 'pf_deploy.py', lang: 'python', code: CD,
        steps: [
          { say: 'The program starts a **real Prefect server** in a second process, on a free port, and waits until its API answers. The server keeps every run and state in a SQLite file here. A production server uses Postgres (documentation).', lines: between(CD, /^server = subprocess\.Popen\(/, /print\('the API answers at/) },
          { say: '`prefect work-pool create local --type process` makes the **work pool**, the queue of runs. A `process` pool starts a local process for each run.', lines: between(CD, /prefect\('work-pool', 'create', 'local'/) },
          { say: '`flow.from_source(...)` names the flow by its folder and its entrypoint, `pf_flows.py:nightly`. `.deploy(...)` stores a **deployment**: a name, the pool, a cron schedule and the parameters. `build=False, push=False` mean no image and no upload, because the code is on this machine.', lines: between(CD, /flow\.from_source\(source=os\.getcwd\(\),/, /parameters=\{'day': '2026-03-02'\}, build=False, push=False\)/) },
          { say: 'The program reads what the server stored: the entrypoint, the parameters, the schedule and whether it is active.', lines: between(CD, /print\('the server stored this deployment:'\)/, /print\('  schedule %s, active: %s'/) },
          { say: 'Then it waits for the scheduler, counts the runs that the scheduler planned and reads their parameters. Remember the parameters of the deployment.', lines: between(CD, /for _ in range\(180\):/, /p\[0\] for p in planned_params\)\)/) },
          { say: '`prefect deployment run ... --param day=2026-03-03` creates one run by hand, with its own parameter. Then the program reads that run and the status of the pool, before any worker exists.', lines: between(CD, /prefect\('deployment', 'run'/, /'SELECT status FROM work_pool'\)\[0\]\[0\]\)/) },
          { say: '`prefect worker start --pool local --run-once` starts a worker that polls the pool once, starts what is due and stops. After it, the program reads the state history of the run and its tasks.', lines: between(CD, /prefect\('worker', 'start'/, /task, state\)\)/) }
        ],
        note: 'The server, the pool, the deployment and the worker are real. The worker ran with --run-once so that the program ends. A real worker keeps polling.'
      }),

      B.term({
        id: 'm5-term-deploy', t: 1, src: 'rec', title: 'A deployment on a real server',
        say: 'The first half of the run: the server starts, the pool is created, the flow is deployed and the server shows what it stored. Press Next.',
        lines: function () {
          var l = G.plain(PDT[0] + '\n\n' + PDT[1], { d: 100 });
          tint(l, /Status: Not ready/, 'warn');
          return tint(l, /parameters of those runs/, 'warn');
        },
        after: 'The pool `local` was created with the status **' + DP.pool_status_created + '**, because no worker polls it yet. The deployment holds the entrypoint `' + DP.entrypoint + '`, the parameters `' + DP.parameters + '`, and a cron schedule that is active and not paused. The scheduler planned **' + DP.planned + '** runs at **' + DP.planned_at + '**, and **all of them carry ' + DP.planned_params + '**, the parameters of the deployment. The schedule has `"timezone": null`, which means UTC (read in the source of Prefect 3.9.8).',
        afterKind: 'tip',
        doneSay: 'Look at the parameters of the planned runs. Every one has the day of the deployment.'
      }),

      B.rows({
        id: 'm5-rows-stored', t: 1, src: 'rec', title: 'What the server stored',
        steps: [
          {
            say: 'This is the deployment as the server stored it. Press Next for the runs.',
            tabs: [{ layer: 'RECORDED', name: 'The deployment nightly-prod', c: 'raw', cols: ['field', 'value'], rows: [
              ['flow', 'nightly-orders'],
              ['entrypoint', DP.entrypoint],
              ['work pool', 'local (type process)'],
              ['schedule', 'cron ' + DP.cron + ', no time zone'],
              ['parameters', DP.parameters],
              ['paused', 'no']
            ] }],
            notes: ['The parameters are part of the deployment. They are stored once, when you deploy.', 'The entrypoint points to the file and the function that the worker will run.']
          },
          {
            say: 'These are the runs that exist before any worker starts. The scheduler made three. The manual run has its own parameter.',
            tabs: [{ layer: 'RECORDED', name: 'The runs before the worker', c: 'stg', cols: ['run', 'state', 'start', 'parameters'], rows: [
              ['planned by the scheduler (' + DP.planned + ')', 'Scheduled', DP.planned_at, DP.planned_params],
              ['created by hand', DP.manual_before, 'now', '{"day": "2026-03-03"}']
            ] }],
            notes: ['A planned run takes the parameters of the deployment. A run that you create by hand can override them with `--param`.', 'The pool status is ' + DP.pool_before + ': no worker has polled it.']
          }
        ]
      }),

      B.term({
        id: 'm5-term-run', t: 1, src: 'rec', title: 'A manual run, a worker and the states',
        say: 'The second half of the same run: a run is created by hand, the pool is checked, a worker starts once and the program reads the states. Press Next.',
        lines: function () {
          var l = G.plain(PDT[2] + '\n\n' + PDT[3] + '\n\n' + PDT[4] + '\n\n' + PDT[5], { d: 100 });
          return tint(l, /work pool status: NOT_READY/, 'warn');
        },
        after: 'Before the worker, the manual run was **' + DP.manual_before + '** and the pool was **' + DP.pool_before + '**. The worker started, took the run and stopped after one pass. The history of the run is `' + DP.history + '`, and its three tasks **Completed**. `Submitting` is a Pending state with its own name, which the worker sets as it starts the run (read in the source). The worker used `--run-once` so that the program could end. A production worker keeps polling.',
        afterKind: 'tip',
        doneSay: 'Nothing ran until the worker came. Then every state was written down.'
      }),

      B.order({
        id: 'm5-ord', t: 1, q: 'Put the states of the manual run in order.',
        items: ['Scheduled', 'Pending', 'Submitting', 'Running', 'Completed'],
        why: 'The recorded history is `' + DP.history + '`. The run waits as Scheduled until a worker polls the pool. Then it is Pending, the worker marks it Submitting as it starts the run, your code runs (Running) and the run ends Completed.'
      }),

      B.quiz({
        id: 'm5-q-pool', t: 1, src: 'rec',
        q: 'The deployment is active and not paused, and the server planned runs. The pool is `' + DP.pool_before + '` and the manual run is still `' + DP.manual_before + '`. What is missing?',
        opts: [
          { t: 'A **worker** that polls the pool', fb: '' },
          { t: 'A second deployment', fb: 'One deployment is enough. The run exists, and it waits in the pool.' },
          { t: 'A fix in the code of the flow', fb: 'The flow has not started, so its code has not run. A code error would show as a Failed run.' },
          { t: 'A restart of the server', fb: 'The server did its part: it stored the deployment, planned runs and created the manual run.' }
        ],
        ok: 0,
        why: 'The recorded run stayed ' + DP.manual_before + ' while the pool was ' + DP.pool_before + '. After one pass of a worker it went `' + DP.history + '`. The worker is the part that starts runs.'
      }),

      B.quiz({
        id: 'm5-q-day', t: 1, src: 'rec',
        q: 'The deployment was made with `parameters={\'day\': \'2026-03-02\'}`. Which day will the **' + DP.planned + '** runs that the scheduler planned load?',
        opts: [
          { t: '**2026-03-02** in all ' + DP.planned + ' runs', fb: '' },
          { t: 'Yesterday, worked out for each run', fb: 'Nothing in the flow works out a day. The flow takes `day` as a parameter, and the run supplies it.' },
          { t: 'The day of the manual run, 2026-03-03', fb: 'The manual run overrode the parameter for itself with `--param`. The planned runs did not change.' },
          { t: 'Each planned run loads the day after the one before', fb: 'The server copies the same parameters into each planned run. It does not count days.' }
        ],
        ok: 0,
        why: 'The recording read the parameters of the planned runs: **' + DP.planned_params + '**, for every one of the **' + DP.planned + '** runs. A fixed parameter is the same on every night.'
      }),

      B.bug({
        id: 'm5-bug-day', t: 1, q: 'This deployment runs every night, and every run loads the same day. Click the line that causes it.',
        file: 'deploy.py', lang: 'python',
        code: 'flow.from_source(\n    source=os.getcwd(),\n    entrypoint=\'pf_flows.py:nightly\',\n).deploy(\n    name=\'nightly-prod\',\n    work_pool_name=\'local\',\n    cron=\'0 2 * * *\',\n    parameters={\'day\': \'2026-03-02\'},\n)\n',
        bad: [8],
        hint: 'What does the server copy into every run that it plans?',
        why: 'Line 8 fixes the parameter `day` to one date. The server copies the parameters of the deployment into every run that it plans. The recording shows it: **' + DP.planned + '** planned runs, each with ' + DP.planned_params + '. The flow must work out the day itself.',
        fix: '# pf_flows.py: the flow works out its own day\nfrom datetime import timedelta\nfrom prefect.runtime import flow_run\n\n@flow(name=\'nightly-orders\')\ndef nightly(day=None):\n    if day is None:\n        day = (flow_run.scheduled_start_time.date()\n               - timedelta(days=1)).isoformat()\n    rows = fetch(day)\n    kept, dropped = clean(rows, day)\n    return load(kept, day)\n\n# deploy.py: no date in the deployment\nflow.from_source(\n    source=os.getcwd(),\n    entrypoint=\'pf_flows.py:nightly\',\n).deploy(\n    name=\'nightly-prod\',\n    work_pool_name=\'local\',\n    cron=\'0 2 * * *\',\n)\n',
        cheer: 'A date that is typed into a schedule is the same date every night.'
      }),

      B.cmp({
        id: 'm5-cmp-run', t: 2, src: 'docs', title: 'Running a job on a schedule: Dagster and Prefect',
        say: 'The same need in both tools: run the nightly job at 02:00 and keep a record. Press Next to read the rows. The Prefect column is the one that ran.',
        cols: ['Question', 'Dagster', 'Prefect'],
        hl: 2,
        rows: [
          ['Where does the schedule live?', 'In code, in the code location. The daemon evaluates it (the daemon did not run here)', 'In a deployment that the server stores (recorded)'],
          ['What starts a run?', 'The daemon asks a run launcher (documentation)', 'A worker that polls a work pool (recorded)'],
          ['What runs your code?', 'A process, a container or a pod, set by the run launcher (documentation)', 'A process for a process pool, as recorded. A container or a pod for other pools (documentation)'],
          ['What must stay alive?', 'The web server and the daemon (documentation)', 'The server and one worker for each work pool. The recorded worker made one pass'],
          ['What decides the day?', 'A partition key on the run (recorded in mission 2)', 'The parameters of the run. A deployment fixes them unless the flow works them out (recorded)']
        ],
        steps: [
          { upto: 2, say: 'Dagster keeps the schedule in your code, and Prefect keeps it in the deployment on the server. A change to a Dagster schedule is a code change. A change to a Prefect schedule is a change to the deployment on the server.' },
          { upto: 4, say: 'Both split the work in two: something decides that a run is due, and something else runs it. In Prefect those are the server and the worker. If the second one is gone, the first one keeps planning and nothing starts.' },
          { upto: 5, say: 'The last row is the one that caused the incident of this mission. A Dagster run of a daily partition knows its day from the partition key. A Prefect run knows its day only if the flow works it out or the parameters supply it.' }
        ]
      }),

      B.decide({
        id: 'm5-dec-worker', t: 2, src: 'docs', title: 'Decision: where does the worker run?',
        scenario: 'The nightly flow takes 12 minutes and runs once a day. Three engineers own it. They have a small VM budget, no Kubernetes cluster and the code in Git. Where do you run the worker?',
        opts: [
          { t: 'One worker for a process work pool on a small VM, started by the service manager of the machine', d: 'The smallest setup that works, and the shape of the recording: a process pool with a worker. The service manager restarts the worker when it dies.', lose: 'You own the VM: patches, disk and restarts. A dead worker means a pool that is not ready and runs that stay Scheduled, so watch the pool status.' },
          { t: 'A Docker work pool on the same VM', d: 'Each run gets its own packages, so two flows with different dependencies do not clash.', lose: 'You also own image builds and the Docker service. For one flow with one set of packages it adds work and no gain.' },
          { t: 'A Kubernetes work pool', d: 'Runs scale out and each one is isolated.', lose: 'You need a cluster and someone who knows it. Three engineers with one 12 minute job would spend more time on the cluster than on the flow.' },
          { t: 'A push work pool in Prefect Cloud, with no worker', d: 'Nothing to keep alive: Prefect submits the run to a cloud service for you.', lose: 'You need a Prefect Cloud account and a cloud service that can run the job, and your code must be packaged for it. That is more setup than one VM for a job this size.' }
        ],
        pick: 0,
        why: 'Start with the cheapest worker that you can keep alive, and watch it. Move to a Docker pool when flows need different packages, and to Kubernetes when many runs go at once or a platform team already runs a cluster. The pool types other than process did not run in this course.',
        when: 'If two flows need conflicting Python packages, give each its own Docker pool. If nobody can keep a VM alive, a push pool removes the worker (documentation).'
      }),

      B.incident({
        id: 'm5-inc-day', t: 2, src: 'rec', title: 'Incident: every night loads March 2', time: '09:10',
        alert: '**The table has March 2 only. Three nights have passed, every run in the list is Completed, and no new day has appeared.** The nightly deployment runs at 02:00 and the worker is alive.',
        clues: ['The deployment is active, not paused, with the cron `' + DP.cron + '` (recorded)', 'The scheduler planned **' + DP.planned + '** runs, all at ' + DP.planned_at + ' (recorded)', 'Every planned run carries the parameters **' + DP.planned_params + '** (recorded)', 'The flow takes `day` as a parameter and has no default (the file `pf_flows.py`)'],
        opts: [
          { t: 'Take the date out of the deployment, let the flow work out the day from its scheduled start time, and rerun the missing days', fb: '' },
          { t: 'Edit the parameters of the deployment every morning', fb: 'It works until the morning when someone forgets. The nightly run itself still has no way to pick its own day.' },
          { t: 'Add retries to the flow', fb: 'The runs are Completed. A retry only helps a run that fails, and this one does what it was told.' },
          { t: 'Restart the worker', fb: 'The worker is alive and runs what the server gives it. The server gives it March 2.' }
        ],
        best: 0,
        why: 'A deployment stores one set of parameters, and the server copies it into every run that it plans. The recording shows **' + DP.planned + '** planned runs with ' + DP.planned_params + '. The worker did its job, and the flow loaded March 2 each night. The fix moves the choice of the day into the flow: `day` defaults to `None`, and the flow works out the day from `prefect.runtime.flow_run.scheduled_start_time` (documentation; I ran it in a scratch flow, outside the recorded programs). Decide which time zone defines the day: a schedule with no time zone runs in UTC.',
        checks: [
          ['Open one planned run and read its parameters', 'This is the whole story. All the planned runs show the same date.'],
          ['Read the deployment', 'The parameters are stored once, when you deploy.'],
          ['Rerun the missing days', 'One run for each day, with `--param day=...`. The load replaces the day, so the reruns are safe.'],
          ['Change the flow', 'Give `day` the default `None` and work it out inside. A run name such as `nightly-{day}` would then read `nightly-None`, because the name is built before the body runs (checked in a scratch flow), so name the run another way.']
        ],
        tell: 'Every scheduled run carries the date that was typed into the deployment, March 2, so the table never got a new day. The runs are Completed because each one did the job it was given. I am rerunning the missing days by hand. Then I will remove the date from the deployment and make the flow work out the day from its own scheduled start time.',
        prevent: ['Never put a date in the **parameters** of a schedule', 'Read the **parameters of the planned runs** right after you deploy', 'Alert when the newest day in the table is **older than one day**']
      }),

      B.talk({
        id: 'm5-talk-docs', t: 3, src: 'docs', title: 'More about running Prefect: documentation',
        say: 'Four points that matter once a flow runs for real. None of them ran in the recordings, so all of it comes from documentation. Press Next for each.',
        items: [
          ['Work pool types', 'A `process` pool starts a process on the machine of the worker, which is what the recording did. A Docker pool starts a container, and a Kubernetes pool starts a job. A push pool runs on a cloud service and needs no worker.', 'Pick the pool type by where runs should start.', 'think'],
          ['Variables and secrets', 'A variable keeps a setting on the server. A secret keeps a credential. A flow reads them at run time, so the password of the partner API sits on the server and not in the repository.', 'Keep passwords out of the code.', 'think'],
          ['Automations', 'An automation reacts to an event: send a message when a run fails, or when a run is Late. It watches the same states that you read in the recordings.', 'Alert on the states.', 'happy'],
          ['Concurrency limits', 'A limit on how many runs or tasks go at the same time. One limit on the writes to the warehouse stops two nights from loading the same table at once.', 'Limit the writers.', 'cheer']
        ],
        cols: 2
      }),

      B.qa({
        id: 'qa-pf-deploy', t: 1, tag: 'Prefect', secs: 90,
        q: 'How does a Prefect flow run on a schedule?',
        pts: ['A deployment stores the flow, its parameters and its schedule', 'The server plans runs into a work pool', 'A worker polls the pool and starts a process', 'The process reports every state back'],
        short: 'A flow runs on a schedule through a **deployment**. `flow.from_source(...).deploy(...)` stores the entrypoint of the flow, its parameters and a cron schedule on the Prefect **server**. The server plans the next runs and puts them in a **work pool**, which is a queue. A **worker** polls the pool, takes a run that is due and starts a process for it, and the process reports every state back to the server. I ran all four parts. A local server, a pool of type `process`, the deployment `nightly-prod` with the cron `' + DP.cron + '`, and a worker. The scheduler planned **' + DP.planned + '** runs at ' + DP.planned_at + '. I started one run by hand with `--param day=2026-03-03`. It was Scheduled while the pool was `' + DP.pool_before + '`, and after the worker came it went `' + DP.history + '`. The code never runs on the server. It runs where the worker runs.',
        fu: [['What if the worker is down?', 'The runs stay Scheduled. In my recording the pool was ' + DP.pool_before + ' and the manual run waited until I started a worker.'], ['Where does the flow code come from?', 'From the source in the deployment: a folder, as in my recording, or a Git repository that the run pulls (documentation).']],
        trap: 'Saying that the server runs the flow. The server stores and plans, and a worker runs.',
        real: 'Describe how you deployed a scheduled job and how you knew that its worker was alive.'
      }),

      B.qa({
        id: 'qa-pf-pool', t: 1, tag: 'Prefect', secs: 90,
        q: 'What are a work pool and a worker in Prefect, and what happens when no worker runs?',
        pts: ['A work pool is a queue of runs of one type', 'A worker polls one pool and starts runs', 'No worker means the pool is not ready and runs wait', 'The type of the pool decides how a run starts'],
        short: 'A **work pool** is a queue of runs with one infrastructure type. A `process` pool starts a local process for each run. A Docker pool starts a container and a Kubernetes pool starts a job (documentation for those two). A **worker** is a long-running process that polls one pool, takes the runs that are due and starts them. In my recording the pool `local` was created with the status `' + DP.pool_status_created + '`, because nothing polled it. The manual run stayed **' + DP.manual_before + '** while the pool was `' + DP.pool_before + '`. After one pass of a worker, started with `--run-once`, the run completed. A real worker runs all the time, so when runs stay Scheduled, the first thing I check is the worker and the pool status.',
        fu: [['How many pools do you need?', 'One for each kind of infrastructure. A Docker pool and a process pool keep their settings apart (documentation).'], ['Can a pool have several workers?', 'Yes. They share the queue, which gives more runs at once and a spare when one dies (documentation).']],
        trap: 'Treating the pool as the thing that runs code. The pool is a queue, and the worker runs the code.',
        real: 'Tell about a time that scheduled runs did not start, and how you found the reason.'
      }),

      B.qa({
        id: 'qa-pf-fixed-day', t: 2, tag: 'Prefect', secs: 90,
        q: 'Your scheduled Prefect flow loads the same day every night. What went wrong, and how do you fix it?',
        pts: ['The deployment stored one fixed parameter', 'The server copied it into every planned run', 'Work out the day inside the flow', 'Rerun the missing days'],
        short: 'The deployment stores one set of **parameters**, and the server copies it into each planned run. In my recording I deployed with `parameters={\'day\': \'2026-03-02\'}`. The scheduler planned **' + DP.planned + '** runs at ' + DP.planned_at + ', and all of them carried `' + DP.planned_params + '`. Each night the worker would load March 2 again, the runs would be Completed and no new day would appear. I fix it in the flow. `day` gets the default `None`, and when it is `None` the flow works out the day from the scheduled start time of its own run, `prefect.runtime.flow_run.scheduled_start_time`, minus one day (documentation, and I ran it in a scratch flow). The deployment then carries no date. Then I rerun the missing days, one run for each day. The load replaces the day, so a rerun is safe. I also decide which time zone defines the day, because a schedule with no time zone runs in UTC.',
        fu: [['Why not use the clock?', 'A run that starts late, after midnight, would work out the wrong day from the clock. The scheduled start time does not move when the worker is late (documentation).'], ['How do you catch it earlier?', 'Read the parameters of the planned runs right after you deploy, and alert when the newest day in the table is older than one day.']],
        trap: 'Putting a date in the parameters of a schedule. The date is fixed when you deploy.',
        real: 'Tell about a scheduled job that kept loading old data, and how you noticed.'
      }),

      B.qa({
        id: 'qa-pf-where', t: 2, tag: 'Prefect', src: 'docs', secs: 90,
        q: 'Where would you run Prefect workers in production?',
        pts: ['A process pool on a VM is the smallest start', 'Docker or Kubernetes pools isolate dependencies', 'A push pool removes the worker', 'Whoever runs workers must watch them'],
        short: 'I start with the smallest setup that I can keep alive: one worker for a `process` work pool on a small VM, restarted by the service manager of the machine. My recording had the same shape, on one machine, with a single pass of the worker. I move to a Docker pool when flows need different Python packages. I move to a Kubernetes pool when many runs go at once or a platform team already runs a cluster. A push pool in Prefect Cloud removes the worker and costs a cloud account. Docker, Kubernetes, push pools and Cloud did not run here, so those parts are documentation. Whatever I pick, I watch the pool status, because a dead worker shows up as a pool that is not ready and runs that stay Scheduled.',
        fu: [['What does a worker need?', 'A network path to the server, and the same code and packages that the flow needs. A process pool uses the packages of the machine.'], ['Where do the secrets go?', 'On the server, as secrets or blocks, not in the deployment or the repository (documentation).']],
        trap: 'Choosing Kubernetes first because it sounds serious. The cheapest pool that works is the right start.',
        real: 'Tell how you decided where a scheduled job should run.'
      }),

      B.recap({
        id: 'm5-recap', n: 5, badge: 'Deployer', color: '#1D4ED8',
        pts: [
          'A **deployment** stores the flow, its parameters and its cron schedule on the server. The server plans runs into a **work pool**, and a **worker** starts them.',
          'With no worker the pool was **' + DP.pool_before + '** and the manual run stayed **' + DP.manual_before + '**. After one pass of a worker it went `' + DP.history + '`.',
          'Your code runs where the worker runs, not on the server.',
          'The deployment copied `' + DP.planned_params + '` into all **' + DP.planned + '** planned runs, so every night would load March 2. The flow must work out its own day.'
        ],
        lines: [
          'I can follow a run from a deployment to a worker and read its states.',
          'I can say why runs stay Scheduled when no worker polls.',
          'I can find a fixed parameter that makes every night load the same day.'
        ]
      })
    ]
  });
})();
