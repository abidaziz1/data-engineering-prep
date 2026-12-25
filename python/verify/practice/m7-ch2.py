# ---- tests
class Transient(Exception):
    """An error that goes away, like a 503."""


class Top:
    """In place of random: always the top of the range, so that the waits are known."""

    def uniform(self, a, b):
        return b


class Script:
    """A function that raises these errors, one for each call, and then returns a value."""

    def __init__(self, *errors, then='ok'):
        self.errors, self.then, self.calls = list(errors), then, 0

    def __call__(self):
        self.calls += 1
        if self.errors:
            raise self.errors.pop(0)
        return self.then


def go(fn, **more):
    waits = []
    settings = {'retry_on': (Transient,), 'attempts': 4, 'base': 0.5, 'cap': 8.0, 'sleep': waits.append, 'rng': Top(), **more}
    said = raised(lambda: you.call_with_retry(fn, **settings), '#4')
    return {'result': said, 'calls': fn.calls, 'waits': waits}


args = 'retry_on=(Transient,), attempts=4, base=0.5, cap=8.0, sleep=waits.append, rng=top'
case('fails twice, then works', f'call_with_retry(fn, {args})', lambda: go(Script(Transient('503'), Transient('503'))), {'result': 'ok', 'calls': 3, 'waits': [0.5, 1.0]}, page=True,
     why='Three calls and two waits. The waits come from `rng.uniform(0, ...)`, and here `rng` always takes the top of the range.')
case('an error that is not worth a retry', f'call_with_retry(fn, {args})', lambda: go(Script(ValueError('400'))), {'result': Raises('ValueError'), 'calls': 1, 'waits': []}, page=True,
     why='A `ValueError` is not in `retry_on`. A second try would fail in the same way, so let it out at once.')
case('it never works', f'call_with_retry(fn, {args})', lambda: go(Script(*[Transient(f'503 #{n}') for n in range(1, 10)])), {'result': Raises('Transient, and the message has #4'), 'calls': 4, 'waits': [0.5, 1.0, 2.0]}, page=True,
     why='After 4 calls, raise the last error, number 4. Nobody waits after the last call.')
case('eight tries, with the cap', f"call_with_retry(fn, {args.replace('attempts=4', 'attempts=8')})", lambda: go(Script(*[Transient('503')] * 7), attempts=8), {'result': 'ok', 'calls': 8, 'waits': [0.5, 1.0, 2.0, 4.0, 8.0, 8.0, 8.0]}, page=True,
     why='The wait doubles each time and stops growing at `cap`.')
case('a call that returns 0', f'call_with_retry(fn, {args})', lambda: go(Script(then=0)), {'result': 0, 'calls': 1, 'waits': []},
     why='0 rows is a good answer. Only an exception is a failure. A test such as `if result:` calls the job again.')
case('one try only', f"call_with_retry(fn, {args.replace('attempts=4', 'attempts=1')})", lambda: go(Script(Transient('503 #4')), attempts=1), {'result': Raises('Transient, and the message has #4'), 'calls': 1, 'waits': []},
     why='With `attempts=1` there is no retry and no wait.')
case('other errors to retry', f"call_with_retry(fn, {args.replace('(Transient,)', '(TimeoutError, OSError)')})", lambda: go(Script(TimeoutError('slow'), OSError('reset')), retry_on=(TimeoutError, OSError)), {'result': 'ok', 'calls': 3, 'waits': [0.5, 1.0]},
     why='`retry_on` is an argument. Use it in the `except` line.')
# ---- right: Catch only retry_on, and raise on the last try
# ---- wrong: Catch every exception
def call_with_retry(fn, *, retry_on=(Exception,), attempts=4, base=0.5, cap=8.0, sleep, rng):
    for attempt in range(1, attempts + 1):
        try:
            return fn()
        except Exception:
            if attempt == attempts:
                raise
            sleep(rng.uniform(0, min(cap, base * 2 ** (attempt - 1))))
# ---- wrong: Try again until there is a result
def call_with_retry(fn, *, retry_on=(Exception,), attempts=4, base=0.5, cap=8.0, sleep, rng):
    for attempt in range(1, attempts + 1):
        try:
            result = fn()
            if result:
                return result
        except retry_on:
            if attempt == attempts:
                raise
        sleep(rng.uniform(0, min(cap, base * 2 ** (attempt - 1))))
# ---- mutant: waits twice as long
2 ** (attempt - 1)
# =>
2 ** attempt
# ---- mutant: gives up in silence
                raise
# =>
                return None
# ---- mutant: knows one error only
        except retry_on:
# =>
        except Transient:
