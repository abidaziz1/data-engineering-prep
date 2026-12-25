/* Terraform: tutorial settings. Edit and reload.
   coach: which illustrated coach teaches this course (see js/coach-idris.js). This course uses Coach Idris.
   coachPhoto: put a picture next to this file (for example coach.jpg) and set the path. Leave it empty to keep the illustration. */
window.LAB = window.LAB || {};
LAB.config = {
  id: 'terraform',
  storageKey: 'dep.terraform.v1',
  coachPhoto: '',
  coach: { id: 'idris', name: 'Idris', role: 'your infrastructure coach' },
  defaultTrack: 'senior',
  goalsTitle: 'After this mission you can:',
  welcome: {
    titleHtml: 'Terraform<br><span>for data engineers</span>',
    sub: 'Plan · State · Change · Reuse · Ship',
    say: 'Hi, I am Coach Idris. Brewline built its data lake by clicking in a console. Now nobody knows who turned versioning off, the test account does not match production, and one rename nearly deleted a bucket. You will write the lake as code, read every plan before you apply it, break state on purpose, and learn which changes destroy data.',
    question: 'Which path fits you?',
    note: 'Switch any time from the Map button. Progress saves in this browser. Every output comes from real Terraform and the real AWS provider, run against moto, a program on one computer that answers like AWS. Nothing ran on AWS, so timings, permissions and price are not shown.'
  },
  rhythm: [
    { k: 'see', b: 'SEE', t: 'Read real plans, state files, lock errors and test runs' },
    { k: 'try', b: 'TRY', t: 'Labs, quizzes, bug hunts and design decisions' },
    { k: 'say', b: 'SAY', t: 'Answer the interview questions out loud' }
  ],
  tracks: [
    { id: 'junior', level: 1, name: 'Junior path', text: 'What a junior data engineer is asked about Terraform, and expected to do: write a resource, run init, plan and apply, say what state is and where it lives, and read a plan well enough to spot a destroy.' },
    { id: 'senior', level: 2, name: 'Senior path', text: 'Adds the decisions: remote state and locks, secrets in state, replacements, drift, import and moved, count against for_each, modules and environments, tests, and a gate that stops a risky plan.' },
    { id: 'all', level: 3, name: 'Everything', text: 'Adds a few screens of finer points, all from documentation and none of them run: policy tools, how OpenTofu differs, and splitting a large state.' }
  ],
  tierLabels: { 2: 'Senior', 3: 'Extra' },
  srcLabels: { rec: 'Recorded', docs: 'From documentation' },
  levels: ['Newcomer', 'First Apply', 'State Keeper', 'Plan Reader', 'Module Maker', 'Shipper'],
  miniMap: {
    caption: 'You are here in the Terraform course:',
    row1: [['src', 'Code and plan'], ['stg', 'First apply'], ['ing', 'State']],
    row2: [['mart', 'Safe change'], ['mon', 'Reuse and ship']]
  },
  /* the coding rounds in Python run in the browser (shared/js/py-lab.js). verify/practice has their tests, and dev/capture_python.py records what they accept. */
  practice: { python: 'js/practice-py.js' },
  langLabels: { hcl: 'Terraform', python: 'Python', json: 'JSON', bash: 'Shell', yaml: 'YAML', text: 'Text', ini: 'Config' }
};
