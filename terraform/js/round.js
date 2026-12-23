/* Written by verify/capture_round.py. Do not edit by hand. */
window.LAB = window.LAB || {};
LAB.round = {
 "cases": [
  "first apply: all new",
  "a tag changes",
  "bucket renamed",
  "renamed, create first",
  "versioning blocks protected too",
  "database block deleted",
  "database handed over with removed",
  "renamed with no moved block",
  "renamed with a moved block",
  "count loses its first item",
  "for_each loses one key",
  "versioning switched back on",
  "an old bucket imported"
 ],
 "cli": {
  "any_change": "PASS  first apply: all new\nPASS  a tag changes\nPASS  bucket renamed\nPASS  renamed, create first\nPASS  versioning blocks protected too\nPASS  database block deleted\nFAIL  database handed over with removed\n      wanted nothing\n      got    aws_glue_catalog_database.lake\nPASS  renamed with no moved block\nPASS  renamed with a moved block\nPASS  count loses its first item\nPASS  for_each loses one key\nPASS  versioning switched back on\nPASS  an old bucket imported\n12 of 13 cases right",
  "every_type": "PASS  first apply: all new\nPASS  a tag changes\nFAIL  bucket renamed\n      wanted aws_s3_bucket.raw\n      got    aws_s3_bucket.raw, aws_s3_bucket_public_access_block.raw, aws_s3_bucket_versioning.raw\nFAIL  renamed, create first\n      wanted aws_s3_bucket.raw\n      got    aws_s3_bucket.raw, aws_s3_bucket_public_access_block.raw, aws_s3_bucket_versioning.raw\nFAIL  versioning blocks protected too\n      wanted aws_s3_bucket.raw, aws_s3_bucket_versioning.raw\n      got    aws_s3_bucket.raw, aws_s3_bucket_public_access_block.raw, aws_s3_bucket_versioning.raw\nPASS  database block deleted\nPASS  database handed over with removed\nPASS  renamed with no moved block\nPASS  renamed with a moved block\nPASS  count loses its first item\nPASS  for_each loses one key\nPASS  versioning switched back on\nPASS  an old bucket imported\n10 of 13 cases right",
  "first_action": "PASS  first apply: all new\nPASS  a tag changes\nPASS  bucket renamed\nFAIL  renamed, create first\n      wanted aws_s3_bucket.raw\n      got    nothing\nPASS  versioning blocks protected too\nPASS  database block deleted\nPASS  database handed over with removed\nPASS  renamed with no moved block\nPASS  renamed with a moved block\nPASS  count loses its first item\nPASS  for_each loses one key\nPASS  versioning switched back on\nPASS  an old bucket imported\n12 of 13 cases right",
  "forget_counts": "PASS  first apply: all new\nPASS  a tag changes\nPASS  bucket renamed\nPASS  renamed, create first\nPASS  versioning blocks protected too\nPASS  database block deleted\nFAIL  database handed over with removed\n      wanted nothing\n      got    aws_glue_catalog_database.lake\nPASS  renamed with no moved block\nPASS  renamed with a moved block\nPASS  count loses its first item\nPASS  for_each loses one key\nPASS  versioning switched back on\nPASS  an old bucket imported\n12 of 13 cases right",
  "only_delete": "PASS  first apply: all new\nPASS  a tag changes\nFAIL  bucket renamed\n      wanted aws_s3_bucket.raw\n      got    nothing\nFAIL  renamed, create first\n      wanted aws_s3_bucket.raw\n      got    nothing\nFAIL  versioning blocks protected too\n      wanted aws_s3_bucket.raw, aws_s3_bucket_versioning.raw\n      got    nothing\nPASS  database block deleted\nPASS  database handed over with removed\nPASS  renamed with no moved block\nPASS  renamed with a moved block\nFAIL  count loses its first item\n      wanted aws_s3_bucket.layer[0], aws_s3_bucket.layer[1], aws_s3_bucket.layer[2]\n      got    aws_s3_bucket.layer[2]\nPASS  for_each loses one key\nPASS  versioning switched back on\nPASS  an old bucket imported\n9 of 13 cases right",
  "solution": "PASS  first apply: all new\nPASS  a tag changes\nPASS  bucket renamed\nPASS  renamed, create first\nPASS  versioning blocks protected too\nPASS  database block deleted\nPASS  database handed over with removed\nPASS  renamed with no moved block\nPASS  renamed with a moved block\nPASS  count loses its first item\nPASS  for_each loses one key\nPASS  versioning switched back on\nPASS  an old bucket imported\n13 of 13 cases right",
  "starter": "PASS  first apply: all new\nPASS  a tag changes\nFAIL  bucket renamed\n      wanted aws_s3_bucket.raw\n      got    nothing\nFAIL  renamed, create first\n      wanted aws_s3_bucket.raw\n      got    nothing\nFAIL  versioning blocks protected too\n      wanted aws_s3_bucket.raw, aws_s3_bucket_versioning.raw\n      got    nothing\nFAIL  database block deleted\n      wanted aws_glue_catalog_database.lake\n      got    nothing\nPASS  database handed over with removed\nFAIL  renamed with no moved block\n      wanted aws_s3_bucket.landing\n      got    nothing\nPASS  renamed with a moved block\nFAIL  count loses its first item\n      wanted aws_s3_bucket.layer[0], aws_s3_bucket.layer[1], aws_s3_bucket.layer[2]\n      got    nothing\nFAIL  for_each loses one key\n      wanted aws_s3_bucket.layer[\"raw\"]\n      got    nothing\nPASS  versioning switched back on\nPASS  an old bucket imported\n6 of 13 cases right"
 },
 "files": {
  "any_change": "def check(plan, protected):\n    return sorted(i[\"address\"] for i in plan.get(\"resource_changes\", [])\n                  if i[\"type\"] in protected and i[\"change\"][\"actions\"] not in ([\"create\"], [\"no-op\"]))\n",
  "every_type": "def check(plan, protected):\n    return sorted(i[\"address\"] for i in plan.get(\"resource_changes\", [])\n                  if \"delete\" in i[\"change\"][\"actions\"])\n",
  "first_action": "def check(plan, protected):\n    return sorted(i[\"address\"] for i in plan.get(\"resource_changes\", [])\n                  if i[\"type\"] in protected and i[\"change\"][\"actions\"][0] == \"delete\")\n",
  "forget_counts": "def check(plan, protected):\n    return sorted(i[\"address\"] for i in plan.get(\"resource_changes\", [])\n                  if i[\"type\"] in protected and set(i[\"change\"][\"actions\"]) & {\"delete\", \"forget\"})\n",
  "only_delete": "def check(plan, protected):\n    return sorted(i[\"address\"] for i in plan.get(\"resource_changes\", [])\n                  if i[\"type\"] in protected and i[\"change\"][\"actions\"] == [\"delete\"])\n",
  "solution": "def check(plan, protected):\n    \"\"\"Return the sorted addresses of protected resources that this plan would destroy.\"\"\"\n    blocked = []\n    for item in plan.get(\"resource_changes\", []):\n        # A replacement is [\"delete\", \"create\"] or [\"create\", \"delete\"]. Both destroy the old object.\n        if item[\"type\"] in protected and \"delete\" in item[\"change\"][\"actions\"]:\n            blocked.append(item[\"address\"])\n    return sorted(blocked)\n",
  "starter": "def check(plan, protected):\n    \"\"\"Return the sorted addresses of protected resources that this plan would destroy.\n\n    plan       the JSON of `terraform show -json saved.tfplan`, already parsed\n    protected  a set of resource types that hold data, such as {\"aws_s3_bucket\"}\n    \"\"\"\n    # plan[\"resource_changes\"] is a list. Each item has \"address\", \"type\" and\n    # item[\"change\"][\"actions\"], a list such as [\"update\"] or [\"delete\", \"create\"].\n    return []\n"
 },
 "labels": {
  "any_change": "Anything except a create",
  "every_type": "Every type, not only the protected ones",
  "first_action": "Only the first action",
  "forget_counts": "Counts forget as a destroy",
  "only_delete": "Only a plain delete",
  "solution": "The solution",
  "starter": "The empty starter"
 },
 "order": [
  "solution",
  "only_delete",
  "first_action",
  "every_type",
  "any_change",
  "forget_counts",
  "starter"
 ],
 "protected": [
  "aws_s3_bucket",
  "aws_glue_catalog_database",
  "aws_secretsmanager_secret"
 ],
 "results": {
  "any_change": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": true,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": false,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [
     "aws_s3_bucket.landing"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [
     "aws_s3_bucket.layer[\"raw\"]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ],
  "every_type": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_public_access_block.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_public_access_block.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_public_access_block.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": true,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [
     "aws_s3_bucket.landing"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [
     "aws_s3_bucket.layer[\"raw\"]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ],
  "first_action": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": true,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [
     "aws_s3_bucket.landing"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [
     "aws_s3_bucket.layer[\"raw\"]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ],
  "forget_counts": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": true,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": false,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [
     "aws_s3_bucket.landing"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [
     "aws_s3_bucket.layer[\"raw\"]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ],
  "only_delete": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": true,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [
     "aws_s3_bucket.landing"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [
     "aws_s3_bucket.layer[2]"
    ],
    "ok": false,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [
     "aws_s3_bucket.layer[\"raw\"]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ],
  "solution": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [
     "aws_s3_bucket.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [
     "aws_glue_catalog_database.lake"
    ],
    "ok": true,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [
     "aws_s3_bucket.landing"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [
     "aws_s3_bucket.layer[\"raw\"]"
    ],
    "ok": true,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ],
  "starter": [
   {
    "case": "first apply: all new",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "a tag changes",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "bucket renamed",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "renamed, create first",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw"
    ]
   },
   {
    "case": "versioning blocks protected too",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.raw",
     "aws_s3_bucket_versioning.raw"
    ]
   },
   {
    "case": "database block deleted",
    "got": [],
    "ok": false,
    "want": [
     "aws_glue_catalog_database.lake"
    ]
   },
   {
    "case": "database handed over with removed",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "renamed with no moved block",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.landing"
    ]
   },
   {
    "case": "renamed with a moved block",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "count loses its first item",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.layer[0]",
     "aws_s3_bucket.layer[1]",
     "aws_s3_bucket.layer[2]"
    ]
   },
   {
    "case": "for_each loses one key",
    "got": [],
    "ok": false,
    "want": [
     "aws_s3_bucket.layer[\"raw\"]"
    ]
   },
   {
    "case": "versioning switched back on",
    "got": [],
    "ok": true,
    "want": []
   },
   {
    "case": "an old bucket imported",
    "got": [],
    "ok": true,
    "want": []
   }
  ]
 }
};
