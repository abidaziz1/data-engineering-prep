"""Runs one program of verify/project and copies the folder lake after every line that the program prints.

The verifier reads these copies with its own code, so it sees the files as they were at the moment of each line, and not as the program described them.
The program is not changed: this launcher puts a copy step behind print() and runs the file as a script.

Usage (from the scratch copy of the programs):   python tap.py <program.py> <folder for the copies>
The copies are <folder>/0000/lake, <folder>/0001/lake, and so on. <folder>/lines.json holds the printed lines and the folder of the run, because the paths in the metadata of
Iceberg are full paths that start with the scratch folder, and the verifier has to know what to replace.
"""
import builtins
import json
import os
import pathlib
import runpy
import shutil
import sys

program, out = sys.argv[1], pathlib.Path(sys.argv[2]).resolve()
here = pathlib.Path.cwd().resolve()
sys.path.insert(0, str(here))
out.mkdir(parents=True, exist_ok=True)
lines = []
real_print = builtins.print


def tap(*args, **kw):
    real_print(*args, **kw)
    if kw.get('file') not in (None, sys.stdout):
        return
    for line in (kw.get('sep', ' ').join(str(a) for a in args)).split('\n'):
        lines.append(line)
    sys.stdout.flush()
    dest = out / ('%04d' % (len(lines) - 1))
    if (here / 'lake').exists():
        shutil.copytree(here / 'lake', dest / 'lake', symlinks=True)
    else:
        (dest / 'lake').mkdir(parents=True)


builtins.print = tap
try:
    runpy.run_path(program, run_name='__main__')
finally:
    builtins.print = real_print
    (out / 'lines.json').write_text(json.dumps({'root': str(here), 'lines': lines}))
