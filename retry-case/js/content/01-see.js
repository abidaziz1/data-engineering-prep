/* Mission 1: watch one job write the same day twice, and choose a safe way to write. No code. */
(function () {
  var B = LAB.b, S = LAB.retry, m = S.money, ONE = S.shown('runs')[0], TWO = S.shown('runs')[1];
  S.expect(ONE[0] === 9 && ONE[2] === 127 && TWO[0] === 18 && TWO[1] === 9 && TWO[2] === 254, 'one run gives 9 rows and 127.00, and two runs give 18 rows and 254.00');
  S.expect(S.ready('load', 'Keep the job as it is: append').bad.join() === 'retry,fix', 'appending breaks on a retry and on a correction');
  S.expect(S.ready('load', 'Append only the order numbers that are not there yet').bad.join() === 'fix', 'adding only new orders breaks on a correction');
  S.expect(S.ready('load', 'Delete everything, then insert').bad.join() === 'broken', 'two separate steps break when the run fails');

  LAB.addChapter({
    id: 'm1', n: 1, noIntro: true, title: 'See the two runs', short: 'See it', blurb: 'One failed step, one retry, a number that doubles. No code.', minutes: 5,
    scenes: [
      B.widget({ id: 'm1-see', t: 1, src: 'rec', kind: 'runs', title: 'The report is exactly double' }),
      B.widget({ id: 'm1-pick', t: 1, src: 'rec', kind: 'loader', task: true, title: 'Choose how the job writes, then break it' }),
      B.talk({
        id: 'm1-word', t: 1, src: 'rec', title: 'Safe to run again', cols: 1,
        say: 'You found the way that holds. Here is the idea behind it, in three short steps.',
        items: [
          ['Jobs run again', 'A network drops, a disk fills up, a person presses the button. The scheduler tries again, and that is what you want.', 'A retry is normal.'],
          ['So a job must be harmless the second time', 'Run it once or run it five times: the table looks the same. The word for this is ==idempotent==.', 'Idempotent means: running it again changes nothing.'],
          ['And harmless when it fails halfway', 'A **transaction** makes several statements into one step. All of them happen, or none. Readers see the old rows until the new ones are complete.', 'All or nothing.']
        ]
      }),
      B.quiz({
        id: 'm1-q', t: 1, q: 'A job runs two times by mistake. Which of these steps does no harm the second time?',
        opts: [
          { t: 'Add 5 to the stock of mugs', fb: 'Two runs add 10. Adding to a number is not safe to repeat.' },
          { t: 'Send the customer the message "your order is on the way"', fb: 'The customer gets two messages. Sending cannot be taken back.' },
          { t: 'Set the stock of mugs to 40', fb: '' },
          { t: 'Add a row to the report for each sale of today', fb: 'That is our job. Two runs give two rows for each sale.' }
        ],
        ok: 2, why: '"Set it to 40" gives 40 after one run and after five. "Add 5" and "add a row" depend on what is there already. When you can, write the end state, not the change.'
      }),
      B.recap({
        id: 'm1-recap', n: 1, badge: 'Log Reader', color: '#FDE68A',
        pts: ['The job wrote ' + ONE[0] + ' rows, failed on its last step and ran again. The report said ' + m(TWO[2]) + ' in place of ' + m(ONE[2]) + '.', 'A retry is normal. A job that only adds rows is not safe to retry.', 'Replace the rows as **one step**: all of it happens, or none.', 'A number that is exactly double often means a load ran two times.'],
        lines: ['The job ran twice, and it only knows how to add.', 'I make a load safe to run again before I turn on retries.']
      })
    ]
  });
})();
