# ---- tests
lines = [
    '2026-03-14T02:00:01Z INFO load_orders rows=1200 ms=340',
    '2026-03-14T02:00:05Z WARN load_orders rows=0 ms=12',
    '2026-03-14T02:01:00Z INFO load_stores rows=40 ms=8',
    'this line is not a log line',
    '2026-03-14T02:02:00Z INFO load_orders rows=abc ms=9',
]


def row(ts, level, job, rows, ms):
    return {'ts': ts, 'level': level, 'job': job, 'rows': rows, 'ms': ms}


def tidy(answer):
    """the two parts, with the fields of a row in one order"""
    if not isinstance(answer, (tuple, list)) or len(answer) != 2 or not isinstance(answer[0], list):
        return answer
    names = ['ts', 'level', 'job', 'rows', 'ms']
    return [{k: r[k] for k in names} if isinstance(r, dict) and sorted(r) == sorted(names) else r for r in answer[0]], answer[1]


good = [row('2026-03-14T02:00:01Z', 'INFO', 'load_orders', 1200, 340), row('2026-03-14T02:00:05Z', 'WARN', 'load_orders', 0, 12), row('2026-03-14T02:01:00Z', 'INFO', 'load_stores', 40, 8)]
case('the five lines of this page', 'parse_log(lines)', lambda: tidy(you.parse_log(lines)), (good, 2), page=True, data={'lines': lines},
     why='Three lines are good. Two are not: one is no log line at all, and one has `rows=abc`. `rows` and `ms` are numbers in the result, not texts.')
slow = ['2026-03-14T03:00:00Z INFO load_orders rows=10 ms=slow', '2026-03-14T03:00:09Z ERROR load_orders rows=7 ms=55']
case('a bad number in the other field', 'parse_log(slow)', lambda: tidy(you.parse_log(slow)), ([row('2026-03-14T03:00:09Z', 'ERROR', 'load_orders', 7, 55)], 1),
     why='`ms=slow` is as bad as `rows=abc`. Check both numbers, and go on with the next line.', data={'slow': slow})
short = ['', '2026-03-14T03:00:00Z INFO load_orders', '2026-03-14T03:00:00Z INFO load_orders rows= ms=4']
case('an empty line, a line that was cut, and a missing number', 'parse_log(short)', lambda: tidy(you.parse_log(short)), ([], 3),
     why='A job that dies in the middle of a line leaves a line like these. Count it and do not stop.', data={'short': short})
case('no lines', 'parse_log([])', lambda: tidy(you.parse_log([])), ([], 0), why='An empty log is an empty list and zero bad lines.')
# ---- right: One pattern for the whole line
# ---- wrong: Split the line, and convert the numbers
def parse_log(lines):
    good, bad = [], 0
    for line in lines:
        parts = line.split()
        if len(parts) != 5:
            bad += 1
            continue
        ts, level, job, rows, ms = parts
        good.append({"ts": ts, "level": level, "job": job,
                     "rows": int(rows.split("=")[1]), "ms": int(ms.split("=")[1])})
    return good, bad
# ---- wrong: Split the line, and check the number of rows first
def parse_log(lines):
    good, bad = [], 0
    for line in lines:
        parts = line.split()
        if len(parts) != 5 or not parts[3].removeprefix("rows=").isdigit():
            bad += 1
            continue
        ts, level, job, rows, ms = parts
        good.append({"ts": ts, "level": level, "job": job,
                     "rows": int(rows.split("=")[1]), "ms": int(ms.split("=")[1])})
    return good, bad
# ---- mutant: says None for zero
    return good, bad
# =>
    return good, bad or None
