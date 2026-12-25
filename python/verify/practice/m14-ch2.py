# ---- tests
def clock_of(*times):
    left = list(times)
    return lambda: left.pop(0) if left else times[-1]


def need_rows(rows):
    if not rows:
        raise ValueError('no rows to load')
    return rows


def go(steps, ctx, *times):
    log = []
    code = you.run_pipeline(steps, ctx, log.append, clock_of(*times))
    return code, log


good = [('extract', lambda ctx: [1, 2, 3]), ('validate', need_rows), ('load', lambda rows: len(rows))]
case('three steps that work', "run_pipeline([('extract', extract), ('validate', validate), ('load', load)], None, log.append, clock)", lambda: go(good, None, 0.0, 0.4, 0.4, 0.5, 0.5, 2.0),
     (0, ['step extract: ok in 0.4 s', 'step validate: ok in 0.1 s', 'step load: ok in 1.5 s']), page=True, why='Read the clock before and after each step. The log line has one decimal, and the function returns 0.')
ran = []
bad = [('extract', lambda ctx: []), ('validate', need_rows), ('load', lambda rows: ran.append('load'))]


def second():
    ran.clear()
    code, log = go(bad, None, 0.0, 0.2, 0.2, 0.3, 9.9)
    return code, log, 'load ran' if ran else 'load did not run'


case('the second step fails', "run_pipeline([('extract', extract), ('validate', validate), ('load', load)], None, log.append, clock)", second,
     (1, ['step extract: ok in 0.2 s', 'step validate: FAILED after 0.1 s: ValueError: no rows to load'], 'load did not run'), page=True, why='Write the name of the error and its message, return 1, and stop. The third step must not run on bad data.')
chain = [('add one', lambda n: n + 1), ('times ten', lambda n: n * 10), ('check', lambda n: need_rows(n == 30))]
case('each step gets the result of the step before', "run_pipeline([('add one', ...), ('times ten', ...), ('check', ...)], 2, log.append, clock)", lambda: go(chain, 2, 0, 1, 1, 2, 2, 3), (0, ['step add one: ok in 1.0 s', 'step times ten: ok in 1.0 s', 'step check: ok in 1.0 s']),
     why='The first step gets `ctx`, here 2. It gives 3, the next one gives 30, and the last one checks that. If every step gets `ctx`, the check fails.')
case('no steps', 'run_pipeline([], None, log.append, clock)', lambda: go([], None, 0.0), (0, []), why='Nothing failed, so return 0.')
quiet = [('extract', lambda ctx: None), ('notify', lambda ctx: None)]
case('steps that return nothing', "run_pipeline([('extract', ...), ('notify', ...)], None, log.append, clock)", lambda: go(quiet, None, 0.0, 0.1, 0.1, 0.2), (0, ['step extract: ok in 0.1 s', 'step notify: ok in 0.1 s']),
     why='A step may return `None`. Only an exception is a failure.')
# ---- right: Pass each result on, and stop at the first error
# ---- wrong: Log the error, and go on with the next step
def run_pipeline(steps, ctx, log, clock):
    failed = 0
    for name, fn in steps:
        start = clock()
        try:
            ctx = fn(ctx)
            log(f"step {name}: ok in {clock() - start:.1f} s")
        except Exception as err:
            log(f"step {name}: FAILED after {clock() - start:.1f} s: {type(err).__name__}: {err}")
            failed = 1
    return failed
# ---- wrong: Stop when a step returns nothing
def run_pipeline(steps, ctx, log, clock):
    for name, fn in steps:
        start = clock()
        try:
            ctx = fn(ctx)
        except Exception as err:
            log(f"step {name}: FAILED after {clock() - start:.1f} s: {type(err).__name__}: {err}")
            return 1
        log(f"step {name}: ok in {clock() - start:.1f} s")
        if ctx is None:
            return 1
    return 0
# ---- mutant: gives every step the first input
            ctx = fn(ctx)
# =>
            fn(ctx)
# ---- mutant: returns nothing
    return 0
# =>
    return None
# ---- mutant: one clock for the whole run
    for name, fn in steps:
        start = clock()
# =>
    start = clock()
    for name, fn in steps:
