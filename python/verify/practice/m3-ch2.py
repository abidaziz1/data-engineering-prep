# ---- tests
rows = [('O-1', 'SG-01', 1250), ('O-2', 'SG-01', 475), ('O-3', 'KL-01', 3100), ('O-4', 'SG-02', 820), ('O-5', 'KL-01', 1990), ('O-6', 'SG-01', 250), ('O-7', 'KL-01', 5400), ('O-8', 'SG-02', 610), ('O-9', 'SG-01', 1250)]


def tidy(result, rows):
    """{store: [cents in your order]} and the order ids, whatever shape one order has in your answer."""
    if not isinstance(result, dict):
        return result
    cents = {r[0]: r[2] for r in rows}
    out = {}
    for store, orders in sorted(result.items()):
        ids = [next((x for x in (o if isinstance(o, (tuple, list)) else [o]) if x in cents), o) for o in listed(orders)]
        out[store] = [(cents.get(i, '?'), i) for i in ids]
        if sorted(out[store], key=lambda p: -p[0] if p[0] != '?' else 0) == out[store]:
            out[store].sort(key=lambda p: (-p[0] if p[0] != '?' else 0, p[1]))          # two orders with the same total may stand in either order
    return out


case('the nine orders of this page, k = 2', 'top_k_per_group(rows, 2)', lambda: tidy(you.top_k_per_group(rows, 2), rows),
     {'KL-01': [(5400, 'O-7'), (3100, 'O-3')], 'SG-01': [(1250, 'O-1'), (1250, 'O-9')], 'SG-02': [(820, 'O-4'), (610, 'O-8')]}, page=True, data={'rows': rows},
     why='Each store has its own two biggest orders, and the biggest stands first.')
case('only the biggest one, k = 1', 'top_k_per_group(rows[:8], 1)', lambda: tidy(you.top_k_per_group(rows[:8], 1), rows), {'KL-01': [(5400, 'O-7')], 'SG-01': [(1250, 'O-1')], 'SG-02': [(820, 'O-4')]},
     why='`k` is an argument. It is not always 2.')
case('more than a store has, k = 4', 'top_k_per_group(rows[:5], 4)', lambda: tidy(you.top_k_per_group(rows[:5], 4), rows), {'KL-01': [(3100, 'O-3'), (1990, 'O-5')], 'SG-01': [(1250, 'O-1'), (475, 'O-2')], 'SG-02': [(820, 'O-4')]},
     why='A store with one order gives a list with one order. That is not an error.')
rising = [(f'O-{n}', 'SG-01', 100 * n) for n in range(1, 9)]
case('every order is bigger than the one before', 'top_k_per_group(rising, 3)', lambda: tidy(you.top_k_per_group(rising, 3), rising), {'SG-01': [(800, 'O-8'), (700, 'O-7'), (600, 'O-6')]},
     why='The three that you keep must change again and again, up to the last row.', data={'rising': rising})
case('no orders', 'top_k_per_group([], 2)', lambda: tidy(you.top_k_per_group([], 2), rows), {}, why='No orders, no stores.')
# ---- right: One small heap for each store
# ---- wrong: The k biggest orders of all, then grouped by store
from collections import defaultdict


def top_k_per_group(rows, k):
    result = defaultdict(list)
    for order_id, store, cents in sorted(rows, key=lambda r: r[2], reverse=True)[:k]:
        result[store].append((cents, order_id))
    return dict(result)
# ---- wrong: Keep a sorted list of two for each store
from collections import defaultdict


def top_k_per_group(rows, k):
    best = defaultdict(list)
    for order_id, store, cents in rows:
        best[store].append((cents, order_id))
        best[store] = sorted(best[store], reverse=True)[:2]
    return dict(best)
# ---- mutant: needs a first order
    for order_id, store, cents in rows:
# =>
    rows[0]
    for order_id, store, cents in rows:
