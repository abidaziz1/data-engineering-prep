#!/usr/bin/env python3
"""Run the right plan gate, the starter and several wrong ones on the recorded plans, and write ../js/round.js."""
import json
import pathlib

import check_round as C

HERE = pathlib.Path(__file__).resolve().parent
FILES = {'starter': 'starter.py', 'solution': 'solution.py'}
WRONG = {
    'only_delete': 'Only a plain delete',
    'first_action': 'Only the first action',
    'every_type': 'Every type, not only the protected ones',
    'any_change': 'Anything except a create',
    'forget_counts': 'Counts forget as a destroy',
}
LABELS = dict({'starter': 'The empty starter', 'solution': 'The solution'}, **WRONG)


def main():
    files = {k: (HERE / 'round' / v).read_text() for k, v in FILES.items()}
    files.update({k: (HERE / 'round' / 'wrong' / (k + '.py')).read_text() for k in WRONG})
    paths = {k: HERE / 'round' / v for k, v in FILES.items()}
    paths.update({k: HERE / 'round' / 'wrong' / (k + '.py') for k in WRONG})
    results = {k: C.run(C.load(p)) for k, p in paths.items()}
    assert all(r['ok'] for r in results['solution']), C.report(results['solution'])
    for k in WRONG:
        assert any(not r['ok'] for r in results[k]), 'the wrong gate %s passes every case' % k
    out = {'files': files, 'cases': [c[0] for c in C.CASES], 'protected': C.STORED, 'results': results, 'order': ['solution'] + list(WRONG) + ['starter'],
           'labels': LABELS, 'cli': {k: C.report(results[k]) for k in results}}
    (HERE.parent / 'js' / 'round.js').write_text('/* Written by verify/capture_round.py. Do not edit by hand. */\nwindow.LAB = window.LAB || {};\nLAB.round = '
                                                 + json.dumps(out, indent=1, sort_keys=True) + ';\n')
    for k in out['order']:
        print('%-14s %d of %d' % (k, sum(r['ok'] for r in results[k]), len(results[k])))


if __name__ == '__main__':
    main()
