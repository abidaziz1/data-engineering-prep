# Terraform for data engineers

You build a small data lake as code (a bucket, its versioning and public access block, a Glue database, a loader role) and then change it without losing data. Five missions, three paths, three labs, one coding round, 19 interview questions, a boss round and a mock interview. Junior takes about 65 minutes and Senior about 2 hours.

Open `terraform/index.html` through any static server. There is nothing to install.

## What ran and what did not

| What | Source |
| --- | --- |
| Every terminal output, plan, state snippet and lab number | Recorded from Terraform 1.17.3 with `hashicorp/aws` 6.75.0, `hashicorp/local` 2.9.1 and `hashicorp/random` 3.9.1 |
| The cloud behind those runs | [moto](https://github.com/getmoto/moto) 5.2.7, a local imitation of part of the AWS API. **Nothing ran on AWS** |
| The GitHub Actions workflow | Did not run. The inputs of `setup-terraform@v4` and `configure-aws-credentials@v6` were read from their `action.yml` files, and the rules for concurrency and required reviewers from GitHub's docs |
| The tool comparison and the finer points | Did not run. Licences were read in the repositories of Terraform, OpenTofu, AWS CDK and Pulumi, and the rules on workspaces, `-target`, `-replace` and the S3 backend in HashiCorp's docs. Everything else, including the whole CloudFormation column, is from knowledge of the tools |

Moto is not AWS. That matters in four places:

- It does not check IAM, so no run here shows a permission error.
- It ignored bucket tags, so the buckets in the project have none.
- It says nothing about how long AWS takes, or which errors only AWS returns.
- Its S3 Control calls use a host name that does not resolve locally, so `verify/project/provider.tf` sends them through `http_proxy`. You do not need that line against AWS.

## Files

```
index.html, js/, css/      the course
js/real.js                 what Terraform printed, written by verify/capture_tf.py
js/round.js                the coding round, written by verify/capture_round.py
verify/project/            the .tf files that ran
verify/capture_tf.py       runs each step of the course and writes js/real.js
verify/round/              the plan gate, the starter and five wrong gates
verify/capture_round.py    runs the gates on the recorded plans and writes js/round.js
verify/check_round.py      the checker for your own gate (plain Python, no install)
verify/verify_tf.py        checks the recording, the screens and the round, and records again
verify/e2e_labs.js         drives the three labs in a browser
```

## The coding round

Write `check(plan, protected)`: it returns the addresses of stored resources that a plan would destroy. You can write and run it in the page, in Python that runs inside your browser. To use your own editor, start from `verify/round/starter.py` and run it on the same 13 recorded plans:

```bash
python3 terraform/verify/check_round.py my_gate.py
```

The five wrong gates each miss a real case. The one that looks only for `["delete"]` is wrong in 4 of 13, because a replacement is `["delete", "create"]`.

## Check it

The quick check needs Python and nothing else. It compares the screens with the project files, works the plan totals out again from the plan JSON, runs the gates and looks for leaked paths:

```bash
python3 terraform/verify/verify_tf.py --quick
```

The full check also records everything again and compares. It needs Terraform 1.11 or newer on your `PATH` (the recording used 1.17.3) and takes about 5 minutes on a machine with 4 cores:

```bash
python3 -m venv tf-env && tf-env/bin/pip install -r terraform/verify/requirements.txt
```

```bash
tf-env/bin/python terraform/verify/verify_tf.py
```

Terraform downloads the providers from its registry on the first run. If your machine cannot reach the registry, put the provider zips in a folder laid out as a [filesystem mirror](https://developer.hashicorp.com/terraform/cli/config/config-file#filesystem_mirror) and pass `--mirror FOLDER`. That is how this recording was made: the program and the three providers came from `releases.hashicorp.com`, and their checksum files carried a valid signature from HashiCorp's release key.

A second recording is not byte for byte the same. Resources that Terraform builds in parallel finish in any order, the provider shows one of two deprecation warnings, and some ids are random. `verify_tf.py` allows exactly those three differences.

The labs have their own browser test (needs Playwright, as the other courses do):

```bash
node terraform/verify/e2e_labs.js
```
