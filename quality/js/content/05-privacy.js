/* Mission 5: privacy and access. privacy.py ran in DuckDB: it found personal data by the name and by the value of a column, replaced an email with a keyed token, attacked a plain hash, measured k-anonymity, erased one customer from every table, applied a retention rule, and masked a column for an analyst. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var PV = C('privacy'), LI = C('lineage'), F = C('feed'), PF = G.file('privacy.py');
  var PII = G.table('privacy.pii'), KT = G.table('privacy.k'), VW = G.table('privacy.views');
  var PRUN = X('privacy.run').split('\n');
  function runPart(from, to) {
    var a = -1, b = -1, i;
    for (i = 0; i < PRUN.length && a < 0; i++) if (from.test(PRUN[i])) a = i;
    for (i = a; i < PRUN.length; i++) if (to.test(PRUN[i])) b = i;
    if (a < 0 || b < 0) throw new Error('privacy.run has no lines from ' + from + ' to ' + to);
    return 'python privacy.py\n' + PRUN.slice(a, b + 1).join('\n');
  }
  var k = function (i) { var r = KT.rows[i]; return { level: r[0], groups: r[1], smallest: r[2], largest: r[3], below: r[4] }; };
  var K0 = k(0), K1 = k(1), K2 = k(2), K3 = k(3);
  var piiRow = function (col) { var r = PII.rows.filter(function (x) { return x[0] === col; })[0]; if (!r) throw new Error('no pii row ' + col); return { byName: r[1], byValue: r[2], of: r[3] }; };
  var note = piiRow('support_notes.note'), mail = piiRow('raw_orders.email');
  var viewRow = function (who, id) { var r = VW.rows.filter(function (x) { return x[0] === who && x[1] === id; })[0]; if (!r) throw new Error('no view row ' + who + ' ' + id); return r[2]; };
  var EL = LI.notify, imp = G.row('lineage.impact', 'customer_id');
  var NAMED = PII.rows.filter(function (r) { return r[1] !== 'nothing'; }).length, ONLYVAL = PII.rows.length - NAMED;
  var NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  function nw(c) { return c >= 0 && c < NUMW.length ? NUMW[c] : n(c); }
  G.expect(PII.rows.length === 7 && NAMED === 6 && ONLYVAL === 1, 'the names find six of the seven columns, and only the values find the seventh');
  G.expect(PV.token === 'b540e45fd97e060b' && PV.token_other_key !== PV.token && PV.join_email === 1839 && PV.join_token === 1839, 'the token joins as well as the email, and another key gives another token');
  G.expect(PV.plain_found === 200 && PV.plain_total === 200 && PV.keyed_found === 0 && PV.guesses === 1000, 'a plain hash falls to 1,000 guesses, 200 of 200, and a keyed token 0');
  G.expect(K0.groups === 200 && K0.smallest === 1 && K0.below === 200 && K1.groups === 25 && K1.smallest === 5 && K1.below === 26 && K2.groups === 15 && K2.smallest === 5 && K2.below === K1.below && K3.groups === 5 && K3.smallest === 40 && K3.below === 0 && PV.k_removed === 5 && PV.k_left === 174, 'k-anonymity: 200 groups of 1, then 25, 15 and 5 groups, 5 groups removed leave 174 people');
  G.expect(PV.erase_before.customers_pii === 1 && PV.erase_before.raw_orders === 10 && PV.erase_before.support_notes === 3 && PV.erase_before.customer_ltv === 1 && PV.erase_after.support_notes === 1 && PV.erase_after.customer_ltv === 1 && PV.erase_final === 'nothing found', 'erasure: four tables before, two places left after the deletes, nothing after the rebuild and the scrub');
  G.expect(PV.retention_before === 59 && PV.retention_deleted === 14 && PV.retention_after === 45 && viewRow('analyst', 1) === 'c***@mail.example' && viewRow('steward', 1) === 'customer14@mail.example', 'retention deletes 14 of 59 notes, and the analyst view masks the email');
  G.expect(mail.byName === 'email' && /^email 1839/.test(mail.byValue) && note.byName === 'nothing' && /email 4/.test(note.byValue) && /phone 3/.test(note.byValue) && imp.columns_by_column_lineage === 2 && imp.tables_with_those_columns === 2 && /marketing-analytics/.test(EL), 'the notes are found by value only, and customer_id reaches 2 columns in 2 tables');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Privacy and access', short: 'Privacy', blurb: 'Find personal data, tokens that still join, groups of eight, erasure in every copy, and a mask for the analyst', minutes: 42,
    focus: ['mon'],
    goals: [
      'Find **personal data** by the name of a column and by the values in it.',
      'Replace an email with a **keyed token** that still joins, and see why a plain hash does not hold.',
      'Measure **k-anonymity**, and raise it until nobody sits in a small group.',
      '**Erase** one customer from every copy and prove it, and **mask** a column for the people who should not read it.'
    ],
    say: 'Quality asks whether data is right. Privacy asks who may see it. I ran both questions on the same Brewline tables: I found the emails by name and by value, hid them with a token, attacked the token, grouped people until nobody was alone, and then erased one customer and searched for what was left.',
    scenes: [
      B.flow({
        id: 'm5-flow', t: 1, src: 'rec', title: 'Source tables, three treatments, and one request that goes back', g: 'privacy', legend: true,
        steps: [
          { say: 'Personal data enters the warehouse as an email, a phone number, a postcode and free text. First you **find** it: I scanned the columns by name and by value, and the notes column showed up only by its **values**. Press Next.', focus: ['src', 'tok', 'msk', 'kan', 'ana', 'ers'], tags: ['tg_scan'], cap: 'Find it before you protect it.' },
          { say: 'Step 1. A **keyed token** replaces the email. Orders still join to customers: **' + n(PV.join_email) + '** rows on the email and **' + n(PV.join_token) + '** on the token. Against **' + n(PV.guesses) + '** guessed addresses a plain hash falls **' + PV.plain_found + ' of ' + PV.plain_total + '** times, and a keyed token **' + PV.keyed_found + '**.', on: ['e1', 'e2'], focus: ['src', 'tok', 'ana'], tags: ['tg_token'], cap: 'A token joins. A plain hash can be guessed.' },
          { say: 'Step 2. A **masking view** shows an analyst `' + viewRow('analyst', 1) + '` and shows a steward the whole address. The table is the same. The view decides what each role reads.', on: ['e3', 'e4'], focus: ['src', 'msk', 'ana'], cap: 'The same table, two views of it.' },
          { say: 'Step 3. **Groups.** Postcode and year of birth make **' + K0.groups + '** groups for **200** people. Three digits and a decade make **' + K1.groups + '**, and **' + K1.below + '** people still sit in a group of fewer than 8. Dropping the small groups leaves **' + PV.k_left + '**.', on: ['e5', 'e6'], focus: ['src', 'kan', 'ana'], tags: ['tg_group'], cap: 'Nobody is alone in a group.' },
          { say: 'Step 4. **Erasure.** A request for customer 17 goes back through every copy: the source, the tables that were built from it, and the free text. After the deletes, **2** places still held the customer. After the rebuild and the scrub, **' + PV.erase_final + '**.', on: ['e7', 'e8'], focus: ['ers', 'ana', 'src'], tags: ['tg_gone'], cap: 'Prove it by searching again.' }
        ]
      }),

      B.term({
        id: 'm5-term-pii', t: 1, src: 'rec', title: 'Where is the personal data?',
        say: 'I ran `privacy.py`. The first part scans every column of three tables, **by its name** and **by what is in it**. Press Next to read what it found.',
        lines: function () { return G.plain(runPart(/^pii:/, /^pii: support_notes/)); },
        after: 'The name finds `email`, `phone`, `postcode`, `name` and `birth_year`. The values find more, and miss some. `customers_pii.name` and `birth_year` have **no pattern** to match, so only the name gives them away. `support_notes.note` has **no telling name** and holds **' + note.byValue.replace('email ', '').replace(', phone ', ' emails and ') + ' phone numbers** in **' + note.of + '**: free text is where personal data hides. In `raw_orders.email`, **' + n(+mail.byValue.replace('email ', '')) + '** values look like addresses, and the other **14** are the bad emails of mission 1.',
        afterKind: 'tip',
        doneSay: 'Scan the names, and scan the values.'
      }),

      B.code({
        id: 'm5-code-pii', t: 1, src: 'rec', title: 'privacy.py: scan by name and by value', file: 'privacy.py', lang: 'python', code: PF,
        steps: [
          { say: 'One Python file in five parts: find, token, groups, erase and mask. Press Next for the first.', lines: null },
          { say: 'The tables of people. `customers_pii` has 200 customers with an email, a phone number, a postcode and a year of birth. `support_notes` is **free text**, and now and then a customer types an email or a phone number into it.', lines: G.span(PF, /^PREFIX = /, /^con\.executemany\("INSERT INTO support_notes/) },
          { say: 'Two lists of patterns. **By name**: a column called `email` or `phone`. **By value**: a regular expression for an address, a phone number and a postcode. Names find the obvious, and values find what a name does not say.', lines: G.span(PF, /^BY_NAME = /, /^BY_VALUE = /) },
          { say: 'The scan walks every column of every table. A text column is read and each value is tested. A number column is **not scanned**, so `birth_year` is found by name only.', lines: G.span(PF, /^for table in /, /print\('pii: /) }
        ],
        note: 'A real scan reads a sample of each column and reports a score. Cloud tools offer the same thing as a service (docs). A pattern gives false positives, such as an order number that looks like a phone number, so a person confirms the list.'
      }),

      B.bug({
        id: 'm5-bug-scan', t: 1, q: 'A scan looks for personal data. Click the line that misses the free text of the support notes.',
        file: 'scan.py', lang: 'python',
        code: 'PII_NAMES = ["email", "phone", "name", "postcode", "birth"]\nfor col in columns:\n    if any(p in col for p in PII_NAMES):\n        flag(col)\n',
        bad: [3],
        hint: 'What is the name of the column that holds the notes?',
        why: 'The column is called `note`, and no pattern of names matches it. In the recording it holds **' + note.byValue + '** in **' + note.of + '**. A scan by name found **' + note.byName + '** there, and a scan of the **values** found the emails and the phone numbers. Do both, and let a person confirm the list.',
        fix: 'PII_NAMES = ["email", "phone", "name", "postcode", "birth"]\nPII_VALUES = [r"[^@\\s]+@[^@\\s]+\\.[a-z]+", r"\\+?\\d[\\d -]{7,}\\d"]\nfor col in columns:\n    by_name = any(p in col for p in PII_NAMES)\n    by_value = any(re.search(rx, v) for v in sample(col) for rx in PII_VALUES)\n    if by_name or by_value:\n        flag(col)\n',
        cheer: 'A name says what a column should hold. The values say what it holds.'
      }),

      B.widget({ id: 'm5-lab-hash', kind: 'hashlab', t: 1, src: 'rec', title: 'Lab: a plain hash and a keyed token' }),

      B.term({
        id: 'm5-term-token', t: 1, src: 'rec', title: 'A token that joins, and an attack on a plain hash',
        say: 'The second part replaces an email with a **token** from a keyed hash, joins on it, and then plays an attacker with a list of guesses. Press Next.',
        lines: function () { return G.plain(runPart(/^token: customer17/, /^attack: the same guesses/)); },
        after: 'The orders joined to the customers on the token gave **' + n(PV.join_token) + '** rows, the same as on the email. The same address with **another key** gives `' + PV.token_other_key + '`, so two environments with two keys cannot be joined, and that is often the goal. The attacker guessed **' + n(PV.guesses) + '** addresses of the form `customerN@mail.example`: plain SHA-256 hashes fell **' + PV.plain_found + ' of ' + PV.plain_total + '**, and the keyed tokens **' + PV.keyed_found + '**. The key is the whole difference, and the key in this program is for the lesson only.',
        afterKind: 'tip',
        doneSay: 'A hash hides nothing from someone who can guess.'
      }),

      B.code({
        id: 'm5-code-token', t: 2, src: 'rec', title: 'privacy.py: a keyed token and its attack', file: 'privacy.py', lang: 'python', code: PF,
        steps: [
          { say: 'The token part of the same file. Press Next.', lines: null },
          { say: 'The key. In the file it is a constant for the lesson. In production it lives in a **secret store**, and only the job that writes tokens can read it.', lines: G.span(PF, /^KEY = /) },
          { say: 'A token is an **HMAC-SHA256** of the lower-case email, cut to 16 hex characters. A table maps each email to its token, and two views use it. An analyst joins on `email_token` and never sees an address.', lines: G.span(PF, /^token = lambda/, /^con\.execute\('CREATE VIEW customers_t/) },
          { say: 'The join is checked: orders to customers on the **email**, and on the **token**. Both give the same number of rows, so the token loses nothing that the join needs.', lines: G.span(PF, /^raw_join = /, /^print\('token: orders joined/) },
          { say: 'The **attacker** knows the pattern of the addresses and tries 1,000 of them. Against plain SHA-256 hashes every guess that is right matches. Against tokens it needs the **key**.', lines: G.span(PF, /^# somebody who knows the pattern/, /^print\('attack: the same guesses/) }
        ],
        note: 'The token has 16 hex characters, 64 bits, which is plenty for 200 customers and enough to avoid a clash for a few million. Pick the length from the number of values and the risk of a clash that you accept.'
      }),

      B.quiz({
        id: 'm5-q1', t: 1,
        q: 'Why is a **plain SHA-256** of an email not a safe way to hide it?',
        opts: [
          { t: 'Anyone who can guess the address can hash the guess and compare', fb: '' },
          { t: 'SHA-256 can be run backwards', fb: 'It cannot. The attack never runs it backwards: it hashes guesses forward.' },
          { t: 'The hash is too short', fb: 'A 64-character hash is long. The weakness is the small set of likely inputs.' },
          { t: 'A hash cannot be used in a join', fb: 'It joins well, which is why people use it. It joins for the attacker too.' }
        ],
        ok: 0, why: 'Emails have **a pattern**. **' + n(PV.guesses) + '** guesses found **' + PV.plain_found + ' of ' + PV.plain_total + '** plain hashes, and **' + PV.keyed_found + '** keyed tokens. A secret **key** is what the attacker lacks.'
      }),

      B.widget({ id: 'm5-lab-k', kind: 'privlab', t: 1, src: 'rec', title: 'Lab: groups of people, and k' }),

      B.term({
        id: 'm5-term-k', t: 2, src: 'rec', title: 'How many people share a postcode and a birth year',
        say: 'The third part groups the **200** customers by the columns that could identify them together. This team has a rule: nobody may sit in a group of **fewer than 8**. Press Next.',
        lines: function () { return G.plain(runPart(/^k: postcode and year/, /^k: 3 digits and the decade, with/)); },
        after: 'The raw pair gives **' + K0.groups + '** groups of **1**: everyone is unique. Three digits and a decade give **' + K1.groups + '** groups, the smallest with **' + K1.smallest + '** people, so **k is ' + K1.smallest + '**, and **' + K1.below + '** people still sit in a group below 8. Twenty years give **' + K2.groups + '** groups and the same **' + K2.below + '** people at risk. Three digits alone give **' + K3.groups + '** groups of **' + K3.smallest + '**, and nothing about age is left. The last line drops the small groups: **' + PV.k_removed + '** groups go and **' + PV.k_left + '** people stay.',
        afterKind: 'tip',
        doneSay: 'Every step of safety costs detail.'
      }),

      B.code({
        id: 'm5-code-k', t: 2, src: 'rec', title: 'privacy.py: count the people in each group', file: 'privacy.py', lang: 'python', code: PF,
        steps: [
          { say: 'The group part of the file. Press Next.', lines: null },
          { say: 'Four levels, the exact pair first and the coarsest last. Each one is a `GROUP BY` list: postcode and year, then the first 3 digits and a decade, then 20 years, then 3 digits alone. `K = 8` is the rule of the team.', lines: G.span(PF, /^LEVELS = /, /^K = 8/) },
          { say: 'For each level: how many groups, the **smallest** group, which is k, the largest, and the number of **people in a group below K**.', lines: G.span(PF, /^for label, grp in LEVELS/, /print\('k: %s \| groups/) },
          { say: 'To release the table, the groups below K are **removed**. The count shows what the guarantee costs.', lines: G.span(PF, /^grp = LEVELS\[1\]\[1\]/, /^print\('k: 3 digits and the decade/) }
        ],
        note: 'k-anonymity stops someone from picking out one row from the quasi-identifiers. It does not stop someone who knows a fact about **the whole group**, for example that everyone in it has the same illness. Stronger models exist, and they cost more data (docs).'
      }),

      B.quiz({
        id: 'm5-q2', t: 2,
        q: 'The rule is **k of at least 8**. With 3 digits of the postcode and the decade, the smallest group has **' + K1.smallest + '** people and **' + K1.below + '** people sit in a group below 8. What do you do?',
        opts: [
          { t: 'Remove the small groups, or coarsen the age further, and say what each costs', fb: '' },
          { t: 'Release it: the smallest group has 5 people, so it is anonymous', fb: 'The team rule is 8. And k of 5 means that a person is one of 5, which is not nothing.' },
          { t: 'Hash the postcode', fb: 'A hash of a five-digit postcode has 100,000 possible inputs, and an attacker tries them all.' },
          { t: 'Drop the age column and keep the exact postcode', fb: 'The exact postcode alone is nearly as unique as postcode and birth year.' }
        ],
        ok: 0, why: 'Removing the groups below 8 deleted **' + PV.k_removed + '** groups and left **' + PV.k_left + '** of **200** people. Using **3 digits only** made **' + K3.groups + '** groups of **' + K3.smallest + '** and kept no age at all. The right level is the one that your **question** can live with.'
      }),

      B.term({
        id: 'm5-term-erase', t: 1, src: 'rec', title: 'Erase one customer from every table, and look again',
        say: 'The fourth part answers a request: **erase customer 17**. It searches every table for the id and for the words, deletes, and then searches again. Press Next.',
        lines: function () { return G.plain(runPart(/^erase: customer 17 before/, /^retention:/)); },
        after: 'Before: **4** tables hold the customer: `customers_pii` **1**, `raw_orders` **' + PV.erase_before.raw_orders + '** orders, `support_notes` **' + PV.erase_before.support_notes + '**, and the derived table `customer_ltv` **1**. The deletes ran, and a second search still found **2** places: **' + PV.erase_after.support_notes + '** note and `customer_ltv`. The note belongs to **customer 18**, who wrote "link this account to customer17@mail.example". After the rebuild and the scrub the search says **' + PV.erase_final + '**. The orders were made anonymous, not deleted: finance keeps the amounts.',
        afterKind: 'tip',
        doneSay: 'You prove an erasure by searching again.'
      }),

      B.code({
        id: 'm5-code-erase', t: 2, src: 'rec', title: 'privacy.py: delete, search again, then retention and a mask', file: 'privacy.py', lang: 'python', code: PF,
        steps: [
          { say: 'The last two parts of the file. Press Next.', lines: null },
          { say: '`find` looks for the customer **everywhere**: by the id, and in the text columns by the email and the phone number. The result is a count for each table, and an empty result is the proof.', lines: G.span(PF, /^def find\(/, /^    return hits$/) },
          { say: 'The deletes. `customers_pii` loses the row. `raw_orders` keeps the orders and loses the id and the email, because finance needs the amounts. `support_notes` loses the notes **of** the customer.', lines: G.span(PF, /^print\('erase: customer 17 before/, /^print\('erase: customer 17 after the deletes/) },
          { say: 'The search finds **two** places that the deletes missed: a **derived table**, `customer_ltv`, and a note of **another customer** that mentions this one. Rebuild the table and scrub the text, then search again.', lines: G.span(PF, /^con\.execute\('DELETE FROM customer_ltv/, /^print\('erase: customer 17 after the rebuild/) },
          { say: '**Retention** is a rule that deletes by age. Notes older than **365 days** go. It runs on a schedule, so nobody has to remember.', lines: G.span(PF, /^# retention:/, /support_notes'\)\)\)$/) },
          { say: 'A **view** that masks. The analyst reads `c***@mail.example`, the steward reads the whole address. One table, two views, and a role for each.', lines: G.span(PF, /^con\.execute\("CREATE VIEW v_orders_analyst/, /print\('view: /) }
        ],
        note: 'Backups, logs, exports and copies in other systems are outside this run. A real policy says how long each of them takes to age out (docs), and a request is closed only when the policy says so.'
      }),

      B.bug({
        id: 'm5-bug-erase', t: 1, q: 'An erasure job ran three statements and reports success. Click the line that proves nothing.',
        file: 'erase_customer.sql', lang: 'sql',
        code: 'DELETE FROM customers_pii WHERE customer_id = 17;\nUPDATE raw_orders SET customer_id = NULL, email = NULL WHERE customer_id = 17;\nDELETE FROM support_notes WHERE customer_id = 17;\n-- report: 3 statements ran, erasure complete\n',
        bad: [4],
        hint: 'Does a statement that ran tell you what is left?',
        why: 'The report counts **statements that ran**, not **what is still there**. After these deletes the recording found **2** places that still held customer 17: **' + PV.erase_after.support_notes + '** note of another customer and **' + PV.erase_after.customer_ltv + '** row of `customer_ltv`, a table that was built from the orders. Only a **search after the deletes** can say that the job is done.',
        fix: 'DELETE FROM customers_pii WHERE customer_id = 17;\nUPDATE raw_orders SET customer_id = NULL, email = NULL WHERE customer_id = 17;\nDELETE FROM support_notes WHERE customer_id = 17;\n-- rebuild the tables derived from the orders, scrub the free text,\n-- then search every table again: done only when the search finds nothing\n',
        cheer: 'A report of work is not a proof of absence.'
      }),

      B.quiz({
        id: 'm5-q3', t: 1,
        q: 'You deleted customer 17 from `customers_pii`, `raw_orders` and `support_notes`. What can **still** hold the customer?',
        opts: [
          { t: 'A table that was built from the orders, and a note of another customer that mentions them', fb: '' },
          { t: 'Nothing: the three tables were all of it', fb: 'The search found two more places.' },
          { t: 'Only the backups', fb: 'Backups can hold the customer too, and this run did not touch them. But the first leftovers were in live tables.' },
          { t: 'Only the person\'s email address', fb: 'The email was in the tables that you deleted from. The leftovers were a derived row and a mention.' }
        ],
        ok: 0, why: 'The lineage of mission 4 answers the first half: `raw_orders.customer_id` reaches **' + imp.columns_by_column_lineage + '** columns in **' + imp.tables_with_those_columns + '** tables, and `customer_ltv` is one of them. The note is free text, and only a search by value finds it.'
      }),

      B.order({
        id: 'm5-ord', t: 2, q: 'Put the steps of an erasure request in order.',
        items: ['Find every place that holds the person: by id, by email, and in free text', 'Delete or anonymize the rows in the source tables', 'Rebuild the tables that were derived from them, and scrub the free text', 'Search again, and close the request only when nothing is found', 'Keep a record that the request was handled, without the data'],
        why: 'The first search tells you **where**. The second search **proves** it. The last step is the one that people forget: you need to show that you did it, and the record must not contain what you erased.'
      }),

      B.cmp({
        id: 'm5-cmp-ways', t: 1, src: 'rec', title: 'Four ways to protect a column, and what each one costs',
        say: 'The same email column, four treatments. Press Next to read what each one keeps and what it loses.',
        cols: ['Treatment', 'Keeps', 'Loses', 'In the recording'],
        hl: 1,
        rows: [
          ['A masking view', 'The shape of the value, and a full view for a steward', 'The join and the exact value, for the analyst', 'The analyst reads `' + viewRow('analyst', 1) + '`'],
          ['A keyed token', 'The join, and a value that never changes for one key', 'The readable address, and a join across two keys', 'Join rows: ' + n(PV.join_email) + ' on email, ' + n(PV.join_token) + ' on token. Guesses found: ' + PV.keyed_found],
          ['Groups of at least k', 'Trends by a coarse place and age', 'The single person, and the small groups', K1.groups + ' groups, ' + PV.k_left + ' of 200 people stay'],
          ['Erasure', 'Nothing about the person', 'Everything about the person', 'A search finds ' + PV.erase_final]
        ],
        steps: [
          { upto: 2, say: 'A **mask** and a **token** both keep the table usable. A mask is a view for reading, and a token is a value for joining. They answer different questions, and you often need both.' },
          { upto: 4, say: '**Groups** and **erasure** change the data itself. Groups lose detail for everybody, and erasure loses one person for everybody.' }
        ]
      }),

      B.cmp({
        id: 'm5-cmp-platform', t: 2, src: 'docs', title: 'What a platform adds: policies on columns and rows',
        say: 'A view is one way to mask. Most platforms have a feature for it. Press Next to read four, and what each one decides.',
        cols: ['Platform', 'Column masking', 'Row filtering'],
        hl: 1,
        rows: [
          ['Snowflake', 'A masking policy on a column', 'A row access policy on a table'],
          ['BigQuery', 'Policy tags and data masking rules on a column', 'A row-level access policy on a table'],
          ['Databricks with Unity Catalog', 'A column mask, a function on a column', 'A row filter, a function on a table'],
          ['PostgreSQL', 'A view, or column privileges', 'Row-level security with `CREATE POLICY`']
        ],
        steps: [
          { upto: 2, say: 'The managed warehouses ask for a **policy** that is attached once and applies to every query, whoever writes it. That is stronger than a view that somebody can forget to use. I did not run any of these.' },
          { upto: 4, say: 'The same two ideas appear everywhere: **what a role sees in a column**, and **which rows a role sees**. Names and syntax differ, so check your platform.' }
        ]
      }),

      B.decide({
        id: 'm5-dec', t: 2, src: 'docs', title: 'Decision: analysts want to find repeat customers across two data sets. How do you share the email?',
        scenario: 'Marketing analysts need to know whether a person who ordered through the app also appears in the loyalty data. Both tables have an email. Analysts must not read addresses, and they have no business need to.',
        opts: [
          { t: 'Give both tables a keyed token of the email, with the same key, and hide the key', d: 'The analysts can join and count repeats, and they never see an address. A different key in another environment cannot be joined.', lose: 'The tokens are still personal data in the legal sense, and the key needs a secret store and an owner.' },
          { t: 'Show a masked address, `c***@mail.example`, in both tables', d: 'Readable and harmless to look at.', lose: 'Two different people can have the same mask, so the join is wrong, and a mask cannot be joined at all.' },
          { t: 'Give analysts the raw emails under a data use agreement', d: 'Simple and exact.', lose: 'Every analyst becomes a place where the addresses can leak, and an erasure request has to reach all of them.' }
        ],
        pick: 0,
        why: 'The deciding fact is that the analysts need a **join**, not an address. In the recording the token joined **' + n(PV.join_token) + '** rows, the same as the email, and **' + PV.keyed_found + '** of **' + n(PV.guesses) + '** guesses worked. The choice itself is a design judgement from documentation, and a privacy team has the last word on what counts as personal data.',
        when: 'When the analysts must email the customer, a token is useless, and the right place for the address is the system that sends the email, with its own access rules.'
      }),

      B.incident({
        id: 'm5-inc', t: 1, src: 'rec', title: 'Incident: a customer who asked to be erased got the weekly marketing email', time: '08:15',
        alert: '**A customer wrote that they asked for erasure last week and received the weekly marketing email today.** The privacy ticket says that the customer was deleted from the customer table and the orders. The email job reads `customer_ltv`.',
        clues: ['`customer_ltv` is the table behind the weekly email', '`customer_ltv` is built from the orders by customer id', 'Nobody searched again after the deletes'],
        opts: [
          { t: 'Delete the row from `customer_ltv` and the mention in other notes, search every table again, and use the lineage of `customer_id` to list the copies', fb: '' },
          { t: 'Tell the customer that the email was sent by mistake', fb: 'It is true and it is not a fix. The next email goes out next week.' },
          { t: 'Delete the customer from the email provider only', fb: 'The row in `customer_ltv` is still there, and the next tool will find it.' },
          { t: 'Wait for the next rebuild of the table', fb: 'It rebuilds from orders that no longer hold the id, so the row would go, but nothing says when, and nobody proved it.' }
        ],
        best: 0,
        why: 'The recording shows this case: after the three deletes a search found **2** places, and one was `customer_ltv`. The lineage of `raw_orders.customer_id` lists **' + imp.columns_by_column_lineage + '** columns in **' + imp.tables_with_those_columns + '** tables, which is the list of copies to clean. After the rebuild and the scrub the search said **' + PV.erase_final + '**.',
        checks: [
          ['Read the ticket', 'Three tables were cleaned.'],
          ['Search again', '`customer_ltv` and a note still hold the customer.'],
          ['Use the lineage', 'The id reaches two columns in two tables.'],
          ['Prove it', 'Search every table by id and by words, and attach the result to the ticket.']
        ],
        tell: 'An erasure removed the customer from three tables and left a derived table that feeds the weekly email. I deleted the row, scrubbed a note that mentioned the customer, used the lineage of the customer id to list every copy, and searched every table again. The job now closes a request only when that search finds nothing.',
        prevent: ['Close an erasure only when a **search** finds nothing', 'Use **lineage** to list the copies', 'Rebuild **derived tables** in the same job']
      }),

      B.qa({
        id: 'qa-pii', t: 1, tag: 'Privacy', secs: 60,
        q: 'How do you find personal data in a warehouse?',
        pts: ['Scan the names of columns', 'Scan the values with patterns', 'Check free text', 'A person confirms the list'],
        short: 'Two scans, then a person. The first scans the **names** of the columns: `email`, `phone`, `postcode`, `birth_year`. The second scans the **values** with patterns for an address, a phone number and a postcode, because a name does not say what is inside. In my run the names found ' + nw(NAMED) + ' of the ' + nw(PII.rows.length) + ' columns, and only the values found the last one: `support_notes.note` has no telling name and held **' + note.byValue + '** in **' + note.of + '**, so **free text** is where personal data hides. A pattern has false positives, for example an order number that looks like a phone number, so a person **confirms** the list. I record the result in the contract, with `pii: true` on the column, so that a masking policy and an erasure job can read it.',
        fu: [['What about images or files?', 'A scan of the values does not reach them. You need to know where files are stored and who uploads them.'], ['Which tool?', 'Cloud platforms offer a classification service, and open-source libraries exist (docs). A regular expression scan is a start.']],
        trap: 'Scanning names only.',
        real: 'Describe how you found out that a table held personal data.'
      }),

      B.qa({
        id: 'qa-pseudonym', t: 1, tag: 'Privacy', secs: 60,
        q: 'What is the difference between hashing, tokenizing and encrypting an email?',
        pts: ['A plain hash can be guessed', 'A keyed token needs a key', 'Encryption can be reversed with a key', 'All of them are still personal data'],
        short: 'A **plain hash** of an email is the same for everybody and can be **guessed**: in my run **' + n(PV.guesses) + '** guesses found **' + PV.plain_found + ' of ' + PV.plain_total + '**. A **keyed token**, an HMAC with a secret key, gives a value that joins like the email, **' + n(PV.join_token) + '** rows against **' + n(PV.join_email) + '**, and that the same guesses could not find: **' + PV.keyed_found + '**. **Encryption** is reversible with the key, which is useful when somebody must read the address again. I pick the token for analytics, and encryption for a system that must send the email. None of them makes the data anonymous: **pseudonymized data is still personal data** under rules such as the GDPR, so access and erasure rules still apply. Check with your privacy team.',
        fu: [['How long should a token be?', 'Long enough that two different values do not clash. 16 hex characters is fine for millions of values.'], ['Who holds the key?', 'A secret store, and only the job that writes tokens. Rotate it on a schedule that you can afford, because a rotation changes every token.']],
        trap: 'Calling a hash anonymous.',
        real: 'Describe how you shared data that contained an identifier.'
      }),

      B.qa({
        id: 'qa-erasure', t: 1, tag: 'Privacy', secs: 75,
        q: 'A customer asks you to delete their data. How do you do it in a data platform?',
        pts: ['Find every copy, by id and by words', 'Delete or anonymize, and rebuild derived tables', 'Scrub free text', 'Search again, and keep a record'],
        short: 'I **find** every place that holds the person, by the id and by the **words** in text columns: the email and the phone. In my run customer 17 was in **4** tables. I **delete or anonymize** the source rows: the orders lost the id and the email, and finance kept the amounts. A second search still found **2** places: `customer_ltv`, a table **derived** from the orders, and a **note of another customer** that mentioned the email. I rebuilt the derived table and scrubbed the note, and searched again: **' + PV.erase_final + '**. I use **lineage** to list the derived copies, and I close the request only when the search is empty. I also keep a **record** that it was done, without the data, and I check what the policy says about **backups and logs**, which this run did not touch.',
        fu: [['Delete or anonymize?', 'Delete what has no other purpose. Anonymize what the business or the law needs, such as the amount of an order.'], ['What about backups?', 'They age out by the retention policy, or you restore and re-apply the request. The policy has to say which.']],
        trap: 'Deleting from the main table and stopping.',
        real: 'Describe a deletion or retention job that you built.'
      }),

      B.qa({
        id: 'qa-kanon', t: 2, tag: 'Privacy', secs: 60,
        q: 'What is k-anonymity, and what are its limits?',
        pts: ['Every combination is shared by k people', 'Quasi-identifiers', 'Coarsen or suppress', 'It does not stop attribute disclosure'],
        short: 'A table is **k-anonymous** when every combination of the **quasi-identifiers**, such as postcode and year of birth, is shared by at least **k** people. In my run postcode and year gave **' + K0.groups + '** groups of **1**: everyone was unique. Three digits and a decade gave **' + K1.groups + '** groups with **k = ' + K1.smallest + '**, and **' + K1.below + '** people sat in a group below the **8** that my team requires. I removed **' + PV.k_removed + '** groups and kept **' + PV.k_left + '** of 200 people, or I could coarsen further, down to **3 digits only**, with **' + K3.groups + '** groups of **' + K3.smallest + '** and no age at all. The limits: it does not stop someone who knows a fact about the **whole group**, for example that all of them share an illness, and a second release of the same data can be **joined** to the first. It is a guard, not a proof of anonymity.',
        fu: [['Which k?', 'A policy decision. Small numbers like 5 are common in releases, and a sensitive table needs more.'], ['What is stronger?', 'Methods such as differential privacy add noise with a mathematical guarantee. They also cost accuracy (docs).']],
        trap: 'Saying that k-anonymous data is anonymous.',
        real: 'Describe a release of data where you had to choose how much detail to remove.'
      }),

      B.qa({
        id: 'qa-access', t: 2, tag: 'Privacy', secs: 60,
        q: 'How do you control who can see a sensitive column?',
        pts: ['Least privilege: roles, not people', 'A policy on the column, or a view', 'Row-level filters', 'Audit: who read what'],
        short: 'By **role**, with the least access that the job needs. A **masking view** shows the analyst `' + viewRow('analyst', 1) + '` and shows a steward `' + viewRow('steward', 1) + '`: one table, two views. On a managed warehouse I use a **masking policy** on the column, which applies to every query, and a **row access policy** when a role should see only some rows, such as one region (docs). I mark the column as personal data in the contract, so that the policy is **generated** from the mark and not written by hand for each table. And I keep an **audit**: who read which column, from the query log. A view is easy to forget, a policy is not, and an audit tells you which one you had.',
        fu: [['Who approves access?', 'The owner of the data, with a time limit. A request that never expires becomes a permanent right.'], ['What about a service account?', 'Same rules, and a name that says what it does. A shared account with a password in a script is the first thing that an audit finds.']],
        trap: 'Granting access to a person and not to a role.',
        real: 'Describe how you restricted access to a table with personal data.'
      }),

      B.recap({
        id: 'm5-recap', n: 5, badge: 'Privacy Guard', color: '#0D9488',
        pts: [
          'Find personal data **by name and by value**: the notes column was found only by its values, with **' + note.byValue + '** in **' + note.of + '**.',
          'A **keyed token** joins like the email (**' + n(PV.join_token) + '** rows) and held against **' + n(PV.guesses) + '** guesses. A **plain hash** fell **' + PV.plain_found + ' of ' + PV.plain_total + '**.',
          '**k-anonymity**: postcode and birth year gave **' + K0.groups + '** groups of 1. Three digits and a decade gave **' + K1.groups + '** groups, and removing the groups below 8 kept **' + PV.k_left + '** of 200 people.',
          '**Erasure** is proven by searching again: **2** places were left after the deletes, and **' + PV.erase_final + '** after the rebuild and the scrub.',
          'A **view or a policy** shows each role only what it needs: `' + viewRow('analyst', 1) + '` for the analyst.'
        ],
        lines: [
          'I find personal data before I protect it.',
          'I choose between a mask, a token, a group and a delete.',
          'I close an erasure with a search.'
        ]
      })
    ]
  });
})();
