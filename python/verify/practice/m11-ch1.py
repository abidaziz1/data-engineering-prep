# ---- tests
def check_order(row):
    try:
        qty, cents = int(row['qty']), int(row['total_cents'])
    except (KeyError, ValueError):
        raise ValueError('qty and total_cents must be whole numbers') from None
    if qty < 1:
        raise ValueError('qty must be at least 1')
    return {'order_id': row['order_id'], 'qty': qty, 'total_cents': cents}


def order(n, qty, cents):
    return {'order_id': f'O-{n}', 'qty': qty, 'total_cents': cents}


rows = [order(1, '2', '1250'), order(2, '0', '475'), order(3, '1', '8,20'), order(4, '1', '1990'), order(5, '3', '3100'), order(6, '1', '640'), order(7, '2', '900'), order(8, '1', '2200'), order(9, '1', '500'), order(10, '5', '1000')]


def short(answer):
    """the ids and the first good row, and the line and the reason of each bad one"""
    if not isinstance(answer, (tuple, list)) or len(answer) != 2:
        return answer
    good, bad = answer
    return {'good': [g['order_id'] for g in good], 'first': good[0] if good else None, 'quarantine': [(q['line'], q['row']['order_id'], q['why']) for q in bad]}


case('10 rows, 2 bad, limit 0.3', 'split_valid(rows, check_order, max_bad_share=0.3)', lambda: short(you.split_valid(rows, check_order, max_bad_share=0.3)),
     {'good': ['O-1', 'O-4', 'O-5', 'O-6', 'O-7', 'O-8', 'O-9', 'O-10'], 'first': {'order_id': 'O-1', 'qty': 2, 'total_cents': 1250}, 'quarantine': [(3, 'O-2', 'qty must be at least 1'), (4, 'O-3', 'qty and total_cents must be whole numbers')]}, page=True,
     why='Keep the row that `check` returns, because it is cleaned. O-2 stands on line 3 of the file: line 1 is the header and O-1 is line 2.', data={'rows': rows})
case('the same rows, limit 0.1', 'split_valid(rows, check_order, max_bad_share=0.1)', lambda: raised(lambda: you.split_valid(rows, check_order, max_bad_share=0.1)), Raises('RuntimeError'), page=True,
     why='2 of 10 is a share of 0.2, and that is above 0.1.')
case('no rows', 'split_valid([], check_order)', lambda: you.split_valid([], check_order), ([], []), page=True, why='0 bad rows of 0 rows is no share at all. Do not divide by zero.')
case('exactly at the limit', 'split_valid(rows, check_order, max_bad_share=0.2)', lambda: len(short(you.split_valid(rows, check_order, max_bad_share=0.2))['good']), 8,
     why='The run stops when the share is above the limit. 0.2 is not above 0.2.')


def with_a_bug(row):
    return row['quantity']


case('the check itself has a bug', "split_valid(rows, lambda row: row['quantity'])", lambda: raised(lambda: you.split_valid(rows, with_a_bug, max_bad_share=1)), Raises('KeyError'),
     why='`check` says that a row is bad with a `ValueError`. A `KeyError` is a mistake in the code, and it must stop the run. If you catch everything, a typing mistake sends every row to the quarantine.')
# ---- right: Catch ValueError only, and count from 2
# ---- wrong: Count the lines from 1
def split_valid(rows, check, max_bad_share=0.2):
    good, quarantine = [], []
    for line, row in enumerate(rows, start=1):
        try:
            good.append(check(row))
        except ValueError as err:
            quarantine.append({"line": line, "row": row, "why": str(err)})
    if rows and len(quarantine) / len(rows) > max_bad_share:
        raise RuntimeError(f"{len(quarantine)} of {len(rows)} rows are bad")
    return good, quarantine
# ---- wrong: Send a row to the quarantine for every exception
def split_valid(rows, check, max_bad_share=0.2):
    good, quarantine = [], []
    for line, row in enumerate(rows, start=2):
        try:
            good.append(check(row))
        except Exception as err:
            quarantine.append({"line": line, "row": row, "why": str(err)})
    if rows and len(quarantine) / len(rows) > max_bad_share:
        raise RuntimeError(f"{len(quarantine)} of {len(rows)} rows are bad")
    return good, quarantine
# ---- mutant: never stops the run
        raise RuntimeError(f"{len(quarantine)} of {len(rows)} rows are bad")
# =>
        pass
# ---- mutant: divides by zero
    if rows and len(
# =>
    if len(
# ---- mutant: stops at the limit
 > max_bad_share:
# =>
 >= max_bad_share:
