/* Mission 2: checks in a pipeline. gate.py ran nine rules on the Brewline feed in DuckDB, split it into published and quarantined rows, tried a circuit breaker with eight settings, ran three checks of a whole run, and broke a clean table to see whether each rule notices. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var K = C('gate'), F = C('feed'), GF = G.file('gate.py');
  var RULES = G.table('gate.rules'), OUT = G.table('gate.outcome'), POL = G.table('gate.policy'), REAS = G.table('gate.reasons'), DR = G.table('gate.drift_channels'), MS = G.table('gate.mutation_score');
  var rule = function (k) { return G.row('gate.rules', k); };
  var pol = function (sev, stop) { var r = POL.rows.filter(function (x) { return x[0] === sev && x[1] === stop + '%'; })[0]; if (!r) throw new Error('no policy row ' + sev + ' ' + stop); return { q: r[2], share: r[3], decision: r[4], published: r[5], flagged: r[6], defective: r[7] }; };
  var ms = function (k) { return G.row('gate.mutation_score', k); };
  var web = G.row('gate.drift_channels', 'web'), app = G.row('gate.drift_channels', 'app'), store = G.row('gate.drift_channels', 'store');
  var noise = function (k) { return G.row('gate.drift_noise', k); };
  var outSum = function (col) { return OUT.rows.reduce(function (a, r) { return a + r[col]; }, 0); };
  var W5 = pol('warn', 5), E5 = pol('error', 5), E10 = pol('error', 10), W1 = pol('warn', 1);
  function lag(x) { return String(Math.round(Number(x) * 10) / 10); }
  var GRUN = X('gate.run').split('\n');
  function runPart(from, to) {
    var a = -1, b = -1, i;
    for (i = 0; i < GRUN.length && a < 0; i++) if (from.test(GRUN[i])) a = i;
    for (i = a; i < GRUN.length; i++) if (to.test(GRUN[i])) b = i;
    if (a < 0 || b < 0) throw new Error('gate.run has no lines from ' + from + ' to ' + to);
    return 'python gate.py\n' + GRUN.slice(a, b + 1).join('\n');
  }
  G.expect(K.staged === 2018 && K.published === 1926 && K.quarantined === 92 && K.flagged === 143 && K.repaired === 48 && K.unrepairable === 6 && K.conserved === true && K.both === 0, 'the gate stages 2,018 rows, repairs 48, publishes 1,926 (143 flagged) and quarantines 92');
  G.expect(RULES.rows.length === 9 && RULES.rows.filter(function (r) { return r[1] === 'error'; }).length === 5 && RULES.rows.filter(function (r) { return r[1] === 'warn'; }).length === 4, 'five error rules and four warnings');
  G.expect(outSum(2) === K.quarantined && outSum(3) === K.repaired && outSum(4) === K.flagged && outSum(5) === 0 && outSum(1) === F.defects, 'the outcome of the 13 kinds adds up to 92 quarantined, 48 repaired, 143 flagged, 0 unseen, 283 in all');
  G.expect(W5.decision === 'PUBLISH' && W1.decision === 'STOP' && E5.decision === 'STOP' && E10.decision === 'PUBLISH' && E5.q === 177 && E10.published === 1841 && E10.defective === 58 && W5.defective === 143 && K.no_gate_defective === 283, 'the breaker stops at 1% with the payment rule as a warning and at 5% with an error, and publishes at 10% with 58 defective rows');
  G.expect(K.volume_flagged === 1 && K.volume_day === F.lost_day && K.volume_z < -40 && K.half_z_with > -3 && K.half_z_without < -20, 'the volume check flags the lost day, and a baseline that holds the empty day hides a half day');
  G.expect(K.psi_all > 1 && web.psi > 7 && app.psi > 0.10 && app.psi < 0.25 && store.psi < 0.10 && web.mean_now < 20, 'the PSI of the web channel is far above 0.25, the app channel is moderate and the store channel is steady');
  G.expect(noise('app').orders_now === app.orders_now && noise('app').above_010_pct >= 30 && noise('app').mean_psi > 0.08 && app.psi < noise('app').p95_psi && web.psi > 10 * noise('web').p95_psi && K.psi_all > 10 * noise('all orders').p95_psi, 'with nothing changed, a window as small as the app window gives a PSI above 0.10 in a large share of random splits, the app PSI is inside that noise, and the web PSI and the PSI of all orders are far above theirs');
  G.expect(ms('amount_positive').caught === ms('amount_positive').of && ms('amount_positive_weak').caught === 1 && ms('amount_positive_weak').of === 3 && ms('status_known_weak').caught === 1 && ms('status_known_weak').of === 2 && K.mutation_failing === 0 && K.mutation_rows === 516, 'the real rules catch every break and the two weak rules miss a NULL');
  G.expect(K.trap_good === 2012 && K.trap_bad === 0 && K.trap_lost === 6 && K.trap_good + K.trap_bad + K.trap_lost === K.staged, 'the NOT trap leaves 6 rows in neither table');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Checks in a pipeline', short: 'Checks', blurb: 'A gate with severity, a quarantine, a circuit breaker, and checks of a whole run', minutes: 46,
    focus: ['stg'],
    goals: [
      'Build a **gate**: repair what you can prove, judge the rest with rules that have a **severity**, and split the rows.',
      'Keep rejected rows in a **quarantine** table with the reason, and check that nothing is lost.',
      'Set a **circuit breaker**, and see how severity and limit change what gets published.',
      'Watch a whole run with **volume**, **freshness** and **drift** checks, and **test your checks** by breaking a clean table.'
    ],
    say: 'A report of defects helps nobody at three in the morning. A gate decides what happens to a row: repair it, quarantine it, flag it, or stop everything. I ran nine rules over the feed, tried ' + POL.rows.length + ' settings of a breaker, and then broke a clean table one way at a time to see which rules notice.',
    scenes: [
      B.flow({
        id: 'm2-flow', t: 1, src: 'rec', title: 'A gate between the raw table and the readers', g: 'gate', legend: true,
        steps: [
          { say: 'The gate sits between `raw_orders` and the tables that people read. It does four jobs, in order. Press Next.', focus: ['raw', 'stg', 'rul', 'brk', 'pub', 'qua'], cap: 'Repair, judge, split, decide.' },
          { say: 'Step 1. The feed enters staging. **Staging** repairs what can be **proved**: **' + K.repaired + '** statuses had another case, a space or the alias `done`. It also ranks the rows of each order, so a repeat has `rn > 1`.', on: ['e1', 'e2'], focus: ['raw', 'stg'], tags: ['tg_repair'], cap: 'Repair only what you can prove.' },
          { say: 'Step 2. **Nine rules** judge each row: **' + RULES.rows.filter(function (r) { return r[1] === 'error'; }).length + '** errors and **' + RULES.rows.filter(function (r) { return r[1] === 'warn'; }).length + '** warnings. A row is judged once, and the judge says why.', on: ['e2'], focus: ['stg', 'rul'], tags: ['tg_warn', 'tg_error'], cap: 'Every rule has a severity.' },
          { say: 'Step 3. A row that fails an **error** rule goes to **quarantine**: **' + K.quarantined + '** rows. Everything else goes toward the breaker, **' + n(K.published) + '** rows, and a warning only **flags** a row.', on: ['e3', 'e4'], focus: ['rul', 'brk', 'qua'], tags: ['tg_sum'], cap: 'Nothing is deleted. Nothing is lost.' },
          { say: 'Step 4. The **breaker** compares the quarantined share, **' + K.quarantined_share + '%**, with its limit. Above the limit, the gate publishes **nothing**. Below it, the clean part is published.', on: ['e5'], focus: ['brk', 'pub'], tags: ['tg_stop'], cap: 'A gate that can say no to the whole batch.' }
        ]
      }),

      B.term({
        id: 'm2-term-gate', t: 1, src: 'rec', title: 'Nine rules, a split and a check of the split',
        say: 'I ran `gate.py`. First the staging, then the nine rules with their severity, then the split into two tables. Press Next to read the output.',
        lines: function () { return G.plain(runPart(/^staged:/, /^quarantine reason:.*\|/)); },
        after: 'The gate staged **' + n(K.staged) + '** rows, repaired **' + K.repaired + '**, and could not repair **' + K.unrepairable + '**. Five error rules put **' + K.quarantined + '** rows in quarantine (**' + K.quarantined_share + '%**). Four warnings flagged rows that stay: **' + K.flagged + '** of the **' + n(K.published) + '** published rows carry a flag. The line `conservation` is a check on the gate itself: published plus quarantined is the staged table, and no row is in both.',
        afterKind: 'tip',
        doneSay: 'A gate that loses rows is worse than no gate.'
      }),

      B.code({
        id: 'm2-code-gate', t: 1, src: 'rec', title: 'gate.py: staging, rules and the split', file: 'gate.py', lang: 'python', code: GF,
        steps: [
          { say: 'One Python file. The first half is the gate, the second half watches a whole run and tests the rules. Press Next.', lines: null },
          { say: '**Staging** repairs what it can **prove**: `lower(trim(status))`, and the alias `done` becomes `completed`. `row_number()` ranks the rows of one order, and the payment is joined once.', lines: G.span(GF, /^STAGE = /, /LEFT JOIN %\(pay\)s p USING \(order_id\)"""$/) },
          { say: 'Nine **rules**. Each has a name, a **severity**, and a condition that is true for a **bad row**. Look at the NULLs: `status_clean IS NULL OR ...` and `store_id IS NULL OR ...` say on purpose what a missing value means.', lines: G.span(GF, /^def rules\(/, /^    \]$/) },
          { say: '`judge` makes one flag for each rule and wraps it in `coalesce(..., false)`, so a NULL becomes a clear answer. An **error** flag means quarantine, and a **warning** flag means that the row is flagged and stays.', lines: G.span(GF, /^def judge\(/, /return rs$/) },
          { say: 'The split: `published` is every row that is not quarantined. `quarantine` keeps the row and adds a `reasons` column that lists **every** error rule that it failed.', lines: G.span(GF, /^con\.execute\('CREATE OR REPLACE TABLE published/, /^con\.execute\('CREATE OR REPLACE TABLE quarantine AS/) },
          { say: 'The gate **checks itself**: published plus quarantined must be the staged table, and no row may be in both. This one line is why nobody asks where the rows went.', lines: G.span(GF, /^print\('conservation:/) }
        ],
        note: 'The gate is plain SQL run from Python. A tool such as dbt tests, Great Expectations or Soda keeps the same rules in a file with a schedule (docs). The ideas are the same.'
      }),

      B.cmp({
        id: 'm2-cmp-sev', t: 1, src: 'rec', title: 'Repair, quarantine, flag or stop',
        say: 'A rule needs an answer to one question: what happens to the row? Press Next to read the four answers, with the Brewline numbers.',
        cols: ['Answer', 'What the gate does', 'Use it when', 'In the recording'],
        hl: 1,
        rows: [
          ['Repair', 'Fix the value and publish the row', 'The fix can be **proved** from the row', K.repaired + ' statuses: case, spaces, `done`'],
          ['Quarantine', 'Keep the row out, with the reasons', 'Any number that uses the row would be wrong', K.quarantined + ' rows, five error rules'],
          ['Flag', 'Publish the row with a warning flag', 'A reader can still use the row, and should know', K.flagged + ' rows, four warnings'],
          ['Stop', 'Publish nothing, and tell the owner', 'Too much is quarantined at once', 'the breaker, at ' + W1.share + ' quarantined with a limit of 1%']
        ],
        steps: [
          { upto: 2, say: 'Repair and quarantine change what is published. A repair needs a **proof**: lower case and a trimmed space are safe, a guess is not. `done` became `completed` because the source system uses it for that.' },
          { upto: 4, say: 'A flag keeps the row, and a stop keeps the whole batch back. A flag is easy to ignore, and a stop is easy to resent. Mission 2 measures both.' }
        ]
      }),

      B.term({
        id: 'm2-term-outcome', t: 1, src: 'rec', title: 'What happened to each kind of defect',
        say: 'The truth table tells me which rows I broke, so I can follow each kind of defect through the gate. Press Next to read what happened to all 13.',
        lines: function () { return G.plain(runPart(/^outcome:/, /^trap: NOT/)); },
        after: 'The last column, **published unseen**, is **0** on every line: no defect went through without a rule that saw it. The kinds split three ways: **' + K.quarantined + '** quarantined, **' + K.repaired + '** repaired and **' + K.flagged + '** flagged, which makes **' + F.defects + '**. Look at what is only **flagged**: the **' + F.truth.unit_change + '** web orders in the wrong unit and the **' + F.truth.mismatch + '** mismatches are **published**, because the payment rule is a warning. The last line is a trap that mission 2 returns to: **' + K.trap_lost + '** rows land in neither table.',
        afterKind: 'tip',
        doneSay: 'Flagged is not the same as removed.'
      }),

      B.bug({
        id: 'm2-bug-not', t: 1, q: 'A gate splits the rows with a rule and its opposite. Click the line that leaves rows in neither table.',
        file: 'split.sql', lang: 'sql',
        code: 'CREATE TABLE good AS SELECT * FROM staged\nWHERE NOT (status_clean NOT IN (\'completed\', \'cancelled\', \'refunded\'));\nCREATE TABLE bad AS SELECT * FROM staged\nWHERE status_clean NOT IN (\'completed\', \'cancelled\', \'refunded\');\n',
        bad: [4],
        hint: 'What is a NULL status_clean, in the opposite and in the rule?',
        why: 'A NULL is neither in the list nor outside it, so **both** queries drop it. `good` has **' + n(K.trap_good) + '** rows, `bad` has **' + K.trap_bad + '**, and **' + K.trap_lost + '** rows of **' + n(K.staged) + '** are in **neither** table, with no error and no alert. Compute the rule **once**, make it a clear answer with `coalesce`, and use its two values for the two tables.',
        fix: 'CREATE TABLE judged AS\nSELECT *, coalesce(status_clean IS NULL OR status_clean NOT IN (\'completed\', \'cancelled\', \'refunded\'), false) AS bad\nFROM staged;\n-- good: WHERE NOT bad. bad: WHERE bad.\n',
        cheer: 'One flag, two tables, no gap.'
      }),

      B.widget({ id: 'm2-lab-gate', kind: 'gatelab', t: 1, src: 'rec', title: 'Lab: severity and a circuit breaker' }),

      B.quiz({
        id: 'm2-q-breaker', t: 1,
        q: 'The payment rule is an **error**, and **' + E5.share + '** of the rows are quarantined. The breaker allows **5%**. What does the gate do?',
        opts: [
          { t: 'It stops: nothing is published, and the dashboards keep the last good table', fb: '' },
          { t: 'It publishes the rows that are not quarantined', fb: 'That is what it does below the limit. The share is above it.' },
          { t: 'It publishes everything, and flags the bad rows', fb: 'A breaker exists to stop that.' },
          { t: 'It deletes the quarantined rows and carries on', fb: 'Nothing is deleted, and the share is above the limit.' }
        ],
        ok: 0, why: 'The quarantine had **' + E5.q + '** rows, **' + E5.share + '** of **' + n(K.staged) + '**. At **10%** the same gate publishes **' + n(E10.published) + '** rows, and at **5%** it publishes **nothing**.'
      }),

      B.quiz({
        id: 'm2-q-sev', t: 1,
        q: 'Which of these rules should be an **error** and not a warning?',
        opts: [
          { t: 'The same order id appears twice', fb: '' },
          { t: 'The email is not an address', fb: 'In the recording this stayed a warning: no sum uses the email.' },
          { t: 'A web order has no customer', fb: 'A reader can still use the amount, so it stayed a warning.' },
          { t: 'A completed order has no payment yet', fb: 'A payment can arrive late, so it stayed a warning.' }
        ],
        ok: 0, why: 'A repeated order is counted twice in **every** sum, so its rows must stay out. **' + rule('duplicate_order').failing + '** rows (**' + rule('duplicate_order').share + '**) were quarantined for this one. A rule is an error when the row **breaks the numbers that use it**.'
      }),

      B.order({
        id: 'm2-ord', t: 1, q: 'Put the steps of a gate in order.',
        items: ['Repair what can be proved: case, spaces, a known alias', 'Judge every row with rules that say what a NULL means', 'Split the rows: published, flagged and quarantined, with the reasons', 'Check that published plus quarantined is the staged table', 'Let the breaker decide whether to publish or stop'],
        why: 'A repair comes **before** the rules, or the rules quarantine rows that a repair would fix. The conservation check comes **before** the breaker, because a breaker that reads a wrong count decides wrongly.'
      }),

      B.decide({
        id: 'm2-dec', t: 1, src: 'docs', title: 'Decision: a row fails an error rule. Delete it, fix it in place, or quarantine it?',
        scenario: 'The orders feed contains a row with an amount of -5, and the rule `amount_positive` fails. Finance asks for the revenue of the month tomorrow, and the order team says that the row might be a refund that was typed wrongly.',
        opts: [
          { t: 'Quarantine it with the reason, and report the count', d: 'The row stays available, the reason is on it, and the owner can fix the source and reload the row.', lose: 'You keep a second table, and somebody has to read it.' },
          { t: 'Delete the row', d: 'The published table is clean at once.', lose: 'The row, its reason and the proof that it existed are gone. If it was a refund, revenue is now wrong and nobody can find out why.' },
          { t: 'Change the amount to 5 in place', d: 'The row is published and the totals look normal.', lose: 'A guess that looks like data. If the real value was -50, every report now holds a wrong number with no flag.' }
        ],
        pick: 0,
        why: 'A quarantine keeps **evidence and a way back**. In the recording the **' + K.quarantined + '** quarantined rows came with **' + REAS.rows.length + '** kinds of reasons, and the reload after a fix is one `INSERT` from that table. The choice itself is a design judgement from documentation.',
        when: 'When the row is pure noise, for example a health-check ping that a probe writes into the feed, a delete is fine, and a count of what was dropped is still needed.'
      }),

      B.flow({
        id: 'm2-flow-watch', t: 2, src: 'rec', title: 'Three checks that look at a whole run', g: 'watch', legend: true,
        steps: [
          { say: 'A row-level rule cannot see a **missing day**, a **late feed** or a **shift in the shape** of the data. These need the whole run. Press Next to meet the three monitors.', focus: ['feed', 'fr', 'vo', 'dr', 'al'], cap: 'Whole-run checks need a baseline.' },
          { say: 'Step 1. **Freshness**: the payments feed was loaded **' + lag(G.table('gate.freshness').rows[1][1]) + '** hours ago and its agreement says **' + G.table('gate.freshness').rows[1][2] + '**. The orders feed is at **' + lag(G.table('gate.freshness').rows[0][1]) + '** hours.', on: ['e1', 'e2'], focus: ['feed', 'fr', 'al'], tags: ['tg_fresh'], cap: 'The age of the feed against the SLA.' },
          { say: 'Step 2. **Volume**: **' + K.volume_day + '** had **' + K.volume_count + '** orders against a mean of **' + K.volume_mean + '**. The z-score is **' + K.volume_z + '**, and **62** days were checked.', on: ['e3', 'e4'], focus: ['feed', 'vo', 'al'], tags: ['tg_vol'], cap: 'A count against the days before it.' },
          { say: 'Step 3. **Drift**: the mean amount fell by **50%** on 25 March. The index of the **web** channel is **' + web.psi + '**, and the other two channels are small.', on: ['e5', 'e6'], focus: ['feed', 'dr', 'al'], tags: ['tg_drift', 'tg_owner'], cap: 'The shape of a value against a baseline.' }
        ]
      }),

      B.term({
        id: 'm2-term-watch', t: 2, src: 'rec', title: 'Volume, freshness and drift on the feed',
        say: 'The same file runs three checks of the whole run. Press Next to read what they found.',
        lines: function () { return G.plain(runPart(/^volume:/, /^drift: noise web/)); },
        after: 'Volume flagged **' + K.volume_flagged + '** day of **' + K.volume_checked + '**: **' + K.volume_day + '**, with a z-score of **' + K.volume_z + '**. Freshness stopped on the **payments** feed. Drift says **' + K.psi_all + '** for all orders and tells you nothing about where, but split by channel it says **web: ' + web.psi + '**, **app: ' + app.psi + '**, **store: ' + store.psi + '**. The web mean went from **' + n(web.mean_before) + '** to **' + n(web.mean_now) + '** cents: the wrong unit again, found **without** a second system. The last four lines ask what **chance** gives: with nothing changed, a window of **' + noise('app').orders_now + '** orders has a PSI above **0.10** in **' + noise('app').above_010_pct + '%** of random splits of the baseline. The app channel at **' + app.psi + '** is inside that noise. The web channel at **' + web.psi + '** is not.',
        afterKind: 'tip',
        doneSay: 'Split the alarm until it points at one place.'
      }),

      B.code({
        id: 'm2-code-watch', t: 2, src: 'rec', title: 'gate.py: a z-score, a clock and an index', file: 'gate.py', lang: 'python', code: GF,
        steps: [
          { say: 'The second half of the same file looks at the whole run. Press Next.', lines: null },
          { say: 'One row for each **calendar day**, with the number of distinct orders. A day with no orders stays in the result with a count of 0, because the orders are joined **to** the calendar.', lines: G.span(GF, /^daily = /, /ORDER BY 1"""\)\.fetchall\(\)$/) },
          { say: 'Each day is compared with the **28 days before it**: `z = (count - mean) / sd`. A z-score beyond **3** in either direction is flagged.', lines: G.span(GF, /^hits = \[\]/, /^print\('volume: days checked/) },
          { say: 'A day with half the orders, **11** on 15 February, sits right after the empty day. The baseline of 28 days **includes** the empty day in one run and leaves it out in the other.', lines: G.span(GF, /^k15 = /, /\(11 - m2\) \/ sd2\)\)$/) },
          { say: '**Freshness** is the age of the last load against the number of hours that the owner agreed to.', lines: G.span(GF, /^for feed, loaded, sla in/, /'STOP' if lag > sla/) },
          { say: 'The **population stability index** compares the share of rows in each bin now with the share before: `sum((now - before) * ln(now / before))`. The bins come from the **baseline**.', lines: G.span(GF, /^def psi\(/, /return sum\(\(cc - bb\)/) },
          { say: 'The drift run: the baseline is every order before **25 March**, and the current window is every order since. The same function runs for all orders and for each channel.', lines: G.span(GF, /^rows = con\.execute\("SELECT channel/, /^print\('drift: rule of thumb/) },
          { say: 'How big is a PSI when **nothing changed**? A window of the size that was seen is cut out of the baseline **at random**, **2,000** times, and each one is measured. The list is **sorted** first, so the same seed gives the same shuffle on every run.', lines: G.span(GF, /^# ---- how large is a PSI/, /^    print\('drift: noise/) }
        ],
        note: 'The z-score and the PSI are written in plain Python so that you can read them. The limits, **3** for a z-score and **0.10** and **0.25** for a PSI, are habits of the field and not laws. Pick yours by looking at the history of your own data, and size the window first: the noise of a PSI grows when the window shrinks.'
      }),

      B.widget({ id: 'm2-lab-drift', kind: 'driftlab', t: 2, src: 'rec', title: 'Lab: which channel drifted' }),

      B.bug({
        id: 'm2-bug-z', t: 2, q: 'A volume check compares today with the last 28 days. Yesterday had no orders at all. Today has **11** orders, half of a normal day, and the check stays quiet. Click the line that hides it.',
        file: 'volume_check.py', lang: 'python',
        code: 'today = 11\nwindow = counts[k - 28:k]\nm, sd = mean_sd(window)\nz = (today - m) / sd\nalarm = abs(z) > 3\n',
        bad: [2],
        hint: 'What is in the window besides normal days?',
        why: 'The window holds the **empty day**. It pulls the mean to **' + K.half_mean_with + '** and inflates the standard deviation to **' + K.half_sd_with + '**, so **11** orders give a z-score of only **' + K.half_z_with + '**: no alarm. Without the empty day, the mean is **' + K.half_mean_without + '**, the deviation **' + K.half_sd_without + '**, and z is **' + K.half_z_without + '**. One bad day makes the next bad day look normal.',
        fix: 'today = 11\nwindow = [x for x in counts[k - 28:k] if x > 0]   # leave out days that already alarmed\nm, sd = mean_sd(window)\nz = (today - m) / sd\nalarm = abs(z) > 3\n',
        cheer: 'A baseline must not contain the failure it looks for.'
      }),

      B.term({
        id: 'm2-term-mut', t: 2, src: 'rec', title: 'Break a clean table, and see which rules notice',
        say: 'A rule that has never failed might not be able to. I took a clean table of **516** rows, broke **one row one way at a time**, and ran the rules. Two rules are early versions that somebody wrote first. Press Next.',
        lines: function () { return G.plain(runPart(/^mutation baseline/, /^mutation score: status_known_weak/)); },
        after: 'The baseline has **' + K.mutation_rows + '** rows and **' + K.mutation_failing + '** failing rows, so any alarm comes from the break. All nine real rules **caught every break**, and the two early versions did not: `amount_positive_weak` (`amount_cents < 0`) caught **' + ms('amount_positive_weak').caught + ' of ' + ms('amount_positive_weak').of + '**, and `status_known_weak` (a `NOT IN` with no NULL) caught **' + ms('status_known_weak').caught + ' of ' + ms('status_known_weak').of + '**. Both missed a **NULL**, and the first missed a **0**.',
        afterKind: 'tip',
        doneSay: 'A test of the test is cheap.'
      }),

      B.code({
        id: 'm2-code-mut', t: 3, src: 'rec', title: 'gate.py: breaking a clean table one way at a time', file: 'gate.py', lang: 'python', code: GF,
        steps: [
          { say: 'The last part of the file is a **mutation test** of the rules. Press Next.', lines: null },
          { say: 'The clean table: staged rows with no planted defect and a payment that agrees. Each break works on a **copy**.', lines: G.span(GF, /^# ---- do the rules notice/, /^TARGET = /) },
          { say: 'The list of breaks: a rule, what is broken, and the SQL that breaks **one row** of the copy. Look at the **NULL** and **0** cases: they are the ones that people forget.', lines: G.span(GF, /^MUTATIONS = \[/, /^\]$/) },
          { say: 'The real rules, and two early versions. `amount_cents < 0` is what somebody writes first. `status_clean NOT IN (...)` has no NULL in it.', lines: G.span(GF, /^CHECKS = \{/, /^CHECKS\['status_known_weak'\]/) },
          { say: 'For each break: copy the table, break one row, stage it, and ask whether the rule **now fails**. A rule that stays quiet is **MISSED**.', lines: G.span(GF, /^def mutate\(/, /^    con\.execute\(STAGE % \{'t': 'ms'/) },
          { say: 'Run it on the table with no break first. If a rule already fails there, the test is worthless, and the baseline line says **0**.', lines: G.span(GF, /^mutate\(None\)/, /^print\('mutation baseline/) },
          { say: 'The loop and the score. A rule is **caught x of y**: how many of its breaks it noticed.', lines: G.span(GF, /^for rule, what, sql in MUTATIONS/, /print\('mutation score/) }
        ]
      }),

      B.bug({
        id: 'm2-bug-weak', t: 2, q: 'A rule says that a bad amount is a negative one. Click the line that lets bad amounts through.',
        file: 'amount_rule.sql', lang: 'sql',
        code: 'SELECT order_id\nFROM staged\nWHERE amount_cents < 0;\n',
        bad: [3],
        hint: 'What are the other ways for an amount to be wrong?',
        why: 'The mutation test broke one amount three ways. `amount_cents < 0` caught **-5** and **missed** both **0** and a **NULL**: **' + ms('amount_positive_weak').caught + ' of ' + ms('amount_positive_weak').of + '**. A NULL is not below 0, so a comparison never fires. The real rule says what **both** mean: `amount_cents IS NULL OR amount_cents <= 0`, and it caught **' + ms('amount_positive').caught + ' of ' + ms('amount_positive').of + '**.',
        fix: 'SELECT order_id\nFROM staged\nWHERE amount_cents IS NULL OR amount_cents <= 0;\n',
        cheer: 'Name the NULL and the zero.'
      }),

      B.quiz({
        id: 'm2-q-test', t: 2,
        q: 'How do you find out that a rule **can** fail?',
        opts: [
          { t: 'Break a copy of a clean table in the way that the rule is meant to catch, and run the rule', fb: '' },
          { t: 'Read the rule carefully', fb: 'The weak rules looked right to the people who wrote them.' },
          { t: 'Wait for a real defect', fb: 'You find out when the defect has already reached a report.' },
          { t: 'Count how often it fires', fb: 'A rule that never fires and a rule that cannot fire look the same.' }
        ],
        ok: 0, why: 'The test on the clean table of **' + K.mutation_rows + '** rows had **' + K.mutation_failing + '** failures before the breaks, so every alarm came from a break. It found **two weak rules** in a few seconds.'
      }),

      B.incident({
        id: 'm2-inc', t: 2, src: 'rec', title: 'Incident: the revenue dashboard shows Friday on Monday morning', time: '07:10',
        alert: '**The pipeline log says STOP: ' + E5.share + ' of the rows are quarantined and the limit is 5%. Nothing was published, and the dashboards show Friday.** Last week somebody changed the rule `amount_matches_payment` from a warning to an error.',
        clues: ['The quarantine had **' + K.quarantined + '** rows with the old setting', 'The new setting quarantines **' + E5.q + '** rows', 'The web amounts changed unit on 25 March'],
        opts: [
          { t: 'Read the reasons, find the web rows in the wrong unit, tell the web team, and let the owner decide whether to publish the clean part', fb: '' },
          { t: 'Raise the limit to 10% so that it publishes again', fb: 'It publishes, and it also publishes the next defect that you have not seen. The limit is a decision, not a knob for the day that it hurts.' },
          { t: 'Change the rule back to a warning', fb: 'The wrong amounts are then published with a flag, and finance reads them.' },
          { t: 'Delete the quarantined rows and rerun', fb: 'You lose the proof, and the next run quarantines the same rows again.' }
        ],
        best: 0,
        why: 'The stricter rule moved the quarantine from **' + K.quarantined + '** to **' + E5.q + '** rows. **' + F.truth.unit_change + '** of the new ones are the web orders in the wrong unit, and **' + F.truth.mismatch + '** are other mismatches. The gate did what it was built for: it refused to publish a table that is **' + E5.share + '** broken. At **10%** it would publish **' + n(E10.published) + '** rows, with **' + E10.defective + '** that are still flagged.',
        checks: [
          ['Read the log', 'STOP, with the share and the limit.'],
          ['Read the reasons', 'Most of the new rows fail the payment rule.'],
          ['Find the cause', 'The web amounts are about 100 times too small since 25 March.'],
          ['Decide with the owner', 'Publish the clean part, or wait for the web team.']
        ],
        tell: 'A stricter payment rule raised the quarantine above the limit of the breaker, and the gate stopped, as designed. The reasons pointed at web orders in the wrong unit. I told the web team, and the owner of the dashboard decided on the clean part. I did not change the limit.',
        prevent: ['Review a **change of severity** with the owner of the table', 'Alert on the **share**, before it reaches the limit', 'Show **freshness** on the dashboard, so that Friday looks like Friday']
      }),

      B.qa({
        id: 'qa-gate', t: 1, tag: 'Quality', secs: 75,
        q: 'How do you design a data quality gate for a pipeline?',
        pts: ['Repair what you can prove', 'Rules with a severity', 'Quarantine, with reasons', 'Check the gate itself, then a breaker'],
        short: 'In four steps. **Stage**: repair what I can **prove**, for example case and spaces in a status, **' + K.repaired + '** rows in my run, and nothing that is a guess. **Judge**: every row against rules that each have a **severity** and say what a NULL means. **Split**: an error sends the row to a **quarantine** table with its reasons, **' + K.quarantined + '** rows (**' + K.quarantined_share + '%**), and a warning only flags it, **' + K.flagged + '** rows. **Decide**: a breaker compares the quarantined share with a limit and stops the publish above it. I also check the gate itself: published plus quarantined must be the staged table, **' + n(K.published) + '** and **' + K.quarantined + '** are **' + n(K.staged) + '**, and no row is in both. Then I **test the rules** by breaking a clean table.',
        fu: [['Where does the gate run?', 'After the raw landing and before the tables that people read. The raw table is never changed.'], ['Which tool?', 'SQL and a scheduler are enough. dbt tests, Great Expectations and Soda keep the same rules in a file (docs).']],
        trap: 'Listing tools and no decisions.',
        real: 'Describe a gate or a set of checks that you built or used.'
      }),

      B.qa({
        id: 'qa-severity', t: 1, tag: 'Quality', secs: 60,
        q: 'How do you decide that a rule is an error and not a warning?',
        pts: ['Error: the row breaks the numbers', 'Warning: a reader can still use it', 'Agree it with the owner', 'Measure the effect of a change'],
        short: 'A rule is an **error** when the row would make a number **wrong** for everybody who reads it: a repeated order, a negative amount, a store that does not exist. In my run five error rules quarantined **' + K.quarantined + '** rows. A rule is a **warning** when the row is still usable and the reader should know: a missing customer, a bad email, a payment that is late. Four warnings flagged **' + K.flagged + '** rows that stayed. I agree each severity with the **owner of the table**, because the decision costs somebody something. And I **measure** a change before I make it: moving the payment rule from warning to error took the quarantine from **' + K.quarantined + '** to **' + E5.q + '** rows (**' + E5.share + '**), which is above a breaker of 5%.',
        fu: [['Who decides?', 'The owner of the data and the people who read it. A data engineer proposes and shows the numbers.'], ['Can a warning become an error?', 'Yes, after the producer has had time to fix it. Announce the date, and measure first.']],
        trap: 'Making every rule an error.',
        real: 'Describe a rule that you made stricter, and what happened.'
      }),

      B.qa({
        id: 'qa-quarantine', t: 1, tag: 'Quality', secs: 60,
        q: 'Why keep rejected rows in a quarantine table instead of deleting them?',
        pts: ['The evidence stays', 'The reason is on the row', 'A fix and a reload', 'Count what was lost'],
        short: 'Because a rejected row is **evidence**. The quarantine keeps the row and a `reasons` column: in my run **' + K.quarantined + '** rows, with the rules that each one failed. When the producer fixes the source, I reload the rows from that table and nobody has to ask what was lost. It also gives me the **count** to alert on, **' + K.quarantined_share + '%** of the staged rows. And it protects me from my own rules: a rule written with `NOT IN` and a NULL left **' + K.trap_lost + '** rows in **neither** table, and only a check of **published plus quarantined equals staged** found them. I delete rows only when they are noise that I can count and describe.',
        fu: [['How long do you keep it?', 'As long as the producer needs to fix and reload, and as long as your retention rules allow. Personal data in a quarantine table follows the same rules as anywhere else.'], ['Who reads the quarantine?', 'The owner of the feed gets a daily count by reason, and the data team looks at the top reason.']],
        trap: 'Deleting rows and keeping a log line.',
        real: 'Describe how you handled rows that failed validation.'
      }),

      B.qa({
        id: 'qa-breaker', t: 2, tag: 'Quality', secs: 60,
        q: 'What is a circuit breaker in a data pipeline, and how do you choose its limit?',
        pts: ['Stop the publish above a share', 'It protects readers from a bad batch', 'The limit is a decision', 'Alert before the limit'],
        short: 'A **circuit breaker** compares the share of quarantined rows with a limit and **publishes nothing** above it, so the dashboards keep the last good table. In my run the same data gave **' + W1.decision + '** at a limit of 1% and **' + W5.decision + '** at 5% with the payment rule as a warning, with **' + n(W5.published) + '** rows published. As an error the share was **' + E5.share + '**: **' + E5.decision + '** at 5% and **' + E10.decision + '** at 10% with **' + n(E10.published) + '** rows, **' + E10.defective + '** of them flagged. I pick the limit from the **history** of the share, for example a little above the highest normal day, and I agree it with the owner. I also **alert earlier**, at half the limit, so that the stop is not the first sign. Raising the limit the day that it hurts is the mistake.',
        fu: [['What do the readers see?', 'The last good table, with a freshness stamp that shows its age.'], ['What about a partial publish?', 'Publishing the clean part is possible, and the owner of the table should choose it, not the pipeline by default.']],
        trap: 'A limit that nobody can explain.',
        real: 'Describe a pipeline that stopped, and who decided to restart it.'
      }),

      B.qa({
        id: 'qa-volume', t: 2, tag: 'Quality', secs: 60,
        q: 'How do you detect data that never arrived, such as a missing day?',
        pts: ['A calendar, not a GROUP BY', 'A z-score against recent days', 'A baseline without bad days', 'Compare with the source'],
        short: 'A row-level rule cannot see a row that is not there. I join the data **to a calendar**, so an empty day stays in the result with a count of 0, and I compare each day with the **28 days before it** with a z-score. In my run **' + K.volume_day + '** had **' + K.volume_count + '** orders against a mean of **' + K.volume_mean + '**, a z-score of **' + K.volume_z + '**, and it was the only day of **' + K.volume_checked + '** flagged. The baseline must **not contain failures**: with the empty day inside, a day with half the orders gave **' + K.half_z_with + '**, no alarm, and without it **' + K.half_z_without + '**. Where I can, I compare with a **count from the source**, which is better than any statistic.',
        fu: [['Why not a fixed minimum?', 'A weekday and a Sunday differ, and a fixed number is wrong on both. A baseline by weekday is better.'], ['What about a slow decline?', 'A z-score against the last month does not see it. Compare with the same weeks of last year, or watch a trend.']],
        trap: 'Using GROUP BY on the data itself.',
        real: 'Describe how you found out that data was missing.'
      }),

      B.qa({
        id: 'qa-drift', t: 2, tag: 'Quality', secs: 60,
        q: 'What is data drift, and how do you measure it?',
        pts: ['The shape of a value changes', 'PSI: share in bins, now against before', 'Rule of thumb 0.10 and 0.25', 'Split the alarm by group'],
        short: '**Drift** is a change in the **distribution** of a value while every single value stays valid. I measure it with the **population stability index**: cut the baseline into bins, compare the share of rows in each bin now with before, and sum `(now - before) * ln(now / before)`. A common rule of thumb says below **0.10** steady, **0.10 to 0.25** moderate, above **0.25** large. In my run the mean amount fell **' + Math.abs(K.drift_mean_change) + '%** and the PSI was **' + K.psi_all + '**, which does not say where. Split by channel it said **web ' + web.psi + '**, **app ' + app.psi + '**, **store ' + store.psi + '**. The web orders had a mean of **' + n(web.mean_now) + '** cents against **' + n(web.mean_before) + '**: a changed unit, found with **no second system**. The thresholds are habits, so I check them against my own history.',
        fu: [['PSI or a test like Kolmogorov-Smirnov?', 'A test gives a p-value, which is always small for a big table. The PSI gives a size, which is what I want to alert on.'], ['What baseline?', 'A recent stable window. A baseline that includes the drift hides it.'], ['Is a PSI of 0.11 drift?', 'Not on its own. In my run a window of **' + noise('app').orders_now + '** orders gave a PSI above 0.10 in **' + noise('app').above_010_pct + '%** of random splits of the baseline, with nothing changed. I look at the size of the window before I read the number.']],
        trap: 'Alerting on the mean only.',
        real: 'Describe a change in the data that no rule caught.'
      }),

      B.qa({
        id: 'qa-test-checks', t: 3, tag: 'Quality', secs: 60,
        q: 'How do you know that your data quality checks actually work?',
        pts: ['Break a clean copy, one way at a time', 'A baseline with no failures', 'Score each rule', 'Fix the weak rules'],
        short: 'I **test the checks**. I take a clean table, **' + K.mutation_rows + '** rows in my run, and confirm that no rule fails on it: **' + K.mutation_failing + '**. Then I break **one row one way at a time**, a repeat, a -5, a 0, a NULL, a store that does not exist, one cent off, a missing payment, and ask whether each rule now fails. All nine real rules caught every break. Two early versions did not: `amount_cents < 0` caught **' + ms('amount_positive_weak').caught + ' of ' + ms('amount_positive_weak').of + '** and missed the **0** and the **NULL**, and a `NOT IN` with no NULL caught **' + ms('status_known_weak').caught + ' of ' + ms('status_known_weak').of + '**. A rule that has never failed may not be able to, and a green dashboard of checks says nothing until they have been scored.',
        fu: [['Do you run this on every change?', 'On every change to a rule. It is a small table and a few seconds.'], ['Is it the same as unit tests?', 'Yes. It is a unit test of the rule, with a table in place of a function.']],
        trap: 'Trusting a rule because it looks right.',
        real: 'Describe a check that turned out to be unable to fail.'
      }),

      B.recap({
        id: 'm2-recap', n: 2, badge: 'Gate Keeper', color: '#5EEAD4',
        pts: [
          'A gate **repairs** what it can prove (**' + K.repaired + '** rows), **quarantines** error rows with reasons (**' + K.quarantined + '**), **flags** warnings (**' + K.flagged + '**) and checks that published plus quarantined is the staged table.',
          'Say what a **NULL** means in every rule. `NOT IN` with a NULL left **' + K.trap_lost + '** rows in neither table.',
          'A **circuit breaker** stops the publish above a limit: the payment rule as an error means **' + E5.share + '** quarantined, a stop at 5% and a publish at 10%.',
          'Whole-run checks see what rows cannot: **volume** (z **' + K.volume_z + '** on the lost day), **freshness** (payments **' + lag(G.table('gate.freshness').rows[1][1]) + '** hours) and **drift** (web **' + web.psi + '**, and a small window has a noisy index).',
          '**Test the checks**: broken one way at a time, the real rules caught every break and two early versions missed a NULL.'
        ],
        lines: [
          'I decide what happens to a row after I know that it is bad.',
          'I keep what I reject, and I check that nothing is lost.',
          'I break a clean table to see that my rules can fail.'
        ]
      })
    ]
  });
})();
