"""The made-up Brewline order feed of the data quality course, built in DuckDB from fixed rules (no random numbers) with defects of a known size put in on purpose.

Tables: stores, raw_orders (what the feed delivered), raw_payments (what the payment system says), feeds (when each feed last loaded) and truth.
`truth` lists which order carries which defect. The checks of the course never read it: a program reads it at the end, to say how many of the
injected defects a check found, and how many it missed. Run this file to print what the feed holds."""
import datetime as dt

import duckdb

LOADED_AT = dt.datetime(2026, 4, 1, 6, 0, 0)     # the batch that this feed was loaded in
NOW = dt.datetime(2026, 4, 1, 8, 0, 0)            # the clock of every freshness check
DRIFT_FROM = dt.datetime(2026, 3, 25)             # from this day the web app sends dollars instead of cents
MISSING_DAY = dt.date(2026, 2, 14)                # the day that the feed never delivered

STORES = [(1, 'Boston', 'East'), (2, 'Philadelphia', 'East'), (3, 'New York', 'East'), (4, 'Washington', 'East'), (5, 'Chicago', 'Central'), (6, 'Minneapolis', 'Central'),
          (7, 'Dallas', 'Central'), (8, 'Austin', 'Central'), (9, 'Seattle', 'West'), (10, 'Portland', 'West'), (11, 'San Francisco', 'West'), (12, 'Los Angeles', 'West')]


