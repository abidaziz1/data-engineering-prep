# ---- tests
log = [
    '2026-03-14T02:00:01Z INFO load_orders rows=1200', '2026-03-14T02:00:05Z ERROR load_orders rows=0', '2026-03-14T02:00:06Z ERROR load_orders rows=0',
    '2026-03-14T02:00:07Z ERROR load_stores rows=0', '2026-03-14T02:00:08Z ERROR load_orders rows=0', '2026-03-14T02:00:09Z ERROR load_orders rows=0',
    '2026-03-14T02:00:10Z WARN load_orders slow', '2026-03-14T02:01:00Z ERROR load_stores rows=0', 'short line',
]


def as_dict(x):
    return dict(x) if isinstance(x, dict) else x


case('the nine lines of the log', 'failures_by_job(log)', lambda: as_dict(you.failures_by_job(log)), {'load_orders': 4, 'load_stores': 2}, page=True, why='Four errors of `load_orders` and two of `load_stores`. INFO and WARN do not count.', data={'log': log})
case('the mail with the limit 3', "alert_text({'load_orders': 4, 'load_stores': 2}, limit=3)", lambda: you.alert_text({'load_orders': 4, 'load_stores': 2}, limit=3), 'load_orders: 4 errors', page=True, why='Only `load_orders` has more than 3.')
case('nothing to say', "alert_text({'load_orders': 4}, limit=10)", lambda: 'None' if you.alert_text({'load_orders': 4}, limit=10) is None else you.alert_text({'load_orders': 4}, limit=10), 'None', page=True,
     why='No job is above the limit, so the function returns `None`, and the job sends no mail. An empty text is something else.')
tricky = ['2026-03-14T02:00:05Z INFO load_orders last ERROR was yesterday', '2026-03-14T02:00:07Z ERROR load_stores rows=0', '2026-03-14T02:00:09Z ERROR', '']
case('the word ERROR in another place', 'failures_by_job(tricky)', lambda: as_dict(you.failures_by_job(tricky)), {'load_stores': 1},
     why='The first line is an INFO line that talks about an error. The level is the second word. The third line has no job, so skip it.', data={'tricky': tricky})
case('the worst job comes first', "alert_text({'a_job': 5, 'b_job': 9, 'c_job': 7})", lambda: you.alert_text({'a_job': 5, 'b_job': 9, 'c_job': 7}), 'b_job: 9 errors\nc_job: 7 errors\na_job: 5 errors',
     why='Sort by the number of errors, from the largest. The name decides nothing.')
case('exactly at the limit', "alert_text({'load_orders': 3}, limit=3)", lambda: 'None' if you.alert_text({'load_orders': 3}, limit=3) is None else you.alert_text({'load_orders': 3}, limit=3), 'None', why='The mail goes out for more than `limit` errors. 3 is not more than 3.')
# ---- right: Read the level at its place, and sort by the count
# ---- wrong: Look for the word ERROR in the line
def failures_by_job(lines):
    counts = {}
    for line in lines:
        parts = line.split()
        if len(parts) >= 3 and "ERROR" in line:
            counts[parts[2]] = counts.get(parts[2], 0) + 1
    return counts


def alert_text(counts, limit=3):
    worst = sorted(((n, job) for job, n in counts.items() if n > limit), reverse=True)
    if not worst:
        return None
    return "\n".join(f"{job}: {n} errors" for n, job in worst)
# ---- wrong: Always return a text
def failures_by_job(lines):
    counts = {}
    for line in lines:
        parts = line.split()
        if len(parts) >= 3 and parts[1] == "ERROR":
            counts[parts[2]] = counts.get(parts[2], 0) + 1
    return counts


def alert_text(counts, limit=3):
    return "\n".join(f"{job}: {n} errors" for job, n in sorted(counts.items()) if n > limit)
# ---- mutant: counts warnings too
parts[1] == "ERROR"
# =>
parts[1] != "INFO"
# ---- mutant: forgets the limit
 if n > limit), reverse=True)
# =>
), reverse=True)
