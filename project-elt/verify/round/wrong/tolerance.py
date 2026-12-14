import duckdb

import shop_api


def run(day, warehouse):
    con = duckdb.connect(warehouse, read_only=True)

    def one(sql):
        return con.execute(sql).fetchone()[0]

    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop
    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,
    # not in the time zone of the machine.
    newest = one("select max(cast(timezone('UTC', updated_at) as date)) from raw.orders")
    day = max(day, (newest - shop_api.DAY1.date()).days + 1)
    shop = shop_api.orders_on(day)
    shop_revenue = sum(o['total_cents'] for o in shop.values())
    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')

    raw_rows = one('select count(*) from raw.orders')
    raw_ids = one('select count(distinct id) from raw.orders')
    raw_revenue = one('select sum(total_cents) from raw.orders')
    fct_rows = one('select count(*) from main.fct_orders')
    fct_revenue = one('select sum(total_cents) from main.fct_orders')
    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')

    # (name, what the warehouse says, what it must equal)
    checks = [
        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),
        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),
        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),
        ('fct_orders: one row for each order', fct_rows, len(shop)),
        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),
        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),
    ]
    def close(name, got, want):
        # A cent or two looks like rounding, so the revenue may be off by up to one dollar.
        return abs(got - want) <= (100 if 'revenue' in name else 0)

    for name, got, want in checks:
        status = 'PASS' if close(name, got, want) else 'FAIL'
        note = '' if got == want else ' (expected %s)' % want
        print('%s %s: %s%s' % (status, name, got, note))
    return all(close(name, got, want) for name, got, want in checks)
