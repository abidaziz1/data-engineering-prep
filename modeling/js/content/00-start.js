/* Mission 0: pick a path, see the whole picture, and learn what the tags mean. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var C = G.counts, n = G.n;
  var ST = C('star');

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 6,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.flow({
        id: 'm0-map', t: 1, src: 'rec', title: 'Source tables and a star', g: 'model', legend: true,
        steps: [
          { say: 'Brewline sells coffee in 12 stores, and its app keeps the sales in tables that were built for the app. A data model is the shape that you give the same data so that people can ask questions of it. This picture is the whole course. Press Next.', focus: ['src', 'fct', 'dd', 'ds', 'dp', 'dc', 'rep'], cap: 'Source tables, a model, a report.' },
          { say: 'Step 1. You choose the **grain**: one row of the fact table is one **order line**. In the recording it has **' + n(ST.fact_rows) + '** rows, one for each line of the orders. Mission 1 builds it.', on: ['e1'], focus: ['src', 'fct'], tags: ['tg_grain'], cap: 'One sentence says what a row is.' },
          { say: 'Step 2. The fact keeps **a key for each dimension**, and the dimensions keep the words: **' + ST.dim_date + '** days, **' + ST.dim_store + '** stores, **' + ST.dim_product + '** products and **' + ST.dim_customer + '** customers (one of them is a stand-in for guest checkout).', on: ['e2', 'e3', 'e4', 'e5'], focus: ['fct', 'dd', 'ds', 'dp', 'dc'], tags: ['tg_keys'], cap: 'Numbers in the middle, words around it.' },
          { say: 'Step 3. A report joins the fact to the dimensions it needs, and **adds up** the measures. Missions 2 to 5 are about what goes wrong here.', on: ['e6'], focus: ['dp', 'rep'], tags: ['tg_add'], cap: 'Join, then add up.' }
        ]
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'Modeling questions start simple and get hard quickly. Press Next to read what is expected at each level.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Grain', 'Say what one row of a table means.', 'Choose the grain first, and say what it allows and what it forbids.'],
          ['Facts and dimensions', 'Tell a measure from a description, and read a star.', 'Say which measures add up, which never do, and where each one belongs.'],
          ['Joins', 'Join a fact to a dimension.', 'Spot a fan-out, a chasm and a many-to-many join, and fix each one without guessing.'],
          ['History', 'Know that a customer can change.', 'Build a type 2 dimension, join it by date, and keep its keys stable.'],
          ['Time', 'Know that data can arrive late.', 'Choose between a transaction, a periodic and an accumulating fact, and handle late data and time zones.'],
          ['Tests', 'Check a row count.', 'Write tests that return bad rows, and reconcile to the source.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are what a modeling interview starts with. A junior does them well. A senior does them and says what each choice costs.' },
          { upto: 6, say: 'History, time and tests are where seniors spend their days. They carry most of the senior questions.' }
        ]
      }),

      B.talk({
        id: 'm0-how', t: 1, src: 'rec', title: 'How this course works',
        say: 'Five quick things before we start. Press Next for each.',
        items: [
          ['SEE, TRY, SAY', 'Every mission watches something work (**SEE**), makes you practise it (**TRY**), then asks the interview question out loud (**SAY**). Orange blocks in a diagram are data moving.', 'Watch first, practise second, say it third.'],
          ['Junior, Senior, Extra', 'A small tag on a screen tells you who it is for. No tag means everybody. **Senior** and **Extra** screens appear only on the wider paths.', 'The tag tells you whether a screen is on your path.'],
          ['Two kinds of screen', 'A **Recorded** tag means that I ran it and wrote down what it printed. A **From documentation** tag means that I read it and did not run it.', 'Recorded means run. From documentation means read.'],
          ['What ran', 'Real **DuckDB ' + M('duckdb') + '**, in **Python ' + M('python') + '**. The SQL and the programs on the screens ran as they are. Nothing is timed.', 'The setup is on the next screen.'],
          ['The data', 'Brewline: **12** stores in three regions, **12** products, **200** customers, **2,000** orders and **' + n(C('grain').lines) + '** order lines, built from fixed rules with no random numbers. The data ends on 31 March.', 'Small enough to read, large enough to break.']
        ],
        cols: 1
      }),

      B.cmp({
        id: 'm0-ran', t: 2, src: 'rec', title: 'What I ran, and what I did not',
        say: 'This is the exact setup behind every recorded screen. Press Next to read it.',
        cols: ['Part', 'What it was', 'Status'],
        hl: 1,
        rows: [
          ['The database', 'DuckDB ' + M('duckdb') + ', inside a Python program, with no server', 'Run'],
          ['The data', '2,000 orders, 12 stores and 200 customers, built from fixed rules', 'Run'],
          ['The SQL', 'Standard SQL with a few DuckDB parts: `ASOF JOIN`, `MERGE`, `FILTER`', 'Run'],
          ['Snowflake, BigQuery, Redshift', 'The ideas are the same, and the syntax and the keys differ in small ways', 'Not run'],
          ['dbt, a lakehouse table format, a real warehouse load', 'They need more than one process, or an account', 'Not run']
        ],
        steps: [
          { upto: 3, say: 'The first three rows ran. They are everything you need to see a grain, a join that lies, a type 2 dimension and a test behave.' },
          { upto: 5, say: 'The last two rows did not run. What I say about them comes from documentation, and the README lists what to check again on your own warehouse.' }
        ]
      })
    ]
  });
})();
