/* Diagram specs for the Terraform course. Plain data: nodes, edges, tags. shared/js/graph.js draws them. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});

  /* 1. The whole course: code to plan to apply, with the state file under it. */
  S.map = {
    w: 1000, h: 340,
    label: 'How Terraform works. You write code. Terraform compares the code with its state file and with what really exists, and prints a plan. A person reads the plan. Apply makes the changes in AWS and writes the new facts into the state.',
    nodes: [
      { id: 'cod', x: 0, y: 60, w: 164, h: 90, t: 'Your code', s: '.tf files in Git', c: 'src' },
      { id: 'pln', x: 279, y: 60, w: 164, h: 90, t: 'Plan', s: 'the differences', c: 'stg' },
      { id: 'app', x: 558, y: 60, w: 164, h: 90, t: 'Apply', s: 'make the changes', c: 'ing' },
      { id: 'aws', x: 836, y: 60, w: 164, h: 90, t: 'AWS', s: 'the real things', c: 'mart' },
      { id: 'sta', x: 279, y: 230, w: 164, h: 90, t: 'State', s: 'what it manages', c: 'raw' },
      { id: 'ppl', x: 558, y: 230, w: 164, h: 90, t: 'You', s: 'read, then decide', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'cod', b: 'pln', d: 'M164 105 H279', n: 1, nb: true },
      { id: 'e2', a: 'sta', b: 'pln', d: 'M361 230 V150', n: 2, bx: 361, by: 190 },
      { id: 'e3', a: 'pln', b: 'app', d: 'M443 105 H558', n: 3, nb: true },
      { id: 'e4', a: 'app', b: 'aws', d: 'M722 105 H836', n: 4, nb: true },
      { id: 'e5', a: 'ppl', b: 'app', d: 'M640 230 V150', n: 5, bx: 640, by: 190 },
      { id: 'e6', a: 'app', b: 'sta', d: 'M580 150 C580 195 510 275 443 275', n: 6, bx: 515, by: 228 }
    ],
    tags: [
      { id: 'tg_git', x: 0, y: 170, t: 'reviewed like any code', c: 'src' },
      { id: 'tg_ref', x: 700, y: 170, t: 'plan reads AWS too', c: 'mart' }
    ]
  };

  /* 2. The references of the lake decide the order. */
  S.deps = {
    w: 1000, h: 390,
    label: 'The dependencies of the lake. The raw bucket comes first, because versioning, the public access block and the loader policy refer to it. The loader role comes before its policy. The Glue database refers to nothing, so it can be made at any time.',
    nodes: [
      { id: 'bkt', x: 0, y: 70, w: 200, h: 90, t: 'raw bucket', s: 'aws_s3_bucket', c: 'src' },
      { id: 'ver', x: 400, y: 0, w: 200, h: 90, t: 'versioning', s: 'refers to the bucket', c: 'stg' },
      { id: 'pab', x: 400, y: 100, w: 200, h: 90, t: 'public block', s: 'refers to the bucket', c: 'stg' },
      { id: 'pol', x: 400, y: 200, w: 200, h: 90, t: 'loader policy', s: 'bucket and role', c: 'ing' },
      { id: 'rol', x: 0, y: 200, w: 200, h: 90, t: 'loader role', s: 'aws_iam_role', c: 'mart' },
      { id: 'gdb', x: 0, y: 300, w: 200, h: 90, t: 'Glue database', s: 'refers to nothing', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'bkt', b: 'ver', d: 'M200 115 C300 115 300 45 400 45' },
      { id: 'e2', a: 'bkt', b: 'pab', d: 'M200 115 C300 115 300 145 400 145' },
      { id: 'e3', a: 'bkt', b: 'pol', d: 'M200 115 C300 115 300 232 400 232' },
      { id: 'e4', a: 'rol', b: 'pol', d: 'M200 245 H400' }
    ],
    tags: [
      { id: 'tg_first', x: 640, y: 30, t: 'no order is written in the code', c: 'stg' },
      { id: 'tg_par', x: 640, y: 330, t: 'unrelated things run side by side', c: 'mon' }
    ]
  };

  /* 3. The three things that a plan compares. */
  S.three = {
    w: 1000, h: 300,
    label: 'A plan compares three things: the code, which is what you want; the state, which is what Terraform made last time; and reality, which it reads from AWS. Drift is a difference between state and reality.',
    nodes: [
      { id: 'cod', x: 0, y: 100, w: 220, h: 100, t: 'Code', s: 'what you want', c: 'src' },
      { id: 'sta', x: 390, y: 100, w: 220, h: 100, t: 'State', s: 'what it made', c: 'raw' },
      { id: 'rea', x: 780, y: 100, w: 220, h: 100, t: 'Reality', s: 'what exists now', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'cod', b: 'sta', d: 'M220 150 H390' },
      { id: 'e2', a: 'rea', b: 'sta', d: 'M780 150 H610' }
    ],
    tags: [
      { id: 'tg_new', x: 200, y: 40, t: 'a change in code', c: 'src' },
      { id: 'tg_drift', x: 640, y: 40, t: 'drift', c: 'mart' },
      { id: 'tg_addr', x: 390, y: 250, t: 'addresses join code to objects', c: 'raw' }
    ]
  };

  /* 4. Remote state and its lock. */
  S.lock = {
    w: 1000, h: 340,
    label: 'Remote state with a lock. A laptop and a CI runner both use one S3 bucket. The one that starts first writes a lock file next to the state. The second one is refused until the lock file is gone.',
    nodes: [
      { id: 'lap', x: 0, y: 30, w: 200, h: 90, t: 'Your laptop', s: 'terraform plan', c: 'src' },
      { id: 'ci', x: 0, y: 220, w: 200, h: 90, t: 'CI runner', s: 'terraform apply', c: 'ing' },
      { id: 'lck', x: 440, y: 30, w: 220, h: 90, t: '.tflock', s: 'who holds it', c: 'mon' },
      { id: 'sta', x: 440, y: 220, w: 220, h: 90, t: 'terraform.tfstate', s: 'one shared copy', c: 'raw' },
      { id: 'bkt', x: 800, y: 125, w: 200, h: 90, t: 'State bucket', s: 'versioned, private', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'ci', b: 'lck', d: 'M200 250 C320 250 320 90 440 90', n: 1, bx: 320, by: 170 },
      { id: 'e2', a: 'ci', b: 'sta', d: 'M200 280 H440', n: 2, bx: 320, by: 280 },
      { id: 'e3', a: 'lap', b: 'lck', d: 'M200 60 H440', n: 3, bx: 320, by: 60 },
      { id: 'e4', a: 'lck', b: 'bkt', d: 'M660 75 C730 75 730 170 800 170', nb: true },
      { id: 'e5', a: 'sta', b: 'bkt', d: 'M660 265 C730 265 730 170 800 170', nb: true }
    ],
    tags: [
      { id: 'tg_no', x: 210, y: 0, t: 'refused while the file exists', c: 'mon' }
    ]
  };

  /* 5. One module, used twice. */
  S.modules = {
    w: 1000, h: 330,
    label: 'The root configuration calls the dataset module once for each layer. Each instance of the module makes one bucket and one Glue database with names built from the environment and the layer.',
    nodes: [
      { id: 'root', x: 0, y: 120, w: 200, h: 90, t: 'Root', s: 'env = dev', c: 'src' },
      { id: 'raw', x: 390, y: 20, w: 240, h: 90, t: 'dataset["raw"]', s: 'module instance', c: 'stg' },
      { id: 'cln', x: 390, y: 220, w: 240, h: 90, t: 'dataset["clean"]', s: 'module instance', c: 'stg' },
      { id: 'o1', x: 800, y: 20, w: 200, h: 90, t: 'bucket + db', s: 'brewline-dev-raw', c: 'mart' },
      { id: 'o2', x: 800, y: 220, w: 200, h: 90, t: 'bucket + db', s: 'brewline-dev-clean', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'root', b: 'raw', d: 'M200 165 C300 165 300 65 390 65' },
      { id: 'e2', a: 'root', b: 'cln', d: 'M200 165 C300 165 300 265 390 265' },
      { id: 'e3', a: 'raw', b: 'o1', d: 'M630 65 H800' },
      { id: 'e4', a: 'cln', b: 'o2', d: 'M630 265 H800' }
    ],
    tags: [
      { id: 'tg_key', x: 210, y: 150, t: 'for_each', c: 'src' }
    ]
  };

  /* 6. A pipeline that applies the plan that was reviewed. */
  S.pipeline = {
    w: 1000, h: 300,
    label: 'A pipeline for Terraform. A pull request runs format, validate, test and plan. A gate reads the plan as data and stops a destroy of stored data. A person reviews the plan. After the merge, the pipeline applies that saved plan.',
    nodes: [
      { id: 'pr', x: 0, y: 90, w: 164, h: 90, t: 'Pull request', s: 'a change in Git', c: 'src' },
      { id: 'chk', x: 209, y: 90, w: 164, h: 90, t: 'Checks', s: 'fmt, validate, test', c: 'raw' },
      { id: 'pln', x: 418, y: 90, w: 164, h: 90, t: 'Plan', s: 'saved to a file', c: 'stg' },
      { id: 'gat', x: 627, y: 90, w: 164, h: 90, t: 'Gate + review', s: 'code and people', c: 'mon' },
      { id: 'app', x: 836, y: 90, w: 164, h: 90, t: 'Apply', s: 'the saved plan', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'pr', b: 'chk', d: 'M164 135 H209', n: 1, nb: true },
      { id: 'e2', a: 'chk', b: 'pln', d: 'M373 135 H418', n: 2, nb: true },
      { id: 'e3', a: 'pln', b: 'gat', d: 'M582 135 H627', n: 3, nb: true },
      { id: 'e4', a: 'gat', b: 'app', d: 'M791 135 H836', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_creds', x: 400, y: 230, t: 'short-lived credentials from the pipeline, no stored keys', c: 'raw' }
    ]
  };
})();