def clean_rows():
    """2,000 orders in 90 days. A guest (no customer) is allowed in the store channel only."""
    rows = []
    for i in range(1, 2001):
        channel = ('app', 'store', 'web')[i % 3]
        customer = None if (channel == 'store' and i % 5 == 0) else 1 + (i * 13) % 200
        placed = dt.datetime(2026, 1, 1) + dt.timedelta(days=(i * 37) % 90, hours=6 + (i * 5 + i // 7) % 14, minutes=(i * 11) % 60)
        rows.append({'order_id': i, 'customer_id': customer, 'store_id': 1 + (i * 7) % 12, 'channel': channel,
                     'status': 'cancelled' if i % 25 == 0 else 'refunded' if i % 40 == 0 else 'completed', 'placed_at': placed,
                     'amount_cents': 400 + (i * 97) % 1400 + (1000 if i % 10 == 0 else 0), 'currency': 'USD',
                     'email': None if customer is None else 'customer%d@mail.example' % customer, 'loaded_at': LOADED_AT})
    return rows


def pick(pool, n, k, p, taken):
    """n order ids from the pool, in the order of (id * k) % p, skipping the ids that already carry a defect."""
    out = []
    for i in sorted(pool, key=lambda i: ((i * k) % p, i)):
        if i not in taken:
            out.append(i)
            taken.add(i)
            if len(out) == n:
                break
    return out


def build():
    con = duckdb.connect(':memory:')
    con.execute('CREATE TABLE stores (store_id INTEGER, city VARCHAR, region VARCHAR)')
    con.executemany('INSERT INTO stores VALUES (?, ?, ?)', STORES)

    rows = clean_rows()
    pay = {r['order_id']: r['amount_cents'] for r in rows if r['status'] != 'cancelled'}      # the payment system knows every paid order
    gone = [r['order_id'] for r in rows if r['placed_at'].date() == MISSING_DAY]              # the feed lost a whole day, the payment system did not
    rows = [r for r in rows if r['order_id'] not in gone]
    by = {r['order_id']: r for r in rows}
    truth, taken = [], set()

    def mark(ids, defect):
        truth.extend((i, defect) for i in ids)

    drift = [r['order_id'] for r in rows if r['channel'] == 'web' and r['placed_at'] >= DRIFT_FROM]
    taken.update(drift)
    for i in drift:                                   # a unit change that every rule of range lets through: dollars where cents were
        by[i]['amount_cents'] = max(1, by[i]['amount_cents'] // 100)
    mark(drift, 'unit_change')
    completed = [i for i, r in by.items() if r['status'] == 'completed']

    ids = pick([i for i, r in by.items() if r['channel'] != 'store'], 30, 31, 1009, taken)
    for i in ids:
        by[i]['customer_id'], by[i]['email'] = None, None
    mark(ids, 'null_customer')
    ids = pick(list(by), 6, 17, 1013, taken)
    for i in ids:
        by[i]['status'] = None
    mark(ids, 'null_status')
    ids = pick(completed, 25, 43, 1019, taken)
    for i in ids:
        by[i]['status'] = 'COMPLETED'
    mark(ids, 'status_case')
    ids = pick(completed, 15, 47, 1021, taken)
    for i in ids:
        by[i]['status'] = 'Completed '
    mark(ids, 'status_space')
    ids = pick(completed, 8, 53, 1031, taken)
    for i in ids:
        by[i]['status'] = 'done'
    mark(ids, 'status_alias')
    ids = pick(list(by), 12, 59, 1033, taken)
    for i in ids:
        by[i]['amount_cents'] = -by[i]['amount_cents']
    mark(ids, 'negative')
    ids = pick(list(by), 9, 61, 1039, taken)
    for k, i in enumerate(ids):
        by[i]['placed_at'] = LOADED_AT + dt.timedelta(hours=3 + 3 * k)
    mark(ids, 'future')
    ids = pick([i for i, r in by.items() if r['email']], 14, 67, 1049, taken)
    for k, i in enumerate(ids):
        by[i]['email'] = by[i]['email'].replace('@', '') if k % 2 == 0 else 'n/a'
    mark(ids, 'bad_email')
    ids = pick(list(by), 25, 71, 1051, taken)
    for i in ids:
        by[i]['store_id'] = 99
    mark(ids, 'orphan_store')
    ids = pick(completed, 18, 73, 1061, taken)
    for k, i in enumerate(ids):
        pay[i] = by[i]['amount_cents'] + 25 * (1 + k % 5)
    mark(ids, 'mismatch')
    ids = pick(completed, 14, 79, 1063, taken)
    for i in ids:
        del pay[i]
    mark(ids, 'no_payment')
    ids = pick(completed, 40, 83, 1069, taken)
    mark(ids, 'duplicate')

    out = [dict(r) for r in rows]
    for i in ids:                                     # the retry delivered the same order a second time, ten minutes later
        r = dict(by[i])
        r['loaded_at'] = LOADED_AT + dt.timedelta(minutes=10)
        out.append(r)
    out.sort(key=lambda r: (r['order_id'], r['loaded_at']))

    cols = ['order_id', 'customer_id', 'store_id', 'channel', 'status', 'placed_at', 'amount_cents', 'currency', 'email', 'loaded_at']
    con.execute('CREATE TABLE raw_orders (order_id BIGINT, customer_id INTEGER, store_id INTEGER, channel VARCHAR, status VARCHAR, placed_at TIMESTAMP, amount_cents BIGINT, currency VARCHAR, email VARCHAR, loaded_at TIMESTAMP)')
    con.executemany('INSERT INTO raw_orders VALUES (?,?,?,?,?,?,?,?,?,?)', [[r[c] for c in cols] for r in out])
    con.execute('CREATE TABLE raw_payments (order_id BIGINT, paid_cents BIGINT, paid_at TIMESTAMP)')
    orig = {r['order_id']: r['placed_at'] for r in clean_rows()}
    con.executemany('INSERT INTO raw_payments VALUES (?,?,?)', [[i, c, orig[i] + dt.timedelta(minutes=2)] for i, c in sorted(pay.items())])
    con.execute('CREATE TABLE feeds (feed VARCHAR, last_loaded_at TIMESTAMP, sla_hours INTEGER)')
    con.executemany('INSERT INTO feeds VALUES (?,?,?)', [['orders', LOADED_AT, 24], ['payments', dt.datetime(2026, 3, 31, 3, 0, 0), 24]])
    con.execute('CREATE TABLE truth (order_id BIGINT, defect VARCHAR)')
    con.executemany('INSERT INTO truth VALUES (?,?)', truth)
    con.execute('CREATE TABLE lost_days (order_id BIGINT)')
    con.executemany('INSERT INTO lost_days VALUES (?)', [(i,) for i in gone])
    return con


if __name__ == '__main__':
    con = build()
    one = lambda q: con.execute(q).fetchone()[0]
    print('raw_orders: %d rows, %d distinct order_id, columns: %s' % (one('SELECT count(*) FROM raw_orders'), one('SELECT count(DISTINCT order_id) FROM raw_orders'),
                                                                     ', '.join(c[0] for c in con.execute('DESCRIBE raw_orders').fetchall())))
    print('raw_payments: %d rows' % one('SELECT count(*) FROM raw_payments'))
    print('days in the feed: %d of 90 (the feed never delivered %s: %d orders)' % (one('SELECT count(DISTINCT CAST(placed_at AS DATE)) FROM raw_orders WHERE placed_at < TIMESTAMP \'2026-04-01\''), MISSING_DAY, one('SELECT count(*) FROM lost_days')))
    print('the clean part of the feed: %d orders' % one('SELECT count(*) FROM raw_orders WHERE order_id NOT IN (SELECT order_id FROM truth)'))
    for d, n in con.execute('SELECT defect, count(*) FROM truth GROUP BY 1 ORDER BY 2 DESC, 1').fetchall():
        print('truth: %s %d' % (d, n))
    print('loaded at %s, the clock of the checks is %s' % (LOADED_AT, NOW))
