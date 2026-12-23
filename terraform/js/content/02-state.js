/* Mission 2: what state is, what it holds, and how a team shares it without overwriting each other.
   The lock errors and the state outputs come from js/real.js. The state bucket was a bucket in moto. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, F = G.file, C = G.counts;
  var BACKEND = F('backend.tf'), WO = F('secret_new.tf');
  var REMOTE = C('remote'), STATE = C('state'), SEC = C('secrets');

  var has = function (list, suffix) { return list.some(function (k) { return k.slice(-suffix.length) === suffix; }); };
  G.expect(!has(REMOTE.keys, '.tflock') && has(REMOTE.keys_locked, '.tflock') && has(REMOTE.keys_killed, '.tflock') && !has(REMOTE.keys_unlocked, '.tflock'), 'the lock object exists during an apply and after a kill, and is gone after unlock');
  G.expect(REMOTE.local_bytes === 0, 'after the migration the local state file is empty');
  G.expect(SEC.generated.state && SEC.variable.state && !SEC.writeonly.state && SEC.writeonly.manager, 'two of three ways leave the password in state');
  G.expect(C('secret_output').prints_it === true, 'output -raw prints a sensitive value');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'State, secrets and locks', short: 'State', blurb: 'The file that remembers, and how to share it', minutes: 16,
    say: 'State is the part of Terraform that interviewers ask about most, and the part that hurts most when it goes wrong.',
    goals: ['Say what state holds and why Terraform needs it', 'Find out where a password ends up', 'Move state to a bucket with a lock', 'Recover safely from a stuck lock'],
    scenes: [
      B.flow({
        id: 'm2-three', t: 1, src: 'docs', title: 'Code, state and reality', g: 'three',
        steps: [
          { say: 'A plan is a three-way comparison. Press Next.', focus: ['cod', 'sta', 'rea'] },
          { say: 'You edit code. The plan compares it with the state and shows your change.', on: ['e1'], focus: ['cod', 'sta'], tags: ['tg_new'], cap: 'A change that you wrote.' },
          { say: 'Somebody edits AWS by hand. The plan reads the real object, sees that it no longer matches, and tells you. That difference is called **drift**.', on: ['e2'], focus: ['rea', 'sta'], tags: ['tg_drift'], cap: 'A change that you did not write.' },
          { say: 'The glue is the **address**. `aws_s3_bucket.raw` in the code, the entry with the same address in the state, and the real bucket named there.', focus: ['cod', 'sta', 'rea'], tags: ['tg_addr'], cap: 'Address to object.' }
        ]
      }),

      B.code({
        id: 'm2-show', t: 1, src: 'rec', title: 'What the state remembers about one bucket', file: 'terraform state show aws_s3_bucket.raw', lang: 'hcl', code: X('state_show').replace(/\n+$/, ''),
        steps: [
          { say: 'This is the record for one resource. You asked for one argument, the bucket name. AWS answered with many more, and the state keeps them all.', lines: G.span(X('state_show'), /^resource/, /bucket_regional_domain_name/) },
          { say: 'The `id` is how Terraform finds the real bucket again at the next plan.', lines: G.span(X('state_show'), /^\s*id\s+=/) }
        ],
        note: 'The state file is JSON, in format version ' + STATE.version + '. Do not edit it by hand. Use the `terraform state` commands.'
      }),

      B.quiz({
        id: 'm2-q-why', t: 1, src: 'docs',
        q: 'Why does Terraform keep a state file at all, when it could just ask AWS what exists?',
        opts: [
          { t: 'AWS cannot tell which of its objects belong to which block of your code', fb: '' },
          { t: 'The AWS API cannot list buckets', fb: 'It can. Listing is not the problem. Knowing which one is yours is.' },
          { t: 'State is a backup of the data in the buckets', fb: 'State holds attributes, not the objects inside a bucket.' },
          { t: 'State is only there to make plans faster', fb: 'It helps speed, but the mapping from address to object is why it must exist.' }
        ],
        ok: 0,
        why: 'Your account holds many buckets. State says which one is `aws_s3_bucket.raw`, and which ones Terraform must leave alone.'
      }),

      B.widget({ id: 'm2-lab-secret', kind: 'secretlab', t: 2, src: 'rec', title: 'Lab: where does the password end up?' }),

      B.code({
        id: 'm2-writeonly', t: 2, src: 'rec', title: 'The way that writes nothing down', file: 'secret.tf', lang: 'hcl', code: WO,
        steps: [
          { say: 'An **ephemeral** resource exists only while Terraform runs. Its value is never saved.', lines: G.span(WO, /^ephemeral/, /^\}/) },
          { say: 'A **write-only** argument, ending in `_wo`, is sent to AWS and not stored. Because Terraform cannot compare what it did not keep, you raise the version number to send a new value.', lines: G.span(WO, /secret_string_wo /, /secret_string_wo_version/) }
        ],
        note: 'Ephemeral resources need Terraform 1.10, write-only arguments need 1.11. The provider must offer the `_wo` argument.'
      }),

      B.term({
        id: 'm2-sensitive', t: 1, src: 'rec', title: 'sensitive is not secret',
        say: 'The first version of this code has an output marked `sensitive`. Watch what it hides.',
        lines: function () { return G.plain(X('secret_output'), { cmd: 'terraform output' }).concat([{ c: 'cmd', t: '$ terraform output -raw warehouse_password', d: 400 }, { c: 'warn', t: '(prints the password in plain text; not shown here)', d: 200 }]); },
        after: '`sensitive = true` keeps a value off your screen and out of logs. **It does not encrypt the state.** Anyone who can read the state can read the password. In the recording, `output -raw` printed it.',
        afterKind: 'warn', doneSay: 'Protect the state like a password file.'
      }),

      B.code({
        id: 'm2-backend', t: 2, src: 'rec', title: 'backend.tf: one shared state, with a lock', file: 'backend.tf', lang: 'hcl', code: BACKEND,
        steps: [
          { say: 'A **backend** says where state lives. Here: an S3 bucket, under one key for this project. One key for each environment and each project.', lines: G.span(BACKEND, /backend "s3"/, /region/) },
          { say: '`use_lockfile = true` makes S3 itself hold the lock, in a file next to the state. Before Terraform 1.10 you needed a DynamoDB table for this, and you will still see those in older repositories.', lines: G.span(BACKEND, /use_lockfile/) },
          { say: 'The rest of the lines point at moto. For a real bucket you delete them. Turn on **versioning** and default encryption on the state bucket, and block public access.', lines: G.span(BACKEND, /access_key/, /^\s*endpoints|^\s*\}\s*$/) }
        ]
      }),

      B.term({
        id: 'm2-migrate', t: 2, src: 'rec', title: 'Move the state into the bucket',
        say: 'The lake already has local state. `init -migrate-state` copies it into the bucket.',
        lines: function () { return G.plain(X('migrate'), { cmd: 'terraform init -migrate-state' }); },
        after: 'The bucket now holds `lake/terraform.tfstate` and the local file is empty. Your teammate runs `init` in the same folder and sees the same state.',
        afterKind: 'tip', doneSay: 'One copy, shared.'
      }),

      B.flow({
        id: 'm2-lock-flow', t: 2, src: 'rec', title: 'The lock: one writer at a time', g: 'lock', legend: true,
        steps: [
          { say: 'A CI job and your laptop use the same state. Press Next to watch them.', focus: ['lap', 'ci', 'bkt'] },
          { say: 'The CI job starts an apply and first writes a **lock file**. S3 accepts it only if no lock file exists.', on: ['e1', 'e4'], focus: ['ci', 'lck', 'bkt'], cap: 'Take the lock.' },
          { say: 'It then works with the state.', on: ['e2', 'e5'], focus: ['ci', 'sta', 'bkt'], cap: 'Work.' },
          { say: 'You run a plan. Your write of the lock file is refused, because the file exists. You get an error that says who holds it.', on: ['e3'], focus: ['lap', 'lck'], tags: ['tg_no'], cap: 'Wait your turn.' }
        ]
      }),

      B.code({
        id: 'm2-lockfile', t: 2, src: 'rec', title: 'What the lock file says', file: 'lake/terraform.tfstate.tflock', lang: 'json', code: X('lock_object').replace(/\n+$/, ''),
        steps: [
          { say: 'The lock is a small JSON file: who, which operation, when. The id and the time are masked in this recording.', lines: [1, X('lock_object').replace(/\n+$/, '').split('\n').length] }
        ]
      }),

      B.term({
        id: 'm2-lock-error', t: 2, src: 'rec', title: 'The second person is refused',
        say: 'While a slow apply ran, I ran `plan` from the same project. Press Next.',
        lines: function () { return G.plain(X('lock_error'), { cmd: 'terraform plan' }); },
        after: 'Read **Who**, **Operation** and **Created**. Then go and ask that person or look at that pipeline run. The S3 error underneath, `PreconditionFailed`, means that the lock file already exists.',
        afterKind: 'tip', doneSay: 'This error is the lock doing its job.'
      }),

      B.incident({
        id: 'm2-inc-stuck', t: 2, src: 'rec', title: 'Incident: the lock that never goes away', time: '07:40',
        alert: '**Every plan of the lake fails with "Error acquiring the state lock".** The lock says OperationTypeApply, created at 02:00. The nightly pipeline runner was shut down by a spot interruption at 02:03.',
        clues: ['The pipeline run of 02:00 shows as cancelled', 'No Terraform process is running anywhere', 'The bucket still holds `terraform.tfstate.tflock`', 'In the recording, a killed apply left the same file behind'],
        opts: [
          { t: 'Check that no apply is still running, run `terraform force-unlock` with the lock id, then plan and read what the dead run left undone', fb: '' },
          { t: 'Add `-lock=false` to the pipeline so that this cannot block again', fb: 'The next time two applies overlap, both write the state and one set of changes is lost.' },
          { t: 'Delete the state file and let the next apply build it again', fb: 'Terraform would forget every resource and try to create them all. The lock is a different file.' },
          { t: 'Delete the lock file at once, before anyone complains', fb: 'If the run is in fact alive, you now have two writers. Confirm that first, then use force-unlock, which checks the id.' }
        ],
        best: 0,
        why: 'A lock that outlives its process is normal after a crash. The risk is unlocking while the owner still works. Confirm, unlock with the id, then **plan**: a half-finished apply shows as remaining changes.',
        checks: [['Is it dead?', 'Look at the pipeline run and at the Who line.'], ['What was left?', 'Plan after unlocking. It lists what the dead run did not finish.'], ['Why did it die?', 'Do not run a long apply on a machine that can vanish.']],
        tell: 'The nightly apply was killed and left the state lock behind, so every plan failed. I checked that no run was alive, unlocked with the lock id, and planned to see what was unfinished before applying it.',
        prevent: ['Run applies on runners that are not interrupted in the middle of a job', 'One apply at a time for each state, set in the pipeline', 'An alert when a lock is older than the longest normal apply']
      }),

      B.term({
        id: 'm2-unlock', t: 2, src: 'rec', title: 'force-unlock, then look',
        say: 'The owner is confirmed dead. Unlock with the id from the error.',
        lines: function () { return G.plain(X('unlock'), { cmd: 'terraform force-unlock -force <ID from the error>' }); },
        after: '`-force` skips the yes/no question, which suited a recording. By hand, leave it off and read the question.',
        afterKind: 'warn', doneSay: 'Now plan before you do anything else.'
      }),

      B.decide({
        id: 'm2-dec-state', t: 2, src: 'docs', title: 'Decision: where does the state live?',
        scenario: 'Three engineers and a CI pipeline will manage the Brewline lake. Today one laptop holds `terraform.tfstate`. What do you do?',
        opts: [
          { t: 'An S3 backend with `use_lockfile`, versioning and encryption on the bucket, and read access for very few people', d: 'One copy, a lock, a way back to an older version, and a short list of readers.', lose: 'You need a bucket before the first apply, made once by hand or by a small separate project.' },
          { t: 'Commit terraform.tfstate to the Git repository', d: 'Everybody has it and history is kept.', lose: 'No lock, merge conflicts in JSON, and every password in state is now in Git history for good.' },
          { t: 'Each engineer keeps their own state file', d: 'No setup and no waiting for a lock.', lose: 'Each file knows part of the truth. The second apply tries to create what the first one made.' }
        ],
        pick: 0,
        why: 'Shared state needs three things: one copy, one writer at a time, and a way back. A hosted service such as HCP Terraform gives the same three.',
        when: 'A throwaway experiment by one person can keep local state, until a second person joins.'
      }),

      B.qa({
        id: 'qa-state', t: 1, tag: 'State', secs: 90,
        q: 'What is Terraform state, and why does it matter?',
        pts: ['Maps code addresses to real objects', 'Stores attributes, including secrets', 'Needed to know what to change or destroy', 'Shared, locked and backed up in a team'],
        short: 'State is Terraform\'s record of what it manages. It maps each address, such as `aws_s3_bucket.raw`, to a real object and keeps its attributes. Without it Terraform cannot tell its own bucket from any other. It can contain secrets, so it belongs in a private, encrypted, versioned backend with a lock, never in Git.',
        fu: [['You lose the state file. Now what?', 'Restore an older version from the state bucket. Without one, import each object by hand.'], ['How do you read it?', 'With `terraform state list` and `state show`, or `terraform show -json` for a program.']],
        trap: 'Saying that state is a cache that Terraform can rebuild. It cannot.'
      }),

      B.qa({
        id: 'qa-lock', t: 2, tag: 'State', secs: 90,
        q: 'Two people run apply at the same time. What happens?',
        pts: ['With a locking backend the second one is refused', 'The error shows who and when', 'Without a lock the last write wins', 'force-unlock only when the owner is dead'],
        short: 'With a lock, the first apply writes a lock file and the second gets "Error acquiring the state lock" with the owner and the time. It waits or retries. Without a lock both read the same state, both change things, and the second write of the state drops what the first recorded. After a crash the lock can stay. I confirm that the owner is gone, run `force-unlock` with the id, and plan.',
        fu: [['How do you avoid this in CI?', 'One apply job at a time for each state, for example a concurrency group.'], ['Is -lock=false ever right?', 'Almost never. A read-only look at a broken setup is the usual exception.']],
        trap: 'Deleting the lock as the first step.',
        real: 'In the recording a second plan was refused while a slow apply held the lock, and a killed apply left the lock behind.'
      }),

      B.qa({
        id: 'qa-secrets', t: 2, tag: 'Secrets', secs: 90,
        q: 'How do you handle passwords in Terraform?',
        pts: ['sensitive only hides output', 'State and saved plans can hold the value', 'Ephemeral and write-only keep it out', 'Or create the secret outside and reference it'],
        short: '`sensitive` only hides a value on screen. In my recording a password from `random_password` and one from a sensitive variable were both written into the state in plain text. With an ephemeral value and a write-only argument, the secret reached Secrets Manager and neither the state nor the saved plan. Where a provider has no write-only argument, I let the service create the password, or set it outside Terraform and pass around its name.',
        fu: [['So is the state safe to share?', 'No. Treat every state file as a secret. Restrict who reads it.'], ['How do you rotate a write-only value?', 'Raise the version argument. Terraform cannot see that the value changed.']],
        trap: 'Saying that marking the variable sensitive solves it.'
      }),

      B.qa({
        id: 'qa-backend', t: 1, tag: 'State', secs: 60,
        q: 'What is a backend?',
        pts: ['Where state is stored', 'Often also provides locking', 'Local by default', 'S3, GCS, Azure Storage or HCP Terraform'],
        short: 'The backend says where Terraform keeps state. The default is a local file. A team uses a remote one, such as S3 with a lock file, so that everyone and the pipeline read and write the same copy, one at a time.',
        fu: [['Can the backend block use variables?', 'Not ordinary input variables in the classic form. Pass `-backend-config` at init for values that differ.']],
        trap: 'Mixing up the backend and the provider.'
      }),

      B.recap({
        n: 2, badge: 'State Keeper', color: '#115E59',
        pts: ['State joins addresses to real objects. Losing it hurts.', 'sensitive hides a value on screen only. Keep secrets out with ephemeral and write-only.', 'One shared, locked, versioned state.', 'A stuck lock: confirm the owner is dead, unlock by id, plan.'],
        lines: ['State maps my code to real objects, so I keep it shared, locked, versioned and private.', 'sensitive hides a value on screen. It does not keep it out of state.']
      })
    ]
  });
})();
