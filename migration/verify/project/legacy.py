"""BrewDesk, the made-up order system of Kaffeehaus Nord, a coffee chain that Brewline bought, and the files that its nightly job exports.

The files look the way an old system writes them: delimited by a pipe, ISO-8859-1 (latin-1), German dates and numbers, local time without an offset, CHAR columns padded with blanks
and codes that only the old team can read. Nothing is random: every row is a formula of its number. Problems of a known size are put in on purpose, and `truth.json` lists
which row carries which problem. The migration never reads the truth: a program reads it at the end, to say what the migration found and what it missed.

Run:  python legacy.py [folder]      writes extract/ (the nightly export), extract_run1/ (the first export, cut off by a full disk), changes.dat and truth.json into the folder (default: out)
"""
import datetime as dt
import json
import pathlib
import sys
from decimal import Decimal
from zoneinfo import ZoneInfo

BERLIN = ZoneInfo('Europe/Berlin')
UTC = dt.timezone.utc
FIRST_DAY = dt.date(2025, 9, 1)          # the first Berlin day of the orders
DAYS = 91                                # 1 September to 30 November 2025
CHANGE_DAYS = 7                          # 1 to 7 December: the changes that the legacy system takes after the export
ORDERS = 3000                            # distinct order numbers
CUSTOMERS = 300
FIRST_ORDER = 100001
REPEAT_DAY = dt.date(2025, 10, 26)       # the night that the clocks went back: 02:00 to 02:59 local time happened twice

FIRST = ['Jürgen', 'Björn', 'Sören', 'André', 'Zoë', 'Anna', 'Lukas', 'Mia', 'Jonas', 'Lea', 'Finn', 'Emma', 'Noah', 'Hannah', 'Paul', 'Lina', 'Felix', 'Marie', 'Ben', 'Sophie', 'Tim', 'Clara', 'Max', 'Greta']
LAST = ['Müller', 'Schröder', 'Weiß', 'Köhler', 'Böhm', 'Meier', 'Schulz', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Richter', 'Klein', 'Wolf', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Lange', 'Schmitt', 'Werner']
CITIES = ['HAMBURG', 'BREMEN', 'HANNOVER', 'KIEL', 'LÜBECK', 'ROSTOCK', 'SCHWERIN', 'OLDENBURG', 'FLENSBURG', 'BRAUNSCHWEIG']
CAFES = ['HH', 'HB', 'H', 'KI', 'HL', 'HRO', 'SN', 'OL', 'FL']
NOTES = ['', '', '', '', '', '', 'Bitte klingeln', 'Ohne Zucker', 'Für Oma, zum Geburtstag', 'Lieferung nach 18 Uhr', 'Größe: groß', 'Zweiter Stock']
SKUS = [('BEAN-ESP-1KG', 2490, 4), ('BEAN-FIL-1KG', 2150, 3), ('BEAN-DEC-500', 1380, 2), ('CAPS-100', 3900, 2), ('MILK-OAT-6', 960, 2), ('SYRUP-VAN', 795, 2), ('MUG-CLASSIC', 1190, 2),
        ('GRIND-HAND', 6400, 1), ('MACH-HOME', 34900, 1), ('MACH-PRO', 129000, 1), ('GRIND-PRO', 48900, 1), ('SUBSCR-ANN', 24000, 1)]
SLOTS = [s for s in SKUS for _ in range(s[2])]
TRANSLIT = {'ü': 'ue', 'ö': 'oe', 'ä': 'ae', 'ß': 'ss', 'é': 'e', 'ë': 'e'}

CUSTOMER_HEADER = 'CUST_NO|NAME|CITY|CREATED|EMAIL|CREDIT_LIMIT|ACTIVE'
ORDER_HEADER = 'ORD_NO|CUST_NO|STORE|ORD_TS|STATUS|TOTAL|NOTE|UPD_TS|DEL'
LINE_HEADER = 'ORD_NO|LINE|SKU|QTY|PRICE'
CHANGE_HEADER = 'SEQ|OP|CH_TS|' + ORDER_HEADER


