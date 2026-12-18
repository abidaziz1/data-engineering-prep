window.LAB = window.LAB || {};
LAB.round = {
 "meta": {
  "python": "3.13.18",
  "sqlite": "3.53.1",
  "recorded_on": "2026-12-18",
  "crash_points": "before every db.execute and every broker.commit",
  "note": "Recorded by system-design/verify/capture_round.py. The database is SQLite in memory and the broker is one number. Nothing ran Kafka or a warehouse."
 },
 "files": {
  "solution": "def consume(log, db, broker):\n    # The table has no key: say that one order id is one row.\n    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Write first. A repeat writes the same row to the same key.\n        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)\n        # Commit after the write, and commit the next offset to read.\n        broker.commit(offset + 1)\n",
  "starter": "def consume(log, db, broker):\n    # log[offset] is (order_id, amount). len(log) is the number of messages.\n    # db.execute(sql, params) runs one statement at once.\n    #   sink(order_id, amount) is the table to fill. It has no key.\n    #   progress(next_offset) is a table with one row: 0.\n    # broker.committed is the offset that the broker remembers, 0 at first.\n    # broker.commit(next_offset) changes it.\n    raise NotImplementedError\n",
  "wrong/commit_first": "def consume(log, db, broker):\n    # The table has no key: say that one order id is one row.\n    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Commit first, then write.\n        broker.commit(offset + 1)\n        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)\n",
  "wrong/write_first": "def consume(log, db, broker):\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Write first, then commit the next offset to read.\n        db.execute(\"INSERT INTO sink VALUES (?, ?)\", row)\n        broker.commit(offset + 1)\n",
  "wrong/or_replace": "def consume(log, db, broker):\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Write first. A repeat replaces the row.\n        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)\n        # Commit after the write, and commit the next offset to read.\n        broker.commit(offset + 1)\n",
  "wrong/key_plain_insert": "def consume(log, db, broker):\n    # The table has no key: say that one order id is one row.\n    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Write first, then commit the next offset to read.\n        db.execute(\"INSERT INTO sink VALUES (?, ?)\", row)\n        broker.commit(offset + 1)\n",
  "wrong/one_transaction": "def consume(log, db, broker):\n    # The offset lives in the database, so one transaction holds both steps.\n    start = db.execute(\"SELECT next_offset FROM progress\").fetchone()[0]\n    for offset in range(start, len(log)):\n        row = log[offset]\n        db.execute(\"BEGIN\")\n        db.execute(\"INSERT INTO sink VALUES (?, ?)\", row)\n        db.execute(\"UPDATE progress SET next_offset = ?\", [offset + 1])\n        db.execute(\"COMMIT\")\n",
  "wrong/off_by_one": "def consume(log, db, broker):\n    # The table has no key: say that one order id is one row.\n    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Write first. A repeat writes the same row to the same key.\n        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)\n        # Commit after the write.\n        broker.commit(offset)\n",
  "wrong/no_commit": "def consume(log, db, broker):\n    # The table has no key: say that one order id is one row.\n    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")\n    for offset in range(broker.committed, len(log)):\n        row = log[offset]\n        # Write first. A repeat writes the same row to the same key.\n        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)\n"
 },
 "diff": {
  "commit_first": {
   "removed": [
    "        # Write first. A repeat writes the same row to the same key.",
    "        # Commit after the write, and commit the next offset to read.",
    "        broker.commit(offset + 1)"
   ],
   "added": [
    "        # Commit first, then write.",
    "        broker.commit(offset + 1)"
   ]
  },
  "write_first": {
   "removed": [
    "    # The table has no key: say that one order id is one row.",
    "    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")",
    "        # Write first. A repeat writes the same row to the same key.",
    "        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)",
    "        # Commit after the write, and commit the next offset to read."
   ],
   "added": [
    "        # Write first, then commit the next offset to read.",
    "        db.execute(\"INSERT INTO sink VALUES (?, ?)\", row)"
   ]
  },
  "or_replace": {
   "removed": [
    "    # The table has no key: say that one order id is one row.",
    "    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")",
    "        # Write first. A repeat writes the same row to the same key."
   ],
   "added": [
    "        # Write first. A repeat replaces the row."
   ]
  },
  "key_plain_insert": {
   "removed": [
    "        # Write first. A repeat writes the same row to the same key.",
    "        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)",
    "        # Commit after the write, and commit the next offset to read."
   ],
   "added": [
    "        # Write first, then commit the next offset to read.",
    "        db.execute(\"INSERT INTO sink VALUES (?, ?)\", row)"
   ]
  },
  "one_transaction": {
   "removed": [
    "    # The table has no key: say that one order id is one row.",
    "    db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")",
    "    for offset in range(broker.committed, len(log)):",
    "        # Write first. A repeat writes the same row to the same key.",
    "        db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\", row)",
    "        # Commit after the write, and commit the next offset to read.",
    "        broker.commit(offset + 1)"
   ],
   "added": [
    "    # The offset lives in the database, so one transaction holds both steps.",
    "    start = db.execute(\"SELECT next_offset FROM progress\").fetchone()[0]",
    "    for offset in range(start, len(log)):",
    "        db.execute(\"BEGIN\")",
    "        db.execute(\"INSERT INTO sink VALUES (?, ?)\", row)",
    "        db.execute(\"UPDATE progress SET next_offset = ?\", [offset + 1])",
    "        db.execute(\"COMMIT\")"
   ]
  },
  "off_by_one": {
   "removed": [
    "        # Commit after the write, and commit the next offset to read.",
    "        broker.commit(offset + 1)"
   ],
   "added": [
    "        # Commit after the write.",
    "        broker.commit(offset)"
   ]
  },
  "no_commit": {
   "removed": [
    "        # Commit after the write, and commit the next offset to read.",
    "        broker.commit(offset + 1)"
   ],
   "added": []
  }
 },
 "logs": [
  {
   "id": "clean",
   "title": "clean log",
   "rows": [
    [
     1001,
     450
    ],
    [
     1002,
     525
    ],
    [
     1003,
     300
    ],
    [
     1004,
     375
    ],
    [
     1005,
     600
    ],
    [
     1006,
     250
    ]
   ],
   "what": "Six orders, each once"
  },
  {
   "id": "retry",
   "title": "log with a producer retry",
   "rows": [
    [
     1001,
     450
    ],
    [
     1002,
     525
    ],
    [
     1003,
     300
    ],
    [
     1003,
     300
    ],
    [
     1004,
     375
    ],
    [
     1005,
     600
    ],
    [
     1006,
     250
    ]
   ],
   "what": "Seven messages: the producer sent order 1003 twice"
  }
 ],
 "calls": {
  "clean": [
   "db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(1)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(2)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(3)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(4)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(5)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(6)"
  ],
  "retry": [
   "db.execute(\"CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)\")",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(1)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(2)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(3)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(4)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(5)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(6)",
   "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
   "broker.commit(7)"
  ]
 },
 "checks": {
  "solution": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": true,
    "runs": 14,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": true,
    "runs": 16,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": true,
    "runs": 2,
    "wrong": 0,
    "counts": {
     "clean": 0,
     "retry": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "commit_first": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": false,
    "runs": 14,
    "wrong": 6,
    "counts": {
     "missing": 6,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": 3,
     "call": "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
     "said": "order 1001 is missing from the sink"
    },
    "said": "A crash before call 3, db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\"): order 1001 is missing from the sink."
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": false,
    "runs": 16,
    "wrong": 5,
    "counts": {
     "missing": 5,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": 3,
     "call": "db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\")",
     "said": "order 1001 is missing from the sink"
    },
    "said": "A crash before call 3, db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\"): order 1001 is missing from the sink."
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": true,
    "runs": 2,
    "wrong": 0,
    "counts": {
     "clean": 0,
     "retry": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "write_first": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": false,
    "runs": 13,
    "wrong": 6,
    "counts": {
     "missing": 0,
     "repeated": 6,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": 2,
     "call": "broker.commit(1)",
     "said": "order 1001 is in the sink 2 times"
    },
    "said": "A crash before call 2, broker.commit(1): order 1001 is in the sink 2 times."
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": false,
    "runs": 15,
    "wrong": 15,
    "counts": {
     "missing": 0,
     "repeated": 15,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "call": "a call that this run never made",
     "said": "order 1003 is in the sink 2 times"
    },
    "said": "With no crash at all, order 1003 is in the sink 2 times."
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": true,
    "runs": 2,
    "wrong": 0,
    "counts": {
     "clean": 0,
     "retry": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "or_replace": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": false,
    "runs": 13,
    "wrong": 6,
    "counts": {
     "missing": 0,
     "repeated": 6,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": 2,
     "call": "broker.commit(1)",
     "said": "order 1001 is in the sink 2 times"
    },
    "said": "A crash before call 2, broker.commit(1): order 1001 is in the sink 2 times."
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": false,
    "runs": 15,
    "wrong": 15,
    "counts": {
     "missing": 0,
     "repeated": 15,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "call": "a call that this run never made",
     "said": "order 1003 is in the sink 2 times"
    },
    "said": "With no crash at all, order 1003 is in the sink 2 times."
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": true,
    "runs": 2,
    "wrong": 0,
    "counts": {
     "clean": 0,
     "retry": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "key_plain_insert": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": false,
    "runs": 14,
    "wrong": 6,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 6
    },
    "first": {
     "crash_at": 3,
     "call": "broker.commit(1)",
     "said": "it stopped with an error after the restart: sqlite3.IntegrityError: UNIQUE constraint failed: sink.order_id"
    },
    "said": "A crash before call 3, broker.commit(1): it stopped with an error after the restart: sqlite3.IntegrityError: UNIQUE constraint failed: sink.order_id."
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": false,
    "runs": 9,
    "wrong": 9,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 9
    },
    "first": {
     "crash_at": null,
     "call": "a call that this run never made",
     "said": "it stopped with an error in the first start: sqlite3.IntegrityError: UNIQUE constraint failed: sink.order_id"
    },
    "said": "With no crash at all, it stopped with an error in the first start: sqlite3.IntegrityError: UNIQUE constraint failed: sink.order_id."
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": false,
    "runs": 2,
    "wrong": 1,
    "counts": {
     "clean": 0,
     "retry": null
    },
    "first": null,
    "said": "Not tried after the log with a producer retry, because the run without a crash did not finish."
   }
  ],
  "one_transaction": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": true,
    "runs": 26,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": false,
    "runs": 30,
    "wrong": 30,
    "counts": {
     "missing": 0,
     "repeated": 30,
     "strange": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "call": "a call that this run never made",
     "said": "order 1003 is in the sink 2 times"
    },
    "said": "With no crash at all, order 1003 is in the sink 2 times."
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": true,
    "runs": 2,
    "wrong": 0,
    "counts": {
     "clean": 0,
     "retry": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "off_by_one": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": true,
    "runs": 14,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": true,
    "runs": 16,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": false,
    "runs": 2,
    "wrong": 2,
    "counts": {
     "clean": 1,
     "retry": 1
    },
    "first": null,
    "said": "After both logs, it read 1 message. A consumer that has finished reads nothing."
   }
  ],
  "no_commit": [
   {
    "check": "clean",
    "title": "clean log",
    "ok": true,
    "runs": 8,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "retry",
    "title": "log with a producer retry",
    "ok": true,
    "runs": 9,
    "wrong": 0,
    "counts": {
     "missing": 0,
     "repeated": 0,
     "strange": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after it finished",
    "ok": false,
    "runs": 2,
    "wrong": 2,
    "counts": {
     "clean": 6,
     "retry": 7
    },
    "first": null,
    "said": "After the clean log, it read 6 messages. After the log with a producer retry, it read 7 messages. A consumer that has finished reads nothing."
   }
  ]
 },
 "cli": {
  "solution": "python system-design/verify/check_round.py my_consumer.py\nPASS clean log (14 runs)\nPASS log with a producer retry (16 runs)\nPASS started again after it finished\n3 of 3 checks right\nexit code 0",
  "commit_first": "python system-design/verify/check_round.py my_consumer.py\nFAIL clean log (14 runs, 6 wrong)\n     The first wrong run is a crash before call 3,\n     db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\"):\n     Order 1001 is missing from the sink.\nFAIL log with a producer retry (16 runs, 5 wrong)\n     The first wrong run is a crash before call 3,\n     db.execute(\"INSERT OR REPLACE INTO sink VALUES (?, ?)\"):\n     Order 1001 is missing from the sink.\nPASS started again after it finished\n1 of 3 checks right\nexit code 1",
  "write_first": "python system-design/verify/check_round.py my_consumer.py\nFAIL clean log (13 runs, 6 wrong)\n     The first wrong run is a crash before call 2, broker.commit(1):\n     Order 1001 is in the sink 2 times.\nFAIL log with a producer retry (15 runs, 15 wrong)\n     The first wrong run has no crash at all:\n     Order 1003 is in the sink 2 times.\nPASS started again after it finished\n1 of 3 checks right\nexit code 1",
  "or_replace": "python system-design/verify/check_round.py my_consumer.py\nFAIL clean log (13 runs, 6 wrong)\n     The first wrong run is a crash before call 2, broker.commit(1):\n     Order 1001 is in the sink 2 times.\nFAIL log with a producer retry (15 runs, 15 wrong)\n     The first wrong run has no crash at all:\n     Order 1003 is in the sink 2 times.\nPASS started again after it finished\n1 of 3 checks right\nexit code 1",
  "key_plain_insert": "python system-design/verify/check_round.py my_consumer.py\nFAIL clean log (14 runs, 6 wrong)\n     The first wrong run is a crash before call 3, broker.commit(1):\n     It stopped with an error after the restart: sqlite3.IntegrityError: UNIQUE\n     constraint failed: sink.order_id.\nFAIL log with a producer retry (9 runs, 9 wrong)\n     The first wrong run has no crash at all:\n     It stopped with an error in the first start: sqlite3.IntegrityError: UNIQUE\n     constraint failed: sink.order_id.\nFAIL started again after it finished\n     Not tried after the log with a producer retry, because the run without a crash did\n     not finish.\n0 of 3 checks right\nexit code 1",
  "one_transaction": "python system-design/verify/check_round.py my_consumer.py\nPASS clean log (26 runs)\nFAIL log with a producer retry (30 runs, 30 wrong)\n     The first wrong run has no crash at all:\n     Order 1003 is in the sink 2 times.\nPASS started again after it finished\n2 of 3 checks right\nexit code 1",
  "off_by_one": "python system-design/verify/check_round.py my_consumer.py\nPASS clean log (14 runs)\nPASS log with a producer retry (16 runs)\nFAIL started again after it finished\n     After both logs, it read 1 message. A consumer that has finished reads nothing.\n2 of 3 checks right\nexit code 1",
  "no_commit": "python system-design/verify/check_round.py my_consumer.py\nPASS clean log (8 runs)\nPASS log with a producer retry (9 runs)\nFAIL started again after it finished\n     After the clean log, it read 6 messages. After the log with a producer retry, it\n     read 7 messages. A consumer that has finished reads nothing.\n2 of 3 checks right\nexit code 1"
 },
 "order": [
  "solution",
  "commit_first",
  "write_first",
  "or_replace",
  "key_plain_insert",
  "one_transaction",
  "off_by_one",
  "no_commit"
 ]
};
