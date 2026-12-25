# ---- tests
events = [('C-1', 5), ('C-1', 20), ('C-1', 90), ('C-1', 100), ('C-2', 15), ('C-3', 0), ('C-3', 30), ('C-3', 61)]
case('the eight events of this page', 'list(sessionize(events))', lambda: listed(you.sessionize(events)), [('C-1', 5, 20, 2), ('C-1', 90, 100, 2), ('C-2', 15, 15, 1), ('C-3', 0, 30, 2), ('C-3', 61, 61, 1)], page=True, data={'events': events},
     why='A gap of exactly 30 minutes stays in the session, and 31 starts a new one. The last session needs a `yield` after the loop.')
steady = [('C-9', 0), ('C-9', 20), ('C-9', 45), ('C-9', 70)]
case('a long visit with short gaps', 'list(sessionize(steady))', lambda: listed(you.sessionize(steady)), [('C-9', 0, 70, 4)],
     why='The gap is the time since the event before. It is not the time since the start of the session. Here every gap is 25 minutes or less, so this is one session of 70 minutes.', data={'steady': steady})
case('another gap', 'list(sessionize(events, gap=10))', lambda: listed(you.sessionize(events, gap=10)), [('C-1', 5, 5, 1), ('C-1', 20, 20, 1), ('C-1', 90, 100, 2), ('C-2', 15, 15, 1), ('C-3', 0, 0, 1), ('C-3', 30, 30, 1), ('C-3', 61, 61, 1)],
     why='`gap` is an argument. It is not always 30.')
case('no events', 'list(sessionize([]))', lambda: listed(you.sessionize([])), [], why='With no event there is no last session to give back.')


def first():
    seen = []

    def source():
        for n in range(1000):
            seen.append(n)
            yield 'C-1', n * 100
    session = next(iter(you.sessionize(source())))
    return session, 'read at most 3 of the 1000 events' if len(seen) <= 3 else f'read {len(seen)} of the 1000 events'


case('the first session of a long stream', 'next(iter(sessionize(stream)))', first, (('C-1', 0, 0, 1), 'read at most 3 of the 1000 events'),
     why='A generator gives a session as soon as it ends. It does not wait for the whole stream.')
# ---- right: Keep the session that is open, and yield it when it ends
# ---- wrong: Yield a session when the next one starts
def sessionize(events, gap=30):
    current = None
    for user, minute in events:
        if current and current[0] == user and minute - current[2] <= gap:
            current[2] = minute
            current[3] += 1
        else:
            if current:
                yield tuple(current)
            current = [user, minute, minute, 1]
# ---- wrong: Measure the gap from the start of the session
def sessionize(events, gap=30):
    current = None
    for user, minute in events:
        if current and current[0] == user and minute - current[1] <= gap:
            current[2] = minute
            current[3] += 1
        else:
            if current:
                yield tuple(current)
            current = [user, minute, minute, 1]
    if current:
        yield tuple(current)
# ---- mutant: no check for the last session
    if current:
        yield tuple(current)
# =>
    yield tuple(current)
# ---- mutant: makes a list first
    for user, minute in events:
# =>
    for user, minute in list(events):
