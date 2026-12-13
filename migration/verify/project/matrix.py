"""matrix.py: nine bad targets and four checks. Which check sees which fault, and what a check that reuses the mapping sees.

The nine targets come from faults.py. Every one of them loaded without an error. For each target the program runs the four checks of reconcile.py, with the source side worked out from the files,
and a fifth check: the hashes of the rows that the same mapping gives when it runs again, which is what a check that reuses the mapping compares with.

Usage:  python matrix.py [--out out]      (needs out/extract, which legacy.py writes)
"""
import argparse
import pathlib
import sys

import duckdb

import faults
import migrate
import reconcile as rc

CHECKS = ['counts', 'totals', 'groups', 'hashes reusing the mapping', 'hashes from the files']


def run_checks(con, src, ref_hashes):
    """Each check gives the list of what it found. The last two are lists of rows that differ."""
    want = src.hashes()
    f_files, d_files = rc.check_hashes(con, want)
    f_reuse, d_reuse = rc.check_hashes(con, ref_hashes)
    return {'counts': rc.check_counts(con, src), 'totals': rc.check_totals(con, src), 'groups': rc.check_groups(con, src),
            'hashes reusing the mapping': f_reuse, 'hashes from the files': f_files}, {'hashes reusing the mapping': d_reuse, 'hashes from the files': d_files}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='out')
    a = ap.parse_args(argv)
    out = pathlib.Path(a.out)
    spec = migrate.load_spec()
    src = rc.Source(out / 'extract', spec)
    paths = faults.build_all(out)
    caught = {c: 0 for c in CHECKS}
    for name, db in paths.items():
        # the mapping run again on the same files: for a fault it makes the same bad tables, for a damage it makes the good ones
        again = out / 'faults' / (name + '_again.duckdb')
        faults.build_target(faults.faulty(spec, name) if name in faults.MAPPING_FAULTS else spec, out / 'extract', again)
        ref = duckdb.connect(str(again), read_only=True)
        ref_hashes = rc.hashes_of_run(ref)
        ref.close()
        con = duckdb.connect(str(db), read_only=True)
        found, detail = run_checks(con, src, ref_hashes)
        con.close()
        cells = []
        for c in CHECKS:
            n = len(found[c])
            if c.startswith('hashes'):
                n = sum(m + ch + e for _, m, ch, e in detail[c].values())
            cells.append(n)
            caught[c] += 1 if n and name != 'good' else 0
        print('matrix: %s | %s' % (name, ' | '.join('%s %d' % (c, n) for c, n in zip(CHECKS, cells))))
        for c in CHECKS:
            if found[c]:
                print('finding: %s | %s | %s' % (name, c, found[c][0]))
    print('summary: ' + ' | '.join('%s %d of 9' % (c, caught[c]) for c in CHECKS))
    return 0


if __name__ == '__main__':
    sys.exit(main())
