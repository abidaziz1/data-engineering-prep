# ---- tests
def check(row):
    if not str(row.get('qty', '')).isdigit() or int(row['qty']) < 1:
        raise ValueError('qty must be a whole number from 1')
    return {'order_id': row['order_id'], 'qty': int(row['qty'])}


def pages(rows, size=3):
    return iter([rows[i:i + size] for i in range(0, len(rows), size)])


def orders(*bad):
    return [{'order_id': f'O-{n}', 'qty': 'x' if n in bad else '2'} for n in range(1, 11)]


def go(rows, **more):
    written = []
    said = raised(lambda: you.run_day(pages(rows), check, lambda batch: written.append(list(batch)), **more))
    return said, [len(b) for b in written], written[0][0] if written else None


why2 = 'qty must be a whole number from 1'
case('10 rows in 4 pages, 1 bad, limit 0.2, batches of 4', 'run_day(pages, check, write, max_bad_share=0.2, batch_size=4)', lambda: go(orders(5), max_bad_share=0.2, batch_size=4),
     ({'read': 10, 'loaded': 9, 'quarantined': [(6, why2)], 'batches': 3}, [4, 4, 1], {'order_id': 'O-1', 'qty': 2}), page=True,
     why='O-5 stands on line 6, because line 1 is the header. The lines go on counting over the pages. Nine good rows make batches of 4, 4 and 1.', data={'pages': [[r['order_id'] + ' qty ' + r['qty'] for r in p] for p in pages(orders(5))]})
case('10 rows, 3 bad, limit 0.2', 'run_day(pages, check, write, max_bad_share=0.2)', lambda: go(orders(5, 8, 9), max_bad_share=0.2), (Raises('RuntimeError'), [], None), page=True,
     why='3 of 10 is above 0.2. The function must raise before the first call of `write`, so the table stays as it was.')
case('no pages', 'run_day(iter([]), check, write)', lambda: go([]), ({'read': 0, 'loaded': 0, 'quarantined': [], 'batches': 0}, [], None), page=True, why='Nothing to read, nothing to write, and no division by zero.')
case('1 bad row of 10, with the limit 0.1', 'run_day(pages, check, write)', lambda: go(orders(10)), ({'read': 10, 'loaded': 9, 'quarantined': [(11, why2)], 'batches': 5}, [2, 2, 2, 2, 1], {'order_id': 'O-1', 'qty': 2}),
     why='A share of 0.1 is not above 0.1, so the day loads. The bad row is the last one, on line 11.')
case('the bad row is on the second page', 'run_day(pages, check, write, batch_size=100)', lambda: go(orders(4), batch_size=100), ({'read': 10, 'loaded': 9, 'quarantined': [(5, why2)], 'batches': 1}, [9], {'order_id': 'O-1', 'qty': 2}),
     why='One batch can hold every row.')


def with_a_bug():
    written = []
    return raised(lambda: you.run_day(pages(orders()), lambda row: row['quantity'], written.append)), len(written)


case('the check itself has a bug', "run_day(pages, lambda row: row['quantity'], write)", with_a_bug, (Raises('KeyError'), 0), why='Only a `ValueError` says that a row is bad. A `KeyError` is a mistake in the code, and it must stop the day.')
# ---- right: Read everything, check the share, then write
# ---- wrong: Write the good rows of each page as they come
def run_day(pages, check, write, max_bad_share=0.1, batch_size=2):
    good, bad, line, loaded, batches = [], [], 1, 0, 0
    for page in pages:
        for row in page:
            line += 1
            try:
                good.append(check(row))
            except ValueError as err:
                bad.append((line, str(err)))
            if len(good) == batch_size:
                write(good)
                loaded, batches, good = loaded + len(good), batches + 1, []
    if good:
        write(good)
        loaded, batches = loaded + len(good), batches + 1
    read = loaded + len(bad)
    if read and len(bad) / read > max_bad_share:
        raise RuntimeError(f"{len(bad)} of {read} rows are bad")
    return {"read": read, "loaded": loaded, "quarantined": bad, "batches": batches}
# ---- wrong: Stop the day when the share reaches the limit
def run_day(pages, check, write, max_bad_share=0.1, batch_size=2):
    good, bad, line = [], [], 1
    for page in pages:
        for row in page:
            line += 1
            try:
                good.append(check(row))
            except ValueError as err:
                bad.append((line, str(err)))
    read = len(good) + len(bad)
    if read and len(bad) / read >= max_bad_share:
        raise RuntimeError(f"{len(bad)} of {read} rows are bad")
    batches = 0
    for i in range(0, len(good), batch_size):
        write(good[i:i + batch_size])
        batches += 1
    return {"read": read, "loaded": len(good), "quarantined": bad, "batches": batches}
# ---- mutant: counts the lines of each page
    for page in pages:
# =>
    for page in pages:
        line = 1
# ---- mutant: divides by zero
    if read and len(bad)
# =>
    if len(bad)
# ---- mutant: a bug counts as a bad row
            except ValueError as err:
# =>
            except Exception as err:
