/* Mission 5: the same mistake in other tools, a note that you keep, and one page to review. */
(function () {
  var B = LAB.b, S = LAB.sales;
  LAB.addChapter({
    id: 'm5', n: 5, title: 'Find it at work', short: 'Next', blurb: 'The same mistake in dbt, a dashboard and a full project', minutes: 7,
    goals: ['Recognise the same mistake in other tools', 'Write a short note about this incident in your own words'],
    say: 'The same mistake lives in every tool that joins tables. Here is where to meet it next. Then write a short note that you can keep.',
    scenes: [
      B.widget({
        id: 'm5-next', t: 1, src: 'rec', kind: 'nexts', title: 'Where you meet it again',
        say: 'Choose one. Each link opens the exact screen, and your place here is saved. The first three are this same mistake. The other three start with a different sign.',
        groups: [
          { h: 'The same mistake in another tool', items: [
            { t: 'dbt: a join that doubles revenue', href: '../dbt/index.html?path=junior#m4-fanout:0', d: 'The same rows, in a dbt model with a test that catches them.', m: '5 minutes. No install.' },
            { t: 'Dashboards: the shipping total', href: '../bi/index.html?path=junior#m2-wrong:0', d: 'A dashboard adds one shipping fee for each product line. You fixed this one already.', m: '5 minutes. No install.' },
            { t: 'Project: load, test and publish', href: '../project-elt/index.html', d: 'A full pipeline for Brewline, with checks that stop a bad day. Read it here, or run it on your computer.', m: 'About one hour to read. Python for the local run.' }
          ] },
          { h: 'A different sign, a different cause', items: [
            { t: 'The total is exactly double', href: '../retry-case/index.html?path=junior#m1-see:0', d: 'A load failed and ran again. See both runs, then make the job safe to repeat.', m: '5 minutes. No code to start.' },
            { t: 'A deleted order comes back', href: '../project-cdc/index.html?path=senior#m2-bug3:0', d: 'An old update arrives after the deletion. Find the line that lets it in.', m: '5 minutes. For people who build pipelines.' },
            { t: 'One query, a large bill', href: '../gcp/index.html?path=junior#m5-bytes:0', d: 'A cloud query reads far more than it needs. The lab counts the bytes. No account needed.', m: '5 minutes. No cloud account.' }
          ] }
        ]
      }),
      B.widget({
        id: 'm5-note', t: 1, src: 'rec', kind: 'note', title: 'Write your incident note',
        say: 'Write four short answers. This is the note that a good team keeps after a mistake. It is also a true story for an interview, as long as you say that it was practice.',
        lead: 'Use your own words. Any language is fine. Your last SQL query is added to the file.',
        file: { name: 'incident-note-sales-report.md', title: 'Incident note: the sales report was 18.50 too high (practice case, Brewline)' },
        fields: [
          { id: 'saw', h: 'What did people see?', t: 'For example: which number was wrong, and which number did you trust?' },
          { id: 'cause', h: 'What was the cause?', t: 'Name the order, and say what one row was.' },
          { id: 'fix', h: 'What did you change?', t: 'One or two sentences.' },
          { id: 'proof', h: 'How do you know that it is right?', t: 'Which numbers did you compare? Which changed data did you try?' },
          { id: 'next', h: 'What stops it next time?', t: 'One check, and who gets the message.' }
        ],
        more: function (st) {
          var a = (st.ans || {})['m2-fix'] || {}, b = (st.ans || {})['m3-ship'] || {}, E = window.EVID, out = '';
          function ev(id) { var e = E && E.of(st, id); return e ? E.NAMES[e.s] : 'not tried yet'; }
          if (a.sql) out += '## My query\n\n```sql\n' + a.sql.trim() + '\n```\n\n';
          if (b.sql) out += '## The same idea for shipping charges\n\n```sql\n' + b.sql.trim() + '\n```\n\n';
          return out + '## Test evidence\n\n- Sales total: ' + ev('m2-fix') + ' (6 versions of the tables)\n- Shipping total: ' + ev('m3-ship') + ' (4 versions of the tables)\n\nPractice case with made-up data from Data Engineering Prep.\n';
        }
      }),
      B.cheat({
        id: 'm5-cheat', t: 1, src: 'rec', title: 'One page for your desk',
        say: 'Keep this page. The next time a number is too high, start at the top.',
        sections: [
          { h: 'What does the number look like?', items: ['A little too high after a join: some orders repeat. Compare rows with different order numbers.', 'Exactly double: a load ran two times. Count the copies of each order.', 'A little too low: a join dropped rows. Look for orders with no match.', 'Right total, strange details: two mistakes can cancel out. Check the order numbers.'] },
          { h: 'Three questions before you join', items: ['What is one row in each table?', 'Can one row on the left match two rows on the right?', 'What happens to a row that has no match?'] },
          { h: 'The fix', items: ['Read only the tables that the question needs.', 'If you need both, make one row per order first, then join.', '`SUM(DISTINCT total)` is a trap: two orders can cost the same.'] },
          { h: 'The proof', items: ['A number from a source you trust, written down first.', 'Rows = different order numbers.', 'The same query on changed data: same price, three payments, a late payment, no rows.'] }
        ]
      }),
      B.recap({
        id: 'm5-recap', n: 5, badge: 'Case Closed', color: '#A7F3D0',
        pts: ['The same mistake appears in dbt, in dashboards and in pipelines.', 'The size of the error is a clue: a little, or exactly double.', 'A short note with a proof is worth more than a long story.'],
        lines: ['The number was too high because the join changed the grain.', 'I proved it with the register, a row count and changed data.']
      })
    ]
  });
})();
