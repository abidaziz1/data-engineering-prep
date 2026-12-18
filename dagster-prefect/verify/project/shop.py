"""The Brewline orders, made by fixed rules. No random numbers.

Four stores, seven days from 2026-03-01. The partner feed has three planted
problems: a duplicate on day 3, an order with no amount on day 5, and a
partner API that can be told to fail (faults.json in the working folder).
"""
import json
import os

STORES = ['Austin', 'Boston', 'Chicago', 'Denver']
REGION = {'Austin': 'South', 'Boston': 'East', 'Chicago': 'Midwest',
          'Denver': 'West'}
DAYS = ['2026-03-0%d' % d for d in range(1, 8)]
FAULTS = 'faults.json'


class SourceDown(Exception):
    """The partner API said 503."""


def orders(day):
    """The clean truth for one day: every order once."""
    d = DAYS.index(day)
    rows = []
    for s, store in enumerate(STORES):
        for k in range(1, 6 + (d + s) % 4 + 1):
            rows.append({
                'order_id': '%s-%s-%02d' % (day.replace('-', ''),
                                            store[0], k),
                'store': store,
                'day': day,
                'amount_cents': 300 + 25 * ((d * 7 + s * 5 + k * 3) % 20),
            })
    return rows


def feed(day):
    """What the partner sends: the truth plus the planted problems."""
    rows = orders(day)
    if day == '2026-03-03':
        rows.append(dict(rows[1]))
    if day == '2026-03-05':
        rows[2]['amount_cents'] = None
    return rows


def set_faults(faults):
    """faults: {day: how many calls fail before one works}."""
    with open(FAULTS, 'w') as f:
        json.dump(faults, f)


def _fails(key):
    """True when faults.json says that this call must fail."""
    if not os.path.exists(FAULTS):
        return False
    with open(FAULTS) as f:
        faults = json.load(f)
    if faults.get(key, 0) <= 0:
        return False
    faults[key] -= 1
    with open(FAULTS, 'w') as f:
        json.dump(faults, f)
    return True


def fetch(day):
    """One call to the partner API. A day with a fault fails some calls."""
    if _fails(day):
        raise SourceDown('partner API returned 503 for ' + day)
    return feed(day)


def confirm(day):
    """Tell the partner that the day arrived. It can fail too."""
    if _fails('confirm ' + day):
        raise SourceDown('partner API returned 503 on confirm ' + day)


def stores():
    """The store list, as the partner sends it."""
    return [{'store': s, 'region': REGION[s]} for s in STORES]
