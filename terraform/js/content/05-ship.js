/* Mission 5: run Terraform in a pipeline, gate the plan, compare the tools, then the boss round.
   The coding round uses js/round.js, written by verify/capture_round.py from the recorded plans.
   The pipeline, the tool comparison and the finer points come from documentation. None of them ran. */
(function () {
  var B = LAB.b, G = LAB.get, RD = G.round;
  var C = G.counts, K = G.kase;
  var RES = RD.results('solution');
  var NC = RES.length, NF = RD.failed('first_action').length, NOD = RD.failed('only_delete').length, NET = RD.failed('every_type').length;
  var OTHERS = RD.order().filter(function (k) { return k !== 'solution' && k !== 'starter'; });

  G.expect(RD.failed('solution').length === 0, 'the solution passes every case');
  G.expect(OTHERS.every(function (k) { return RD.failed(k).length > 0; }), 'every wrong gate fails some case');
  G.expect(RD.failed('first_action').some(function (r) { return r['case'] === 'renamed, create first'; }), 'the first-action gate misses the create-first replacement');

  var SAMPLE = G.plan('rename_cbd').resource_changes.filter(function (r) { return r.mode === 'managed' && r.type !== 'aws_s3_bucket_public_access_block'; }).map(function (r) { return [r.address, r.type, JSON.stringify(r.change.actions)]; });
  var short = function (a) { return a.length ? a.join(', ') : 'nothing'; };

  var PIPE = [
    'name: terraform',
    'on:',
    '  pull_request:',
    '  push:',
    '    branches: [main]',
    'permissions:',
    '  contents: read',
    '  id-token: write',
    'jobs:',
    '  plan:',
    "    if: github.event_name == 'pull_request'",
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v7',
    '      - uses: hashicorp/setup-terraform@v4',
    '        with:',
    '          terraform_version: 1.17.3',
    '          terraform_wrapper: false',
    '      - uses: aws-actions/configure-aws-credentials@v6',
    '        with:',
    '          role-to-assume: ${{ vars.TF_PLAN_ROLE }}',
    '          aws-region: eu-west-2',
    '      - run: terraform init -input=false',
    '      - run: terraform fmt -check',
    '      - run: terraform validate',
    '      - run: terraform test',
    '      - run: terraform plan -input=false -lock-timeout=10m -out=tfplan',
    '      - run: terraform show -json tfplan > plan.json',
    '      - run: python gate.py plan.json',
    '  apply:',
    "    if: github.event_name == 'push'",
    '    runs-on: ubuntu-latest',
    '    environment: production',
    '    concurrency: terraform-lake-apply',
    '    steps:',
    '      # checkout, setup, a role that may write, init',
    '      - run: terraform plan -input=false -lock-timeout=10m -out=tfplan',
    '      - run: terraform show -json tfplan > plan.json',
    '      - run: python gate.py plan.json',
    '      - run: terraform apply -input=false -lock-timeout=10m tfplan'
  ].join('\n');

  var IGNORE = ['.terraform/', '*.tfstate', '*.tfstate.*', '*.tfplan', 'tfplan', 'plan.json', 'crash.log', '# commit these: *.tf and .terraform.lock.hcl'].join('\n');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Ship it safely', short: 'Ship', blurb: 'Pipeline, plan gate, tools and the boss round', minutes: 25,
    say: 'The last mission. Take your laptop out of production, write the gate that stops a bad plan, then face the boss round.',
    goals: ['Describe a pipeline for Terraform', 'Write a gate that reads a plan as data', 'Compare Terraform with its neighbours', 'Answer the interview round'],
    scenes: [
      B.flow({
        id: 'm5-pipe', t: 1, src: 'docs', title: 'A pipeline, not a laptop', g: 'pipeline', legend: true,
        steps: [
          { say: 'In a team, the pipeline applies and people review. Press Next.', focus: ['pr', 'chk', 'pln', 'gat', 'app'], tags: ['tg_creds'] },
          { say: 'A change arrives as a pull request.', on: ['e1'], focus: ['pr', 'chk'], cap: 'Code review.' },
          { say: 'Cheap checks run first: format, validate, test.', on: ['e2'], focus: ['chk', 'pln'], cap: 'Fail fast.' },
          { say: 'The plan is saved to a file and posted where the reviewer can read it.', on: ['e3'], focus: ['pln', 'gat'], cap: 'The plan is part of the review.' },
          { say: 'A rule in code stops a destroy of stored data, and a person approves the rest. Then the saved plan is applied.', on: ['e4'], focus: ['gat', 'app'], cap: 'Code and people.' }
        ]
      }),

      B.code({
        id: 'm5-yaml', t: 2, src: 'docs', title: 'The pipeline as GitHub Actions', file: '.github/workflows/terraform.yml', lang: 'yaml', code: PIPE,
        steps: [
          { say: 'This file did not run. It shows the shape. `id-token: write` lets the job get **short-lived** AWS credentials, so no access key is stored.', lines: G.span(PIPE, /^permissions:/, /id-token/) },
          { say: '`concurrency` sits on the apply job only. GitHub keeps one waiting run per group and cancels the older one, so a shared group would let a new pull request cancel a waiting apply. Plans wait on the state lock instead, with `-lock-timeout`.', lines: G.span(PIPE, /concurrency:/) },
          { say: 'The pull request job plans with a narrow role. It reads your resources and the state, and writes one thing: the lock file. Deny that and the plan fails on the S3 backend.', lines: G.span(PIPE, /role-to-assume/, /python gate\.py/) },
          { say: '`environment: production` can require a person to approve before the job starts. On GitHub Free, Pro and Team that rule works only in public repositories. This simple version plans again after the merge and gates that plan. To apply exactly the plan that was reviewed, keep the plan file as a protected artifact.', lines: G.span(PIPE, /^  apply:/, /terraform apply/) }
        ],
        note: 'Pin actions to a commit id in real use. A tag can be moved.'
      }),

      B.code({
        id: 'm5-ignore', t: 1, src: 'docs', title: 'What stays out of Git', file: '.gitignore', lang: 'text', code: IGNORE,
        steps: [
          { say: 'State, saved plans and plan JSON can hold secrets. The `.terraform` folder is a download cache.', lines: [1, 7] },
          { say: 'The code and the lock file go in.', lines: [8, 8] }
        ]
      }),

      B.bug({
        id: 'm5-bug-keys', t: 1, src: 'docs',
        q: 'A pull request adds this provider block. Click the worst line.',
        file: 'provider.tf', lang: 'hcl',
        code: ['provider "aws" {', '  region     = "eu-west-2"', '  access_key = "AKIAXXXXXXXXXXXXXXXX"', '  secret_key = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"', '}'].join('\n'),
        bad: [3, 4],
        hint: 'What happens to a file after you push it?',
        why: 'Keys in code end up in Git history, where deleting the line later does not remove them. Rotate any key that was ever committed.',
        fix: 'provider "aws" {\n  region = "eu-west-2"\n}\n# credentials come from the role of the pipeline, or your local profile',
        cheer: 'Keys never go in code.'
      }),

      B.challenge({
        id: 'm5-ch', sec: 420, t: 2, title: 'Coding round: the plan gate', file: 'gate.py', lang: 'python',
        say: 'Coding round. A plan can be read as JSON. Write the check that stops a pipeline before it destroys data.',
        q: 'Your pipeline runs `terraform show -json tfplan`. **Write** `check(plan, protected)` that returns the sorted addresses of resources of a protected type that the plan would **destroy**, including those that it would destroy and create again. An empty list lets the pipeline continue.\n' +
          '- `plan["resource_changes"]` is a list. Each item has `address`, `type` and `change.actions`.\n' +
          '- `protected` is a set of resource types.\n' +
          '- A resource that the plan forgets with a `removed` block stays in AWS. Do not block it.',
        data: [
          { name: 'resource_changes: rename with create_before_destroy (one long row left out)', mono: true, cols: ['address', 'type', 'change.actions'], rows: SAMPLE }
        ],
        starter: RD.file('starter'),
        hints: [
          'Filter on two things: the `type` is protected, and the actions include a destroy.',
          '`actions` is a list. A replacement has two entries.',
          'With `create_before_destroy` the order is `["create", "delete"]`. Test for `"delete" in actions`, not for the first entry.'
        ],
        sol: RD.file('solution'),
        solSay: 'Three lines of logic. The important one asks whether `"delete"` is anywhere in the list.',
        res: {
          msg: 'what verify/check_round.py said about the solution on ' + NC + ' cases from recorded plans', mono: false,
          cols: ['Case', 'The gate blocks'],
          rows: RES.map(function (r) { return [r['case'], short(r.got)]; })
        },
        expl: [
          '**A replacement destroys.** A gate that looks only for `["delete"]` misses it and is wrong in ' + NOD + ' of ' + NC + ' cases.',
          '**The order of the two actions can flip.** A gate that reads the first entry is wrong in ' + NF + ' case: the rename with `create_before_destroy`.',
          '**Filter by type.** A gate that blocks every destroy is wrong in ' + NET + ' cases, and a gate that cries wolf gets switched off.',
          'Run your own answer: save it as `mine.py` and run `python terraform/verify/check_round.py mine.py`.'
        ],
        cx: 'One pass over the changes: time grows with the number of resources in the plan.'
      }),

      B.term({
        id: 'm5-ch-run', t: 2, src: 'rec', title: 'The checker on a gate with one blind spot',
        say: 'This gate reads only the first action. It looks right in most cases.',
        lines: function () { return G.plain(RD.cli('first_action'), { cmd: 'python check_round.py first_action.py' }); },
        after: 'One FAIL is enough. A pipeline would have let this replacement through.',
        afterKind: 'warn', doneSay: 'Test the gate with plans, not with hope.'
      }),

      B.incident({
        id: 'm5-inc-night', t: 2, src: 'docs', title: 'Incident: the pipeline deleted a table catalog', time: '08:15',
        alert: '**Every query fails with "database not found".** Last night a merged change ran `terraform apply -auto-approve`. The diff renamed a `glue_catalog_database` block and nothing else.',
        clues: ['The apply log shows 1 destroyed, 1 added', 'The pull request review showed code only, no plan', 'The data files are still in S3', 'The pipeline has no gate and no approval step'],
        opts: [
          { t: 'Stop further applies, restore the table definitions from the catalog backup or re-crawl the files, then add a moved block, a plan gate and prevent_destroy', fb: '' },
          { t: 'Revert the merge and let the pipeline apply the old code', fb: 'It creates an empty database with the old name. The table definitions do not come back, and it destroys the new one too.' },
          { t: 'Edit the state file so that Terraform thinks the old database exists', fb: 'State is a record. Editing it restores nothing in AWS.' },
          { t: 'Turn the pipeline off and manage the catalog by hand again', fb: 'You lose review and history, the two things that would have caught this with a gate.' }
        ],
        best: 0,
        why: 'First stop more damage, then restore what you can, then close the gap. The gap was not the rename. It was an apply that nobody read.',
        checks: [['What else did that apply destroy?', 'Read the whole log.'], ['Can the data be rebuilt?', 'Files are still there, so definitions can be rebuilt.'], ['Which rule would have stopped it?', 'A gate on destroys of protected types.']],
        tell: 'A merged rename deleted our table catalog because the pipeline applied without a reviewed plan. We stopped further applies, rebuilt the definitions from the files, and added a moved block, a plan gate and an approval step.',
        prevent: ['No apply of a plan that nobody read', 'A gate on destroys of protected types', 'prevent_destroy, plus a backup of the catalog definitions']
      }),

      B.cmp({
        id: 'm5-tools', t: 1, src: 'docs', title: 'Terraform and its neighbours',
        say: 'Interviewers ask why this tool. Know the neighbours. Press Next.',
        cols: ['Question', 'Terraform', 'OpenTofu', 'CloudFormation', 'AWS CDK', 'Pulumi'],
        hl: 1,
        rows: [
          ['You write', 'HCL', 'HCL', 'YAML or JSON', 'TypeScript, Python and others', 'TypeScript, Python and others'],
          ['Reaches', 'Many services through providers', 'Many services through providers', 'AWS, plus registered extensions', 'AWS, through CloudFormation', 'Many services'],
          ['State', 'You store it in a backend, or HCP Terraform does', 'You store it in a backend', 'AWS keeps it in stacks', 'AWS keeps it in stacks', 'Pulumi Cloud or your own backend'],
          ['Preview', 'plan', 'plan', 'change sets', 'cdk diff', 'preview'],
          ['Licence', 'BUSL 1.1 since 2023', 'MPL 2.0', 'AWS service', 'Apache 2.0', 'Apache 2.0']
        ],
        steps: [
          { upto: 3, say: 'The main practical difference is who holds the state and how many services one tool reaches. A data team often needs AWS, Snowflake and Databricks in one place, and providers exist for all three.' },
          { upto: 5, say: 'OpenTofu forked from Terraform after the 2023 licence change. Its commands are close, and the two have started to differ in features, so check which one a company runs.' }
        ]
      }),

      B.talk({
        id: 'm5-extra', t: 3, src: 'docs', title: 'Finer points: documentation',
        say: 'Four things to know by name. None ran here. Press Next for each.',
        items: [
          ['Policy tools', 'OPA with Conftest, HashiCorp Sentinel, Checkov and Trivy check plans or code against rules. Your gate is a small version of these.', 'Rules as code.'],
          ['Splitting state', 'A large state makes plans slow and widens the blast radius. Split by owner and by rate of change, and read across with data sources rather than another state file where you can.', 'Smaller states fail smaller.', 'think'],
          ['-target and -replace', '`-target` applies part of a plan and is for emergencies. `-replace` asks for one resource to be rebuilt, and shows it in the plan.', 'Emergency tools, not a workflow.', 'oops'],
          ['What not to manage', 'Table rows, job runs and data files change all the time. Terraform is for things that stay: buckets, roles, warehouses, grants.', 'Infrastructure, not data.', 'cheer']
        ],
        cols: 1
      }),

      B.cheat({
        id: 'm5-cheat', t: 1, src: 'docs', say: 'One page to read on the morning of the interview.',
        sections: [
          { h: 'Commands', items: ['init: providers, modules, backend', 'fmt -check, validate, test: cheap checks', 'plan -out=f, apply f: review one plan, apply that plan', 'state list, state show: what is managed', 'force-unlock ID: only when the owner is dead'] },
          { h: 'Plan marks', items: ['+ create, ~ update, - destroy', '-/+ destroy then create', '+/- create then destroy', 'forces replacement names the cause'] },
          { h: 'Keep data safe', items: ['prevent_destroy on stored data', 'for_each, not count, for named things', 'moved for renames, removed to let go', 'A gate on destroys in the pipeline'] },
          { h: 'State and secrets', items: ['Remote backend with a lock and versioning', 'sensitive hides screen output only', 'ephemeral and _wo keep a secret out of state', 'Never commit state or plans'] }
        ]
      }),

      B.qa({
        id: 'qa-cicd', t: 2, tag: 'Delivery', secs: 90,
        q: 'How do you run Terraform in CI/CD?',
        pts: ['Checks and plan on the pull request', 'Short-lived credentials', 'Apply a saved plan after approval', 'One apply at a time for each state'],
        short: 'On a pull request the pipeline runs `fmt -check`, `validate`, tests and a saved plan, and shows the plan to the reviewer. It gets short-lived credentials through OIDC, narrow for planning: read the resources, write only the lock file. After approval it applies a saved plan with a role that may write. A concurrency group lets one apply run at a time, the state lock covers the plans, and a gate fails the job when the plan destroys stored data.',
        fu: [['Why not apply from a laptop?', 'No record, wide personal permissions, and code that may not match the main branch.'], ['Where do secrets come from?', 'A secrets manager or the CI secret store, never the repository.']],
        trap: 'Running apply -auto-approve on a fresh plan that nobody saw.'
      }),

      B.qa({
        id: 'qa-guard', t: 2, tag: 'Safety', secs: 90,
        q: 'How do you stop Terraform from destroying a production database or bucket?',
        pts: ['prevent_destroy', 'A gate on the plan JSON', 'Provider or service protection flags', 'Separate state and permissions, plus backups'],
        short: 'In layers. `prevent_destroy` on the resource, which fails the plan. Deletion protection of the service where it exists, and leaving `force_destroy` off. A gate in the pipeline that reads the plan as JSON and fails on a delete of protected types, which also covers a removed block of code. Narrow permissions for the apply role. And backups, because every guard can be switched off by someone.',
        fu: [['Why is prevent_destroy not enough?', 'Delete the resource block and the setting goes with it.']],
        trap: 'Naming only one layer.',
        real: 'My gate in the course passes ' + NC + ' of ' + NC + ' recorded cases. The version that read only the first action missed a replacement.'
      }),

      B.qa({
        id: 'qa-tools', t: 1, tag: 'Choice', secs: 60,
        q: 'Why Terraform rather than CloudFormation?',
        pts: ['Reaches more than AWS', 'Readable plan', 'You manage state, which is a cost', 'CloudFormation is fine for AWS only'],
        short: 'Terraform manages AWS and also services such as Snowflake or Databricks in one language and one workflow, and its plan is easy to review. The price is that I must store, lock and protect the state. A team that lives entirely in AWS and wants AWS to hold the state can do well with CloudFormation or CDK.',
        fu: [['And OpenTofu?', 'A fork under an open-source licence with close to the same language. Check which one the company runs.']],
        trap: 'Saying one tool is simply better.'
      }),

      B.qa({
        id: 'qa-de-scope', t: 1, tag: 'Data platform', secs: 60,
        q: 'As a data engineer, what do you manage with Terraform, and what not?',
        pts: ['Buckets, roles, catalogs, warehouses, grants', 'Job definitions where the provider supports them', 'Not tables that dbt builds, and not data', 'Clear owner for each'],
        short: 'The things that stay: buckets, IAM roles, Glue or catalog databases, warehouses, roles and grants, secrets containers and schedules. Tables that dbt or a pipeline creates stay with that tool, because two owners for one object fight each other. I do not load data with Terraform.',
        fu: [['What if dbt and Terraform both try to manage a schema?', 'Pick one owner. The other reads it or gets grants on it.']],
        trap: 'Putting every table of the warehouse into Terraform.'
      })
    ].concat(B.mockRound(['qa-state', 'qa-replace', 'qa-count-foreach', 'qa-secrets', 'qa-lock', 'qa-guard'], [1, 1, 1, 2, 2, 2])).concat([
      B.recap({
        n: 5, badge: 'Shipper', color: '#0F766E',
        pts: ['The pipeline applies, people review.', 'Read plans as data and block destroys of stored things.', 'Short-lived credentials, saved plans, one run for each state.', 'Say what ran and what you only read.'],
        lines: ['People review the plan, and the pipeline applies it.', 'My gate reads the plan as JSON and blocks a destroy of stored data.']
      })
    ])
  });
})();
