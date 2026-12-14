"""Brewline app events, built from fixed rules and a seeded generator, so every run makes the same events.

An event is one thing that the Brewline app reports: a screen was opened, an item was added to a cart, an order was placed.
The generator makes sessions first (a user opens the app and does a few things), then writes each thing as an event.

Two clocks matter later in the course:
  ts           event time, when the thing happened on the phone
  received_at  arrival time, when the Brewline servers got it. Most events arrive within seconds. A few arrive late,
               because a phone was offline.
"""
import csv
import datetime
import os
import random
import uuid

SEED = 20260301
START = datetime.datetime(2026, 3, 1)          # a Sunday, midnight, in the one time zone of this sample
DAYS = 30
SESSIONS_PER_DAY = 3600                         # about 5.5 events in a session, so about 20,000 events a day
USERS = 60000

EVENT_TYPES = [('screen_view', 30), ('menu_view', 12), ('item_view', 14), ('add_to_cart', 8), ('cart_view', 5),
               ('checkout_start', 3), ('order_placed', 2.5), ('payment_failed', 0.4), ('store_select', 3), ('search', 4),
               ('push_received', 3), ('push_open', 1.2), ('app_close', 2)]
SCREENS = ['home', 'menu', 'cart', 'checkout', 'orders', 'stores', 'account', 'rewards', 'search'] + \
          ['menu/' + m for m in ('espresso', 'latte', 'cappuccino', 'flat-white', 'americano', 'mocha', 'cold-brew', 'iced-latte', 'tea',
                                 'chai', 'hot-chocolate', 'matcha', 'croissant', 'muffin', 'bagel', 'sandwich', 'cookie', 'beans', 'merch',
                                 'seasonal')] + \
          ['stores/' + s for s in ('map', 'list', 'detail')] + ['account/' + a for a in ('profile', 'payment', 'privacy', 'help', 'history')] + \
          ['rewards/' + r for r in ('balance', 'offers', 'history')]
SCREEN_OF = {'menu_view': 'menu', 'cart_view': 'cart', 'checkout_start': 'checkout', 'order_placed': 'checkout', 'payment_failed': 'checkout', 'search': 'search'}
PLATFORMS = [('ios', 48), ('android', 42), ('web', 10)]
COUNTRIES = [('US', 60), ('CA', 9), ('GB', 7), ('DE', 4), ('FR', 3), ('NL', 2), ('ES', 2), ('IT', 2), ('SE', 1.5), ('IE', 1.5), ('AU', 1.5),
             ('NZ', 1), ('MX', 1), ('BR', 1), ('JP', 0.8), ('KR', 0.6), ('SG', 0.5), ('AE', 0.5), ('PL', 0.4), ('PT', 0.4)]
APP_VERSIONS = [('5.8.0', 3), ('5.8.1', 5), ('5.9.0', 8), ('5.9.1', 14), ('6.0.0', 18), ('6.0.1', 22), ('6.1.0', 20), ('6.1.2', 10)]
STORES = 12                                     # the stores of today. A session that picks a store picks one of these.
SKUS = ['SKU-%05d' % (1000 + 7 * i) for i in range(120)]


def day_weights():
    """How likely a session starts in each minute of the day: a peak at 08:00, a smaller one at lunch and one after work."""
    w = []
    for m in range(1440):
        peak = 6.0 * _bell(m, 480, 70) + 3.5 * _bell(m, 780, 90) + 2.5 * _bell(m, 1050, 110)
        w.append(0.12 + peak)
    return w


def _bell(x, mu, sd):
    z = (x - mu) / sd
    return 2.718281828 ** (-z * z)


def _pick(r, pairs):
    return r.choices([p[0] for p in pairs], weights=[p[1] for p in pairs])[0]


def _uuid(r):
    return str(uuid.UUID(int=r.getrandbits(128), version=4))


def user_traits(user_id):
    """Each user has one platform, one app version and one country. They are the same in every session."""
    r = random.Random(user_id)
    return _pick(r, PLATFORMS), _pick(r, APP_VERSIONS), _pick(r, COUNTRIES)


