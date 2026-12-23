/* Mission 1: write the lake as code and take it through init, validate, plan and apply.
   Code screens show the files of verify/project. Outputs come from js/real.js. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, F = G.file, C = G.counts;
  var PROV = F('provider.tf'), LAKE = F('lake.tf');
  var FIRST = C('first'), STATE = C('state');

  G.expect(FIRST.add === 4 && FIRST.change === 0 && FIRST.destroy === 0, 'the first plan adds four resources');
  G.expect(/No changes/.test(X('plan_again')), 'a second plan finds nothing to do');
  G.expect(X('state_list').split('\n').length === 4, 'the state lists four addresses');
  G.expect(/aws_s3_bucket\.rwa/.test(X('validate_bad')) && /lake\.tf line 6/.test(X('validate_bad')), 'validate names the typo on line 6');

  LAB.addChapter({
    id: 'm1', n: 1, title: 'First apply', short: 'First apply', blurb: 'Build a lake of four resources in an empty folder', minutes: 14,
    say: 'Time to write the lake. Two files, three commands, and one habit: read before you apply.',
    goals: ['Write a provider block and resources', 'Say what init, validate, plan and apply each do', 'Read the symbols of a plan', 'Explain why a second plan shows no changes'],
    scenes: [
      B.code({
        id: 'm1-provider', t: 1, src: 'rec', title: 'provider.tf: which plugin, which version, where', file: 'provider.tf', lang: 'hcl', code: PROV,
        steps: [
          { say: 'The `terraform` block pins the tool and the providers. `~> 6.0` means any 6.x release, never 7. Press Next.', lines: G.span(PROV, /^terraform \{/, /random = /) },
          { say: 'The `provider` block picks the region. One line decides where every resource below is made.', lines: G.span(PROV, /^provider "aws"/, /region/) },
          { say: 'These lines exist for this course only: test keys, and endpoints that point at moto, an emulator on the same computer. **For a real account, delete everything under `region`** and let your profile or your pipeline supply credentials. Never write real keys in a `.tf` file.', lines: G.span(PROV, /access_key/, /^\s*\}\s*$/) }
        ]
      }),

      B.code({
        id: 'm1-lake', t: 1, src: 'rec', title: 'lake.tf: four resources', file: 'lake.tf', lang: 'hcl', code: LAKE,
        steps: [
          { say: 'A resource has a **type**, a **local name** and arguments. This one is `aws_s3_bucket.raw`. The bucket name in AWS is `brewline-raw`. The two names are different things, and that difference causes half of the trouble in mission 3.', lines: G.span(LAKE, /resource "aws_s3_bucket" "raw"/, /^\}/) },
          { say: 'Versioning is its own resource. `aws_s3_bucket.raw.id` is a **reference**: it hands the bucket name over, and it tells Terraform to make the bucket first.', lines: G.span(LAKE, /"aws_s3_bucket_versioning"/, /^\}/) },
          { say: 'The public access block closes the four ways a bucket can become public. Every data bucket gets one.', lines: G.span(LAKE, /"aws_s3_bucket_public_access_block"/, /^\}/) },
          { say: 'A Glue database so that query engines can find the tables. It refers to nothing, so Terraform may make it at any point.', lines: G.span(LAKE, /"aws_glue_catalog_database"/, /^\}/) },
          { say: 'An **output** prints a value after apply. Other tools and people read it from there.', lines: G.span(LAKE, /^output/, /^\}/) }
        ],
        note: 'The order of the blocks in the file does not matter. References decide the order.'
      }),

      B.flow({
        id: 'm1-deps', t: 1, src: 'rec', title: 'References decide the order', g: 'deps',
        steps: [
          { say: 'You never wrote "first the bucket". Terraform reads the references and builds a graph. Press Next.', focus: ['bkt', 'ver', 'pab', 'gdb'], tags: ['tg_first'] },
          { say: 'Versioning and the public access block both point at the bucket, so the bucket is made first.', on: ['e1', 'e2'], focus: ['bkt', 'ver', 'pab'], cap: 'A reference is a dependency.' },
          { say: 'In a moment the loader role and its policy join. The policy needs both the bucket and the role.', on: ['e3', 'e4'], focus: ['bkt', 'rol', 'pol'], cap: 'Two parents.' },
          { say: 'Things with no link between them are made side by side. That is why the log of an apply can finish resources in any order.', focus: ['gdb', 'bkt'], tags: ['tg_par'], cap: 'Parallel when safe.' }
        ]
      }),

      B.term({
        id: 'm1-init', t: 1, src: 'rec', title: 'terraform init',
        say: 'First command in any new folder. It downloads the providers. Press Next.',
        lines: function () { return G.plain(G.clip('init', /Initializing the backend/, /^you run "terraform init"/), { cmd: 'terraform init' }); },
        after: '`init` downloads plugins and writes `.terraform.lock.hcl`. **Commit the lock file**: it makes your laptop and your pipeline install the same versions. The `.terraform` folder is a cache, so leave it out of Git.',
        afterKind: 'tip', doneSay: 'Nothing in AWS has been touched yet.'
      }),

      B.code({
        id: 'm1-lock', t: 2, src: 'rec', title: 'The lock file', file: '.terraform.lock.hcl', lang: 'hcl', code: X('lockfile').replace(/\n+$/, ''),
        steps: [
          { say: 'One entry for each provider: the **version** that was chosen, the constraint you asked for, and **hashes** of the package. A package that does not match a hash is refused.', lines: G.span(X('lockfile'), /provider "registry.terraform.io\/hashicorp\/aws"/, /^\}/) },
          { say: 'To move to a newer release you run `terraform init -upgrade`, and the change to this file goes through review like any other.', lines: G.span(X('lockfile'), /hashicorp\/random/, /^\}/) }
        ]
      }),

      B.term({
        id: 'm1-validate', t: 1, src: 'rec', title: 'fmt and validate: the cheap checks',
        say: 'Two checks that need no cloud account. `fmt` fixes the layout. `validate` catches mistakes in the code. I planted a typo. Press Next.',
        lines: function () {
          return G.plain(X('fmt'), { cmd: 'terraform fmt -check -diff' })
            .concat(G.plain(X('validate_bad'), { cmd: 'terraform validate' }))
            .concat(G.plain(X('validate_ok'), { cmd: 'terraform validate    # after fixing rwa to raw' }));
        },
        after: '`validate` found a reference to a bucket that no block declares, and named the file and the line. Run both checks in the pipeline before you spend time on a plan.',
        afterKind: 'tip', doneSay: 'Cheap checks first.'
      }),

      B.term({
        id: 'm1-apply', t: 1, src: 'rec', title: 'plan and apply',
        say: 'Now `apply`. It shows the plan, then does it. This recording used `-auto-approve`. By hand, you read the plan and type `yes`.',
        lines: function () {
          return G.plain(G.clip('apply_first', /Terraform will perform/, 12), { cmd: 'terraform apply -auto-approve' })
            .concat([{ c: 'dim', t: '  ... the other three resources ...', d: 200 }])
            .concat(G.plain(G.clip('apply_first', /^Plan:/, /^raw_bucket = /)));
        },
        after: '**Plan: ' + FIRST.add + ' to add, 0 to change, 0 to destroy.** Then the calls, then the output. `(known after apply)` marks a value that only AWS can give, such as an ARN.',
        afterKind: 'tip', doneSay: 'The lake exists.'
      }),

      B.cmp({
        id: 'm1-symbols', t: 1, src: 'docs', title: 'The symbols of a plan',
        say: 'You will read hundreds of plans. Six marks tell you almost everything. Press Next.',
        cols: ['Mark', 'Meaning', 'Your reaction'],
        rows: [
          ['+', 'create', 'Expected for new things. Ask why if you did not add anything.'],
          ['~', 'update in place', 'Read which attribute changes.'],
          ['-', 'destroy', 'Stop. Does this hold data?'],
          ['-/+', 'destroy, then create', 'Stop. The new one starts empty.'],
          ['+/-', 'create, then destroy', 'Still a new object. No data is copied.'],
          ['<=', 'read a data source', 'Harmless.']
        ],
        steps: [
          { upto: 3, say: '`+`, `~` and `-`. Read the line with `-` twice.' },
          { upto: 6, say: 'The pairs `-/+` and `+/-` are **replacements**. Look for the words `forces replacement` next to the attribute that caused it.' }
        ]
      }),

      B.term({
        id: 'm1-again', t: 1, src: 'rec', title: 'Plan again',
        say: 'Run `plan` once more with no change. What do you expect?',
        lines: function () { return G.plain(X('plan_again'), { cmd: 'terraform plan' }); },
        after: '**No changes.** The code, the state and AWS agree. Applying the same code again does nothing. That is what people mean when they call it declarative: you describe the end state, not the steps.',
        afterKind: 'tip', doneSay: 'Run it twice, change nothing.'
      }),

      B.term({
        id: 'm1-state-list', t: 1, src: 'rec', title: 'What Terraform now manages',
        say: '`state list` shows every address in the state.',
        lines: function () { return G.plain(X('state_list'), { cmd: 'terraform state list' }); },
        after: '**' + STATE.resources + ' resources.** Anything in your account that is not on this list is invisible to Terraform. It will neither change it nor delete it.',
        afterKind: 'tip', doneSay: 'Your list of responsibilities.'
      }),

      B.quiz({
        id: 'm1-q-again', t: 1, src: 'rec',
        q: 'A teammate runs `terraform apply` twice in a row on unchanged code. What does the second run do?',
        opts: [
          { t: 'Nothing: the plan shows no changes', fb: '' },
          { t: 'It makes a second bucket with a number at the end', fb: 'A resource block is one object. Terraform does not add copies.' },
          { t: 'It fails, because the bucket already exists', fb: 'The bucket is in the state, so Terraform knows that it made it.' },
          { t: 'It deletes everything and creates it again', fb: 'Terraform changes only what differs.' }
        ],
        ok: 0,
        why: 'Terraform compares the result you asked for with what exists. They match, so there is no work.'
      }),

      B.bug({
        id: 'm1-bug-ref', t: 1, src: 'rec',
        q: '`validate` fails on this file. Click the line with the mistake.',
        file: 'lake.tf', lang: 'hcl',
        code: ['resource "aws_s3_bucket" "raw" {', '  bucket = "brewline-raw"', '}', '', 'resource "aws_s3_bucket_versioning" "raw" {', '  bucket = aws_s3_bucket.rwa.id', '', '  versioning_configuration {', '    status = "Enabled"', '  }', '}'].join('\n'),
        bad: [6],
        hint: 'Compare each reference with the blocks that are declared.',
        why: 'The block is `aws_s3_bucket.raw`. The reference says `rwa`. Terraform checks every reference against the declared blocks before it calls anything.',
        fix: 'bucket = aws_s3_bucket.raw.id',
        cheer: 'Found before any API call.'
      }),

      B.order({
        id: 'm1-order', t: 1, q: 'Put a normal change in order.',
        items: ['Edit the .tf files on a branch', 'terraform init, if providers or modules changed', 'terraform fmt and terraform validate', 'terraform plan', 'A person reads the plan', 'terraform apply'],
        why: 'Each step is cheaper than the one after it, so mistakes are caught at the cheapest place.'
      }),

      B.qa({
        id: 'qa-workflow', t: 1, tag: 'Basics', secs: 90,
        q: 'Walk me through what happens between writing a resource and having it in AWS.',
        pts: ['init downloads providers and writes the lock file', 'validate checks the code', 'plan compares code, state and reality', 'apply calls the API and records the result in state'],
        short: 'First `terraform init`, which downloads the providers and records their versions in a lock file. `fmt` and `validate` check the code with no cloud call. `plan` then compares three things: my code, the state and the real objects, and prints what it would do. I read it. `apply` makes the API calls in dependency order and writes each result into the state.',
        fu: [['Why read the plan if the code was reviewed?', 'Code review shows my intent. The plan shows the effect, such as a one-line rename that replaces a bucket.'], ['What is a provider?', 'A plugin that translates resource blocks into calls to one API, versioned separately from Terraform.']],
        trap: 'Saying that plan changes something. It changes nothing.',
        real: 'In the course run, the first plan said ' + FIRST.add + ' to add, and the second said no changes.'
      }),

      B.qa({
        id: 'qa-declarative', t: 1, tag: 'Basics', secs: 60,
        q: 'What does it mean that Terraform is declarative?',
        pts: ['You describe the end result', 'Terraform works out the steps and the order', 'Running it again changes nothing', 'A script would need its own checks'],
        short: 'I describe what should exist, not how to get there. Terraform works out the difference, and the order comes from references between resources. A shell script with `aws s3 mb` fails or repeats itself on the second run. The same Terraform code on the second run finds no difference and does nothing.',
        fu: [['When is a script better?', 'For a one-off action, such as copying data or starting a job. Terraform manages things that stay.']],
        trap: 'Claiming that declarative means safe. A declarative tool will delete a bucket if the code says it should not exist.'
      }),

      B.qa({
        id: 'qa-lockfile', t: 2, tag: 'Basics', secs: 60,
        q: 'What is .terraform.lock.hcl, and do you commit it?',
        pts: ['Exact provider versions and hashes', 'Commit it', 'Same versions on every machine', 'init -upgrade to move on purpose'],
        short: 'It records the exact version of each provider that `init` chose, with hashes of the packages. Yes, I commit it. My laptop and the pipeline then install the same code, and an upgrade is a reviewed change made with `terraform init -upgrade`.',
        fu: [['Does it lock module versions?', 'No. Pin a module with its `version` argument or a Git tag.'], ['A colleague on a Mac gets a checksum error. Why?', 'The file may hold hashes for one platform only. `terraform providers lock -platform=...` adds the others.']],
        trap: 'Mixing it up with the state lock. This file is about provider versions.'
      }),

      B.recap({
        n: 1, badge: 'First Apply', color: '#0F766E',
        pts: ['Type plus name is the address of a resource.', 'References decide the order, not the layout of the file.', 'init, validate, plan, read, apply.', 'A second plan with no changes means that code and cloud agree.'],
        lines: ['A plan compares my code with the state and with the real objects. It changes nothing.', 'I commit the lock file, so every machine installs the same provider versions.']
      })
    ]
  });
})();
