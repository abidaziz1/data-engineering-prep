/* The project pack: LAB.pack(o) gives the last task of a project walkthrough. The learner writes the README, the test evidence and a short incident note, and downloads one Markdown file.
   The data model and the recorded run are added by the page, and the file says clearly which part is recorded and which part the learner wrote. Needs note.js. */
(function () {
  var LAB = window.LAB;
  LAB.pack = function (o) {
    return LAB.b.widget({
      id: 'm4-pack', t: 1, src: 'rec', kind: 'note', title: 'Your project pack: README, data model, tests and an incident note',
      say: 'Write it in your own words. Someone who reads it will ask you about it, so keep only what you can explain.',
      lead: 'You get one Markdown file. You write the README, the test evidence and the incident note. The data model and the recorded run are added below them. No public profile is needed.',
      file: { name: o.id + '-pack.md', title: o.title },
      fields: [
        { id: 'what', h: 'README: what does this project do?', t: 'Two or three sentences for a person who has never seen it. Say who reads the result.', rows: 3 },
        { id: 'why', h: 'README: one decision that you would defend', t: 'For example: ' + o.decision + ' Say what you did not choose, and why.', rows: 3 },
        { id: 'limits', h: 'README: what it does not cover', t: 'Name two things that a real company would still need.' },
        { id: 'proof', h: 'Test evidence: what did you check?', t: 'If you ran the project, paste the PASS and FAIL lines of your own run. If you only read it here, write that.', rows: 4 },
        { id: 'saw', h: 'Incident note: what went wrong?', t: o.incident },
        { id: 'fix', h: 'Incident note: the cause and the fix', t: 'What was the cause? What did you change? Which number proves that the fix is right?', rows: 3 },
        { id: 'next', h: 'Incident note: what stops it next time?', t: 'One check, and who gets the message.' }
      ],
      more: function () {
        return '## Data model\n\n| Table | One row is | Key | What it holds |\n| --- | --- | --- | --- |\n' + o.model.map(function (r) { return '| ' + r.join(' | ') + ' |'; }).join('\n') +
          '\n\n## Recorded run (from the walkthrough, not my run)\n\nRecorded on ' + LAB.real.meta.recorded_on + ' with ' + o.versions + '.\n\n```text\n' + o.run.trim() + '\n```\n\n' +
          'Practice project with made-up data from Data Engineering Prep. The code is in the folder `projects/' + o.dir + '`.\n';
      }
    });
  };
})();