def de_num(cents):
    """12345 cents as '123,45' and 123450 as '1.234,50': the dot groups thousands and the comma starts the cents."""
    return '{:,}'.format(cents // 100).replace(',', '.') + ',' + '%02d' % (cents % 100)


def de_date(d):
    return d.strftime('%d.%m.%Y')


def de_ts(t):
    return t.strftime('%d.%m.%Y %H:%M:%S')


def fld(s):
    """A field that holds the delimiter, a quote or a line break is wrapped in quotes, and a quote inside is written twice."""
    return '"' + s.replace('"', '""') + '"' if any(c in s for c in '|"\n') else s


def put(folder, name, header, rows):
    """Write a file in latin-1. Characters outside latin-1 would stop the program here, which is the point of using only those that fit."""
    text = header + '\n' + ''.join('|'.join(fld(x) for x in r) + '\n' for r in rows)
    (folder / name).write_bytes(text.encode('latin-1'))
    return text


def pick(pool, n, k, p, taken):
    """n members of the pool, in the order of (member * k) % p, skipping the ones that already carry a problem."""
    out = []
    for i in sorted(pool, key=lambda i: ((i * k) % p, i)):
        if i not in taken:
            out.append(i)
            taken.add(i)
            if len(out) == n:
                break
    return out


def customers():
    rows, truth = [], {}
    taken = set()
    ids = list(range(1, CUSTOMERS + 1))
    sentinel = pick(ids, 17, 31, 307, taken)
    blank = pick(ids, 31, 17, 311, taken)
    na = pick(ids, 12, 23, 313, taken)
    for i in ids:
        first, last = FIRST[(i * 7) % 24], LAST[(i * 11 + 3) % 24]
        name = '%s %s' % (first, last)
        email = ('%s.%s%d@mail.example' % (first, last, i)).lower()
        for a, b in TRANSLIT.items():
            email = email.replace(a, b)
        created = dt.date(2019, 1, 1) + dt.timedelta(days=(i * 53) % 2400)
        limit = (25000, 50000, 75000, 100000, 125050, 250000, 500000)[(i * 5) % 7]
        rows.append(['%06d' % i, name.ljust(24), CITIES[(i * 3) % 10].ljust(16),
                     '00.00.0000' if i in sentinel else de_date(created), '' if i in blank else 'N/A' if i in na else email, de_num(limit), 'N' if i % 9 == 0 else 'J'])
    for i in sentinel:
        truth[i] = 'created_sentinel'
    for i in blank:
        truth[i] = 'email_blank'
    for i in na:
        truth[i] = 'email_na'
    return rows, truth


def build_orders():
    """The state of the legacy database at the export: one dict per physical row, in the order of the file."""
    extra = ORDERS - 6 - 32 * DAYS
    longer = set(sorted(range(DAYS), key=lambda d: ((d * 37) % 91, d))[:extra])
    items = []                                                   # (instant, store)
    for d in range(DAYS):
        day = FIRST_DAY + dt.timedelta(days=d)
        for k in range(32 + (1 if d in longer else 0)):
            web = (d * 3 + k * 5) % 10 < 3
            minutes = (k * 211 + d * 97) % 1440 if web else 7 * 60 + (k * 53 + d * 17) % (12 * 60)
            if day == REPEAT_DAY and 120 <= minutes < 180:
                minutes += 60                                    # no natural order in the repeated hour: the six that are there were put there on purpose
            local = dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=minutes, seconds=(k * 29 + d * 7) % 60)
            items.append((local.replace(tzinfo=BERLIN).astimezone(UTC), 'WEB' if web else CAFES[(d * 5 + k * 7) % 9]))
    for h, m, s in ((0, 5, 13), (0, 21, 40), (0, 50, 2), (1, 10, 31), (1, 26, 8), (1, 41, 55)):     # three in the first 02:xx (summer time) and three in the second 02:xx (winter time)
        items.append((dt.datetime(2025, 10, 26, h, m, s, tzinfo=UTC), 'WEB'))
    items.sort(key=lambda x: x[0])
    return items


