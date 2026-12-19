window.LAB = window.LAB || {};
LAB.round = {
 "meta": {
  "python": "3.13.18",
  "recorded_on": "2026-12-19",
  "ticks": 6,
  "landed": 8,
  "note": "Recorded by dagster-prefect/verify/capture_round.py. The daemon is played by round/roundlib.py with the rules of dagster/_daemon/sensor.py in Dagster 1.13.34. Nothing ran Dagster."
 },
 "files": {
  "solution": "import json\n\n\ndef tick(files, cursor):\n    # The cursor lists every name that an earlier tick asked for, as JSON text.\n    seen = set(json.loads(cursor)) if cursor else set()\n    # A name that ends in .tmp is still being written. Wait for the .json name.\n    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    # The file name is the run key: a second request for it starts no second run.\n    requests = [(f, f) for f in new]\n    return requests, json.dumps(sorted(seen | set(new)))\n",
  "starter": "def tick(files, cursor):\n    # files:   the names that the inbox lists now, in order of the names\n    # cursor:  the text that the last saved tick returned, or '' at the first tick\n    # return:  (requests, cursor)\n    #          requests  the runs to ask for, each as (file, run_key)\n    #          cursor    the text to save when the tick ends\n    raise NotImplementedError\n",
  "wrong/no_key": "import json\n\n\ndef tick(files, cursor):\n    # The cursor lists every name that an earlier tick asked for, as JSON text.\n    seen = set(json.loads(cursor)) if cursor else set()\n    # A name that ends in .tmp is still being written. Wait for the .json name.\n    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    # The cursor tracks the files, so the run needs no run key.\n    requests = [(f, None) for f in new]\n    return requests, json.dumps(sorted(seen | set(new)))\n",
  "wrong/fresh_key": "import json\nimport time\n\n\ndef tick(files, cursor):\n    # The cursor lists every name that an earlier tick asked for, as JSON text.\n    seen = set(json.loads(cursor)) if cursor else set()\n    # A name that ends in .tmp is still being written. Wait for the .json name.\n    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    # Every run key must be unique, so it holds the file name and the time.\n    requests = [(f, f + '@' + str(time.time_ns())) for f in new]\n    return requests, json.dumps(sorted(seen | set(new)))\n",
  "wrong/in_memory": "seen = set()\n\n\ndef tick(files, cursor):\n    # The names stay in a variable of the module, so the cursor stays empty.\n    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    seen.update(new)\n    # The file name is the run key: a second request for it starts no second run.\n    requests = [(f, f) for f in new]\n    return requests, ''\n",
  "wrong/ask_all": "def tick(files, cursor):\n    # No memory: ask for every finished file at every tick. The run key stops repeats.\n    new = sorted(f for f in files if f.endswith('.json'))\n    requests = [(f, f) for f in new]\n    return requests, ''\n",
  "wrong/high_water": "def tick(files, cursor):\n    # The cursor is the highest file name that an earlier tick asked for.\n    new = sorted(f for f in files if f.endswith('.json') and f > cursor)\n    # The file name is the run key: a second request for it starts no second run.\n    requests = [(f, f) for f in new]\n    return requests, (new[-1] if new else cursor)\n",
  "wrong/drops_backlog": "import json\n\n\ndef tick(files, cursor):\n    # The cursor lists every name that an earlier tick asked for, as JSON text.\n    seen = set(json.loads(cursor)) if cursor else set()\n    # A name that ends in .tmp is still being written. Wait for the .json name.\n    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    # At most 3 runs for each tick, so that a big batch does not flood the queue.\n    requests = [(f, f) for f in new[:3]]\n    return requests, json.dumps(sorted(seen | set(new)))\n",
  "wrong/takes_tmp": "import json\n\n\ndef tick(files, cursor):\n    # The cursor lists every name that an earlier tick asked for, as JSON text.\n    seen = set(json.loads(cursor)) if cursor else set()\n    # Every name in the listing is a file.\n    new = sorted(f for f in files if f not in seen)\n    # The file name is the run key: a second request for it starts no second run.\n    requests = [(f, f) for f in new]\n    return requests, json.dumps(sorted(seen | set(new)))\n",
  "wrong/cursor_is_a_set": "def tick(files, cursor):\n    # The cursor is the set of names that an earlier tick asked for.\n    seen = cursor if cursor else set()\n    # A name that ends in .tmp is still being written. Wait for the .json name.\n    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    # The file name is the run key: a second request for it starts no second run.\n    requests = [(f, f) for f in new]\n    return requests, seen | set(new)\n"
 },
 "diff": {
  "no_key": {
   "removed": [
    "    # The file name is the run key: a second request for it starts no second run.",
    "    requests = [(f, f) for f in new]"
   ],
   "added": [
    "    # The cursor tracks the files, so the run needs no run key.",
    "    requests = [(f, None) for f in new]"
   ]
  },
  "fresh_key": {
   "removed": [
    "    # The file name is the run key: a second request for it starts no second run.",
    "    requests = [(f, f) for f in new]"
   ],
   "added": [
    "import time",
    "    # Every run key must be unique, so it holds the file name and the time.",
    "    requests = [(f, f + '@' + str(time.time_ns())) for f in new]"
   ]
  },
  "in_memory": {
   "removed": [
    "import json",
    "    # The cursor lists every name that an earlier tick asked for, as JSON text.",
    "    seen = set(json.loads(cursor)) if cursor else set()",
    "    # A name that ends in .tmp is still being written. Wait for the .json name.",
    "    return requests, json.dumps(sorted(seen | set(new)))"
   ],
   "added": [
    "seen = set()",
    "    # The names stay in a variable of the module, so the cursor stays empty.",
    "    seen.update(new)",
    "    return requests, ''"
   ]
  },
  "ask_all": {
   "removed": [
    "import json",
    "",
    "",
    "    # The cursor lists every name that an earlier tick asked for, as JSON text.",
    "    seen = set(json.loads(cursor)) if cursor else set()",
    "    # A name that ends in .tmp is still being written. Wait for the .json name.",
    "    new = sorted(f for f in files if f.endswith('.json') and f not in seen)",
    "    # The file name is the run key: a second request for it starts no second run.",
    "    return requests, json.dumps(sorted(seen | set(new)))"
   ],
   "added": [
    "    # No memory: ask for every finished file at every tick. The run key stops repeats.",
    "    new = sorted(f for f in files if f.endswith('.json'))",
    "    return requests, ''"
   ]
  },
  "high_water": {
   "removed": [
    "import json",
    "",
    "",
    "    # The cursor lists every name that an earlier tick asked for, as JSON text.",
    "    seen = set(json.loads(cursor)) if cursor else set()",
    "    # A name that ends in .tmp is still being written. Wait for the .json name.",
    "    new = sorted(f for f in files if f.endswith('.json') and f not in seen)",
    "    return requests, json.dumps(sorted(seen | set(new)))"
   ],
   "added": [
    "    # The cursor is the highest file name that an earlier tick asked for.",
    "    new = sorted(f for f in files if f.endswith('.json') and f > cursor)",
    "    return requests, (new[-1] if new else cursor)"
   ]
  },
  "drops_backlog": {
   "removed": [
    "    # The file name is the run key: a second request for it starts no second run.",
    "    requests = [(f, f) for f in new]"
   ],
   "added": [
    "    # At most 3 runs for each tick, so that a big batch does not flood the queue.",
    "    requests = [(f, f) for f in new[:3]]"
   ]
  },
  "takes_tmp": {
   "removed": [
    "    # A name that ends in .tmp is still being written. Wait for the .json name.",
    "    new = sorted(f for f in files if f.endswith('.json') and f not in seen)"
   ],
   "added": [
    "    # Every name in the listing is a file.",
    "    new = sorted(f for f in files if f not in seen)"
   ]
  },
  "cursor_is_a_set": {
   "removed": [
    "import json",
    "",
    "",
    "    # The cursor lists every name that an earlier tick asked for, as JSON text.",
    "    seen = set(json.loads(cursor)) if cursor else set()",
    "    return requests, json.dumps(sorted(seen | set(new)))"
   ],
   "added": [
    "    # The cursor is the set of names that an earlier tick asked for.",
    "    seen = cursor if cursor else set()",
    "    return requests, seen | set(new)"
   ]
  }
 },
 "script": [
  {
   "tick": 1,
   "files": [
    "orders_2026-03-01.json",
    "orders_2026-03-02.json"
   ],
   "what": "Files 01 and 02 land."
  },
  {
   "tick": 2,
   "files": [
    "orders_2026-03-01.json",
    "orders_2026-03-02.json"
   ],
   "what": "Nothing new."
  },
  {
   "tick": 3,
   "files": [
    "orders_2026-03-01.json",
    "orders_2026-03-02.json",
    "orders_2026-03-04.json"
   ],
   "what": "File 04 lands before file 03."
  },
  {
   "tick": 4,
   "files": [
    "orders_2026-03-01.json",
    "orders_2026-03-02.json",
    "orders_2026-03-03.json",
    "orders_2026-03-04.json",
    "orders_2026-03-05.json.tmp"
   ],
   "what": "File 03 lands late. File 05 is still being written, under the name that ends in .tmp."
  },
  {
   "tick": 5,
   "files": [
    "orders_2026-03-01.json",
    "orders_2026-03-02.json",
    "orders_2026-03-03.json",
    "orders_2026-03-04.json",
    "orders_2026-03-05.json",
    "orders_2026-03-06.json",
    "orders_2026-03-07.json",
    "orders_2026-03-08.json"
   ],
   "what": "File 05 is finished, and files 06, 07 and 08 land at once."
  },
  {
   "tick": 6,
   "files": [
    "orders_2026-03-01.json",
    "orders_2026-03-02.json",
    "orders_2026-03-03.json",
    "orders_2026-03-04.json",
    "orders_2026-03-05.json",
    "orders_2026-03-06.json",
    "orders_2026-03-07.json",
    "orders_2026-03-08.json"
   ],
   "what": "Nothing new."
  }
 ],
 "landed": [
  "orders_2026-03-01.json",
  "orders_2026-03-02.json",
  "orders_2026-03-03.json",
  "orders_2026-03-04.json",
  "orders_2026-03-05.json",
  "orders_2026-03-06.json",
  "orders_2026-03-07.json",
  "orders_2026-03-08.json"
 ],
 "traces": {
  "solution/clean": {
   "crash_at": null,
   "where": null,
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-03.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-03.json",
     "orders_2026-03-03.json",
     4
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ],
    [
     "orders_2026-03-08.json",
     "orders_2026-03-08.json",
     5
    ]
   ],
   "again": [],
   "skipped": 0
  },
  "solution/between1": {
   "crash_at": 1,
   "where": "between",
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-03.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-03.json",
     "orders_2026-03-03.json",
     4
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ],
    [
     "orders_2026-03-08.json",
     "orders_2026-03-08.json",
     5
    ]
   ],
   "again": [],
   "skipped": 2
  },
  "no_key/between1": {
   "crash_at": 1,
   "where": "between",
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-03.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     null,
     1
    ],
    [
     "orders_2026-03-02.json",
     null,
     1
    ],
    [
     "orders_2026-03-01.json",
     null,
     1
    ],
    [
     "orders_2026-03-02.json",
     null,
     1
    ],
    [
     "orders_2026-03-04.json",
     null,
     3
    ],
    [
     "orders_2026-03-03.json",
     null,
     4
    ],
    [
     "orders_2026-03-05.json",
     null,
     5
    ],
    [
     "orders_2026-03-06.json",
     null,
     5
    ],
    [
     "orders_2026-03-07.json",
     null,
     5
    ],
    [
     "orders_2026-03-08.json",
     null,
     5
    ]
   ],
   "again": [],
   "skipped": 0
  },
  "in_memory/during2": {
   "crash_at": 2,
   "where": "during",
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": ""
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": ""
    },
    {
     "tick": 2,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": ""
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": ""
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-03.json"
     ],
     "cursor": ""
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": ""
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": ""
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-03.json",
     "orders_2026-03-03.json",
     4
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ],
    [
     "orders_2026-03-08.json",
     "orders_2026-03-08.json",
     5
    ]
   ],
   "again": [
    [
     2,
     "orders_2026-03-01.json"
    ],
    [
     2,
     "orders_2026-03-02.json"
    ]
   ],
   "skipped": 2
  },
  "high_water/clean": {
   "crash_at": null,
   "where": null,
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "orders_2026-03-02.json"
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": "orders_2026-03-02.json"
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": "orders_2026-03-04.json"
    },
    {
     "tick": 4,
     "asked": [],
     "cursor": "orders_2026-03-04.json"
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": "orders_2026-03-08.json"
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": "orders_2026-03-08.json"
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ],
    [
     "orders_2026-03-08.json",
     "orders_2026-03-08.json",
     5
    ]
   ],
   "again": [],
   "skipped": 0
  },
  "drops_backlog/clean": {
   "crash_at": null,
   "where": null,
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-03.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-03.json",
     "orders_2026-03-03.json",
     4
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ]
   ],
   "again": [],
   "skipped": 0
  },
  "takes_tmp/clean": {
   "crash_at": null,
   "where": null,
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 2,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\"]"
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-04.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-04.json\"]"
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-03.json",
      "orders_2026-03-05.json.tmp"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json.tmp\"]"
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-05.json.tmp\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    },
    {
     "tick": 6,
     "asked": [],
     "cursor": "[\"orders_2026-03-01.json\", \"orders_2026-03-02.json\", \"orders_2026-03-03.json\", \"orders_2026-03-04.json\", \"orders_2026-03-05.json\", \"orders_2026-03-05.json.tmp\", \"orders_2026-03-06.json\", \"orders_2026-03-07.json\", \"orders_2026-03-08.json\"]"
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-03.json",
     "orders_2026-03-03.json",
     4
    ],
    [
     "orders_2026-03-05.json.tmp",
     "orders_2026-03-05.json.tmp",
     4
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ],
    [
     "orders_2026-03-08.json",
     "orders_2026-03-08.json",
     5
    ]
   ],
   "again": [],
   "skipped": 0
  },
  "ask_all/clean": {
   "crash_at": null,
   "where": null,
   "trace": [
    {
     "tick": 1,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": ""
    },
    {
     "tick": 2,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json"
     ],
     "cursor": ""
    },
    {
     "tick": 3,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json",
      "orders_2026-03-04.json"
     ],
     "cursor": ""
    },
    {
     "tick": 4,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json",
      "orders_2026-03-03.json",
      "orders_2026-03-04.json"
     ],
     "cursor": ""
    },
    {
     "tick": 5,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json",
      "orders_2026-03-03.json",
      "orders_2026-03-04.json",
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": ""
    },
    {
     "tick": 6,
     "asked": [
      "orders_2026-03-01.json",
      "orders_2026-03-02.json",
      "orders_2026-03-03.json",
      "orders_2026-03-04.json",
      "orders_2026-03-05.json",
      "orders_2026-03-06.json",
      "orders_2026-03-07.json",
      "orders_2026-03-08.json"
     ],
     "cursor": ""
    }
   ],
   "runs": [
    [
     "orders_2026-03-01.json",
     "orders_2026-03-01.json",
     1
    ],
    [
     "orders_2026-03-02.json",
     "orders_2026-03-02.json",
     1
    ],
    [
     "orders_2026-03-04.json",
     "orders_2026-03-04.json",
     3
    ],
    [
     "orders_2026-03-03.json",
     "orders_2026-03-03.json",
     4
    ],
    [
     "orders_2026-03-05.json",
     "orders_2026-03-05.json",
     5
    ],
    [
     "orders_2026-03-06.json",
     "orders_2026-03-06.json",
     5
    ],
    [
     "orders_2026-03-07.json",
     "orders_2026-03-07.json",
     5
    ],
    [
     "orders_2026-03-08.json",
     "orders_2026-03-08.json",
     5
    ]
   ],
   "again": [
    [
     2,
     "orders_2026-03-01.json"
    ],
    [
     2,
     "orders_2026-03-02.json"
    ],
    [
     3,
     "orders_2026-03-01.json"
    ],
    [
     3,
     "orders_2026-03-02.json"
    ],
    [
     4,
     "orders_2026-03-01.json"
    ],
    [
     4,
     "orders_2026-03-02.json"
    ],
    [
     4,
     "orders_2026-03-04.json"
    ],
    [
     5,
     "orders_2026-03-01.json"
    ],
    [
     5,
     "orders_2026-03-02.json"
    ],
    [
     5,
     "orders_2026-03-03.json"
    ],
    [
     5,
     "orders_2026-03-04.json"
    ],
    [
     6,
     "orders_2026-03-01.json"
    ],
    [
     6,
     "orders_2026-03-02.json"
    ],
    [
     6,
     "orders_2026-03-03.json"
    ],
    [
     6,
     "orders_2026-03-04.json"
    ],
    [
     6,
     "orders_2026-03-05.json"
    ],
    [
     6,
     "orders_2026-03-06.json"
    ],
    [
     6,
     "orders_2026-03-07.json"
    ],
    [
     6,
     "orders_2026-03-08.json"
    ]
   ],
   "skipped": 19
  }
 },
 "checks": {
  "solution": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": true,
    "runs": 6,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": true,
    "runs": 6,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "asked": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "no_key": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": true,
    "runs": 6,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 4,
    "counts": {
     "lost": 0,
     "twice": 4,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "file orders_2026-03-01.json got 2 runs, and so did one other file"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "asked": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "fresh_key": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": true,
    "runs": 6,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 4,
    "counts": {
     "lost": 0,
     "twice": 4,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "file orders_2026-03-01.json got 2 runs, and so did one other file"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "asked": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "in_memory": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": null,
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": false,
    "runs": 6,
    "wrong": 5,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 5,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 2,
     "where": "during",
     "said": "tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for already, and for one other file"
    },
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 5,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 5,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 2,
     "where": "between",
     "said": "tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for already, and for one other file"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "asked": 8
    },
    "first": null,
    "said": "Started again with the last listing and the saved cursor, it asked for 8 files that already have a run."
   }
  ],
  "ask_all": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 1,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "where": null,
     "said": "tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for already, and for 7 other files"
    },
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 6,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "during",
     "said": "tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for already, and for 7 other files"
    },
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 6,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for already, and for 7 other files"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "asked": 8
    },
    "first": null,
    "said": "Started again with the last listing and the saved cursor, it asked for 8 files that already have a run."
   }
  ],
  "high_water": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "lost": 1,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "where": null,
     "said": "file orders_2026-03-03.json never got a run"
    },
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 6,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "during",
     "said": "file orders_2026-03-03.json never got a run"
    },
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 6,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "file orders_2026-03-03.json never got a run"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "asked": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "drops_backlog": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "lost": 1,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "where": null,
     "said": "file orders_2026-03-08.json never got a run"
    },
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 6,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "during",
     "said": "file orders_2026-03-08.json never got a run"
    },
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 6,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "file orders_2026-03-08.json never got a run"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "asked": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "takes_tmp": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 1,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "where": null,
     "said": "file orders_2026-03-05.json.tmp got a run, but the file was still being written"
    },
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 6,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "during",
     "said": "file orders_2026-03-05.json.tmp got a run, but the file was still being written"
    },
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 6,
     "again": 0,
     "cursor": 0,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "file orders_2026-03-05.json.tmp got a run, but the file was still being written"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": true,
    "runs": 1,
    "wrong": 0,
    "counts": {
     "asked": 0
    },
    "first": null,
    "said": ""
   }
  ],
  "cursor_is_a_set": [
   {
    "check": "clean",
    "title": "no crash",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 1,
     "error": 0
    },
    "first": {
     "crash_at": null,
     "where": null,
     "said": "the cursor that tick 1 returned is a set, and a cursor must be text"
    },
    "said": ""
   },
   {
    "check": "during",
    "title": "crash while a tick runs",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 6,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "during",
     "said": "the cursor that tick 1 returned is a set, and a cursor must be text"
    },
    "said": ""
   },
   {
    "check": "between",
    "title": "crash after the runs start, before the cursor is saved",
    "ok": false,
    "runs": 6,
    "wrong": 6,
    "counts": {
     "lost": 0,
     "twice": 0,
     "strange": 0,
     "again": 0,
     "cursor": 6,
     "error": 0
    },
    "first": {
     "crash_at": 1,
     "where": "between",
     "said": "the cursor that tick 1 returned is a set, and a cursor must be text"
    },
    "said": ""
   },
   {
    "check": "restart",
    "title": "started again after the last tick",
    "ok": false,
    "runs": 1,
    "wrong": 1,
    "counts": {
     "asked": null
    },
    "first": null,
    "said": "Not tried, because the six ticks did not finish."
   }
  ]
 },
 "cli": {
  "solution": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nPASS no crash (1 run)\nPASS crash while a tick runs (6 runs)\nPASS crash after the runs start, before the cursor is saved (6 runs)\nPASS started again after the last tick\n4 of 4 checks right\nexit code 0",
  "no_key": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nPASS no crash (1 run)\nPASS crash while a tick runs (6 runs)\nFAIL crash after the runs start, before the cursor is saved (6 runs, 4 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     File orders_2026-03-01.json got 2 runs, and so did one other file.\nPASS started again after the last tick\n3 of 4 checks right\nexit code 1",
  "fresh_key": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nPASS no crash (1 run)\nPASS crash while a tick runs (6 runs)\nFAIL crash after the runs start, before the cursor is saved (6 runs, 4 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     File orders_2026-03-01.json got 2 runs, and so did one other file.\nPASS started again after the last tick\n3 of 4 checks right\nexit code 1",
  "in_memory": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nPASS no crash (1 run)\nFAIL crash while a tick runs (6 runs, 5 wrong)\n     The first wrong run is a crash while tick 2 ran:\n     Tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for\n     already, and for one other file.\nFAIL crash after the runs start, before the cursor is saved (6 runs, 5 wrong)\n     The first wrong run is a crash after the runs of tick 2 started:\n     Tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for\n     already, and for one other file.\nFAIL started again after the last tick\n     Started again with the last listing and the saved cursor, it asked for 8 files that\n     already have a run.\n1 of 4 checks right\nexit code 1",
  "ask_all": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nFAIL no crash (1 run, 1 wrong)\n     The first wrong run has no crash at all:\n     Tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for\n     already, and for 7 other files.\nFAIL crash while a tick runs (6 runs, 6 wrong)\n     The first wrong run is a crash while tick 1 ran:\n     Tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for\n     already, and for 7 other files.\nFAIL crash after the runs start, before the cursor is saved (6 runs, 6 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     Tick 2 asked again for orders_2026-03-01.json, which a saved tick had asked for\n     already, and for 7 other files.\nFAIL started again after the last tick\n     Started again with the last listing and the saved cursor, it asked for 8 files that\n     already have a run.\n0 of 4 checks right\nexit code 1",
  "high_water": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nFAIL no crash (1 run, 1 wrong)\n     The first wrong run has no crash at all:\n     File orders_2026-03-03.json never got a run.\nFAIL crash while a tick runs (6 runs, 6 wrong)\n     The first wrong run is a crash while tick 1 ran:\n     File orders_2026-03-03.json never got a run.\nFAIL crash after the runs start, before the cursor is saved (6 runs, 6 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     File orders_2026-03-03.json never got a run.\nPASS started again after the last tick\n1 of 4 checks right\nexit code 1",
  "drops_backlog": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nFAIL no crash (1 run, 1 wrong)\n     The first wrong run has no crash at all:\n     File orders_2026-03-08.json never got a run.\nFAIL crash while a tick runs (6 runs, 6 wrong)\n     The first wrong run is a crash while tick 1 ran:\n     File orders_2026-03-08.json never got a run.\nFAIL crash after the runs start, before the cursor is saved (6 runs, 6 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     File orders_2026-03-08.json never got a run.\nPASS started again after the last tick\n1 of 4 checks right\nexit code 1",
  "takes_tmp": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nFAIL no crash (1 run, 1 wrong)\n     The first wrong run has no crash at all:\n     File orders_2026-03-05.json.tmp got a run, but the file was still being written.\nFAIL crash while a tick runs (6 runs, 6 wrong)\n     The first wrong run is a crash while tick 1 ran:\n     File orders_2026-03-05.json.tmp got a run, but the file was still being written.\nFAIL crash after the runs start, before the cursor is saved (6 runs, 6 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     File orders_2026-03-05.json.tmp got a run, but the file was still being written.\nPASS started again after the last tick\n1 of 4 checks right\nexit code 1",
  "cursor_is_a_set": "python dagster-prefect/verify/check_round.py my_sensor.py\n6 ticks of the inbox, 8 files land (file 03 late, file 05 as .tmp first)\nFAIL no crash (1 run, 1 wrong)\n     The first wrong run has no crash at all:\n     The cursor that tick 1 returned is a set, and a cursor must be text.\nFAIL crash while a tick runs (6 runs, 6 wrong)\n     The first wrong run is a crash while tick 1 ran:\n     The cursor that tick 1 returned is a set, and a cursor must be text.\nFAIL crash after the runs start, before the cursor is saved (6 runs, 6 wrong)\n     The first wrong run is a crash after the runs of tick 1 started:\n     The cursor that tick 1 returned is a set, and a cursor must be text.\nFAIL started again after the last tick\n     Not tried, because the six ticks did not finish.\n0 of 4 checks right\nexit code 1"
 },
 "order": [
  "solution",
  "no_key",
  "fresh_key",
  "in_memory",
  "ask_all",
  "high_water",
  "drops_backlog",
  "takes_tmp",
  "cursor_is_a_set"
 ]
};
