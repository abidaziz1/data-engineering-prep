"""Runs the Python of a learner against the tests of one coding round, and says what came back.

The same file runs in two places. shared/js/py-worker.js runs it in your browser (Pyodide). dev/capture_python.py runs it on a computer, to record the ready answers.
It never reads how the code is written. It only looks at what the code does.

The tests of a round are Python too (python/verify/practice/*.py). They use:
  you.name              the function `name` of the learner
  case(name, call, run, want, why, data, page)
                        run() must give want. call is the call as text. why says what this test is about. data holds the input, as {variable: value}.
                        page=True marks a test on the data that the page shows. The others are changed data.
  listed(x)             list(x) for anything that can be read from start to end, and x itself for None or a number
  raised(run, *also)    the name of the exception that run() raises, with the message when a word of also is in it
  program(files, *argv) runs the whole text as a script in a folder with these files: {'exit': code, 'printed': [lines]}
  fresh()               loads the learner's code again, like a process that was killed and started once more. Everything it kept in memory is gone.
  slept                 the seconds that the code asked time.sleep for. Nobody really waits.
"""
import builtins
import decimal
import io
import json
import linecache
import os
import pprint
import random
import re
import shutil
import sys
import tempfile
import time
import traceback
import types

dumps = json.dumps   # taken now, in case the code replaces it
FILE = 'your code'
LIMIT = 4.0          # seconds that one test may take
CUT = 1200           # characters of one value that the page shows
PRINT = 3000         # characters that the code may print


class TooLong(BaseException):
    """The code did not end. BaseException, so that `except Exception` in a loop does not swallow it."""


class Missing(Exception):
    """The learner's code has no function with this name."""


class Raises(str):
    """The name of an exception, shown without quotes."""
    __slots__ = ()

    def __repr__(self):
        return 'raises ' + str(self)


class Out(io.TextIOBase):
    """Keeps what the code prints, up to a limit."""

    def __init__(self):
        self.parts, self.size = [], 0

    def writable(self):
        return True

    def write(self, text):
        if self.size < PRINT:
            self.parts.append(text[:PRINT - self.size])
        self.size += len(text)
        return len(text)

    def text(self):
        return ''.join(self.parts) + (' ... and more' if self.size > PRINT else '')


def show(value):
    """The value as Python writes it, on short lines, so that two values stand side by side."""
    if isinstance(value, types.GeneratorType):
        return 'a generator'
    try:
        if isinstance(value, str) and '\n' not in value:
            text = repr(value)                 # one line, and the box wraps it. pprint would cut a sentence into quoted pieces
        else:
            text = pprint.pformat(value, width=44, sort_dicts=False)
    except Exception as err:
        return f'a value that cannot be shown ({type(err).__name__})'
    text = re.sub(r' at 0x[0-9a-fA-F]+', '', text)
    return text if len(text) <= CUT else text[:CUT] + ' ... and more'


def plain(value):
    """The same value with every list and tuple as a tuple, to see whether only the kind of the container is wrong."""
    if isinstance(value, dict):
        return ('dict', tuple((plain(k), plain(v)) for k, v in value.items()))
    if isinstance(value, (list, tuple)):
        return tuple(plain(v) for v in value)
    if isinstance(value, (set, frozenset)):
        return ('set', tuple(sorted(map(repr, value))))
    return value


def where(err):
    """The last line of the learner's code that this error passed through: (number, text)."""
    if isinstance(err, SyntaxError):
        return err.lineno, (err.text or '').strip()
    line = None
    for frame in traceback.extract_tb(err.__traceback__):
        if frame.filename == FILE:
            line = frame.lineno, (frame.line or '').strip()
    return line or (None, '')


def said(err):
    number, text = where(err)
    kind = type(err).__name__
    message = (err.msg if isinstance(err, SyntaxError) else str(err)) or ''
    return {'type': kind, 'message': message[:400], 'line': number, 'text': text[:200]}


def watch(limit):
    """A trace function that stops the learner's code when it runs too long. It looks at the clock on every 200th line."""
    end, seen = time.perf_counter() + limit, 0

    def line(frame, event, arg):
        nonlocal seen
        seen += 1
        if seen % 200 == 0 and time.perf_counter() > end:
            raise TooLong()
        return line

    return lambda frame, event, arg: line if frame.f_code.co_filename == FILE else None


