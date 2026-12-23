/* Mission 4: write it once, use it twice, and test it. Variables, count against for_each, modules, environments and terraform test.
   Outputs come from js/real.js. The tests used a mock provider, so they needed no cloud at all. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, F = G.file, C = G.counts, K = G.kase;
  var ENV = F('env.tf'), MOD = F('dataset.tf'), TEST = F('names.tftest.hcl');

  G.expect(K('count_raw').totals.destroy === 3 && K('for_each_raw').totals.destroy === 1, 'removing raw destroys three with count and one with for_each');
  G.expect(/Success! 2 passed, 0 failed/.test(X('test_pass')) && /1 passed, 1 failed/.test(X('test_fail')), 'the tests pass, then one fails');
  G.expect(/env must be dev or prod/.test(X('validation')), 'the validation message is in the output');
  G.expect(X('state_modules').split('\n').length === 4, 'two instances of a module hold four resources');

  var VALID = X('validation').slice(X('validation').search(/^Error:/m)).replace(/\n+$/, '');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Reuse and test', short: 'Reuse', blurb: 'Variables, for_each, modules, environments, tests', minutes: 15,
    say: 'Brewline needs the same pair of things for every layer and every environment. Copy and paste is how the two hand-built accounts drifted apart.',
    goals: ['Use variables with validation', 'Choose between count and for_each', 'Write and call a module', 'Keep environments apart and test the code'],
    scenes: [
      B.code({
        id: 'm4-env', t: 1, src: 'rec', title: 'A variable, a rule and a loop', file: 'env.tf', lang: 'hcl', code: ENV,
        steps: [
          { say: 'A **variable** is an input. This one has a rule: only `dev` or `prod`. A typo stops the plan with your message.', lines: G.span(ENV, /^variable "env"/, /^\}/) },
          { say: 'The root calls a **module** once for each name in the set. `each.key` is `raw` in one instance and `clean` in the other.', lines: G.span(ENV, /^module "dataset"/, /^\}/) },
          { say: 'Collect what the instances return into one output.', lines: G.span(ENV, /^output "buckets"/, /^\}/) }
        ]
      }),

      B.term({
        id: 'm4-validation', t: 1, src: 'rec', title: 'A typo, refused',
        say: 'Someone types `prd`. Press Next.',
        lines: function () { return G.plain(VALID, { cmd: 'terraform plan -var env=prd' }); },
        after: 'Without the rule you get a new set of buckets named `brewline-prd-...` and a surprise on the bill. Put a rule on any value that becomes part of a name.',
        afterKind: 'tip', doneSay: 'One block, one class of mistake gone.'
      }),

      B.widget({ id: 'm4-lab-count', kind: 'countlab', t: 1, src: 'rec', title: 'Lab: remove one layer' }),

      B.quiz({
        id: 'm4-q-count', t: 1, src: 'rec',
        q: 'A list `["raw", "clean", "mart"]` drives three buckets with `count`. You remove `"raw"`. What does the plan do?',
        opts: [
          { t: 'Replaces two buckets and destroys one: every bucket after the gap moves down a place', fb: '' },
          { t: 'Destroys only the raw bucket', fb: 'That is what for_each does. With count, the address is the position.' },
          { t: 'Renames clean and mart in place', fb: 'A bucket cannot be renamed, so each moved position is a replacement.' },
          { t: 'Fails until you write moved blocks', fb: 'Terraform plans it without complaint. That is the danger.' }
        ],
        ok: 0,
        why: 'Positions 0 and 1 now ask for different names, and position 2 no longer exists. In the recording that was ' + K('count_raw').totals.destroy + ' destroys for one removed name.'
      }),

      B.code({
        id: 'm4-module', t: 2, src: 'rec', title: 'The module: a folder with inputs and outputs', file: 'modules/dataset/main.tf', lang: 'hcl', code: MOD,
        steps: [
          { say: 'A module is a folder of `.tf` files. Its variables are the inputs.', lines: G.span(MOD, /^variable "env"/, /^variable "layer"/) },
          { say: 'The resources build their names from the inputs. Every dataset gets the same shape.', lines: G.span(MOD, /"aws_s3_bucket" "this"/, /name = "brewline_/) },
          { say: 'Its outputs are the only thing the caller can read.', lines: G.span(MOD, /^output "bucket"/, /^\}/) }
        ],
        note: 'For a shared module, pin the version: a registry `version` argument or a Git tag in `source`. A module on a moving branch changes under your feet.'
      }),

      B.flow({
        id: 'm4-modules-flow', t: 2, src: 'rec', title: 'One module, two instances', g: 'modules',
        steps: [
          { say: 'The root passes the environment and, for each layer, a name. Press Next.', focus: ['root'], tags: ['tg_key'] },
          { say: 'Two instances, each with its own address: `module.dataset["raw"]` and `module.dataset["clean"]`.', on: ['e1', 'e2'], focus: ['root', 'raw', 'cln'], cap: 'The key is part of the address.' },
          { say: 'Each makes a bucket and a Glue database named from `dev` and the layer.', on: ['e3', 'e4'], focus: ['raw', 'cln', 'o1', 'o2'], cap: 'Same shape, different names.' }
        ]
      }),

      B.term({
        id: 'm4-state-modules', t: 2, src: 'rec', title: 'The addresses of a module',
        say: 'List the state after applying with `env=dev`.',
        lines: function () { return G.plain(X('state_modules'), { cmd: 'terraform state list' }); },
        after: 'Read the address from the left: module, key, resource type, local name. Turn an old single resource into a module and you need a `moved` block for each.',
        afterKind: 'tip', doneSay: 'Four resources from one folder.'
      }),

      B.code({
        id: 'm4-test', t: 2, src: 'rec', title: 'tests/names.tftest.hcl', file: 'tests/names.tftest.hcl', lang: 'hcl', code: TEST,
        steps: [
          { say: '`mock_provider` fakes AWS. The test needs no account and no credentials.', lines: G.span(TEST, /^mock_provider/) },
          { say: 'A **run** plans with these variables and asserts something about the result.', lines: G.span(TEST, /^run "names_carry/, /^\}/) },
          { say: 'This one passes only if the bad input is **refused**. Test your rules, or they stop being rules.', lines: G.span(TEST, /^run "a_typo_is_refused"/, /^\}/) }
        ]
      }),

      B.term({
        id: 'm4-test-run', t: 2, src: 'rec', title: 'terraform test',
        say: 'Run the tests. Then I changed the expected name, to watch one fail.',
        lines: function () {
          return G.plain(X('test_pass'), { cmd: 'terraform test' })
            .concat(G.plain(X('test_fail').split('\n').filter(function (l) { return l.trim(); }).join('\n'), { cmd: 'terraform test    # expected name swapped to brewline-raw-dev' }));
        },
        after: 'The failure shows the actual value and the expected one. These tests cover your logic: names, loops and rules. A mock cannot tell you that AWS will accept the call.',
        afterKind: 'tip', doneSay: 'Cheap, fast and honest about its limits.'
      }),

      B.decide({
        id: 'm4-dec-env', t: 2, src: 'docs', title: 'Decision: how do you separate dev and prod?',
        scenario: 'Brewline has one AWS account for development and one for production. Production holds customer data. The same code should build both. How do you lay it out?',
        opts: [
          { t: 'One module, and a small folder for each environment with its own backend, variables and credentials', d: 'Separate state and separate access. A mistake in dev cannot touch prod.', lose: 'Some repeated lines in the two folders, and you apply twice.' },
          { t: 'One folder with two CLI workspaces, dev and prod', d: 'Almost no extra files.', lose: 'Both states sit in one backend with one set of permissions, and a forgotten `workspace select` applies to the wrong one.' },
          { t: 'One state that holds both environments', d: 'One plan shows everything.', lose: 'Every dev change plans against production, and one bad apply reaches both.' }
        ],
        pick: 0,
        why: 'Separate what must fail apart. Different accounts and different data need different state and credentials.',
        when: 'Workspaces suit short-lived copies of the same thing, such as a test stack for each pull request, in one account.'
      }),

      B.qa({
        id: 'qa-count-foreach', t: 1, tag: 'Reuse', secs: 90,
        q: 'count or for_each: which do you use and why?',
        pts: ['count addresses by position', 'for_each addresses by key', 'Removing a middle item with count rebuilds the rest', 'count is fine for on or off'],
        short: 'I use `for_each` for anything with its own identity, because the address is the key. With `count` the address is the position. In my test, removing the first of three names destroyed ' + K('count_raw').totals.destroy + ' buckets with `count` and ' + K('for_each_raw').totals.destroy + ' with `for_each`. I keep `count` for one optional resource: `count = var.enabled ? 1 : 0`.',
        fu: [['How do you switch an existing count to for_each?', 'Change the code and add a moved block for each address, from the index to the key.'], ['Can for_each use a list?', 'Not directly. Use a set of strings or a map, and the keys must be known at plan time.']],
        trap: 'Saying they are the same with different syntax.'
      }),

      B.qa({
        id: 'qa-module', t: 1, tag: 'Reuse', secs: 90,
        q: 'What is a module and when do you write one?',
        pts: ['A folder with inputs, resources, outputs', 'Write one when a shape repeats', 'Pin versions', 'Keep it small'],
        short: 'A module is a folder of Terraform with inputs and outputs. I write one when the same shape appears twice or three times and should stay the same, such as a dataset with its bucket, database and access rules. I keep it small, give it few inputs, pin its version where others use it, and test it.',
        fu: [['What is a root module?', 'The folder where you run Terraform.'], ['When not to make a module?', 'When it wraps one resource and passes every argument through. That adds a layer and removes nothing.']],
        trap: 'Making one large module with forty inputs and calling it reuse.'
      }),

      B.qa({
        id: 'qa-env', t: 2, tag: 'Layout', secs: 90,
        q: 'How do you structure Terraform for several environments?',
        pts: ['Shared modules', 'A folder and a state for each environment', 'Separate credentials', 'Promote the same module version'],
        short: 'Shared modules hold the shapes. Each environment has a small root folder with its own backend key, variable values and credentials. A change goes to dev first, and the same code and module version goes to prod. I avoid one state for everything, and I avoid relying on CLI workspaces to protect production.',
        fu: [['How do you split a big state?', 'By how often things change and who owns them: network, storage, jobs.']],
        trap: 'Answering only with "workspaces".'
      }),

      B.qa({
        id: 'qa-test', t: 2, tag: 'Testing', secs: 90,
        q: 'How do you test Terraform code?',
        pts: ['fmt and validate', 'terraform test with mocks', 'Review the plan', 'Apply to a test account for real behaviour'],
        short: 'In layers. `fmt -check` and `validate` first. `terraform test` for my own logic, with `mock_provider` so that no account is needed: names, loops, variable rules. Then the plan against the real account, which a person and a policy check. For behaviour that only the cloud knows, such as permissions, I apply to a test account.',
        fu: [['What can a mock not catch?', 'Permission errors, name clashes, service limits and provider defaults.']],
        trap: 'Saying that validate tests your infrastructure.'
      }),

      B.recap({
        n: 4, badge: 'Module Maker', color: '#155E75',
        pts: ['Validate values that become names.', 'for_each for anything with an identity.', 'Modules for shapes that repeat, pinned where shared.', 'One state and one set of credentials for each environment.'],
        lines: ['I use for_each for anything with a name of its own, because the address is the key.', 'Dev and prod get their own state and their own credentials.']
      })
    ]
  });
})();
