# ---- tests
events = [
    {'order_id': 'O-1', 'status': 'created', 'updated_at': '2026-03-01T08:00:00Z'},
    {'order_id': 'O-2', 'status': 'created', 'updated_at': '2026-03-01T08:05:00Z'},
    {'order_id': 'O-1', 'status': 'paid', 'updated_at': '2026-03-01T08:07:00Z'},
    {'order_id': 'O-3', 'status': 'created', 'updated_at': '2026-03-01T09:00:00Z'},
    {'order_id': 'O-2', 'status': 'cancelled', 'updated_at': '2026-03-01T08:06:00Z'},
    {'order_id': 'O-1', 'status': 'refunded', 'updated_at': '2026-03-01T07:59:00Z'},
]


def pairs(rows, *names):
    rows = listed(rows)
    return sorted(tuple(r[n] for n in names) for r in rows) if isinstance(rows, list) else rows


now = [('O-1', 'paid'), ('O-2', 'cancelled'), ('O-3', 'created')]
case('the six events of this page', 'latest_per_key(events)', lambda: pairs(you.latest_per_key(events), 'order_id', 'status'), now, page=True, data={'events': events},
     why='O-1 was paid at 08:07. The event that arrives last is from 07:59, so it is older. Compare `updated_at`, not the place in the list.')
case('the same events in another order', 'latest_per_key(events[::-1])', lambda: pairs(you.latest_per_key(events[::-1]), 'order_id', 'status'), now,
     why='The answer must not depend on the order of arrival.')
case('one event', 'latest_per_key(events[:1])', lambda: pairs(you.latest_per_key(events[:1]), 'order_id', 'status'), [('O-1', 'created')], why='One event in, the same event out.')
case('no events', 'latest_per_key([])', lambda: listed(you.latest_per_key([])), [], why='A quiet hour sends nothing. Return an empty list.')
sensor = [{'store': 'SG-01', 'temp': 4.1, 'read_at': '2026-03-01T10:00:00Z'}, {'store': 'KL-01', 'temp': 3.9, 'read_at': '2026-03-01T10:01:00Z'}, {'store': 'SG-01', 'temp': 7.5, 'read_at': '2026-03-01T10:02:00Z'}]
case('other names: the newest fridge reading of each store', "latest_per_key(sensor, key='store', order_by='read_at')", lambda: pairs(you.latest_per_key(sensor, key='store', order_by='read_at'), 'store', 'temp'), [('KL-01', 3.9), ('SG-01', 7.5)],
     why='The function takes `key` and `order_by`. Use the two arguments and do not write the names of the columns into the loop.', data={'sensor': sensor})
# ---- right: Keep the best event of each order so far
# ---- wrong: Keep the event that arrives last
def latest_per_key(events, key="order_id", order_by="updated_at"):
    latest = {}
    for e in events:
        latest[e[key]] = e
    return list(latest.values())
# ---- wrong: Keep the newest event, with the names of the columns in the loop
def latest_per_key(events, key="order_id", order_by="updated_at"):
    latest = {}
    for e in events:
        old = latest.get(e["order_id"])
        if old is None or e["updated_at"] > old["updated_at"]:
            latest[e["order_id"]] = e
    return list(latest.values())
# ---- mutant: leaves out the first event
    for e in events:
# =>
    for e in events[1:]:
# ---- mutant: needs a first event
    latest = {}
# =>
    latest = {events[0][key]: events[0]}