def run(code, tests, script=False):
    """Everything about one answer: {'error': None or what stopped the code before the tests, 'printed': text, 'cases': [...]}."""
    slept, cases, state = [], [], {'stop': False}
    result = {'error': None, 'printed': '', 'cases': cases}
    try:
        text = compile(code, FILE, 'exec', dont_inherit=True)
    except (SyntaxError, ValueError) as err:          # ValueError: a null character in the text
        result['error'] = said(err)
        return result
    linecache.cache[FILE] = (len(code), None, [row + '\n' for row in code.split('\n')], FILE)      # so that a traceback can show the line

    keep = {'sleep': time.sleep, 'out': sys.stdout, 'err': sys.stderr, 'argv': sys.argv, 'main': sys.modules.get('__main__'), 'folder': os.getcwd(), 'trace': sys.gettrace(),
            'deep': sys.getrecursionlimit(), 'path': list(sys.path), 'environ': dict(os.environ)}
    home = tempfile.mkdtemp(prefix='round-')

    def guarded(job):
        """Runs job() with the clock on, and gives (value, exception, printed)."""
        out = Out()
        sys.stdout = sys.stderr = out
        sys.settrace(watch(LIMIT))
        try:
            return job(), None, out.text()
        except (Exception, SystemExit, TooLong) as err:
            return None, err, out.text()
        finally:
            sys.settrace(keep['trace'])
            sys.stdout, sys.stderr = keep['out'], keep['err']

    def load():
        main = types.ModuleType('__main__')
        main.__dict__['__builtins__'] = builtins
        sys.modules['__main__'] = main
        exec(text, main.__dict__)
        return main

    class You:
        """you.name is the function of the learner."""

        def __getattr__(self, name):
            try:
                return getattr(state['main'], name)
            except AttributeError:
                raise Missing(name) from None

    def case(name, call, run, want, why='', data=None, page=False):
        entry = {'name': name, 'call': call, 'want': show(want), 'why': why, 'page': page, 'ok': False}
        cases.append(entry)
        if data:
            entry['data'] = '\n'.join(key + ' = ' + show(value).replace('\n', '\n' + ' ' * (len(key) + 3)) for key, value in data.items())
        if state['stop']:
            entry['skipped'] = True
            return
        del slept[:]
        got, err, printed = guarded(run)
        if printed:
            entry['printed'] = printed
        if slept:
            entry['slept'] = len(slept)
        if err is not None:
            if isinstance(err, TooLong):
                state['stop'] = True                       # the next tests would wait just as long
            entry['error'] = said(err)
            return
        entry['got'] = show(got)
        try:
            entry['ok'] = bool(got == want)
        except Exception:
            entry['ok'] = False
        if not entry['ok']:
            if got is None:
                entry['none'] = True
            elif plain(got) == plain(want):
                entry['kind'] = True                       # the same values in another kind of container

    def listed(value):
        return value if value is None or isinstance(value, (str, int, float, dict)) else list(value)

    def raised(run, *also):
        try:
            value = run()
        except (Missing, NameError, TooLong):
            raise                                          # that is a fault of the text, not an answer
        except (Exception, SystemExit) as err:
            words = [w for w in also if w in str(err)]
            return Raises(type(err).__name__ + (', and the message has ' + ' and '.join(words) if words else ''))
        return value

    def fresh():
        state['main'] = load()

    def program(files, *argv):
        folder = tempfile.mkdtemp(dir=home)
        for name, content in files.items():
            with open(os.path.join(folder, name), 'w', encoding='utf-8') as f:
                f.write(content)
        os.chdir(folder)
        sys.argv = ['answer.py', *argv]
        out, before, code = Out(), sys.stdout, 0
        sys.stdout = out
        try:
            load()
        except SystemExit as err:
            code = 0 if err.code is None else err.code if isinstance(err.code, int) else 1
        finally:
            sys.stdout = before
            sys.argv = keep['argv']
            os.chdir(home)
        return {'exit': code, 'printed': out.text().splitlines()}

    time.sleep = slept.append
    decimal.setcontext(decimal.Context(prec=28, rounding=decimal.ROUND_HALF_EVEN, traps=[decimal.InvalidOperation, decimal.DivisionByZero, decimal.Overflow]))
    random.seed(1)
    try:
        os.chdir(home)
        if not script:
            main, err, result['printed'] = guarded(load)
            if err is not None:
                result['error'] = said(err)
                return result
            state['main'] = main
        exec(compile(tests, 'tests', 'exec', dont_inherit=True),
             {'__name__': 'tests', 'you': You(), 'case': case, 'listed': listed, 'raised': raised, 'Raises': Raises, 'program': program, 'fresh': fresh, 'slept': slept, 'home': home})
    finally:
        time.sleep = keep['sleep']                         # one Run must leave nothing behind for the next one
        sys.setrecursionlimit(keep['deep'])
        sys.path[:] = keep['path']
        os.environ.clear()
        os.environ.update(keep['environ'])
        if keep['main'] is not None:
            sys.modules['__main__'] = keep['main']
        linecache.cache.pop(FILE, None)
        os.chdir(keep['folder'])
        shutil.rmtree(home, ignore_errors=True)
    return result


def answer(code, tests, script=False):
    """run(), as text for the page."""
    return dumps(run(code, tests, script), ensure_ascii=False)