def lines_of(no):
    out = []
    for ln in range(1 + no % 4 + (1 if no % 5 == 0 else 0)):
        sku, price, _ = SLOTS[(no * 7 + (ln + 1) * 13) % len(SLOTS)]
        qty = 1 + (no // 3 + ln * 5) % (1 if price >= 20000 else 6)
        out.append((ln + 1, sku, qty, price))
    return out


def world():
    """Everything: customers, orders and lines as strings, the planted problems and the changes after the export."""
    truth = {'customers': {}, 'orders': {}, 'lines': {}, 'instants': {}}
    cust_rows, cust_truth = customers()
    truth['customers'] = {'%06d' % k: v for k, v in cust_truth.items()}
    items = build_orders()
    nos = [FIRST_ORDER + i for i in range(len(items))]
    taken = set()
    ambiguous = [no for no, (t, s) in zip(nos, items) if t.date() == REPEAT_DAY and dt.time(0, 0) <= t.time() < dt.time(2, 0) and s == 'WEB' and t.second in (13, 40, 2, 31, 8, 55)]
    taken.update(ambiguous)
    mark = {}

    def plant(kind, ids):
        for i in ids:
            mark.setdefault(i, []).append(kind)
        return ids

    dup_exact = plant('dup_exact', pick(nos, 6, 19, 997, taken))
    dup_conflict = plant('dup_conflict', pick(nos, 5, 29, 991, taken))
    unpadded = plant('cust_unpadded', pick(nos, 40, 13, 983, taken))
    orphan = plant('cust_orphan', pick(nos, 9, 41, 977, taken))
    unknown = plant('status_unknown', pick(nos, 7, 43, 971, taken))
    pipe = plant('note_pipe', pick(nos, 11, 47, 967, taken))
    newline = plant('note_newline', pick(nos, 5, 53, 953, taken))
    deleted = plant('deleted', pick(nos, 60, 59, 947, taken))
    mismatch = plant('total_mismatch', pick(nos, 14, 61, 941, taken))
    plant('ambiguous_hour', ambiguous)
    last_open = dt.datetime(2025, 11, 29, tzinfo=BERLIN).astimezone(UTC)

    orders, lines = [], []
    for no, (instant, store) in zip(nos, items):
        truth['instants'][str(no)] = instant.strftime('%Y-%m-%d %H:%M:%S')
        local = instant.astimezone(BERLIN).replace(tzinfo=None)
        ls = lines_of(no)
        total = sum(q * p for _, _, q, p in ls)
        status = 'S' if no % 17 == 0 else 'R' if no % 23 == 0 else 'O' if instant >= last_open and no % 2 == 0 else 'A'
        if no in unknown:
            status = 'Q'
        if no in mismatch:
            total += 10 if no % 2 == 0 else -250
        upd = local + dt.timedelta(minutes=(no * 7) % 45)
        if no in ambiguous:
            upd = local                                          # not updated since it was created: the only time of such a row is its order time
        cust = 1 + (no * 37 + 11) % CUSTOMERS
        cust_no = '%06d' % (300 + 1 + orphan.index(no)) if no in orphan else str(cust) if no in unpadded else '%06d' % cust
        note = NOTES[(no * 5) % 12]
        if no in pipe:
            note = 'Hafer|Soja'
        if no in newline:
            note = 'Zeile 1\nZeile 2'
        orders.append({'no': no, 'cust': cust_no, 'store': store, 'ts': local, 'status': status, 'total': total, 'note': note, 'upd': upd, 'del': 'J' if no in deleted else ''})
        for ln, sku, qty, price in ls:
            lines.append({'no': no, 'line': ln, 'sku': sku, 'qty': str(qty), 'price': price, 'real_qty': qty})
    rows_by_no = {o['no']: o for o in orders}
    # two copies of an order that the legacy database does not forbid: a double click gives an identical row, an edit that was saved as delete and insert gives a newer row
    copies = []
    for no in dup_exact:
        copies.append(('after', dict(rows_by_no[no])))
    stale = []
    for no in dup_conflict:
        old = dict(rows_by_no[no])
        old.update(total=old['total'] + 500, status='O', upd=old['ts'] - dt.timedelta(minutes=30) if False else old['upd'] - dt.timedelta(minutes=20))
        stale.append((no, old))
    for no in dup_exact:
        mark[no] = ['dup_exact']
    # order lines: eight bad quantities and 25 lines whose order was purged
    bad = pick([i for i in range(1, len(lines))], 8, 71, 7919, set(i for i, l in enumerate(lines) if l['no'] in mark))
    for j, i in enumerate(bad):
        lines[i]['qty'] = 'x%d' % lines[i]['real_qty'] if j < 5 else ''
        truth['lines']['%d-%d' % (lines[i]['no'], lines[i]['line'])] = 'qty_bad'
    for j in range(25):
        lines.append({'no': 99001 + j // 3, 'line': 1 + j % 3, 'sku': SLOTS[(j * 5) % len(SLOTS)][0], 'qty': str(1 + j % 4), 'price': SLOTS[(j * 5) % len(SLOTS)][1], 'real_qty': 1 + j % 4})
        truth['lines']['%d-%d' % (99001 + j // 3, 1 + j % 3)] = 'line_orphan'
    for no, kinds in mark.items():
        truth['orders'][str(no)] = kinds
    return truth, cust_rows, orders, copies, stale, lines


def order_row(o):
    return ['%d' % o['no'], o['cust'], o['store'].ljust(4), de_ts(o['ts']), o['status'], de_num(o['total']), o['note'], de_ts(o['upd']), o['del']]


def line_row(l):
    return ['%d' % l['no'], '%d' % l['line'], l['sku'], l['qty'], de_num(l['price'])]


def change_events(orders, skip):
    """The changes of 1 to 7 December: new orders, updates and deletes. An update or a delete only goes to an order that exists at that moment and carries no planted problem."""
    ev = []
    nxt = FIRST_ORDER + ORDERS
    inserted = []                                                # order numbers that were inserted on an earlier day
    open_ids = sorted(o['no'] for o in orders if o['status'] == 'O' and not o['del'] and o['no'] not in skip)
    cold = sorted(o['no'] for o in orders if o['status'] == 'A' and not o['del'] and o['no'] % 7 == 3 and o['no'] not in skip)
    used_u, dead = {}, set()
    for e in range(CHANGE_DAYS):
        day = dt.date(2025, 12, 1) + dt.timedelta(days=e)
        todays, fresh = [], []
        news = []
        for k in range(26 + (e * 3) % 5):
            web = (e * 3 + k * 5) % 10 < 3
            minutes = (k * 211 + e * 97) % 1440 if web else 7 * 60 + (k * 53 + e * 17) % (12 * 60)
            news.append((dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=minutes, seconds=(k * 29 + e * 7) % 60), k, web))
        for t, k, web in sorted(news):
            no = nxt
            nxt += 1
            ls = lines_of(no)
            row = {'no': no, 'cust': '%06d' % (1 + (no * 37 + 11) % CUSTOMERS), 'store': 'WEB' if web else CAFES[(e * 5 + k * 7) % 9], 'ts': t, 'status': 'A' if no % 5 else 'O',
                   'total': sum(q * p for _, _, q, p in ls), 'note': NOTES[(no * 5) % 12], 'upd': t, 'del': ''}
            todays.append((t, 'I', row))
            fresh.append((t, no))
        for k in range(2):                                       # the deletes first, so that no update of the day goes to an order that is deleted that day
            t = dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=9 * 60 + (k * 191 + e * 53) % (9 * 60))
            pool = [n for n in (cold if k == 0 else inserted + [n for t0, n in fresh if t0 < t]) if n not in dead]
            if pool:
                no = pool[(k * 11 + e * 3 + 1) % len(pool)]
                dead.add(no)
                todays.append((t, 'D', {'no': no}))
        for k in range(12):
            t = dt.datetime(day.year, day.month, day.day) + dt.timedelta(minutes=8 * 60 + (k * 67 + e * 31) % (11 * 60), seconds=(k * 13 + e) % 60)
            pool = open_ids if k % 3 == 0 else inserted + [n for t0, n in fresh if t0 < t] if k % 3 == 1 else cold
            pool = [n for n in pool if n not in dead and used_u.get(n, 0) < 2]
            if pool:
                no = pool[(k * 7 + e * 5) % len(pool)]
                used_u[no] = used_u.get(no, 0) + 1
                todays.append((t, 'U', {'no': no, 'k': k}))
        inserted.extend(n for _, n in fresh)
        ev.extend(todays)
    ev.sort(key=lambda x: (x[0], x[1]))
    return ev


def apply_event(state, kind, payload, t):
    """What the legacy database holds after one change. The state is a dict from order number to row."""
    if kind == 'I':
        state[payload['no']] = dict(payload)
    elif kind == 'U' and payload['no'] in state:
        row = dict(state[payload['no']])
        k = payload['k'] % 3
        if row['status'] == 'O':
            row['status'] = 'A'
        elif k == 0:
            row['status'] = 'R'
        else:
            row['total'] = row['total'] * 95 // 100
        row['upd'] = t
        state[payload['no']] = row
    elif kind == 'D':
        state.pop(payload['no'], None)


def changes(orders, skip):
    """Returns the events as rows of the file, in the order that the file delivers them, and the state of the database after the last one."""
    state = {o['no']: dict(o) for o in orders}
    ev = change_events(orders, skip)
    out = []
    for seq, (t, kind, payload) in enumerate(ev, start=1):
        apply_event(state, kind, payload, t)
        if kind == 'D':
            row = ['%d' % seq, 'D', de_ts(t), '%d' % payload['no']] + [''] * 8          # a delete carries the order number and nothing else
        else:
            r = state[payload['no']]
            row = ['%d' % seq, kind, de_ts(t)] + order_row(r)
        out.append((seq, row, payload['no'], kind))
    batches = [out[i:i + 12] for i in range(0, len(out), 12)]
    for b, batch in enumerate(batches):
        if b % 3 == 1:
            batch.reverse()
        elif b % 3 == 2:
            for i in range(0, len(batch) - 1, 2):
                batch[i], batch[i + 1] = batch[i + 1], batch[i]
    late = []
    for b, batch in enumerate(batches[:-3]):
        for ev_ in list(batch):
            seq, row, no, kind = ev_
            if kind == 'I' and len(late) < 6 and any(k2 == 'U' and n2 == no and s2 > seq and s2 < seq + 30 for s2, _, n2, k2 in out):
                batch.remove(ev_)
                batches[b + 2].append(ev_)
                late.append((seq, no))
    final = []
    for b, batch in enumerate(batches):
        final.extend(batch)
        if b == 10:
            final.extend(batches[10])                             # a replay: the capture job sent batch 10 a second time after a retry
    return final, state, late


def write_all(folder):
    folder = pathlib.Path(folder)
    ex = folder / 'extract'
    ex.mkdir(parents=True, exist_ok=True)
    truth, cust_rows, orders, copies, stale, lines = world()
    order_rows = [order_row(o) for o in orders]
    by_no = {o['no']: i for i, o in enumerate(orders)}
    out_rows = []
    copy_after = {o['no']: o for _, o in copies}
    stale_before = dict(stale)
    for o, r in zip(orders, order_rows):
        if o['no'] in stale_before:
            out_rows.append(order_row(stale_before[o['no']]))
        out_rows.append(r)
        if o['no'] in copy_after:
            out_rows.append(order_row(copy_after[o['no']]))
    line_rows = [line_row(l) for l in lines]
    put(ex, 'customers.dat', CUSTOMER_HEADER, cust_rows)
    put(ex, 'orders.dat', ORDER_HEADER, out_rows)
    put(ex, 'order_lines.dat', LINE_HEADER, line_rows)
    total_cents = sum(int(r[5].replace('.', '').replace(',', '')) for r in out_rows)
    limit_cents = sum(int(r[5].replace('.', '').replace(',', '')) for r in cust_rows)
    control = ['BrewDesk nightly export, 2025-12-01 00:00:05, Europe/Berlin, ISO-8859-1',
               'customers rows=%d sum_credit_limit=%s' % (len(cust_rows), (Decimal(limit_cents) / 100).quantize(Decimal('0.01'))),
               'orders rows=%d sum_total=%s' % (len(out_rows), (Decimal(total_cents) / 100).quantize(Decimal('0.01'))),
               'order_lines rows=%d' % len(line_rows)]
    (ex / 'control.txt').write_text('\n'.join(control) + '\n', encoding='latin-1')
    # the first export, cut off by a full disk in the middle of a line of orders.dat
    r1 = folder / 'extract_run1'
    r1.mkdir(exist_ok=True)
    for f in ('customers.dat', 'order_lines.dat', 'control.txt'):
        (r1 / f).write_bytes((ex / f).read_bytes())
    data = (ex / 'orders.dat').read_bytes()
    cut = data.index(b'\n', int(len(data) * 0.9935)) - 14
    (r1 / 'orders.dat').write_bytes(data[:cut])
    ev, state, late = changes(orders, set(int(k) for k in truth['orders']))
    put(folder, 'changes.dat', CHANGE_HEADER, [r for _, r, _, _ in ev])
    # the nightly report of the legacy system: revenue per Berlin day of the orders that were completed, after all the changes
    rep = {}
    for o in state.values():
        if o['status'] == 'A' and not o['del'] and o['ts'].date() >= dt.date(2025, 12, 1):
            day = o['ts'].date().isoformat()
            n, c = rep.get(day, (0, 0))
            rep[day] = (n + 1, c + o['total'])
    (folder / 'report_legacy.txt').write_text('day|orders|revenue\n' + ''.join('%s|%d|%s\n' % (d, n, (Decimal(c) / 100).quantize(Decimal('0.01'))) for d, (n, c) in sorted(rep.items())))
    truth['late_inserts'] = [s for s, _ in late]
    truth['final'] = {str(k): {'status': v['status'], 'total': str((Decimal(v['total']) / 100).quantize(Decimal('0.01')))} for k, v in sorted(state.items())}
    (folder / 'truth.json').write_text(json.dumps(truth, indent=1, sort_keys=True, ensure_ascii=False))
    return truth, cust_rows, out_rows, line_rows, ev, control


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'out'
    truth, cust_rows, out_rows, line_rows, ev, control = write_all(out)
    kinds = {}
    for table in ('customers', 'orders', 'lines'):
        for v in truth[table].values():
            for k in (v if isinstance(v, list) else [v]):
                kinds[k] = kinds.get(k, 0) + 1
    print('files: customers.dat %d rows | orders.dat %d rows | order_lines.dat %d rows | changes.dat %d events' % (len(cust_rows), len(out_rows), len(line_rows), len(ev)))
    for k in sorted(kinds):
        print('planted: %s | %d' % (k, kinds[k]))
    print('kinds: %d' % len(kinds))
