/* Mission 3: contracts and schema change. contract.py read the YAML contract of the orders feed, built a JSON Schema from it, validated 2,018 records, and classified thirteen changes of the contract. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var CT = C('contract'), F = C('feed'), CF = G.file('contract.py'), YF = G.file('orders.contract.yaml');
  var CAT = G.table('contract.catches'), CHG = G.table('contract.changes'), VER = G.table('contract.versions');
  var CRUN = X('contract.run').split('\n');
  function runPart(from, to) {
    var a = -1, b = -1, i;
    for (i = 0; i < CRUN.length && a < 0; i++) if (from.test(CRUN[i])) a = i;
    for (i = a; i < CRUN.length; i++) if (to.test(CRUN[i])) b = i;
    if (a < 0 || b < 0) throw new Error('contract.run has no lines from ' + from + ' to ' + to);
    return 'python contract.py\n' + CRUN.slice(a, b + 1).join('\n');
  }
  var verdictCount = function (v) { return CHG.rows.filter(function (r) { return r[1] === v; }).length; };
  var seenSum = CAT.rows.reduce(function (a, r) { return a + r[2]; }, 0), plantedSum = CAT.rows.reduce(function (a, r) { return a + r[1]; }, 0);
  var seenRows = CAT.rows.filter(function (r) { return r[2] > 0; }).sort(function (a, b) { return b[2] - a[2] || (a[0] < b[0] ? -1 : 1); });
  var blindRows = CAT.rows.filter(function (r) { return r[2] === 0; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); });
  var blindSum = blindRows.reduce(function (a, r) { return a + r[1]; }, 0);
  var chg = function (part) { var r = CHG.rows.filter(function (x) { return x[0].indexOf(part) >= 0; })[0]; if (!r) throw new Error('no change ' + part); return { change: r[0], verdict: r[1], why: r[2], breaks: r[3] }; };
  var ver = function (part) { var r = VER.rows.filter(function (x) { return x[0].indexOf(part) >= 0; })[0]; if (!r) throw new Error('no version row ' + part); return { from: r[1], to: r[2] }; };
  G.expect(CT.records === 2018 && CT.valid === 1908 && CT.invalid === 110 && CT.valid + CT.invalid === CT.records && CT.fields === 10 && CT.version === '1.2.0', 'the schema validates 2,018 records, 1,908 are valid and 110 fail');
  G.expect(seenSum === CT.seen_total && seenSum === 110 && plantedSum === F.defects && seenRows.length === 7 && blindRows.length === 6 && blindSum === 173, 'the schema sees 7 kinds with 110 orders and is blind to 6 kinds with 173 orders');
  G.expect(CT.keywords.enum === 54 && CT.keywords.minimum === 12 && CT.keywords.pattern === 14 && CT.keywords.type === 36, 'the failing keywords are enum, minimum, pattern and type');
  G.expect(CHG.rows.length === 13 && verdictCount('safe') === 5 && verdictCount('warn') === 1 && verdictCount('breaking') === 7, 'thirteen changes: 5 safe, 1 warning, 7 breaking');
  G.expect(CT.units_schema_only === 0 && CT.units_contract === 1 && /FAIL/.test(CT.ci_verdict) && CT.ci_lines.length === 3, 'a diff of the schema alone finds no change of unit, the contract finds one, and the check fails the pull request');
  G.expect(ver('tip_cents').to === '1.3.0' && ver('email').to === '2.0.0' && ver('kiosk').to === '1.3.0', 'an optional column and a new enum value need a minor version, a dropped column a major one');
  G.expect(chg('dollars').breaks === 'finance' && chg('one row for each order line').breaks === 'finance, marketing' && chg('drop the column email').breaks === 'marketing', 'the unit change breaks finance, the grain breaks both, the dropped email breaks marketing');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Contracts and schema change', short: 'Contracts', blurb: 'A promise from the producer, a schema that sees part of the problem, and a version for each kind of change', minutes: 40,
    focus: ['ing'],
    goals: [
      'Write a **data contract**: fields, types, units, the key, rules, consumers, an owner and a **version**.',
      'Build a **JSON Schema** from it, and say which defects a schema can and cannot see.',
      'Tell a **safe**, a **warning** and a **breaking** change apart, and name the consumers that a change breaks.',
      'Fail a pull request whose **version number** does not match the kind of change.'
    ],
    say: 'A contract turns a habit into a promise. The orders team says what the feed contains, in a file, with a version, and a check holds every change to that promise. I built the schema from the file, ran it over 2,018 records, and then changed the contract thirteen ways.',
    scenes: [
      B.flow({
        id: 'm3-flow', t: 1, src: 'rec', title: 'A promise, a diff and the people who read it', g: 'contract', legend: true,
        steps: [
          { say: 'A contract is a file that the **producer** owns and the **consumers** rely on. A check reads it on every change. Press Next.', focus: ['own', 'con', 'ci', 'fin', 'mkt'], cap: 'A promise, written down, checked.' },
          { say: 'Step 1. The orders team writes the contract: **' + CT.fields + '** fields with types, units and rules, the key, the consumers, an owner and the version **' + CT.version + '**.', on: ['e1'], focus: ['own', 'con'], tags: ['tg_fields'], cap: 'The producer owns the promise.' },
          { say: 'Step 2. A **pull request** changes the file. The check compares the new version with the live one, field by field, and also compares the **version number** that the pull request asks for.', on: ['e2'], focus: ['con', 'ci'], tags: ['tg_pr'], cap: 'Every change is compared with the live version.' },
          { say: 'Step 3. The verdict names the **consumers** that the change would break: finance, marketing, or both. A breaking change needs a **major** version, and the build fails when the number is smaller.', on: ['e3', 'e4'], focus: ['ci', 'fin', 'mkt'], tags: ['tg_break'], cap: 'A change that breaks a reader is announced, not discovered.' }
        ]
      }),

      B.code({
        id: 'm3-code-yaml', t: 1, src: 'rec', title: 'orders.contract.yaml: the promise of the orders team', file: 'orders.contract.yaml', lang: 'yaml', code: YF,
        steps: [
          { say: 'The contract is a **YAML file in git**, next to the code that produces the feed. A change to it is a pull request. Press Next.', lines: null },
          { say: 'Who and what: the **name**, the **version**, an **owner** that a person can write to, the **grain** in one sentence and the **primary key**.', lines: G.span(YF, /^name: /, /^primary_key:/) },
          { say: 'What the feed promises about **time and size**: a maximum age, a minimum number of orders a day, and how long rows are kept. The first two are the thresholds of the monitors in mission 2.', lines: G.span(YF, /^freshness:/, /^retention_days:/) },
          { say: 'A field says more than a type. `customer_id` may be NULL (a guest) and is **required when the channel is app or web**. `store_id` says where its values must exist.', lines: G.span(YF, /^  customer_id:/, /^    description: Empty for a guest/) },
          { say: 'The **unit** is a field of its own: `amount_cents` is in **cents**. Without this line the unit lives in a sentence, and no tool reads sentences. `bits: 64` says how big the number can be.', lines: G.span(YF, /^  amount_cents:/, /^    description: The whole order/) },
          { say: '`email` is marked as **personal data**. Mission 5 uses that mark to decide who may read it.', lines: G.span(YF, /^  email:/, /^    description: The address/) },
          { say: 'The **consumers** and the columns that each one reads. This is what lets a check name **who** a change breaks.', lines: G.span(YF, /^consumers:/, /^  marketing:/) },
          { say: 'The **rules** of mission 2, with their severity. The contract says what is promised, and the gate checks it.', lines: G.span(YF, /^quality:/, /rule: amount_matches_payment/) }
        ],
        note: 'The file is plain YAML. The Open Data Contract Standard defines a shared layout for such a file, and a tool such as the data contract CLI reads it (docs). The fields of this course are simpler on purpose.'
      }),

      B.code({
        id: 'm3-code-schema', t: 1, src: 'rec', title: 'contract.py: a validator built from the contract', file: 'contract.py', lang: 'python', code: CF,
        steps: [
          { say: 'The program loads the YAML, builds a **JSON Schema** from it, and checks every record of the feed. Press Next.', lines: null },
          { say: '`to_schema` copies what a validator can check **one record at a time**: the type, the enum, the minimum, the pattern. The rule "required when the channel is app or web" becomes an `if` and a `then`.', lines: G.span(CF, /^def to_schema/, /^    return \{'\$schema'/) },
          { say: 'Each of the **' + n(CT.records) + '** records is validated, and the keyword that failed is counted. `Draft202012Validator` is the validator of **JSON Schema draft 2020-12**.', lines: G.span(CF, /^failed, keywords = /, /sorted\(keywords/) },
          { say: 'For each kind of planted defect, the program asks how many of its orders the schema **saw**, and writes down what the check would have needed.', lines: G.span(CF, /^NEEDS = /, /^    print\('catches:/) }
        ]
      }),

      B.term({
        id: 'm3-term-validate', t: 1, src: 'rec', title: 'A schema validates the feed',
        say: 'I ran `contract.py`. It builds the schema from the contract and validates every record. Then it says which defects the schema saw. Press Next.',
        lines: function () { return G.plain(runPart(/^contract:/, /^example: the same record/)); },
        after: 'The schema says **' + n(CT.valid) + '** of **' + n(CT.records) + '** records are valid and **' + CT.invalid + '** fail. It failed on four keywords: `enum` **' + CT.keywords.enum + '**, `type` **' + CT.keywords.type + '**, `pattern` **' + CT.keywords.pattern + '** and `minimum` **' + CT.keywords.minimum + '**. The last two lines show one record before and after two defects were added: the validator names **both**. The question is what it did **not** see.',
        afterKind: 'tip',
        doneSay: 'A schema is a check on one record at a time.'
      }),

      B.cmp({
        id: 'm3-cmp-catches', t: 1, src: 'rec', title: 'What a schema sees, and what it cannot',
        say: 'The feed has **' + F.defects + '** planted defects of **' + F.kinds + '** kinds. Press Next to see how many of each the schema saw, and what the rest needs.',
        cols: ['Defect', 'Planted', 'Seen by the schema', 'What it needs'],
        hl: 2,
        rows: seenRows.concat(blindRows).map(function (r) { return [r[0].replace(/_/g, ' '), String(r[1]), String(r[2]), r[3]]; }),
        steps: [
          { upto: seenRows.length, say: 'The schema sees **' + seenRows.length + '** kinds, **' + CT.seen_total + '** orders: a hole, a bad value, a wrong case, a space, an alias. Each one is visible in **one record**.' },
          { upto: seenRows.length + blindRows.length, say: 'It sees **0** of **' + blindRows.length + '** kinds, **' + blindSum + '** orders. A repeat needs **another row**, an orphan store needs **another table**, a payment needs **another system**, and the unit change needs the **history** of the amounts. Mission 2 has the checks for them.' }
        ]
      }),

      B.widget({ id: 'm3-lab', kind: 'contractlab', t: 1, src: 'rec', title: 'Lab: safe, warning or breaking' }),

      B.term({
        id: 'm3-term-change', t: 1, src: 'rec', title: 'Thirteen changes, a version and a failed pull request',
        say: 'The second half of the program changes the contract thirteen ways and classifies each change, then checks a pull request. Press Next.',
        lines: function () { return G.plain(runPart(/^change: add the optional/, /^ci: FAIL/)); },
        after: 'Of **13** changes, **' + verdictCount('safe') + '** are safe, **' + verdictCount('warn') + '** is a warning and **' + verdictCount('breaking') + '** are breaking, and each one names the consumers it breaks. The **grain** change breaks **finance and marketing**. A diff of the schema alone found **' + CT.units_schema_only + '** changes in the move from cents to dollars, and the contract, which has a `unit`, found **' + CT.units_contract + '**. The last three lines are a pull request that drops `email` and asks for **1.3.0**: the check says it needs **2.0.0**, and fails.',
        afterKind: 'tip',
        doneSay: 'The version number is part of the change.'
      }),

      B.code({
        id: 'm3-code-diff', t: 2, src: 'rec', title: 'contract.py: classify a change, and check the version', file: 'contract.py', lang: 'python', code: CF,
        steps: [
          { say: 'The second half of the file. Press Next.', lines: null },
          { say: '`diff` compares two contracts from the point of view of a **consumer built against the old one**. A field that is gone breaks it. A new field does not. A narrower type or a NULL where there was none breaks it. A new enum value is a **warning**.', lines: G.span(CF, /^def diff\(/, /^    return out$/) },
          { say: 'The thirteen changes, each one a small edit of a copy of the contract. They are the cases that come up in real life: add, drop, rename, widen, narrow, retype, a new value, a new unit, a new grain.', lines: G.span(CF, /^CASES = \[/, /^    print\('change:/) },
          { say: 'The **grain** is special: a new key changes what a row **means**, so it breaks every consumer, whatever columns they read.', lines: G.span(CF, /^    grain = /, /^    hit = /) },
          { say: '`next_version` follows the usual rule: **breaking** needs a major number, an addition needs a minor one, and a change to the text alone needs a patch.', lines: G.span(CF, /^def next_version/, /^    return '%d\.%d\.0' % \(major, minor \+ 1\)/) },
          { say: 'The check in the pull request: compare, work out the version that the change needs, and **fail** when the pull request says less.', lines: G.span(CF, /^proposed = edit/, /^print\('ci: %s' % /) }
        ]
      }),

      B.bug({
        id: 'm3-bug-unit', t: 1, q: 'A contract has no `unit`. The orders team changes the feed from cents to dollars, and no check complains. Click the line that hides the unit.',
        file: 'orders.contract.yaml', lang: 'yaml',
        code: '  amount_cents:\n    type: integer\n    minimum: 1\n    description: The whole order, in whole cents.\n',
        bad: [4],
        hint: 'Who can read this line, a person or a program?',
        why: 'The unit is in a **sentence**, and no tool reads sentences. A diff of the schema alone found **' + CT.units_schema_only + '** changes in the move to dollars, because the type is still an integer. With `unit: cents` in the contract, the diff found **' + CT.units_contract + '**, and named **finance** as the consumer that breaks.',
        fix: '  amount_cents:\n    type: integer\n    minimum: 1\n    unit: cents\n    description: The whole order, tax included.\n',
        cheer: 'If a tool should check it, put it in a field.'
      }),

      B.bug({
        id: 'm3-bug-version', t: 1, q: 'A pull request drops the `email` column of the contract. Click the line that must change before the check passes.',
        file: 'pull request diff', lang: 'yaml',
        code: '-version: 1.2.0\n+version: 1.3.0\n fields:\n-  email:\n-    type: string\n-    pii: true\n',
        bad: [2],
        hint: 'What version does a removed column need?',
        why: 'A column that is gone breaks every consumer that reads it, and **marketing** reads `email`. The check printed **' + CT.ci_lines[1] + '** and then **' + CT.ci_verdict + '**. A breaking change needs a **major** version, so the line must say `2.0.0`, and marketing needs time to move before the old version is switched off.',
        fix: '-version: 1.2.0\n+version: 2.0.0\n fields:\n-  email:\n-    type: string\n-    pii: true\n',
        cheer: 'A major version is a warning that people can read.'
      }),

      B.quiz({
        id: 'm3-q1', t: 1,
        q: 'The producer adds the value **kiosk** to the `channel` enum. What is it?',
        opts: [
          { t: 'A warning: nobody breaks at the schema level, and a `CASE` with no `ELSE` sees NULL', fb: '' },
          { t: 'Safe: a new value cannot hurt', fb: 'A consumer with a `CASE` over the three known values gets NULL for a kiosk order, and revenue by channel loses a share.' },
          { t: 'Breaking: it needs a new major version', fb: 'No consumer fails to read the column. The recording says **warn** and asks for a minor version.' },
          { t: 'Not a contract change at all', fb: 'The enum is part of the promise, and a reader can rely on it.' }
        ],
        ok: 0, why: 'The recording classified it as **' + chg('kiosk').verdict + '**: "' + chg('kiosk').why + '". It breaks **nobody** by name, and it still needs a **minor** version, **' + ver('kiosk').from + ' to ' + ver('kiosk').to + '**, and a message to the consumers.'
      }),

      B.quiz({
        id: 'm3-q2', t: 1,
        q: 'Which version number does **dropping a column** need, when the live version is **' + CT.version + '**?',
        opts: [
          { t: ver('email').to, fb: '' },
          { t: ver('tip_cents').to, fb: 'That is the number for adding a column that nobody reads yet.' },
          { t: '1.2.1', fb: 'A patch is for a change in the text, for example a better description.' },
          { t: 'The same version, with a note', fb: 'A reader cannot see a note in a build. A number is what a check can compare.' }
        ],
        ok: 0, why: 'A **breaking** change needs a **major** version: **' + ver('email').from + ' to ' + ver('email').to + '**. An addition needs a minor one, **' + ver('tip_cents').from + ' to ' + ver('tip_cents').to + '**.'
      }),

      B.quiz({
        id: 'm3-q3', t: 1,
        q: 'The **same order loaded twice** is a defect of the feed. Can a JSON Schema find it?',
        opts: [
          { t: 'No: a repeat is a fact about two rows, and a schema reads one record at a time', fb: '' },
          { t: 'Yes: set `uniqueItems` on the feed', fb: '`uniqueItems` works inside one array in one document. Two loads on two days are two documents.' },
          { t: 'Yes: mark `order_id` as the primary key', fb: 'The key is a promise in the contract. A validator on one record cannot test it.' },
          { t: 'Yes, with a stricter `type`', fb: 'The type of each repeated row is fine.' }
        ],
        ok: 0, why: 'The schema saw **0** of the **' + CAT.rows.filter(function (r) { return r[0] === 'duplicate'; })[0][1] + '** repeats. It saw **' + CT.seen_total + '** orders of **' + F.defects + '**, and the other **' + blindSum + '** need another row, another table, another system or the history.'
      }),

      B.order({
        id: 'm3-ord', t: 2, q: 'Put the steps of a safe change to a contract in order.',
        items: ['Open a pull request that changes the contract and the version', 'The check compares it with the live version and names the consumers it breaks', 'The owners of those consumers are told, with a date', 'Both versions are served for a period, so the consumers can move', 'The old version is switched off, and the contract says so'],
        why: 'The check comes **before** anybody merges, and the people come **before** the switch-off. A period with both versions is what turns a breaking change into a planned one.'
      }),

      B.cmp({
        id: 'm3-cmp-where', t: 2, src: 'docs', title: 'Where a contract can live',
        say: 'The file in this course is one way. Press Next to read four common ones, with what each enforces.',
        cols: ['Form', 'What it describes', 'What enforces it'],
        hl: 1,
        rows: [
          ['A YAML file in git, as in this course', 'Fields, types, units, rules, consumers, an owner and a version', 'A check in the pull request: the diff and the version number'],
          ['A dbt model contract', 'The column names and data types of a model, with constraints', 'dbt stops the build when the model does not match the contract (docs)'],
          ['A schema registry for Avro, Protobuf or JSON Schema', 'The shape of a message on a topic', 'The registry refuses a schema that breaks the compatibility mode: backward, forward or full (docs)'],
          ['The Open Data Contract Standard', 'A shared layout for a contract file', 'Tools read the file and generate checks (docs)']
        ],
        steps: [
          { upto: 2, say: 'The first two keep the contract **with the code**, and fail a build. The strength of both is that nobody can merge a change that the check refuses.' },
          { upto: 4, say: 'The last two are about **streams** and about a **shared format**. A registry works on messages as they are written, and a standard lets two companies read the same file. None of them runs in this course.' }
        ]
      }),

      B.decide({
        id: 'm3-dec', t: 2, src: 'docs', title: 'Decision: the orders team wants to rename amount_cents to amount. How?',
        scenario: 'Finance reads `amount_cents` in a revenue dashboard and in two scheduled exports. Marketing does not read it. The orders team wants a cleaner name, and a release is due in two weeks.',
        opts: [
          { t: 'Add `amount` next to `amount_cents`, tell finance, remove the old column after finance has moved', d: 'Nobody breaks, and the contract shows both columns for a period with a date for the end.', lose: 'Two columns for a while, and somebody has to remember to remove the old one.' },
          { t: 'Rename it in the release and tell finance the same day', d: 'The cleanest result, in the least time.', lose: 'The recording says what that is: **breaking**, **breaks finance**, and a major version. The dashboard and the exports fail on the day of the release.' },
          { t: 'Never rename a column', d: 'No consumer ever breaks.', lose: 'The names that were wrong in year one stay for ever, and people learn to distrust the names.' }
        ],
        pick: 0,
        why: 'A rename is a **drop plus an add**, and the recording classified it as breaking for **finance**. Adding the new column first, moving the readers, then removing the old one splits one breaking change into two safe ones. The choice itself is a design judgement from documentation.',
        when: 'When the only consumer is the same team and it can change both sides in one release, a rename in one step is fine.'
      }),

      B.incident({
        id: 'm3-inc', t: 1, src: 'rec', title: 'Incident: the weekly marketing email failed, and the orders team says it changed nothing important', time: '06:45',
        alert: '**The weekly marketing email did not go out. The job fails with "column email not found" on the orders feed.** The orders team released version 1.3.0 of the feed on Friday. It removed `email`, because "nobody uses it". There is no check on contract changes in the pull requests.',
        clues: ['The error names a column that is gone', 'The change was merged as a minor version', 'The contract lists marketing as a reader of `email`'],
        opts: [
          { t: 'Restore the column, add the contract check to the pull request, and agree a major version and a date with marketing', fb: '' },
          { t: 'Tell marketing to read the email from another table', fb: 'There is no other table, and the owner of the feed has not been asked.' },
          { t: 'Rerun the job until it works', fb: 'The column is gone. A rerun cannot bring it back.' },
          { t: 'Remove `email` from the marketing job', fb: 'The email is what the job sends to.' }
        ],
        best: 0,
        why: 'The recording shows what the check says about this exact change: **' + CT.ci_lines[1] + '**, then **' + CT.ci_verdict + '**. The contract lists **marketing** as a reader of `email`, so the break could have been **named before the merge**.',
        checks: [
          ['Read the error', 'A column of the feed is gone.'],
          ['Read the contract', 'Marketing reads it. The file was never updated.'],
          ['Restore the feed', 'Put the column back, or serve both versions.'],
          ['Close the gap', 'A check in the pull request that compares the contract and the version.']
        ],
        tell: 'A release of the orders feed removed a column that marketing reads, and nothing checked the change. I restored the column, and I added a check to the pull request: it compares the contract with the live version, names the consumers that a change breaks, and fails when the version number is too small for the kind of change.',
        prevent: ['Put the **consumers** in the contract', 'Check the **diff and the version** in the pull request', 'Serve **both versions** for a period']
      }),

      B.qa({
        id: 'qa-contract', t: 1, tag: 'Quality', secs: 60,
        q: 'What is a data contract, and what does it contain?',
        pts: ['A promise from the producer to the consumers', 'Fields, types, units, key, rules', 'An owner and a version', 'A check that holds changes to it'],
        short: 'A **data contract** is an agreement, in a file, between the team that **produces** a dataset and the teams that **read** it. Mine for the orders feed has **' + CT.fields + '** fields with types, **units** and rules, the grain and the primary key, a maximum age and a minimum volume, the **consumers** and the columns each one reads, the quality rules with their severity, an **owner** and a **version**. Its value is the **check**, not the file: a pull request that changes the contract is compared with the live version, and the build fails when the change breaks a consumer or the version number is too small. In my run the check classified **13** changes, **' + verdictCount('breaking') + '** of them breaking, and failed a pull request that dropped `email` under **1.3.0**.',
        fu: [['Who owns it?', 'The producer, because only the producer can keep the promise. The consumers review a change to it.'], ['Is it the same as a schema?', 'A schema is the part that a validator can check on one record. A contract also holds the unit, the grain, the owner, the consumers and the rules.']],
        trap: 'Describing a document that nobody checks.',
        real: 'Describe a contract or an agreement that you worked with, and what enforced it.'
      }),

      B.qa({
        id: 'qa-breaking', t: 1, tag: 'Quality', secs: 60,
        q: 'How do you tell a breaking change from a safe one?',
        pts: ['Think of a consumer built on the old version', 'Gone, narrower, nullable: breaking', 'A new optional column: safe', 'Unit and grain: breaking'],
        short: 'I ask what happens to a **consumer that was built against the old version**. A column that is gone, a type that is narrower, a NULL where there was none, a **unit** that changed, a **grain** that changed: **breaking**. A new column that nobody reads yet, a wider number, a value that will no longer come: **safe**. A new value in an enum is a **warning**, because a `CASE` with no `ELSE` sees NULL. In my run **13** changes gave **' + verdictCount('safe') + '** safe, **' + verdictCount('warn') + '** warning and **' + verdictCount('breaking') + '** breaking, each with the consumers named. The two that a schema alone does not see are the **unit**, cents to dollars, and the **grain**, which broke both finance and marketing.',
        fu: [['What if you do not know the consumers?', 'Then you cannot call anything safe. Lineage from mission 4 gives you the readers, and a contract that lists them keeps them current.'], ['Is a rename safe?', 'No. A rename is a drop and an add, so the old name breaks every reader.']],
        trap: 'Saying that adding a column is always safe.',
        real: 'Describe a change that broke a reader, and how you found out.'
      }),

      B.qa({
        id: 'qa-schema-limits', t: 2, tag: 'Quality', secs: 60,
        q: 'What can a schema validation not catch?',
        pts: ['One record at a time', 'Repeats, joins, other systems', 'Units and meaning', 'Data that changes over time'],
        short: 'A schema validates **one record at a time**, so it cannot see anything that needs more. In my run it said **' + CT.invalid + '** of **' + n(CT.records) + '** records failed, and it saw **' + CT.seen_total + '** of the **' + F.defects + '** planted defects. It saw **0** of the **' + CAT.rows.filter(function (r) { return r[0] === 'duplicate'; })[0][1] + '** repeated orders, which need another row, **0** of the **' + CAT.rows.filter(function (r) { return r[0] === 'orphan_store'; })[0][1] + '** orders with a store that does not exist, which need another table, **0** of the payment mismatches, which need another system, and **0** of the **' + F.truth.unit_change + '** amounts in the wrong unit, which need the history of the data. A schema is the cheap first layer, and the gate, the reconciliation and the drift check from mission 2 are the rest.',
        fu: [['So is a schema worth it?', 'Yes. It found **' + CT.seen_total + '** orders for almost no effort, and it runs on a stream before the data is even stored.'], ['Where does a unit go?', 'In a field of the contract, so that a diff can see a change, and in a check on the distribution, so that a wrong value can be seen.']],
        trap: 'Believing that a valid record is a correct one.',
        real: 'Describe a defect that a schema or a type could not catch.'
      }),

      B.qa({
        id: 'qa-contract-owner', t: 3, tag: 'Quality', secs: 60,
        q: 'Who owns a data contract, and who enforces it?',
        pts: ['The producer owns it', 'The consumers review changes', 'A check in CI enforces it', 'A person answers when it fails'],
        short: 'The **producer** owns it, because only the producer can keep the promise. In mine the `owner` field is a team address. The **consumers** are named in the file and review a change to it, since a change affects them. A **check in the pull request** enforces it: it compared the new contract with the live one and printed **' + CT.ci_lines[1] + '**, then **' + CT.ci_verdict + '**. A tool cannot decide what to do when a contract is **broken in production**, so the file also names a **person or a team** that answers. Without those two, a contract is a document that people stop reading after a quarter, which is why I keep the check in the pull request and the owner in the file.',
        fu: [['What if the producer does not want one?', 'Start with a read-only one that you write for them from the data, show them the breaks that it finds, and offer to hand it over.'], ['Does it slow the producer?', 'A little, for a breaking change. That is the point. For a safe change the check is a green tick.']],
        trap: 'A contract that the consumers write and nobody agrees to.',
        real: 'Describe a time when you had to negotiate a change with another team.'
      }),

      B.recap({
        id: 'm3-recap', n: 3, badge: 'Contract Writer', color: '#2DD4BF',
        pts: [
          'A **contract** is a file that the producer owns: fields, types, **units**, the grain and key, rules, consumers, an owner and a **version**.',
          'A **schema** sees one record at a time: **' + CT.seen_total + '** of **' + F.defects + '** planted defects, and **0** of the **' + blindSum + '** that need another row, table, system or history.',
          'A change is **safe** (' + verdictCount('safe') + '), a **warning** (' + verdictCount('warn') + ') or **breaking** (' + verdictCount('breaking') + '), and a check **names the consumers** that it breaks.',
          'A **unit** in a field is visible to a diff: **' + CT.units_contract + '** change found against **' + CT.units_schema_only + '** by the schema alone.',
          'The version matches the change: **' + ver('tip_cents').to + '** for an addition, **' + ver('email').to + '** for a break, and the pull request **fails** when it does not.'
        ],
        lines: [
          'I write a promise that a program can check.',
          'I say who a change breaks before I merge it.',
          'I know what a schema cannot see.'
        ]
      })
    ]
  });
})();
