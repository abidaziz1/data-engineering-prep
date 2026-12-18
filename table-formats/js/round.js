window.LAB = window.LAB || {};
LAB.round = {
 "meta": {
  "deltalake": "1.7.0",
  "logs_made_on": "2026-12-18",
  "python": "3.13.18",
  "recorded_on": "2026-12-18",
  "listings": [
   "ascending",
   "descending"
  ],
  "keys": [
   "version",
   "files",
   "rows",
   "columns"
  ],
  "note": "Recorded by table-formats/verify/capture_round.py. The nine logs are real logs that delta-rs wrote. Nothing ran Spark, Iceberg or a catalog, and the folders hold no data file."
 },
 "files": {
  "solution": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    live[action['add']['path']] = action['add']\n                elif 'remove' in action:\n                    live.pop(action['remove']['path'], None)\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "starter": "import json\nimport os\nimport re\n\n\ndef read_log(log_dir, version=None):\n    # Return {'version': ..., 'files': [...], 'rows': ..., 'columns': [...]}\n    # for the table at that version. None means the newest version.\n    raise NotImplementedError\n",
  "wrong/adds_only": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    live[action['add']['path']] = action['add']\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "wrong/set_difference": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    added, removed, columns = {}, set(), None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    added[action['add']['path']] = action['add']\n                elif 'remove' in action:\n                    removed.add(action['remove']['path'])\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    live = {p: a for p, a in added.items() if p not in removed}\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "wrong/skips_nodata": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action and action['add']['dataChange']:\n                    live[action['add']['path']] = action['add']\n                elif 'remove' in action and action['remove']['dataChange']:\n                    live.pop(action['remove']['path'], None)\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "wrong/first_schema": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    live[action['add']['path']] = action['add']\n                elif 'remove' in action:\n                    live.pop(action['remove']['path'], None)\n                elif 'metaData' in action and columns is None:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "wrong/no_sort": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = [(int(n[:20]), n) for n in names]\n    if version is None:\n        version = max(number for number, name in commits)\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            continue\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    live[action['add']['path']] = action['add']\n                elif 'remove' in action:\n                    live.pop(action['remove']['path'], None)\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "wrong/reads_every_file": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if n[0].isdigit()]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    live[action['add']['path']] = action['add']\n                elif 'remove' in action:\n                    live.pop(action['remove']['path'], None)\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n",
  "wrong/stats_as_object": "import json\nimport os\nimport re\n\nCOMMIT = re.compile(r'\\d{20}\\.json')\n\n\ndef read_log(log_dir, version=None):\n    # A commit is a file named <version in 20 digits>.json. A checkpoint and\n    # _last_checkpoint sit in the same folder and are not commits.\n    # A folder has no order, so sort by the version.\n    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]\n    commits = sorted((int(n[:20]), n) for n in names)\n    if version is None:\n        version = commits[-1][0]\n\n    live, columns = {}, None\n    for number, name in commits:\n        if number > version:\n            break\n        with open(os.path.join(log_dir, name)) as f:\n            for line in f.read().splitlines():\n                action = json.loads(line)\n                if 'add' in action:\n                    live[action['add']['path']] = action['add']\n                elif 'remove' in action:\n                    live.pop(action['remove']['path'], None)\n                elif 'metaData' in action:\n                    schema = json.loads(action['metaData']['schemaString'])\n                    columns = [field['name'] for field in schema['fields']]\n\n    # The statistics are a text inside the add action: parse it first.\n    rows = sum(a['stats']['numRecords'] for a in live.values())\n    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n"
 },
 "diff": {
  "adds_only": {
   "removed": [
    "                elif 'remove' in action:",
    "                    live.pop(action['remove']['path'], None)"
   ],
   "added": []
  },
  "set_difference": {
   "removed": [
    "    live, columns = {}, None",
    "                    live[action['add']['path']] = action['add']",
    "                    live.pop(action['remove']['path'], None)"
   ],
   "added": [
    "    added, removed, columns = {}, set(), None",
    "                    added[action['add']['path']] = action['add']",
    "                    removed.add(action['remove']['path'])",
    "    live = {p: a for p, a in added.items() if p not in removed}"
   ]
  },
  "skips_nodata": {
   "removed": [
    "                if 'add' in action:",
    "                elif 'remove' in action:"
   ],
   "added": [
    "                if 'add' in action and action['add']['dataChange']:",
    "                elif 'remove' in action and action['remove']['dataChange']:"
   ]
  },
  "first_schema": {
   "removed": [
    "                elif 'metaData' in action:"
   ],
   "added": [
    "                elif 'metaData' in action and columns is None:"
   ]
  },
  "no_sort": {
   "removed": [
    "    commits = sorted((int(n[:20]), n) for n in names)",
    "        version = commits[-1][0]",
    "            break"
   ],
   "added": [
    "    commits = [(int(n[:20]), n) for n in names]",
    "        version = max(number for number, name in commits)",
    "            continue"
   ]
  },
  "reads_every_file": {
   "removed": [
    "    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]"
   ],
   "added": [
    "    names = [n for n in os.listdir(log_dir) if n[0].isdigit()]"
   ]
  },
  "stats_as_object": {
   "removed": [
    "    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())"
   ],
   "added": [
    "    rows = sum(a['stats']['numRecords'] for a in live.values())"
   ]
  }
 },
 "scenarios": [
  {
   "id": "append",
   "title": "Three loads",
   "what": "Three appends, one file each. Nothing is removed",
   "asks": [
    null,
    1
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE"
   ],
   "folder": {
    "commits": 3,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 2,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 1,
     "version": 1,
     "files": 2,
     "rows": 100,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "delete",
   "title": "A delete",
   "what": "A delete of one order rewrites its file: a remove and an add in the same commit",
   "asks": [
    null,
    2
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "DELETE"
   ],
   "folder": {
    "commits": 4,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 3,
     "files": 3,
     "rows": 149,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 2,
     "version": 2,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "overwrite",
   "title": "An overwrite",
   "what": "A new day replaces the table: every file is removed and one is added",
   "asks": [
    null,
    2,
    0
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "WRITE"
   ],
   "folder": {
    "commits": 4,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 3,
     "files": 1,
     "rows": 50,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 2,
     "version": 2,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 0,
     "version": 0,
     "files": 1,
     "rows": 50,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "restore",
   "title": "A restore",
   "what": "A restore brings back the file that a delete removed, so one path is removed and added again",
   "asks": [
    null,
    3,
    2
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "DELETE",
    "RESTORE"
   ],
   "folder": {
    "commits": 5,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 4,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 3,
     "version": 3,
     "files": 3,
     "rows": 149,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 2,
     "version": 2,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "compaction",
   "title": "A compaction",
   "what": "Four small files become one. The actions say dataChange false, and no row changes",
   "asks": [
    null,
    3
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "WRITE",
    "OPTIMIZE"
   ],
   "folder": {
    "commits": 5,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 4,
     "files": 1,
     "rows": 40,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 3,
     "version": 3,
     "files": 4,
     "rows": 40,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "evolve",
   "title": "A new column",
   "what": "A load with a new column writes a second metaData action. Older versions keep the older columns",
   "asks": [
    null,
    2
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "WRITE"
   ],
   "folder": {
    "commits": 4,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 3,
     "files": 4,
     "rows": 200,
     "columns": 8,
     "last_column": "channel"
    },
    {
     "ask": 2,
     "version": 2,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "vacuum",
   "title": "A vacuum",
   "what": "A vacuum writes two commits with no add and no remove. The files stay, and the version moves on",
   "asks": [
    null,
    3
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "DELETE",
    "VACUUM START",
    "VACUUM END"
   ],
   "folder": {
    "commits": 6,
    "checkpoint": false,
    "last_checkpoint": false
   },
   "expected": [
    {
     "ask": null,
     "version": 5,
     "files": 3,
     "rows": 149,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 3,
     "version": 3,
     "files": 3,
     "rows": 149,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "checkpoint",
   "title": "A checkpoint",
   "what": "A checkpoint file sits next to the commits, and a whole day is deleted: a remove with no add",
   "asks": [
    null,
    3,
    2
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "DELETE",
    "WRITE"
   ],
   "folder": {
    "commits": 5,
    "checkpoint": true,
    "last_checkpoint": true
   },
   "expected": [
    {
     "ask": null,
     "version": 4,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 3,
     "version": 3,
     "files": 2,
     "rows": 100,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 2,
     "version": 2,
     "files": 3,
     "rows": 150,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  },
  {
   "id": "history",
   "title": "The ten versions of mission 3",
   "what": "Appends, a delete, an update, a merge, a checkpoint, a compaction and the delete of a day",
   "asks": [
    null,
    4,
    8
   ],
   "operations": [
    "WRITE",
    "WRITE",
    "WRITE",
    "DELETE",
    "UPDATE",
    "MERGE",
    "WRITE",
    "WRITE",
    "OPTIMIZE",
    "DELETE"
   ],
   "folder": {
    "commits": 10,
    "checkpoint": true,
    "last_checkpoint": true
   },
   "expected": [
    {
     "ask": null,
     "version": 9,
     "files": 4,
     "rows": 160,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 4,
     "version": 4,
     "files": 3,
     "rows": 149,
     "columns": 7,
     "last_column": "ordered_day"
    },
    {
     "ask": 8,
     "version": 8,
     "files": 5,
     "rows": 210,
     "columns": 7,
     "last_column": "ordered_day"
    }
   ]
  }
 ],
 "sample": {
  "case": "delete",
  "version": 3,
  "cols": [
   "Line",
   "Action",
   "What it holds"
  ],
  "rows": [
   [
    "1",
    "commitInfo",
    "The `operation` is DELETE"
   ],
   [
    "2",
    "add",
    "The `path` is `part-00000-u1-c000.snappy.parquet`, `dataChange` is true, and `stats` is a text that holds `numRecords` 49"
   ],
   [
    "3",
    "remove",
    "The `path` is `part-00000-u2-c000.snappy.parquet`, and `dataChange` is true"
   ]
  ]
 },
 "checks": {
  "solution": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   }
  ],
  "adds_only": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing).",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing).",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 1 (3 too many, 0 missing).",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 1 (3 too many, 0 missing).",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 5, and a right replay lists 1 (4 too many, 0 missing).",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 5,
      "rows": 80,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 5, and a right replay lists 1 (4 too many, 0 missing).",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 5,
      "rows": 80,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 10, and a right replay lists 4 (6 too many, 0 missing). 2 more asks are wrong too.",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 10,
      "rows": 413,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 5,
      "rows": 248,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 10,
      "rows": 413,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 10, and a right replay lists 4 (6 too many, 0 missing). 2 more asks are wrong too.",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 10,
      "rows": 413,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 5,
      "rows": 248,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 10,
      "rows": 413,
      "columns": 7
     }
    ]
   }
  ],
  "set_difference": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 2, and a right replay lists 3 (0 too many, 1 missing).",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 2, and a right replay lists 3 (0 too many, 1 missing).",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   }
  ],
  "skips_nodata": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 1 (4 too many, 1 missing).",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 1 (4 too many, 1 missing).",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 5, and a right replay lists 4 (2 too many, 1 missing). 1 more ask is wrong too.",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 5,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 6,
      "rows": 210,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 5, and a right replay lists 4 (2 too many, 1 missing). 1 more ask is wrong too.",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 5,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 6,
      "rows": 210,
      "columns": 7
     }
    ]
   }
  ],
  "first_schema": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, columns: it returns 7 names and the last is ordered_day, and a right replay returns 8 and the last is channel.",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, columns: it returns 7 names and the last is ordered_day, and a right replay returns 8 and the last is channel.",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   }
  ],
  "no_sort": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing).",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 1 (3 too many, 0 missing).",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 5, and a right replay lists 1 (4 too many, 0 missing).",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 5,
      "rows": 80,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, columns: it returns 7 names and the last is ordered_day, and a right replay returns 8 and the last is channel.",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 4,
      "rows": 199,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 199,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 2,
      "rows": 100,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 4,
      "rows": 200,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 4,
      "rows": 160,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 5,
      "rows": 210,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, files: it lists 10, and a right replay lists 4 (6 too many, 0 missing). 2 more asks are wrong too.",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 9,
      "files": 10,
      "rows": 413,
      "columns": 7
     },
     {
      "ask": 4,
      "version": 4,
      "files": 5,
      "rows": 248,
      "columns": 7
     },
     {
      "ask": 8,
      "version": 8,
      "files": 10,
      "rows": 413,
      "columns": 7
     }
    ]
   }
  ],
  "reads_every_file": [
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 1,
      "version": 1,
      "files": 2,
      "rows": 100,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 1,
      "rows": 50,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 0,
      "version": 0,
      "files": 1,
      "rows": 50,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 3,
      "rows": 150,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 4,
      "files": 1,
      "rows": 40,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 4,
      "rows": 40,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 3,
      "files": 4,
      "rows": 200,
      "columns": 8
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": true,
    "said": "",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": 5,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 3,
      "version": 3,
      "files": 3,
      "rows": 149,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf8 in position 7: invalid start byte. 1 more ask is wrong too.",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf8 in position 7: invalid start byte. 1 more ask is wrong too.",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": 2,
      "files": 3,
      "rows": 150,
      "columns": 7
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf0 in position 7: invalid continuation byte. 1 more ask is wrong too.",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf0 in position 7: invalid continuation byte. 1 more ask is wrong too.",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 4,
      "version": 4,
      "files": 3,
      "rows": 149,
      "columns": 7
     },
     {
      "ask": 8,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   }
  ],
  "stats_as_object": [
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "append",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 1,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "append",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 1,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "delete",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "delete",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "overwrite",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 0,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "overwrite",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 0,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "restore",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "restore",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "compaction",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "compaction",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "evolve",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "evolve",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "vacuum",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 1 more ask is wrong too.",
    "case": "vacuum",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "checkpoint",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "checkpoint",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 3,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 2,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "history",
    "listing": "ascending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 4,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 8,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   },
   {
    "ok": false,
    "said": "Asked for the newest version, it raised an error: TypeError: string indices must be integers, not 'str'. 2 more asks are wrong too.",
    "case": "history",
    "listing": "descending",
    "returned": [
     {
      "ask": null,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 4,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     },
     {
      "ask": 8,
      "version": null,
      "files": null,
      "rows": null,
      "columns": null
     }
    ]
   }
  ]
 },
 "cli": {
  "solution": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nPASS delete     A delete\nPASS overwrite  An overwrite\nPASS restore    A restore\nPASS compaction A compaction\nPASS evolve     A new column\nPASS vacuum     A vacuum\nPASS checkpoint A checkpoint\nPASS history    The ten versions of mission 3\n9 of 9 cases right with both listings\nexit code 0",
  "adds_only": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nFAIL delete     A delete\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 4, and a right replay lists 3 (1 too many, 0 missing).\nFAIL overwrite  An overwrite\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 4, and a right replay lists 1 (3 too many, 0 missing).\nFAIL restore    A restore\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong\n     too.\nFAIL compaction A compaction\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 5, and a right replay lists 1 (4 too many, 0 missing).\nPASS evolve     A new column\nFAIL vacuum     A vacuum\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong\n     too.\nFAIL checkpoint A checkpoint\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 4, and a right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong\n     too.\nFAIL history    The ten versions of mission 3\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 10, and a right replay lists 4 (6 too many, 0 missing). 2 more asks are wrong\n     too.\n2 of 9 cases right with both listings\nexit code 1",
  "set_difference": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nPASS delete     A delete\nPASS overwrite  An overwrite\nFAIL restore    A restore\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 2, and a right replay lists 3 (0 too many, 1 missing).\nPASS compaction A compaction\nPASS evolve     A new column\nPASS vacuum     A vacuum\nPASS checkpoint A checkpoint\nPASS history    The ten versions of mission 3\n8 of 9 cases right with both listings\nexit code 1",
  "skips_nodata": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nPASS delete     A delete\nPASS overwrite  An overwrite\nPASS restore    A restore\nFAIL compaction A compaction\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 4, and a right replay lists 1 (4 too many, 1 missing).\nPASS evolve     A new column\nPASS vacuum     A vacuum\nPASS checkpoint A checkpoint\nFAIL history    The ten versions of mission 3\n     on the ascending and descending listings: Asked for the newest version, files: it\n     lists 5, and a right replay lists 4 (2 too many, 1 missing). 1 more ask is wrong\n     too.\n7 of 9 cases right with both listings\nexit code 1",
  "first_schema": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nPASS delete     A delete\nPASS overwrite  An overwrite\nPASS restore    A restore\nPASS compaction A compaction\nFAIL evolve     A new column\n     on the ascending and descending listings: Asked for the newest version, columns: it\n     returns 7 names and the last is ordered_day, and a right replay returns 8 and the\n     last is channel.\nPASS vacuum     A vacuum\nPASS checkpoint A checkpoint\nPASS history    The ten versions of mission 3\n8 of 9 cases right with both listings\nexit code 1",
  "no_sort": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nFAIL delete     A delete\n     on the descending listing: Asked for the newest version, files: it lists 4, and a\n     right replay lists 3 (1 too many, 0 missing).\nFAIL overwrite  An overwrite\n     on the descending listing: Asked for the newest version, files: it lists 4, and a\n     right replay lists 1 (3 too many, 0 missing).\nFAIL restore    A restore\n     on the descending listing: Asked for the newest version, files: it lists 4, and a\n     right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.\nFAIL compaction A compaction\n     on the descending listing: Asked for the newest version, files: it lists 5, and a\n     right replay lists 1 (4 too many, 0 missing).\nFAIL evolve     A new column\n     on the descending listing: Asked for the newest version, columns: it returns 7\n     names and the last is ordered_day, and a right replay returns 8 and the last is\n     channel.\nFAIL vacuum     A vacuum\n     on the descending listing: Asked for the newest version, files: it lists 4, and a\n     right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.\nFAIL checkpoint A checkpoint\n     on the descending listing: Asked for the newest version, files: it lists 4, and a\n     right replay lists 3 (1 too many, 0 missing). 1 more ask is wrong too.\nFAIL history    The ten versions of mission 3\n     on the descending listing: Asked for the newest version, files: it lists 10, and a\n     right replay lists 4 (6 too many, 0 missing). 2 more asks are wrong too.\n1 of 9 cases right with both listings\nexit code 1",
  "reads_every_file": "python table-formats/verify/check_round.py my_replay.py\nPASS append     Three loads\nPASS delete     A delete\nPASS overwrite  An overwrite\nPASS restore    A restore\nPASS compaction A compaction\nPASS evolve     A new column\nPASS vacuum     A vacuum\nFAIL checkpoint A checkpoint\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf8 in position 7:\n     invalid start byte. 1 more ask is wrong too.\nFAIL history    The ten versions of mission 3\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xf0 in position 7:\n     invalid continuation byte. 1 more ask is wrong too.\n7 of 9 cases right with both listings\nexit code 1",
  "stats_as_object": "python table-formats/verify/check_round.py my_replay.py\nFAIL append     Three loads\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 1 more ask is\n     wrong too.\nFAIL delete     A delete\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 1 more ask is\n     wrong too.\nFAIL overwrite  An overwrite\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 2 more asks are\n     wrong too.\nFAIL restore    A restore\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 2 more asks are\n     wrong too.\nFAIL compaction A compaction\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 1 more ask is\n     wrong too.\nFAIL evolve     A new column\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 1 more ask is\n     wrong too.\nFAIL vacuum     A vacuum\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 1 more ask is\n     wrong too.\nFAIL checkpoint A checkpoint\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 2 more asks are\n     wrong too.\nFAIL history    The ten versions of mission 3\n     on the ascending and descending listings: Asked for the newest version, it raised\n     an error: TypeError: string indices must be integers, not 'str'. 2 more asks are\n     wrong too.\n0 of 9 cases right with both listings\nexit code 1"
 },
 "order": [
  "solution",
  "adds_only",
  "set_difference",
  "skips_nodata",
  "first_schema",
  "no_sort",
  "reads_every_file",
  "stats_as_object"
 ]
};
