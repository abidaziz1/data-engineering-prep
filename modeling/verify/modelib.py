"""Helpers of the recorder for the data modeling course: run the programs of verify/project, clean what they print, and write js/real.js.
The programs build the made-up Brewline source system in an in-memory DuckDB from fixed rules (no random numbers) and print what they find. Nothing is timed."""
import json
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PROJECT = HERE / 'project'
R = {'meta': {}, 'files': {}, 'text': {}, 'tables': {}, 'counts': {}}
PY = sys.executable


def program(name, timeout=600):
    """Run one program of verify/project from its own folder. Returns (exit code, output)."""
    r = subprocess.run([PY, '-X', 'utf8', name], cwd=PROJECT, capture_output=True, text=True, timeout=timeout, env={'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'HOME': '/tmp'})
    out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
    return r.returncode, '\n'.join(l.rstrip() for l in out.split('\n'))


def T(key, s):
    R['text'][key] = s.strip('\n')
    return R['text'][key]


def write_real(path):
    path = pathlib.Path(path)
    path.write_text('window.LAB = window.LAB || {};\nLAB.real = ' + json.dumps(R, indent=1, sort_keys=True, ensure_ascii=False, default=str) + ';\n')
    return path
