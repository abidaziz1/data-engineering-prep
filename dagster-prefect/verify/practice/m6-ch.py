# ---- says
The tests play the Dagster daemon. They call your `tick` for each listing, kill the process during a tick or before the cursor is saved, and load your code again. Only the cursor survives.
# ---- headings
With no crash
With crashes, and with another inbox
Right when nothing goes wrong, wrong when the process is killed or the names differ.
# ---- tests
import os
import tempfile

ONCE = 'every file gets exactly one run, and no file is asked for again'


def name(day):
    return 'orders_2026-03-%02d.json' % day


INBOX = [[name(1), name(2)], [name(1), name(2)], [name(1), name(2), name(4)], [name(1), name(2), name(3), name(4), name(5) + '.tmp'],
         [name(d) for d in range(1, 9)], [name(d) for d in range(1, 9)]]
OTHER = [['b.json'], ['a.json', 'b.json'], ['a.json', 'b.json', 'c.json.tmp'], ['a.json', 'b.json', 'c.json', 'd.json', 'e.json', 'f.json', 'g.json'],
         ['a.json', 'b.json', 'c.json', 'd.json', 'e.json', 'f.json', 'g.json', 'h.json']]


class Daemon:
    """Keeps the runs and the saved cursor. A request whose run key already has a run is skipped."""

    def __init__(self):
        self.runs, self.keys, self.cursor, self.saved, self.again = [], set(), '', set(), []

    def start(self, requests, cursor, save):
        for f, key in requests:
            if f in self.saved:
                self.again.append(f)
            if key and key in self.keys:
                continue
            self.runs.append(f)
            if key:
                self.keys.add(key)
        if save:
            self.cursor = cursor
            self.saved |= {f for f, _ in requests}


def new_process():
    """Nothing in memory and no file is left from the last life."""
    os.chdir(tempfile.mkdtemp(dir=home))
    fresh()


def ask(files, cursor):
    requests, new = you.tick(list(files), cursor)
    if not isinstance(new, str):
        raise TypeError('the cursor is a %s, and a cursor must be text' % type(new).__name__)
    return [(f, key) for f, key in requests], new


def simulate(inbox, crash_at=None, between=False):
    daemon = Daemon()
    new_process()
    for k, files in enumerate(inbox, 1):
        requests, cursor = ask(files, daemon.cursor)
        if k == crash_at:
            if between:
                daemon.start(requests, cursor, save=False)          # the runs started and the cursor was not saved
            new_process()
            requests, cursor = ask(files, daemon.cursor)
        daemon.start(requests, cursor, save=True)
    return daemon


def judge(daemon, inbox):
    landed = sorted({f for files in inbox for f in files if f.endswith('.json')})
    count = {}
    for f in daemon.runs:
        count[f] = count.get(f, 0) + 1
    lost = [f for f in landed if f not in count]
    twice = [f for f in landed if count.get(f, 0) > 1]
    strange = sorted(f for f in count if f not in landed)
    if lost:
        return 'file %s never got a run' % lost[0]
    if twice:
        return 'file %s got %d runs' % (twice[0], count[twice[0]])
    if strange:
        return 'file %s got a run, but %s' % (strange[0], 'it was still being written' if strange[0].endswith('.tmp') else 'no such file landed')
    if daemon.again:
        return 'it asked again for %s, which a saved tick had asked for already' % daemon.again[0]
    return ''


def plain_run(inbox):
    return judge(simulate(inbox), inbox) or ONCE


def crashes(between):
    for k in range(1, len(INBOX) + 1):
        problem = judge(simulate(INBOX, crash_at=k, between=between), INBOX)
        if problem:
            return ('a crash after the runs of tick %d started: ' if between else 'a crash while tick %d ran: ') % k + problem
    return ONCE


def after_the_end():
    daemon = simulate(INBOX)
    new_process()
    return [f for f, _ in ask(INBOX[-1], daemon.cursor)[0]]


case('the six listings, no crash', 'tick(files, cursor), once for each listing', lambda: plain_run(INBOX), ONCE, page=True,
     why='File 03 lands after file 04, and file 05 is still being written under a `.tmp` name. Remember the names that you asked for, not the newest one.',
     data={'listings': INBOX})
case('started again after the last listing', 'tick(last_listing, saved_cursor)', after_the_end, [], page=True,
     why='A new process gets the saved cursor. It has nothing to ask for.', data={'last listing': INBOX[-1]})
case('killed during a tick', 'tick(files, cursor), killed during tick 1, then 2, up to 6', lambda: crashes(False), ONCE,
     why='The new process has only the cursor that was saved. Anything that you kept in a variable is gone.')
case('killed after the runs start', 'tick(files, cursor), killed before the cursor is saved, at each tick', lambda: crashes(True), ONCE,
     why='The runs exist and the cursor is old, so the next call asks again. A run key stops the second run.')
case('another inbox', 'tick(files, cursor), with other names', lambda: plain_run(OTHER), ONCE,
     why='The names need no date. Do not read a date or an order from a name.', data={'listings': OTHER})
# ---- right: Keep the names in the cursor as JSON, and use the name as the run key
# ---- wrong: Remember the newest name in the cursor
def tick(files, cursor):
    new = sorted(f for f in files if f.endswith('.json') and f > cursor)
    requests = [(f, f) for f in new]
    return requests, (new[-1] if new else cursor)
# ---- wrong: Keep the names in a variable of the module
seen = set()


def tick(files, cursor):
    new = sorted(f for f in files if f.endswith('.json') and f not in seen)
    seen.update(new)
    requests = [(f, f) for f in new]
    return requests, ''
# ---- mutant: takes the .tmp names too
f.endswith('.json') and f not in seen
# =>
f not in seen
# ---- mutant: gives no run key
requests = [(f, f) for f in new]
# =>
requests = [(f, None) for f in new]
# ---- mutant: forgets the old names
json.dumps(sorted(seen | set(new)))
# =>
json.dumps(sorted(set(new)))
