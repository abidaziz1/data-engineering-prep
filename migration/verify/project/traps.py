"""traps.py: what happens to the BrewDesk extract when a tool reads it with its defaults.

Nothing here is the migration. It is the list of small surprises in front of it: the encoding, the quotes, the order of day and month, the thousands separator, the padding, the empty text and the
hour that happened twice. Each line says how many rows of the real extract a default reading gets wrong, and most of the time it does not say so itself.

Usage:  python traps.py [--out out]      (needs out/extract and out/truth.json, which legacy.py writes)
"""
import argparse
import csv
import datetime as dt
import io
import json
import pathlib
import sys
from zoneinfo import ZoneInfo

import duckdb

BERLIN, UTC = ZoneInfo('Europe/Berlin'), dt.timezone.utc


def first_line(e):
    """The class of the error and its first line. For a CSV error the sentence that says what is wrong comes a few lines later, so it is added."""
    lines = str(e).split('\n')
    why = next((l for l in lines if 'Invalid unicode' in l), '')
    return type(e).__name__ + ': ' + lines[0].replace('Invalid Input Error: ', '')[:150] + (' | ' + why if why else '')


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='out')
    out = pathlib.Path(ap.parse_args(argv).out)
    ex = out / 'extract'
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")
    raw = (ex / 'orders.dat').read_bytes()
    text = raw.decode('latin-1')
    print('file: orders.dat | %d bytes | %d physical lines | %d bytes above 127 | the first bytes: %r' % (len(raw), len(text.splitlines()), sum(b > 127 for b in raw), raw[:46]))
    for name in ('customers.dat', 'orders.dat'):
        path = str(ex / name).replace("'", "''")
        rows = len(list(csv.reader(io.StringIO((ex / name).read_bytes().decode('latin-1'), newline=''), delimiter='|'))) - 1
        try:
            con.execute("SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true)" % path).fetchone()
            said = 'no error'
        except Exception as e:                                          # noqa: BLE001
            said = first_line(e)
        print('trap: read_csv with the defaults | %s | %s' % (name, said))
        on_file = con.execute("SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true, ignore_errors=true)" % path).fetchone()[0]
        con.execute("CREATE OR REPLACE TABLE quiet AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, ignore_errors=true)" % path)
        quiet = con.execute('SELECT count(*) FROM quiet').fetchone()[0]
        print('trap: read_csv with ignore_errors | %s | %d rows in the file | count(*) on the file says %d | the table made from it has %d | %d rows are gone and nothing said so' % (name, rows, on_file, quiet, rows - quiet))
        right = con.execute("SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true, encoding='latin-1')" % path).fetchone()[0]
        print('trap: read_csv with encoding latin-1 | %s | %d rows' % (name, right))
    lines = text.splitlines()
    print('trap: split on the pipe | %d of %d lines have a number of fields other than 9 | the rows with a quoted pipe or line break are the ones that break' % (sum(1 for l in lines[1:] if len(l.split('|')) != 9), len(lines) - 1))
    # the files as text, for the traps of values
    for name in ('orders', 'customers'):
        con.execute("CREATE TABLE land_%s AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, nullstr='\\N', encoding='latin-1')" % (name, str(ex / (name + '.dat'))))
    n = con.execute('SELECT count(*) FROM land_orders').fetchone()[0]
    low = con.execute("SELECT count(*) FROM land_orders WHERE TRY_CAST(left(ORD_TS, 2) AS INTEGER) <= 12").fetchone()[0]
    swapped = con.execute("SELECT count(*) FROM land_orders WHERE TRY_CAST(left(ORD_TS, 2) AS INTEGER) <= 12 AND left(ORD_TS, 2) <> substr(ORD_TS, 4, 2)").fetchone()[0]
    print('trap: day and month | %d of %d order times have a day of 12 or less | %d of them read as another date when the month comes first' % (low, n, swapped))
    try:
        con.execute("SELECT strptime(ORD_TS, '%m.%d.%Y %H:%M:%S') FROM land_orders").fetchall()
        said = 'no error'
    except Exception as e:                                              # noqa: BLE001
        said = first_line(e)
    print('trap: strptime with the month first | %s' % said)
    r = con.execute("SELECT ORD_TS, strftime(strptime(ORD_TS, '%m.%d.%Y %H:%M:%S'), '%Y-%m-%d') FROM land_orders WHERE ORD_TS LIKE '04.03.%' OR (TRY_CAST(left(ORD_TS, 2) AS INTEGER) <= 12 AND left(ORD_TS, 2) <> substr(ORD_TS, 4, 2)) ORDER BY ORD_NO LIMIT 1").fetchone()
    print('trap: strptime with the month first | %s reads as %s, with no error' % r)
    nulls = con.execute("SELECT count(*) FROM land_orders WHERE try_strptime(ORD_TS, '%m.%d.%Y %H:%M:%S') IS NULL").fetchone()[0]
    print('trap: try_strptime with the month first | %d of %d are NULL, the rest are read as a date, and %d of those are the wrong date' % (nulls, n, swapped))
    sent = con.execute("SELECT count(*) FROM land_customers WHERE CREATED = '00.00.0000'").fetchone()[0]
    try:
        con.execute("SELECT strptime(CREATED, '%d.%m.%Y') FROM land_customers").fetchall()
        said = 'no error'
    except Exception as e:                                              # noqa: BLE001
        said = first_line(e)
    print('trap: a date that means nothing | %d customers have CREATED = 00.00.0000 | strptime says: %s' % (sent, said))
    sep = con.execute("SELECT count(*) FROM land_orders WHERE TOTAL LIKE '%.%'").fetchone()[0]
    ex1 = con.execute("SELECT TOTAL FROM land_orders WHERE TOTAL LIKE '%.%' ORDER BY ORD_NO LIMIT 1").fetchone()[0]
    nul = con.execute("SELECT count(*) FROM land_orders WHERE TRY_CAST(replace(TOTAL, ',', '.') AS DECIMAL(10,2)) IS NULL").fetchone()[0]
    wrong = con.execute("SELECT count(*) FROM land_orders WHERE TRY_CAST(replace(TOTAL, ',', '') AS DECIMAL(10,2)) <> TRY_CAST(replace(replace(TOTAL, '.', ''), ',', '.') AS DECIMAL(10,2))").fetchone()[0]
    a, b = con.execute("SELECT TRY_CAST(replace('%s', ',', '') AS DECIMAL(10,2)), TRY_CAST(replace('12,50', ',', '') AS DECIMAL(10,2))" % ex1).fetchone()
    print('trap: the decimal comma | %d of %d totals have a thousands separator, for example %s | replace the comma by a dot: %d are NULL | remove the comma: %d are wrong, %s reads as %s and 12,50 reads as %s' % (sep, n, ex1, nul, wrong, ex1, a, b))
    pad = con.execute("SELECT count(*) FROM land_orders WHERE STORE = 'WEB'").fetchone()[0]
    trimmed = con.execute("SELECT count(*) FROM land_orders WHERE trim(STORE) = 'WEB'").fetchone()[0]
    print("trap: padding | STORE = 'WEB' finds %d orders | trim(STORE) = 'WEB' finds %d" % (pad, trimmed))
    on_text = con.execute('SELECT count(*) FROM land_orders o JOIN land_customers c ON o.CUST_NO = c.CUST_NO').fetchone()[0]
    on_num = con.execute('SELECT count(*) FROM land_orders o JOIN land_customers c ON TRY_CAST(o.CUST_NO AS INTEGER) = TRY_CAST(c.CUST_NO AS INTEGER)').fetchone()[0]
    print('trap: a key written two ways | joining the customer numbers as text finds %d orders, as numbers %d (of %d rows)' % (on_text, on_num, n))
    blank = con.execute("SELECT count(*) FROM land_customers WHERE trim(EMAIL) = ''").fetchone()[0]
    na = con.execute("SELECT count(*) FROM land_customers WHERE EMAIL = 'N/A'").fetchone()[0]
    con.execute("CREATE TABLE default_customers AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, encoding='latin-1')" % str(ex / 'customers.dat'))
    print("trap: empty is not NULL | %d customers have an empty email and %d have the text N/A | read_csv turns an empty field into NULL, so count(EMAIL) says %d customers have an email, and %d do" % (blank, na, con.execute('SELECT count(EMAIL) FROM default_customers').fetchone()[0], 300 - blank - na))
    # the hour that happened twice
    t = '2025-10-26 02:30:00'
    f0 = dt.datetime(2025, 10, 26, 2, 30, tzinfo=BERLIN, fold=0).astimezone(UTC)
    f1 = dt.datetime(2025, 10, 26, 2, 30, tzinfo=BERLIN, fold=1).astimezone(UTC)
    duck = con.execute("SELECT strftime((TIMESTAMP '%s' AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC', '%%H:%%M:%%S')" % t).fetchone()[0]
    print('trap: two libraries and one hour | %s in Berlin happened twice | Python with fold=0 says %s UTC, with fold=1 says %s UTC | DuckDB says %s UTC' % (t, f0.strftime('%H:%M:%S'), f1.strftime('%H:%M:%S'), duck))
    truth = json.loads((out / 'truth.json').read_text())
    rows = con.execute("""SELECT TRY_CAST(ORD_NO AS INTEGER), ORD_TS,
        strftime((try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC', '%Y-%m-%d %H:%M:%S')
        FROM land_orders WHERE try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') >= TIMESTAMP '2025-10-26 02:00:00' AND try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S') < TIMESTAMP '2025-10-26 03:00:00' ORDER BY 1""").fetchall()
    late = early = 0
    for no, local, d in rows:
        loc = dt.datetime.strptime(local, '%d.%m.%Y %H:%M:%S')
        p0 = loc.replace(tzinfo=BERLIN, fold=0).astimezone(UTC).strftime('%Y-%m-%d %H:%M:%S')
        true = truth['instants'][str(no)]
        late += d != true
        early += p0 != true
        print('hour: %d | local %s | DuckDB %s | Python fold=0 %s | BrewDesk really wrote it at %s UTC' % (no, local[11:], d[11:], p0[11:], true[11:]))
    print('trap: the hour in the extract | %d orders have a time in it | DuckDB alone gets %d of them one hour wrong | Python with fold=0 alone gets %d wrong | nothing in the text says which run an order belongs to' % (len(rows), late, early))
    return 0


if __name__ == '__main__':
    sys.exit(main())
