/* Mission 3: change what already holds data. Replacement, guards, drift, saved plans, moved, removed and import.
   Every plan on these screens comes from js/real.js. Nothing ran on AWS. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, F = G.file, C = G.counts, K = G.kase;
  var MOVED = F('moved.tf'), REMOVED = F('removed.tf'), IMPORT = F('import.tf') + '\n\n' + F('legacy.tf');
  var CODE = K('rename_code'), MV = K('moved');

  G.expect(CODE.totals.add === 1 && CODE.totals.destroy === 1 && MV.totals.add === 0 && MV.totals.destroy === 0, 'a rename without moved adds 1 and destroys 1; with moved neither');
  G.expect(/Saved plan is stale/.test(X('apply_stale')), 'an old saved plan is refused');
  G.expect(/prevent_destroy|cannot be destroyed/i.test(X('case.rename_guarded')), 'the guarded rename names the guard');
  G.expect(/Planning failed/.test(X('import_generate')) && K('import').totals['import'] === 1 && /No changes/.test(X('import_after')), 'generated config failed; the hand-written one imports 1 and the next plan is clean');
  G.expect(/refresh-only plan/.test(X('refresh_only')) && /"Enabled" -> "Suspended"/.test(X('refresh_only')), 'refresh-only shows the suspended versioning');

  var GUARD = X('case.rename_guarded').slice(X('case.rename_guarded').search(/^Error:/m)).split('\nWarning:')[0].replace(/\n+$/, '');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Change without losing data', short: 'Change safely', blurb: 'Replacements, drift, moved and import', minutes: 18,
    say: 'Creating things is easy. This mission is about changing things that already hold data.',
    goals: ['Predict whether a change updates or replaces', 'Guard stored data against a destroy', 'Handle drift and saved plans', 'Rename, hand over and import without rebuilding'],
    scenes: [
      B.widget({ id: 'm3-lab-plan', kind: 'planlab', t: 1, src: 'rec', title: 'Lab: predict the plan' }),

      B.quiz({
        id: 'm3-q-replace', t: 1, src: 'rec',
        q: 'A plan shows `-/+` on the raw bucket with `forces replacement` next to `bucket`. What happens to the files in it if this applies?',
        opts: [
          { t: 'They do not move to the new bucket. The plan deletes the old bucket and makes an empty one', fb: '' },
          { t: 'Terraform copies them to the new bucket first', fb: 'Terraform manages the bucket, not the objects in it. It copies nothing.' },
          { t: 'They stay, because S3 renames the bucket in place', fb: 'S3 has no rename. That is why the plan says replacement.' },
          { t: 'They are moved to the trash for 30 days', fb: 'S3 has no trash. A real delete of a non-empty bucket fails unless `force_destroy` is on, which is a reason to leave it off.' }
        ],
        ok: 0,
        why: 'Move the data first with a copy job, point readers at the new bucket, and remove the old one in a later change.'
      }),

      B.term({
        id: 'm3-guard', t: 1, src: 'rec', title: 'prevent_destroy stops the plan',
        say: 'Put a guard on the bucket, then try the rename again.',
        lines: function () { return G.plain('resource "aws_s3_bucket" "raw" {\n  bucket = "brewline-raw-v2"\n\n  lifecycle {\n    prevent_destroy = true\n  }\n}', { cmd: 'cat lake.tf   # the bucket block' }).concat(G.plain(GUARD, { cmd: 'terraform plan' })); },
        after: 'No plan, so no apply. Add `prevent_destroy` to anything that holds data. Its limit: delete the whole resource block and the guard goes with it. For that case you need the gate of mission 5.',
        afterKind: 'tip', doneSay: 'A cheap seat belt.'
      }),

      B.term({
        id: 'm3-drift', t: 2, src: 'rec', title: 'Look at drift without changing it',
        say: 'Someone suspended versioning by hand. A **refresh-only** plan shows what changed outside, and undoes nothing.',
        lines: function () { return G.plain(G.clip('refresh_only', /aws_s3_bucket_versioning\.raw has changed/, /^record the updated values|objects\.$/), { cmd: 'terraform plan -refresh-only' }); },
        after: 'Now you choose. Keep the code and **apply**, which switches versioning on again. Or accept the change: write it into the code. Do not leave the two apart. The full output also listed fields that the provider only filled in after the first apply, so read before you panic.',
        afterKind: 'tip', doneSay: 'Decide which side is right.'
      }),

      B.term({
        id: 'm3-saved', t: 2, src: 'rec', title: 'Apply exactly what was reviewed',
        say: 'Save a plan to a file, then apply that file. No new plan, no surprise.',
        lines: function () {
          return G.plain(X('apply_saved').split('\nWarning:')[0] + '\n\n' + G.grep('apply_saved', /^Apply complete/), { cmd: 'terraform apply saved.tfplan' })
            .concat(G.plain(X('apply_stale'), { cmd: 'terraform apply saved.tfplan    # the same file again, after the state has moved on' }));
        },
        after: '`terraform plan -out=saved.tfplan` then `apply saved.tfplan` applies what a person read. If the state changed in between, Terraform refuses the file. A saved plan can hold secrets, so keep it as private as the state.',
        afterKind: 'tip', doneSay: 'Review one plan, apply that plan.'
      }),

      B.code({
        id: 'm3-moved', t: 2, src: 'rec', title: 'moved: rename in code, keep the bucket', file: 'moved.tf', lang: 'hcl', code: MOVED,
        steps: [
          { say: 'The block `landing` is now `inbox`. Without this, the plan said **' + CODE.totals.add + ' to add, ' + CODE.totals.destroy + ' to destroy**. With it, the plan says the object has moved, and **' + MV.totals.add + ' to add, ' + MV.totals.destroy + ' to destroy**.', lines: [1, 4] }
        ],
        note: 'Use `moved` when you rename a resource, switch `count` to `for_each`, or pull resources into a module.'
      }),

      B.bug({
        id: 'm3-bug-moved', t: 2, src: 'rec',
        q: 'A refactor renamed this block from `landing` to `inbox`. The plan says 1 to destroy. Click the line of the moved block that is wrong.',
        file: 'moved.tf', lang: 'hcl',
        code: ['moved {', '  from = aws_s3_bucket.inbox', '  to   = aws_s3_bucket.landing', '}'].join('\n'),
        bad: [2, 3],
        hint: '`from` is the address that the state holds today.',
        why: 'The two addresses are swapped. `from` must be the old address, the one in state, and `to` the new one in your code.',
        fix: 'from = aws_s3_bucket.landing\n  to   = aws_s3_bucket.inbox',
        cheer: 'Old in from, new in to.'
      }),

      B.code({
        id: 'm3-removed', t: 2, src: 'rec', title: 'removed: let go without destroying', file: 'removed.tf', lang: 'hcl', code: REMOVED,
        steps: [
          { say: 'You delete the resource block and leave this in its place. `destroy = false` takes the object out of the state and leaves it in AWS. The recorded plan listed the database as no longer managed, with nothing to destroy.', lines: [1, REMOVED.split('\n').length] }
        ],
        note: 'The older way, `terraform state rm`, does the same from the command line, with no plan and no review.'
      }),

      B.code({
        id: 'm3-import', t: 2, src: 'rec', title: 'import: adopt what somebody made by hand', file: 'import.tf', lang: 'hcl', code: IMPORT,
        steps: [
          { say: 'An `import` block names the real object by its id and the address it gets.', lines: [1, 4] },
          { say: 'You also write the resource block. Keep it short: only what you want to manage.', lines: G.span(IMPORT, /resource "aws_s3_bucket" "legacy"/, /^\}/) }
        ],
        note: 'The plan shows `1 to import`, so the import goes through review like any change.'
      }),

      B.term({
        id: 'm3-generate', t: 2, src: 'rec', title: 'Generated code needs an editor',
        say: 'Terraform can write the block for you with `-generate-config-out`. I tried it. Read the result.',
        lines: function () { return G.plain(G.clip('generated', /^resource "aws_s3_bucket"/, 12), { cmd: 'terraform plan -generate-config-out=generated.tf    # then: cat generated.tf' }).concat([{ c: 'dim', t: '  ...', d: 200 }]).concat(G.plain(G.clip('import_generate', /^Error: Value for unconfigurable attribute/, 6))); },
        after: 'The draft copied **read-only** values such as `arn` into the code, so the plan failed. The feature is still marked experimental. Use it as a draft: delete what you do not set yourself, plan again, and stop only when the plan says `1 to import, 0 to change`.',
        afterKind: 'warn', doneSay: 'A draft, not a result.'
      }),

      B.term({
        id: 'm3-imported', t: 2, src: 'rec', title: 'The import, applied',
        say: 'With the short block written by hand, the plan was clean.',
        lines: function () { return G.plain(G.grep('import_apply', /^Plan:|Importing\.\.\.|Import complete|^Apply complete/), { cmd: 'terraform apply' }).concat(G.plain(G.clip('import_after', /^No changes/, 1), { cmd: 'terraform plan' })); },
        after: 'The proof of a good import is the **next** plan: no changes.',
        afterKind: 'tip', doneSay: 'Now it is code.'
      }),

      B.incident({
        id: 'm3-inc-destroy', t: 2, src: 'rec', title: 'Incident: a small refactor wants to destroy', time: '16:55',
        alert: '**The plan for a "tidy up" pull request says ' + G.sum(CODE.totals) + '.** The author only renamed a block. Release is at 17:00.',
        clues: ['The bucket name in AWS does not change in the diff', 'The destroyed address and the created one differ only in the local name', 'No moved block is in the pull request'],
        opts: [
          { t: 'Hold the change, add a `moved` block from the old address to the new one, and plan until it shows nothing to add and nothing to destroy', fb: '' },
          { t: 'Apply it now: the name matches, so the same bucket comes back', fb: 'Delete then create gives you an empty bucket, and the delete of a full bucket fails halfway through the apply.' },
          { t: 'Add `-target` to apply only the new resource', fb: 'The destroy stays pending and hits the next person. -target is for emergencies, not for hiding a plan.' },
          { t: 'Edit the state file so that the old name becomes the new name', fb: 'Hand edits of state break it easily and leave no review. `moved` does the same in code.' }
        ],
        best: 0,
        why: 'A rename changes the address, and the address is how state finds the object. `moved` carries the link across.',
        checks: [['Count the pairs', 'Equal adds and destroys after a refactor usually means a lost address.'], ['Read the names', 'The same real name on both sides confirms it.'], ['Release time', 'A refactor can wait. Data loss cannot be undone.']],
        tell: 'A tidy-up renamed a resource block, and the plan wanted to delete the bucket and create it again. I held the change, added a moved block, and applied it once the plan showed nothing added and nothing destroyed.',
        prevent: ['A refactor pull request must show nothing to add and nothing to destroy', 'prevent_destroy on every bucket that holds data', 'A gate that fails the pipeline on a destroy of stored data']
      }),

      B.qa({
        id: 'qa-replace', t: 1, tag: 'Change', secs: 90,
        q: 'What is the difference between an update and a replacement in a plan, and why do you care?',
        pts: ['~ changes the live object', '-/+ destroys and creates', 'Replacement loses data and may change ids', 'forces replacement names the cause'],
        short: 'An update, `~`, changes the live object. A replacement, `-/+` or `+/-`, destroys it and makes a new one, because the provider cannot change that attribute. For anything that holds data the new one starts empty, and ids may change for everything that points at it. The plan marks the attribute with `forces replacement`, so I read for that and stop.',
        fu: [['How do you keep downtime low?', '`create_before_destroy`, where two objects can exist at once. It still copies no data.'], ['How do you stop it happening at all?', '`prevent_destroy` on the resource, plus a pipeline check on the plan.']],
        trap: 'Saying create_before_destroy preserves data.'
      }),

      B.qa({
        id: 'qa-drift', t: 2, tag: 'Change', secs: 90,
        q: 'Someone changed a resource in the console. How do you find it and fix it?',
        pts: ['plan reads real objects and shows the difference', 'plan -refresh-only to look without acting', 'Decide which side is right', 'Schedule a plan to detect drift'],
        short: 'A normal plan reads the real objects and shows the difference. With `-refresh-only` I see what changed outside without planning to undo it. Then I decide: apply to restore the code, or change the code to match. To catch it early I run a scheduled plan with `-detailed-exitcode`, which returns 2 when there is a difference.',
        fu: [['What can drift detection miss?', 'Objects that Terraform does not manage at all, and attributes that the provider does not read.']],
        trap: 'Assuming Terraform notices changes on its own. It only looks when you run it.'
      }),

      B.qa({
        id: 'qa-import', t: 2, tag: 'Change', secs: 90,
        q: 'You inherit resources that were built by hand. How do you bring them under Terraform?',
        pts: ['import block plus resource block', 'Plan until it shows import only', 'Generated config is a draft', 'Small batches, low risk first'],
        short: 'I write an `import` block with the real id and a matching resource block, then plan. I adjust the code until the plan shows imports and no changes, and apply. `-generate-config-out` gives a draft, but in my test it wrote read-only attributes that failed the plan. I start with low-risk resources and go in small batches.',
        fu: [['What if the plan wants to change something after import?', 'Then the code does not match reality yet. Fix the code, not the resource.']],
        trap: 'Saying that import writes your code for you and you are done.'
      }),

      B.qa({
        id: 'qa-rename', t: 2, tag: 'Change', secs: 60,
        q: 'How do you rename a resource in code without recreating it?',
        pts: ['The address changes', 'Add a moved block with from and to', 'Plan shows has moved to', 'Better than state mv because it is reviewed'],
        short: 'The address changes, so I add `moved { from = old to = new }`. The plan then says the object has moved and adds and destroys nothing. It lives in Git, so everyone who applies the code gets the same move. `terraform state mv` does it by hand for one state only.',
        fu: [['When can you delete the moved block?', 'When every state that used the old address has applied it. In a shared module, keep it longer.']],
        trap: 'Renaming the real object and the block in one change and hoping.'
      }),

      B.recap({
        n: 3, badge: 'Plan Reader', color: '#0E7490',
        pts: ['`~` updates. `-/+` replaces and empties.', '`prevent_destroy` on stored data.', 'Apply a saved plan in pipelines.', '`moved`, `removed` and `import` change ownership without rebuilding.'],
        lines: ['Before an apply I look for destroys and for the words forces replacement.', 'I rename with a moved block, and I hand over with a removed block.']
      })
    ]
  });
})();
