/* Mission 0: pick a path, see the whole picture, and learn three words.
   The numbers on the screens come from js/real.js: what Terraform printed when the files of verify/project ran against moto.
   The advice about levels and answers is a way of working, from documentation and experience. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var FIRST = G.counts('first'), RENAME = G.kase('rename'), COUNT = G.kase('count_raw');

  G.expect(FIRST.add === 4 && RENAME.totals.destroy === 3 && COUNT.totals.destroy === 3, 'the first plan adds 4; the rename destroys 3; removing raw from a count list destroys 3');

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 7,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.talk({
        id: 'm0-clicks', t: 1, src: 'docs', title: 'What clicking in a console costs',
        say: 'Brewline built its lake by hand: a bucket here, a role there. Four things went wrong, and you may have met each one. Press Next.',
        items: [
          ['Nobody knows who changed it', 'Versioning is off on the raw bucket. No file says it was ever on, and no review shows who turned it off.', 'A console has no pull request.', 'think'],
          ['Test is not production', 'The test account was built from memory. A job passes there and fails in production because one permission is missing.', 'Two hand-built copies drift apart.', 'oops'],
          ['A rename is a delete', 'Somebody "renames" a bucket. S3 cannot do that, so it means a new empty bucket and a deleted old one. In this course the plan says so before it happens: **' + RENAME.totals.destroy + ' to destroy**.', 'Read the plan before the change, not after.', 'oops'],
          ['Nothing can be rebuilt', 'A region fails or an account is wiped. You rebuild from screenshots and a wiki page from 2023.', 'Code is the only documentation that you can run.', 'cheer']
        ],
        cols: 1
      }),

      B.flow({
        id: 'm0-map', t: 1, src: 'docs', title: 'How Terraform works', g: 'map', legend: true,
        steps: [
          { say: 'This picture is the whole course. You write **code**. Terraform turns it into a **plan**, you read it, and **apply** makes it real. Press Next.', focus: ['cod', 'pln', 'app', 'aws', 'sta', 'ppl'], cap: 'Code, plan, apply.' },
          { say: 'Step 1. Your `.tf` files say what should exist. They do not say how to make it or in which order. They live in Git and get reviewed like any other code.', on: ['e1'], focus: ['cod', 'pln'], tags: ['tg_git'], cap: 'You declare the result.' },
          { say: 'Step 2. The **state** file records what Terraform made and which real object belongs to which block of code. The plan reads it, and reads the real objects in AWS too.', on: ['e2'], focus: ['sta', 'pln'], tags: ['tg_ref'], cap: 'State is the memory.' },
          { say: 'Step 3. The **plan** lists what would be created, changed, replaced or destroyed. Nothing has happened yet.', on: ['e3'], focus: ['pln', 'app'], cap: 'A preview that you can read.' },
          { say: 'Step 4. **Apply** calls the AWS API and makes the changes.', on: ['e4'], focus: ['app', 'aws'], cap: 'Now it is real.' },
          { say: 'Step 5. Between the plan and the apply stands a person, or a rule that a person wrote. Most Terraform accidents are a `destroy` that nobody read.', on: ['e5'], focus: ['ppl', 'app'], cap: 'Read first.' },
          { say: 'Step 6. Apply writes what it did into the state. Lose that file and Terraform forgets that it ever made your bucket.', on: ['e6'], focus: ['app', 'sta'], cap: 'Keep the state safe.' }
        ]
      }),

      B.talk({
        id: 'm0-words', t: 1, src: 'docs', title: 'Three words before you start',
        say: 'Three words carry most of the course. Press Next for each.',
        items: [
          ['Provider', 'A plugin that knows one API. The `aws` provider turns a block of code into AWS calls. This course ran version **' + M('providers').aws + '**.', 'Terraform itself knows nothing about AWS.'],
          ['Resource', 'One thing that Terraform manages: a bucket, a role, a Glue database. You give it a type and a local name, such as `aws_s3_bucket.raw`.', 'Type and name make the address.', 'think'],
          ['State', 'A JSON file that joins each address to a real object and remembers its attributes. It can hold passwords, as mission 2 shows.', 'Treat it as data and as a secret.', 'oops']
        ],
        cols: 3
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'A data engineer is rarely hired as a Terraform expert. You are expected to ship your own buckets, roles and jobs without breaking anyone else\'s. Press Next.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Daily work', 'Write a resource, run init, plan and apply.', 'Set up the layout, the backend and the pipeline that others use.'],
          ['Reading a plan', 'Spot a destroy and ask before applying it.', 'Say why something is replaced and how to avoid it.'],
          ['State', 'Say what it is and why it is shared.', 'Design backends and locks, recover from a stuck lock, keep secrets out.'],
          ['Change', 'Make a small change safely.', 'Rename, move and import without destroying data.'],
          ['Reuse', 'Use variables and an existing module.', 'Decide what becomes a module, and test it.'],
          ['Safety', 'Never apply what you did not read.', 'Build the gate that stops a bad plan for the whole team.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are the base. A junior who reads plans carefully is already better than one who types fast.' },
          { upto: 6, say: 'The last three rows separate the levels: change, reuse and safety. Each has a recorded case in this course.' }
        ]
      }),

      B.quiz({
        id: 'm0-q-plan', t: 1, src: 'docs',
        q: 'You run `terraform plan` and it lists **1 to destroy**. What has happened to your AWS account so far?',
        opts: [
          { t: 'Nothing. A plan reads and compares. Only an apply changes things', fb: '' },
          { t: 'The object is deleted, and apply will finish the other changes', fb: 'A plan never deletes. It only says what an apply would do.' },
          { t: 'The object is marked for deletion and AWS removes it in 24 hours', fb: 'AWS knows nothing about your plan. The plan is a report on your side.' },
          { t: 'The object is removed from the state but still exists', fb: 'A plan changes neither AWS nor the state file.' }
        ],
        ok: 0,
        why: 'A plan is a preview. That is your one free chance to notice the destroy.'
      })
    ]
  });
})();
