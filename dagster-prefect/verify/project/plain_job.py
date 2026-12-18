"""The nightly job with no orchestrator: three steps and a loop."""
import core
import shop
import warehouse

con = warehouse.connect()
print('%-11s %6s %6s %5s %5s %9s' % (
    'day', 'feed', 'clean', 'nulls', 'dups', 'revenue'))
for day in shop.DAYS:
    rows = shop.fetch(day)
    kept, dropped = core.clean(rows)
    warehouse.replace_day(con, day, kept)
    rev = core.revenue(kept)
    warehouse.save_revenue(con, day, rev['orders'], rev['cents'])
    print('%-11s %6d %6d %5d %5d %9s' % (
        day, len(rows), len(kept), dropped['null_amount'],
        dropped['duplicates'], core.dollars(rev['cents'])))
total = con.execute('SELECT SUM(cents) FROM daily_revenue').fetchone()[0]
print('week: %s in %d days' % (core.dollars(total), len(shop.DAYS)))
