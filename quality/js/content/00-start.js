/* Mission 0: pick a path, see the whole picture, and learn what the tags mean. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var C = G.counts, X = G.text, n = G.n;
  var F = C('feed'), GA = C('gate'), CT = C('contract'), LI = C('lineage');
  G.expect(F.rows === 2018 && F.distinct === 1978 && F.defects === 283 && F.kinds === 13 && F.days === 89 && F.lost_orders === 22 && F.clean === F.distinct - F.defects, 'the feed has 2,018 rows for 1,978 orders, 283 planted defects of 13 kinds, and a lost day with 22 orders');
  G.expect(GA.published === 1926 && GA.quarantined === 92 && GA.staged === 2018 && LI.column_edges === 30, 'the gate publishes 1,926 rows and quarantines 92, and the models have 30 column edges');

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 6,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.flow({
        id: 'm0-map', t: 1, src: 'rec', title: 'A feed, a gate and four promises', g: 'map', legend: true,
        steps: [
          { say: 'Brewline sells coffee in 12 stores, in an app and on a website. Orders and payments reach the warehouse as feeds, and a feed that nobody checks is wrong somewhere. This picture is the whole course. Press Next.', focus: ['src', 'raw', 'gate', 'pub', 'qua', 'prv', 'ctr', 'lin'], cap: 'A feed, a gate, and what surrounds it.' },
          { say: 'Step 1. The feed arrives as **raw_orders**: **' + n(F.rows) + '** rows with **' + F.defects + '** defects of **' + F.kinds + '** kinds that I put in on purpose, so that every check can be scored. Mission 1 finds them.', on: ['e1'], focus: ['src', 'raw'], tags: ['tg_defects'], cap: 'Know the bad data before you write a rule.' },
          { say: 'Step 2. A **gate** runs **nine rules**. It sends **' + GA.quarantined + '** rows to a quarantine table and publishes **' + n(GA.published) + '**, and a breaker stops the publish when too much is quarantined. Mission 2.', on: ['e2', 'e3', 'e4'], focus: ['raw', 'gate', 'pub', 'qua'], tags: ['tg_split'], cap: 'Checks that stop bad rows, and report them.' },
          { say: 'Step 3. A **contract** is a promise from the team that owns the feed: fields, types, units and a version. A change that breaks a reader needs a new major version. Mission 3.', on: ['e5'], focus: ['ctr', 'src'], tags: ['tg_contract'], cap: 'The producer promises, and a check holds it to that.' },
          { say: 'Step 4. **Lineage** says which column feeds which. A change to `amount_cents` reaches **7** columns, and the lineage names each one. Mission 4.', on: ['e6'], focus: ['lin', 'gate'], tags: ['tg_cols'], cap: 'Know who a change hits before you make it.' },
          { say: 'Step 5. **Privacy** decides who sees which value: tokens, masks, groups of at least 8 people and erasure in every copy. Mission 5.', on: ['e7'], focus: ['pub', 'prv'], tags: ['tg_k'], cap: 'Share the data without sharing the person.' }
        ]
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'Quality questions start simple and turn into questions about decisions. Press Next to read what is expected at each level.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Dimensions', 'Name the six dimensions and give an example of each.', 'Say which dimension a check covers, and which defects it cannot see.'],
          ['Checks', 'Write a query that returns the bad rows.', 'Choose the severity of a rule, and measure what a rule catches.'],
          ['Pipelines', 'Keep rejected rows in a table, with the reason.', 'Add a breaker, volume, freshness and drift checks, and make a rerun safe.'],
          ['Contracts', 'Know that a schema change can break a reader.', 'Write a contract with a version, and tell a safe change from a breaking one.'],
          ['Lineage', 'Read a lineage graph.', 'Trace a column to its sources, and name who a change hits.'],
          ['Privacy', 'Spot a column with personal data, and mask it.', 'Tokenize with a key, group to a k, and erase a person from every copy.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are what a quality interview starts with. A junior does them well. A senior does them and says what each check cannot see.' },
          { upto: 6, say: 'Contracts, lineage and privacy are where seniors spend their days. They carry most of the senior questions.' }
        ]
      }),

      B.talk({
        id: 'm0-how', t: 1, src: 'rec', title: 'How this course works',
        say: 'Five quick things before we start. Press Next for each.',
        items: [
          ['SEE, TRY, SAY', 'Every mission watches something work (**SEE**), makes you practise it (**TRY**), then asks the interview question out loud (**SAY**). Orange blocks in a diagram are data moving.', 'Watch first, practise second, say it third.'],
          ['Junior, Senior, Extra', 'A small tag on a screen tells you who it is for. No tag means everybody. **Senior** and **Extra** screens appear only on the wider paths.', 'The tag tells you whether a screen is on your path.'],
          ['Two kinds of screen', 'A **Recorded** tag means that I ran it and wrote down what it printed. A **From documentation** tag means that I read it and did not run it.', 'Recorded means run. From documentation means read.'],
          ['What ran', 'Real **DuckDB ' + M('duckdb') + '** in **Python ' + M('python') + '**, with **jsonschema ' + M('jsonschema') + '**, **sqlglot ' + M('sqlglot') + '** and the **OpenLineage client ' + M('openlineage') + '**. The checks on the screens ran as they are. Nothing is timed.', 'The setup is on the last screen of this mission.'],
          ['The data', 'Brewline: **12** stores, a feed of **' + n(F.rows) + '** rows for **' + n(F.distinct) + '** orders in **' + F.days + '** days, **' + n(F.payments) + '** payments, and **' + F.defects + '** orders with a planted defect of **' + F.kinds + '** kinds. It is built from fixed rules with no random numbers.', 'Small enough to read, and every defect is known.']
        ],
        cols: 1
      }),

      B.term({
        id: 'm0-feed', t: 1, src: 'rec', title: 'The feed that I broke on purpose',
        say: 'I ran `brewfeed.py`. It builds the Brewline feed in DuckDB, plants defects of 13 kinds, and keeps a **truth table** that says which rows it broke and how. Press Next to read the output.',
        lines: function () { return G.plain(X('feed.run')); },
        after: 'The feed has **' + n(F.rows) + '** rows and **' + n(F.distinct) + '** distinct order ids, so **40** rows are repeats. **' + F.defects + '** orders carry a defect, so **' + n(F.clean) + '** of the **' + n(F.distinct) + '** are clean. The feed never delivered **14 February**: **' + F.lost_orders + '** orders are missing, and a rule that reads rows cannot see a row that is not there. The truth table is why every check in this course can say how many defects it found, and how many it missed.',
        afterKind: 'tip',
        doneSay: 'A check that you cannot score is a check that you cannot trust.'
      }),

      B.cmp({
        id: 'm0-ran', t: 2, src: 'rec', title: 'What I ran, and what I did not',
        say: 'This is the exact setup behind every recorded screen. Press Next to read it.',
        cols: ['Part', 'What it was', 'Status'],
        hl: 1,
        rows: [
          ['The database', 'DuckDB ' + M('duckdb') + ', inside a Python program, with no server', 'Run'],
          ['The checks', 'SQL that returns the bad rows, a z-score, a population stability index and a mutation test', 'Run'],
          ['The contract', 'A YAML file, a JSON Schema built from it and checked with jsonschema ' + M('jsonschema') + ', and a diff of two versions', 'Run'],
          ['Lineage', 'sqlglot ' + M('sqlglot') + ' read six models, and the OpenLineage client ' + M('openlineage') + ' built an event', 'Run'],
          ['Great Expectations, Soda, dbt tests', 'The same ideas in another syntax', 'Not run'],
          ['A catalog, a schema registry, Monte Carlo, masking policies of a warehouse', 'They need a service or an account', 'Not run']
        ],
        steps: [
          { upto: 4, say: 'The first four rows ran. They are everything that you need to see a defect found and missed, a gate that stops, a contract that fails a pull request, and a column traced to its readers.' },
          { upto: 6, say: 'The last two rows did not run. What I say about them comes from documentation, and the README lists what to check again on your own platform.' }
        ]
      })
    ]
  });
})();
