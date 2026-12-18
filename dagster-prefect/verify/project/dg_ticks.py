"""A schedule tick and the ticks of two sensors, evaluated by hand.
The daemon is what calls them every few seconds in a real deployment."""
import datetime as dt
import json
import os

import dgenv
import dg_daily
import dagster as dg

inst = dgenv.instance()
repo = dg_daily.defs.get_repository_def()
UTC = dt.timezone.utc

schedule = repo.get_schedule_def(dg_daily.nightly_schedule.name)
print('schedule: nightly at 02:00, one partition each day')
for at in [dt.datetime(2026, 3, 2, 2, tzinfo=UTC),
           dt.datetime(2026, 3, 3, 2, tzinfo=UTC),
           dt.datetime(2026, 3, 8, 2, tzinfo=UTC)]:
    ctx = dg.build_schedule_context(scheduled_execution_time=at,
                                    repository_def=repo)
    out = schedule.evaluate_tick(ctx)
    reqs = out.run_requests or []
    print('tick at %s -> %s' % (at.strftime('%Y-%m-%d %H:%M'), ', '.join(
        'run partition ' + r.partition_key for r in reqs) or 'no run'))
print()

os.makedirs(dg_daily.INBOX)


def drop(day):
    path = os.path.join(dg_daily.INBOX, 'orders_%s.json' % day)
    with open(path, 'w') as f:
        json.dump([], f)


TIMELINE = [['2026-03-01', '2026-03-02'], [], ['2026-03-04'],
            ['2026-03-03']]


def short(cursor):
    """The cursor with the file names cut down to month and day."""
    if cursor is None:
        return 'cursor none'
    names = json.loads(cursor) if cursor.startswith('[') else [cursor]
    days = ','.join(n[len('orders_2026-'):-len('.json')] for n in names)
    return ('seen ' if cursor.startswith('[') else 'cursor ') + days


def ticks(sensor):
    print('sensor %s' % sensor.name)
    cursor = None
    for n, files in enumerate(TIMELINE, 1):
        for day in files:
            drop(day)
        ctx = dg.build_sensor_context(instance=inst, cursor=cursor,
                                      repository_def=repo)
        out = sensor.evaluate_tick(ctx)
        cursor = out.cursor
        asked = [dg_daily.day_of(r.run_key) for r in out.run_requests or []]
        print('tick %d | new files: %-10s | runs: %-22s | %s' % (
            n, ','.join(d[5:] for d in files) or '-',
            ','.join(d[5:] for d in asked) or '-',
            out.skip_message or short(cursor)))
    for name in sorted(os.listdir(dg_daily.INBOX)):
        os.remove(os.path.join(dg_daily.INBOX, name))
    print()


ticks(dg_daily.partner_files)
ticks(dg_daily.partner_files_fixed)
