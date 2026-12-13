/* Mission 6: boss round. Two drills that mix the missions, a decision, a coding round that ran in DuckDB, a mock interview and a one-page review. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var F = C('feed'), P = C('profile'), K = C('gate'), CT = C('contract'), LI = C('lineage'), PV = C('privacy'), CH = C('challenge');
  var CHF = G.file('challenge.py'), CONTROLS = G.table('challenge.controls'), CHECKS = G.table('challenge.checks');
  var SOL = G.lines(CHF, G.at(CHF, /^# ---- the solution/) + 1, G.at(CHF, /^# ---- end of the solution/) - 1);
  var WEB = G.row('gate.drift_channels', 'web'), APP = G.row('gate.drift_channels', 'app'), STORE = G.row('gate.drift_channels', 'store');
  var POL = G.table('gate.policy'), FR = G.table('profile.freshness'), CHG = G.table('contract.changes').rows, VER = G.table('contract.versions').rows, CATCH = G.table('contract.catches').rows;
  var pol = function (sev, stop) { var r = POL.rows.filter(function (x) { return x[0] === sev && x[1] === stop + '%'; })[0]; if (!r) throw new Error('no policy row ' + sev + ' ' + stop); return { q: r[2], share: r[3], decision: r[4], published: r[5], flagged: r[6], defective: r[7] }; };
  var W5 = pol('warn', 5), E5 = pol('error', 5), E10 = pol('error', 10);
  var weak = G.row('gate.mutation_score', 'amount_positive_weak');
  var imp = G.row('lineage.impact', 'customer_id'), AM = G.row('lineage.impact', 'amount_cents'), EM = G.row('lineage.impact', 'email');
  var PIIN = G.table('privacy.pii').rows.filter(function (r) { return r[0] === 'support_notes.note'; })[0];
  var KT = G.table('privacy.k').rows;
  var cnt = function (v) { return CHG.filter(function (r) { return r[1] === v; }).length; };
  var seen = CATCH.filter(function (r) { return r[2] > 0; }), blind = CATCH.filter(function (r) { return r[2] === 0; });
  var blindOrders = blind.reduce(function (a, r) { return a + r[1]; }, 0);
  var hops = G.table('lineage.reach').rows.filter(function (r) { return r[0] === 'amount_cents'; }).reduce(function (a, r) { return Math.max(a, r[1]); }, 0);
  function lag(x) { return String(Math.round(Number(x) * 10) / 10); }

  var HITS = [], QIDS = [];
  CH.results.replace(/\('(\w+)', '(\w+)', (\d+)\)/g, function (m, a, b, c) { HITS.push({ name: a, sev: b, n: +c }); return m; });
  CH.quarantine.replace(/\((\d+), '([\w,]+)'\)/g, function (m, id, why) { QIDS.push({ id: +id, why: why }); return m; });

  G.expect(WEB.psi > 7 && WEB.mean_before > 1000 && WEB.mean_now < 20 && WEB.orders_now === F.truth.unit_change && APP.psi < 0.25 && STORE.psi < 0.10, 'the web channel drifted by a factor of about 100, and the other two channels did not');
  G.expect(CT.units_schema_only === 0 && CT.units_contract === 1 && CT.invalid === 110 && CT.injected_total === F.defects && seen.length === 7 && blind.length === 6 && blindOrders === 173 && CT.seen_total + blindOrders === F.defects, 'the schema sees 7 kinds and 110 orders, is blind to 6 kinds and 173 orders, and a change of unit only the contract sees');
  G.expect(CHG.length === 13 && cnt('safe') === 5 && cnt('warn') === 1 && cnt('breaking') === 7 && VER.length === 3 && VER[1][2] === '2.0.0' && VER[0][2] === '1.3.0', 'thirteen changes: five safe, one warning, seven breaking, and three versions');
  G.expect(K.no_gate_published === 2018 && K.no_gate_defective === 283 && W5.published === 1926 && W5.defective === 143 && E10.published === 1841 && E10.defective === 58 && E5.q === 177 && E5.decision === 'STOP' && E10.decision === 'PUBLISH', 'the policy grid: no gate 283 defective, a warning 143, an error at 10% 58');
  G.expect(PV.erase_pii === 1 && PV.erase_orders === 10 && PV.erase_notes === 2 && PV.erase_final === 'nothing found' && imp.columns_by_column_lineage === 2 && imp.tables_with_those_columns === 2 && PV.erase_before.customer_ltv === 1 && PV.erase_after.customer_ltv === 1 && PV.erase_after.support_notes === 1, 'the erasure leaves 2 places after the deletes, and the lineage of customer_id lists the derived copy');
  G.expect(AM.columns_by_column_lineage === 7 && AM.tables_with_those_columns === 5 && AM.tables_by_table_lineage === 5 && EM.columns_by_column_lineage === 0 && hops === 4 && LI.table_edges === 8 && LI.column_edges === 30 && LI.models === 6, 'lineage: 7 columns in 5 tables for amount_cents, 0 for email, 4 hops');
  G.expect(CH.rows === 40 && CH.quarantined === 5 && CH.hits === 6 && HITS.length === 3 && HITS[0].n === 4 && HITS[1].n === 2 && HITS[2].n === 2 && HITS[2].sev === 'warn' && QIDS.length === 5 && QIDS[4].id === 15 && QIDS[4].why === 'amount_positive,status_known', 'the checker data: 40 rows, 5 quarantined, 6 error hits, row 15 fails two rules');
  G.expect(CHECKS.rows.length === 7 && CHECKS.rows.every(function (r) { return r[1] === 'pass'; }) && CONTROLS.rows.length === 4 && CONTROLS.rows.every(function (r) { return /^FAIL/.test(r[1]); }) && /35 in ok, 3 in quarantine, 2 rows missing/.test(CONTROLS.rows[0][1]) && /35 in ok, 6 in quarantine/.test(CONTROLS.rows[1][1]), 'the checker passes the solution and fails the four broken ones');
  G.expect(weak.caught === 1 && weak.of === 3 && K.mutation_rows === 516 && FR.rows[1][1] === 29 && FR.rows[1][2] === 24 && KT.length === 4 && KT[1][1] === 25 && PV.k_left === 174 && PV.retention_before === 59 && PV.retention_after === 45, 'the numbers of the review page');

  var QA = [['qa-dims', 1], ['qa-profile', 1], ['qa-gate', 1], ['qa-severity', 1], ['qa-quarantine', 1], ['qa-contract', 1], ['qa-breaking', 1], ['qa-lineage', 1], ['qa-pii', 1], ['qa-erasure', 1],
    ['qa-valid-accurate', 2], ['qa-breaker', 2], ['qa-drift', 2], ['qa-schema-limits', 2], ['qa-col-lineage', 2], ['qa-kanon', 2],
    ['qa-test-checks', 3], ['qa-contract-owner', 3]];

  LAB.addChapter({
    id: 'm6', n: 6, title: 'Boss round', short: 'Boss round', blurb: 'Two drills, a decision, a coding round, a mock interview and a one-page review', minutes: 40,
    focus: ['src', 'stg', 'ing', 'mart', 'mon'],
    goals: [
      'Solve **drills** in which a check stays green while the numbers are wrong.',
      'Write a **gate** in a coding round, and see it pass a checker that also failed four broken solutions.',
      'Answer a **mock interview round** with a timer, and grade yourself honestly.',
      'Keep a **one-page review** of the rules and the recorded numbers.'
    ],
    say: 'This is the last mission. Two drills in which every check passes and the numbers are still wrong, one decision about what to build first, a coding round, and then the interview questions with no notes. Grade yourself honestly. An honest grade is the only one worth reading.',
    scenes: [
      B.incident({
        id: 'm6-drill1', t: 1, src: 'rec', title: 'Drill 1: the web revenue fell by 99%, and every check is green', time: '08:40',
        alert: '**The weekly marketing email shows the web revenue down by about 99%. The gate published the whole feed, the schema check passed, and the amount check passed.** The orders team says it changed nothing in the model.',
        clues: ['Every amount is above 0 and a whole number, so the range and type checks pass', 'Only the web channel moved', 'The payment system, a second source, disagrees with the orders'],
        opts: [
          { t: 'Compare each channel with its own past, hold the flagged rows out of the email, tell the orders team with the numbers, and write the unit into the contract', fb: '' },
          { t: 'Set the minimum amount to 100 cents', fb: 'A floor is a guess about the data. It also rejects small real orders, and it passes the next unit change, for example one in thousands. The channel compared with its own past finds the change itself.' },
          { t: 'Multiply every web amount by 100 in the gate', fb: 'The amounts before the change were right, and they would become 100 times too high. On the day the producer fixes the unit, the gate breaks the good rows.' },
          { t: 'Wait until the orders team finds the cause', fb: 'Nothing stops the next email. Hold the rows out and tell the team now, then wait for the fix.' }
        ],
        best: 0,
        why: 'Three missions at once. **Mission 1**: every amount of the **' + WEB.orders_now + '** web orders in the window was above 0 and a whole number, so no check of one record failed. **Mission 2**: the mean amount of the web channel went from **' + n(WEB.mean_before) + '** to **' + n(WEB.mean_now) + '** cents, a PSI of **' + WEB.psi + '** against **' + APP.psi + '** for the app and **' + STORE.psi + '** for the stores. The rule `amount_matches_payment` flagged the rows, but it is a **warning**, so all **' + F.truth.unit_change + '** reached the published table. **Mission 3**: a diff of the schema alone found **' + CT.units_schema_only + '** changes when the unit moved, and a diff of the contract found **' + CT.units_contract + '**, a breaking one.',
        checks: [
          ['Compare the channels', 'Only the web channel moved: its mean amount fell from ' + n(WEB.mean_before) + ' to ' + n(WEB.mean_now) + ' cents.'],
          ['Compare with a second system', 'The rule against the payments disagreed on ' + G.row('gate.rules', 'amount_matches_payment').failing + ' rows.'],
          ['Find out who reads the flag', 'The rows were flagged and published, and the email did not read the flag.'],
          ['Fix it at the source', 'The unit goes into the contract, and a change of unit needs a new major version.']
        ],
        tell: 'The weekly email read web amounts that were about 100 times too small after a change of unit at the source, cents became dollars. Every row check passed, because each amount was above 0 and a whole number. The drift check on the web channel found it with a PSI of ' + WEB.psi + ', and the comparison with the payments flagged the rows, but that rule is a warning and the email did not read the flag. I held the rows out of the email, told the orders team with the numbers, and wrote the unit into the contract, so the next change of unit needs a new major version.',
        prevent: ['A **drift check by channel**, each with its own baseline', 'The **unit** and the **grain** in the contract, and a diff that calls a change of unit breaking', 'A reader that cannot handle a flag should read **only rows without one**']
      }),

      B.incident({
        id: 'm6-drill2', t: 2, src: 'rec', title: 'Drill 2: the delete ran, and the customer is still in the monthly deck', time: '16:10',
        alert: '**Customer 17 asked to be erased. Support deleted the customer row, made the ' + PV.erase_orders + ' orders anonymous and deleted the ' + PV.erase_notes + ' notes with the customer id. Every statement ended without an error, and the privacy team still finds the customer in two places.**',
        clues: ['No error says that the statements ran, not that the person is gone', 'One table is derived from the orders and was built before the delete', 'One note names the email in free text and has no customer id'],
        opts: [
          { t: 'List every copy with the lineage of `customer_id` and a search by value, scrub the note, rebuild the derived table, and search again until nothing is found', fb: '' },
          { t: 'Hide the customer in the deck and tell the person it is done', fb: 'The deck is a view of the data. The copy stays in the table, and the next report shows it again.' },
          { t: 'Run the same delete again', fb: 'The same statements find the same rows, and those are gone. The two places were never in them.' },
          { t: 'Wait for the next retention run to remove the rest', fb: 'A retention rule works by age and not by person, so a recent note or row can stay for months. The request has its own deadline (docs).' }
        ],
        best: 0,
        why: 'Two missions at once. **Mission 4**: the lineage of `customer_id` lists **' + imp.columns_by_column_lineage + '** columns in **' + imp.tables_with_those_columns + '** tables, and `customer_ltv` is one of them, a copy made from the orders. **Mission 5**: the first search found **' + PV.erase_before.customers_pii + '** row in the customer table, **' + PV.erase_before.raw_orders + '** orders, **' + PV.erase_before.support_notes + '** notes and **' + PV.erase_before.customer_ltv + '** row in `customer_ltv`. After the deletes, **' + (PV.erase_after.support_notes + PV.erase_after.customer_ltv) + '** places were left, one note and `customer_ltv`. After the rebuild and the scrub the search said **' + PV.erase_final + '**.',
        checks: [
          ['Search by id and by value', 'The id finds the rows with the id, and only the value finds the note.'],
          ['Read the lineage of the key', 'Two columns in two tables, one of them derived.'],
          ['Clean every copy', 'Rebuild the derived table, and scrub the free text.'],
          ['Search again', 'The erasure is done when the search finds nothing.']
        ],
        tell: 'The delete ran on the tables that hold the customer id, and two copies were left: a monthly table built from the orders before the delete, and one note that names the email in free text. I listed the copies with the lineage of customer_id and a search by value, rebuilt the table, scrubbed the note, and searched again. The search now says nothing found. For the next request the same search runs before anyone says it is done.',
        prevent: ['Keep the **lineage of personal keys**, so the list of copies is a query', 'Close every request with a **search by id and by value**', 'Keep **free text** out of the warehouse, or scan it']
      }),

      B.decide({
        id: 'm6-dec', t: 2, src: 'docs', title: 'Decision: what do you build first at Brewline, with two engineers and six weeks?',
        scenario: 'Brewline has an order feed, a payment feed and a customer table. Finance reads the revenue numbers, marketing sends an email every week, and the privacy team has an open request to erase a customer. Nothing checks the feeds today, and nobody owns a table.',
        opts: [
          { t: 'A gate on the order feed (rules with a severity, a quarantine, a breaker), a contract for the feed with a check in review, and column lineage from the SQL of the models', d: 'Each piece stops or finds a recorded defect, and the gate acts before anybody reads the numbers.', lose: 'There is no catalog yet for people to browse, and every rule needs an owner who answers when it fires.' },
          { t: 'Buy a catalog and an observability platform, and let it learn the data', d: 'It shows many tables and many anomalies in the first week.', lose: 'It sees that something changed. It does not stop a row, set a severity, or name the person who must answer, and those decisions are most of the work.' },
          { t: 'Add a not-null test and a unique test to every column of every table', d: 'Easy to start, easy to count, and the coverage number grows fast.', lose: 'Those two tests find the missing customers (' + F.truth.null_customer + '), the missing statuses (' + F.truth.null_status + ') and the repeated orders (' + F.truth.duplicate + '). The unit change (' + F.truth.unit_change + '), the amounts that differ from the payment (' + F.truth.mismatch + ') and the stores that do not exist (' + F.truth.orphan_store + ') need a rule about values or a second table.' },
          { t: 'Write the data policy first: roles, a council and a glossary, and add the checks next quarter', d: 'People agree on words and on owners, and every check needs an owner.', lose: 'A policy does not stop a row. In the recording, with no gate, ' + n(K.no_gate_defective) + ' of ' + n(K.no_gate_published) + ' published rows were defective.' }
        ],
        pick: 0,
        why: 'The deciding facts are **which defects reach a number that someone uses** and **who can act on an alert**. With no gate, **' + n(K.no_gate_published) + '** rows were published and **' + K.no_gate_defective + '** were defective. A gate with the payment rule as a warning published **' + n(W5.published) + '** rows with **' + W5.defective + '** still defective and flagged, and with the payment rule as an error **' + n(E10.published) + '** rows with **' + E10.defective + '**. The contract adds what no row check sees, the unit and the grain, and the lineage turns the notice for the owners of the affected tables into a query. The order of the work is a design judgement. The numbers show what each piece does.',
        when: 'When the company has dozens of teams and hundreds of tables, add a catalog and an observability tool **on top of** the gate and the contracts, to find owners and to search. They do not replace the rules.'
      }),

      B.challenge({
        id: 'm6-ch', t: 1, title: 'Coding round: a gate in twenty lines', file: 'challenge.py', lang: 'python',
        q: 'The table `orders_in` has 40 rows. `rules` is a list of `(name, severity, sql)`: the SQL is **true for a bad row**, and the severity is `error` or `warn`. **Write** `run_gate(con, table, rules, stop_share)`. It makes `<table>_ok` (no error rule failed) and `<table>_quarantine` (an error rule failed, plus a column `reasons` with the name of **every** error rule that failed). It **returns** `[(name, severity, failing rows)]` for all the rules, and it raises `GateStop` when the share of quarantined rows is **above** `stop_share`. A rule that answers NULL counts as **bad**, and a second run must give the same tables.',
        starter: 'class GateStop(Exception):\n    pass\n\n\ndef run_gate(con, table, rules, stop_share):\n    # 1. a flag for each rule, true for a bad row (a NULL answer counts as bad)\n    # 2. <table>_ok: no error rule failed\n    # 3. <table>_quarantine: an error rule failed, plus a column reasons\n    # 4. count the failing rows of each rule, warnings included\n    # 5. raise GateStop when quarantined / total is above stop_share\n    return []\n',
        hints: [
          'Put the flags in a temporary table first, with `coalesce(<sql>, true) AS f0`. A rule such as `amount <= 0` is unknown for a NULL amount, and `coalesce` turns the unknown into a bad row. The flags are never NULL after that.',
          'A row is quarantined when **any error flag** is true: join the error flags with `OR`. The ok table is `WHERE NOT (...)`, and `NOT` is safe now, because no flag is NULL.',
          'For `reasons` use `concat_ws(\',\', CASE WHEN f0 THEN \'amount_positive\' END, ...)`. `concat_ws` skips NULL, so a row that fails two rules shows both names.',
          'Count with `SELECT count(*) FROM _flags WHERE f<i>` for every rule, warnings included. Compare `quarantined / total` with `stop_share` and raise `GateStop`. Use `CREATE OR REPLACE`, so a second run gives the same tables.'
        ],
        sol: SOL,
        res: { cols: ['What the checker said', 'Result'], rows: [
          ['The three rules on ' + CH.rows + ' rows', HITS[0].name + ' ' + HITS[0].n + ', ' + HITS[1].name + ' ' + HITS[1].n + ', ' + HITS[2].name + ' ' + HITS[2].n + ' (a warning): ' + CHECKS.rows[0][1]],
          ['Where the rows went', (CH.rows - CH.quarantined) + ' in ok, ' + CH.quarantined + ' in quarantine, none lost: ' + CHECKS.rows[1][1] + ', and only the error rules quarantine: ' + CHECKS.rows[2][1]],
          ['Row ' + QIDS[4].id + ' fails two rules', 'the reasons say ' + QIDS[4].why + ': ' + CHECKS.rows[4][1]],
          ['A stop share of 10%', CH.quarantined + ' of ' + CH.rows + ' is ' + (100 * CH.quarantined / CH.rows) + '%, so the gate stopped: ' + CHECKS.rows[5][1]],
          ['The same run twice', 'the same tables: ' + CHECKS.rows[6][1]]
        ] },
        expl: [
          'A rule is SQL that is **true for a bad row**. `amount <= 0` is **unknown** for a NULL amount, and `NOT unknown` is unknown too, so a plain `WHERE NOT (...)` drops the row from **both** tables. `coalesce(rule, true)` makes the unknown a bad row, and the flags are never NULL. Row 5 has no amount and row 7 has no status, and both land in the quarantine.',
          'The ok table takes the rows where **no error flag** is true, and the quarantine takes the others and adds `reasons`. A **warning** counts in the results and keeps the row in ok: row 21 has no store and stays in ok. Row ' + QIDS[4].id + ' fails two rules and shows **both** names.',
          'The results count **every** rule, warnings included: **' + HITS[0].n + '**, **' + HITS[1].n + '** and **' + HITS[2].n + '** rows. The stop test uses the **rows**, not the hits: **' + CH.quarantined + '** rows of **' + CH.rows + '** is **' + (100 * CH.quarantined / CH.rows) + '%**, and the **' + CH.hits + '** error hits are one more than the rows, because row ' + QIDS[4].id + ' fails two rules.',
          'The checker does not read your SQL. It works out the right answer in plain Python from the 40 rows and compares, so any correct solution passes. It also ran four broken solutions on purpose, and all four failed.'
        ],
        cx: 'The follow-up: **how do you know a rule is right?** A rule can be wrong and never raise an error. In mission 2 I broke **' + n(K.mutation_rows) + '** clean rows on purpose, and the real rules caught every break. A weak `amount_positive` that only tests `amount = 0` caught **' + weak.caught + ' of ' + weak.of + '**. Test the rules the way you test the gate.'
      }),

      B.cmp({
        id: 'm6-cmp-controls', t: 2, src: 'rec', title: 'Four wrong solutions, and what the checker said',
        say: 'A checker that has never failed proves little. I broke the solution four ways and ran the checker on each. Press Next.',
        cols: ['Broken solution', 'What the checker said'],
        hl: 1,
        rows: CONTROLS.rows.map(function (r) { return [r[0], r[1]]; }),
        steps: [
          { upto: 2, say: 'The first one **looks fine**. `NOT (amount <= 0)` is unknown for a NULL amount, so two rows landed in **neither** table. The second one wrote a quarantine row for **each failed rule**, so row ' + QIDS[4].id + ' is there twice and the quarantine has **6** rows for **5** bad ones. Both fail.' },
          { upto: 4, say: 'The third one treated a **warning** as an error, so **6** of **40** rows were quarantined and the gate stopped on a day that it should pass. The fourth one compared the number of **hits**, **' + CH.hits + '**, with the stop share, and not the number of rows, **' + CH.quarantined + '**. All four fail, so the pass of the real solution means something.' }
        ]
      })
    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      B.cheat({
        id: 'm6-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from the recording in DuckDB ' + M('duckdb') + ' on the Brewline data. The section marked (docs) comes from documentation and did not run. Take a screenshot or print the page.',
        sections: [
          { h: 'Bad data', items: ['**Six questions**: completeness, uniqueness, validity, accuracy, consistency and timeliness. The first three can be checked inside one table, and the last three need a second source, a second table or a clock', 'The feed has **' + n(F.rows) + '** rows, **' + n(F.distinct) + '** distinct orders and **' + n(F.clean) + '** clean rows. **' + F.defects + '** defects of **' + F.kinds + '** kinds', 'NULL traps: `count(email)` is **' + n(P.count_email) + '** where `count(*)` is **' + n(P.count_star) + '**, and `NOT IN` finds **' + P.not_in + '** rows where `IS NULL OR` finds **' + P.not_in_null + '**', 'A day with no rows is not a group: **' + F.lost_day + '** lost **' + F.lost_orders + '** orders, and a `GROUP BY` never shows it. The payments feed was **' + FR.rows[1][1] + '** hours old against a limit of **' + FR.rows[1][2] + '**'] },
          { h: 'Checks', items: ['The gate **repairs** what is provable (**' + K.repaired + '**), **judges** with nine rules (**5** errors, **4** warnings), **splits** (**' + K.quarantined + '** quarantined, **' + n(K.published) + '** published, **' + K.flagged + '** flagged) and **decides** with a breaker', 'The payment rule as a warning: **' + n(W5.published) + '** published, **' + W5.defective + '** defective. As an error: **' + E5.q + '** quarantined (**' + E5.share + '**), a stop at 1, 3 and 5%, and **' + n(E10.published) + '** published at 10% with **' + E10.defective + '** defective. No gate: **' + K.no_gate_defective + '** defective', 'Whole-run checks: volume z **' + K.volume_z + '** on **' + K.volume_day + '**, and a baseline that holds the empty day hides a half day (z **' + K.half_z_with + '** against **' + K.half_z_without + '**). PSI: web **' + WEB.psi + '**, app **' + APP.psi + '**, stores **' + STORE.psi + '** (0.10 and 0.25 are the usual limits)', 'Test the rules: **' + n(K.mutation_rows) + '** clean rows broken, a weak `amount_positive` caught **' + weak.caught + ' of ' + weak.of + '**. A `NOT` over a NULL left **' + K.trap_lost + '** rows in neither table'] },
          { h: 'Contracts', items: ['The **producer** owns the contract, and every consumer reads it. It has fields, types, ranges, values, the grain, the unit and a version', 'The schema check passed **' + n(CT.valid) + '** records and failed **' + CT.invalid + '**: enum **' + CT.keywords.enum + '**, type **' + CT.keywords.type + '**, pattern **' + CT.keywords.pattern + '**, minimum **' + CT.keywords.minimum + '**. It saw **' + seen.length + '** of **' + F.kinds + '** kinds, and was blind to **' + blind.length + '** kinds in **' + blindOrders + '** orders', 'Thirteen changes: **' + cnt('safe') + '** safe, **' + cnt('warn') + '** warning, **' + cnt('breaking') + '** breaking. An optional column is **' + VER[0][2] + '**, dropping `email` is **' + VER[1][2] + '**. A change of unit: **' + CT.units_schema_only + '** found by the schema diff, **' + CT.units_contract + '** by the contract diff', 'The check in review said: `' + CT.ci_verdict + '`'] },
          { h: 'Lineage', items: ['**' + LI.models + '** models, **' + LI.table_edges + '** table edges and **' + LI.column_edges + '** column edges, read from the SQL by sqlglot ' + M('sqlglot'), '`amount_cents` reaches **' + AM.columns_by_column_lineage + '** columns in **' + AM.tables_with_those_columns + '** tables, up to **' + hops + '** hops away. A table-level view says **' + AM.tables_by_table_lineage + '** tables for **every** column, and `email` and `channel` reach **' + EM.columns_by_column_lineage + '**', 'Lineage is exact about what it **parsed**. The model graph shows **' + EM.columns_by_column_lineage + '** columns after `email`, and marketing still reads it, which only the contract and the query log know', 'One run event is **' + LI.event_lines_full + '** lines of JSON, with **' + LI.event_columns + '** output columns that carry lineage'] },
          { h: 'Privacy', items: ['Find personal data by **name and by value**. `support_notes.note` has no telling name and holds **' + PIIN[2] + '** in **' + PIIN[3] + '**', 'The keyed token `' + PV.token + '` joins like the email, **' + n(PV.join_token) + '** rows each. A plain SHA-256 fell to **' + PV.plain_found + ' of ' + PV.plain_total + '** with **' + n(PV.guesses) + '** guesses, and the keyed token to **' + PV.keyed_found + '**', 'k-anonymity: postcode and birth year gave **' + KT[0][1] + '** groups of 1. Three digits and the decade gave **' + KT[1][1] + '** groups with **' + KT[1][4] + '** people in a group below 8, and removing those groups kept **' + PV.k_left + '** of 200', 'Erasure ends with a search: **' + PV.erase_final + '**. Retention: **' + PV.retention_before + '** notes, **' + PV.retention_deleted + '** deleted, **' + PV.retention_after + '** left. The analyst sees `c***@mail.example`'] },
          { h: 'Tools (docs, not run here)', items: ['dbt tests, Great Expectations, Soda and Deequ run the same ideas as the gate: a rule per column, a severity and a result table (docs)', 'dbt model contracts and a schema registry for events hold a contract (docs)', 'OpenLineage, Marquez, DataHub, OpenMetadata and Unity Catalog carry lineage and metadata (docs)', 'A warehouse masking policy and a row access policy apply a mask by role. Erasure in backups, and the legal deadline, depend on your backups and your law (docs)'] }
        ]
      }),

      B.recap({
        id: 'm6-recap', n: 6, badge: 'Quality Partner', color: '#0F766E',
        pts: [
          'You profile a table and name **six dimensions**, and you know what a check of one record cannot see.',
          'You build a **gate**: repair what is provable, judge with a severity, split into a quarantine, and stop with a **breaker**.',
          'You write a **contract** that the producer owns, and you give each kind of change a **version**.',
          'You read the **lineage** of a column, and you know that it is exact only about what it parsed.',
          'You find **personal data**, use a **keyed token**, check **groups of eight**, and close an **erasure** with a search.'
        ],
        lines: [
          'I can say what a check does not see.',
          'I can show a defect with a number and a query.',
          'I can talk to the owner of the feed and to the people who read the numbers.'
        ]
      })
    ])
  });
})();
