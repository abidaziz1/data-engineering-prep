"""The business rules of the nightly job. No orchestrator in this file."""


def clean(rows):
    """Drop rows with no amount. Keep the first copy of each order id."""
    seen = set()
    kept = []
    nulls = dups = 0
    for r in rows:
        if r['amount_cents'] is None:
            nulls += 1
        elif r['order_id'] in seen:
            dups += 1
        else:
            seen.add(r['order_id'])
            kept.append(r)
    return kept, {'null_amount': nulls, 'duplicates': dups}


def revenue(rows):
    """One day in numbers."""
    by_store = {}
    for r in rows:
        total = by_store.get(r['store'], 0)
        by_store[r['store']] = total + r['amount_cents']
    return {'orders': len(rows), 'cents': sum(by_store.values()),
            'by_store': dict(sorted(by_store.items()))}


def dollars(cents):
    return '$%d.%02d' % (cents // 100, cents % 100)
