window.LAB = window.LAB || {};
LAB.real = {
 "counts": {
  "case.count_clean": {
   "error": false,
   "totals": {
    "add": 1,
    "change": 0,
    "destroy": 2,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.layer[1]",
     "delete/create"
    ],
    [
     "aws_s3_bucket.layer[2]",
     "delete"
    ]
   ]
  },
  "case.count_mart": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 1,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.layer[2]",
     "delete"
    ]
   ]
  },
  "case.count_raw": {
   "error": false,
   "totals": {
    "add": 2,
    "change": 0,
    "destroy": 3,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.layer[0]",
     "delete/create"
    ],
    [
     "aws_s3_bucket.layer[1]",
     "delete/create"
    ],
    [
     "aws_s3_bucket.layer[2]",
     "delete"
    ]
   ]
  },
  "case.drift_deleted": {
   "error": false,
   "totals": {
    "add": 1,
    "change": 0,
    "destroy": 0,
    "import": 0
   },
   "touched": [
    [
     "aws_glue_catalog_database.lake",
     "create"
    ]
   ]
  },
  "case.drift_versioning": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 1,
    "destroy": 0,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket_versioning.raw",
     "update"
    ]
   ]
  },
  "case.drop_db": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 1,
    "import": 0
   },
   "touched": [
    [
     "aws_glue_catalog_database.lake",
     "delete"
    ]
   ]
  },
  "case.for_each_clean": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 1,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.layer[\"clean\"]",
     "delete"
    ]
   ]
  },
  "case.for_each_mart": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 1,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.layer[\"mart\"]",
     "delete"
    ]
   ]
  },
  "case.for_each_raw": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 1,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.layer[\"raw\"]",
     "delete"
    ]
   ]
  },
  "case.forget": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 0,
    "import": 0
   },
   "touched": [
    [
     "aws_glue_catalog_database.lake",
     "forget"
    ]
   ]
  },
  "case.import": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 0,
    "import": 1
   },
   "touched": []
  },
  "case.moved": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 0,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.inbox",
     "no-op"
    ]
   ]
  },
  "case.rename": {
   "error": false,
   "totals": {
    "add": 3,
    "change": 1,
    "destroy": 3,
    "import": 0
   },
   "touched": [
    [
     "aws_iam_role_policy.loader",
     "update"
    ],
    [
     "aws_s3_bucket.raw",
     "delete/create"
    ],
    [
     "aws_s3_bucket_public_access_block.raw",
     "delete/create"
    ],
    [
     "aws_s3_bucket_versioning.raw",
     "delete/create"
    ]
   ]
  },
  "case.rename_cbd": {
   "error": false,
   "totals": {
    "add": 3,
    "change": 1,
    "destroy": 3,
    "import": 0
   },
   "touched": [
    [
     "aws_iam_role_policy.loader",
     "update"
    ],
    [
     "aws_s3_bucket.raw",
     "create/delete"
    ],
    [
     "aws_s3_bucket_public_access_block.raw",
     "delete/create"
    ],
    [
     "aws_s3_bucket_versioning.raw",
     "delete/create"
    ]
   ]
  },
  "case.rename_code": {
   "error": false,
   "totals": {
    "add": 1,
    "change": 0,
    "destroy": 1,
    "import": 0
   },
   "touched": [
    [
     "aws_s3_bucket.inbox",
     "create"
    ],
    [
     "aws_s3_bucket.landing",
     "delete"
    ]
   ]
  },
  "case.rename_guarded": {
   "error": true,
   "totals": {
    "add": 0,
    "change": 0,
    "destroy": 0,
    "import": 0
   },
   "touched": []
  },
  "case.tag": {
   "error": false,
   "totals": {
    "add": 0,
    "change": 1,
    "destroy": 0,
    "import": 0
   },
   "touched": [
    [
     "aws_iam_role.loader",
     "update"
    ]
   ]
  },
  "first": {
   "add": 4,
   "change": 0,
   "destroy": 0,
   "import": 0,
   "lines": 87
  },
  "loader": {
   "add": 2,
   "change": 0,
   "destroy": 0,
   "import": 0
  },
  "remote": {
   "keys": [
    "lake/terraform.tfstate"
   ],
   "keys_after": [
    "lake/terraform.tfstate"
   ],
   "keys_killed": [
    "lake/terraform.tfstate",
    "lake/terraform.tfstate.tflock"
   ],
   "keys_locked": [
    "lake/terraform.tfstate",
    "lake/terraform.tfstate.tflock"
   ],
   "keys_unlocked": [
    "lake/terraform.tfstate"
   ],
   "local_bytes": 0
  },
  "secret_output": {
   "prints_it": true
  },
  "secrets": {
   "generated": {
    "length": 20,
    "manager": true,
    "saved_plan": true,
    "screen": false,
    "state": true,
    "state_hits": 3
   },
   "variable": {
    "length": 26,
    "manager": true,
    "saved_plan": true,
    "screen": false,
    "state": true,
    "state_hits": 1
   },
   "writeonly": {
    "length": 20,
    "manager": true,
    "saved_plan": false,
    "screen": false,
    "state": false,
    "state_hits": 0
   }
  },
  "state": {
   "resources": 4,
   "serial": 5,
   "version": 4
  }
 },
 "files": {
  "backend.tf": "terraform {\n  backend \"s3\" {\n    bucket       = \"brewline-tfstate\"\n    key          = \"lake/terraform.tfstate\"\n    region       = \"eu-west-2\"\n    use_lockfile = true\n\n    # Only for the emulator on this computer.\n    access_key                  = \"test\"\n    secret_key                  = \"test\"\n    skip_credentials_validation = true\n    skip_metadata_api_check     = true\n    skip_requesting_account_id  = true\n    use_path_style              = true\n    endpoints                   = { s3 = \"http://127.0.0.1:5000\" }\n  }\n}\n",
  "dataset.tf": "variable \"env\" {\n  type = string\n}\n\nvariable \"layer\" {\n  type = string\n}\n\nresource \"aws_s3_bucket\" \"this\" {\n  bucket = \"brewline-${var.env}-${var.layer}\"\n}\n\nresource \"aws_glue_catalog_database\" \"this\" {\n  name = \"brewline_${var.env}_${var.layer}\"\n}\n\noutput \"bucket\" {\n  value = aws_s3_bucket.this.bucket\n}\n",
  "env.tf": "variable \"env\" {\n  type = string\n\n  validation {\n    condition     = contains([\"dev\", \"prod\"], var.env)\n    error_message = \"env must be dev or prod.\"\n  }\n}\n\nmodule \"dataset\" {\n  source   = \"./modules/dataset\"\n  for_each = toset([\"raw\", \"clean\"])\n\n  env   = var.env\n  layer = each.key\n}\n\noutput \"buckets\" {\n  value = [for d in module.dataset : d.bucket]\n}\n",
  "import.tf": "import {\n  to = aws_s3_bucket.legacy\n  id = \"brewline-legacy\"\n}\n",
  "inbox.tf": "resource \"aws_s3_bucket\" \"inbox\" {\n  bucket = \"brewline-landing\"\n}\n",
  "lake.tf": "resource \"aws_s3_bucket\" \"raw\" {\n  bucket = \"brewline-raw\"\n}\n\nresource \"aws_s3_bucket_versioning\" \"raw\" {\n  bucket = aws_s3_bucket.raw.id\n\n  versioning_configuration {\n    status = \"Enabled\"\n  }\n}\n\nresource \"aws_s3_bucket_public_access_block\" \"raw\" {\n  bucket = aws_s3_bucket.raw.id\n\n  block_public_acls       = true\n  block_public_policy     = true\n  ignore_public_acls      = true\n  restrict_public_buckets = true\n}\n\nresource \"aws_glue_catalog_database\" \"lake\" {\n  name = \"brewline\"\n}\n\noutput \"raw_bucket\" {\n  value = aws_s3_bucket.raw.bucket\n}\n",
  "landing.tf": "resource \"aws_s3_bucket\" \"landing\" {\n  bucket = \"brewline-landing\"\n}\n",
  "layers_count.tf": "variable \"layers\" {\n  type    = list(string)\n  default = [\"raw\", \"clean\", \"mart\"]\n}\n\nresource \"aws_s3_bucket\" \"layer\" {\n  count  = length(var.layers)\n  bucket = \"brewline-${var.layers[count.index]}\"\n}\n",
  "layers_for_each.tf": "variable \"layers\" {\n  type    = list(string)\n  default = [\"raw\", \"clean\", \"mart\"]\n}\n\nresource \"aws_s3_bucket\" \"layer\" {\n  for_each = toset(var.layers)\n  bucket   = \"brewline-${each.key}\"\n}\n",
  "legacy.tf": "resource \"aws_s3_bucket\" \"legacy\" {\n  bucket = \"brewline-legacy\"\n}\n",
  "loader.tf": "data \"aws_iam_policy_document\" \"assume\" {\n  statement {\n    actions = [\"sts:AssumeRole\"]\n\n    principals {\n      type        = \"Service\"\n      identifiers = [\"glue.amazonaws.com\"]\n    }\n  }\n}\n\ndata \"aws_iam_policy_document\" \"read_raw\" {\n  statement {\n    actions   = [\"s3:GetObject\", \"s3:ListBucket\"]\n    resources = [aws_s3_bucket.raw.arn, \"${aws_s3_bucket.raw.arn}/*\"]\n  }\n}\n\nresource \"aws_iam_role\" \"loader\" {\n  name               = \"brewline-loader\"\n  assume_role_policy = data.aws_iam_policy_document.assume.json\n  tags               = { team = \"data\" }\n}\n\nresource \"aws_iam_role_policy\" \"loader\" {\n  name   = \"read-raw\"\n  role   = aws_iam_role.loader.id\n  policy = data.aws_iam_policy_document.read_raw.json\n}\n",
  "messy.tf": "resource \"aws_s3_bucket\" \"scratch\" {\nbucket=\"brewline-scratch\"\n      force_destroy =   true\n}\n",
  "moved.tf": "moved {\n  from = aws_s3_bucket.landing\n  to   = aws_s3_bucket.inbox\n}\n",
  "names.tftest.hcl": "mock_provider \"aws\" {}\n\nrun \"names_carry_the_environment\" {\n  command = plan\n\n  variables {\n    env = \"dev\"\n  }\n\n  assert {\n    condition     = module.dataset[\"raw\"].bucket == \"brewline-dev-raw\"\n    error_message = \"The raw bucket has the wrong name.\"\n  }\n}\n\nrun \"a_typo_is_refused\" {\n  command = plan\n\n  variables {\n    env = \"prd\"\n  }\n\n  expect_failures = [var.env]\n}\n",
  "provider.tf": "terraform {\n  required_version = \">= 1.11\"\n  required_providers {\n    aws    = { source = \"hashicorp/aws\", version = \"~> 6.0\" }\n    random = { source = \"hashicorp/random\", version = \"~> 3.0\" }\n  }\n}\n\n# These settings point the provider at moto, an AWS emulator on this computer.\n# For a real account, keep the region and delete everything under it.\nprovider \"aws\" {\n  region                      = \"eu-west-2\"\n  access_key                  = \"test\"\n  secret_key                  = \"test\"\n  skip_credentials_validation = true\n  skip_metadata_api_check     = true\n  s3_use_path_style           = true\n  http_proxy                  = \"http://127.0.0.1:5000\"\n  https_proxy                 = \"\"\n  endpoints {\n    glue           = \"http://127.0.0.1:5000\"\n    iam            = \"http://127.0.0.1:5000\"\n    s3             = \"http://127.0.0.1:5000\"\n    s3control      = \"http://127.0.0.1:5000\"\n    secretsmanager = \"http://127.0.0.1:5000\"\n    sts            = \"http://127.0.0.1:5000\"\n  }\n}\n",
  "removed.tf": "removed {\n  from = aws_glue_catalog_database.lake\n\n  lifecycle {\n    destroy = false\n  }\n}\n",
  "secret_new.tf": "ephemeral \"random_password\" \"warehouse\" {\n  length = 20\n}\n\nresource \"aws_secretsmanager_secret\" \"warehouse\" {\n  name = \"brewline/warehouse\"\n}\n\nresource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n  secret_id                = aws_secretsmanager_secret.warehouse.id\n  secret_string_wo         = ephemeral.random_password.warehouse.result\n  secret_string_wo_version = 1\n}\n",
  "secret_old.tf": "resource \"random_password\" \"warehouse\" {\n  length = 20\n}\n\nresource \"aws_secretsmanager_secret\" \"warehouse\" {\n  name = \"brewline/warehouse\"\n}\n\nresource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n  secret_id     = aws_secretsmanager_secret.warehouse.id\n  secret_string = random_password.warehouse.result\n}\n\noutput \"warehouse_password\" {\n  value     = random_password.warehouse.result\n  sensitive = true\n}\n",
  "secret_var.tf": "variable \"warehouse_password\" {\n  type      = string\n  sensitive = true\n}\n\nresource \"aws_secretsmanager_secret\" \"warehouse\" {\n  name = \"brewline/warehouse\"\n}\n\nresource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n  secret_id     = aws_secretsmanager_secret.warehouse.id\n  secret_string = var.warehouse_password\n}\n",
  "slow.tf": "# A step that takes a while, so that a second person can try to plan during the apply.\nresource \"terraform_data\" \"slow\" {\n  provisioner \"local-exec\" {\n    command = \"sleep 25\"\n  }\n}\n"
 },
 "meta": {
  "moto": "5.2.7",
  "note": "Recorded by terraform/verify/capture_tf.py with real Terraform and the real AWS provider against moto, an AWS emulator. Nothing ran on AWS.",
  "providers": {
   "aws": "6.75.0",
   "random": "3.9.1"
  },
  "python": "3.13",
  "recorded_on": "2026-12-23",
  "terraform": "1.17.3"
 },
 "plans": {
  "count_clean": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.layer[0]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": 0,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket.layer[1]",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "index": 1,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "delete_because_count_index",
     "address": "aws_s3_bucket.layer[2]",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "index": 2,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "count_mart": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.layer[0]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": 0,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket.layer[1]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": 1,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "delete_because_count_index",
     "address": "aws_s3_bucket.layer[2]",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "index": 2,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "count_raw": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket.layer[0]",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "index": 0,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket.layer[1]",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "index": 1,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "delete_because_count_index",
     "address": "aws_s3_bucket.layer[2]",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "index": 2,
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "drift_deleted": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "drift_versioning": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "update"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "drop_db": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "action_reason": "delete_because_no_resource_config",
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "first": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "for_each_clean": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "action_reason": "delete_because_each_key",
     "address": "aws_s3_bucket.layer[\"clean\"]",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "index": "clean",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket.layer[\"mart\"]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": "mart",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket.layer[\"raw\"]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": "raw",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "for_each_mart": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.layer[\"clean\"]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": "clean",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "delete_because_each_key",
     "address": "aws_s3_bucket.layer[\"mart\"]",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "index": "mart",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket.layer[\"raw\"]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": "raw",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "for_each_raw": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.layer[\"clean\"]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": "clean",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket.layer[\"mart\"]",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "index": "mart",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "delete_because_each_key",
     "address": "aws_s3_bucket.layer[\"raw\"]",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "index": "raw",
     "mode": "managed",
     "name": "layer",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "forget": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "action_reason": "delete_because_no_resource_config",
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "forget"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "import": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.legacy",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "legacy",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "loader": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "moved": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.inbox",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "inbox",
     "previous_address": "aws_s3_bucket.landing",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "rename": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "action_reason": "read_because_config_unknown",
     "address": "data.aws_iam_policy_document.read_raw",
     "change": {
      "actions": [
       "read"
      ]
     },
     "mode": "data",
     "name": "read_raw",
     "type": "aws_iam_policy_document"
    },
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "update"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "rename_cbd": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "action_reason": "read_because_config_unknown",
     "address": "data.aws_iam_policy_document.read_raw",
     "change": {
      "actions": [
       "read"
      ]
     },
     "mode": "data",
     "name": "read_raw",
     "type": "aws_iam_policy_document"
    },
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "update"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "create",
       "delete"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "action_reason": "replace_because_cannot_update",
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "delete",
       "create"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  },
  "rename_code": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_s3_bucket.inbox",
     "change": {
      "actions": [
       "create"
      ]
     },
     "mode": "managed",
     "name": "inbox",
     "type": "aws_s3_bucket"
    },
    {
     "action_reason": "delete_because_no_resource_config",
     "address": "aws_s3_bucket.landing",
     "change": {
      "actions": [
       "delete"
      ]
     },
     "mode": "managed",
     "name": "landing",
     "type": "aws_s3_bucket"
    }
   ]
  },
  "tag": {
   "format_version": "1.2",
   "resource_changes": [
    {
     "address": "aws_glue_catalog_database.lake",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "lake",
     "type": "aws_glue_catalog_database"
    },
    {
     "address": "aws_iam_role.loader",
     "change": {
      "actions": [
       "update"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role"
    },
    {
     "address": "aws_iam_role_policy.loader",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "loader",
     "type": "aws_iam_role_policy"
    },
    {
     "address": "aws_s3_bucket.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket"
    },
    {
     "address": "aws_s3_bucket_public_access_block.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_public_access_block"
    },
    {
     "address": "aws_s3_bucket_versioning.raw",
     "change": {
      "actions": [
       "no-op"
      ]
     },
     "mode": "managed",
     "name": "raw",
     "type": "aws_s3_bucket_versioning"
    }
   ]
  }
 },
 "tables": {},
 "text": {
  "after_unlock": "No changes. Your infrastructure matches the configuration.\n\nTerraform has compared your real infrastructure against your configuration\nand found no differences, so no changes are needed.",
  "apply_env": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # module.dataset[\"clean\"].aws_glue_catalog_database.this will be created\n  + resource \"aws_glue_catalog_database\" \"this\" {\n      + arn          = (known after apply)\n      + catalog_id   = (known after apply)\n      + id           = (known after apply)\n      + location_uri = (known after apply)\n      + name         = \"brewline_dev_clean\"\n      + region       = \"eu-west-2\"\n      + tags_all     = (known after apply)\n\n      + create_table_default_permission (known after apply)\n    }\n\n  # module.dataset[\"clean\"].aws_s3_bucket.this will be created\n  + resource \"aws_s3_bucket\" \"this\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      + arn                         = (known after apply)\n      + bucket                      = \"brewline-dev-clean\"\n      + bucket_domain_name          = (known after apply)\n      + bucket_namespace            = (known after apply)\n      + bucket_prefix               = (known after apply)\n      + bucket_region               = (known after apply)\n      + bucket_regional_domain_name = (known after apply)\n      + force_destroy               = false\n      + hosted_zone_id              = (known after apply)\n      + id                          = (known after apply)\n      + object_lock_enabled         = (known after apply)\n      + policy                      = (known after apply)\n      + region                      = \"eu-west-2\"\n      + request_payer               = (known after apply)\n      + tags_all                    = (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n\n      + cors_rule (known after apply)\n\n      + grant (known after apply)\n\n      + lifecycle_rule (known after apply)\n\n      + logging (known after apply)\n\n      + object_lock_configuration (known after apply)\n\n      + replication_configuration (known after apply)\n\n      + server_side_encryption_configuration (known after apply)\n\n      + versioning (known after apply)\n\n      + website (known after apply)\n    }\n\n  # module.dataset[\"raw\"].aws_glue_catalog_database.this will be created\n  + resource \"aws_glue_catalog_database\" \"this\" {\n      + arn          = (known after apply)\n      + catalog_id   = (known after apply)\n      + id           = (known after apply)\n      + location_uri = (known after apply)\n      + name         = \"brewline_dev_raw\"\n      + region       = \"eu-west-2\"\n      + tags_all     = (known after apply)\n\n      + create_table_default_permission (known after apply)\n    }\n\n  # module.dataset[\"raw\"].aws_s3_bucket.this will be created\n  + resource \"aws_s3_bucket\" \"this\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      + arn                         = (known after apply)\n      + bucket                      = \"brewline-dev-raw\"\n      + bucket_domain_name          = (known after apply)\n      + bucket_namespace            = (known after apply)\n      + bucket_prefix               = (known after apply)\n      + bucket_region               = (known after apply)\n      + bucket_regional_domain_name = (known after apply)\n      + force_destroy               = false\n      + hosted_zone_id              = (known after apply)\n      + id                          = (known after apply)\n      + object_lock_enabled         = (known after apply)\n      + policy                      = (known after apply)\n      + region                      = \"eu-west-2\"\n      + request_payer               = (known after apply)\n      + tags_all                    = (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n\n      + cors_rule (known after apply)\n\n      + grant (known after apply)\n\n      + lifecycle_rule (known after apply)\n\n      + logging (known after apply)\n\n      + object_lock_configuration (known after apply)\n\n      + replication_configuration (known after apply)\n\n      + server_side_encryption_configuration (known after apply)\n\n      + versioning (known after apply)\n\n      + website (known after apply)\n    }\n\nPlan: 4 to add, 0 to change, 0 to destroy.\n\nChanges to Outputs:\n  + buckets = [\n      + \"brewline-dev-clean\",\n      + \"brewline-dev-raw\",\n    ]\nmodule.dataset[\"raw\"].aws_glue_catalog_database.this: Creating...\nmodule.dataset[\"raw\"].aws_s3_bucket.this: Creating...\nmodule.dataset[\"clean\"].aws_glue_catalog_database.this: Creating...\nmodule.dataset[\"clean\"].aws_s3_bucket.this: Creating...\nmodule.dataset[\"raw\"].aws_glue_catalog_database.this: Creation complete [id=123456789012:brewline_dev_raw]\nmodule.dataset[\"clean\"].aws_glue_catalog_database.this: Creation complete [id=123456789012:brewline_dev_clean]\nmodule.dataset[\"raw\"].aws_s3_bucket.this: Creation complete [id=brewline-dev-raw]\nmodule.dataset[\"clean\"].aws_s3_bucket.this: Creation complete [id=brewline-dev-clean]\n\nApply complete! Resources: 4 added, 0 changed, 0 destroyed.\n\nOutputs:\n\nbuckets = [\n  \"brewline-dev-clean\",\n  \"brewline-dev-raw\",\n]",
  "apply_first": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_glue_catalog_database.lake will be created\n  + resource \"aws_glue_catalog_database\" \"lake\" {\n      + arn          = (known after apply)\n      + catalog_id   = (known after apply)\n      + id           = (known after apply)\n      + location_uri = (known after apply)\n      + name         = \"brewline\"\n      + region       = \"eu-west-2\"\n      + tags_all     = (known after apply)\n\n      + create_table_default_permission (known after apply)\n    }\n\n  # aws_s3_bucket.raw will be created\n  + resource \"aws_s3_bucket\" \"raw\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      + arn                         = (known after apply)\n      + bucket                      = \"brewline-raw\"\n      + bucket_domain_name          = (known after apply)\n      + bucket_namespace            = (known after apply)\n      + bucket_prefix               = (known after apply)\n      + bucket_region               = (known after apply)\n      + bucket_regional_domain_name = (known after apply)\n      + force_destroy               = false\n      + hosted_zone_id              = (known after apply)\n      + id                          = (known after apply)\n      + object_lock_enabled         = (known after apply)\n      + policy                      = (known after apply)\n      + region                      = \"eu-west-2\"\n      + request_payer               = (known after apply)\n      + tags_all                    = (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n\n      + cors_rule (known after apply)\n\n      + grant (known after apply)\n\n      + lifecycle_rule (known after apply)\n\n      + logging (known after apply)\n\n      + object_lock_configuration (known after apply)\n\n      + replication_configuration (known after apply)\n\n      + server_side_encryption_configuration (known after apply)\n\n      + versioning (known after apply)\n\n      + website (known after apply)\n    }\n\n  # aws_s3_bucket_public_access_block.raw will be created\n  + resource \"aws_s3_bucket_public_access_block\" \"raw\" {\n      + block_public_acls       = true\n      + block_public_policy     = true\n      + bucket                  = (known after apply)\n      + id                      = (known after apply)\n      + ignore_public_acls      = true\n      + region                  = \"eu-west-2\"\n      + restrict_public_buckets = true\n    }\n\n  # aws_s3_bucket_versioning.raw will be created\n  + resource \"aws_s3_bucket_versioning\" \"raw\" {\n      + bucket = (known after apply)\n      + id     = (known after apply)\n      + region = \"eu-west-2\"\n\n      + versioning_configuration {\n          + mfa_delete = (known after apply)\n          + status     = \"Enabled\"\n        }\n    }\n\nPlan: 4 to add, 0 to change, 0 to destroy.\n\nChanges to Outputs:\n  + raw_bucket = \"brewline-raw\"\naws_glue_catalog_database.lake: Creating...\naws_s3_bucket.raw: Creating...\naws_glue_catalog_database.lake: Creation complete [id=123456789012:brewline]\naws_s3_bucket.raw: Creation complete [id=brewline-raw]\naws_s3_bucket_versioning.raw: Creating...\naws_s3_bucket_public_access_block.raw: Creating...\naws_s3_bucket_public_access_block.raw: Creation complete [id=brewline-raw]\naws_s3_bucket_versioning.raw: Creation complete [id=brewline-raw]\n\nApply complete! Resources: 4 added, 0 changed, 0 destroyed.\n\nOutputs:\n\nraw_bucket = \"brewline-raw\"",
  "apply_loader": "data.aws_iam_policy_document.assume: Reading...\naws_glue_catalog_database.lake: Refreshing state... [id=123456789012:brewline]\naws_s3_bucket.raw: Refreshing state... [id=brewline-raw]\ndata.aws_iam_policy_document.assume: Read complete [id=2681768870]\naws_s3_bucket_public_access_block.raw: Refreshing state... [id=brewline-raw]\ndata.aws_iam_policy_document.read_raw: Reading...\naws_s3_bucket_versioning.raw: Refreshing state... [id=brewline-raw]\ndata.aws_iam_policy_document.read_raw: Read complete [id=1210282082]\n\nTerraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_iam_role.loader will be created\n  + resource \"aws_iam_role\" \"loader\" {\n      + arn                   = (known after apply)\n      + assume_role_policy    = jsonencode(\n            {\n              + Statement = [\n                  + {\n                      + Action    = \"sts:AssumeRole\"\n                      + Effect    = \"Allow\"\n                      + Principal = {\n                          + Service = \"glue.amazonaws.com\"\n                        }\n                    },\n                ]\n              + Version   = \"2012-10-17\"\n            }\n        )\n      + create_date           = (known after apply)\n      + force_detach_policies = false\n      + id                    = (known after apply)\n      + managed_policy_arns   = (known after apply)\n      + max_session_duration  = 3600\n      + name                  = \"brewline-loader\"\n      + name_prefix           = (known after apply)\n      + path                  = \"/\"\n      + tags                  = {\n          + \"team\" = \"data\"\n        }\n      + tags_all              = {\n          + \"team\" = \"data\"\n        }\n      + unique_id             = (known after apply)\n\n      + inline_policy (known after apply)\n    }\n\n  # aws_iam_role_policy.loader will be created\n  + resource \"aws_iam_role_policy\" \"loader\" {\n      + id          = (known after apply)\n      + name        = \"read-raw\"\n      + name_prefix = (known after apply)\n      + policy      = jsonencode(\n            {\n              + Statement = [\n                  + {\n                      + Action   = [\n                          + \"s3:ListBucket\",\n                          + \"s3:GetObject\",\n                        ]\n                      + Effect   = \"Allow\"\n                      + Resource = [\n                          + \"arn:aws:s3:::brewline-raw/*\",\n                          + \"arn:aws:s3:::brewline-raw\",\n                        ]\n                    },\n                ]\n              + Version   = \"2012-10-17\"\n            }\n        )\n      + role        = (known after apply)\n    }\n\nPlan: 2 to add, 0 to change, 0 to destroy.\naws_iam_role.loader: Creating...\naws_iam_role.loader: Creation complete [id=brewline-loader]\naws_iam_role_policy.loader: Creating...\naws_iam_role_policy.loader: Creation complete [id=brewline-loader:read-raw]\n\nApply complete! Resources: 2 added, 0 changed, 0 destroyed.\n\nOutputs:\n\nraw_bucket = \"brewline-raw\"",
  "apply_saved": "aws_iam_role.loader: Modifying... [id=brewline-loader]\naws_iam_role.loader: Modifications complete [id=brewline-loader]\n\nApply complete! Resources: 0 added, 1 changed, 0 destroyed.\n\nOutputs:\n\nraw_bucket = \"brewline-raw\"",
  "apply_stale": "Error: Saved plan is stale\n\nThe given plan file can no longer be applied because the state was changed by\nanother operation after the plan was created.",
  "case.count_clean": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n-/+ destroy and then create replacement\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.layer[1] must be replaced\n-/+ resource \"aws_s3_bucket\" \"layer\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      ~ arn                         = \"arn:aws:s3:::brewline-clean\" -> (known after apply)\n      ~ bucket                      = \"brewline-clean\" -> \"brewline-mart\" # forces replacement\n      ~ bucket_domain_name          = \"brewline-clean.s3.amazonaws.com\" -> (known after apply)\n      ~ bucket_namespace            = \"global\" -> (known after apply)\n      + bucket_prefix               = (known after apply)\n      ~ bucket_region               = \"eu-west-2\" -> (known after apply)\n      ~ bucket_regional_domain_name = \"brewline-clean.s3.eu-west-2.amazonaws.com\" -> (known after apply)\n      ~ hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> (known after apply)\n      ~ id                          = \"brewline-clean\" -> (known after apply)\n      ~ object_lock_enabled         = false -> (known after apply)\n      + policy                      = (known after apply)\n      + request_payer               = (known after apply)\n      - tags                        = {} -> null\n      ~ tags_all                    = {} -> (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ cors_rule (known after apply)\n\n      ~ grant (known after apply)\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      ~ lifecycle_rule (known after apply)\n\n      ~ logging (known after apply)\n\n      ~ object_lock_configuration (known after apply)\n\n      ~ replication_configuration (known after apply)\n\n      ~ server_side_encryption_configuration (known after apply)\n\n      ~ versioning (known after apply)\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n\n      ~ website (known after apply)\n    }\n\n  # aws_s3_bucket.layer[2] will be destroyed\n  # (because index [2] is out of range for count)\n  - resource \"aws_s3_bucket\" \"layer\" {\n      - arn                         = \"arn:aws:s3:::brewline-mart\" -> null\n      - bucket                      = \"brewline-mart\" -> null\n      - bucket_domain_name          = \"brewline-mart.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-mart.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-mart\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 1 to add, 0 to change, 2 to destroy.",
  "case.count_mart": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.layer[2] will be destroyed\n  # (because index [2] is out of range for count)\n  - resource \"aws_s3_bucket\" \"layer\" {\n      - arn                         = \"arn:aws:s3:::brewline-mart\" -> null\n      - bucket                      = \"brewline-mart\" -> null\n      - bucket_domain_name          = \"brewline-mart.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-mart.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-mart\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 0 to add, 0 to change, 1 to destroy.",
  "case.count_raw": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n-/+ destroy and then create replacement\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.layer[0] must be replaced\n-/+ resource \"aws_s3_bucket\" \"layer\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      ~ arn                         = \"arn:aws:s3:::brewline-raw\" -> (known after apply)\n      ~ bucket                      = \"brewline-raw\" -> \"brewline-clean\" # forces replacement\n      ~ bucket_domain_name          = \"brewline-raw.s3.amazonaws.com\" -> (known after apply)\n      ~ bucket_namespace            = \"global\" -> (known after apply)\n      + bucket_prefix               = (known after apply)\n      ~ bucket_region               = \"eu-west-2\" -> (known after apply)\n      ~ bucket_regional_domain_name = \"brewline-raw.s3.eu-west-2.amazonaws.com\" -> (known after apply)\n      ~ hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> (known after apply)\n      ~ id                          = \"brewline-raw\" -> (known after apply)\n      ~ object_lock_enabled         = false -> (known after apply)\n      + policy                      = (known after apply)\n      + request_payer               = (known after apply)\n      - tags                        = {} -> null\n      ~ tags_all                    = {} -> (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ cors_rule (known after apply)\n\n      ~ grant (known after apply)\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      ~ lifecycle_rule (known after apply)\n\n      ~ logging (known after apply)\n\n      ~ object_lock_configuration (known after apply)\n\n      ~ replication_configuration (known after apply)\n\n      ~ server_side_encryption_configuration (known after apply)\n\n      ~ versioning (known after apply)\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n\n      ~ website (known after apply)\n    }\n\n  # aws_s3_bucket.layer[1] must be replaced\n-/+ resource \"aws_s3_bucket\" \"layer\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      ~ arn                         = \"arn:aws:s3:::brewline-clean\" -> (known after apply)\n      ~ bucket                      = \"brewline-clean\" -> \"brewline-mart\" # forces replacement\n      ~ bucket_domain_name          = \"brewline-clean.s3.amazonaws.com\" -> (known after apply)\n      ~ bucket_namespace            = \"global\" -> (known after apply)\n      + bucket_prefix               = (known after apply)\n      ~ bucket_region               = \"eu-west-2\" -> (known after apply)\n      ~ bucket_regional_domain_name = \"brewline-clean.s3.eu-west-2.amazonaws.com\" -> (known after apply)\n      ~ hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> (known after apply)\n      ~ id                          = \"brewline-clean\" -> (known after apply)\n      ~ object_lock_enabled         = false -> (known after apply)\n      + policy                      = (known after apply)\n      + request_payer               = (known after apply)\n      - tags                        = {} -> null\n      ~ tags_all                    = {} -> (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ cors_rule (known after apply)\n\n      ~ grant (known after apply)\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      ~ lifecycle_rule (known after apply)\n\n      ~ logging (known after apply)\n\n      ~ object_lock_configuration (known after apply)\n\n      ~ replication_configuration (known after apply)\n\n      ~ server_side_encryption_configuration (known after apply)\n\n      ~ versioning (known after apply)\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n\n      ~ website (known after apply)\n    }\n\n  # aws_s3_bucket.layer[2] will be destroyed\n  # (because index [2] is out of range for count)\n  - resource \"aws_s3_bucket\" \"layer\" {\n      - arn                         = \"arn:aws:s3:::brewline-mart\" -> null\n      - bucket                      = \"brewline-mart\" -> null\n      - bucket_domain_name          = \"brewline-mart.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-mart.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-mart\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 2 to add, 0 to change, 3 to destroy.",
  "case.drift_deleted": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_glue_catalog_database.lake will be created\n  + resource \"aws_glue_catalog_database\" \"lake\" {\n      + arn          = (known after apply)\n      + catalog_id   = (known after apply)\n      + id           = (known after apply)\n      + location_uri = (known after apply)\n      + name         = \"brewline\"\n      + region       = \"eu-west-2\"\n      + tags_all     = (known after apply)\n\n      + create_table_default_permission (known after apply)\n    }\n\nPlan: 1 to add, 0 to change, 0 to destroy.",
  "case.drift_versioning": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  ~ update in-place\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket_versioning.raw will be updated in-place\n  ~ resource \"aws_s3_bucket_versioning\" \"raw\" {\n        id                    = \"brewline-raw\"\n        # (3 unchanged attributes hidden)\n\n      ~ versioning_configuration {\n          ~ status     = \"Suspended\" -> \"Enabled\"\n            # (1 unchanged attribute hidden)\n        }\n    }\n\nPlan: 0 to add, 1 to change, 0 to destroy.",
  "case.drop_db": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n\nTerraform will perform the following actions:\n\n  # aws_glue_catalog_database.lake will be destroyed\n  # (because aws_glue_catalog_database.lake is not in configuration)\n  - resource \"aws_glue_catalog_database\" \"lake\" {\n      - arn          = \"arn:aws:glue:eu-west-2:123456789012:database/brewline\" -> null\n      - catalog_id   = \"123456789012\" -> null\n      - id           = \"123456789012:brewline\" -> null\n      - name         = \"brewline\" -> null\n      - parameters   = {} -> null\n      - region       = \"eu-west-2\" -> null\n      - tags         = {} -> null\n      - tags_all     = {} -> null\n        # (2 unchanged attributes hidden)\n    }\n\nPlan: 0 to add, 0 to change, 1 to destroy.",
  "case.for_each_clean": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.layer[\"clean\"] will be destroyed\n  # (because key [\"clean\"] is not in for_each map)\n  - resource \"aws_s3_bucket\" \"layer\" {\n      - arn                         = \"arn:aws:s3:::brewline-clean\" -> null\n      - bucket                      = \"brewline-clean\" -> null\n      - bucket_domain_name          = \"brewline-clean.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-clean.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-clean\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 0 to add, 0 to change, 1 to destroy.",
  "case.for_each_mart": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.layer[\"mart\"] will be destroyed\n  # (because key [\"mart\"] is not in for_each map)\n  - resource \"aws_s3_bucket\" \"layer\" {\n      - arn                         = \"arn:aws:s3:::brewline-mart\" -> null\n      - bucket                      = \"brewline-mart\" -> null\n      - bucket_domain_name          = \"brewline-mart.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-mart.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-mart\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 0 to add, 0 to change, 1 to destroy.",
  "case.for_each_raw": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  - destroy\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.layer[\"raw\"] will be destroyed\n  # (because key [\"raw\"] is not in for_each map)\n  - resource \"aws_s3_bucket\" \"layer\" {\n      - arn                         = \"arn:aws:s3:::brewline-raw\" -> null\n      - bucket                      = \"brewline-raw\" -> null\n      - bucket_domain_name          = \"brewline-raw.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-raw.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-raw\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 0 to add, 0 to change, 1 to destroy.",
  "case.forget": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n\nTerraform will perform the following actions:\n\n # aws_glue_catalog_database.lake will no longer be managed by Terraform, but will not be destroyed\n # (destroy = false is set in the configuration)\n . resource \"aws_glue_catalog_database\" \"lake\" {\n        id           = \"123456789012:brewline\"\n        name         = \"brewline\"\n        tags         = {}\n        # (7 unchanged attributes hidden)\n    }\n\nPlan: 0 to add, 0 to change, 0 to destroy.\n\nWarning: Some objects will no longer be managed by Terraform\n\nIf you apply this plan, Terraform will discard its tracking information for\nthe following objects, but it will not delete them:\n - aws_glue_catalog_database.lake\n\nAfter applying this plan, Terraform will no longer manage these objects. You\nwill need to import them into Terraform to manage them again.",
  "case.import": "aws_s3_bucket.legacy: Preparing import... [id=brewline-legacy]\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.legacy will be imported\n    resource \"aws_s3_bucket\" \"legacy\" {\n        acceleration_status         = null\n        arn                         = \"arn:aws:s3:::brewline-legacy\"\n        bucket                      = \"brewline-legacy\"\n        bucket_domain_name          = \"brewline-legacy.s3.amazonaws.com\"\n        bucket_namespace            = \"global\"\n        bucket_prefix               = null\n        bucket_region               = \"eu-west-2\"\n        bucket_regional_domain_name = \"brewline-legacy.s3.eu-west-2.amazonaws.com\"\n        force_destroy               = false\n        hosted_zone_id              = \"Z3GKZC51ZF0DB4\"\n        id                          = \"brewline-legacy\"\n        object_lock_enabled         = false\n        policy                      = null\n        region                      = \"eu-west-2\"\n        request_payer               = null\n        tags                        = {}\n        tags_all                    = {}\n\n        grant {\n            id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\"\n            permissions = [\n                \"FULL_CONTROL\",\n            ]\n            type        = \"CanonicalUser\"\n            uri         = null\n        }\n\n        versioning {\n            enabled    = false\n            mfa_delete = false\n        }\n    }\n\nPlan: 1 to import, 0 to add, 0 to change, 0 to destroy.",
  "case.moved": "Terraform will perform the following actions:\n\n  # aws_s3_bucket.landing has moved to aws_s3_bucket.inbox\n    resource \"aws_s3_bucket\" \"inbox\" {\n        id                          = \"brewline-landing\"\n        tags                        = {}\n        # (15 unchanged attributes hidden)\n\n        # (2 unchanged blocks hidden)\n    }\n\nPlan: 0 to add, 0 to change, 0 to destroy.",
  "case.rename": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  ~ update in-place\n-/+ destroy and then create replacement\n <= read (data resources)\n\nTerraform will perform the following actions:\n\n  # data.aws_iam_policy_document.read_raw will be read during apply\n  # (config refers to values not yet known)\n <= data \"aws_iam_policy_document\" \"read_raw\" {\n      + id            = (known after apply)\n      + json          = (known after apply)\n      + minified_json = (known after apply)\n\n      + statement {\n          + actions   = [\n              + \"s3:GetObject\",\n              + \"s3:ListBucket\",\n            ]\n          + resources = [\n              + (known after apply),\n              + (known after apply),\n            ]\n        }\n    }\n\n  # aws_iam_role_policy.loader will be updated in-place\n  ~ resource \"aws_iam_role_policy\" \"loader\" {\n        id          = \"brewline-loader:read-raw\"\n        name        = \"read-raw\"\n      ~ policy      = jsonencode(\n            {\n              - Statement = [\n                  - {\n                      - Action   = [\n                          - \"s3:ListBucket\",\n                          - \"s3:GetObject\",\n                        ]\n                      - Effect   = \"Allow\"\n                      - Resource = [\n                          - \"arn:aws:s3:::brewline-raw/*\",\n                          - \"arn:aws:s3:::brewline-raw\",\n                        ]\n                    },\n                ]\n              - Version   = \"2012-10-17\"\n            }\n        ) -> (known after apply)\n        # (2 unchanged attributes hidden)\n    }\n\n  # aws_s3_bucket.raw must be replaced\n-/+ resource \"aws_s3_bucket\" \"raw\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      ~ arn                         = \"arn:aws:s3:::brewline-raw\" -> (known after apply)\n      ~ bucket                      = \"brewline-raw\" -> \"brewline-raw-v2\" # forces replacement\n      ~ bucket_domain_name          = \"brewline-raw.s3.amazonaws.com\" -> (known after apply)\n      ~ bucket_namespace            = \"global\" -> (known after apply)\n      + bucket_prefix               = (known after apply)\n      ~ bucket_region               = \"eu-west-2\" -> (known after apply)\n      ~ bucket_regional_domain_name = \"brewline-raw.s3.eu-west-2.amazonaws.com\" -> (known after apply)\n      ~ hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> (known after apply)\n      ~ id                          = \"brewline-raw\" -> (known after apply)\n      ~ object_lock_enabled         = false -> (known after apply)\n      + policy                      = (known after apply)\n      + request_payer               = (known after apply)\n      - tags                        = {} -> null\n      ~ tags_all                    = {} -> (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ cors_rule (known after apply)\n\n      ~ grant (known after apply)\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      ~ lifecycle_rule (known after apply)\n\n      ~ logging (known after apply)\n\n      ~ object_lock_configuration (known after apply)\n\n      ~ replication_configuration (known after apply)\n\n      ~ server_side_encryption_configuration (known after apply)\n\n      ~ versioning (known after apply)\n      - versioning {\n          - enabled    = true -> null\n          - mfa_delete = false -> null\n        }\n\n      ~ website (known after apply)\n    }\n\n  # aws_s3_bucket_public_access_block.raw must be replaced\n-/+ resource \"aws_s3_bucket_public_access_block\" \"raw\" {\n      ~ bucket                  = \"brewline-raw\" -> (known after apply) # forces replacement\n      ~ id                      = \"brewline-raw\" -> (known after apply)\n        # (5 unchanged attributes hidden)\n    }\n\n  # aws_s3_bucket_versioning.raw must be replaced\n-/+ resource \"aws_s3_bucket_versioning\" \"raw\" {\n      ~ bucket                = \"brewline-raw\" -> (known after apply) # forces replacement\n      ~ id                    = \"brewline-raw\" -> (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ versioning_configuration {\n          ~ mfa_delete = \"Disabled\" -> (known after apply)\n            # (1 unchanged attribute hidden)\n        }\n    }\n\nPlan: 3 to add, 1 to change, 3 to destroy.\n\nChanges to Outputs:\n  ~ raw_bucket = \"brewline-raw\" -> \"brewline-raw-v2\"",
  "case.rename_cbd": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  ~ update in-place\n-/+ destroy and then create replacement\n+/- create replacement and then destroy\n <= read (data resources)\n\nTerraform will perform the following actions:\n\n  # data.aws_iam_policy_document.read_raw will be read during apply\n  # (config refers to values not yet known)\n <= data \"aws_iam_policy_document\" \"read_raw\" {\n      + id            = (known after apply)\n      + json          = (known after apply)\n      + minified_json = (known after apply)\n\n      + statement {\n          + actions   = [\n              + \"s3:GetObject\",\n              + \"s3:ListBucket\",\n            ]\n          + resources = [\n              + (known after apply),\n              + (known after apply),\n            ]\n        }\n    }\n\n  # aws_iam_role_policy.loader will be updated in-place\n  ~ resource \"aws_iam_role_policy\" \"loader\" {\n        id          = \"brewline-loader:read-raw\"\n        name        = \"read-raw\"\n      ~ policy      = jsonencode(\n            {\n              - Statement = [\n                  - {\n                      - Action   = [\n                          - \"s3:ListBucket\",\n                          - \"s3:GetObject\",\n                        ]\n                      - Effect   = \"Allow\"\n                      - Resource = [\n                          - \"arn:aws:s3:::brewline-raw/*\",\n                          - \"arn:aws:s3:::brewline-raw\",\n                        ]\n                    },\n                ]\n              - Version   = \"2012-10-17\"\n            }\n        ) -> (known after apply)\n        # (2 unchanged attributes hidden)\n    }\n\n  # aws_s3_bucket.raw must be replaced\n+/- resource \"aws_s3_bucket\" \"raw\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      ~ arn                         = \"arn:aws:s3:::brewline-raw\" -> (known after apply)\n      ~ bucket                      = \"brewline-raw\" -> \"brewline-raw-v2\" # forces replacement\n      ~ bucket_domain_name          = \"brewline-raw.s3.amazonaws.com\" -> (known after apply)\n      ~ bucket_namespace            = \"global\" -> (known after apply)\n      + bucket_prefix               = (known after apply)\n      ~ bucket_region               = \"eu-west-2\" -> (known after apply)\n      ~ bucket_regional_domain_name = \"brewline-raw.s3.eu-west-2.amazonaws.com\" -> (known after apply)\n      ~ hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> (known after apply)\n      ~ id                          = \"brewline-raw\" -> (known after apply)\n      ~ object_lock_enabled         = false -> (known after apply)\n      + policy                      = (known after apply)\n      + request_payer               = (known after apply)\n      - tags                        = {} -> null\n      ~ tags_all                    = {} -> (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ cors_rule (known after apply)\n\n      ~ grant (known after apply)\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      ~ lifecycle_rule (known after apply)\n\n      ~ logging (known after apply)\n\n      ~ object_lock_configuration (known after apply)\n\n      ~ replication_configuration (known after apply)\n\n      ~ server_side_encryption_configuration (known after apply)\n\n      ~ versioning (known after apply)\n      - versioning {\n          - enabled    = true -> null\n          - mfa_delete = false -> null\n        }\n\n      ~ website (known after apply)\n    }\n\n  # aws_s3_bucket_public_access_block.raw must be replaced\n-/+ resource \"aws_s3_bucket_public_access_block\" \"raw\" {\n      ~ bucket                  = \"brewline-raw\" -> (known after apply) # forces replacement\n      ~ id                      = \"brewline-raw\" -> (known after apply)\n        # (5 unchanged attributes hidden)\n    }\n\n  # aws_s3_bucket_versioning.raw must be replaced\n-/+ resource \"aws_s3_bucket_versioning\" \"raw\" {\n      ~ bucket                = \"brewline-raw\" -> (known after apply) # forces replacement\n      ~ id                    = \"brewline-raw\" -> (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ versioning_configuration {\n          ~ mfa_delete = \"Disabled\" -> (known after apply)\n            # (1 unchanged attribute hidden)\n        }\n    }\n\nPlan: 3 to add, 1 to change, 3 to destroy.\n\nChanges to Outputs:\n  ~ raw_bucket = \"brewline-raw\" -> \"brewline-raw-v2\"",
  "case.rename_code": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n  - destroy\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.inbox will be created\n  + resource \"aws_s3_bucket\" \"inbox\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      + arn                         = (known after apply)\n      + bucket                      = \"brewline-landing\"\n      + bucket_domain_name          = (known after apply)\n      + bucket_namespace            = (known after apply)\n      + bucket_prefix               = (known after apply)\n      + bucket_region               = (known after apply)\n      + bucket_regional_domain_name = (known after apply)\n      + force_destroy               = false\n      + hosted_zone_id              = (known after apply)\n      + id                          = (known after apply)\n      + object_lock_enabled         = (known after apply)\n      + policy                      = (known after apply)\n      + region                      = \"eu-west-2\"\n      + request_payer               = (known after apply)\n      + tags_all                    = (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n\n      + cors_rule (known after apply)\n\n      + grant (known after apply)\n\n      + lifecycle_rule (known after apply)\n\n      + logging (known after apply)\n\n      + object_lock_configuration (known after apply)\n\n      + replication_configuration (known after apply)\n\n      + server_side_encryption_configuration (known after apply)\n\n      + versioning (known after apply)\n\n      + website (known after apply)\n    }\n\n  # aws_s3_bucket.landing will be destroyed\n  # (because aws_s3_bucket.landing is not in configuration)\n  - resource \"aws_s3_bucket\" \"landing\" {\n      - arn                         = \"arn:aws:s3:::brewline-landing\" -> null\n      - bucket                      = \"brewline-landing\" -> null\n      - bucket_domain_name          = \"brewline-landing.s3.amazonaws.com\" -> null\n      - bucket_namespace            = \"global\" -> null\n      - bucket_region               = \"eu-west-2\" -> null\n      - bucket_regional_domain_name = \"brewline-landing.s3.eu-west-2.amazonaws.com\" -> null\n      - force_destroy               = false -> null\n      - hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> null\n      - id                          = \"brewline-landing\" -> null\n      - object_lock_enabled         = false -> null\n      - region                      = \"eu-west-2\" -> null\n      - tags                        = {} -> null\n      - tags_all                    = {} -> null\n        # (4 unchanged attributes hidden)\n\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      - versioning {\n          - enabled    = false -> null\n          - mfa_delete = false -> null\n        }\n    }\n\nPlan: 1 to add, 0 to change, 1 to destroy.",
  "case.rename_guarded": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n-/+ destroy and then create replacement\n\nTerraform planned the following actions, but then encountered a problem:\n\n  # aws_s3_bucket.raw must be replaced\n-/+ resource \"aws_s3_bucket\" \"raw\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      ~ arn                         = \"arn:aws:s3:::brewline-raw\" -> (known after apply)\n      ~ bucket                      = \"brewline-raw\" -> \"brewline-raw-v2\" # forces replacement\n      ~ bucket_domain_name          = \"brewline-raw.s3.amazonaws.com\" -> (known after apply)\n      ~ bucket_namespace            = \"global\" -> (known after apply)\n      + bucket_prefix               = (known after apply)\n      ~ bucket_region               = \"eu-west-2\" -> (known after apply)\n      ~ bucket_regional_domain_name = \"brewline-raw.s3.eu-west-2.amazonaws.com\" -> (known after apply)\n      ~ hosted_zone_id              = \"Z3GKZC51ZF0DB4\" -> (known after apply)\n      ~ id                          = \"brewline-raw\" -> (known after apply)\n      ~ object_lock_enabled         = false -> (known after apply)\n      + policy                      = (known after apply)\n      + request_payer               = (known after apply)\n      - tags                        = {} -> null\n      ~ tags_all                    = {} -> (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n        # (2 unchanged attributes hidden)\n\n      ~ cors_rule (known after apply)\n\n      ~ grant (known after apply)\n      - grant {\n          - id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\" -> null\n          - permissions = [\n              - \"FULL_CONTROL\",\n            ] -> null\n          - type        = \"CanonicalUser\" -> null\n            # (1 unchanged attribute hidden)\n        }\n\n      ~ lifecycle_rule (known after apply)\n\n      ~ logging (known after apply)\n\n      ~ object_lock_configuration (known after apply)\n\n      ~ replication_configuration (known after apply)\n\n      ~ server_side_encryption_configuration (known after apply)\n\n      ~ versioning (known after apply)\n      - versioning {\n          - enabled    = true -> null\n          - mfa_delete = false -> null\n        }\n\n      ~ website (known after apply)\n    }\n\nPlan: 1 to add, 0 to change, 1 to destroy.\n\n\nError: Instance cannot be destroyed\n\n  on lake.tf line 1:\n   1: resource \"aws_s3_bucket\" \"raw\" {\n\nResource aws_s3_bucket.raw has lifecycle.prevent_destroy set, but the plan\ncalls for this resource to be destroyed. To avoid this error and continue\nwith the plan, either disable lifecycle.prevent_destroy or reduce the scope\nof the plan using the -target option.",
  "case.tag": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  ~ update in-place\n\nTerraform will perform the following actions:\n\n  # aws_iam_role.loader will be updated in-place\n  ~ resource \"aws_iam_role\" \"loader\" {\n        id                    = \"brewline-loader\"\n        name                  = \"brewline-loader\"\n      ~ tags                  = {\n          ~ \"team\" = \"data\" -> \"data-platform\"\n        }\n      ~ tags_all              = {\n          ~ \"team\" = \"data\" -> \"data-platform\"\n        }\n        # (11 unchanged attributes hidden)\n\n        # (1 unchanged block hidden)\n    }\n\nPlan: 0 to add, 1 to change, 0 to destroy.",
  "fmt": "messy.tf\n--- old/messy.tf\n+++ new/messy.tf\n@@ -1,4 +1,4 @@\n resource \"aws_s3_bucket\" \"scratch\" {\n-bucket=\"brewline-scratch\"\n-      force_destroy =   true\n+  bucket        = \"brewline-scratch\"\n+  force_destroy = true\n }",
  "generated": "# __generated__ by Terraform\n# Please review these resources and move them into your main configuration files.\n\n# __generated__ by Terraform\nresource \"aws_s3_bucket\" \"legacy\" {\n  arn                         = \"arn:aws:s3:::brewline-legacy\"\n  bucket                      = \"brewline-legacy\"\n  bucket_domain_name          = \"brewline-legacy.s3.amazonaws.com\"\n  bucket_namespace            = \"global\"\n  bucket_prefix               = \"\"\n  bucket_region               = \"eu-west-2\"\n  bucket_regional_domain_name = \"brewline-legacy.s3.eu-west-2.amazonaws.com\"\n  force_destroy               = false\n  hosted_zone_id              = \"Z3GKZC51ZF0DB4\"\n  id                          = \"brewline-legacy\"\n  object_lock_enabled         = false\n  region                      = \"eu-west-2\"\n  tags                        = {}\n  tags_all                    = {}\n  grant {\n    id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\"\n    permissions = [\"FULL_CONTROL\"]\n    type        = \"CanonicalUser\"\n    uri         = \"\"\n  }\n  versioning {\n    enabled    = false\n    mfa_delete = false\n  }\n}",
  "heal": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_glue_catalog_database.lake will be created\n  + resource \"aws_glue_catalog_database\" \"lake\" {\n      + arn          = (known after apply)\n      + catalog_id   = (known after apply)\n      + id           = (known after apply)\n      + location_uri = (known after apply)\n      + name         = \"brewline\"\n      + region       = \"eu-west-2\"\n      + tags_all     = (known after apply)\n\n      + create_table_default_permission (known after apply)\n    }\n\nPlan: 1 to add, 0 to change, 0 to destroy.\naws_glue_catalog_database.lake: Creating...\naws_glue_catalog_database.lake: Creation complete [id=123456789012:brewline]\n\nApply complete! Resources: 1 added, 0 changed, 0 destroyed.\n\nOutputs:\n\nraw_bucket = \"brewline-raw\"",
  "heal_plan": "No changes. Your infrastructure matches the configuration.\n\nTerraform has compared your real infrastructure against your configuration\nand found no differences, so no changes are needed.",
  "import_after": "No changes. Your infrastructure matches the configuration.\n\nTerraform has compared your real infrastructure against your configuration\nand found no differences, so no changes are needed.",
  "import_apply": "aws_s3_bucket.legacy: Preparing import... [id=brewline-legacy]\n\nTerraform will perform the following actions:\n\n  # aws_s3_bucket.legacy will be imported\n    resource \"aws_s3_bucket\" \"legacy\" {\n        acceleration_status         = null\n        arn                         = \"arn:aws:s3:::brewline-legacy\"\n        bucket                      = \"brewline-legacy\"\n        bucket_domain_name          = \"brewline-legacy.s3.amazonaws.com\"\n        bucket_namespace            = \"global\"\n        bucket_prefix               = null\n        bucket_region               = \"eu-west-2\"\n        bucket_regional_domain_name = \"brewline-legacy.s3.eu-west-2.amazonaws.com\"\n        force_destroy               = false\n        hosted_zone_id              = \"Z3GKZC51ZF0DB4\"\n        id                          = \"brewline-legacy\"\n        object_lock_enabled         = false\n        policy                      = null\n        region                      = \"eu-west-2\"\n        request_payer               = null\n        tags                        = {}\n        tags_all                    = {}\n\n        grant {\n            id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\"\n            permissions = [\n                \"FULL_CONTROL\",\n            ]\n            type        = \"CanonicalUser\"\n            uri         = null\n        }\n\n        versioning {\n            enabled    = false\n            mfa_delete = false\n        }\n    }\n\nPlan: 1 to import, 0 to add, 0 to change, 0 to destroy.\naws_s3_bucket.legacy: Importing... [id=brewline-legacy]\naws_s3_bucket.legacy: Import complete [id=brewline-legacy]\n\nApply complete! Resources: 1 imported, 0 added, 0 changed, 0 destroyed.",
  "import_generate": "aws_s3_bucket.legacy: Preparing import... [id=brewline-legacy]\n\nPlanning failed. Terraform encountered an error while generating this plan.\n\n\nWarning: Config generation is experimental\n\nGenerating configuration during import is currently experimental, and the\ngenerated configuration format may change in future versions.\n\nWarning: Argument is deprecated\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 1:\n  (source code not available)\n\nversioning is deprecated. Use the aws_s3_bucket_versioning resource instead.\n\n(and one more similar warning elsewhere)\n\nWarning: Argument is computed\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 14:\n  (source code not available)\n\nThis attribute is meant to be set only by the provider. The provider accepted\na configured value by mistake, and configuring it isn't supported. Remove it\nfrom your configuration. A future version of the provider will reject it.\n\n\nError: Value for unconfigurable attribute\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 1:\n  (source code not available)\n\nCan't configure a value for \"arn\": its value will be decided automatically\nbased on the result of applying this configuration.\n\nError: Conflicting configuration arguments\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 2:\n  (source code not available)\n\n\"bucket\": conflicts with bucket_prefix\n\nError: Value for unconfigurable attribute\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 3:\n  (source code not available)\n\nCan't configure a value for \"bucket_domain_name\": its value will be decided\nautomatically based on the result of applying this configuration.\n\nError: Conflicting configuration arguments\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 5:\n  (source code not available)\n\n\"bucket_prefix\": conflicts with bucket\n\nError: Value for unconfigurable attribute\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 6:\n  (source code not available)\n\nCan't configure a value for \"bucket_region\": its value will be decided\nautomatically based on the result of applying this configuration.\n\nError: Value for unconfigurable attribute\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 7:\n  (source code not available)\n\nCan't configure a value for \"bucket_regional_domain_name\": its value will be\ndecided automatically based on the result of applying this configuration.\n\nError: Value for unconfigurable attribute\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 9:\n  (source code not available)\n\nCan't configure a value for \"hosted_zone_id\": its value will be decided\nautomatically based on the result of applying this configuration.\n\nError: Invalid or unknown key\n\n  with aws_s3_bucket.legacy,\n  on generated.tf line 10:\n  (source code not available)",
  "init": "Initializing the backend...\n\nInitializing provider plugins...\n- Finding hashicorp/aws versions matching \"~> 6.0\"...\n- Finding hashicorp/random versions matching \"~> 3.0\"...\n- Installing hashicorp/aws v6.75.0...\n- Installed hashicorp/aws v6.75.0 (unauthenticated)\n- Installing hashicorp/random v3.9.1...\n- Installed hashicorp/random v3.9.1 (unauthenticated)\n\nTerraform has created a lock file .terraform.lock.hcl to record the provider\nselections it made above. Include this file in your version control repository\nso that Terraform can guarantee to make the same selections by default when\nyou run \"terraform init\" in the future.\n\n\nWarning: Incomplete lock file information for providers\n\nDue to your customized provider installation methods, Terraform was forced to\ncalculate lock file checksums locally for the following providers:\n  - hashicorp/aws\n  - hashicorp/random\n\nThe current .terraform.lock.hcl file only includes checksums for linux_amd64,\nso Terraform running on another platform will fail to install these\nproviders.\n\nTo calculate additional checksums for another platform, run:\n  terraform providers lock -platform=linux_amd64\n(where linux_amd64 is the platform to generate)\nTerraform has been successfully initialized!",
  "init_modules": "Initializing the backend...\n\nInitializing modules...\n- dataset in modules/dataset\n\nInitializing provider plugins...\n- Reusing version 6.75.0 of hashicorp/aws from the dependency lock file\n- Reusing version 3.9.1 of hashicorp/random from the dependency lock file\n- Using hashicorp/aws v6.75.0 from the shared cache directory\n- Using hashicorp/random v3.9.1 from the shared cache directory\n\nTerraform has been successfully initialized!",
  "layers_count_state": "aws_s3_bucket.layer[0]\naws_s3_bucket.layer[1]\naws_s3_bucket.layer[2]",
  "layers_for_each_state": "aws_s3_bucket.layer[\"clean\"]\naws_s3_bucket.layer[\"mart\"]\naws_s3_bucket.layer[\"raw\"]",
  "lock_error": "Error: Error acquiring the state lock\n\nError message: operation error S3: PutObject, https response error\nStatusCode: 412, RequestID: <request id>, HostID: <host id>,\napi error PreconditionFailed: At least one of the pre-conditions you\nspecified did not hold\nLock Info:\n  ID:        <id>\n  Path:      brewline-tfstate/lake/terraform.tfstate\n  Operation: OperationTypeApply\n  Who:       <user@host>\n  Version:   1.17.3\n  Created:   <time>\n  Info:\n\n\nTerraform acquires a state lock to protect the state from being written\nby multiple users at the same time. Please resolve the issue above and try\nagain. For most commands, you can disable locking with the \"-lock=false\"\nflag, but this is not recommended.",
  "lock_first_apply": "aws_s3_bucket.raw: Refreshing state... [id=brewline-raw]\naws_glue_catalog_database.lake: Refreshing state... [id=123456789012:brewline]\naws_s3_bucket_versioning.raw: Refreshing state... [id=brewline-raw]\naws_s3_bucket_public_access_block.raw: Refreshing state... [id=brewline-raw]\n\nTerraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # terraform_data.slow will be created\n  + resource \"terraform_data\" \"slow\" {\n      + id = (known after apply)\n    }\n\nPlan: 1 to add, 0 to change, 0 to destroy.\nterraform_data.slow: Creating...\nterraform_data.slow: Provisioning with 'local-exec'...\nterraform_data.slow (local-exec): Executing: [\"/bin/sh\" \"-c\" \"sleep 25\"]\nterraform_data.slow: Creation complete [id=<id>]\n\nApply complete! Resources: 1 added, 0 changed, 0 destroyed.\n\nOutputs:\n\nraw_bucket = \"brewline-raw\"",
  "lock_object": "{\n  \"ID\": \"<id>\",\n  \"Operation\": \"OperationTypeApply\",\n  \"Info\": \"\",\n  \"Who\": \"<user@host>\",\n  \"Version\": \"1.17.3\",\n  \"Created\": \"<time>\",\n  \"Path\": \"brewline-tfstate/lake/terraform.tfstate\"\n}",
  "lockfile": "# This file is maintained automatically by \"terraform init\".\n# Manual edits may be lost in future updates.\n\nprovider \"registry.terraform.io/hashicorp/aws\" {\n  version     = \"6.75.0\"\n  constraints = \"~> 6.0\"\n  hashes = [\n    \"h1:/FPftqWq3R9DtdAAJ4i5E9xT6H8i1VIrvueU4alm0EY=\",\n  ]\n}\n\nprovider \"registry.terraform.io/hashicorp/random\" {\n  version     = \"3.9.1\"\n  constraints = \"~> 3.0\"\n  hashes = [\n    \"h1:g40qr7yDmIpaur4SsK5BcOda3HSo1RJ6zHVMqN4EJ+0=\",\n  ]\n}",
  "migrate": "Initializing the backend...\n\nSuccessfully configured the backend \"s3\"! Terraform will automatically\nuse this backend unless the backend configuration changes.\n\nInitializing provider plugins...\n- Reusing version 3.9.1 of hashicorp/random from the dependency lock file\n- Reusing version 6.75.0 of hashicorp/aws from the dependency lock file\n- Using previously-installed hashicorp/random v3.9.1\n- Using previously-installed hashicorp/aws v6.75.0\n\nTerraform has been successfully initialized!",
  "plan_again": "aws_glue_catalog_database.lake: Refreshing state... [id=123456789012:brewline]\naws_s3_bucket.raw: Refreshing state... [id=brewline-raw]\naws_s3_bucket_public_access_block.raw: Refreshing state... [id=brewline-raw]\naws_s3_bucket_versioning.raw: Refreshing state... [id=brewline-raw]\n\nNo changes. Your infrastructure matches the configuration.\n\nTerraform has compared your real infrastructure against your configuration\nand found no differences, so no changes are needed.",
  "plan_first": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_glue_catalog_database.lake will be created\n  + resource \"aws_glue_catalog_database\" \"lake\" {\n      + arn          = (known after apply)\n      + catalog_id   = (known after apply)\n      + id           = (known after apply)\n      + location_uri = (known after apply)\n      + name         = \"brewline\"\n      + region       = \"eu-west-2\"\n      + tags_all     = (known after apply)\n\n      + create_table_default_permission (known after apply)\n    }\n\n  # aws_s3_bucket.raw will be created\n  + resource \"aws_s3_bucket\" \"raw\" {\n      + acceleration_status         = (known after apply)\n      + acl                         = (known after apply)\n      + arn                         = (known after apply)\n      + bucket                      = \"brewline-raw\"\n      + bucket_domain_name          = (known after apply)\n      + bucket_namespace            = (known after apply)\n      + bucket_prefix               = (known after apply)\n      + bucket_region               = (known after apply)\n      + bucket_regional_domain_name = (known after apply)\n      + force_destroy               = false\n      + hosted_zone_id              = (known after apply)\n      + id                          = (known after apply)\n      + object_lock_enabled         = (known after apply)\n      + policy                      = (known after apply)\n      + region                      = \"eu-west-2\"\n      + request_payer               = (known after apply)\n      + tags_all                    = (known after apply)\n      + website_domain              = (known after apply)\n      + website_endpoint            = (known after apply)\n\n      + cors_rule (known after apply)\n\n      + grant (known after apply)\n\n      + lifecycle_rule (known after apply)\n\n      + logging (known after apply)\n\n      + object_lock_configuration (known after apply)\n\n      + replication_configuration (known after apply)\n\n      + server_side_encryption_configuration (known after apply)\n\n      + versioning (known after apply)\n\n      + website (known after apply)\n    }\n\n  # aws_s3_bucket_public_access_block.raw will be created\n  + resource \"aws_s3_bucket_public_access_block\" \"raw\" {\n      + block_public_acls       = true\n      + block_public_policy     = true\n      + bucket                  = (known after apply)\n      + id                      = (known after apply)\n      + ignore_public_acls      = true\n      + region                  = \"eu-west-2\"\n      + restrict_public_buckets = true\n    }\n\n  # aws_s3_bucket_versioning.raw will be created\n  + resource \"aws_s3_bucket_versioning\" \"raw\" {\n      + bucket = (known after apply)\n      + id     = (known after apply)\n      + region = \"eu-west-2\"\n\n      + versioning_configuration {\n          + mfa_delete = (known after apply)\n          + status     = \"Enabled\"\n        }\n    }\n\nPlan: 4 to add, 0 to change, 0 to destroy.\n\nChanges to Outputs:\n  + raw_bucket = \"brewline-raw\"",
  "plan_loader": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_iam_role.loader will be created\n  + resource \"aws_iam_role\" \"loader\" {\n      + arn                   = (known after apply)\n      + assume_role_policy    = jsonencode(\n            {\n              + Statement = [\n                  + {\n                      + Action    = \"sts:AssumeRole\"\n                      + Effect    = \"Allow\"\n                      + Principal = {\n                          + Service = \"glue.amazonaws.com\"\n                        }\n                    },\n                ]\n              + Version   = \"2012-10-17\"\n            }\n        )\n      + create_date           = (known after apply)\n      + force_detach_policies = false\n      + id                    = (known after apply)\n      + managed_policy_arns   = (known after apply)\n      + max_session_duration  = 3600\n      + name                  = \"brewline-loader\"\n      + name_prefix           = (known after apply)\n      + path                  = \"/\"\n      + tags                  = {\n          + \"team\" = \"data\"\n        }\n      + tags_all              = {\n          + \"team\" = \"data\"\n        }\n      + unique_id             = (known after apply)\n\n      + inline_policy (known after apply)\n    }\n\n  # aws_iam_role_policy.loader will be created\n  + resource \"aws_iam_role_policy\" \"loader\" {\n      + id          = (known after apply)\n      + name        = \"read-raw\"\n      + name_prefix = (known after apply)\n      + policy      = jsonencode(\n            {\n              + Statement = [\n                  + {\n                      + Action   = [\n                          + \"s3:ListBucket\",\n                          + \"s3:GetObject\",\n                        ]\n                      + Effect   = \"Allow\"\n                      + Resource = [\n                          + \"arn:aws:s3:::brewline-raw/*\",\n                          + \"arn:aws:s3:::brewline-raw\",\n                        ]\n                    },\n                ]\n              + Version   = \"2012-10-17\"\n            }\n        )\n      + role        = (known after apply)\n    }\n\nPlan: 2 to add, 0 to change, 0 to destroy.",
  "refresh_only": "Note: Objects have changed outside of Terraform\n\nTerraform detected the following changes made outside of Terraform since the\nlast \"terraform apply\" which may have affected this plan:\n\n  # aws_iam_role.loader has changed\n  ~ resource \"aws_iam_role\" \"loader\" {\n        id                    = \"brewline-loader\"\n        name                  = \"brewline-loader\"\n        tags                  = {\n            \"team\" = \"data\"\n        }\n        # (12 unchanged attributes hidden)\n\n      + inline_policy {\n          + name   = \"read-raw\"\n          + policy = jsonencode(\n                {\n                  + Statement = [\n                      + {\n                          + Action   = [\n                              + \"s3:ListBucket\",\n                              + \"s3:GetObject\",\n                            ]\n                          + Effect   = \"Allow\"\n                          + Resource = [\n                              + \"arn:aws:s3:::brewline-raw/*\",\n                              + \"arn:aws:s3:::brewline-raw\",\n                            ]\n                        },\n                    ]\n                  + Version   = \"2012-10-17\"\n                }\n            )\n        }\n    }\n\n  # aws_s3_bucket.raw has changed\n  ~ resource \"aws_s3_bucket\" \"raw\" {\n        id                          = \"brewline-raw\"\n        tags                        = {}\n        # (15 unchanged attributes hidden)\n\n      ~ versioning {\n          ~ enabled    = true -> false\n            # (1 unchanged attribute hidden)\n        }\n\n        # (1 unchanged block hidden)\n    }\n\n  # aws_s3_bucket_versioning.raw has changed\n  ~ resource \"aws_s3_bucket_versioning\" \"raw\" {\n        id                    = \"brewline-raw\"\n        # (3 unchanged attributes hidden)\n\n      ~ versioning_configuration {\n          ~ status     = \"Enabled\" -> \"Suspended\"\n            # (1 unchanged attribute hidden)\n        }\n    }\n\n\nThis is a refresh-only plan, so Terraform will not take any actions to undo\nthese. If you were expecting these changes then you can apply this plan to\nrecord the updated values in the Terraform state without changing any remote\nobjects.",
  "secret_generated_apply": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_secretsmanager_secret.warehouse will be created\n  + resource \"aws_secretsmanager_secret\" \"warehouse\" {\n      + arn                            = (known after apply)\n      + force_overwrite_replica_secret = false\n      + id                             = (known after apply)\n      + name                           = \"brewline/warehouse\"\n      + name_prefix                    = (known after apply)\n      + policy                         = (known after apply)\n      + recovery_window_in_days        = 30\n      + region                         = \"eu-west-2\"\n      + tags_all                       = (known after apply)\n    }\n\n  # aws_secretsmanager_secret_version.warehouse will be created\n  + resource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n      + arn                  = (known after apply)\n      + has_secret_string_wo = (known after apply)\n      + id                   = (known after apply)\n      + region               = \"eu-west-2\"\n      + secret_arn           = (known after apply)\n      + secret_id            = (known after apply)\n      + secret_string        = (sensitive value)\n      + secret_string_wo     = (write-only attribute)\n      + version_id           = (known after apply)\n      + version_stages       = (known after apply)\n    }\n\n  # random_password.warehouse will be created\n  + resource \"random_password\" \"warehouse\" {\n      + bcrypt_hash = (sensitive value)\n      + id          = (known after apply)\n      + length      = 20\n      + lower       = true\n      + min_lower   = 0\n      + min_numeric = 0\n      + min_special = 0\n      + min_upper   = 0\n      + number      = true\n      + numeric     = true\n      + result      = (sensitive value)\n      + special     = true\n      + upper       = true\n    }\n\nPlan: 3 to add, 0 to change, 0 to destroy.\n\nChanges to Outputs:\n  + warehouse_password = (sensitive value)\nrandom_password.warehouse: Creating...\nrandom_password.warehouse: Creation complete [id=none]\naws_secretsmanager_secret.warehouse: Creating...\naws_secretsmanager_secret.warehouse: Creation complete [id=arn:aws:secretsmanager:eu-west-2:123456789012:secret:brewline/warehouse-<suffix>]\naws_secretsmanager_secret_version.warehouse: Creating...\naws_secretsmanager_secret_version.warehouse: Creation complete [id=arn:aws:secretsmanager:eu-west-2:123456789012:secret:brewline/warehouse-<suffix>|terraform-<id>]\n\nApply complete! Resources: 3 added, 0 changed, 0 destroyed.\n\nOutputs:\n\nwarehouse_password = <sensitive>",
  "secret_generated_plan": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_secretsmanager_secret.warehouse will be created\n  + resource \"aws_secretsmanager_secret\" \"warehouse\" {\n      + arn                            = (known after apply)\n      + force_overwrite_replica_secret = false\n      + id                             = (known after apply)\n      + name                           = \"brewline/warehouse\"\n      + name_prefix                    = (known after apply)\n      + policy                         = (known after apply)\n      + recovery_window_in_days        = 30\n      + region                         = \"eu-west-2\"\n      + tags_all                       = (known after apply)\n    }\n\n  # aws_secretsmanager_secret_version.warehouse will be created\n  + resource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n      + arn                  = (known after apply)\n      + has_secret_string_wo = (known after apply)\n      + id                   = (known after apply)\n      + region               = \"eu-west-2\"\n      + secret_arn           = (known after apply)\n      + secret_id            = (known after apply)\n      + secret_string        = (sensitive value)\n      + secret_string_wo     = (write-only attribute)\n      + version_id           = (known after apply)\n      + version_stages       = (known after apply)\n    }\n\n  # random_password.warehouse will be created\n  + resource \"random_password\" \"warehouse\" {\n      + bcrypt_hash = (sensitive value)\n      + id          = (known after apply)\n      + length      = 20\n      + lower       = true\n      + min_lower   = 0\n      + min_numeric = 0\n      + min_special = 0\n      + min_upper   = 0\n      + number      = true\n      + numeric     = true\n      + result      = (sensitive value)\n      + special     = true\n      + upper       = true\n    }\n\nPlan: 3 to add, 0 to change, 0 to destroy.\n\nChanges to Outputs:\n  + warehouse_password = (sensitive value)",
  "secret_generated_state": "{\n  \"aws_secretsmanager_secret_version\": {\n    \"secret_string\": \"<the password, in plain text>\",\n    \"secret_string_wo\": null,\n    \"secret_string_wo_version\": null\n  },\n  \"random_password\": {\n    \"result\": \"<the password, in plain text>\"\n  }\n}",
  "secret_output": "warehouse_password = <sensitive>",
  "secret_variable_apply": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_secretsmanager_secret.warehouse will be created\n  + resource \"aws_secretsmanager_secret\" \"warehouse\" {\n      + arn                            = (known after apply)\n      + force_overwrite_replica_secret = false\n      + id                             = (known after apply)\n      + name                           = \"brewline/warehouse\"\n      + name_prefix                    = (known after apply)\n      + policy                         = (known after apply)\n      + recovery_window_in_days        = 30\n      + region                         = \"eu-west-2\"\n      + tags_all                       = (known after apply)\n    }\n\n  # aws_secretsmanager_secret_version.warehouse will be created\n  + resource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n      + arn                  = (known after apply)\n      + has_secret_string_wo = (known after apply)\n      + id                   = (known after apply)\n      + region               = \"eu-west-2\"\n      + secret_arn           = (known after apply)\n      + secret_id            = (known after apply)\n      + secret_string        = (sensitive value)\n      + secret_string_wo     = (write-only attribute)\n      + version_id           = (known after apply)\n      + version_stages       = (known after apply)\n    }\n\nPlan: 2 to add, 0 to change, 0 to destroy.\naws_secretsmanager_secret.warehouse: Creating...\naws_secretsmanager_secret.warehouse: Creation complete [id=arn:aws:secretsmanager:eu-west-2:123456789012:secret:brewline/warehouse-<suffix>]\naws_secretsmanager_secret_version.warehouse: Creating...\naws_secretsmanager_secret_version.warehouse: Creation complete [id=arn:aws:secretsmanager:eu-west-2:123456789012:secret:brewline/warehouse-<suffix>|terraform-<id>]\n\nApply complete! Resources: 2 added, 0 changed, 0 destroyed.",
  "secret_variable_plan": "Terraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_secretsmanager_secret.warehouse will be created\n  + resource \"aws_secretsmanager_secret\" \"warehouse\" {\n      + arn                            = (known after apply)\n      + force_overwrite_replica_secret = false\n      + id                             = (known after apply)\n      + name                           = \"brewline/warehouse\"\n      + name_prefix                    = (known after apply)\n      + policy                         = (known after apply)\n      + recovery_window_in_days        = 30\n      + region                         = \"eu-west-2\"\n      + tags_all                       = (known after apply)\n    }\n\n  # aws_secretsmanager_secret_version.warehouse will be created\n  + resource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n      + arn                  = (known after apply)\n      + has_secret_string_wo = (known after apply)\n      + id                   = (known after apply)\n      + region               = \"eu-west-2\"\n      + secret_arn           = (known after apply)\n      + secret_id            = (known after apply)\n      + secret_string        = (sensitive value)\n      + secret_string_wo     = (write-only attribute)\n      + version_id           = (known after apply)\n      + version_stages       = (known after apply)\n    }\n\nPlan: 2 to add, 0 to change, 0 to destroy.",
  "secret_variable_state": "{\n  \"aws_secretsmanager_secret_version\": {\n    \"secret_string\": \"<the password, in plain text>\",\n    \"secret_string_wo\": null,\n    \"secret_string_wo_version\": null\n  }\n}",
  "secret_writeonly_apply": "ephemeral.random_password.warehouse: Opening...\nephemeral.random_password.warehouse: Opening complete\nephemeral.random_password.warehouse: Closing...\nephemeral.random_password.warehouse: Closing complete\n\nTerraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_secretsmanager_secret.warehouse will be created\n  + resource \"aws_secretsmanager_secret\" \"warehouse\" {\n      + arn                            = (known after apply)\n      + force_overwrite_replica_secret = false\n      + id                             = (known after apply)\n      + name                           = \"brewline/warehouse\"\n      + name_prefix                    = (known after apply)\n      + policy                         = (known after apply)\n      + recovery_window_in_days        = 30\n      + region                         = \"eu-west-2\"\n      + tags_all                       = (known after apply)\n    }\n\n  # aws_secretsmanager_secret_version.warehouse will be created\n  + resource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n      + arn                      = (known after apply)\n      + has_secret_string_wo     = (known after apply)\n      + id                       = (known after apply)\n      + region                   = \"eu-west-2\"\n      + secret_arn               = (known after apply)\n      + secret_id                = (known after apply)\n      + secret_string_wo         = (write-only attribute)\n      + secret_string_wo_version = 1\n      + version_id               = (known after apply)\n      + version_stages           = (known after apply)\n    }\n\nPlan: 2 to add, 0 to change, 0 to destroy.\nephemeral.random_password.warehouse: Opening...\nephemeral.random_password.warehouse: Opening complete\naws_secretsmanager_secret.warehouse: Creating...\naws_secretsmanager_secret.warehouse: Creation complete [id=arn:aws:secretsmanager:eu-west-2:123456789012:secret:brewline/warehouse-<suffix>]\naws_secretsmanager_secret_version.warehouse: Creating...\naws_secretsmanager_secret_version.warehouse: Creation complete [id=arn:aws:secretsmanager:eu-west-2:123456789012:secret:brewline/warehouse-<suffix>|terraform-<id>]\nephemeral.random_password.warehouse: Closing...\nephemeral.random_password.warehouse: Closing complete\n\nApply complete! Resources: 2 added, 0 changed, 0 destroyed.",
  "secret_writeonly_plan": "ephemeral.random_password.warehouse: Opening...\nephemeral.random_password.warehouse: Opening complete\nephemeral.random_password.warehouse: Closing...\nephemeral.random_password.warehouse: Closing complete\n\nTerraform used the selected providers to generate the following execution\nplan. Resource actions are indicated with the following symbols:\n  + create\n\nTerraform will perform the following actions:\n\n  # aws_secretsmanager_secret.warehouse will be created\n  + resource \"aws_secretsmanager_secret\" \"warehouse\" {\n      + arn                            = (known after apply)\n      + force_overwrite_replica_secret = false\n      + id                             = (known after apply)\n      + name                           = \"brewline/warehouse\"\n      + name_prefix                    = (known after apply)\n      + policy                         = (known after apply)\n      + recovery_window_in_days        = 30\n      + region                         = \"eu-west-2\"\n      + tags_all                       = (known after apply)\n    }\n\n  # aws_secretsmanager_secret_version.warehouse will be created\n  + resource \"aws_secretsmanager_secret_version\" \"warehouse\" {\n      + arn                      = (known after apply)\n      + has_secret_string_wo     = (known after apply)\n      + id                       = (known after apply)\n      + region                   = \"eu-west-2\"\n      + secret_arn               = (known after apply)\n      + secret_id                = (known after apply)\n      + secret_string_wo         = (write-only attribute)\n      + secret_string_wo_version = 1\n      + version_id               = (known after apply)\n      + version_stages           = (known after apply)\n    }\n\nPlan: 2 to add, 0 to change, 0 to destroy.",
  "secret_writeonly_state": "{\n  \"aws_secretsmanager_secret_version\": {\n    \"secret_string\": \"\",\n    \"secret_string_wo\": null,\n    \"secret_string_wo_version\": 1\n  }\n}",
  "state_list": "aws_glue_catalog_database.lake\naws_s3_bucket.raw\naws_s3_bucket_public_access_block.raw\naws_s3_bucket_versioning.raw",
  "state_modules": "module.dataset[\"clean\"].aws_glue_catalog_database.this\nmodule.dataset[\"clean\"].aws_s3_bucket.this\nmodule.dataset[\"raw\"].aws_glue_catalog_database.this\nmodule.dataset[\"raw\"].aws_s3_bucket.this",
  "state_show": "# aws_s3_bucket.raw:\nresource \"aws_s3_bucket\" \"raw\" {\n    acceleration_status         = null\n    arn                         = \"arn:aws:s3:::brewline-raw\"\n    bucket                      = \"brewline-raw\"\n    bucket_domain_name          = \"brewline-raw.s3.amazonaws.com\"\n    bucket_namespace            = \"global\"\n    bucket_prefix               = null\n    bucket_region               = \"eu-west-2\"\n    bucket_regional_domain_name = \"brewline-raw.s3.eu-west-2.amazonaws.com\"\n    force_destroy               = false\n    hosted_zone_id              = \"Z3GKZC51ZF0DB4\"\n    id                          = \"brewline-raw\"\n    object_lock_enabled         = false\n    policy                      = null\n    region                      = \"eu-west-2\"\n    request_payer               = null\n    tags_all                    = {}\n\n    grant {\n        id          = \"75aa57f09aa0c8caeab4f8c24e99d10f8e7faeebf76c078efc7c6caea54ba06a\"\n        permissions = [\n            \"FULL_CONTROL\",\n        ]\n        type        = \"CanonicalUser\"\n        uri         = null\n    }\n\n    versioning {\n        enabled    = false\n        mfa_delete = false\n    }\n}",
  "stuck_error": "Error: Error acquiring the state lock\n\nError message: operation error S3: PutObject, https response error\nStatusCode: 412, RequestID: <request id>, HostID: <host id>,\napi error PreconditionFailed: At least one of the pre-conditions you\nspecified did not hold\nLock Info:\n  ID:        <id>\n  Path:      brewline-tfstate/lake/terraform.tfstate\n  Operation: OperationTypeApply\n  Who:       <user@host>\n  Version:   1.17.3\n  Created:   <time>\n  Info:\n\n\nTerraform acquires a state lock to protect the state from being written\nby multiple users at the same time. Please resolve the issue above and try\nagain. For most commands, you can disable locking with the \"-lock=false\"\nflag, but this is not recommended.",
  "test_fail": "tests/names.tftest.hcl... in progress\n  run \"names_carry_the_environment\"... fail\n  run \"a_typo_is_refused\"... pass\ntests/names.tftest.hcl... tearing down\ntests/names.tftest.hcl... fail\n\nFailure! 1 passed, 1 failed.\n\n\nError: Test assertion failed\n\n  on tests/names.tftest.hcl line 11, in run \"names_carry_the_environment\":\n  11:     condition     = module.dataset[\"raw\"].bucket == \"brewline-raw-dev\"\n    ├────────────────\n    │ Diff:\n    │ --- actual\n    │ +++ expected\n    │ - \"brewline-dev-raw\"\n    │ + \"brewline-raw-dev\"\n\n\nThe raw bucket has the wrong name.",
  "test_pass": "tests/names.tftest.hcl... in progress\n  run \"names_carry_the_environment\"... pass\n  run \"a_typo_is_refused\"... pass\ntests/names.tftest.hcl... tearing down\ntests/names.tftest.hcl... pass\n\nSuccess! 2 passed, 0 failed.",
  "unlock": "Terraform state has been successfully unlocked!\n\nThe state has been unlocked, and Terraform commands should now be able to\nobtain a new lock on the remote state.",
  "validate_bad": "Error: Reference to undeclared resource\n\n  on lake.tf line 6, in resource \"aws_s3_bucket_versioning\" \"raw\":\n   6:   bucket = aws_s3_bucket.rwa.id\n\nA managed resource \"aws_s3_bucket\" \"rwa\" has not been declared in the root\nmodule.",
  "validate_ok": "Success! The configuration is valid.",
  "validation": "Planning failed. Terraform encountered an error while generating this plan.\n\n\n\nError: Invalid value for variable\n\n  on env.tf line 1:\n   1: variable \"env\" {\n    ├────────────────\n    │ var.env is \"prd\"\n\nenv must be dev or prod.\n\nThis was checked by the validation rule at env.tf:4,3-13."
 }
};
