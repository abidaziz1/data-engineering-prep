"""The child process of the coding round: it loads the sensor file of the learner and answers one tick at a time.

The checker (roundlib.py) starts this file for every life of the sensor and kills it to make a crash. A new process has nothing in memory from the old one, as after a restart of the daemon.
It reads one JSON line on stdin for each tick, {"files": [...], "cursor": "..."}, and writes one line that starts with @@TICK for each answer. Anything else that the sensor prints is ignored.
Standard library only.
"""
import importlib.util
import json
import sys

sys.dont_write_bytecode = True


def out(obj):
    sys.stdout.write('\n@@TICK ' + json.dumps(obj) + '\n')      # a new line first, so a print without a line end cannot hide the answer
    sys.stdout.flush()


def describe(e):
    text = str(e).strip().split('\n')[0][:120]
    return '%s: %s' % (type(e).__name__, text) if text else type(e).__name__


def main():
    path = sys.argv[1]
    try:
        spec = importlib.util.spec_from_file_location('learner_sensor', path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        fn = getattr(mod, 'tick', None)
        if fn is None:
            out({'load_error': 'the file has no function named tick'})
            return
    except BaseException as e:      # SyntaxError, a failed import, SystemExit
        out({'load_error': describe(e)})
        return
    out({'ready': True})
    for line in sys.stdin:
        msg = json.loads(line)
        try:
            res = fn(list(msg['files']), msg['cursor'])
        except BaseException as e:
            out({'error': describe(e)})
            continue
        if not isinstance(res, (tuple, list)) or len(res) != 2:
            out({'error': 'tick must return (requests, cursor), and it returned %s' % type(res).__name__})
            continue
        requests, cursor = res
        if not isinstance(cursor, str):
            out({'cursor_type': type(cursor).__name__})
            continue
        try:
            asks = [[f, k] for f, k in requests]
            ok = all(isinstance(f, str) and (k is None or isinstance(k, str)) for f, k in asks)
        except BaseException as e:
            asks, ok = None, False
        if not ok:
            out({'error': 'requests must be a list of (file, run_key) with a text for the file and a text or None for the key'})
            continue
        out({'requests': asks, 'cursor': cursor})


if __name__ == '__main__':
    main()
