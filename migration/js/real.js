window.LAB = window.LAB || {};
LAB.real = {
 "counts": {
  "challenge": {
   "problems": 7,
   "result": "[(3, 'missing'), (5, 'changed'), (7, 'extra'), (9, 'changed'), (10, 'changed'), (11, 'duplicate'), (12, 'changed')]",
   "source": 11,
   "target": 12
  },
  "check": {
   "drift_exit": 2,
   "exit": 2,
   "exit_ok": 0,
   "fields_got": 8,
   "fields_want": 9,
   "rejected_files": 1,
   "rows_got": 2991,
   "rows_want": 3011,
   "sum_got": "1401253.80",
   "sum_want": "1411737.70"
  },
  "cutover": {
   "again": [
    [
     0,
     0,
     0,
     100,
     100
    ],
    [
     0,
     0,
     0,
     247,
     247
    ]
   ],
   "deletes": 14,
   "dual": [
    6,
    7,
    0
   ],
   "events": 293,
   "final": {
    "differences": 0,
    "extra": 0,
    "missing": 0,
    "orders": 3105,
    "status": 0,
    "total": 0,
    "twice": 0,
    "want": 3105
   },
   "inserts": 206,
   "late_inserts": 7,
   "naive": {
    "differences": 16,
    "extra": 1,
    "missing": 0,
    "orders": 3117,
    "status": 1,
    "total": 3,
    "twice": 11,
    "want": 3105
   },
   "naive_hit": 11,
   "naive_lost": 6,
   "out_of_order": 150,
   "replayed": 12,
   "reversed": {
    "differences": 0,
    "extra": 0,
    "missing": 0,
    "orders": 3105,
    "status": 0,
    "total": 0,
    "twice": 0,
    "want": 3105
   },
   "rows": 305,
   "unguarded": {
    "123": {
     "differences": 0,
     "extra": 0,
     "missing": 0,
     "orders": 3105,
     "status": 0,
     "total": 0,
     "twice": 0,
     "want": 3105
    },
    "312": {
     "differences": 16,
     "extra": 4,
     "missing": 0,
     "orders": 3109,
     "status": 4,
     "total": 8,
     "twice": 0,
     "want": 3105
    }
   },
   "updates": 85,
   "watermarks": [
    247,
    14
   ]
  },
  "drift": {
   "limit": 5.0
  },
  "extract": {
   "customers_bytes": 28502,
   "files": [
    "control.txt",
    "customers.dat",
    "order_lines.dat",
    "orders.dat"
   ],
   "lines_bytes": 231940,
   "orders_bytes": 234514,
   "physical_lines": 3017,
   "report_days": 7,
   "run1_files": [
    "control.txt",
    "customers.dat",
    "order_lines.dat",
    "orders.dat"
   ]
  },
  "legacy": {
   "changes": 305,
   "customers": 300,
   "defects": 256,
   "kinds": 15,
   "lines": 8125,
   "orders_rows": 3011,
   "planted": {
    "ambiguous_hour": 6,
    "created_sentinel": 17,
    "cust_orphan": 9,
    "cust_unpadded": 40,
    "deleted": 60,
    "dup_conflict": 5,
    "dup_exact": 6,
    "email_blank": 31,
    "email_na": 12,
    "line_orphan": 25,
    "note_newline": 5,
    "note_pipe": 11,
    "qty_bad": 8,
    "status_unknown": 7,
    "total_mismatch": 14
   }
  },
  "load": {
   "customers": {
    "accounted": "yes",
    "duplicate": 0,
    "filtered": 0,
    "loaded": 300,
    "read": 300,
    "rejected": 0
   },
   "order_lines": {
    "accounted": "yes",
    "duplicate": 0,
    "filtered": 160,
    "loaded": 7887,
    "read": 8125,
    "rejected": 78
   },
   "orders": {
    "accounted": "yes",
    "duplicate": 11,
    "filtered": 60,
    "loaded": 2924,
    "read": 3011,
    "rejected": 16
   }
  },
  "matrix": {
   "summary": {
    "counts": 2,
    "groups": 7,
    "hashes from the files": 9,
    "hashes reusing the mapping": 3,
    "totals": 7
   }
  },
  "reconcile": {
   "belong": [
    300,
    2924,
    7887
   ],
   "read": {
    "customers": 300,
    "order_lines": 8125,
    "orders": 3011
   }
  },
  "target": {
   "customers": 300,
   "first": "2025-08-31 22:00:00",
   "hour": [
    [
     101813,
     "00:05:13"
    ],
    [
     101814,
     "00:21:40"
    ],
    [
     101815,
     "00:50:02"
    ],
    [
     101816,
     "01:10:31"
    ],
    [
     101817,
     "01:26:08"
    ],
    [
     101818,
     "01:41:55"
    ]
   ],
   "last": "2025-11-30 22:50:10",
   "lines": 7887,
   "mismatch_lines": 22,
   "null_created": 17,
   "null_email": 43,
   "orders": 2924,
   "sum_total": "1369193.90"
  },
  "traps": {
   "day_le_12": {
    "n": 1191,
    "of": 3011,
    "swapped": 1092
   },
   "decimal": {
    "cents_reads": "1250.00",
    "example": "1.468,90",
    "example_reads": "1.47",
    "nulls": 409,
    "of": 3011,
    "with_separator": 409,
    "wrong": 3011
   },
   "default_error": {
    "customers.dat": "InvalidInputException: CSV Error on Line: 3 | Invalid unicode (byte sequence mismatch) detected. This file is not utf-8 encoded.",
    "orders.dat": "InvalidInputException: CSV Error on Line: 11 | Invalid unicode (byte sequence mismatch) detected. This file is not utf-8 encoded."
   },
   "empty": {
    "blank": 31,
    "count_email": 269,
    "na": 12,
    "true": 257
   },
   "hour": {
    "duckdb_wrong": 3,
    "orders": 6,
    "python_wrong": 3
   },
   "ignore_errors": {
    "customers.dat": {
     "gone": 154,
     "on_file": 300,
     "rows": 300,
     "table": 146
    },
    "orders.dat": {
     "gone": 501,
     "on_file": 3011,
     "rows": 3011,
     "table": 2510
    }
   },
   "key_text": {
    "numbers": 3002,
    "rows": 3011,
    "text": 2962
   },
   "latin1": {
    "customers.dat": 300,
    "orders.dat": 3011
   },
   "padding": {
    "raw": 0,
    "trimmed": 915
   },
   "sentinel": {
    "error": "InvalidInputException: Could not parse string \"00.00.0000\" according to format specifier \"%d.%m.%Y\"",
    "n": 17
   },
   "split_lines": {
    "bad": 21,
    "of": 3016
   },
   "strptime_error": "InvalidInputException: Could not parse string \"13.09.2025 00:09:39\" according to format specifier \"%m.%d.%Y %H:%M:%S\"",
   "strptime_silent": {
    "reads": "2025-01-09",
    "text": "01.09.2025 00:00:00"
   },
   "try_strptime_null": 1820,
   "two_libraries": {
    "duckdb": "01:30:00",
    "fold0": "00:30:00",
    "fold1": "01:30:00"
   }
  }
 },
 "files": {
  "challenge.py": "\"\"\"The coding round of the data migration course: write the comparison of a source table and a target table. The result lists every key that is missing, extra, changed or repeated.\nThe checker does not read your code. It works out the right answer in plain Python from the rows and compares. It also runs four broken solutions on purpose.\"\"\"\nimport duckdb\n\n\n# ---- the solution ------------------------------------------------------------------------------------------------------------------------------------\ndef diff_tables(con, source, target, key):\n    \"\"\"Both tables have the same columns. Returns [(key, problem)], sorted by key.\n    The problem is 'missing' (the key is in source only), 'extra' (in target only),\n    'changed' (in both, and any column differs: a NULL on one side and a value on the\n    other is a change, a NULL on both sides is not) or 'duplicate' (the key is in\n    target more than once).\"\"\"\n    cols = [c[0] for c in con.execute('DESCRIBE %s' % source).fetchall() if c[0] != key]\n    differs = ' OR '.join('s.%s IS DISTINCT FROM t.%s' % (c, c) for c in cols)\n    sql = \"\"\"SELECT coalesce(s.{k}, t.{k}) AS k,\n       CASE WHEN t.{k} IS NULL THEN 'missing'\n            WHEN s.{k} IS NULL THEN 'extra'\n            ELSE 'changed' END AS problem\nFROM {s} s FULL OUTER JOIN {t} t ON s.{k} = t.{k}\nWHERE t.{k} IS NULL OR s.{k} IS NULL OR {d}\nUNION ALL\nSELECT {k}, 'duplicate' FROM {t} GROUP BY {k} HAVING count(*) > 1\nORDER BY 1, 2\"\"\".format(k=key, s=source, t=target, d=differs)\n    return [tuple(r) for r in con.execute(sql).fetchall()]\n# ---- end of the solution\n\n\n# ---- the checker -------------------------------------------------------------------------------------------------------------------------------------\nSOURCE = [(1, 'Anna', 10, None), (2, 'Ben', 20, 'x'), (3, 'Carl', 30, 'y'), (4, 'Dora', 40, 'z'), (5, 'Emil', 50, None), (6, 'Fay', 60, 'w'),\n          (8, 'Gus', 80, None), (9, 'Hana', 90, None), (10, 'Ivo', 100, 'b'), (11, 'Jan', 110, 'c'), (12, 'Mia ', 120, 'd')]\nTARGET = [(1, 'Anna', 10, None), (2, 'Ben', 20, 'x'), (4, 'Dora', 40, 'z'), (5, 'Emil', 55, None), (6, 'Fay', 60, 'w'), (7, 'Nils', 70, 'v'),\n          (8, 'Gus', 80, None), (9, 'Hana', 90, 'a'), (10, 'Ivo', 100, None), (11, 'Jan', 110, 'c'), (11, 'Jan', 110, 'c'), (12, 'Mia', 120, 'd')]\nWANT = [(3, 'missing'), (5, 'changed'), (7, 'extra'), (9, 'changed'), (10, 'changed'), (11, 'duplicate'), (12, 'changed')]\n\n\ndef fresh(source=SOURCE, target=TARGET):\n    con = duckdb.connect(':memory:')\n    for name, rows in (('source', source), ('target', target)):\n        con.execute('CREATE TABLE %s (id INTEGER, name VARCHAR, amount INTEGER, note VARCHAR)' % name)\n        con.executemany('INSERT INTO %s VALUES (?, ?, ?, ?)' % name, rows)\n    return con\n\n\ndef expected(source=SOURCE, target=TARGET):\n    \"\"\"The answer in plain Python: dictionaries, no SQL.\"\"\"\n    s = {r[0]: r for r in source}\n    count = {}\n    for r in target:\n        count[r[0]] = count.get(r[0], 0) + 1\n    t = {r[0]: r for r in target}\n    out = [(k, 'missing') for k in s if k not in t] + [(k, 'extra') for k in t if k not in s]\n    out += [(k, 'changed') for k in s if k in t and s[k] != t[k]] + [(k, 'duplicate') for k, n in count.items() if n > 1]\n    return sorted(out)\n\n\ndef check(fn):\n    \"\"\"Run fn and compare with the answer in plain Python. Returns a list of (what was checked, None when it is right, or what went wrong). The whole list comes last.\"\"\"\n    out = []\n    try:\n        got = fn(fresh(), 'source', 'target', 'id')\n    except Exception as e:                                                       # noqa: BLE001\n        return [('the run on two tables of 11 and 12 rows', 'raised %s: %s' % (type(e).__name__, e))]\n    by = {}\n    for k, p in got:\n        by.setdefault(p, []).append(k)\n    for what, p, want in (('a key that is only in the source is missing', 'missing', [3]), ('a key that is only in the target is extra', 'extra', [7]), ('a key that is twice in the target is a duplicate', 'duplicate', [11])):\n        out.append((what, None if by.get(p) == want else '%s: got %s, want %s' % (p, by.get(p), want)))\n    out.append(('a change in any column is found (an amount, a trailing blank)', None if {5, 12} <= set(by.get('changed', [])) else 'changed: got %s, and %s is missing from it' % (by.get('changed'), sorted({5, 12} - set(by.get('changed', []))))))\n    out.append(('a NULL against a value is a change, in both directions', None if {9, 10} <= set(by.get('changed', [])) else 'changed: got %s, and %s is missing from it' % (by.get('changed'), sorted({9, 10} - set(by.get('changed', []))))))\n    out.append(('a NULL against a NULL is no change', None if 8 not in [k for k, _ in got] else 'key 8 is reported'))\n    same = fn(fresh(SOURCE, SOURCE), 'source', 'target', 'id')\n    out.append(('two equal tables give an empty list', None if same == [] else 'got %s' % same[:3]))\n    con = fresh()\n    fn(con, 'source', 'target', 'id')\n    out.append(('the tables are not changed', None if sorted(con.execute('SELECT * FROM target').fetchall(), key=str) == sorted(TARGET, key=str) and sorted(con.execute('SELECT * FROM source').fetchall(), key=str) == sorted(SOURCE, key=str) else 'a table changed'))\n    out.append(('the whole list is right', None if [tuple(x) for x in got] == WANT else 'got %s, want %s' % (got, WANT)))\n    return out\n\n\n# ---- four wrong solutions ---------------------------------------------------------------------------------------------------------------------------\ndef _query(con, source, target, key, differs, join='FULL OUTER', duplicates=True, cols=None):\n    cols = cols or [c[0] for c in con.execute('DESCRIBE %s' % source).fetchall() if c[0] != key]\n    d = ' OR '.join(differs % (c, c) for c in cols)\n    sql = \"\"\"SELECT coalesce(s.{k}, t.{k}) AS k, CASE WHEN t.{k} IS NULL THEN 'missing' WHEN s.{k} IS NULL THEN 'extra' ELSE 'changed' END AS problem\nFROM {s} s {j} JOIN {t} t ON s.{k} = t.{k} WHERE t.{k} IS NULL OR s.{k} IS NULL OR {d}\"\"\".format(k=key, s=source, t=target, d=d, j=join)\n    if duplicates:\n        sql += \"\\nUNION ALL SELECT {k}, 'duplicate' FROM {t} GROUP BY {k} HAVING count(*) > 1\".format(k=key, t=target)\n    return [tuple(r) for r in con.execute(sql + '\\nORDER BY 1, 2').fetchall()]\n\n\ndef wrong_null_blind(con, source, target, key):\n    \"\"\"Looks fine. The test is s.col <> t.col, and a NULL on one side makes it unknown, so a change from NULL to a value is not a change.\"\"\"\n    return _query(con, source, target, key, 's.%s <> t.%s')\n\n\ndef wrong_no_duplicates(con, source, target, key):\n    \"\"\"Joins on the key and compares the columns. A key that is in the target twice with equal rows gives two equal pairs, and nothing is reported.\"\"\"\n    return _query(con, source, target, key, 's.%s IS DISTINCT FROM t.%s', duplicates=False)\n\n\ndef wrong_one_direction(con, source, target, key):\n    \"\"\"Starts from the source, as an EXCEPT or a LEFT JOIN does. What is only in the target is never looked at.\"\"\"\n    return _query(con, source, target, key, 's.%s IS DISTINCT FROM t.%s', join='LEFT')\n\n\ndef wrong_first_column(con, source, target, key):\n    \"\"\"Compares the first column after the key and trusts the rest.\"\"\"\n    first = [c[0] for c in con.execute('DESCRIBE %s' % source).fetchall() if c[0] != key][:1]\n    return _query(con, source, target, key, 's.%s IS DISTINCT FROM t.%s', cols=first)\n\n\nif __name__ == '__main__':\n    print('data: %d rows in the source, %d rows in the target, %d problems to find' % (len(SOURCE), len(TARGET), len(WANT)))\n    for what, why in check(diff_tables):\n        print('check: %s | %s' % (what, 'pass' if why is None else 'FAIL: ' + why))\n    for fn in (wrong_null_blind, wrong_no_duplicates, wrong_one_direction, wrong_first_column):\n        bad = [(w, y) for w, y in check(fn) if y]\n        print('control: %s | %s' % (fn.__name__.replace('wrong_', '').replace('_', ' '), 'FAIL: ' + bad[0][0] + ': ' + bad[0][1] if bad else 'passed, and it should not have'))\n    print('result: %s' % diff_tables(fresh(), 'source', 'target', 'id'))\n",
  "cutover.py": "\"\"\"cutover.py: from the nightly export to the day that BrewDesk is switched off.\n\nThe export is a picture of BrewDesk at midnight on 1 December. BrewDesk works on until the cutover, and its capture job writes every change to changes.dat. Four things go wrong in that file:\na batch is sent twice, batches arrive in the wrong order, an order is inserted in a batch that comes after the batch with its first update, and a delete comes before an update that is older.\nThe program applies the file two ways to a copy of the migrated orders and asks the same question about both: does the warehouse hold what BrewDesk holds?\n\n  naive   : one statement per event, in the order of the file\n  ordered : the newest event of each order wins (by the sequence number of BrewDesk), a table of watermarks stops an older event, and MERGE writes the rows. Three rounds, as a job that runs nightly\n\nThe same rounds then run in the order 3, 1, 2, and again without the table of watermarks, to see what the watermark protects against.\n\nThen the dual run: the revenue per day, from the report of BrewDesk and from the warehouse, by UTC day and by Berlin day.\n\nUsage:  python cutover.py [--out out]      (needs out/extract, out/changes.dat, out/truth.json and out/report_legacy.txt, which legacy.py writes)\n\"\"\"\nimport argparse\nimport json\nimport pathlib\nimport shutil\nimport sys\nfrom decimal import Decimal\n\nimport duckdb\n\nimport faults\nimport migrate\nimport reconcile as rc\n\nCOLS = ['customer_id', 'store_code', 'ordered_at', 'status', 'total', 'note']\n\n\ndef prepare(con, spec, changes):\n    \"\"\"The file as text, then the events with the same typing as the nightly orders (the mapping defines an order once).\"\"\"\n    con.execute(\"CREATE OR REPLACE TABLE land_changes AS SELECT row_number() OVER () AS src_row, * FROM read_csv('%s', delim='|', quote='\\\"', escape='\\\"', header=true, all_varchar=true, nullstr='\\\\N', encoding='latin-1')\" % changes)\n    con.execute(\"\"\"CREATE OR REPLACE TABLE events AS WITH typed AS (%s)\nSELECT t.src_row, TRY_CAST(l.SEQ AS BIGINT) AS seq, l.OP AS op, t.src_key, t.customer_id, t.store_code, t.ordered_at, t.status, t.total, t.note\nFROM typed t JOIN land_changes l USING (src_row)\"\"\" % migrate.typed_sql(spec, spec['streams']['changes'], 'changes'))\n    con.execute('CREATE TABLE IF NOT EXISTS cdc_state (order_id INTEGER PRIMARY KEY, applied_seq BIGINT, is_deleted BOOLEAN)')\n\n\ndef naive(con):\n    \"\"\"Each event as one statement, in the order of the file.\"\"\"\n    lost = hit_twice = 0\n    for op, seq, no, *v in con.execute('SELECT op, seq, src_key, %s FROM events ORDER BY src_row' % ', '.join(COLS)).fetchall():\n        if op == 'I':\n            hit_twice += con.execute('SELECT count(*) FROM orders WHERE order_id = ?', [no]).fetchone()[0]\n            con.execute('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?)', [no] + v)\n        elif op == 'U':\n            lost += not con.execute('UPDATE orders SET %s WHERE order_id = ? RETURNING order_id' % ', '.join('%s = ?' % c for c in COLS), v + [no]).fetchall()\n        else:\n            con.execute('DELETE FROM orders WHERE order_id = ?', [no])\n    return lost, hit_twice\n\n\ndef ordered_round(con, lo, hi, guard=True):\n    \"\"\"One run of the catch-up job over the rows lo to hi of the file. Returns what MERGE did and how many orders it left alone because a newer event was already applied.\n    guard=False is the experiment: no table of watermarks, so the newest event of the round wins even when the table already holds a newer one.\"\"\"\n    con.execute(\"\"\"CREATE OR REPLACE TEMP TABLE latest AS\nSELECT e.* FROM events e WHERE e.src_row BETWEEN %d AND %d\nQUALIFY row_number() OVER (PARTITION BY e.src_key ORDER BY e.seq DESC) = 1\"\"\" % (lo, hi))\n    if guard:\n        con.execute(\"\"\"CREATE OR REPLACE TEMP TABLE todo AS\nSELECT l.* FROM latest l LEFT JOIN cdc_state s ON s.order_id = l.src_key WHERE l.seq > coalesce(s.applied_seq, 0)\"\"\")\n    else:\n        con.execute('CREATE OR REPLACE TEMP TABLE todo AS SELECT * FROM latest')\n    skipped = con.execute('SELECT (SELECT count(*) FROM latest) - (SELECT count(*) FROM todo)').fetchone()[0]\n    sets = ', '.join('%s = e.%s' % (c, c) for c in COLS)\n    acts = con.execute(\"\"\"MERGE INTO orders t USING todo e ON t.order_id = e.src_key\nWHEN MATCHED AND e.op = 'D' THEN DELETE\nWHEN MATCHED THEN UPDATE SET %s\nWHEN NOT MATCHED AND e.op <> 'D' THEN INSERT (order_id, %s) VALUES (e.src_key, %s)\nRETURNING merge_action\"\"\" % (sets, ', '.join(COLS), ', '.join('e.' + c for c in COLS))).fetchall()\n    con.execute(\"\"\"INSERT INTO cdc_state SELECT src_key, seq, op = 'D' FROM todo\nON CONFLICT (order_id) DO UPDATE SET applied_seq = excluded.applied_seq, is_deleted = excluded.is_deleted\"\"\")\n    done = {a: sum(1 for (x,) in acts if x == a) for a in ('INSERT', 'UPDATE', 'DELETE')}\n    return done, skipped, con.execute('SELECT count(*) FROM latest').fetchone()[0]\n\n\ndef assess(con, truth):\n    \"\"\"What BrewDesk really holds after the last change, against the warehouse. The truth is the answer key of this made-up system: a real project compares with a last full export taken at the freeze.\"\"\"\n    gone = {int(k) for k, v in truth['orders'].items() if set(v) & {'deleted', 'cust_orphan', 'status_unknown'}}\n    want = {int(k): (rc.STATUS[v['status']], Decimal(v['total'])) for k, v in truth['final'].items() if int(k) not in gone}\n    got = {}\n    again = 0\n    for no, status, total in con.execute('SELECT order_id, status, total FROM orders').fetchall():\n        again += no in got\n        got[no] = (status, total)\n    return {'orders': len(got) + again, 'missing': len(set(want) - set(got)), 'extra': len(set(got) - set(want)), 'twice': again,\n            'status': sum(1 for k in want if k in got and got[k][0] != want[k][0]), 'total': sum(1 for k in want if k in got and got[k][1] != want[k][1]), 'want': len(want)}\n\n\ndef say(tag, name, a):\n    print('%s: %s | orders %d of %d | missing %d | extra %d | a number twice %d | wrong status %d | wrong total %d' % (tag, name, a['orders'], a['want'], a['missing'], a['extra'], a['twice'], a['status'], a['total']))\n\n\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--out', default='out')\n    a = ap.parse_args(argv)\n    out = pathlib.Path(a.out)\n    spec = migrate.load_spec()\n    truth = json.loads((out / 'truth.json').read_text())\n    work = out / 'cutover'\n    work.mkdir(parents=True, exist_ok=True)\n    start = work / 'start.duckdb'\n    faults.build_target(spec, out / 'extract', start)\n    for name in ('naive', 'ordered'):\n        shutil.copy(start, work / (name + '.duckdb'))\n    con = duckdb.connect(str(work / 'ordered.duckdb'))\n    con.execute(\"SET TimeZone = 'UTC'\")\n    prepare(con, spec, out / 'changes.dat')\n    ev = con.execute(\"\"\"SELECT count(*), count(DISTINCT seq), count(*) FILTER (op = 'I'), count(*) FILTER (op = 'U'), count(*) FILTER (op = 'D'),\n        (SELECT count(*) FROM (SELECT seq < max(seq) OVER (ORDER BY src_row ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS back FROM events) WHERE back)\n        FROM events\"\"\").fetchone()\n    print('changes: %d rows in the file | %d different events | %d inserts, %d updates, %d deletes | %d rows arrive after a row with a higher sequence number | %d sent twice' % (ev[0], ev[1], ev[2], ev[3], ev[4], ev[5], ev[0] - ev[1]))\n    late = con.execute(\"\"\"SELECT count(*) FROM events i WHERE i.op = 'I' AND EXISTS (SELECT 1 FROM events u WHERE u.src_key = i.src_key AND u.op <> 'I' AND u.src_row < i.src_row AND u.seq > i.seq)\"\"\").fetchone()[0]\n    print('changes: %d inserts arrive after a later change of the same order' % late)\n    # naive: file order\n    cn = duckdb.connect(str(work / 'naive.duckdb'))\n    prepare(cn, spec, out / 'changes.dat')\n    lost, hit = naive(cn)\n    print('naive: %d updates found no row to change | %d inserts met an order with the same number' % (lost, hit))\n    say('naive', 'after the last event', assess(cn, truth))\n    cn.close()\n    # ordered: three rounds\n    n = ev[0]\n    bounds = [(1, n // 3), (n // 3 + 1, 2 * n // 3), (2 * n // 3 + 1, n)]\n    for i, (lo, hi) in enumerate(bounds, start=1):\n        done, skipped, latest = ordered_round(con, lo, hi)\n        print('ordered: round %d | file rows %d to %d | newest event of %d orders | left alone because a newer one was applied %d | inserted %d, updated %d, deleted %d'\n              % (i, lo, hi, latest, skipped, done['INSERT'], done['UPDATE'], done['DELETE']))\n        say('ordered', 'after round %d' % i, assess(con, truth))\n    done, skipped, latest = ordered_round(con, bounds[2][0], bounds[2][1])\n    print('ordered: round 3 again | inserted %d, updated %d, deleted %d | left alone %d of %d' % (done['INSERT'], done['UPDATE'], done['DELETE'], skipped, latest))\n    done, skipped, latest = ordered_round(con, 1, n)\n    print('ordered: the whole file again | inserted %d, updated %d, deleted %d | left alone %d of %d' % (done['INSERT'], done['UPDATE'], done['DELETE'], skipped, latest))\n    final = assess(con, truth)\n    say('ordered', 'final', final)\n    tomb = con.execute('SELECT count(*) FILTER (is_deleted), count(*) FROM cdc_state').fetchone()\n    print('ordered: the watermark table holds %d orders, %d of them deleted' % (tomb[1], tomb[0]))\n    # the same three rounds, run in the order 3, 1, 2: the job was down, and the rounds were caught up by hand in the wrong order\n    shutil.copy(start, work / 'reversed.duckdb')\n    cr = duckdb.connect(str(work / 'reversed.duckdb'))\n    prepare(cr, spec, out / 'changes.dat')\n    for k in (2, 0, 1):\n        done, skipped, latest = ordered_round(cr, *bounds[k])\n        print('ordered: round %d, run in the order 3, 1, 2 | newest event of %d orders | left alone because a newer one was applied %d | inserted %d, updated %d, deleted %d' % (k + 1, latest, skipped, done['INSERT'], done['UPDATE'], done['DELETE']))\n    say('ordered', 'rounds run in the order 3, 1, 2', assess(cr, truth))\n    cr.close()\n    # the same rounds without the watermark: the newest event of each round wins, even when the table already holds a newer one\n    for name, order in (('1, 2, 3', (0, 1, 2)), ('3, 1, 2', (2, 0, 1))):\n        shutil.copy(start, work / 'unguarded.duckdb')\n        cu = duckdb.connect(str(work / 'unguarded.duckdb'))\n        prepare(cu, spec, out / 'changes.dat')\n        for k in order:\n            ordered_round(cu, *bounds[k], guard=False)\n        say('unguarded', 'rounds run in the order %s' % name, assess(cu, truth))\n        cu.close()\n    # the reconcile of the migration still passes on what the nightly export covers\n    src = rc.Source(out / 'extract', spec)\n    f, detail = rc.check_hashes(con, {t: h for t, h in src.hashes().items() if t == 'customer'}, ['customer'])\n    print('reconcile: customers after the catch-up | %s' % (f[0] if f else 'no difference'))\n    # the dual run: the report of BrewDesk against the warehouse, by UTC day and by Berlin day\n    legacy = {}\n    for line in (out / 'report_legacy.txt').read_text().splitlines()[1:]:\n        d, n_, r = line.split('|')\n        legacy[d] = (int(n_), Decimal(r))\n    by_utc = {d: (n_, Decimal(r)) for d, n_, r in con.execute(\"SELECT strftime(ordered_at, '%Y-%m-%d'), count(*), sum(total) FROM orders WHERE status = 'completed' GROUP BY 1\").fetchall()}\n    by_berlin = {d: (n_, Decimal(r)) for d, n_, r in con.execute(\"SELECT strftime((ordered_at AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin', '%Y-%m-%d'), count(*), sum(total) FROM orders WHERE status = 'completed' GROUP BY 1\").fetchall()}\n    bad_utc = bad_berlin = 0\n    for d in sorted(legacy):\n        u, b = by_utc.get(d, (0, Decimal(0))), by_berlin.get(d, (0, Decimal(0)))\n        bad_utc += u != legacy[d]\n        bad_berlin += b != legacy[d]\n        print('dual run: %s | BrewDesk %d orders %s | warehouse by UTC day %d orders %s | warehouse by Berlin day %d orders %s | %s | %s' % (d, legacy[d][0], legacy[d][1], u[0], u[1], b[0], b[1], 'same' if u == legacy[d] else 'DIFFERENT', 'same' if b == legacy[d] else 'DIFFERENT'))\n    print('dual run: %d of %d days differ by UTC day, %d by Berlin day' % (bad_utc, len(legacy), bad_berlin))\n    con.close()\n    return 0\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n",
  "drift.py": "\"\"\"drift.py: BrewDesk changes its export after the mapping was signed. What does the extract check say, and what would the load do if it ran anyway?\n\nFour small changes to the files that BrewDesk wrote, each one a thing that a source team does without telling anybody:\n  1  a new column LOYALTY at the end of customers.dat\n  2  the column TOTAL of orders.dat is called AMOUNT\n  3  the totals are written as 1468.90 instead of 1.468,90\n  4  the order time is written as 2025-09-01 00:00:00 instead of 01.09.2025 00:00:00\nFor each change the program runs the extract check of migrate.py as it is. Then it loads the changed extract anyway, as if nobody had looked at the check, and compares the new warehouse\nwith the one that the unchanged extract gives. In a real project you do not have that second warehouse: it is the answer key of this experiment.\n\nUsage:  python drift.py [--extract out/extract] [--out out]\n\"\"\"\nimport argparse\nimport csv\nimport datetime as dt\nimport io\nimport pathlib\nimport re\nimport shutil\nimport sys\n\nimport duckdb\n\nimport migrate\n\nTABLES = ('customer', 'orders', 'order_line')\nALL_OK = re.compile(r'^extract check: \\S+ \\| rows (\\d+) of \\1 \\| header ok( \\| sum_\\w+ ok)*$')      # a line of the extract check with nothing to report\n\n\ndef read_rows(path):\n    return list(csv.reader(io.StringIO(path.read_bytes().decode('latin-1'), newline=''), delimiter='|', quotechar='\"'))\n\n\ndef write_rows(path, rows):\n    buf = io.StringIO(newline='')\n    csv.writer(buf, delimiter='|', quotechar='\"', lineterminator='\\n').writerows(rows)\n    path.write_bytes(buf.getvalue().encode('latin-1'))\n\n\ndef new_column(d):\n    rows = read_rows(d / 'customers.dat')\n    write_rows(d / 'customers.dat', [rows[0] + ['LOYALTY']] + [r + ['0'] for r in rows[1:]])\n\n\ndef rename_total(d):\n    rows = read_rows(d / 'orders.dat')\n    rows[0][rows[0].index('TOTAL')] = 'AMOUNT'\n    write_rows(d / 'orders.dat', rows)\n\n\ndef point_decimal(d):\n    rows = read_rows(d / 'orders.dat')\n    i = rows[0].index('TOTAL')\n    for r in rows[1:]:\n        r[i] = r[i].replace('.', '').replace(',', '.')\n    write_rows(d / 'orders.dat', rows)\n\n\ndef iso_time(d):\n    rows = read_rows(d / 'orders.dat')\n    i = rows[0].index('ORD_TS')\n    for r in rows[1:]:\n        r[i] = dt.datetime.strptime(r[i], '%d.%m.%Y %H:%M:%S').strftime('%Y-%m-%d %H:%M:%S')\n    write_rows(d / 'orders.dat', rows)\n\n\nCHANGES = [\n    ('unchanged', 'BrewDesk changes nothing', None),\n    ('column', 'a new column LOYALTY at the end of customers.dat', new_column),\n    ('rename', 'the column TOTAL of orders.dat is called AMOUNT', rename_total),\n    ('point', 'totals are written as 1468.90, not 1.468,90', point_decimal),\n    ('iso', 'the order time is written as 2025-09-01 00:00:00', iso_time),\n]\n\n\nLIMIT = 5.0                       # percent of the rows of one batch that the load may reject before somebody has to look: the example of this lesson, set above the 2.0 that the unchanged extract gives\n\n\ndef money(x):\n    return '{:,.2f}'.format(x or 0)\n\n\ndef problems_of(lines):\n    \"\"\"What the extract check reports, as 'file: reason' for each file that has one.\"\"\"\n    found = []\n    for l in lines:\n        if not l.startswith('extract check: ') or ALL_OK.match(l):\n            continue\n        name, *fields = l[len('extract check: '):].split(' | ')\n        bad = [f for f in fields if not (f == 'header ok' or re.fullmatch(r'rows (\\d+) of \\1', f) or re.fullmatch(r'sum_\\w+ ok', f))]\n        found.append('%s: %s' % (name, ', '.join(bad)))\n    return found\n\n\ndef profile(db):\n    \"\"\"What a person could see in the new warehouse without any answer key: row counts, the sum of the totals, and how much of each batch the load rejected.\"\"\"\n    con = duckdb.connect(str(db), read_only=True)\n    p = {t: con.execute('SELECT count(*) FROM %s' % t).fetchone()[0] for t in TABLES}\n    p['sum_total'] = con.execute('SELECT sum(total) FROM orders').fetchone()[0]\n    share = \"SELECT batch, tbl, round(100.0 * rejected / rows_read, 1) FROM migration_log WHERE rows_read > 0\"\n    p['worst'] = con.execute(share + ' ORDER BY 3 DESC, batch LIMIT 1').fetchone()\n    over = con.execute(share + ' AND 100.0 * rejected / rows_read > %s ORDER BY batch LIMIT 1' % LIMIT).fetchone()\n    p['over'] = over[0] if over else None\n    why = con.execute(\"SELECT reason, count(*) FROM migration_ledger WHERE tbl = 'orders' AND disposition = 'rejected' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 1\").fetchone()\n    p['why'] = why or ('-', 0)\n    con.close()\n    return p\n\n\ndef compare(db, good):\n    \"\"\"Rows of the new warehouse that the right warehouse does not hold, and rows of the right warehouse that the new one does not hold.\"\"\"\n    con = duckdb.connect(str(db), read_only=True)\n    con.execute(\"ATTACH '%s' AS good (READ_ONLY)\" % good)\n    differ = sum(con.execute('SELECT count(*) FROM (SELECT * FROM %s EXCEPT SELECT * FROM good.%s)' % (t, t)).fetchone()[0] for t in TABLES)\n    missing = sum(con.execute('SELECT count(*) FROM (SELECT * FROM good.%s EXCEPT SELECT * FROM %s)' % (t, t)).fetchone()[0] for t in TABLES)\n    con.close()\n    return differ, missing\n\n\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--extract', default='out/extract')\n    ap.add_argument('--out', default='out')\n    ap.add_argument('--mapping', default=str(migrate.HERE / 'mapping.yaml'))\n    a = ap.parse_args(argv)\n    spec = migrate.load_spec(a.mapping)\n    out = pathlib.Path(a.out)\n    good = None\n    for n, (key, what, change) in enumerate(CHANGES):\n        d = out / ('drift_' + key)\n        db = out / ('drift_%s.duckdb' % key)\n        shutil.rmtree(d, ignore_errors=True)\n        db.unlink(missing_ok=True)\n        shutil.copytree(a.extract, d)\n        if change:\n            change(d)\n        lines = []\n        accepted = migrate.check_extract(spec, d, out=lines.append)\n        problems = problems_of(lines)\n        steps = []\n        rc = migrate.run(spec, d, db, out=steps.append)\n        failed = [l for l in steps if ' | failed: ' in l]\n        p = profile(db)\n        if good is None:\n            good, differ, missing = db, 0, 0\n        else:\n            differ, missing = compare(db, good)\n        print('%d | %s' % (n, what))\n        print('  extract check : %s%s' % ('accepted' if accepted else 'rejected', '' if accepted else ' | ' + ' ; '.join(problems)))\n        if failed:\n            batch, msg = failed[0].split(' | failed: ', 1)\n            print('  load anyway   : stops at %s | %s | exit code %d' % (batch, msg.split('\\n')[0], rc))\n        else:\n            print('  load anyway   : completes with exit code %d | customers %d, orders %s, order lines %s, sum of the totals %s' % (rc, p['customer'], format(p['orders'], ','), format(p['order_line'], ','), money(p['sum_total'])))\n            print('  rejected rows : the worst batch rejects %s%% of its rows | most rejected orders: %s (%d) | batches above the limit of %s%%: %s' % (p['worst'][2], p['why'][0], p['why'][1], LIMIT, 'none' if p['over'] is None else 'from batch %d' % p['over']))\n        print('  against the load of the unchanged extract: %s rows differ, %s rows missing' % (format(differ, ','), format(missing, ',')))\n        print('result: %s | %s | %s | %s | %s | %d | %d | %d | %d | %s | %d | %d | %s | %s | %s | %d' % (key, what, 'accepted' if accepted else 'rejected', ' ; '.join(problems) or '-', 'stops' if failed else 'completes', rc, p['customer'], p['orders'], p['order_line'],\n                                                                                              p['sum_total'] if p['sum_total'] is not None else '-', differ, missing, '-' if failed else p['worst'][2], p['over'] if p['over'] is not None else '-', p['why'][0], p['why'][1]))\n    return 0\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n",
  "faults.py": "\"\"\"faults.py: the ways a migration goes wrong without an error message.\n\nSix faults of the mapping (one edit of mapping.yaml each, applied to a copy of the spec) and three damages of a finished run (done to a copy of a good target).\nEach bad target has the right number of rows or close to it, and every one of them loads without an error. matrix.py asks four checks about all of them.\n\nUsage:  python faults.py [--out out]      (needs out/extract, which legacy.py writes)\n\"\"\"\nimport argparse\nimport copy\nimport pathlib\nimport shutil\nimport sys\n\nimport duckdb\n\nimport migrate\n\n\ndef column(spec, table, name):\n    return next(c for c in spec['tables'][table]['columns'] if c['name'] == name)\n\n\n# ---- six faults of the mapping --------------------------------------------------------------------------------------------------------------------------\ndef amount_naive(spec):\n    \"\"\"The comma becomes a dot and nothing else is done. '12,50' is 12.50. '1.234,50' becomes '1.234.50', which is not a number, so the column is NULL and the row loads anyway.\"\"\"\n    for table, name, src in (('orders', 'total', 'TOTAL'), ('customers', 'credit_limit', 'CREDIT_LIMIT'), ('order_lines', 'unit_price', 'PRICE')):\n        c = column(spec, table, name)\n        c['expr'] = \"TRY_CAST(replace(%s, ',', '.') AS DECIMAL(10,2))\" % src\n        c['lenient'] = True\n\n\ndef date_fallback(spec):\n    \"\"\"Read month.day first and day.month when that fails. A day above 12 cannot be a month, so those dates read right. 04.03.2025 reads as 3 April, with no error.\"\"\"\n    spec['tables']['orders']['let']['local_ts'] = \"coalesce(try_strptime(ORD_TS, '%m.%d.%Y %H:%M:%S'), try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S'))\"\n\n\ndef no_trim(spec):\n    \"\"\"The extract pads text with blanks, like a CHAR column. 'WEB ' and 'WEB' are two values in the warehouse.\"\"\"\n    column(spec, 'orders', 'store_code')['expr'] = 'STORE'\n    column(spec, 'customers', 'name')['expr'] = 'NAME'\n    column(spec, 'customers', 'city')['expr'] = 'CITY'\n\n\ndef email_empty(spec):\n    \"\"\"An empty email and the text N/A are kept as they are, so the warehouse has 43 values that mean 'no email' and none of them is NULL.\"\"\"\n    c = column(spec, 'customers', 'email')\n    c['expr'] = 'lower(trim(EMAIL))'\n    c.pop('null_if')\n\n\ndef status_map(spec):\n    \"\"\"R (refunded) copied from the line above: the mapping says cancelled.\"\"\"\n    column(spec, 'orders', 'status')['expr'] = \"CASE STATUS WHEN 'A' THEN 'completed' WHEN 'S' THEN 'cancelled' WHEN 'O' THEN 'open' WHEN 'R' THEN 'cancelled' END\"\n\n\ndef local_as_utc(spec):\n    \"\"\"The clock reading of Berlin is stored as if it were UTC: no conversion, so every time is one or two hours late.\"\"\"\n    column(spec, 'orders', 'ordered_at')['expr'] = '{local_ts}'\n\n\nMAPPING_FAULTS = {'amount_naive': amount_naive, 'date_fallback': date_fallback, 'no_trim': no_trim, 'email_empty': email_empty, 'status_map': status_map, 'local_as_utc': local_as_utc}\n\n\n# ---- three damages of a run -----------------------------------------------------------------------------------------------------------------------------\ndef batch_range(spec, b):\n    lo = spec['batches']['first_order'] + (b - 1) * spec['batches']['size']\n    return lo, lo + spec['batches']['size'] - 1\n\n\ndef lost_batch(con, spec, b=4):\n    \"\"\"Batch 4 (500 order numbers and their lines) is not in the tables. The ledger of the run still says that it was loaded.\"\"\"\n    lo, hi = batch_range(spec, b)\n    con.execute('DELETE FROM orders WHERE order_id BETWEEN %d AND %d' % (lo, hi))\n    con.execute('DELETE FROM order_line WHERE order_id BETWEEN %d AND %d' % (lo, hi))\n\n\ndef double_batch(con, spec, b=3):\n    \"\"\"Batch 3 ran twice. The tables have no primary key, as in Snowflake and BigQuery, where a key is declared and not enforced, so nothing stopped the second copy.\"\"\"\n    lo, hi = batch_range(spec, b)\n    con.execute('INSERT INTO orders SELECT * FROM orders WHERE order_id BETWEEN %d AND %d' % (lo, hi))\n    con.execute('INSERT INTO order_line SELECT * FROM order_line WHERE order_id BETWEEN %d AND %d' % (lo, hi))\n\n\ndef swap_totals(con, spec):\n    \"\"\"Two orders of one day, one store and one status exchange their totals. Every count, every sum and every group total stays the same.\"\"\"\n    a, b = con.execute(\"\"\"SELECT x.order_id, y.order_id FROM orders x JOIN orders y\n        ON x.status = y.status AND x.store_code = y.store_code AND CAST(x.ordered_at AS DATE) = CAST(y.ordered_at AS DATE) AND x.order_id < y.order_id AND x.total <> y.total\n        ORDER BY x.order_id LIMIT 1\"\"\").fetchone()\n    ta, tb = (con.execute('SELECT total FROM orders WHERE order_id = %d' % i).fetchone()[0] for i in (a, b))\n    con.execute('UPDATE orders SET total = ? WHERE order_id = ?', [tb, a])\n    con.execute('UPDATE orders SET total = ? WHERE order_id = ?', [ta, b])\n    return a, b\n\n\nDAMAGES = {'lost_batch': lost_batch, 'double_batch': double_batch, 'swap_totals': swap_totals}\n\n# the first three tables of each target, with the key of each\nTABLES = {'customer': ('customers', 'customer_id'), 'orders': ('orders', 'order_id'), 'order_line': ('order_lines', 'order_id, line_no')}\n\n\ndef build_target(spec, extract, db):\n    \"\"\"One migration run into a fresh database file. What the run prints is thrown away.\"\"\"\n    pathlib.Path(db).unlink(missing_ok=True)\n    rc = migrate.run(spec, extract, db, out=lambda s: None)\n    assert rc == 0, 'the migration failed'\n\n\ndef faulty(spec, name):\n    \"\"\"A copy of the spec with one fault in it.\"\"\"\n    bad = copy.deepcopy(spec)\n    MAPPING_FAULTS[name](bad)\n    return bad\n\n\ndef build_all(out='out', extract=None, spec=None):\n    \"\"\"The good target and the nine bad ones, as files in <out>/faults. Returns {name: path}.\"\"\"\n    out = pathlib.Path(out)\n    extract = extract or out / 'extract'\n    work = out / 'faults'\n    work.mkdir(parents=True, exist_ok=True)\n    spec = spec or migrate.load_spec()\n    paths = {'good': work / 'good.duckdb'}\n    build_target(spec, extract, paths['good'])\n    for name in MAPPING_FAULTS:\n        paths[name] = work / (name + '.duckdb')\n        build_target(faulty(spec, name), extract, paths[name])\n    for name, damage in DAMAGES.items():\n        paths[name] = work / (name + '.duckdb')\n        shutil.copy(paths['good'], paths[name])\n        con = duckdb.connect(str(paths[name]))\n        damage(con, spec)\n        con.close()\n    return paths\n\n\ndef counts(db, good):\n    \"\"\"Row counts of the three tables, and per table how many rows differ from the good target, row for row (EXCEPT ALL counts a changed row on both sides).\"\"\"\n    con = duckdb.connect(':memory:')\n    con.execute(\"ATTACH '%s' AS bad (READ_ONLY)\" % db)\n    same = pathlib.Path(db).resolve() == pathlib.Path(good).resolve()\n    if not same:\n        con.execute(\"ATTACH '%s' AS good (READ_ONLY)\" % good)\n    n = {t: con.execute('SELECT count(*) FROM bad.%s' % t).fetchone()[0] for t in TABLES}\n    if same:\n        return n, {t: 0 for t in TABLES}, {t: 0 for t in TABLES}\n    new = {t: con.execute('SELECT count(*) FROM (SELECT * FROM bad.%s EXCEPT ALL SELECT * FROM good.%s)' % (t, t)).fetchone()[0] for t in TABLES}\n    gone = {t: con.execute('SELECT count(*) FROM (SELECT * FROM good.%s EXCEPT ALL SELECT * FROM bad.%s)' % (t, t)).fetchone()[0] for t in TABLES}\n    return n, new, gone\n\n\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--out', default='out')\n    a = ap.parse_args(argv)\n    paths = build_all(a.out)\n    for name, p in paths.items():\n        n, new, gone = counts(p, paths['good'])\n        print('target: %s | orders %d | customers %d | order_lines %d | rows not in the good target %d | rows only in the good target %d'\n              % (name, n['orders'], n['customer'], n['order_line'], sum(new.values()), sum(gone.values())))\n        print('by table: %s | not in the good target: customers %d, orders %d, order_lines %d | only in the good target: customers %d, orders %d, order_lines %d'\n              % ((name, new['customer'], new['orders'], new['order_line'], gone['customer'], gone['orders'], gone['order_line'])))\n    return 0\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n",
  "legacy.py": "\"\"\"BrewDesk, the made-up order system of Kaffeehaus Nord, a coffee chain that Brewline bought, and the files that its nightly job exports.\n\nThe files look the way an old system writes them: delimited by a pipe, ISO-8859-1 (latin-1), German dates and numbers, local time without an offset, CHAR columns padded with blanks\nand codes that only the old team can read. Nothing is random: every row is a formula of its number. Problems of a known size are put in on purpose, and `truth.json` lists\nwhich row carries which problem. The migration never reads the truth: a program reads it at the end, to say what the migration found and what it missed.\n\nRun:  python legacy.py [folder]      writes extract/ (the nightly export), extract_run1/ (the first export, cut off by a full disk), changes.dat and truth.json into the folder (default: out)\n\"\"\"\nimport datetime as dt\nimport json\nimport pathlib\nimport sys\nfrom decimal import Decimal\nfrom zoneinfo import ZoneInfo\n\nBERLIN = ZoneInfo('Europe/Berlin')\nUTC = dt.timezone.utc\nFIRST_DAY = dt.date(2025, 9, 1)          # the first Berlin day of the orders\nDAYS = 91                                # 1 September to 30 November 2025\nCHANGE_DAYS = 7                          # 1 to 7 December: the changes that the legacy system takes after the export\nORDERS = 3000                            # distinct order numbers\nCUSTOMERS = 300\nFIRST_ORDER = 100001\nREPEAT_DAY = dt.date(2025, 10, 26)       # the night that the clocks went back: 02:00 to 02:59 local time happened twice\n\nFIRST = ['Jürgen', 'Björn', 'Sören', 'André', 'Zoë', 'Anna', 'Lukas', 'Mia', 'Jonas', 'Lea', 'Finn', 'Emma', 'Noah', 'Hannah', 'Paul', 'Lina', 'Felix', 'Marie', 'Ben', 'Sophie', 'Tim', 'Clara', 'Max', 'Greta']\nLAST = ['Müller', 'Schröder', 'Weiß', 'Köhler', 'Böhm', 'Meier', 'Schulz', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Richter', 'Klein', 'Wolf', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Lange', 'Schmitt', 'Werner']\nCITIES = ['HAMBURG', 'BREMEN', 'HANNOVER', 'KIEL', 'LÜBECK', 'ROSTOCK', 'SCHWERIN', 'OLDENBURG', 'FLENSBURG', 'BRAUNSCHWEIG']\nCAFES = ['HH', 'HB', 'H', 'KI', 'HL', 'HRO', 'SN', 'OL', 'FL']\nNOTES = ['', '', '', '', '', '', 'Bitte klingeln', 'Ohne Zucker', 'Für Oma, zum Geburtstag', 'Lieferung nach 18 Uhr', 'Größe: groß', 'Zweiter Stock']\nSKUS = [('BEAN-ESP-1KG', 2490, 4), ('BEAN-FIL-1KG', 2150, 3), ('BEAN-DEC-500', 1380, 2), ('CAPS-100', 3900, 2), ('MILK-OAT-6', 960, 2), ('SYRUP-VAN', 795, 2), ('MUG-CLASSIC', 1190, 2),\n        ('GRIND-HAND', 6400, 1), ('MACH-HOME', 34900, 1), ('MACH-PRO', 129000, 1), ('GRIND-PRO', 48900, 1), ('SUBSCR-ANN', 24000, 1)]\nSLOTS = [s for s in SKUS for _ in range(s[2])]\nTRANSLIT = {'ü': 'ue', 'ö': 'oe', 'ä': 'ae', 'ß': 'ss', 'é': 'e', 'ë': 'e'}\n\nCUSTOMER_HEADER = 'CUST_NO|NAME|CITY|CREATED|EMAIL|CREDIT_LIMIT|ACTIVE'\nORDER_HEADER = 'ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|TOTAL|NOTE|UPD_TS|DEL'\nLINE_HEADER = 'ORD_NO|LINE|SKU|QTY|PRICE'\nCHANGE_HEADER = 'SEQ|OP|CH_TS|' + ORDER_HEADER\n\n\ndef de_num(cents):\n    \"\"\"12345 cents as '123,45' and 123450 as '1.234,50': the dot groups thousands and the comma starts the cents.\"\"\"\n    return '{:,}'.format(cents // 100).replace(',', '.') + ',' + '%02d' % (cents % 100)\n\n\ndef de_date(d):\n    return d.strftime('%d.%m.%Y')\n\n\ndef de_ts(t):\n    return t.strftime('%d.%m.%Y %H:%M:%S')\n\n\ndef fld(s):\n    \"\"\"A field that holds the delimiter, a quote or a line break is wrapped in quotes, and a quote inside is written twice.\"\"\"\n    return '\"' + s.replace('\"', '\"\"') + '\"' if any(c in s for c in '|\"\\n') else s\n\n\ndef put(folder, name, header, rows):\n    \"\"\"Write a file in latin-1. Characters outside latin-1 would stop the program here, which is the point of using only those that fit.\"\"\"\n    text = header + '\\n' + ''.join('|'.join(fld(x) for x in r) + '\\n' for r in rows)\n    (folder / name).write_bytes(text.encode('latin-1'))\n    return text\n\n\ndef pick(pool, n, k, p, taken):\n    \"\"\"n members of the pool, in the order of (member * k) % p, skipping the ones that already carry a problem.\"\"\"\n    out = []\n    for i in sorted(pool, key=lambda i: ((i * k) % p, i)):\n        if i not in taken:\n            out.append(i)\n            taken.add(i)\n            if len(out) == n:\n                break\n    return out\n\n\ndef customers():\n    rows, truth = [], {}\n    taken = set()\n    ids = list(range(1, CUSTOMERS + 1))\n    sentinel = pick(ids, 17, 31, 307, taken)\n    blank = pick(ids, 31, 17, 311, taken)\n    na = pick(ids, 12, 23, 313, taken)\n    for i in ids:\n        first, last = FIRST[(i * 7) % 24], LAST[(i * 11 + 3) % 24]\n        name = '%s %s' % (first, last)\n        email = ('%s.%s%d@mail.example' % (first, last, i)).lower()\n        for a, b in TRANSLIT.items():\n            email = email.replace(a, b)\n        created = dt.date(2019, 1, 1) + dt.timedelta(days=(i * 53) % 2400)\n        limit = (25000, 50000, 75000, 100000, 125050, 250000, 500000)[(i * 5) % 7]\n        rows.append(['%06d' % i, name.ljust(24), CITIES[(i * 3) % 10].ljust(16),\n                     '00.00.0000' if i in sentinel else de_date(created), '' if i in blank else 'N/A' if i in na else email, de_num(limit), 'N' if i % 9 == 0 else 'J'])\n    for i in sentinel:\n        truth[i] = 'created_sentinel'\n    for i in blank:\n        truth[i] = 'email_blank'\n    for i in na:\n        truth[i] = 'email_na'\n    return rows, truth\n\n\ndef build_orders():\n    \"\"\"The state of the legacy database at the export: one dict per physical row, in the order of the file.\"\"\"\n    extra = ORDERS - 6 - 32 * DAYS\n    longer = set(sorted(range(DAYS), key=lambda d: ((d * 37) % 91, d))[:extra])\n    items = []                                                   # (instant, store)\n    for d in range(DAYS):\n        day = FIRST_DAY + dt.timedelta(days=d)\n        for k in range(32 + (1 if d in longer else 0)):\n            web = (d * 3 + k * 5) % 10 < 3\n            minutes = (k * 211 + d * 97) % 1440 if web else 7 * 60 + (k * 53 + d * 17) % (12 * 60)\n            if day == REPEAT_DAY and 120 <= minutes < 180:\n                minutes += 60                                    # no natural order in the repeated hour: the six that are there were put there on purpose\n            local = dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=minutes, seconds=(k * 29 + d * 7) % 60)\n            items.append((local.replace(tzinfo=BERLIN).astimezone(UTC), 'WEB' if web else CAFES[(d * 5 + k * 7) % 9]))\n    for h, m, s in ((0, 5, 13), (0, 21, 40), (0, 50, 2), (1, 10, 31), (1, 26, 8), (1, 41, 55)):     # three in the first 02:xx (summer time) and three in the second 02:xx (winter time)\n        items.append((dt.datetime(2025, 10, 26, h, m, s, tzinfo=UTC), 'WEB'))\n    items.sort(key=lambda x: x[0])\n    return items\n\n\ndef lines_of(no):\n    out = []\n    for ln in range(1 + no % 4 + (1 if no % 5 == 0 else 0)):\n        sku, price, _ = SLOTS[(no * 7 + (ln + 1) * 13) % len(SLOTS)]\n        qty = 1 + (no // 3 + ln * 5) % (1 if price >= 20000 else 6)\n        out.append((ln + 1, sku, qty, price))\n    return out\n\n\ndef world():\n    \"\"\"Everything: customers, orders and lines as strings, the planted problems and the changes after the export.\"\"\"\n    truth = {'customers': {}, 'orders': {}, 'lines': {}, 'instants': {}}\n    cust_rows, cust_truth = customers()\n    truth['customers'] = {'%06d' % k: v for k, v in cust_truth.items()}\n    items = build_orders()\n    nos = [FIRST_ORDER + i for i in range(len(items))]\n    taken = set()\n    ambiguous = [no for no, (t, s) in zip(nos, items) if t.date() == REPEAT_DAY and dt.time(0, 0) <= t.time() < dt.time(2, 0) and s == 'WEB' and t.second in (13, 40, 2, 31, 8, 55)]\n    taken.update(ambiguous)\n    mark = {}\n\n    def plant(kind, ids):\n        for i in ids:\n            mark.setdefault(i, []).append(kind)\n        return ids\n\n    dup_exact = plant('dup_exact', pick(nos, 6, 19, 997, taken))\n    dup_conflict = plant('dup_conflict', pick(nos, 5, 29, 991, taken))\n    unpadded = plant('cust_unpadded', pick(nos, 40, 13, 983, taken))\n    orphan = plant('cust_orphan', pick(nos, 9, 41, 977, taken))\n    unknown = plant('status_unknown', pick(nos, 7, 43, 971, taken))\n    pipe = plant('note_pipe', pick(nos, 11, 47, 967, taken))\n    newline = plant('note_newline', pick(nos, 5, 53, 953, taken))\n    deleted = plant('deleted', pick(nos, 60, 59, 947, taken))\n    mismatch = plant('total_mismatch', pick(nos, 14, 61, 941, taken))\n    plant('ambiguous_hour', ambiguous)\n    last_open = dt.datetime(2025, 11, 29, tzinfo=BERLIN).astimezone(UTC)\n\n    orders, lines = [], []\n    for no, (instant, store) in zip(nos, items):\n        truth['instants'][str(no)] = instant.strftime('%Y-%m-%d %H:%M:%S')\n        local = instant.astimezone(BERLIN).replace(tzinfo=None)\n        ls = lines_of(no)\n        total = sum(q * p for _, _, q, p in ls)\n        status = 'S' if no % 17 == 0 else 'R' if no % 23 == 0 else 'O' if instant >= last_open and no % 2 == 0 else 'A'\n        if no in unknown:\n            status = 'Q'\n        if no in mismatch:\n            total += 10 if no % 2 == 0 else -250\n        upd = local + dt.timedelta(minutes=(no * 7) % 45)\n        if no in ambiguous:\n            upd = local                                          # not updated since it was created: the only time of such a row is its order time\n        cust = 1 + (no * 37 + 11) % CUSTOMERS\n        cust_no = '%06d' % (300 + 1 + orphan.index(no)) if no in orphan else str(cust) if no in unpadded else '%06d' % cust\n        note = NOTES[(no * 5) % 12]\n        if no in pipe:\n            note = 'Hafer|Soja'\n        if no in newline:\n            note = 'Zeile 1\\nZeile 2'\n        orders.append({'no': no, 'cust': cust_no, 'store': store, 'ts': local, 'status': status, 'total': total, 'note': note, 'upd': upd, 'del': 'J' if no in deleted else ''})\n        for ln, sku, qty, price in ls:\n            lines.append({'no': no, 'line': ln, 'sku': sku, 'qty': str(qty), 'price': price, 'real_qty': qty})\n    rows_by_no = {o['no']: o for o in orders}\n    # two copies of an order that the legacy database does not forbid: a double click gives an identical row, an edit that was saved as delete and insert gives a newer row\n    copies = []\n    for no in dup_exact:\n        copies.append(('after', dict(rows_by_no[no])))\n    stale = []\n    for no in dup_conflict:\n        old = dict(rows_by_no[no])\n        old.update(total=old['total'] + 500, status='O', upd=old['ts'] - dt.timedelta(minutes=30) if False else old['upd'] - dt.timedelta(minutes=20))\n        stale.append((no, old))\n    for no in dup_exact:\n        mark[no] = ['dup_exact']\n    # order lines: eight bad quantities and 25 lines whose order was purged\n    bad = pick([i for i in range(1, len(lines))], 8, 71, 7919, set(i for i, l in enumerate(lines) if l['no'] in mark))\n    for j, i in enumerate(bad):\n        lines[i]['qty'] = 'x%d' % lines[i]['real_qty'] if j < 5 else ''\n        truth['lines']['%d-%d' % (lines[i]['no'], lines[i]['line'])] = 'qty_bad'\n    for j in range(25):\n        lines.append({'no': 99001 + j // 3, 'line': 1 + j % 3, 'sku': SLOTS[(j * 5) % len(SLOTS)][0], 'qty': str(1 + j % 4), 'price': SLOTS[(j * 5) % len(SLOTS)][1], 'real_qty': 1 + j % 4})\n        truth['lines']['%d-%d' % (99001 + j // 3, 1 + j % 3)] = 'line_orphan'\n    for no, kinds in mark.items():\n        truth['orders'][str(no)] = kinds\n    return truth, cust_rows, orders, copies, stale, lines\n\n\ndef order_row(o):\n    return ['%d' % o['no'], o['cust'], o['store'].ljust(4), de_ts(o['ts']), o['status'], de_num(o['total']), o['note'], de_ts(o['upd']), o['del']]\n\n\ndef line_row(l):\n    return ['%d' % l['no'], '%d' % l['line'], l['sku'], l['qty'], de_num(l['price'])]\n\n\ndef change_events(orders, skip):\n    \"\"\"The changes of 1 to 7 December: new orders, updates and deletes. An update or a delete only goes to an order that exists at that moment and carries no planted problem.\"\"\"\n    ev = []\n    nxt = FIRST_ORDER + ORDERS\n    inserted = []                                                # order numbers that were inserted on an earlier day\n    open_ids = sorted(o['no'] for o in orders if o['status'] == 'O' and not o['del'] and o['no'] not in skip)\n    cold = sorted(o['no'] for o in orders if o['status'] == 'A' and not o['del'] and o['no'] % 7 == 3 and o['no'] not in skip)\n    used_u, dead = {}, set()\n    for e in range(CHANGE_DAYS):\n        day = dt.date(2025, 12, 1) + dt.timedelta(days=e)\n        todays, fresh = [], []\n        news = []\n        for k in range(26 + (e * 3) % 5):\n            web = (e * 3 + k * 5) % 10 < 3\n            minutes = (k * 211 + e * 97) % 1440 if web else 7 * 60 + (k * 53 + e * 17) % (12 * 60)\n            news.append((dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=minutes, seconds=(k * 29 + e * 7) % 60), k, web))\n        for t, k, web in sorted(news):\n            no = nxt\n            nxt += 1\n            ls = lines_of(no)\n            row = {'no': no, 'cust': '%06d' % (1 + (no * 37 + 11) % CUSTOMERS), 'store': 'WEB' if web else CAFES[(e * 5 + k * 7) % 9], 'ts': t, 'status': 'A' if no % 5 else 'O',\n                   'total': sum(q * p for _, _, q, p in ls), 'note': NOTES[(no * 5) % 12], 'upd': t, 'del': ''}\n            todays.append((t, 'I', row))\n            fresh.append((t, no))\n        for k in range(2):                                       # the deletes first, so that no update of the day goes to an order that is deleted that day\n            t = dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=9 * 60 + (k * 191 + e * 53) % (9 * 60))\n            pool = [n for n in (cold if k == 0 else inserted + [n for t0, n in fresh if t0 < t]) if n not in dead]\n            if pool:\n                no = pool[(k * 11 + e * 3 + 1) % len(pool)]\n                dead.add(no)\n                todays.append((t, 'D', {'no': no}))\n        for k in range(12):\n            t = dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=8 * 60 + (k * 67 + e * 31) % (11 * 60), seconds=(k * 13 + e) % 60)\n            pool = open_ids if k % 3 == 0 else inserted + [n for t0, n in fresh if t0 < t] if k % 3 == 1 else cold\n            pool = [n for n in pool if n not in dead and used_u.get(n, 0) < 2]\n            if pool:\n                no = pool[(k * 7 + e * 5) % len(pool)]\n                used_u[no] = used_u.get(no, 0) + 1\n                todays.append((t, 'U', {'no': no, 'k': k}))\n        inserted.extend(n for _, n in fresh)\n        ev.extend(todays)\n    ev.sort(key=lambda x: (x[0], x[1]))\n    return ev\n\n\ndef apply_event(state, kind, payload, t):\n    \"\"\"What the legacy database holds after one change. The state is a dict from order number to row.\"\"\"\n    if kind == 'I':\n        state[payload['no']] = dict(payload)\n    elif kind == 'U' and payload['no'] in state:\n        row = dict(state[payload['no']])\n        k = payload['k'] % 3\n        if row['status'] == 'O':\n            row['status'] = 'A'\n        elif k == 0:\n            row['status'] = 'R'\n        else:\n            row['total'] = row['total'] * 95 // 100\n        row['upd'] = t\n        state[payload['no']] = row\n    elif kind == 'D':\n        state.pop(payload['no'], None)\n\n\ndef changes(orders, skip):\n    \"\"\"Returns the events as rows of the file, in the order that the file delivers them, and the state of the database after the last one.\"\"\"\n    state = {o['no']: dict(o) for o in orders}\n    ev = change_events(orders, skip)\n    out = []\n    for seq, (t, kind, payload) in enumerate(ev, start=1):\n        apply_event(state, kind, payload, t)\n        if kind == 'D':\n            row = ['%d' % seq, 'D', de_ts(t), '%d' % payload['no']] + [''] * 8          # a delete carries the order number and nothing else\n        else:\n            r = state[payload['no']]\n            row = ['%d' % seq, kind, de_ts(t)] + order_row(r)\n        out.append((seq, row, payload['no'], kind))\n    batches = [out[i:i + 12] for i in range(0, len(out), 12)]\n    for b, batch in enumerate(batches):\n        if b % 3 == 1:\n            batch.reverse()\n        elif b % 3 == 2:\n            for i in range(0, len(batch) - 1, 2):\n                batch[i], batch[i + 1] = batch[i + 1], batch[i]\n    late = []\n    for b, batch in enumerate(batches[:-3]):\n        for ev_ in list(batch):\n            seq, row, no, kind = ev_\n            if kind == 'I' and len(late) < 6 and any(k2 == 'U' and n2 == no and s2 > seq and s2 < seq + 30 for s2, _, n2, k2 in out):\n                batch.remove(ev_)\n                batches[b + 2].append(ev_)\n                late.append((seq, no))\n    final = []\n    for b, batch in enumerate(batches):\n        final.extend(batch)\n        if b == 10:\n            final.extend(batches[10])                             # a replay: the capture job sent batch 10 a second time after a retry\n    return final, state, late\n\n\ndef write_all(folder):\n    folder = pathlib.Path(folder)\n    ex = folder / 'extract'\n    ex.mkdir(parents=True, exist_ok=True)\n    truth, cust_rows, orders, copies, stale, lines = world()\n    order_rows = [order_row(o) for o in orders]\n    by_no = {o['no']: i for i, o in enumerate(orders)}\n    out_rows = []\n    copy_after = {o['no']: o for _, o in copies}\n    stale_before = dict(stale)\n    for o, r in zip(orders, order_rows):\n        if o['no'] in stale_before:\n            out_rows.append(order_row(stale_before[o['no']]))\n        out_rows.append(r)\n        if o['no'] in copy_after:\n            out_rows.append(order_row(copy_after[o['no']]))\n    line_rows = [line_row(l) for l in lines]\n    put(ex, 'customers.dat', CUSTOMER_HEADER, cust_rows)\n    put(ex, 'orders.dat', ORDER_HEADER, out_rows)\n    put(ex, 'order_lines.dat', LINE_HEADER, line_rows)\n    total_cents = sum(int(r[5].replace('.', '').replace(',', '')) for r in out_rows)\n    limit_cents = sum(int(r[5].replace('.', '').replace(',', '')) for r in cust_rows)\n    control = ['BrewDesk nightly export, 2025-12-01 00:00:05, Europe/Berlin, ISO-8859-1',\n               'customers rows=%d sum_credit_limit=%s' % (len(cust_rows), (Decimal(limit_cents) / 100).quantize(Decimal('0.01'))),\n               'orders rows=%d sum_total=%s' % (len(out_rows), (Decimal(total_cents) / 100).quantize(Decimal('0.01'))),\n               'order_lines rows=%d' % len(line_rows)]\n    (ex / 'control.txt').write_text('\\n'.join(control) + '\\n', encoding='latin-1')\n    # the first export, cut off by a full disk in the middle of a line of orders.dat\n    r1 = folder / 'extract_run1'\n    r1.mkdir(exist_ok=True)\n    for f in ('customers.dat', 'order_lines.dat', 'control.txt'):\n        (r1 / f).write_bytes((ex / f).read_bytes())\n    data = (ex / 'orders.dat').read_bytes()\n    cut = data.index(b'\\n', int(len(data) * 0.9935)) - 14\n    (r1 / 'orders.dat').write_bytes(data[:cut])\n    ev, state, late = changes(orders, set(int(k) for k in truth['orders']))\n    put(folder, 'changes.dat', CHANGE_HEADER, [r for _, r, _, _ in ev])\n    # the nightly report of the legacy system: revenue per Berlin day of the orders that were completed, after all the changes\n    rep = {}\n    for o in state.values():\n        if o['status'] == 'A' and not o['del'] and o['ts'].date() >= dt.date(2025, 12, 1):\n            day = o['ts'].date().isoformat()\n            n, c = rep.get(day, (0, 0))\n            rep[day] = (n + 1, c + o['total'])\n    (folder / 'report_legacy.txt').write_text('day|orders|revenue\\n' + ''.join('%s|%d|%s\\n' % (d, n, (Decimal(c) / 100).quantize(Decimal('0.01'))) for d, (n, c) in sorted(rep.items())))\n    truth['late_inserts'] = [s for s, _ in late]\n    truth['final'] = {str(k): {'status': v['status'], 'total': str((Decimal(v['total']) / 100).quantize(Decimal('0.01')))} for k, v in sorted(state.items())}\n    (folder / 'truth.json').write_text(json.dumps(truth, indent=1, sort_keys=True, ensure_ascii=False))\n    return truth, cust_rows, out_rows, line_rows, ev, control\n\n\nif __name__ == '__main__':\n    out = sys.argv[1] if len(sys.argv) > 1 else 'out'\n    truth, cust_rows, out_rows, line_rows, ev, control = write_all(out)\n    kinds = {}\n    for table in ('customers', 'orders', 'lines'):\n        for v in truth[table].values():\n            for k in (v if isinstance(v, list) else [v]):\n                kinds[k] = kinds.get(k, 0) + 1\n    print('files: customers.dat %d rows | orders.dat %d rows | order_lines.dat %d rows | changes.dat %d events' % (len(cust_rows), len(out_rows), len(line_rows), len(ev)))\n    for k in sorted(kinds):\n        print('planted: %s | %d' % (k, kinds[k]))\n    print('kinds: %d' % len(kinds))\n",
  "mapping.yaml": "# mapping.yaml: BrewDesk (the legacy order system) to the warehouse.\n# The legacy team, the warehouse team and the finance owner sign this file. migrate.py reads it and writes the SQL, so the document and the load cannot drift apart.\n# A name in capitals is a column of the extract (text, as BrewDesk wrote it). A name in small letters is a column of the warehouse.\nversion: 3\ntimezone: Europe/Berlin            # BrewDesk wrote local time without an offset\nrepeated_hour:                     # the night that the clocks went back: this local hour happened twice\n  from: '2025-10-26 02:00:00'\n  to: '2025-10-26 03:00:00'        # inside it, the first run of order numbers is summer time (UTC+2) and the run after the time went backwards is winter time (UTC+1)\nbatches:\n  first_order: 100001              # orders are loaded in batches of 500 order numbers, and their lines follow\n  size: 500\n\norder_columns: &order_columns      # one definition of an order: the nightly export and the change feed both use it\n  - {name: order_id,    type: INTEGER,        expr: \"TRY_CAST(ORD_NO AS INTEGER)\"}\n  - {name: customer_id, type: INTEGER,        expr: \"TRY_CAST(CUST_NO AS INTEGER)\"}\n  - {name: store_code,  type: VARCHAR,        expr: \"trim(STORE)\"}\n  - {name: ordered_at,  type: TIMESTAMP,      expr: \"CASE WHEN {in_repeated_hour} THEN {local_ts} - CASE WHEN {second_pass} THEN INTERVAL 1 HOUR ELSE INTERVAL 2 HOUR END ELSE ({local_ts} AT TIME ZONE '{timezone}') AT TIME ZONE 'UTC' END\"}\n  - {name: status,      type: VARCHAR,        expr: \"CASE STATUS WHEN 'A' THEN 'completed' WHEN 'S' THEN 'cancelled' WHEN 'O' THEN 'open' WHEN 'R' THEN 'refunded' END\"}\n  - {name: total,       type: \"DECIMAL(10,2)\", expr: \"TRY_CAST(replace(replace(TOTAL, '.', ''), ',', '.') AS DECIMAL(10,2))\"}\n  - {name: note,        type: VARCHAR,        expr: \"trim(NOTE)\", null_if: \"trim(NOTE) = ''\"}\n\norder_let: &order_let\n  local_ts: \"try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S')\"\n  in_repeated_hour: \"{local_ts} >= TIMESTAMP '{rh_from}' AND {local_ts} < TIMESTAMP '{rh_to}'\"\n  second_pass: \"coalesce((SELECT h.second_pass FROM repeated_hour h WHERE h.order_no = TRY_CAST(ORD_NO AS INTEGER)), false)\"\n\ntables:\n  customers:\n    file: customers.dat\n    target: customer\n    header: [CUST_NO, NAME, CITY, CREATED, EMAIL, CREDIT_LIMIT, ACTIVE]\n    key: \"TRY_CAST(CUST_NO AS INTEGER)\"\n    columns:\n      - {name: customer_id,  type: INTEGER,        expr: \"TRY_CAST(CUST_NO AS INTEGER)\"}\n      - {name: name,         type: VARCHAR,        expr: \"trim(NAME)\"}\n      - {name: city,         type: VARCHAR,        expr: \"trim(CITY)\"}\n      - {name: created_on,   type: DATE,           expr: \"CAST(try_strptime(CREATED, '%d.%m.%Y') AS DATE)\", null_if: \"CREATED = '00.00.0000'\"}\n      - {name: email,        type: VARCHAR,        expr: \"lower(trim(EMAIL))\", null_if: \"trim(EMAIL) IN ('', 'N/A')\"}\n      - {name: credit_limit, type: \"DECIMAL(10,2)\", expr: \"TRY_CAST(replace(replace(CREDIT_LIMIT, '.', ''), ',', '.') AS DECIMAL(10,2))\"}\n      - {name: is_active,    type: BOOLEAN,        expr: \"CASE ACTIVE WHEN 'J' THEN true WHEN 'N' THEN false END\"}\n\n  orders:\n    file: orders.dat\n    target: orders\n    header: [ORD_NO, CUST_NO, STORE, ORD_TS, STATUS, TOTAL, NOTE, UPD_TS, DEL]\n    key: \"TRY_CAST(ORD_NO AS INTEGER)\"\n    keep_latest: \"try_strptime(UPD_TS, '%d.%m.%Y %H:%M:%S')\"      # BrewDesk allows two rows with one order number: the newest row is the order\n    skip: {reason: \"deleted in BrewDesk\", when: \"DEL = 'J'\"}       # a decision of finance: deleted orders stay behind\n    let: *order_let\n    columns: *order_columns\n    rules:\n      - {reason: \"unknown customer\", when: \"customer_id NOT IN (SELECT customer_id FROM customer)\"}\n\n  order_lines:\n    file: order_lines.dat\n    target: order_line\n    header: [ORD_NO, LINE, SKU, QTY, PRICE]\n    key: \"TRY_CAST(ORD_NO AS INTEGER)\"\n    columns:\n      - {name: order_id,   type: INTEGER,        expr: \"TRY_CAST(ORD_NO AS INTEGER)\"}\n      - {name: line_no,    type: INTEGER,        expr: \"TRY_CAST(LINE AS INTEGER)\"}\n      - {name: sku,        type: VARCHAR,        expr: \"trim(SKU)\"}\n      - {name: qty,        type: INTEGER,        expr: \"TRY_CAST(trim(QTY) AS INTEGER)\"}\n      - {name: unit_price, type: \"DECIMAL(10,2)\", expr: \"TRY_CAST(replace(replace(PRICE, '.', ''), ',', '.') AS DECIMAL(10,2))\"}\n    rules:\n      - {reason: \"no order with this number\", when: \"order_id NOT IN (SELECT src_key FROM migration_ledger WHERE tbl = 'orders')\"}\n      - {reason: \"its order was deleted in BrewDesk\", disposition: filtered, when: \"order_id IN (SELECT src_key FROM migration_ledger WHERE tbl = 'orders' AND disposition = 'filtered')\"}\n      - {reason: \"its order was rejected\", when: \"order_id IN (SELECT src_key FROM migration_ledger WHERE tbl = 'orders' AND disposition = 'rejected')\"}\n\nstreams:\n  changes:                          # not part of the nightly export: the capture job of BrewDesk writes it\n    file: changes.dat\n    header: [SEQ, OP, CH_TS, ORD_NO, CUST_NO, STORE, ORD_TS, STATUS, TOTAL, NOTE, UPD_TS, DEL]\n    key: \"TRY_CAST(ORD_NO AS INTEGER)\"\n    seq: \"TRY_CAST(SEQ AS BIGINT)\"\n    op: \"OP\"\n    let: *order_let\n    columns: *order_columns\n",
  "matrix.py": "\"\"\"matrix.py: nine bad targets and four checks. Which check sees which fault, and what a check that reuses the mapping sees.\n\nThe nine targets come from faults.py. Every one of them loaded without an error. For each target the program runs the four checks of reconcile.py, with the source side worked out from the files,\nand a fifth check: the hashes of the rows that the same mapping gives when it runs again, which is what a check that reuses the mapping compares with.\n\nUsage:  python matrix.py [--out out]      (needs out/extract, which legacy.py writes)\n\"\"\"\nimport argparse\nimport pathlib\nimport sys\n\nimport duckdb\n\nimport faults\nimport migrate\nimport reconcile as rc\n\nCHECKS = ['counts', 'totals', 'groups', 'hashes reusing the mapping', 'hashes from the files']\n\n\ndef run_checks(con, src, ref_hashes):\n    \"\"\"Each check gives the list of what it found. The last two are lists of rows that differ.\"\"\"\n    want = src.hashes()\n    f_files, d_files = rc.check_hashes(con, want)\n    f_reuse, d_reuse = rc.check_hashes(con, ref_hashes)\n    return {'counts': rc.check_counts(con, src), 'totals': rc.check_totals(con, src), 'groups': rc.check_groups(con, src),\n            'hashes reusing the mapping': f_reuse, 'hashes from the files': f_files}, {'hashes reusing the mapping': d_reuse, 'hashes from the files': d_files}\n\n\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--out', default='out')\n    a = ap.parse_args(argv)\n    out = pathlib.Path(a.out)\n    spec = migrate.load_spec()\n    src = rc.Source(out / 'extract', spec)\n    paths = faults.build_all(out)\n    caught = {c: 0 for c in CHECKS}\n    for name, db in paths.items():\n        # the mapping run again on the same files: for a fault it makes the same bad tables, for a damage it makes the good ones\n        again = out / 'faults' / (name + '_again.duckdb')\n        faults.build_target(faults.faulty(spec, name) if name in faults.MAPPING_FAULTS else spec, out / 'extract', again)\n        ref = duckdb.connect(str(again), read_only=True)\n        ref_hashes = rc.hashes_of_run(ref)\n        ref.close()\n        con = duckdb.connect(str(db), read_only=True)\n        found, detail = run_checks(con, src, ref_hashes)\n        con.close()\n        cells = []\n        for c in CHECKS:\n            n = len(found[c])\n            if c.startswith('hashes'):\n                n = sum(m + ch + e for _, m, ch, e in detail[c].values())\n            cells.append(n)\n            caught[c] += 1 if n and name != 'good' else 0\n        print('matrix: %s | %s' % (name, ' | '.join('%s %d' % (c, n) for c, n in zip(CHECKS, cells))))\n        for c in CHECKS:\n            if found[c]:\n                print('finding: %s | %s | %s' % (name, c, found[c][0]))\n    print('summary: ' + ' | '.join('%s %d of 9' % (c, caught[c]) for c in CHECKS))\n    return 0\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n",
  "migrate.py": "\"\"\"migrate.py: the extract of BrewDesk in, the tables of the warehouse out, driven by mapping.yaml.\n\nEvery source row ends in exactly one place, and the ledger says which: loaded, an older copy of the same key (duplicate), left behind by a decision (filtered) or rejected with a reason.\nThe load goes in batches. In `replace` mode a batch is one transaction that first deletes what an earlier try of the same batch wrote, so a rerun gives the same tables.\n\nUsage:  python migrate.py [--extract out/extract] [--db out/target.duckdb] [--mapping mapping.yaml] [--mode replace|append] [--fail-at N] [--resume] [--check-only] [--show-sql TABLE]\n\"\"\"\nimport argparse\nimport csv\nimport io\nimport pathlib\nimport sys\nfrom decimal import Decimal\n\nimport duckdb\nimport yaml\n\nHERE = pathlib.Path(__file__).resolve().parent\n\n\nclass Scope(dict):\n    \"\"\"The names that an expression of the mapping may use between braces. An unknown name stays as it is.\"\"\"\n    def __missing__(self, key):\n        return '{' + key + '}'\n\n\ndef load_spec(path=None):\n    return yaml.safe_load(pathlib.Path(path or HERE / 'mapping.yaml').read_text())\n\n\ndef scope(spec, t):\n    s = Scope(timezone=spec['timezone'], rh_from=spec['repeated_hour']['from'], rh_to=spec['repeated_hour']['to'])\n    for k, v in (t.get('let') or {}).items():\n        s[k] = v.format_map(s)\n    return s\n\n\ndef batch_expr(spec, name):\n    if name == 'customers':\n        return '0'\n    b, n = spec['batches'], 'TRY_CAST(ORD_NO AS INTEGER)'\n    return 'CASE WHEN %s < %d THEN 1 ELSE (%s - %d) // %d + 1 END' % (n, b['first_order'], n, b['first_order'], b['size'])\n\n\ndef typed_sql(spec, t, name, batch='0'):\n    \"\"\"One SELECT that reads the landing table and gives every target column, plus a flag per column that says whether the source could not be read.\"\"\"\n    s = scope(spec, t)\n    out = ['src_row', '%s AS src_key' % t['key'], '%s AS batch' % batch]\n    if t.get('keep_latest'):\n        out.append('%s AS keep_key' % t['keep_latest'])\n    if t.get('skip'):\n        out.append('(%s) AS is_skipped' % t['skip']['when'])\n    for c in t['columns']:\n        expr, nul = c['expr'].format_map(s), c.get('null_if', '').format_map(s)\n        out.append('CASE WHEN %s THEN NULL ELSE %s END AS %s' % (nul, expr, c['name']) if nul else '%s AS %s' % (expr, c['name']))\n        out.append('%s AS bad_%s' % ('false' if c.get('lenient') else ('CASE WHEN %s THEN false ELSE (%s) IS NULL END' % (nul, expr)) if nul else '(%s) IS NULL' % expr, c['name']))\n    return 'SELECT\\n  ' + ',\\n  '.join(out) + '\\nFROM land_%s' % name\n\n\ndef judged_sql(spec, name, b):\n    t = spec['tables'][name]\n    steps = []\n    if t.get('keep_latest'):\n        steps.append(('rn > 1', 'duplicate', 'an older copy of the same key'))\n    if t.get('skip'):\n        steps.append(('is_skipped', 'filtered', t['skip']['reason']))\n    steps += [('bad_' + c['name'], 'rejected', 'cannot read ' + c['name']) for c in t['columns'] if not c.get('lenient')]\n    steps += [('(%s)' % r['when'], r.get('disposition', 'rejected'), r['reason']) for r in t.get('rules', [])]\n    disp = 'CASE\\n' + ''.join(\"    WHEN %s THEN '%s'\\n\" % (w, d) for w, d, _ in steps) + \"    ELSE 'loaded'\\n  END\"\n    why = 'CASE\\n' + ''.join(\"    WHEN %s THEN '%s'\\n\" % (w, r) for w, _, r in steps) + '    ELSE NULL\\n  END'\n    rank = 'row_number() OVER (PARTITION BY src_key ORDER BY keep_key DESC NULLS LAST, src_row DESC)' if t.get('keep_latest') else '1'\n    return ('CREATE OR REPLACE TEMP TABLE judged AS\\nWITH typed AS (\\n%s\\n),\\nranked AS (SELECT *, %s AS rn FROM typed)\\nSELECT *,\\n  %s AS disposition,\\n  %s AS reason\\nFROM ranked\\nWHERE batch = %d'\n            % (typed_sql(spec, t, name, batch_expr(spec, name)), rank, disp, why, b))\n\n\ndef land(con, spec, extract):\n    \"\"\"Read each file as text, exactly as it came. Nothing is converted here: the typed tables are built from these.\"\"\"\n    for name, t in spec['tables'].items():\n        con.execute(\"CREATE OR REPLACE TABLE land_%s AS SELECT row_number() OVER () AS src_row, * FROM read_csv('%s', delim='|', quote='\\\"', escape='\\\"', header=true, all_varchar=true, nullstr='\\\\N', encoding='latin-1')\"\n                    % (name, pathlib.Path(extract) / t['file']))\n\n\ndef repeated_hour(con, spec):\n    \"\"\"In the hour that happened twice, the order number tells which run an order belongs to: a time that is earlier than a time before it starts the second run.\"\"\"\n    rh, local = spec['repeated_hour'], \"try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S')\"\n    con.execute(\"\"\"CREATE OR REPLACE TABLE repeated_hour AS\nWITH w AS (SELECT TRY_CAST(ORD_NO AS INTEGER) AS order_no, %s AS ts FROM land_orders WHERE %s >= TIMESTAMP '%s' AND %s < TIMESTAMP '%s'),\n     j AS (SELECT order_no, ts < max(ts) OVER (ORDER BY order_no ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS went_back FROM w)\nSELECT order_no, max(CAST(coalesce(went_back, false) AS INTEGER)) OVER (ORDER BY order_no) = 1 AS second_pass FROM j\"\"\" % (local, local, rh['from'], local, rh['to']))\n\n\ndef create_tables(con, spec):\n    for t in spec['tables'].values():\n        con.execute('CREATE TABLE IF NOT EXISTS %s (%s)' % (t['target'], ', '.join('%s %s' % (c['name'], c['type']) for c in t['columns'])))\n    con.execute('CREATE TABLE IF NOT EXISTS migration_ledger (tbl VARCHAR, src_row INTEGER, src_key BIGINT, batch INTEGER, disposition VARCHAR, reason VARCHAR)')\n    con.execute('CREATE TABLE IF NOT EXISTS migration_log (batch INTEGER, tbl VARCHAR, rows_read INTEGER, loaded INTEGER, duplicate INTEGER, filtered INTEGER, rejected INTEGER, status VARCHAR)')\n\n\ndef check_extract(spec, extract, out=print):\n    \"\"\"Compare what arrived with what BrewDesk says it sent: the rows and a sum from control.txt, and the header of each file. Plain Python, so that it does not share a parser with the load.\"\"\"\n    extract = pathlib.Path(extract)\n    control = {}\n    for line in (extract / 'control.txt').read_text(encoding='latin-1').splitlines()[1:]:\n        name, *rest = line.split()\n        control[name] = dict(kv.split('=') for kv in rest)\n    problems = 0\n    for name, t in spec['tables'].items():\n        raw = (extract / t['file']).read_bytes().decode('latin-1')\n        rows = list(csv.reader(io.StringIO(raw, newline=''), delimiter='|', quotechar='\"'))\n        header, body = rows[0], rows[1:]\n        full = [r for r in body if len(r) == len(header)]\n        c = control[name]\n        fields = ['rows %d of %s' % (len(full), c['rows']), 'header ' + ('ok' if header == t['header'] else 'differs')]\n        bad = len(full) != int(c['rows']) or header != t['header']\n        for key in ('sum_total', 'sum_credit_limit'):\n            if key in c:\n                got = sum(Decimal(r[5].replace('.', '').replace(',', '.')) for r in full)\n                fields.append('%s %s' % (key, 'ok' if got == Decimal(c[key]) else '%s of %s' % (got, c[key])))\n                bad = bad or got != Decimal(c[key])\n        if len(full) != len(body):\n            fields.append('the last line has %d of %d fields' % (len(body[-1]), len(header)))\n            bad = True\n        problems += bad\n        out('extract check: %s | %s' % (t['file'], ' | '.join(fields)))\n    out('extract %s' % ('accepted' if not problems else 'rejected: %d file%s do%s not match the control file' % (problems, '' if problems == 1 else 's', 'es' if problems == 1 else '')))\n    return not problems\n\n\ndef load_table(con, spec, name, b, mode, out):\n    t = spec['tables'][name]\n    con.execute(judged_sql(spec, name, b))\n    counts = dict(con.execute('SELECT disposition, count(*) FROM judged GROUP BY 1').fetchall())\n    n = sum(counts.values())\n    if mode == 'replace':                                          # what an earlier try of this batch wrote goes first, so that a rerun is the same as a first run\n        if name == 'customers':\n            con.execute('DELETE FROM %s' % t['target'])\n        else:\n            lo = spec['batches']['first_order'] + (b - 1) * spec['batches']['size']\n            con.execute('DELETE FROM %s WHERE order_id BETWEEN %d AND %d' % (t['target'], lo, lo + spec['batches']['size'] - 1))\n        con.execute(\"DELETE FROM migration_ledger WHERE tbl = '%s' AND batch = %d\" % (name, b))\n        con.execute(\"DELETE FROM migration_log WHERE tbl = '%s' AND batch = %d\" % (name, b))\n    cols = ', '.join(c['name'] for c in t['columns'])\n    con.execute(\"INSERT INTO %s (%s) SELECT %s FROM judged WHERE disposition = 'loaded'\" % (t['target'], cols, cols))\n    con.execute(\"INSERT INTO migration_ledger SELECT '%s', src_row, src_key, batch, disposition, reason FROM judged\" % name)\n    con.execute(\"INSERT INTO migration_log VALUES (%d, '%s', %d, %d, %d, %d, %d, 'done')\" % (b, name, n, counts.get('loaded', 0), counts.get('duplicate', 0), counts.get('filtered', 0), counts.get('rejected', 0)))\n    out('batch %d | %s | read %d | loaded %d | duplicate %d | filtered %d | rejected %d' % (b, name, n, counts.get('loaded', 0), counts.get('duplicate', 0), counts.get('filtered', 0), counts.get('rejected', 0)))\n\n\ndef run(spec, extract, db, mode='replace', fail_at=None, resume=False, out=print):\n    con = duckdb.connect(str(db))\n    con.execute(\"SET TimeZone = 'UTC'\")\n    land(con, spec, extract)\n    create_tables(con, spec)\n    repeated_hour(con, spec)\n    last = con.execute('SELECT max(%s) FROM land_orders' % batch_expr(spec, 'orders')).fetchone()[0]\n    done = {r[0] for r in con.execute(\"SELECT batch FROM migration_log GROUP BY batch HAVING count(*) = (CASE WHEN batch = 0 THEN 1 ELSE 2 END) AND min(status) = 'done'\").fetchall()} if resume else set()\n    for b in range(0, last + 1):\n        if b in done:\n            out('batch %d | skipped, done in an earlier run' % b)\n            continue\n        names = ['customers'] if b == 0 else ['orders', 'order_lines']\n        try:\n            if mode == 'replace':\n                con.execute('BEGIN TRANSACTION')\n            for name in names:\n                load_table(con, spec, name, b, mode, out)\n                if fail_at == b and name == 'orders':\n                    raise RuntimeError('the connection to the warehouse dropped')\n            if mode == 'replace':\n                con.execute('COMMIT')\n        except Exception as e:                                       # noqa: BLE001\n            if mode == 'replace':\n                con.execute('ROLLBACK')\n            out('batch %d | failed: %s%s' % (b, e, ' | rolled back' if mode == 'replace' else ' | nothing was rolled back'))\n            con.close()\n            return 1\n    out('')\n    for name in spec['tables']:\n        r = con.execute(\"SELECT sum(rows_read), sum(loaded), sum(duplicate), sum(filtered), sum(rejected) FROM migration_log WHERE tbl = '%s'\" % name).fetchone()\n        out('total | %s | read %d | loaded %d | duplicate %d | filtered %d | rejected %d | accounted for %s' % ((name,) + tuple(int(x) for x in r) + ('yes' if r[0] == sum(r[1:]) else 'NO',)))\n    for tbl, why, n in con.execute(\"SELECT tbl, reason, count(*) FROM migration_ledger WHERE disposition <> 'loaded' GROUP BY 1, 2 ORDER BY 1, 3 DESC, 2\").fetchall():\n        out('left out | %s | %s | %d' % (tbl, why, n))\n    con.close()\n    return 0\n\n\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--extract', default='out/extract')\n    ap.add_argument('--db', default='out/target.duckdb')\n    ap.add_argument('--mapping', default=str(HERE / 'mapping.yaml'))\n    ap.add_argument('--mode', choices=['replace', 'append'], default='replace')\n    ap.add_argument('--fail-at', type=int)\n    ap.add_argument('--resume', action='store_true')\n    ap.add_argument('--check-only', action='store_true')\n    ap.add_argument('--show-sql')\n    a = ap.parse_args(argv)\n    spec = load_spec(a.mapping)\n    if a.show_sql:\n        print(judged_sql(spec, a.show_sql, 1))\n        return 0\n    if not check_extract(spec, a.extract):\n        return 2\n    if a.check_only:\n        return 0\n    return run(spec, a.extract, a.db, a.mode, a.fail_at, a.resume)\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n",
  "reconcile.py": "\"\"\"reconcile.py: is what is in the warehouse what BrewDesk sent? Four checks, and a source side that is written on its own.\n\nThe source side reads the extract with the csv module of Python and works out, with Decimal and zoneinfo, which rows the warehouse should hold and what each of them should say.\nIt does not read mapping.yaml except for the dates of the repeated hour, and it shares no code with migrate.py. A check that reused the mapping could not tell you that the mapping is wrong.\n\nThe four checks, from the cheapest to the most thorough:\n  counts  : rows of the file = rows in the ledger of the run = rows in the table, and every reason of the ledger is a reason that the files explain\n  totals  : sums, first and last time, how many rows have a value, how many different values\n  groups  : count and sum per day, per status and per store\n  hashes  : one md5 for each row, compared by key: rows that are missing, extra or changed\nThen a hash comparison that finds the differences without pulling every row, and three ways to build a check that reports differences that are not there.\n\nUsage:  python reconcile.py [--extract out/extract] [--db out/target.duckdb] [--out out]\n\"\"\"\nimport argparse\nimport csv\nimport datetime as dt\nimport hashlib\nimport io\nimport pathlib\nimport shutil\nimport sys\nfrom collections import Counter, defaultdict\nfrom decimal import Decimal, InvalidOperation\nfrom zoneinfo import ZoneInfo\n\nimport duckdb\n\nimport migrate\n\nBERLIN, UTC = ZoneInfo('Europe/Berlin'), dt.timezone.utc\nSEP, NULL = chr(31), '\\\\N'                      # the unit separator cannot occur in the data, and \\N stands for NULL\nSTATUS = {'A': 'completed', 'S': 'cancelled', 'O': 'open', 'R': 'refunded'}\nTABLE = {'customers': 'customer', 'orders': 'orders', 'order_lines': 'order_line'}\nCOLUMNS = {\n    'customer': [('customer_id', 'int'), ('name', 'str'), ('city', 'str'), ('created_on', 'date'), ('email', 'str'), ('credit_limit', 'money'), ('is_active', 'bool')],\n    'orders': [('order_id', 'int'), ('customer_id', 'int'), ('store_code', 'str'), ('ordered_at', 'ts'), ('status', 'str'), ('total', 'money'), ('note', 'str')],\n    'order_line': [('order_id', 'int'), ('line_no', 'int'), ('sku', 'str'), ('qty', 'int'), ('unit_price', 'money')]}\nKEYS = {'customer': ('customer_id',), 'orders': ('order_id',), 'order_line': ('order_id', 'line_no')}\n\n\n# ---- the source side, in plain Python ---------------------------------------------------------------------------------------------------------------------\ndef read_file(extract, name):\n    \"\"\"The rows of one file as dicts. Latin-1, a pipe, quotes. A last line that is cut off has too few fields and is dropped.\"\"\"\n    raw = (pathlib.Path(extract) / name).read_bytes().decode('latin-1')\n    rows = list(csv.reader(io.StringIO(raw, newline=''), delimiter='|', quotechar='\"'))\n    return [dict(zip(rows[0], r)) for r in rows[1:] if len(r) == len(rows[0])]\n\n\ndef money(s):\n    \"\"\"'1.234,50' is 1234.50: the dot groups thousands and the comma starts the cents.\"\"\"\n    try:\n        return Decimal(s.replace('.', '').replace(',', '.')).quantize(Decimal('0.01'))\n    except InvalidOperation:\n        return None\n\n\ndef whole(s):\n    try:\n        return int(s.strip())\n    except ValueError:\n        return None\n\n\ndef stamp(s):\n    try:\n        return dt.datetime.strptime(s, '%d.%m.%Y %H:%M:%S')\n    except ValueError:\n        return None\n\n\ndef text(v, kind):\n    \"\"\"One value as text, the same way on both sides. NULL is \\\\N, money has two places, time has no fraction.\"\"\"\n    if v is None:\n        return NULL\n    if kind == 'ts':\n        return v.strftime('%Y-%m-%d %H:%M:%S')\n    if kind == 'date':\n        return v.isoformat()\n    if kind == 'bool':\n        return 'true' if v else 'false'\n    if kind == 'money':\n        return str(v.quantize(Decimal('0.01')))\n    return str(v)\n\n\ndef row_hash(table, row):\n    return hashlib.md5(SEP.join(text(v, k) for v, (_, k) in zip(row, COLUMNS[table])).encode('utf-8')).hexdigest()\n\n\nclass Source:\n    \"\"\"What the warehouse should hold, worked out from the three files alone. `out` counts what is left out, by table, disposition and reason, in the words of the ledger.\"\"\"\n\n    def __init__(self, extract, spec):\n        w = spec['repeated_hour']\n        self.window = (dt.datetime.fromisoformat(w['from']), dt.datetime.fromisoformat(w['to']))\n        self.read, self.out = {}, Counter()\n        self.customers, self.orders, self.lines = {}, {}, {}\n        self.numbers, self.deleted, self.rejected = set(), set(), set()\n        self._customers(read_file(extract, 'customers.dat'))\n        self._orders(read_file(extract, 'orders.dat'))\n        self._lines(read_file(extract, 'order_lines.dat'))\n\n    def _customers(self, rows):\n        self.read['customers'] = len(rows)\n        for r in rows:\n            no, raw = int(r['CUST_NO']), r['EMAIL'].strip(' ')\n            created = None if r['CREATED'] == '00.00.0000' else dt.datetime.strptime(r['CREATED'], '%d.%m.%Y').date()\n            self.customers[no] = (no, r['NAME'].strip(' '), r['CITY'].strip(' '), created, None if raw in ('', 'N/A') else raw.lower(), money(r['CREDIT_LIMIT']), {'J': True, 'N': False}[r['ACTIVE']])\n\n    def _orders(self, rows):\n        self.read['orders'] = len(rows)\n        newest = {}\n        for i, r in enumerate(rows):                      # BrewDesk allows two rows with one number: the newest UPD_TS is the order, and of two equal times the later row\n            no = whole(r['ORD_NO'])\n            k = (stamp(r['UPD_TS']) or dt.datetime.min, i)\n            if no not in newest or k > newest[no][0]:\n                newest[no] = (k, r)\n        self.out[('orders', 'duplicate', 'an older copy of the same key')] = len(rows) - len(newest)\n        self.numbers = set(newest)\n        (lo, hi), latest, second = self.window, None, False\n        for no in sorted(newest):\n            r = newest[no][1]\n            local = stamp(r['ORD_TS'])\n            if local is not None and lo <= local < hi:    # the hour that happened twice: a time that is earlier than one before it (by number) starts the second run\n                second = second or (latest is not None and local < latest)\n                latest = local if latest is None else max(latest, local)\n            if r['DEL'] == 'J':\n                self.deleted.add(no)\n                self.out[('orders', 'filtered', 'deleted in BrewDesk')] += 1\n                continue\n            cust, status, total = whole(r['CUST_NO']), STATUS.get(r['STATUS']), money(r['TOTAL'])\n            reason = next(('cannot read ' + c for c, v in (('customer_id', cust), ('ordered_at', local), ('status', status), ('total', total)) if v is None), None)\n            if reason is None and cust not in self.customers:\n                reason = 'unknown customer'\n            if reason:\n                self.rejected.add(no)\n                self.out[('orders', 'rejected', reason)] += 1\n                continue\n            utc = local.replace(tzinfo=BERLIN, fold=1 if second and lo <= local < hi else 0).astimezone(UTC).replace(tzinfo=None)\n            self.orders[no] = (no, cust, r['STORE'].strip(' '), utc, status, total, r['NOTE'].strip(' ') or None)\n\n    def _lines(self, rows):\n        self.read['order_lines'] = len(rows)\n        for r in rows:\n            no, ln, qty, price = whole(r['ORD_NO']), whole(r['LINE']), whole(r['QTY']), money(r['PRICE'])\n            disposition = 'rejected'\n            reason = next(('cannot read ' + c for c, v in (('order_id', no), ('line_no', ln), ('qty', qty), ('unit_price', price)) if v is None), None)\n            if reason is None and no not in self.numbers:\n                reason = 'no order with this number'\n            elif reason is None and no in self.deleted:\n                reason, disposition = 'its order was deleted in BrewDesk', 'filtered'\n            elif reason is None and no in self.rejected:\n                reason = 'its order was rejected'\n            if reason:\n                self.out[('order_lines', disposition, reason)] += 1\n                continue\n            self.lines[(no, ln)] = (no, ln, r['SKU'].strip(' '), qty, price)\n\n    def rows(self, table):\n        return {'customer': self.customers, 'orders': self.orders, 'order_line': self.lines}[table]\n\n    def hashes(self):\n        \"\"\"{table: {key: md5 of the canonical row}}\"\"\"\n        return {t: {(k if isinstance(k, tuple) else (k,)): row_hash(t, v) for k, v in self.rows(t).items()} for t in COLUMNS}\n\n\n# ---- the warehouse side, in SQL ---------------------------------------------------------------------------------------------------------------------------\ndef sql_text(name, kind):\n    e = {'ts': \"strftime(%s, '%%Y-%%m-%%d %%H:%%M:%%S')\", 'date': \"strftime(%s, '%%Y-%%m-%%d')\", 'str': '%s'}.get(kind, 'CAST(%s AS VARCHAR)') % name\n    return \"coalesce(%s, '\\\\N')\" % e\n\n\ndef canonical_sql(table, cols=sql_text):\n    return 'md5(concat_ws(chr(31), %s))' % ', '.join(cols(n, k) for n, k in COLUMNS[table])\n\n\ndef warehouse_hashes(con, table, cols=sql_text):\n    \"\"\"{key: [hash, ...]}: a key that is in the table twice has two hashes.\"\"\"\n    out = defaultdict(list)\n    for *k, h in con.execute('SELECT %s, %s FROM %s' % (', '.join(KEYS[table]), canonical_sql(table, cols), table)).fetchall():\n        out[tuple(k)].append(h)\n    return out\n\n\ndef compare_hashes(want, got):\n    \"\"\"want {key: hash}, got {key: [hash, ...]}. Returns the missing keys, the changed keys and how many rows are extra (a key that is not wanted, or a key that is there twice).\"\"\"\n    missing = sorted(k for k in want if k not in got)\n    changed = sorted(k for k, h in want.items() if k in got and h not in got[k])\n    extra = sum(len(v) for k, v in got.items() if k not in want) + sum(len(v) - 1 for k, v in got.items() if k in want)\n    return missing, changed, extra\n\n\n# ---- the four checks: each returns the list of what it found --------------------------------------------------------------------------------------------\ndef check_counts(con, src):\n    f = []\n    for tbl, name in TABLE.items():\n        led = dict(con.execute('SELECT disposition, count(*) FROM migration_ledger WHERE tbl = ? GROUP BY 1', [tbl]).fetchall())\n        table = con.execute('SELECT count(*) FROM %s' % name).fetchone()[0]\n        should = len(src.rows(name))\n        if sum(led.values()) != src.read[tbl]:\n            f.append('%s: the file has %d rows and the ledger accounts for %d' % (tbl, src.read[tbl], sum(led.values())))\n        if led.get('loaded', 0) != table:\n            f.append('%s: the ledger says %d loaded and the table has %d' % (tbl, led.get('loaded', 0), table))\n        if should != table:\n            f.append('%s: the files say %d rows belong in the table and it has %d' % (tbl, should, table))\n    ledger = Counter({(t, d, r): n for t, d, r, n in con.execute(\"SELECT tbl, disposition, reason, count(*) FROM migration_ledger WHERE disposition <> 'loaded' GROUP BY ALL\").fetchall()})\n    files = Counter({k: n for k, n in src.out.items() if n})\n    for k in sorted(set(ledger) | set(files)):\n        if ledger[k] != files[k]:\n            f.append('%s %s \"%s\": the ledger says %d and the files say %d' % (k + (ledger[k], files[k])))\n    return f\n\n\ndef totals(src):\n    \"\"\"(table, what, SQL, the answer from the files). The first and last time are text, so that both sides compare the same thing.\"\"\"\n    o, c, l = list(src.orders.values()), list(src.customers.values()), list(src.lines.values())\n    fmt = lambda v: v.strftime('%Y-%m-%d %H:%M:%S')              # noqa: E731\n    return [\n        ('orders', 'rows', 'count(*)', len(o)),\n        ('orders', 'sum of total', 'sum(total)', sum(r[5] for r in o)),\n        ('orders', 'rows with a total', 'count(total)', sum(r[5] is not None for r in o)),\n        ('orders', 'first order time', \"strftime(min(ordered_at), '%Y-%m-%d %H:%M:%S')\", fmt(min(r[3] for r in o))),\n        ('orders', 'last order time', \"strftime(max(ordered_at), '%Y-%m-%d %H:%M:%S')\", fmt(max(r[3] for r in o))),\n        ('orders', 'rows with a note', 'count(note)', sum(r[6] is not None for r in o)),\n        ('orders', 'different customers', 'count(DISTINCT customer_id)', len({r[1] for r in o})),\n        ('orders', 'different stores', 'count(DISTINCT store_code)', len({r[2] for r in o})),\n        ('orders', 'different statuses', 'count(DISTINCT status)', len({r[4] for r in o})),\n        ('customer', 'rows', 'count(*)', len(c)),\n        ('customer', 'sum of credit limit', 'sum(credit_limit)', sum(r[5] for r in c)),\n        ('customer', 'rows with an email', 'count(email)', sum(r[4] is not None for r in c)),\n        ('customer', 'rows with a created date', 'count(created_on)', sum(r[3] is not None for r in c)),\n        ('customer', 'different cities', 'count(DISTINCT city)', len({r[2] for r in c})),\n        ('order_line', 'rows', 'count(*)', len(l)),\n        ('order_line', 'units', 'sum(qty)', sum(r[3] for r in l)),\n        ('order_line', 'sum of qty * unit_price', 'sum(qty * unit_price)', sum(r[3] * r[4] for r in l)),\n        ('order_line', 'different SKUs', 'count(DISTINCT sku)', len({r[2] for r in l}))]\n\n\ndef totals_rows(con, src):\n    out = []\n    for table, what, sql, want in totals(src):\n        got = con.execute('SELECT %s FROM %s' % (sql, table)).fetchone()[0]\n        out.append((table, what, want, got, got == want))\n    return out\n\n\ndef check_totals(con, src):\n    return ['%s %s: the files say %s and the table says %s' % (t, w, want, got) for t, w, want, got, ok in totals_rows(con, src) if not ok]\n\n\nGROUPS = {'day': \"strftime(ordered_at, '%Y-%m-%d')\", 'status': 'status', 'store': 'store_code'}\n\n\ndef group_rows(con, src):\n    \"\"\"For each grouping: the groups, with the count and the sum of total on each side. Returns {grouping: [(group, files count, files sum, table count, table sum)]}.\"\"\"\n    keys = {'day': lambda r: r[3].strftime('%Y-%m-%d'), 'status': lambda r: r[4], 'store': lambda r: r[2]}\n    out = {}\n    for g, key in keys.items():\n        want = defaultdict(lambda: [0, Decimal('0.00')])\n        for r in src.orders.values():\n            want[key(r)][0] += 1\n            want[key(r)][1] += r[5]\n        got = {k: (n, s) for k, n, s in con.execute('SELECT %s AS g, count(*), coalesce(sum(total), 0) FROM orders GROUP BY 1' % GROUPS[g]).fetchall()}\n        out[g] = [(k, want[k][0] if k in want else 0, want[k][1] if k in want else Decimal(0), got[k][0] if k in got else 0, got[k][1] if k in got else Decimal(0)) for k in sorted(set(want) | set(got), key=str)]\n    return out\n\n\ndef check_groups(con, src):\n    f = []\n    for g, rows in group_rows(con, src).items():\n        bad = [r for r in rows if r[1] != r[3] or r[2] != r[4]]\n        if bad:\n            f.append('per %s: %d of %d groups differ, the first is %s (files %d orders and %s, table %d orders and %s)' % ((g, len(bad), len(rows), bad[0][0]) + tuple(bad[0][1:])))\n    return f\n\n\ndef check_hashes(con, want_hashes, tables=COLUMNS):\n    \"\"\"want_hashes: {table: {key: hash}}, from the files or from another run. Returns the findings and {table: (rows hashed, missing, changed, extra)}.\"\"\"\n    f, detail = [], {}\n    for t in tables:\n        missing, changed, extra = compare_hashes(want_hashes[t], warehouse_hashes(con, t))\n        detail[t] = (len(want_hashes[t]), len(missing), len(changed), extra)\n        if missing or changed or extra:\n            f.append('%s: %d rows are missing, %d changed and %d extra, of %d' % (t, len(missing), len(changed), extra, len(want_hashes[t])))\n    return f, detail\n\n\ndef hashes_of_run(con):\n    \"\"\"The hashes that a run of the same mapping gives: the 'check' that reuses the mapping. It reads rows that the mapping wrote.\"\"\"\n    return {t: {k: v[0] for k, v in warehouse_hashes(con, t).items()} for t in COLUMNS}\n\n\n# ---- a hash comparison that does not pull every row ---------------------------------------------------------------------------------------------------\nclass FileSide:\n    \"\"\"The side that is in memory: {key: hash}.\"\"\"\n\n    def __init__(self, hashes):\n        self.h = {k[0]: v for k, v in hashes.items()}\n\n    def children(self, lo, hi, step):\n        d = defaultdict(list)\n        for k in sorted(self.h):\n            if lo <= k < hi:\n                d[(k - lo) // step].append(self.h[k])\n        return {i: (len(v), hashlib.md5(''.join(v).encode()).hexdigest()) for i, v in d.items()}\n\n    def rows(self, lo, hi):\n        return {k: v for k, v in self.h.items() if lo <= k < hi}\n\n\nclass SqlSide:\n    \"\"\"The warehouse: it answers the same two questions in SQL, and only hashes and counts leave it until the last step.\"\"\"\n\n    def __init__(self, con):\n        self.con = con\n\n    def children(self, lo, hi, step):\n        q = \"SELECT (order_id - %d) // %d, count(*), md5(string_agg(h, '' ORDER BY order_id)) FROM (SELECT order_id, %s AS h FROM orders WHERE order_id >= %d AND order_id < %d) GROUP BY 1\" % (lo, step, canonical_sql('orders'), lo, hi)\n        return {i: (n, h) for i, n, h in self.con.execute(q).fetchall()}\n\n    def rows(self, lo, hi):\n        return {k: h for k, h in self.con.execute('SELECT order_id, %s FROM orders WHERE order_id >= %d AND order_id < %d' % (canonical_sql('orders'), lo, hi)).fetchall()}\n\n\ndef bucket_diff(a, b, lo, hi, fanout=4, leaf=16, stats=None, found=None):\n    \"\"\"Compare the hash of each bucket of keys on both sides, go down only into the buckets that differ, and pull the rows of the small ones. Each side answers one query per bucket that differs.\"\"\"\n    stats = stats if stats is not None else {'queries': 0, 'rows': 0}\n    found = found if found is not None else []\n    if hi - lo <= leaf:\n        ra, rb = a.rows(lo, hi), b.rows(lo, hi)\n        stats['queries'] += 2\n        stats['rows'] += len(ra) + len(rb)\n        found += [k for k in sorted(set(ra) | set(rb)) if ra.get(k) != rb.get(k)]\n        return found, stats\n    step = -(-(hi - lo) // fanout)\n    ca, cb = a.children(lo, hi, step), b.children(lo, hi, step)\n    stats['queries'] += 2\n    for i in sorted(set(ca) | set(cb)):\n        if ca.get(i) != cb.get(i):\n            bucket_diff(a, b, lo + i * step, min(lo + (i + 1) * step, hi), fanout, leaf, stats, found)\n    return found, stats\n\n\ndef plant(con, ids):\n    \"\"\"Change the total of each order in the list by one cent.\"\"\"\n    con.execute('UPDATE orders SET total = total + 0.01 WHERE order_id IN (%s)' % ', '.join(str(i) for i in ids))\n\n\n# ---- three ways to build a check that reports differences that are not there --------------------------------------------------------------------------------------------------------\ndef false_alarms(con, src):\n    \"\"\"Rows that a check calls different when the data is the same: the canonical form is wrong, not the data. Returns [(what, rows that differ, rows compared)].\"\"\"\n    want, n = src.hashes()['orders'], len(src.orders)\n\n    def run(cols):\n        got = warehouse_hashes(con, 'orders', cols)\n        return len(compare_hashes(want, got)[1])\n\n    def as_double(name, kind):                                    # the total goes through a float: 135.30 is written 135.3\n        return \"coalesce(CAST(CAST(%s AS DOUBLE) AS VARCHAR), '\\\\N')\" % name if name == 'total' else sql_text(name, kind)\n\n    def null_as_empty(name, kind):                                # a missing note is an empty text on this side and \\N on the other\n        return \"coalesce(%s, '')\" % name if name == 'note' else sql_text(name, kind)\n\n    def keep_padding(name, kind):                                 # the store code is not trimmed on this side\n        return \"coalesce(store_code || '  ', '\\\\N')\" if name == 'store_code' else sql_text(name, kind)\n\n    return [('the total written through a float (135.30 becomes 135.3)', run(as_double), n), ('a missing note written as empty text on one side and \\\\N on the other', run(null_as_empty), n),\n            ('the store code padded on one side', run(keep_padding), n), ('the same canonical form on both sides', run(sql_text), n)]\n\n\n# ---- run --------------------------------------------------------------------------------------------------------------------------------------------------\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--extract', default='out/extract')\n    ap.add_argument('--db', default='out/target.duckdb')\n    ap.add_argument('--out', default='out')\n    a = ap.parse_args(argv)\n    spec = migrate.load_spec()\n    src = Source(a.extract, spec)\n    con = duckdb.connect(a.db, read_only=True)\n    print('source: %s' % ' | '.join('%s %d rows' % (t, n) for t, n in src.read.items()))\n    print('source: %d customers, %d orders and %d order lines belong in the warehouse' % (len(src.customers), len(src.orders), len(src.lines)))\n    for tbl, name in TABLE.items():\n        table = con.execute('SELECT count(*) FROM %s' % name).fetchone()[0]\n        gone = {d: sum(n for (t, dd, r), n in src.out.items() if t == tbl and dd == d) for d in ('duplicate', 'filtered', 'rejected')}\n        print('counts: %s | file %d | table %d | difference %d | explained by the ledger: duplicate %d, filtered %d, rejected %d | unexplained %d' % (tbl, src.read[tbl], table, src.read[tbl] - table, gone['duplicate'], gone['filtered'], gone['rejected'], src.read[tbl] - table - sum(gone.values())))\n    print('check: counts | %s' % (' ; '.join(check_counts(con, src)) or 'no difference'))\n    for t, w, want, got, ok in totals_rows(con, src):\n        print('totals: %s | %s | files %s | table %s | %s' % (t, w, want, got, 'same' if ok else 'DIFFERENT'))\n    print('check: totals | %s' % (' ; '.join(check_totals(con, src)) or 'no difference'))\n    for g, rows in group_rows(con, src).items():\n        print('groups: per %s | %d groups | %d differ' % (g, len(rows), sum(1 for r in rows if r[1] != r[3] or r[2] != r[4])))\n    print('check: groups | %s' % (' ; '.join(check_groups(con, src)) or 'no difference'))\n    f, detail = check_hashes(con, src.hashes())\n    for t, (n, m, c, e) in detail.items():\n        print('hashes: %s | %d rows | missing %d | changed %d | extra %d' % (t, n, m, c, e))\n    print('check: hashes | %s' % (' ; '.join(f) or 'no difference'))\n    # the hash comparison that pulls only what differs, with 1, 3, 12 and 120 orders changed by one cent\n    work = pathlib.Path(a.out) / 'faults'\n    work.mkdir(parents=True, exist_ok=True)\n    ids = sorted(src.orders)\n    total = 2 * len(ids)\n    for k in (1, 3, 12, 120):\n        db = work / 'bucket.duckdb'\n        shutil.copy(a.db, db)\n        c2 = duckdb.connect(str(db))\n        pick = [ids[(i * len(ids)) // k + len(ids) // (2 * k)] for i in range(k)]\n        plant(c2, pick)\n        found, stats = bucket_diff(FileSide(src.hashes()['orders']), SqlSide(c2), ids[0], ids[-1] + 1)\n        print('bucket diff: %d orders changed | found %d | %s | queries %d | rows pulled %d of %d' % (k, len(found), 'all of them' if sorted(found) == sorted(pick) else 'NOT all of them', stats['queries'], stats['rows'], total))\n        c2.close()\n    for what, n, of in false_alarms(con, src):\n        print('false alarms: %s | %d of %d rows differ' % (what, n, of))\n    return 0\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n",
  "traps.py": "\"\"\"traps.py: what happens to the BrewDesk extract when a tool reads it with its defaults.\n\nNothing here is the migration. It is the list of small surprises in front of it: the encoding, the quotes, the order of day and month, the thousands separator, the padding, the empty text and the\nhour that happened twice. Each line says how many rows of the real extract a default reading gets wrong, and most of the time it does not say so itself.\n\nUsage:  python traps.py [--out out]      (needs out/extract and out/truth.json, which legacy.py writes)\n\"\"\"\nimport argparse\nimport csv\nimport datetime as dt\nimport io\nimport json\nimport pathlib\nimport sys\nfrom zoneinfo import ZoneInfo\n\nimport duckdb\n\nBERLIN, UTC = ZoneInfo('Europe/Berlin'), dt.timezone.utc\n\n\ndef first_line(e):\n    \"\"\"The class of the error and its first line. For a CSV error the sentence that says what is wrong comes a few lines later, so it is added.\"\"\"\n    lines = str(e).split('\\n')\n    why = next((l for l in lines if 'Invalid unicode' in l), '')\n    return type(e).__name__ + ': ' + lines[0].replace('Invalid Input Error: ', '')[:150] + (' | ' + why if why else '')\n\n\ndef main(argv=None):\n    ap = argparse.ArgumentParser()\n    ap.add_argument('--out', default='out')\n    out = pathlib.Path(ap.parse_args(argv).out)\n    ex = out / 'extract'\n    con = duckdb.connect()\n    con.execute(\"SET TimeZone = 'UTC'\")\n    raw = (ex / 'orders.dat').read_bytes()\n    text = raw.decode('latin-1')\n    print('file: orders.dat | %d bytes | %d physical lines | %d bytes above 127 | the first bytes: %r' % (len(raw), len(text.splitlines()), sum(b > 127 for b in raw), raw[:46]))\n    for name in ('customers.dat', 'orders.dat'):\n        path = str(ex / name).replace(\"'\", \"''\")\n        rows = len(list(csv.reader(io.StringIO((ex / name).read_bytes().decode('latin-1'), newline=''), delimiter='|'))) - 1\n        try:\n            con.execute(\"SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true)\" % path).fetchone()\n            said = 'no error'\n        except Exception as e:                                          # noqa: BLE001\n            said = first_line(e)\n        print('trap: read_csv with the defaults | %s | %s' % (name, said))\n        on_file = con.execute(\"SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true, ignore_errors=true)\" % path).fetchone()[0]\n        con.execute(\"CREATE OR REPLACE TABLE quiet AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, ignore_errors=true)\" % path)\n        quiet = con.execute('SELECT count(*) FROM quiet').fetchone()[0]\n        print('trap: read_csv with ignore_errors | %s | %d rows in the file | count(*) on the file says %d | the table made from it has %d | %d rows are gone and nothing said so' % (name, rows, on_file, quiet, rows - quiet))\n        right = con.execute(\"SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true, encoding='latin-1')\" % path).fetchone()[0]\n        print('trap: read_csv with encoding latin-1 | %s | %d rows' % (name, right))\n    lines = text.splitlines()\n    print('trap: split on the pipe | %d of %d lines have a number of fields other than 9 | the rows with a quoted pipe or line break are the ones that break' % (sum(1 for l in lines[1:] if len(l.split('|')) != 9), len(lines) - 1))\n    # the files as text, for the traps of values\n    for name in ('orders', 'customers'):\n        con.execute(\"CREATE TABLE land_%s AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, nullstr='\\\\N', encoding='latin-1')\" % (name, str(ex / (name + '.dat'))))\n    n = con.execute('SELECT count(*) FROM land_orders').fetchone()[0]\n    low = con.execute(\"SELECT count(*) FROM land_orders WHERE TRY_CAST(left(ORD_TS, 2) AS INTEGER) <= 12\").fetchone()[0]\n    swapped = con.execute(\"SELECT count(*) FROM land_orders WHERE TRY_CAST(left(ORD_TS, 2) AS INTEGER) <= 12 AND left(ORD_TS, 2) <> substr(ORD_TS, 4, 2)\").fetchone()[0]\n    print('trap: day and month | %d of %d order times have a day of 12 or less | %d of them read as another date when the month comes first' % (low, n, swapped))\n    try:\n        con.execute(\"SELECT strptime(ORD_TS, '%m.%d.%Y %H:%M:%S') FROM land_orders\").fetchall()\n        said = 'no error'\n    except Exception as e:                                              # noqa: BLE001\n        said = first_line(e)\n    print('trap: strptime with the month first | %s' % said)\n    r = con.execute(\"SELECT ORD_TS, strftime(strptime(ORD_TS, '%m.%d.%Y %H:%M:%S'), '%Y-%m-%d') FROM land_orders WHERE ORD_TS LIKE '04.03.%' OR (TRY_CAST(left(ORD_TS, 2) AS INTEGER) <= 12 AND left(ORD_TS, 2) <> substr(ORD_TS, 4, 2)) ORDER BY ORD_NO LIMIT 1\").fetchone()\n    print('trap: strptime with the month first | %s reads as %s, with no error' % r)\n    nulls = con.execute(\"SELECT count(*) FROM land_orders WHERE try_strptime(ORD_TS, '%m.%d.%Y %H:%M:%S') IS NULL\").fetchone()[0]\n    print('trap: try_strptime with the month first | %d of %d are NULL, the rest are read as a date, and %d of those are the wrong date' % (nulls, n, swapped))\n    sent = con.execute(\"SELECT count(*) FROM land_customers WHERE CREATED = '00.00.0000'\").fetchone()[0]\n    try:\n        con.execute(\"SELECT strptime(CREATED, '%d.%m.%Y') FROM land_customers\").fetchall()\n        said = 'no error'\n    except Exception as e:                                              # noqa: BLE001\n        said = first_line(e)\n    print('trap: a date that means nothing | %d customers have CREATED = 00.00.0000 | strptime says: %s' % (sent, said))\n    sep = con.execute(\"SELECT count(*) FROM land_orders WHERE TOTAL LIKE '%.%'\").fetchone()[0]\n    ex1 = con.execute(\"SELECT TOTAL FROM land_orders WHERE TOTAL LIKE '%.%' ORDER BY ORD_NO LIMIT 1\").fetchone()[0]\n    nul = con.execute(\"SELECT count(*) FROM land_orders WHERE TRY_CAST(replace(TOTAL, ',', '.') AS DECIMAL(10,2)) IS NULL\").fetchone()[0]\n    wrong = con.execute(\"SELECT count(*) FROM land_orders WHERE TRY_CAST(replace(TOTAL, ',', '') AS DECIMAL(10,2)) <> TRY_CAST(replace(replace(TOTAL, '.', ''), ',', '.') AS DECIMAL(10,2))\").fetchone()[0]\n    a, b = con.execute(\"SELECT TRY_CAST(replace('%s', ',', '') AS DECIMAL(10,2)), TRY_CAST(replace('12,50', ',', '') AS DECIMAL(10,2))\" % ex1).fetchone()\n    print('trap: the decimal comma | %d of %d totals have a thousands separator, for example %s | replace the comma by a dot: %d are NULL | remove the comma: %d are wrong, %s reads as %s and 12,50 reads as %s' % (sep, n, ex1, nul, wrong, ex1, a, b))\n    pad = con.execute(\"SELECT count(*) FROM land_orders WHERE STORE = 'WEB'\").fetchone()[0]\n    trimmed = con.execute(\"SELECT count(*) FROM land_orders WHERE trim(STORE) = 'WEB'\").fetchone()[0]\n    print(\"trap: padding | STORE = 'WEB' finds %d orders | trim(STORE) = 'WEB' finds %d\" % (pad, trimmed))\n    on_text = con.execute('SELECT count(*) FROM land_orders o JOIN land_customers c ON o.CUST_NO = c.CUST_NO').fetchone()[0]\n    on_num = con.execute('SELECT count(*) FROM land_orders o JOIN land_customers c ON TRY_CAST(o.CUST_NO AS INTEGER) = TRY_CAST(c.CUST_NO AS INTEGER)').fetchone()[0]\n    print('trap: a key written two ways | joining the customer numbers as text finds %d orders, as numbers %d (of %d rows)' % (on_text, on_num, n))\n    blank = con.execute(\"SELECT count(*) FROM land_customers WHERE trim(EMAIL) = ''\").fetchone()[0]\n    na = con.execute(\"SELECT count(*) FROM land_customers WHERE EMAIL = 'N/A'\").fetchone()[0]\n    con.execute(\"CREATE TABLE default_customers AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, encoding='latin-1')\" % str(ex / 'customers.dat'))\n    print(\"trap: empty is not NULL | %d customers have an empty email and %d have the text N/A | read_csv turns an empty field into NULL, so count(EMAIL) says %d customers have an email, and %d do\" % (blank, na, con.execute('SELECT count(EMAIL) FROM default_customers').fetchone()[0], 300 - blank - na))\n    # the hour that happened twice\n    t = '2025-10-26 02:30:00'\n    f0 = dt.datetime(2025, 10, 26, 2, 30, tzinfo=BERLIN, fold=0).astimezone(UTC)\n    f1 = dt.datetime(2025, 10, 26, 2, 30, tzinfo=BERLIN, fold=1).astimezone(UTC)\n    duck = con.execute(\"SELECT strftime((TIMESTAMP '%s' AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC', '%%H:%%M:%%S')\" % t).fetchone()[0]\n    print('trap: two libraries and one hour | %s in Berlin happened twice | Python with fold=0 says %s UTC, with fold=1 says %s UTC | DuckDB says %s UTC' % (t, f0.strftime('%H:%M:%S'), f1.strftime('%H:%M:%S'), duck))\n    truth = json.loads((out / 'truth.json').read_text())\n    rows = con.execute(\"\"\"SELECT TRY_CAST(ORD_NO AS INTEGER), ORD_TS,\n        strftime((try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC', '%Y-%m-%d %H:%M:%S')\n        FROM land_orders WHERE try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') >= TIMESTAMP '2025-10-26 02:00:00' AND try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') < TIMESTAMP '2025-10-26 03:00:00' ORDER BY 1\"\"\").fetchall()\n    late = early = 0\n    for no, local, d in rows:\n        loc = dt.datetime.strptime(local, '%d.%m.%Y %H:%M:%S')\n        p0 = loc.replace(tzinfo=BERLIN, fold=0).astimezone(UTC).strftime('%Y-%m-%d %H:%M:%S')\n        true = truth['instants'][str(no)]\n        late += d != true\n        early += p0 != true\n        print('hour: %d | local %s | DuckDB %s | Python fold=0 %s | BrewDesk really wrote it at %s UTC' % (no, local[11:], d[11:], p0[11:], true[11:]))\n    print('trap: the hour in the extract | %d orders have a time in it | DuckDB alone gets %d of them one hour wrong | Python with fold=0 alone gets %d wrong | nothing in the text says which run an order belongs to' % (len(rows), late, early))\n    return 0\n\n\nif __name__ == '__main__':\n    sys.exit(main())\n"
 },
 "meta": {
  "duckdb": "2.0.1",
  "note": "Recorded by migration/verify/capture_migration.py. No cloud migration service, no change data capture tool and no real legacy database was used.",
  "python": "3.13.18",
  "pyyaml": "6.0.4",
  "recorded_on": "2026-12-13",
  "tzdata": "2025.3"
 },
 "tables": {
  "challenge.checks": {
   "cols": [
    "what",
    "result"
   ],
   "rows": [
    [
     "a key that is only in the source is missing",
     "pass"
    ],
    [
     "a key that is only in the target is extra",
     "pass"
    ],
    [
     "a key that is twice in the target is a duplicate",
     "pass"
    ],
    [
     "a change in any column is found (an amount, a trailing blank)",
     "pass"
    ],
    [
     "a NULL against a value is a change, in both directions",
     "pass"
    ],
    [
     "a NULL against a NULL is no change",
     "pass"
    ],
    [
     "two equal tables give an empty list",
     "pass"
    ],
    [
     "the tables are not changed",
     "pass"
    ],
    [
     "the whole list is right",
     "pass"
    ]
   ]
  },
  "challenge.controls": {
   "cols": [
    "solution",
    "result"
   ],
   "rows": [
    [
     "null blind",
     "FAIL: a NULL against a value is a change, in both directions: changed: got [5, 12], and [9, 10] is missing from it"
    ],
    [
     "no duplicates",
     "FAIL: a key that is twice in the target is a duplicate: duplicate: got None, want [11]"
    ],
    [
     "one direction",
     "FAIL: a key that is only in the target is extra: extra: got None, want [7]"
    ],
    [
     "first column",
     "FAIL: a change in any column is found (an amount, a trailing blank): changed: got [12], and [5] is missing from it"
    ]
   ]
  },
  "cutover.dual": {
   "cols": [
    "day",
    "BrewDesk orders",
    "BrewDesk revenue",
    "UTC day orders",
    "UTC day revenue",
    "Berlin day orders",
    "Berlin day revenue",
    "UTC verdict",
    "Berlin verdict"
   ],
   "rows": [
    [
     "2025-12-01",
     19,
     "7977.46",
     18,
     "7940.06",
     19,
     "7977.46",
     "DIFFERENT",
     "same"
    ],
    [
     "2025-12-02",
     22,
     "9581.96",
     23,
     "9656.66",
     22,
     "9581.96",
     "DIFFERENT",
     "same"
    ],
    [
     "2025-12-03",
     23,
     "9769.34",
     22,
     "9694.64",
     23,
     "9769.34",
     "DIFFERENT",
     "same"
    ],
    [
     "2025-12-04",
     24,
     "11844.04",
     25,
     "13220.04",
     24,
     "11844.04",
     "DIFFERENT",
     "same"
    ],
    [
     "2025-12-05",
     22,
     "8505.95",
     22,
     "7535.45",
     22,
     "8505.95",
     "DIFFERENT",
     "same"
    ],
    [
     "2025-12-06",
     21,
     "9396.50",
     20,
     "8991.00",
     21,
     "9396.50",
     "DIFFERENT",
     "same"
    ],
    [
     "2025-12-07",
     23,
     "11096.40",
     23,
     "11096.40",
     23,
     "11096.40",
     "same",
     "same"
    ]
   ]
  },
  "cutover.reversed": {
   "cols": [
    "round",
    "orders with an event",
    "left alone",
    "inserted",
    "updated",
    "deleted"
   ],
   "rows": [
    [
     3,
     100,
     0,
     78,
     17,
     2
    ],
    [
     1,
     87,
     10,
     57,
     15,
     3
    ],
    [
     2,
     86,
     6,
     55,
     21,
     4
    ]
   ]
  },
  "cutover.rounds": {
   "cols": [
    "round",
    "first row",
    "last row",
    "orders with an event",
    "inserted",
    "updated",
    "deleted",
    "orders still different from BrewDesk"
   ],
   "rows": [
    [
     1,
     1,
     101,
     87,
     65,
     17,
     3,
     180
    ],
    [
     2,
     102,
     203,
     86,
     60,
     22,
     4,
     100
    ],
    [
     3,
     204,
     305,
     100,
     68,
     27,
     5,
     0
    ]
   ]
  },
  "drift": {
   "cols": [
    "key",
    "change",
    "extract check",
    "what the check says",
    "load anyway",
    "exit code",
    "customers",
    "orders",
    "order lines",
    "sum of the totals",
    "rows that differ",
    "rows missing",
    "worst batch rejects (%)",
    "first batch above the limit",
    "most common reason for a rejected order",
    "orders rejected for it"
   ],
   "rows": [
    [
     "unchanged",
     "BrewDesk changes nothing",
     "accepted",
     "-",
     "completes",
     0,
     300,
     2924,
     7887,
     "1369193.90",
     0,
     0,
     2.0,
     "-",
     "unknown customer",
     9
    ],
    [
     "column",
     "a new column LOYALTY at the end of customers.dat",
     "rejected",
     "customers.dat: header differs",
     "completes",
     0,
     300,
     2924,
     7887,
     "1369193.90",
     0,
     0,
     2.0,
     "-",
     "unknown customer",
     9
    ],
    [
     "rename",
     "the column TOTAL of orders.dat is called AMOUNT",
     "rejected",
     "orders.dat: header differs",
     "stops",
     1,
     300,
     0,
     0,
     "-",
     0,
     10811,
     "-",
     "-",
     "-",
     0
    ],
    [
     "point",
     "totals are written as 1468.90, not 1.468,90",
     "rejected",
     "orders.dat: sum_total 141173770 of 1411737.70",
     "completes",
     0,
     300,
     2924,
     7887,
     "136919390.00",
     2924,
     2924,
     2.0,
     "-",
     "unknown customer",
     9
    ],
    [
     "iso",
     "the order time is written as 2025-09-01 00:00:00",
     "accepted",
     "-",
     "completes",
     0,
     300,
     0,
     0,
     "-",
     0,
     10811,
     99.3,
     1,
     "cannot read ordered_at",
     2940
    ]
   ]
  },
  "faults.by_table": {
   "cols": [
    "target",
    "customers changed",
    "orders changed",
    "order lines changed",
    "customers gone",
    "orders gone",
    "order lines gone"
   ],
   "rows": [
    [
     "good",
     0,
     0,
     0,
     0,
     0,
     0
    ],
    [
     "amount_naive",
     172,
     396,
     396,
     172,
     396,
     396
    ],
    [
     "date_fallback",
     0,
     1064,
     0,
     0,
     1064,
     0
    ],
    [
     "no_trim",
     300,
     2924,
     0,
     300,
     2924,
     0
    ],
    [
     "email_empty",
     43,
     0,
     0,
     43,
     0,
     0
    ],
    [
     "status_map",
     0,
     120,
     0,
     0,
     120,
     0
    ],
    [
     "local_as_utc",
     0,
     2924,
     0,
     0,
     2924,
     0
    ],
    [
     "lost_batch",
     0,
     0,
     0,
     0,
     484,
     1292
    ],
    [
     "double_batch",
     0,
     492,
     1329,
     0,
     0,
     0
    ],
    [
     "swap_totals",
     0,
     2,
     0,
     0,
     2,
     0
    ]
   ]
  },
  "faults.targets": {
   "cols": [
    "target",
    "orders",
    "customers",
    "order_lines",
    "rows not in the good target",
    "rows only in the good target"
   ],
   "rows": [
    [
     "good",
     2924,
     300,
     7887,
     0,
     0
    ],
    [
     "amount_naive",
     2924,
     300,
     7887,
     964,
     964
    ],
    [
     "date_fallback",
     2924,
     300,
     7887,
     1064,
     1064
    ],
    [
     "no_trim",
     2924,
     300,
     7887,
     3224,
     3224
    ],
    [
     "email_empty",
     2924,
     300,
     7887,
     43,
     43
    ],
    [
     "status_map",
     2924,
     300,
     7887,
     120,
     120
    ],
    [
     "local_as_utc",
     2924,
     300,
     7887,
     2924,
     2924
    ],
    [
     "lost_batch",
     2440,
     300,
     6595,
     0,
     1776
    ],
    [
     "double_batch",
     3416,
     300,
     9216,
     1821,
     0
    ],
    [
     "swap_totals",
     2924,
     300,
     7887,
     2,
     2
    ]
   ]
  },
  "load.batches": {
   "cols": [
    "batch",
    "table",
    "read",
    "loaded",
    "duplicate",
    "filtered",
    "rejected"
   ],
   "rows": [
    [
     0,
     "customers",
     300,
     300,
     0,
     0,
     0
    ],
    [
     1,
     "orders",
     501,
     488,
     1,
     10,
     2
    ],
    [
     1,
     "order_lines",
     1375,
     1318,
     0,
     29,
     28
    ],
    [
     2,
     "orders",
     503,
     484,
     3,
     12,
     4
    ],
    [
     2,
     "order_lines",
     1350,
     1307,
     0,
     32,
     11
    ],
    [
     3,
     "orders",
     501,
     492,
     1,
     7,
     1
    ],
    [
     3,
     "order_lines",
     1350,
     1329,
     0,
     14,
     7
    ],
    [
     4,
     "orders",
     503,
     484,
     3,
     12,
     4
    ],
    [
     4,
     "order_lines",
     1350,
     1292,
     0,
     44,
     14
    ],
    [
     5,
     "orders",
     501,
     492,
     1,
     7,
     1
    ],
    [
     5,
     "order_lines",
     1350,
     1336,
     0,
     9,
     5
    ],
    [
     6,
     "orders",
     502,
     484,
     2,
     12,
     4
    ],
    [
     6,
     "order_lines",
     1350,
     1305,
     0,
     32,
     13
    ]
   ]
  },
  "load.duplicates": {
   "cols": [
    "order",
    "first row",
    "second row",
    "status first",
    "status second",
    "total first",
    "total second",
    "changed at first",
    "changed at second",
    "the two rows are",
    "first total minus second"
   ],
   "rows": [
    [
     100091,
     91,
     92,
     "O",
     "A",
     "592,60",
     "587,60",
     "03.09.2025 16:27:13",
     "03.09.2025 16:47:13",
     "different",
     "5.00"
    ],
    [
     100697,
     698,
     699,
     "A",
     "A",
     "44,10",
     "44,10",
     "22.09.2025 09:38:48",
     "22.09.2025 09:38:48",
     "identical",
     "0.00"
    ],
    [
     100802,
     804,
     805,
     "A",
     "A",
     "422,10",
     "422,10",
     "25.09.2025 10:28:22",
     "25.09.2025 10:28:22",
     "identical",
     "0.00"
    ],
    [
     100877,
     880,
     881,
     "O",
     "A",
     "393,00",
     "388,00",
     "27.09.2025 15:39:31",
     "27.09.2025 15:59:31",
     "different",
     "5.00"
    ],
    [
     101082,
     1086,
     1087,
     "O",
     "S",
     "225,80",
     "220,80",
     "03.10.2025 18:44:03",
     "03.10.2025 19:04:03",
     "different",
     "5.00"
    ],
    [
     101694,
     1699,
     1700,
     "S",
     "S",
     "615,20",
     "615,20",
     "22.10.2025 12:00:27",
     "22.10.2025 12:00:27",
     "identical",
     "0.00"
    ],
    [
     101799,
     1805,
     1806,
     "A",
     "A",
     "545,60",
     "545,60",
     "25.10.2025 15:23:29",
     "25.10.2025 15:23:29",
     "identical",
     "0.00"
    ],
    [
     101868,
     1875,
     1876,
     "O",
     "A",
     "79,70",
     "74,70",
     "27.10.2025 13:17:59",
     "27.10.2025 13:37:59",
     "different",
     "5.00"
    ],
    [
     102073,
     2081,
     2082,
     "O",
     "A",
     "314,00",
     "309,00",
     "02.11.2025 16:56:13",
     "02.11.2025 17:16:13",
     "different",
     "5.00"
    ],
    [
     102691,
     2700,
     2701,
     "A",
     "A",
     "436,10",
     "436,10",
     "21.11.2025 14:01:48",
     "21.11.2025 14:01:48",
     "identical",
     "0.00"
    ],
    [
     102796,
     2806,
     2807,
     "A",
     "A",
     "234,00",
     "234,00",
     "24.11.2025 17:15:53",
     "24.11.2025 17:15:53",
     "identical",
     "0.00"
    ]
   ]
  },
  "load.journey.landed": {
   "cols": [
    "ORD_NO",
    "CUST_NO",
    "STORE",
    "ORD_TS",
    "STATUS",
    "TOTAL",
    "NOTE",
    "UPD_TS",
    "DEL"
   ],
   "rows": [
    [
     "100001",
     "000149",
     "WEB ",
     "01.09.2025 00:00:00",
     "A",
     "135,30",
     "",
     "01.09.2025 00:32:00",
     ""
    ],
    [
     "100013",
     "000293",
     "H   ",
     "01.09.2025 10:01:13",
     "Q",
     "498,60",
     "",
     "01.09.2025 10:27:13",
     ""
    ],
    [
     "100136",
     "000044",
     "WEB ",
     "05.09.2025 04:48:08",
     "A",
     "24,90",
     "Hafer|Soja",
     "05.09.2025 05:20:08",
     ""
    ]
   ]
  },
  "load.journey.ledger": {
   "cols": [
    "table",
    "row in the file",
    "order",
    "batch",
    "what happened",
    "reason"
   ],
   "rows": [
    [
     "orders",
     1,
     100001,
     1,
     "loaded",
     "-"
    ],
    [
     "order_lines",
     1,
     100001,
     1,
     "loaded",
     "-"
    ],
    [
     "order_lines",
     2,
     100001,
     1,
     "loaded",
     "-"
    ],
    [
     "orders",
     13,
     100013,
     1,
     "rejected",
     "cannot read status"
    ],
    [
     "order_lines",
     33,
     100013,
     1,
     "rejected",
     "its order was rejected"
    ],
    [
     "order_lines",
     34,
     100013,
     1,
     "rejected",
     "its order was rejected"
    ],
    [
     "orders",
     137,
     100136,
     1,
     "loaded",
     "-"
    ],
    [
     "order_lines",
     367,
     100136,
     1,
     "loaded",
     "-"
    ]
   ]
  },
  "load.journey.typed": {
   "cols": [
    "order_id",
    "customer_id",
    "store_code",
    "ordered_at",
    "status",
    "total",
    "note",
    "columns that could not be read"
   ],
   "rows": [
    [
     "100001",
     "149",
     "WEB",
     "2025-08-31 22:00:00",
     "completed",
     "135.30",
     "NULL",
     "none"
    ],
    [
     "100013",
     "293",
     "H",
     "2025-09-01 08:01:13",
     "NULL",
     "498.60",
     "NULL",
     "status"
    ],
    [
     "100136",
     "44",
     "WEB",
     "2025-09-05 02:48:08",
     "completed",
     "24.90",
     "Hafer|Soja",
     "none"
    ]
   ]
  },
  "load.left_out": {
   "cols": [
    "table",
    "reason",
    "rows"
   ],
   "rows": [
    [
     "order_lines",
     "its order was deleted in BrewDesk",
     160
    ],
    [
     "order_lines",
     "its order was rejected",
     45
    ],
    [
     "order_lines",
     "no order with this number",
     25
    ],
    [
     "order_lines",
     "cannot read qty",
     8
    ],
    [
     "orders",
     "deleted in BrewDesk",
     60
    ],
    [
     "orders",
     "an older copy of the same key",
     11
    ],
    [
     "orders",
     "unknown customer",
     9
    ],
    [
     "orders",
     "cannot read status",
     7
    ]
   ]
  },
  "matrix": {
   "cols": [
    "fault",
    "counts",
    "totals",
    "groups",
    "hashes reusing the mapping",
    "hashes from the files"
   ],
   "rows": [
    [
     "good",
     0,
     0,
     0,
     0,
     0
    ],
    [
     "amount_naive",
     0,
     4,
     3,
     0,
     964
    ],
    [
     "date_fallback",
     0,
     2,
     1,
     0,
     1064
    ],
    [
     "no_trim",
     0,
     0,
     1,
     0,
     3224
    ],
    [
     "email_empty",
     0,
     1,
     0,
     0,
     43
    ],
    [
     "status_map",
     0,
     1,
     1,
     0,
     120
    ],
    [
     "local_as_utc",
     0,
     2,
     1,
     0,
     2924
    ],
    [
     "lost_batch",
     4,
     7,
     3,
     1776,
     1776
    ],
    [
     "double_batch",
     4,
     7,
     3,
     1821,
     1821
    ],
    [
     "swap_totals",
     0,
     0,
     0,
     2,
     2
    ]
   ]
  },
  "matrix.findings": {
   "cols": [
    "fault",
    "check",
    "finding"
   ],
   "rows": [
    [
     "amount_naive",
     "totals",
     "orders sum of total: the files say 1369193.90 and the table says 788716.40"
    ],
    [
     "amount_naive",
     "groups",
     "per day: 91 of 92 groups differ, the first is 2025-09-01 (files 29 orders and 15714.15, table 29 orders and 8324.35)"
    ],
    [
     "amount_naive",
     "hashes from the files",
     "customer: 0 rows are missing, 172 changed and 0 extra, of 300"
    ],
    [
     "date_fallback",
     "totals",
     "orders first order time: the files say 2025-08-31 22:00:00 and the table says 2025-01-08 23:00:00"
    ],
    [
     "date_fallback",
     "groups",
     "per day: 69 of 124 groups differ, the first is 2025-01-08 (files 0 orders and 0, table 1 orders and 135.30)"
    ],
    [
     "date_fallback",
     "hashes from the files",
     "orders: 0 rows are missing, 1064 changed and 0 extra, of 2924"
    ],
    [
     "no_trim",
     "groups",
     "per store: 20 of 20 groups differ, the first is FL (files 222 orders and 104322.60, table 0 orders and 0)"
    ],
    [
     "no_trim",
     "hashes from the files",
     "customer: 0 rows are missing, 300 changed and 0 extra, of 300"
    ],
    [
     "email_empty",
     "totals",
     "customer rows with an email: the files say 257 and the table says 300"
    ],
    [
     "email_empty",
     "hashes from the files",
     "customer: 0 rows are missing, 43 changed and 0 extra, of 300"
    ],
    [
     "status_map",
     "totals",
     "orders different statuses: the files say 4 and the table says 3"
    ],
    [
     "status_map",
     "groups",
     "per status: 2 of 4 groups differ, the first is cancelled (files 172 orders and 81864.30, table 292 orders and 140822.30)"
    ],
    [
     "status_map",
     "hashes from the files",
     "orders: 0 rows are missing, 120 changed and 0 extra, of 2924"
    ],
    [
     "local_as_utc",
     "totals",
     "orders first order time: the files say 2025-08-31 22:00:00 and the table says 2025-09-01 00:00:00"
    ],
    [
     "local_as_utc",
     "groups",
     "per day: 79 of 92 groups differ, the first is 2025-08-31 (files 2 orders and 453.75, table 0 orders and 0)"
    ],
    [
     "local_as_utc",
     "hashes from the files",
     "orders: 0 rows are missing, 2924 changed and 0 extra, of 2924"
    ],
    [
     "lost_batch",
     "counts",
     "orders: the ledger says 2924 loaded and the table has 2440"
    ],
    [
     "lost_batch",
     "totals",
     "orders rows: the files say 2924 and the table says 2440"
    ],
    [
     "lost_batch",
     "groups",
     "per day: 16 of 92 groups differ, the first is 2025-10-16 (files 32 orders and 16151.20, table 17 orders and 7817.65)"
    ],
    [
     "lost_batch",
     "hashes reusing the mapping",
     "orders: 484 rows are missing, 0 changed and 0 extra, of 2924"
    ],
    [
     "lost_batch",
     "hashes from the files",
     "orders: 484 rows are missing, 0 changed and 0 extra, of 2924"
    ],
    [
     "double_batch",
     "counts",
     "orders: the ledger says 2924 loaded and the table has 3416"
    ],
    [
     "double_batch",
     "totals",
     "orders rows: the files say 2924 and the table says 3416"
    ],
    [
     "double_batch",
     "groups",
     "per day: 16 of 92 groups differ, the first is 2025-10-01 (files 29 orders and 15004.40, table 48 orders and 25447.40)"
    ],
    [
     "double_batch",
     "hashes reusing the mapping",
     "orders: 0 rows are missing, 0 changed and 492 extra, of 2924"
    ],
    [
     "double_batch",
     "hashes from the files",
     "orders: 0 rows are missing, 0 changed and 492 extra, of 2924"
    ],
    [
     "swap_totals",
     "hashes reusing the mapping",
     "orders: 0 rows are missing, 2 changed and 0 extra, of 2924"
    ],
    [
     "swap_totals",
     "hashes from the files",
     "orders: 0 rows are missing, 2 changed and 0 extra, of 2924"
    ]
   ]
  },
  "reconcile.bucket": {
   "cols": [
    "changed",
    "found",
    "queries",
    "rows pulled",
    "of"
   ],
   "rows": [
    [
     1,
     1,
     10,
     18,
     5848
    ],
    [
     3,
     3,
     26,
     66,
     5848
    ],
    [
     12,
     12,
     82,
     274,
     5848
    ],
    [
     120,
     120,
     410,
     2748,
     5848
    ]
   ]
  },
  "reconcile.counts": {
   "cols": [
    "table",
    "file",
    "table",
    "difference",
    "duplicate",
    "filtered",
    "rejected",
    "unexplained"
   ],
   "rows": [
    [
     "customers",
     300,
     300,
     0,
     0,
     0,
     0,
     0
    ],
    [
     "orders",
     3011,
     2924,
     87,
     11,
     60,
     16,
     0
    ],
    [
     "order_lines",
     8125,
     7887,
     238,
     0,
     160,
     78,
     0
    ]
   ]
  },
  "reconcile.false_alarms": {
   "cols": [
    "what",
    "rows that differ",
    "rows compared"
   ],
   "rows": [
    [
     "the total written through a float (135.30 becomes 135.3)",
     2556,
     2924
    ],
    [
     "a missing note written as empty text on one side and \\N on the other",
     1451,
     2924
    ],
    [
     "the store code padded on one side",
     2924,
     2924
    ],
    [
     "the same canonical form on both sides",
     0,
     2924
    ]
   ]
  },
  "reconcile.groups": {
   "cols": [
    "grouping",
    "groups",
    "differ"
   ],
   "rows": [
    [
     "day",
     92,
     0
    ],
    [
     "status",
     4,
     0
    ],
    [
     "store",
     10,
     0
    ]
   ]
  },
  "reconcile.hashes": {
   "cols": [
    "table",
    "rows",
    "missing",
    "changed",
    "extra"
   ],
   "rows": [
    [
     "customer",
     300,
     0,
     0,
     0
    ],
    [
     "orders",
     2924,
     0,
     0,
     0
    ],
    [
     "order_line",
     7887,
     0,
     0,
     0
    ]
   ]
  },
  "reconcile.totals": {
   "cols": [
    "table",
    "what",
    "files",
    "table",
    "verdict"
   ],
   "rows": [
    [
     "orders",
     "rows",
     "2924",
     "2924",
     "same"
    ],
    [
     "orders",
     "sum of total",
     "1369193.90",
     "1369193.90",
     "same"
    ],
    [
     "orders",
     "rows with a total",
     "2924",
     "2924",
     "same"
    ],
    [
     "orders",
     "first order time",
     "2025-08-31 22:00:00",
     "2025-08-31 22:00:00",
     "same"
    ],
    [
     "orders",
     "last order time",
     "2025-11-30 22:50:10",
     "2025-11-30 22:50:10",
     "same"
    ],
    [
     "orders",
     "rows with a note",
     "1473",
     "1473",
     "same"
    ],
    [
     "orders",
     "different customers",
     "300",
     "300",
     "same"
    ],
    [
     "orders",
     "different stores",
     "10",
     "10",
     "same"
    ],
    [
     "orders",
     "different statuses",
     "4",
     "4",
     "same"
    ],
    [
     "customer",
     "rows",
     "300",
     "300",
     "same"
    ],
    [
     "customer",
     "sum of credit limit",
     "483521.50",
     "483521.50",
     "same"
    ],
    [
     "customer",
     "rows with an email",
     "257",
     "257",
     "same"
    ],
    [
     "customer",
     "rows with a created date",
     "283",
     "283",
     "same"
    ],
    [
     "customer",
     "different cities",
     "10",
     "10",
     "same"
    ],
    [
     "order_line",
     "rows",
     "7887",
     "7887",
     "same"
    ],
    [
     "order_line",
     "units",
     "23912",
     "23912",
     "same"
    ],
    [
     "order_line",
     "sum of qty * unit_price",
     "1367908.10",
     "1367908.10",
     "same"
    ],
    [
     "order_line",
     "different SKUs",
     "12",
     "12",
     "same"
    ]
   ]
  },
  "restart.states": {
   "cols": [
    "run",
    "orders after the failure",
    "lines after the failure",
    "orders after the rerun",
    "different orders",
    "lines after the rerun",
    "customers",
    "different customers"
   ],
   "rows": [
    [
     "append",
     1948,
     3954,
     4872,
     2924,
     11841,
     600,
     300
    ],
    [
     "replace",
     1464,
     3954,
     2924,
     2924,
     7887,
     300,
     300
    ],
    [
     "resume",
     1464,
     3954,
     2924,
     2924,
     7887,
     300,
     300
    ]
   ]
  },
  "target.mismatch": {
   "cols": [
    "order",
    "total",
    "sum of its lines",
    "difference",
    "why",
    "quantity of the rejected line",
    "price of the rejected line"
   ],
   "rows": [
    [
     100070,
     "461.20",
     "461.10",
     "0.10",
     "the file differs",
     "-",
     "-"
    ],
    [
     100178,
     "174.85",
     "174.75",
     "0.10",
     "the file differs",
     "-",
     "-"
    ],
    [
     100538,
     "284.10",
     "264.90",
     "19.20",
     "a line was rejected",
     "x2",
     "9.60"
    ],
    [
     100795,
     "645.30",
     "647.80",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     100903,
     "1524.10",
     "1526.60",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     101011,
     "358.95",
     "361.45",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     101075,
     "663.15",
     "624.15",
     "39.00",
     "a line was rejected",
     "empty",
     "39.00"
    ],
    [
     101119,
     "593.10",
     "595.60",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     101158,
     "634.00",
     "505.00",
     "129.00",
     "a line was rejected",
     "x6",
     "21.50"
    ],
    [
     101695,
     "1565.60",
     "1441.10",
     "124.50",
     "a line was rejected",
     "x5",
     "24.90"
    ],
    [
     101736,
     "25.00",
     "24.90",
     "0.10",
     "the file differs",
     "-",
     "-"
    ],
    [
     101844,
     "9.70",
     "9.60",
     "0.10",
     "the file differs",
     "-",
     "-"
    ],
    [
     101952,
     "1290.10",
     "1290.00",
     "0.10",
     "the file differs",
     "-",
     "-"
    ],
    [
     102060,
     "370.60",
     "370.50",
     "0.10",
     "the file differs",
     "-",
     "-"
    ],
    [
     102231,
     "484.30",
     "135.30",
     "349.00",
     "a line was rejected",
     "empty",
     "349.00"
    ],
    [
     102314,
     "180.10",
     "72.60",
     "107.50",
     "a line was rejected",
     "x5",
     "21.50"
    ],
    [
     102569,
     "104.50",
     "107.00",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     102677,
     "41.60",
     "44.10",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     102785,
     "645.50",
     "648.00",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     102851,
     "672.30",
     "624.30",
     "48.00",
     "a line was rejected",
     "empty",
     "9.60"
    ],
    [
     102893,
     "1330.50",
     "1333.00",
     "-2.50",
     "the file differs",
     "-",
     "-"
    ],
    [
     102934,
     "563.40",
     "74.40",
     "489.00",
     "a line was rejected",
     "x1",
     "489.00"
    ]
   ]
  },
  "traps.hour": {
   "cols": [
    "order",
    "local",
    "duckdb",
    "python_fold0",
    "really"
   ],
   "rows": [
    [
     101813,
     "02:05:13",
     "01:05:13",
     "00:05:13",
     "00:05:13"
    ],
    [
     101814,
     "02:21:40",
     "01:21:40",
     "00:21:40",
     "00:21:40"
    ],
    [
     101815,
     "02:50:02",
     "01:50:02",
     "00:50:02",
     "00:50:02"
    ],
    [
     101816,
     "02:10:31",
     "01:10:31",
     "00:10:31",
     "01:10:31"
    ],
    [
     101817,
     "02:26:08",
     "01:26:08",
     "00:26:08",
     "01:26:08"
    ],
    [
     101818,
     "02:41:55",
     "01:41:55",
     "00:41:55",
     "01:41:55"
    ]
   ]
  }
 },
 "text": {
  "challenge.run": "python challenge.py\ndata: 11 rows in the source, 12 rows in the target, 7 problems to find\ncheck: a key that is only in the source is missing | pass\ncheck: a key that is only in the target is extra | pass\ncheck: a key that is twice in the target is a duplicate | pass\ncheck: a change in any column is found (an amount, a trailing blank) | pass\ncheck: a NULL against a value is a change, in both directions | pass\ncheck: a NULL against a NULL is no change | pass\ncheck: two equal tables give an empty list | pass\ncheck: the tables are not changed | pass\ncheck: the whole list is right | pass\ncontrol: null blind | FAIL: a NULL against a value is a change, in both directions: changed: got [5, 12], and [9, 10] is missing from it\ncontrol: no duplicates | FAIL: a key that is twice in the target is a duplicate: duplicate: got None, want [11]\ncontrol: one direction | FAIL: a key that is only in the target is extra: extra: got None, want [7]\ncontrol: first column | FAIL: a change in any column is found (an amount, a trailing blank): changed: got [12], and [5] is missing from it\nresult: [(3, 'missing'), (5, 'changed'), (7, 'extra'), (9, 'changed'), (10, 'changed'), (11, 'duplicate'), (12, 'changed')]",
  "check.drift": "python migrate.py --extract out/extract_drift --check-only\nextract check: customers.dat | rows 300 of 300 | header differs | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract rejected: 1 file does not match the control file",
  "check.run1": "python migrate.py --extract out/extract_run1\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 2991 of 3011 | header ok | sum_total 1401253.80 of 1411737.70 | the last line has 8 of 9 fields\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract rejected: 1 file does not match the control file",
  "check.run2": "python migrate.py --extract out/extract --check-only\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted",
  "cutover.run": "python cutover.py\nchanges: 305 rows in the file | 293 different events | 206 inserts, 85 updates, 14 deletes | 150 rows arrive after a row with a higher sequence number | 12 sent twice\nchanges: 7 inserts arrive after a later change of the same order\nnaive: 6 updates found no row to change | 11 inserts met an order with the same number\nnaive: after the last event | orders 3117 of 3105 | missing 0 | extra 1 | a number twice 11 | wrong status 1 | wrong total 3\nordered: round 1 | file rows 1 to 101 | newest event of 87 orders | left alone because a newer one was applied 0 | inserted 65, updated 17, deleted 3\nordered: after round 1 | orders 2986 of 3105 | missing 128 | extra 9 | a number twice 0 | wrong status 16 | wrong total 27\nordered: round 2 | file rows 102 to 203 | newest event of 86 orders | left alone because a newer one was applied 0 | inserted 60, updated 22, deleted 4\nordered: after round 2 | orders 3042 of 3105 | missing 68 | extra 5 | a number twice 0 | wrong status 10 | wrong total 17\nordered: round 3 | file rows 204 to 305 | newest event of 100 orders | left alone because a newer one was applied 0 | inserted 68, updated 27, deleted 5\nordered: after round 3 | orders 3105 of 3105 | missing 0 | extra 0 | a number twice 0 | wrong status 0 | wrong total 0\nordered: round 3 again | inserted 0, updated 0, deleted 0 | left alone 100 of 100\nordered: the whole file again | inserted 0, updated 0, deleted 0 | left alone 247 of 247\nordered: final | orders 3105 of 3105 | missing 0 | extra 0 | a number twice 0 | wrong status 0 | wrong total 0\nordered: the watermark table holds 247 orders, 14 of them deleted\nordered: round 3, run in the order 3, 1, 2 | newest event of 100 orders | left alone because a newer one was applied 0 | inserted 78, updated 17, deleted 2\nordered: round 1, run in the order 3, 1, 2 | newest event of 87 orders | left alone because a newer one was applied 10 | inserted 57, updated 15, deleted 3\nordered: round 2, run in the order 3, 1, 2 | newest event of 86 orders | left alone because a newer one was applied 6 | inserted 55, updated 21, deleted 4\nordered: rounds run in the order 3, 1, 2 | orders 3105 of 3105 | missing 0 | extra 0 | a number twice 0 | wrong status 0 | wrong total 0\nunguarded: rounds run in the order 1, 2, 3 | orders 3105 of 3105 | missing 0 | extra 0 | a number twice 0 | wrong status 0 | wrong total 0\nunguarded: rounds run in the order 3, 1, 2 | orders 3109 of 3105 | missing 0 | extra 4 | a number twice 0 | wrong status 4 | wrong total 8\nreconcile: customers after the catch-up | no difference\ndual run: 2025-12-01 | BrewDesk 19 orders 7977.46 | warehouse by UTC day 18 orders 7940.06 | warehouse by Berlin day 19 orders 7977.46 | DIFFERENT | same\ndual run: 2025-12-02 | BrewDesk 22 orders 9581.96 | warehouse by UTC day 23 orders 9656.66 | warehouse by Berlin day 22 orders 9581.96 | DIFFERENT | same\ndual run: 2025-12-03 | BrewDesk 23 orders 9769.34 | warehouse by UTC day 22 orders 9694.64 | warehouse by Berlin day 23 orders 9769.34 | DIFFERENT | same\ndual run: 2025-12-04 | BrewDesk 24 orders 11844.04 | warehouse by UTC day 25 orders 13220.04 | warehouse by Berlin day 24 orders 11844.04 | DIFFERENT | same\ndual run: 2025-12-05 | BrewDesk 22 orders 8505.95 | warehouse by UTC day 22 orders 7535.45 | warehouse by Berlin day 22 orders 8505.95 | DIFFERENT | same\ndual run: 2025-12-06 | BrewDesk 21 orders 9396.50 | warehouse by UTC day 20 orders 8991.00 | warehouse by Berlin day 21 orders 9396.50 | DIFFERENT | same\ndual run: 2025-12-07 | BrewDesk 23 orders 11096.40 | warehouse by UTC day 23 orders 11096.40 | warehouse by Berlin day 23 orders 11096.40 | same | same\ndual run: 6 of 7 days differ by UTC day, 0 by Berlin day",
  "drift.iso.head": "ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|TOTAL|NOTE|UPD_TS|DEL\n100001|000149|WEB |2025-09-01 00:00:00|A|135,30||01.09.2025 00:32:00|\n100002|000186|WEB |2025-09-01 01:14:46|A|318,45|Bitte klingeln|01.09.2025 01:53:46|",
  "drift.point.head": "ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|TOTAL|NOTE|UPD_TS|DEL\n100001|000149|WEB |01.09.2025 00:00:00|A|135.30||01.09.2025 00:32:00|\n100002|000186|WEB |01.09.2025 01:14:46|A|318.45|Bitte klingeln|01.09.2025 01:53:46|",
  "drift.rename.head": "ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|AMOUNT|NOTE|UPD_TS|DEL",
  "drift.run": "python drift.py\n0 | BrewDesk changes nothing\n  extract check : accepted\n  load anyway   : completes with exit code 0 | customers 300, orders 2,924, order lines 7,887, sum of the totals 1,369,193.90\n  rejected rows : the worst batch rejects 2.0% of its rows | most rejected orders: unknown customer (9) | batches above the limit of 5.0%: none\n  against the load of the unchanged extract: 0 rows differ, 0 rows missing\nresult: unchanged | BrewDesk changes nothing | accepted | - | completes | 0 | 300 | 2924 | 7887 | 1369193.90 | 0 | 0 | 2.0 | - | unknown customer | 9\n1 | a new column LOYALTY at the end of customers.dat\n  extract check : rejected | customers.dat: header differs\n  load anyway   : completes with exit code 0 | customers 300, orders 2,924, order lines 7,887, sum of the totals 1,369,193.90\n  rejected rows : the worst batch rejects 2.0% of its rows | most rejected orders: unknown customer (9) | batches above the limit of 5.0%: none\n  against the load of the unchanged extract: 0 rows differ, 0 rows missing\nresult: column | a new column LOYALTY at the end of customers.dat | rejected | customers.dat: header differs | completes | 0 | 300 | 2924 | 7887 | 1369193.90 | 0 | 0 | 2.0 | - | unknown customer | 9\n2 | the column TOTAL of orders.dat is called AMOUNT\n  extract check : rejected | orders.dat: header differs\n  load anyway   : stops at batch 1 | Binder Error: Column \"TOTAL\" referenced that exists in the SELECT clause - but this column cannot be referenced before it is defined | rolled back | exit code 1\n  against the load of the unchanged extract: 0 rows differ, 10,811 rows missing\nresult: rename | the column TOTAL of orders.dat is called AMOUNT | rejected | orders.dat: header differs | stops | 1 | 300 | 0 | 0 | - | 0 | 10811 | - | - | - | 0\n3 | totals are written as 1468.90, not 1.468,90\n  extract check : rejected | orders.dat: sum_total 141173770 of 1411737.70\n  load anyway   : completes with exit code 0 | customers 300, orders 2,924, order lines 7,887, sum of the totals 136,919,390.00\n  rejected rows : the worst batch rejects 2.0% of its rows | most rejected orders: unknown customer (9) | batches above the limit of 5.0%: none\n  against the load of the unchanged extract: 2,924 rows differ, 2,924 rows missing\nresult: point | totals are written as 1468.90, not 1.468,90 | rejected | orders.dat: sum_total 141173770 of 1411737.70 | completes | 0 | 300 | 2924 | 7887 | 136919390.00 | 2924 | 2924 | 2.0 | - | unknown customer | 9\n4 | the order time is written as 2025-09-01 00:00:00\n  extract check : accepted\n  load anyway   : completes with exit code 0 | customers 300, orders 0, order lines 0, sum of the totals 0.00\n  rejected rows : the worst batch rejects 99.3% of its rows | most rejected orders: cannot read ordered_at (2940) | batches above the limit of 5.0%: from batch 1\n  against the load of the unchanged extract: 0 rows differ, 10,811 rows missing\nresult: iso | the order time is written as 2025-09-01 00:00:00 | accepted | - | completes | 0 | 300 | 0 | 0 | - | 0 | 10811 | 99.3 | 1 | cannot read ordered_at | 2940",
  "extract.control": "BrewDesk nightly export, 2025-12-01 00:00:05, Europe/Berlin, ISO-8859-1\ncustomers rows=300 sum_credit_limit=483521.50\norders rows=3011 sum_total=1411737.70\norder_lines rows=8125",
  "extract.customers.head": "CUST_NO|NAME|CITY|CREATED|EMAIL|CREDIT_LIMIT|ACTIVE\n000001|Mia Wolf                |KIEL            |23.02.2019||2.500,00|J\n000002|Paul Schröder           |SCHWERIN        |17.04.2019||1.000,00|J\n000003|Clara Richter           |BRAUNSCHWEIG    |09.06.2019|clara.richter3@mail.example|500,00|J",
  "extract.order_lines.head": "ORD_NO|LINE|SKU|QTY|PRICE\n100001|1|BEAN-ESP-1KG|4|24,90\n100001|2|MUG-CLASSIC|3|11,90\n100002|1|CAPS-100|5|39,00",
  "extract.orders.head": "ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|TOTAL|NOTE|UPD_TS|DEL\n100001|000149|WEB |01.09.2025 00:00:00|A|135,30||01.09.2025 00:32:00|\n100002|000186|WEB |01.09.2025 01:14:46|A|318,45|Bitte klingeln|01.09.2025 01:53:46|\n100003|000223|WEB |01.09.2025 02:28:32|A|622,90|Zweiter Stock|01.09.2025 02:29:32|",
  "extract.orders.quoted": "100136|000044|WEB |05.09.2025 04:48:08|A|24,90|\"Hafer|Soja\"|05.09.2025 05:20:08|\n100065|000117|OL  |02.09.2025 18:15:41|A|150,60|\"Zeile 1\nZeile 2\"|02.09.2025 18:45:41|",
  "faults.run": "python faults.py\ntarget: good | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 0 | rows only in the good target 0\nby table: good | not in the good target: customers 0, orders 0, order_lines 0 | only in the good target: customers 0, orders 0, order_lines 0\ntarget: amount_naive | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 964 | rows only in the good target 964\nby table: amount_naive | not in the good target: customers 172, orders 396, order_lines 396 | only in the good target: customers 172, orders 396, order_lines 396\ntarget: date_fallback | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 1064 | rows only in the good target 1064\nby table: date_fallback | not in the good target: customers 0, orders 1064, order_lines 0 | only in the good target: customers 0, orders 1064, order_lines 0\ntarget: no_trim | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 3224 | rows only in the good target 3224\nby table: no_trim | not in the good target: customers 300, orders 2924, order_lines 0 | only in the good target: customers 300, orders 2924, order_lines 0\ntarget: email_empty | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 43 | rows only in the good target 43\nby table: email_empty | not in the good target: customers 43, orders 0, order_lines 0 | only in the good target: customers 43, orders 0, order_lines 0\ntarget: status_map | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 120 | rows only in the good target 120\nby table: status_map | not in the good target: customers 0, orders 120, order_lines 0 | only in the good target: customers 0, orders 120, order_lines 0\ntarget: local_as_utc | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 2924 | rows only in the good target 2924\nby table: local_as_utc | not in the good target: customers 0, orders 2924, order_lines 0 | only in the good target: customers 0, orders 2924, order_lines 0\ntarget: lost_batch | orders 2440 | customers 300 | order_lines 6595 | rows not in the good target 0 | rows only in the good target 1776\nby table: lost_batch | not in the good target: customers 0, orders 0, order_lines 0 | only in the good target: customers 0, orders 484, order_lines 1292\ntarget: double_batch | orders 3416 | customers 300 | order_lines 9216 | rows not in the good target 1821 | rows only in the good target 0\nby table: double_batch | not in the good target: customers 0, orders 492, order_lines 1329 | only in the good target: customers 0, orders 0, order_lines 0\ntarget: swap_totals | orders 2924 | customers 300 | order_lines 7887 | rows not in the good target 2 | rows only in the good target 2\nby table: swap_totals | not in the good target: customers 0, orders 2, order_lines 0 | only in the good target: customers 0, orders 2, order_lines 0",
  "legacy.report": "day|orders|revenue\n2025-12-01|19|7977.46\n2025-12-02|22|9581.96\n2025-12-03|23|9769.34\n2025-12-04|24|11844.04\n2025-12-05|22|8505.95\n2025-12-06|21|9396.50\n2025-12-07|23|11096.40",
  "legacy.run": "python legacy.py\nfiles: customers.dat 300 rows | orders.dat 3011 rows | order_lines.dat 8125 rows | changes.dat 305 events\nplanted: ambiguous_hour | 6\nplanted: created_sentinel | 17\nplanted: cust_orphan | 9\nplanted: cust_unpadded | 40\nplanted: deleted | 60\nplanted: dup_conflict | 5\nplanted: dup_exact | 6\nplanted: email_blank | 31\nplanted: email_na | 12\nplanted: line_orphan | 25\nplanted: note_newline | 5\nplanted: note_pipe | 11\nplanted: qty_bad | 8\nplanted: status_unknown | 7\nplanted: total_mismatch | 14\nkinds: 15",
  "matrix.run": "python matrix.py\nmatrix: good | counts 0 | totals 0 | groups 0 | hashes reusing the mapping 0 | hashes from the files 0\nmatrix: amount_naive | counts 0 | totals 4 | groups 3 | hashes reusing the mapping 0 | hashes from the files 964\nfinding: amount_naive | totals | orders sum of total: the files say 1369193.90 and the table says 788716.40\nfinding: amount_naive | groups | per day: 91 of 92 groups differ, the first is 2025-09-01 (files 29 orders and 15714.15, table 29 orders and 8324.35)\nfinding: amount_naive | hashes from the files | customer: 0 rows are missing, 172 changed and 0 extra, of 300\nmatrix: date_fallback | counts 0 | totals 2 | groups 1 | hashes reusing the mapping 0 | hashes from the files 1064\nfinding: date_fallback | totals | orders first order time: the files say 2025-08-31 22:00:00 and the table says 2025-01-08 23:00:00\nfinding: date_fallback | groups | per day: 69 of 124 groups differ, the first is 2025-01-08 (files 0 orders and 0, table 1 orders and 135.30)\nfinding: date_fallback | hashes from the files | orders: 0 rows are missing, 1064 changed and 0 extra, of 2924\nmatrix: no_trim | counts 0 | totals 0 | groups 1 | hashes reusing the mapping 0 | hashes from the files 3224\nfinding: no_trim | groups | per store: 20 of 20 groups differ, the first is FL (files 222 orders and 104322.60, table 0 orders and 0)\nfinding: no_trim | hashes from the files | customer: 0 rows are missing, 300 changed and 0 extra, of 300\nmatrix: email_empty | counts 0 | totals 1 | groups 0 | hashes reusing the mapping 0 | hashes from the files 43\nfinding: email_empty | totals | customer rows with an email: the files say 257 and the table says 300\nfinding: email_empty | hashes from the files | customer: 0 rows are missing, 43 changed and 0 extra, of 300\nmatrix: status_map | counts 0 | totals 1 | groups 1 | hashes reusing the mapping 0 | hashes from the files 120\nfinding: status_map | totals | orders different statuses: the files say 4 and the table says 3\nfinding: status_map | groups | per status: 2 of 4 groups differ, the first is cancelled (files 172 orders and 81864.30, table 292 orders and 140822.30)\nfinding: status_map | hashes from the files | orders: 0 rows are missing, 120 changed and 0 extra, of 2924\nmatrix: local_as_utc | counts 0 | totals 2 | groups 1 | hashes reusing the mapping 0 | hashes from the files 2924\nfinding: local_as_utc | totals | orders first order time: the files say 2025-08-31 22:00:00 and the table says 2025-09-01 00:00:00\nfinding: local_as_utc | groups | per day: 79 of 92 groups differ, the first is 2025-08-31 (files 2 orders and 453.75, table 0 orders and 0)\nfinding: local_as_utc | hashes from the files | orders: 0 rows are missing, 2924 changed and 0 extra, of 2924\nmatrix: lost_batch | counts 4 | totals 7 | groups 3 | hashes reusing the mapping 1776 | hashes from the files 1776\nfinding: lost_batch | counts | orders: the ledger says 2924 loaded and the table has 2440\nfinding: lost_batch | totals | orders rows: the files say 2924 and the table says 2440\nfinding: lost_batch | groups | per day: 16 of 92 groups differ, the first is 2025-10-16 (files 32 orders and 16151.20, table 17 orders and 7817.65)\nfinding: lost_batch | hashes reusing the mapping | orders: 484 rows are missing, 0 changed and 0 extra, of 2924\nfinding: lost_batch | hashes from the files | orders: 484 rows are missing, 0 changed and 0 extra, of 2924\nmatrix: double_batch | counts 4 | totals 7 | groups 3 | hashes reusing the mapping 1821 | hashes from the files 1821\nfinding: double_batch | counts | orders: the ledger says 2924 loaded and the table has 3416\nfinding: double_batch | totals | orders rows: the files say 2924 and the table says 3416\nfinding: double_batch | groups | per day: 16 of 92 groups differ, the first is 2025-10-01 (files 29 orders and 15004.40, table 48 orders and 25447.40)\nfinding: double_batch | hashes reusing the mapping | orders: 0 rows are missing, 0 changed and 492 extra, of 2924\nfinding: double_batch | hashes from the files | orders: 0 rows are missing, 0 changed and 492 extra, of 2924\nmatrix: swap_totals | counts 0 | totals 0 | groups 0 | hashes reusing the mapping 2 | hashes from the files 2\nfinding: swap_totals | hashes reusing the mapping | orders: 0 rows are missing, 2 changed and 0 extra, of 2924\nfinding: swap_totals | hashes from the files | orders: 0 rows are missing, 2 changed and 0 extra, of 2924\nsummary: counts 2 of 9 | totals 7 of 9 | groups 7 of 9 | hashes reusing the mapping 3 of 9 | hashes from the files 9 of 9",
  "migrate.run": "python migrate.py --extract out/extract\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0\nbatch 1 | orders | read 501 | loaded 488 | duplicate 1 | filtered 10 | rejected 2\nbatch 1 | order_lines | read 1375 | loaded 1318 | duplicate 0 | filtered 29 | rejected 28\nbatch 2 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 2 | order_lines | read 1350 | loaded 1307 | duplicate 0 | filtered 32 | rejected 11\nbatch 3 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | order_lines | read 1350 | loaded 1292 | duplicate 0 | filtered 44 | rejected 14\nbatch 5 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 5 | order_lines | read 1350 | loaded 1336 | duplicate 0 | filtered 9 | rejected 5\nbatch 6 | orders | read 502 | loaded 484 | duplicate 2 | filtered 12 | rejected 4\nbatch 6 | order_lines | read 1350 | loaded 1305 | duplicate 0 | filtered 32 | rejected 13\n\ntotal | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0 | accounted for yes\ntotal | orders | read 3011 | loaded 2924 | duplicate 11 | filtered 60 | rejected 16 | accounted for yes\ntotal | order_lines | read 8125 | loaded 7887 | duplicate 0 | filtered 160 | rejected 78 | accounted for yes\nleft out | order_lines | its order was deleted in BrewDesk | 160\nleft out | order_lines | its order was rejected | 45\nleft out | order_lines | no order with this number | 25\nleft out | order_lines | cannot read qty | 8\nleft out | orders | deleted in BrewDesk | 60\nleft out | orders | an older copy of the same key | 11\nleft out | orders | unknown customer | 9\nleft out | orders | cannot read status | 7",
  "migrate.sql": "python migrate.py --show-sql orders\nCREATE OR REPLACE TEMP TABLE judged AS\nWITH typed AS (\nSELECT\n  src_row,\n  TRY_CAST(ORD_NO AS INTEGER) AS src_key,\n  CASE WHEN TRY_CAST(ORD_NO AS INTEGER) < 100001 THEN 1 ELSE (TRY_CAST(ORD_NO AS INTEGER) - 100001) // 500 + 1 END AS batch,\n  try_strptime(UPD_TS, '%d.%m.%Y %H:%M:%S') AS keep_key,\n  (DEL = 'J') AS is_skipped,\n  TRY_CAST(ORD_NO AS INTEGER) AS order_id,\n  (TRY_CAST(ORD_NO AS INTEGER)) IS NULL AS bad_order_id,\n  TRY_CAST(CUST_NO AS INTEGER) AS customer_id,\n  (TRY_CAST(CUST_NO AS INTEGER)) IS NULL AS bad_customer_id,\n  trim(STORE) AS store_code,\n  (trim(STORE)) IS NULL AS bad_store_code,\n  CASE WHEN try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') >= TIMESTAMP '2025-10-26 02:00:00' AND try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') < TIMESTAMP '2025-10-26 03:00:00' THEN try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') - CASE WHEN coalesce((SELECT h.second_pass FROM repeated_hour h WHERE h.order_no = TRY_CAST(ORD_NO AS INTEGER)), false) THEN INTERVAL 1 HOUR ELSE INTERVAL 2 HOUR END ELSE (try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC' END AS ordered_at,\n  (CASE WHEN try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') >= TIMESTAMP '2025-10-26 02:00:00' AND try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') < TIMESTAMP '2025-10-26 03:00:00' THEN try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') - CASE WHEN coalesce((SELECT h.second_pass FROM repeated_hour h WHERE h.order_no = TRY_CAST(ORD_NO AS INTEGER)), false) THEN INTERVAL 1 HOUR ELSE INTERVAL 2 HOUR END ELSE (try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC' END) IS NULL AS bad_ordered_at,\n  CASE STATUS WHEN 'A' THEN 'completed' WHEN 'S' THEN 'cancelled' WHEN 'O' THEN 'open' WHEN 'R' THEN 'refunded' END AS status,\n  (CASE STATUS WHEN 'A' THEN 'completed' WHEN 'S' THEN 'cancelled' WHEN 'O' THEN 'open' WHEN 'R' THEN 'refunded' END) IS NULL AS bad_status,\n  TRY_CAST(replace(replace(TOTAL, '.', ''), ',', '.') AS DECIMAL(10,2)) AS total,\n  (TRY_CAST(replace(replace(TOTAL, '.', ''), ',', '.') AS DECIMAL(10,2))) IS NULL AS bad_total,\n  CASE WHEN trim(NOTE) = '' THEN NULL ELSE trim(NOTE) END AS note,\n  CASE WHEN trim(NOTE) = '' THEN false ELSE (trim(NOTE)) IS NULL END AS bad_note\nFROM land_orders\n),\nranked AS (SELECT *, row_number() OVER (PARTITION BY src_key ORDER BY keep_key DESC NULLS LAST, src_row DESC) AS rn FROM typed)\nSELECT *,\n  CASE\n    WHEN rn > 1 THEN 'duplicate'\n    WHEN is_skipped THEN 'filtered'\n    WHEN bad_order_id THEN 'rejected'\n    WHEN bad_customer_id THEN 'rejected'\n    WHEN bad_store_code THEN 'rejected'\n    WHEN bad_ordered_at THEN 'rejected'\n    WHEN bad_status THEN 'rejected'\n    WHEN bad_total THEN 'rejected'\n    WHEN bad_note THEN 'rejected'\n    WHEN (customer_id NOT IN (SELECT customer_id FROM customer)) THEN 'rejected'\n    ELSE 'loaded'\n  END AS disposition,\n  CASE\n    WHEN rn > 1 THEN 'an older copy of the same key'\n    WHEN is_skipped THEN 'deleted in BrewDesk'\n    WHEN bad_order_id THEN 'cannot read order_id'\n    WHEN bad_customer_id THEN 'cannot read customer_id'\n    WHEN bad_store_code THEN 'cannot read store_code'\n    WHEN bad_ordered_at THEN 'cannot read ordered_at'\n    WHEN bad_status THEN 'cannot read status'\n    WHEN bad_total THEN 'cannot read total'\n    WHEN bad_note THEN 'cannot read note'\n    WHEN (customer_id NOT IN (SELECT customer_id FROM customer)) THEN 'unknown customer'\n    ELSE NULL\n  END AS reason\nFROM ranked\nWHERE batch = 1",
  "reconcile.run": "python reconcile.py\nsource: customers 300 rows | orders 3011 rows | order_lines 8125 rows\nsource: 300 customers, 2924 orders and 7887 order lines belong in the warehouse\ncounts: customers | file 300 | table 300 | difference 0 | explained by the ledger: duplicate 0, filtered 0, rejected 0 | unexplained 0\ncounts: orders | file 3011 | table 2924 | difference 87 | explained by the ledger: duplicate 11, filtered 60, rejected 16 | unexplained 0\ncounts: order_lines | file 8125 | table 7887 | difference 238 | explained by the ledger: duplicate 0, filtered 160, rejected 78 | unexplained 0\ncheck: counts | no difference\ntotals: orders | rows | files 2924 | table 2924 | same\ntotals: orders | sum of total | files 1369193.90 | table 1369193.90 | same\ntotals: orders | rows with a total | files 2924 | table 2924 | same\ntotals: orders | first order time | files 2025-08-31 22:00:00 | table 2025-08-31 22:00:00 | same\ntotals: orders | last order time | files 2025-11-30 22:50:10 | table 2025-11-30 22:50:10 | same\ntotals: orders | rows with a note | files 1473 | table 1473 | same\ntotals: orders | different customers | files 300 | table 300 | same\ntotals: orders | different stores | files 10 | table 10 | same\ntotals: orders | different statuses | files 4 | table 4 | same\ntotals: customer | rows | files 300 | table 300 | same\ntotals: customer | sum of credit limit | files 483521.50 | table 483521.50 | same\ntotals: customer | rows with an email | files 257 | table 257 | same\ntotals: customer | rows with a created date | files 283 | table 283 | same\ntotals: customer | different cities | files 10 | table 10 | same\ntotals: order_line | rows | files 7887 | table 7887 | same\ntotals: order_line | units | files 23912 | table 23912 | same\ntotals: order_line | sum of qty * unit_price | files 1367908.10 | table 1367908.10 | same\ntotals: order_line | different SKUs | files 12 | table 12 | same\ncheck: totals | no difference\ngroups: per day | 92 groups | 0 differ\ngroups: per status | 4 groups | 0 differ\ngroups: per store | 10 groups | 0 differ\ncheck: groups | no difference\nhashes: customer | 300 rows | missing 0 | changed 0 | extra 0\nhashes: orders | 2924 rows | missing 0 | changed 0 | extra 0\nhashes: order_line | 7887 rows | missing 0 | changed 0 | extra 0\ncheck: hashes | no difference\nbucket diff: 1 orders changed | found 1 | all of them | queries 10 | rows pulled 18 of 5848\nbucket diff: 3 orders changed | found 3 | all of them | queries 26 | rows pulled 66 of 5848\nbucket diff: 12 orders changed | found 12 | all of them | queries 82 | rows pulled 274 of 5848\nbucket diff: 120 orders changed | found 120 | all of them | queries 410 | rows pulled 2748 of 5848\nfalse alarms: the total written through a float (135.30 becomes 135.3) | 2556 of 2924 rows differ\nfalse alarms: a missing note written as empty text on one side and \\N on the other | 1451 of 2924 rows differ\nfalse alarms: the store code padded on one side | 2924 of 2924 rows differ\nfalse alarms: the same canonical form on both sides | 0 of 2924 rows differ",
  "restart.append.fail": "python migrate.py --extract out/extract --db out/restart_append.duckdb --mode append --fail-at 4\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0\nbatch 1 | orders | read 501 | loaded 488 | duplicate 1 | filtered 10 | rejected 2\nbatch 1 | order_lines | read 1375 | loaded 1318 | duplicate 0 | filtered 29 | rejected 28\nbatch 2 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 2 | order_lines | read 1350 | loaded 1307 | duplicate 0 | filtered 32 | rejected 11\nbatch 3 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | failed: the connection to the warehouse dropped | nothing was rolled back",
  "restart.append.fail.tail": "batch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | failed: the connection to the warehouse dropped | nothing was rolled back",
  "restart.append.rerun": "python migrate.py --extract out/extract --db out/restart_append.duckdb --mode append\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0\nbatch 1 | orders | read 501 | loaded 488 | duplicate 1 | filtered 10 | rejected 2\nbatch 1 | order_lines | read 1375 | loaded 1318 | duplicate 0 | filtered 29 | rejected 28\nbatch 2 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 2 | order_lines | read 1350 | loaded 1307 | duplicate 0 | filtered 32 | rejected 11\nbatch 3 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | order_lines | read 1350 | loaded 1292 | duplicate 0 | filtered 44 | rejected 14\nbatch 5 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 5 | order_lines | read 1350 | loaded 1336 | duplicate 0 | filtered 9 | rejected 5\nbatch 6 | orders | read 502 | loaded 484 | duplicate 2 | filtered 12 | rejected 4\nbatch 6 | order_lines | read 1350 | loaded 1305 | duplicate 0 | filtered 32 | rejected 13\n\ntotal | customers | read 600 | loaded 600 | duplicate 0 | filtered 0 | rejected 0 | accounted for yes\ntotal | orders | read 5019 | loaded 4872 | duplicate 19 | filtered 101 | rejected 27 | accounted for yes\ntotal | order_lines | read 12200 | loaded 11841 | duplicate 0 | filtered 235 | rejected 124 | accounted for yes\nleft out | order_lines | its order was deleted in BrewDesk | 235\nleft out | order_lines | its order was rejected | 63\nleft out | order_lines | no order with this number | 50\nleft out | order_lines | cannot read qty | 11\nleft out | orders | deleted in BrewDesk | 101\nleft out | orders | an older copy of the same key | 19\nleft out | orders | unknown customer | 15\nleft out | orders | cannot read status | 12",
  "restart.replace.fail": "python migrate.py --extract out/extract --db out/restart_replace.duckdb --mode replace --fail-at 4\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0\nbatch 1 | orders | read 501 | loaded 488 | duplicate 1 | filtered 10 | rejected 2\nbatch 1 | order_lines | read 1375 | loaded 1318 | duplicate 0 | filtered 29 | rejected 28\nbatch 2 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 2 | order_lines | read 1350 | loaded 1307 | duplicate 0 | filtered 32 | rejected 11\nbatch 3 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | failed: the connection to the warehouse dropped | rolled back",
  "restart.replace.fail.tail": "batch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | failed: the connection to the warehouse dropped | rolled back",
  "restart.replace.rerun": "python migrate.py --extract out/extract --db out/restart_replace.duckdb --mode replace\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0\nbatch 1 | orders | read 501 | loaded 488 | duplicate 1 | filtered 10 | rejected 2\nbatch 1 | order_lines | read 1375 | loaded 1318 | duplicate 0 | filtered 29 | rejected 28\nbatch 2 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 2 | order_lines | read 1350 | loaded 1307 | duplicate 0 | filtered 32 | rejected 11\nbatch 3 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | order_lines | read 1350 | loaded 1292 | duplicate 0 | filtered 44 | rejected 14\nbatch 5 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 5 | order_lines | read 1350 | loaded 1336 | duplicate 0 | filtered 9 | rejected 5\nbatch 6 | orders | read 502 | loaded 484 | duplicate 2 | filtered 12 | rejected 4\nbatch 6 | order_lines | read 1350 | loaded 1305 | duplicate 0 | filtered 32 | rejected 13\n\ntotal | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0 | accounted for yes\ntotal | orders | read 3011 | loaded 2924 | duplicate 11 | filtered 60 | rejected 16 | accounted for yes\ntotal | order_lines | read 8125 | loaded 7887 | duplicate 0 | filtered 160 | rejected 78 | accounted for yes\nleft out | order_lines | its order was deleted in BrewDesk | 160\nleft out | order_lines | its order was rejected | 45\nleft out | order_lines | no order with this number | 25\nleft out | order_lines | cannot read qty | 8\nleft out | orders | deleted in BrewDesk | 60\nleft out | orders | an older copy of the same key | 11\nleft out | orders | unknown customer | 9\nleft out | orders | cannot read status | 7",
  "restart.resume.fail": "python migrate.py --extract out/extract --db out/restart_resume.duckdb --mode replace --fail-at 4\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0\nbatch 1 | orders | read 501 | loaded 488 | duplicate 1 | filtered 10 | rejected 2\nbatch 1 | order_lines | read 1375 | loaded 1318 | duplicate 0 | filtered 29 | rejected 28\nbatch 2 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 2 | order_lines | read 1350 | loaded 1307 | duplicate 0 | filtered 32 | rejected 11\nbatch 3 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | failed: the connection to the warehouse dropped | rolled back",
  "restart.resume.fail.tail": "batch 3 | order_lines | read 1350 | loaded 1329 | duplicate 0 | filtered 14 | rejected 7\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | failed: the connection to the warehouse dropped | rolled back",
  "restart.resume.rerun": "python migrate.py --extract out/extract --db out/restart_resume.duckdb --mode replace --resume\nextract check: customers.dat | rows 300 of 300 | header ok | sum_credit_limit ok\nextract check: orders.dat | rows 3011 of 3011 | header ok | sum_total ok\nextract check: order_lines.dat | rows 8125 of 8125 | header ok\nextract accepted\nbatch 0 | skipped, done in an earlier run\nbatch 1 | skipped, done in an earlier run\nbatch 2 | skipped, done in an earlier run\nbatch 3 | skipped, done in an earlier run\nbatch 4 | orders | read 503 | loaded 484 | duplicate 3 | filtered 12 | rejected 4\nbatch 4 | order_lines | read 1350 | loaded 1292 | duplicate 0 | filtered 44 | rejected 14\nbatch 5 | orders | read 501 | loaded 492 | duplicate 1 | filtered 7 | rejected 1\nbatch 5 | order_lines | read 1350 | loaded 1336 | duplicate 0 | filtered 9 | rejected 5\nbatch 6 | orders | read 502 | loaded 484 | duplicate 2 | filtered 12 | rejected 4\nbatch 6 | order_lines | read 1350 | loaded 1305 | duplicate 0 | filtered 32 | rejected 13\n\ntotal | customers | read 300 | loaded 300 | duplicate 0 | filtered 0 | rejected 0 | accounted for yes\ntotal | orders | read 3011 | loaded 2924 | duplicate 11 | filtered 60 | rejected 16 | accounted for yes\ntotal | order_lines | read 8125 | loaded 7887 | duplicate 0 | filtered 160 | rejected 78 | accounted for yes\nleft out | order_lines | its order was deleted in BrewDesk | 160\nleft out | order_lines | its order was rejected | 45\nleft out | order_lines | no order with this number | 25\nleft out | order_lines | cannot read qty | 8\nleft out | orders | deleted in BrewDesk | 60\nleft out | orders | an older copy of the same key | 11\nleft out | orders | unknown customer | 9\nleft out | orders | cannot read status | 7",
  "tool.versions": "python --version\nPython 3.13.18\n\npip list | grep -E \"duckdb|PyYAML|tzdata\"\nduckdb 2.0.1\nPyYAML 6.0.4\ntzdata 2025.3",
  "traps.run": "python traps.py\nfile: orders.dat | 234514 bytes | 3017 physical lines | 1001 bytes above 127 | the first bytes: b'ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|TOTAL|NOTE|'\ntrap: read_csv with the defaults | customers.dat | InvalidInputException: CSV Error on Line: 3 | Invalid unicode (byte sequence mismatch) detected. This file is not utf-8 encoded.\ntrap: read_csv with ignore_errors | customers.dat | 300 rows in the file | count(*) on the file says 300 | the table made from it has 146 | 154 rows are gone and nothing said so\ntrap: read_csv with encoding latin-1 | customers.dat | 300 rows\ntrap: read_csv with the defaults | orders.dat | InvalidInputException: CSV Error on Line: 11 | Invalid unicode (byte sequence mismatch) detected. This file is not utf-8 encoded.\ntrap: read_csv with ignore_errors | orders.dat | 3011 rows in the file | count(*) on the file says 3011 | the table made from it has 2510 | 501 rows are gone and nothing said so\ntrap: read_csv with encoding latin-1 | orders.dat | 3011 rows\ntrap: split on the pipe | 21 of 3016 lines have a number of fields other than 9 | the rows with a quoted pipe or line break are the ones that break\ntrap: day and month | 1191 of 3011 order times have a day of 12 or less | 1092 of them read as another date when the month comes first\ntrap: strptime with the month first | InvalidInputException: Could not parse string \"13.09.2025 00:09:39\" according to format specifier \"%m.%d.%Y %H:%M:%S\"\ntrap: strptime with the month first | 01.09.2025 00:00:00 reads as 2025-01-09, with no error\ntrap: try_strptime with the month first | 1820 of 3011 are NULL, the rest are read as a date, and 1092 of those are the wrong date\ntrap: a date that means nothing | 17 customers have CREATED = 00.00.0000 | strptime says: InvalidInputException: Could not parse string \"00.00.0000\" according to format specifier \"%d.%m.%Y\"\ntrap: the decimal comma | 409 of 3011 totals have a thousands separator, for example 1.468,90 | replace the comma by a dot: 409 are NULL | remove the comma: 3011 are wrong, 1.468,90 reads as 1.47 and 12,50 reads as 1250.00\ntrap: padding | STORE = 'WEB' finds 0 orders | trim(STORE) = 'WEB' finds 915\ntrap: a key written two ways | joining the customer numbers as text finds 2962 orders, as numbers 3002 (of 3011 rows)\ntrap: empty is not NULL | 31 customers have an empty email and 12 have the text N/A | read_csv turns an empty field into NULL, so count(EMAIL) says 269 customers have an email, and 257 do\ntrap: two libraries and one hour | 2025-10-26 02:30:00 in Berlin happened twice | Python with fold=0 says 00:30:00 UTC, with fold=1 says 01:30:00 UTC | DuckDB says 01:30:00 UTC\nhour: 101813 | local 02:05:13 | DuckDB 01:05:13 | Python fold=0 00:05:13 | BrewDesk really wrote it at 00:05:13 UTC\nhour: 101814 | local 02:21:40 | DuckDB 01:21:40 | Python fold=0 00:21:40 | BrewDesk really wrote it at 00:21:40 UTC\nhour: 101815 | local 02:50:02 | DuckDB 01:50:02 | Python fold=0 00:50:02 | BrewDesk really wrote it at 00:50:02 UTC\nhour: 101816 | local 02:10:31 | DuckDB 01:10:31 | Python fold=0 00:10:31 | BrewDesk really wrote it at 01:10:31 UTC\nhour: 101817 | local 02:26:08 | DuckDB 01:26:08 | Python fold=0 00:26:08 | BrewDesk really wrote it at 01:26:08 UTC\nhour: 101818 | local 02:41:55 | DuckDB 01:41:55 | Python fold=0 00:41:55 | BrewDesk really wrote it at 01:41:55 UTC\ntrap: the hour in the extract | 6 orders have a time in it | DuckDB alone gets 3 of them one hour wrong | Python with fold=0 alone gets 3 wrong | nothing in the text says which run an order belongs to"
 }
};