def _screen(r, typ):
    """Each kind of event happens on a fitting screen. The events of a session are random picks, with no funnel: do not read a conversion rate into them."""
    if typ in ('app_open', 'push_open'):
        return 'home'
    if typ == 'push_received':
        return None                                                      # the notification arrives while the app is closed
    if typ in ('item_view', 'add_to_cart'):
        return r.choice([s for s in SCREENS if s.startswith('menu/')])
    if typ == 'store_select':
        return r.choice([s for s in SCREENS if s.startswith('stores/')])
    return SCREEN_OF[typ] if typ in SCREEN_OF else r.choice(SCREENS)


def make_events():
    """Return a list of dicts in arrival order (sorted by received_at, then event_id). Fixed seed, so always the same list."""
    r = random.Random(SEED)
    weights = day_weights()
    minutes = list(range(1440))
    out = []
    for d in range(DAYS):
        day = START + datetime.timedelta(days=d)
        for _ in range(SESSIONS_PER_DAY):
            rank = int(USERS * r.random() ** 3) + 1                  # a few users open the app a lot, most open it rarely
            user_id = (rank * 7919) % 1000003
            platform, version, country = user_traits(user_id)
            session_id = _uuid(r)
            minute = r.choices(minutes, weights=weights)[0]
            t = day + datetime.timedelta(minutes=minute, seconds=r.random() * 60)
            store = r.randrange(1, STORES + 1) if r.random() < 0.7 else None
            for k in range(1 + int(r.expovariate(1 / 5.0))):           # about 6 events in a session
                typ = 'app_open' if k == 0 else _pick(r, EVENT_TYPES)
                sku = r.choice(SKUS) if typ in ('item_view', 'add_to_cart', 'order_placed') else None
                amount = 300 + 25 * r.randrange(0, 90) if typ == 'order_placed' else None
                late = r.random()
                delay = r.expovariate(1 / 1.2) if late < 0.965 else (r.uniform(60, 3600) if late < 0.995 else r.uniform(3600, 6 * 3600))
                ts = t + datetime.timedelta(seconds=k * r.uniform(2, 40))
                if ts >= day + datetime.timedelta(days=1):                # a session that would run past midnight stops at midnight
                    break
                out.append({
                    'event_id': _uuid(r), 'session_id': session_id, 'user_id': user_id,
                    'ts': ts.replace(microsecond=(ts.microsecond // 1000) * 1000),
                    'received_at': (ts + datetime.timedelta(seconds=delay)).replace(microsecond=0),
                    'event_type': typ, 'screen': _screen(r, typ), 'platform': platform, 'app_version': version, 'country': country,
                    'store_id': (store or r.randrange(1, STORES + 1)) if typ in ('store_select', 'checkout_start', 'order_placed') else None,
                    'sku': sku, 'amount_cents': amount})
    out.sort(key=lambda e: (e['received_at'], e['event_id']))
    return out


COLUMNS = ['event_id', 'session_id', 'user_id', 'ts', 'received_at', 'event_type', 'screen', 'platform', 'app_version', 'country',
           'store_id', 'sku', 'amount_cents']

if __name__ == '__main__':
    ev = make_events()
    print(len(ev), 'events,', len({e['user_id'] for e in ev}), 'users,', len({e['session_id'] for e in ev}), 'sessions')


def load(con, workdir, table='events', rows=None):
    """Put the events in a DuckDB table. A CSV file is the fast way to move 550,000 rows from Python into DuckDB."""
    path = os.path.join(workdir, table + '_input.csv')
    with open(path, 'w', newline='') as f:
        csv.writer(f).writerows([[e[c] for c in COLUMNS] for e in (rows if rows is not None else make_events())])
    con.execute("""CREATE TABLE %s (event_id VARCHAR, session_id VARCHAR, user_id BIGINT, ts TIMESTAMP, received_at TIMESTAMP,
                   event_type VARCHAR, screen VARCHAR, platform VARCHAR, app_version VARCHAR, country VARCHAR,
                   store_id INTEGER, sku VARCHAR, amount_cents INTEGER)""" % table)
    con.execute("COPY %s FROM '%s' (FORMAT CSV, NULLSTR '')" % (table, path))
    os.remove(path)
