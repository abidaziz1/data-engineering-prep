/* Mission 4: lineage and metadata. lineage.py ran six SQL models in DuckDB, read them with sqlglot, walked the column edges with a recursive query, and wrote one run as an OpenLineage event. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var CTF = C('contract').fields;
  var LI = C('lineage'), F = C('feed'), LF = G.file('lineage.py'), EV = X('openlineage.event');
  var MOD = G.table('lineage.models'), EDG = G.table('lineage.edges'), COLS = G.table('lineage.columns'), IMP = G.table('lineage.impact'), REA = G.table('lineage.reach');
  var LRUN = X('lineage.run').split('\n');
  function runPart(from, to) {
    var a = -1, b = -1, i;
    for (i = 0; i < LRUN.length && a < 0; i++) if (from.test(LRUN[i])) a = i;
    for (i = a; i < LRUN.length; i++) if (to.test(LRUN[i])) b = i;
    if (a < 0 || b < 0) throw new Error('lineage.run has no lines from ' + from + ' to ' + to);
    return 'python lineage.py\n' + LRUN.slice(a, b + 1).join('\n');
  }
  var imp = function (col) { var r = G.row('lineage.impact', col); return { tables: r.tables_by_table_lineage, cols: r.columns_by_column_lineage, inTables: r.tables_with_those_columns }; };
  var AM = imp('amount_cents'), CU = imp('customer_id'), EM = imp('email'), CH = imp('channel');
  /* the notice of the recording has one line for each table that is downstream of amount_cents, and a line names the team that owns the table */
  var NOTICE = LI.notify.replace(/^[^:]*: /, '').split('; ').map(function (x) { return x.split(' (')[0]; });
  var NTEAMS = NOTICE.filter(function (t, i) { return NOTICE.indexOf(t) === i; }).length;
  G.expect(NOTICE.length === AM.inTables && NTEAMS === 4 && NOTICE.length === 5, 'the notice has one line for each of the 5 tables that hold a column fed by amount_cents, and the lines name 4 teams');
  var modelRows = function (m) { return G.row('lineage.models', m).rows; };
  var reads = function (m) { return EDG.rows.filter(function (e) { return e[0] === m; }).map(function (e) { return e[1]; }).join(', '); };
  var eventLines = EV.split('\n');
  G.expect(MOD.rows.length === 6 && LI.models === 6 && EDG.rows.length === 8 && LI.table_edges === 8 && COLS.rows.length === 30 && LI.column_edges === 30, 'six models, eight table edges and thirty column edges');
  G.expect(AM.tables === 5 && AM.cols === 7 && AM.inTables === 5 && CU.cols === 2 && CU.inTables === 2 && EM.cols === 0 && CH.cols === 0 && EM.tables === 5 && CH.tables === 5, 'amount_cents reaches 7 columns in 5 tables, customer_id 2 in 2, email and channel none, and a table-level tool says 5 tables every time');
  G.expect(LI.walk_same === true && LI.event_columns === 3 && LI.event_lines_full === 151 && /marketing-analytics/.test(LI.notify) && /finance-analytics/.test(LI.notify) && LI.roots.length === 2, 'the recursive query and the walk in Python agree, the event has 3 output columns with lineage, and the notice names the owners');
  G.expect(REA.rows.filter(function (r) { return r[0] === 'amount_cents'; }).length === 7 && REA.rows.filter(function (r) { return r[0] === 'amount_cents' && r[1] === 4; }).length === 2, 'amount_cents has 7 readers and two of them are 4 hops away');
  G.expect(eventLines.length > 40 && /"eventType": "COMPLETE"/.test(EV) && /"transformationType": "AGGREGATION"/.test(EV), 'the event says COMPLETE and has an aggregation');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Lineage and metadata', short: 'Lineage', blurb: 'Which column feeds which, who a change hits, and an event that says what ran', minutes: 36,
    focus: ['mart'],
    goals: [
      'Read **table-level** and **column-level** lineage, and say what each one tells you about a change.',
      'Build column lineage from SQL with **sqlglot**, and walk it with a recursive query.',
      'Name the **people and dashboards** that a change to `amount_cents` would hit.',
      'Read an **OpenLineage event**, and say what lineage cannot see.'
    ],
    say: 'Lineage answers one question: if this column changes, what breaks, and who do I tell? I ran six models on the Brewline feed, let sqlglot read them, and counted the columns that really depend on each column of the raw table. A tool that knows only tables gave a different answer.',
    scenes: [
      B.flow({
        id: 'm4-flow', t: 1, src: 'rec', title: 'Six models, nine tables, and who reads what', g: 'lineage', legend: true,
        steps: [
          { say: 'The raw feed becomes staging tables, a fact table, two reports and a customer table. Each arrow is a model that reads a table and writes another. Press Next.', focus: ['ro', 'rp', 'st', 'so', 'sp', 'lt', 'fo', 'ds', 'sc'], cap: 'Six models make a graph.' },
          { say: 'Step 1. Staging reads the raw tables. `stg_orders` keeps the **first copy** of each order and lowers the case of the status. `stg_payments` copies what the payment system says.', on: ['e1', 'e2'], focus: ['ro', 'rp', 'so', 'sp'], cap: 'Raw tables stay as they came.' },
          { say: 'Step 2. `fct_orders` joins an order to its payment, and `customer_ltv` adds up the orders of each customer. Both read `stg_orders`, and the fact reads `stg_payments` too.', on: ['e3', 'e4', 'e5'], focus: ['so', 'sp', 'fo', 'lt'], cap: 'Two models read the same table.' },
          { say: 'Step 3. `daily_sales` adds up the completed orders of each store and day from `fct_orders`.', on: ['e6'], focus: ['fo', 'ds'], cap: 'A report reads the fact.' },
          { say: 'Step 4. `store_scorecard` reads `daily_sales` and the `stores` table. It is the table behind the revenue dashboard. **' + LI.table_edges + '** table edges so far, and **' + LI.column_edges + '** column edges.', on: ['e7', 'e8'], focus: ['ds', 'st', 'sc'], tags: ['tg_edges'], cap: 'Tables, then columns.' },
          { say: 'Step 5. If `raw_orders.amount_cents` changes, it reaches **' + AM.cols + '** columns in **' + AM.inTables + '** tables, **4** hops away at the end. The path runs through the staging table, the fact, the daily report and the scorecard.', on: ['e1', 'e3', 'e5', 'e6', 'e7'], focus: ['ro', 'so', 'fo', 'lt', 'ds', 'sc'], tags: ['tg_seven', 'tg_five'], cap: 'A change follows the edges.' }
        ]
      }),

      B.cmp({
        id: 'm4-cmp-models', t: 1, src: 'rec', title: 'The six models, in the order that they ran',
        say: 'Each model is one SQL file. I ran them in order in DuckDB. Press Next to read what each one reads and how many rows it wrote.',
        cols: ['Model', 'Reads', 'Rows'],
        hl: 1,
        rows: MOD.rows.map(function (r) { return [r[0], reads(r[0]), n(r[1])]; }),
        steps: [
          { upto: 3, say: 'The first three clean and join. `stg_orders` has **' + n(modelRows('stg_orders')) + '** rows: one for each order, since **40** repeats were dropped. `fct_orders` keeps every order next to its payment.' },
          { upto: 6, say: 'The last three are the reports. `daily_sales` has **' + modelRows('daily_sales') + '** rows, `store_scorecard` **' + modelRows('store_scorecard') + '** (one for each store), and `customer_ltv` **' + modelRows('customer_ltv') + '** customers.' }
        ]
      }),

      B.code({
        id: 'm4-code-model', t: 1, src: 'rec', title: 'fct_orders.sql: one column from two parents', file: 'models/3_fct_orders.sql', lang: 'sql', code: G.file('models/3_fct_orders.sql'),
        steps: [
          { say: 'A model is a `SELECT` that writes a table. Lineage is what you get when you read **which columns** the `SELECT` uses. Press Next.', lines: null },
          { say: 'Most columns are **copied**: `order_id`, `store_id`, `order_date`, `status`, `amount_cents` come from `stg_orders`, and `paid_cents` from `stg_payments`. One parent each.', lines: G.span(G.file('models/3_fct_orders.sql'), /^SELECT /, /^LEFT JOIN /) },
          { say: '`unpaid_cents` is **computed** from two columns of two tables: `amount_cents` and `paid_cents`. It has **two parents**, so a change to either one reaches it. A tool that matches names would find neither.', lines: G.span(G.file('models/3_fct_orders.sql'), /^SELECT /) }
        ]
      }),

      B.code({
        id: 'm4-code-lineage', t: 1, src: 'rec', title: 'lineage.py: read the models, then walk the edges', file: 'lineage.py', lang: 'python', code: LF,
        steps: [
          { say: 'One Python file. It runs the models, asks sqlglot where each column comes from, stores the edges in a table, and walks them. Press Next.', lines: null },
          { say: 'The six SQL files run in order, and **sqlglot** parses each one. `.expression` is the `SELECT` inside `CREATE TABLE ... AS`.', lines: G.span(LF, /^models = \{\}/, /^print\('models: ran/) },
          { say: 'sqlglot needs the **columns of every table** to tell which table a column belongs to. `DESCRIBE` gives them.', lines: G.span(LF, /^columns = lambda/, /^schema = /) },
          { say: '**Table edges** come from the tables that a `SELECT` mentions. For each output column, `lineage()` returns a tree, and its **leaves** are columns of real tables. Each leaf is a column edge.', lines: G.span(LF, /^table_edges, col_edges = /, /print\('column: /) },
          { say: 'The edges go into a table, and a **recursive query** walks them: start at one column, join to every edge that leaves it, and count the hops. `min(depth)` keeps the shortest way to each column.', lines: G.span(LF, /^DOWN = /, /GROUP BY 1, 2 ORDER BY 3, 1, 2"""$/) },
          { say: 'The same walk in plain Python, `bfs`. The program **asserts** that the query and the walk agree, so a mistake in one of them cannot hide.', lines: G.span(LF, /^def bfs\(/, /^    return out$/) },
          { say: 'For four columns of `raw_orders`: how many columns does the walk reach, and how many tables would a tool that knows only tables warn about? The two numbers are printed side by side.', lines: G.span(LF, /^for col in \('amount_cents', 'customer_id'/, /print\('reach: /) },
          { say: 'A notice for a change: the tables that hold the reached columns, with the **team that owns each** and the **dashboard** that sits on it. The owners are written by hand, because sqlglot cannot know them.', lines: G.span(LF, /^OWNERS = /, /^print\('notify:/) }
        ],
        note: 'The code uses `sqlglot.lineage.lineage`, which needs the schema of the tables. A query with `SELECT *` and no schema gives a leaf called `*`, and the program drops those. A real build reads the schema from the warehouse.'
      }),

      B.term({
        id: 'm4-term-edges', t: 1, src: 'rec', title: 'sqlglot reads six models',
        say: 'I ran `lineage.py`. First the models ran in DuckDB, then sqlglot printed every table edge and every column edge. Press Next.',
        lines: function () { return G.plain(runPart(/^models:/, /^lineage: /)); },
        after: 'The models wrote **' + n(modelRows('stg_orders')) + '**, **' + n(modelRows('stg_payments')) + '**, **' + n(modelRows('fct_orders')) + '**, **' + modelRows('daily_sales') + '**, **' + modelRows('store_scorecard') + '** and **' + modelRows('customer_ltv') + '** rows. sqlglot found **' + LI.table_edges + '** table edges and **' + LI.column_edges + '** column edges. Look at `fct_orders.unpaid_cents`: it has **two** parents, `stg_orders.amount_cents` and `stg_payments.paid_cents`, and `store_scorecard.avg_order_cents` has two as well, because it is a sum divided by a sum.',
        afterKind: 'tip',
        doneSay: 'A column can have several parents.'
      }),

      B.widget({ id: 'm4-lab', kind: 'lineagelab', t: 1, src: 'rec', title: 'Lab: what a change to a column hits' }),

      B.term({
        id: 'm4-term-impact', t: 1, src: 'rec', title: 'Who is hit when raw_orders changes',
        say: 'The walk runs for four columns of `raw_orders` and for two outputs, and then writes a notice. Press Next.',
        lines: function () { return G.plain(runPart(/^impact: raw_orders\.amount_cents/, /^notify:/)); },
        after: 'A table-level view says **' + AM.tables + '** tables for **every** column. The column walk says **' + AM.cols + '** columns for `amount_cents`, **' + CU.cols + '** for `customer_id`, and **0** for `email` and `channel`. The two roots are the reverse walk: `store_scorecard.avg_order_cents` and `customer_ltv.lifetime_cents` both come from `raw_orders.amount_cents`. The notice has **' + NOTICE.length + '** lines for **' + NTEAMS + '** teams: marketing-analytics, analytics (twice), data-platform and finance-analytics, with the dashboard or the email behind them.',
        afterKind: 'tip',
        doneSay: 'The same graph answers both directions.'
      }),

      B.cmp({
        id: 'm4-cmp-levels', t: 1, src: 'rec', title: 'Table-level and column-level lineage, for four columns',
        say: 'The same six models, read two ways. Press Next to compare what each way says about four columns of `raw_orders`.',
        cols: ['Column', 'Table-level: tables to warn', 'Column-level: columns that read it', 'In how many tables'],
        hl: 2,
        rows: IMP.rows.map(function (r) { return [r[0].replace('raw_orders.', ''), String(r[1]), String(r[2]), String(r[3])]; }),
        steps: [
          { upto: 1, say: '`amount_cents` is read by **' + AM.cols + '** columns in **' + AM.inTables + '** tables. Both ways agree on the tables here, and only the column walk says **which column** and how many hops away.' },
          { upto: 2, say: '`customer_id` is read by **' + CU.cols + '** columns in **' + CU.inTables + '** tables. A table-level tool still warns **' + CU.tables + '**, and **' + (CU.tables - CU.inTables) + '** of those tables never read it.' },
          { upto: 4, say: '`email` and `channel` are read by **0** columns of these models. A table-level tool still warns **' + EM.tables + '** tables. This is the false alarm that makes people mute the alerts.' }
        ]
      }),

      B.bug({
        id: 'm4-bug-notify', t: 2, q: 'A job notifies the owners of every table downstream of a changed column. Click the line that sends too many notices.',
        file: 'notify_owners.py', lang: 'python',
        code: 'changed = ("raw_orders", "email")\nhit = table_reach(changed[0])\nfor t in sorted(hit):\n    notify(OWNERS[t])\n',
        bad: [2],
        hint: 'How many tables does table_reach return for a column that nobody reads?',
        why: '`table_reach` knows only tables, so it returns the same **' + EM.tables + '** tables for **every** column of `raw_orders`. For `email` the column walk finds **' + EM.cols + '** readers. The job pages **' + NTEAMS + '** teams for a change that touches nobody, and after the third false page, people stop reading the page.',
        fix: 'changed = ("raw_orders", "email")\nreached = column_walk(*changed)        # (table, column, hops)\nfor t in sorted({r[0] for r in reached}):\n    notify(OWNERS[t])\n',
        cheer: 'Page the people whose column changed.'
      }),

      B.quiz({
        id: 'm4-q1', t: 1,
        q: 'The lineage graph shows **no column** downstream of `raw_orders.email`. Is it safe to drop it?',
        opts: [
          { t: 'Not yet: a reader that queries the table directly does not appear in a graph built from the models', fb: '' },
          { t: 'Yes: the graph is complete', fb: 'The contract of mission 3 lists **marketing** as a reader of `email`, and none of the six models shows it.' },
          { t: 'Yes, if the table is old', fb: 'Age says nothing about who reads a column.' },
          { t: 'No, never drop a column', fb: 'Dropping is fine once you know the readers.' }
        ],
        ok: 0, why: 'Lineage is **as complete as the code that it read**. The six models read **' + EM.cols + '** columns that come from `email`, and the contract names a reader that is not among them. Check the **contract**, the **query log** and the owners before you drop a column.'
      }),

      B.quiz({
        id: 'm4-q2', t: 1,
        q: 'What does `fct_orders.unpaid_cents` come from?',
        opts: [
          { t: 'Two columns: `stg_orders.amount_cents` and `stg_payments.paid_cents`', fb: '' },
          { t: 'Only `stg_orders.amount_cents`', fb: 'The expression subtracts the payment, so `paid_cents` is a parent too.' },
          { t: 'The column with the same name in `raw_orders`', fb: 'There is no column called `unpaid_cents` upstream.' },
          { t: 'The whole table `stg_orders`', fb: 'That is table-level lineage. The column walk is more exact.' }
        ],
        ok: 0, why: 'The recording lists two edges for it: **`fct_orders.unpaid_cents <- stg_orders.amount_cents`** and **`fct_orders.unpaid_cents <- stg_payments.paid_cents`**. A change to **either** column reaches it.'
      }),

      B.quiz({
        id: 'm4-q3', t: 2,
        q: 'In the OpenLineage event, the column `revenue_cents` of `daily_sales` has `transformationType` **AGGREGATION**. What does it say?',
        opts: [
          { t: 'The column is computed by an aggregate, here a `sum`, of the input column `amount_cents`', fb: '' },
          { t: 'The column is a copy of `amount_cents`', fb: 'A copy is **IDENTITY**, as for `order_date` and `store_id`.' },
          { t: 'The job ran on a batch of rows', fb: 'The job type says BATCH. The transformation type is about one column.' },
          { t: 'The table was aggregated by the scheduler', fb: 'It describes the SQL of the job, not the scheduler.' }
        ],
        ok: 0, why: 'The event has **' + LI.event_columns + '** output columns with lineage. **IDENTITY** means copied and **AGGREGATION** means computed from many rows. `orders` has none, because it is `count(*)` and reads no column.'
      }),

      B.code({
        id: 'm4-code-event', t: 2, src: 'rec', title: 'An OpenLineage event: the job daily_sales finished', file: 'daily_sales.event.json', lang: 'json', code: EV,
        steps: [
          { say: 'This is one **event**: a job ran, and the event says what it read and wrote. The full event has **' + LI.event_lines_full + '** lines, and this one leaves out the empty fields and the schema facets. Press Next.', lines: null },
          { say: 'The **type** is `COMPLETE` and the time is when the run ended. Other types are `START`, `RUNNING`, `FAIL` and `ABORT`.', lines: G.span(EV, /"eventTime"/, /"eventType"/) },
          { say: 'What the job **read**: one dataset, `fct_orders`, in the namespace `duckdb://brewline`. A namespace says **which system** a name belongs to.', lines: G.span(EV, /^  "inputs"/, /^  \],$/) },
          { say: 'The **job**: a name and a namespace, and a type that says `BATCH` and `QUERY`. A scheduler gives this event a run id too.', lines: G.span(EV, /^  "job"/, /^  \},$/) },
          { say: 'What it **wrote**, with the `columnLineage` facet. `revenue_cents` comes from `amount_cents` of `fct_orders` and its type is `AGGREGATION`. Each output column lists the input columns that it came from.', lines: G.span(EV, /"revenue_cents"/, /"transformationType": "AGGREGATION"/) }
        ],
        note: 'The event was built with the OpenLineage Python client ' + M('openlineage') + ' and it never left this computer. In a real system the orchestrator or the engine sends it to a lineage backend over HTTP, and a tool such as Marquez stores it (docs).'
      }),

      B.cmp({
        id: 'm4-cmp-tools', t: 2, src: 'docs', title: 'Where lineage and metadata come from',
        say: 'There is more than one way to get a graph. Press Next to read four, with what each one sees and misses.',
        cols: ['Source', 'What it sees', 'What it misses'],
        hl: 1,
        rows: [
          ['Parsing SQL, as in this course', 'Every column of every model that you can read', 'A job that runs code that is not SQL, a reader that queries the raw table directly'],
          ['Events from the orchestrator or the engine (OpenLineage)', 'What actually ran, with a run id and a time', 'Anything that does not send an event, and column detail when the integration does not parse the SQL'],
          ['A catalog (DataHub, OpenMetadata, Unity Catalog, a commercial one)', 'Lineage from several sources, with owners, tags, search and descriptions', 'What its connectors do not cover, and a catalog that nobody keeps current'],
          ['The warehouse itself (an access history, a query log)', 'Which user and which query read which column', 'The meaning: it has no owner or description unless somebody adds one']
        ],
        steps: [
          { upto: 2, say: 'The first two are built **from code and from runs**. They are exact about what they see, and they see only what they were pointed at.' },
          { upto: 4, say: 'The last two are **platforms and logs**. They hold the readers that nobody declared, which is why a drop of a column should look at the **query log** too. I did not run any of the four products in this table.' }
        ]
      }),

      B.decide({
        id: 'm4-dec', t: 2, src: 'docs', title: 'Decision: how do you start with lineage in a team of eight engineers?',
        scenario: 'Brewline has about 60 models in dbt, one orchestrator, a warehouse, and three dashboards. People ask "who uses this column?" every week. There is no catalog, and no budget for one this quarter.',
        opts: [
          { t: 'Parse the SQL of the models in CI, publish the column edges, and add events from the orchestrator later', d: 'It costs a few days, it answers the weekly question, and the edges live in git next to the code.', lose: 'It sees only what is SQL in your repository. Readers outside it stay invisible.' },
          { t: 'Buy a catalog and connect everything', d: 'Search, owners and lineage in one place for everybody.', lose: 'A price, a rollout, and a catalog that nobody keeps current gives wrong answers with confidence.' },
          { t: 'Keep a diagram in the wiki', d: 'Nothing to build.', lose: 'The diagram is wrong after the next release, and nobody can run a query on it.' }
        ],
        pick: 0,
        why: 'The deciding fact is **how fast the answer goes stale**. Edges built from the code at every merge cannot go stale. In the recording the walk answered the question for four columns in one query, and the cost was one Python file. The choice itself is a design judgement from documentation.',
        when: 'When more than three teams need search, owners and descriptions as well as lineage, a catalog earns its price. Keep the parsed edges as its input.'
      }),

      B.incident({
        id: 'm4-inc', t: 1, src: 'rec', title: 'Incident: a clean-up dropped three unused columns, and the marketing email failed', time: '06:40',
        alert: '**The weekly marketing email did not go out: "column email not found" in `raw_orders`.** Yesterday a clean-up job dropped three columns that "nobody uses". It checked the lineage graph, which shows no column downstream of `email`.',
        clues: ['The lineage graph has **0** columns downstream of `email`', 'The contract lists marketing as a reader of `email`', 'The marketing job queries `raw_orders` directly'],
        opts: [
          { t: 'Restore the column, add the readers from the contract and the query log to the check, and agree a date with marketing', fb: '' },
          { t: 'Tell marketing to use `customer_ltv`', fb: '`customer_ltv` has no email. The job needs the address.' },
          { t: 'Trust the lineage less, and stop dropping columns', fb: 'Lineage is right about what it read. The mistake is to treat it as complete.' },
          { t: 'Add the columns back, and do nothing else', fb: 'The same clean-up will drop them again next quarter.' }
        ],
        best: 0,
        why: 'The recording shows both halves: **' + EM.cols + '** model columns read `email`, and the contract names a reader that the models do not show. Lineage built from the models is **exact about what it parsed** and says nothing about **a job that queries the raw table**.',
        checks: [
          ['Read the error', 'A column is gone from `raw_orders`.'],
          ['Read the lineage', 'No model column reads `email`.'],
          ['Read the contract and the query log', 'Marketing reads it, directly.'],
          ['Close the gap', 'Put every reader in the check, from the contract, the log and the graph.']
        ],
        tell: 'A clean-up dropped a column that the lineage graph showed as unused. The graph only knew the models, and the marketing job queries the raw table. I restored the column, and the clean-up now checks the contract and the query log as well as the graph, and posts the list of readers in the pull request.',
        prevent: ['A column is unused only when **the graph, the contract and the query log** agree', 'Put **readers** in the contract', 'Drop in two steps: **deprecate**, then remove after a date']
      }),

      B.qa({
        id: 'qa-lineage', t: 1, tag: 'Quality', secs: 60,
        q: 'What is data lineage, and why does a data engineer need it?',
        pts: ['Which data feeds which', 'Impact of a change', 'Root cause of a wrong number', 'Table level and column level'],
        short: '**Lineage** is the record of which data comes from which: tables, and better, **columns**. I need it for two questions. **Impact**: if `raw_orders.amount_cents` changes, what breaks? In my run the walk found **' + AM.cols + '** columns in **' + AM.inTables + '** tables, up to **4** hops away, and a notice with **' + NOTICE.length + '** lines for **' + NTEAMS + '** teams. **Root cause**: where does a wrong number come from? `store_scorecard.avg_order_cents` and `customer_ltv.lifetime_cents` both came from `raw_orders.amount_cents`, and the reverse walk said so in one query. I build it by **parsing the SQL** of the models, **' + LI.column_edges + '** column edges for six models, and I check it against the **contract and the query log**, because lineage only knows what it read.',
        fu: [['Table or column level?', 'Table level is cheap and often enough to find the owners. Column level is what you need to say what a change touches, and to avoid false alarms.'], ['Who keeps it current?', 'The pipeline. Edges that are rebuilt at every merge cannot go stale.']],
        trap: 'Describing a diagram and not the questions.',
        real: 'Describe a time when lineage or its lack decided how long a fix took.'
      }),

      B.qa({
        id: 'qa-impact', t: 1, tag: 'Quality', secs: 60,
        q: 'You must rename a column of a source table. How do you find out who is affected?',
        pts: ['Walk the column lineage', 'Check the contract consumers', 'Check the query log', 'Tell the owners, with a date'],
        short: 'Three sources, because each one misses something. The **column lineage** of the models says which columns depend on it: for `amount_cents` it found **' + AM.cols + '** columns in **' + AM.inTables + '** tables. The **contract** lists the consumers that declared themselves, and mine names finance and marketing. The **query log** of the warehouse shows who reads the table directly: the marketing job reads `email` from `raw_orders`, and no model shows that. Then I write the owners a notice with the **list of columns and a date**, and I do the change in two steps: add the new name, then remove the old one after the readers have moved.',
        fu: [['What if the log is not available?', 'Then you ask the owners and you keep the old column for a longer period.'], ['What about dashboards?', 'A BI tool has its own lineage of fields. Ask the tool, or search its API for the column name.']],
        trap: 'Trusting a graph that you did not check against the log.',
        real: 'Describe a change that you made to a shared table, and how you told people.'
      }),

      B.qa({
        id: 'qa-col-lineage', t: 2, tag: 'Quality', secs: 60,
        q: 'How would you build column-level lineage from SQL models?',
        pts: ['Parse each SELECT', 'Resolve columns with a schema', 'Store edges, walk with a recursive query', 'Handle SELECT * and non-SQL'],
        short: 'I **parse** each model with a SQL parser such as **sqlglot**, and for each output column I ask where it comes from. The parser needs the **schema** of every table to resolve a column to its table, so I read it from the warehouse. The leaves of the result are columns of real tables, and each leaf is an **edge**. In my run six models gave **' + LI.table_edges + '** table edges and **' + LI.column_edges + '** column edges. I store the edges in a table and walk them with a **recursive query**, and I check it against a walk in plain Python: both found the same columns. The hard parts are `SELECT *` with no schema, which leaves a leaf called `*`, and a job that is not SQL, which the parser cannot read.',
        fu: [['What about dbt?', 'dbt knows which model reads which model from `ref`, so table-level lineage is free. Column level needs a parser or a platform that has one (docs).'], ['How often?', 'At every merge, so the graph matches the code.']],
        trap: 'Matching columns by name.',
        real: 'Describe how you traced a column to its source.'
      }),

      B.qa({
        id: 'qa-metadata', t: 2, tag: 'Quality', secs: 45,
        q: 'What metadata do you keep about a dataset, besides lineage?',
        pts: ['Owner and description', 'Freshness and volume', 'Sensitivity', 'Consumers and contract version'],
        short: 'The things that a person asks at three in the morning. The **owner**, a team that can be paged. A one-line **description** and the **grain**. **Freshness** and **volume**: when it was last loaded and its normal size, which mission 2 measured. The **sensitivity** of each column, for example `pii: true` on `email`. The **consumers** and the **version** of the contract. I keep what a tool can check in the contract file, in git, and I let a catalog read it from there. In my run the contract had all of these for the orders feed, with **' + CTF + '** fields and a few lines of header.',
        fu: [['Where do you store it?', 'In files next to the code, and a catalog that reads them. A catalog that people type into goes stale.'], ['Who writes the descriptions?', 'The producer, in the pull request that adds the column.']],
        trap: 'A catalog with 90% empty descriptions.',
        real: 'Describe how people found out what a table meant.'
      }),

      B.qa({
        id: 'qa-openlineage', t: 3, tag: 'Quality', secs: 60,
        q: 'What is OpenLineage?',
        pts: ['An open standard for lineage events', 'Jobs, runs and datasets', 'Facets, such as column lineage', 'A backend collects them'],
        short: '**OpenLineage** is an open standard for events that say **a job ran and what it read and wrote**. An event has a type (`START`, `COMPLETE`, `FAIL`), a **run** with an id, a **job** with a namespace and a name, and lists of **input** and **output datasets**. Extra detail goes into **facets**, for example the schema of a dataset and its **column lineage**. In my run I built one event for the job `daily_sales` with the Python client: one input, one output and **' + LI.event_columns + '** output columns with lineage, of types `IDENTITY` and `AGGREGATION`. Orchestrators and engines can send such events to a backend, and the backend draws the graph (docs). It describes what **ran**, which is different from what a parser reads in the code.',
        fu: [['OpenLineage or a parser?', 'Both. Events say what ran. A parser says what the code reads, even before it runs.'], ['Did you run a backend?', 'No. The event never left my machine, and I did not run Marquez or any catalog.']],
        trap: 'Saying it is a tool and not a format.',
        real: 'Describe a lineage tool that you used and what it could not see.'
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Lineage Reader', color: '#14B8A6',
        pts: [
          '**Lineage** says which data feeds which. Six models gave **' + LI.table_edges + '** table edges and **' + LI.column_edges + '** column edges.',
          'A change to `amount_cents` reaches **' + AM.cols + '** columns in **' + AM.inTables + '** tables. A table-level tool says **' + AM.tables + '** tables for every column, even for `email`, which no model column reads.',
          'A **recursive query** walks the edges in both directions, and a walk in Python agreed with it.',
          'Lineage is **exact about what it read**. A job that queries the raw table does not show up, so check the **contract and the query log** before you drop a column.',
          'An **OpenLineage event** says a job ran, and what it read and wrote, with the columns and how each was made.'
        ],
        lines: [
          'I answer "who is hit?" with a query, not with a guess.',
          'I name the people and the dashboards as well as the tables.',
          'I know what a lineage graph cannot see.'
        ]
      })
    ]
  });
})();
