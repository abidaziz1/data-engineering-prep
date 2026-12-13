"""Mission 5: privacy and access. Find the personal data in the Brewline tables, replace an email with a token that still joins, see why a plain hash is not safe, measure k-anonymity and raise it,
erase one customer from every table and prove it, and keep a view that masks what an analyst should not read. The key in this file is for the lesson only. Nothing is timed."""
import hashlib
import hmac
import re

from brewfeed import build

con = build()
one = lambda q: con.execute(q).fetchone()[0]
KEY = b'lesson-only-key-do-not-use'                       # in production the key lives in a secret store, never in code

# ---- the tables that hold people ---------------------------------------------------------------------------------------------------------------------
PREFIX = ['021', '606', '981', '752', '972']
con.execute('CREATE TABLE customers_pii (customer_id INTEGER, name VARCHAR, email VARCHAR, phone VARCHAR, postcode VARCHAR, birth_year INTEGER)')
con.executemany('INSERT INTO customers_pii VALUES (?, ?, ?, ?, ?, ?)', [
    (n, 'Customer %d' % n, 'customer%d@mail.example' % n, '+1-555-%04d' % (100 + n), PREFIX[n % 5] + '%02d' % (10 + (n // 5 % 8) * 3), 1960 + (n * 17) % 46) for n in range(1, 201)])
con.execute('CREATE TABLE support_notes (ticket_id INTEGER, customer_id INTEGER, created_on DATE, note VARCHAR)')
notes = []
for t in range(1, 61):
    c = 1 + (t * 7) % 40                                 # the first 40 customers wrote to support
    if t % 9 == 0:                                       # now and then a customer types a phone number or an email into the text
        body = 'Call back on +1-555-%04d after 5 pm' % (100 + c) if t % 18 == 0 else 'Send the receipt to customer%d@mail.example' % c
    else:
        body = 'Asked when the refund of order %d arrives' % (t * 11) if t % 2 else 'Wants to pick up in another store'
    notes.append((t, c, '2025-%02d-%02d' % (1 + t % 12, 1 + t % 27), body))
notes.append((61, 18, '2026-03-02', 'Please link this account to customer17@mail.example, my sister'))
con.executemany("INSERT INTO support_notes VALUES (?, ?, CAST(? AS DATE), ?)", notes)

# ---- find the personal data: by the name of a column, and by what is in it ---------------------------------------------------------------------------------------
BY_NAME = [('email', r'email|e_mail'), ('phone', r'phone|mobile'), ('name', r'(^|_)name$'), ('postcode', r'post|zip'), ('birth year', r'birth|dob')]
BY_VALUE = [('email', r'[^@\s]+@[^@\s]+\.[a-z]+'), ('phone', r'\+?\d[\d -]{7,}\d'), ('postcode', r'^\d{5}$')]
for table in ('raw_orders', 'customers_pii', 'support_notes'):
    for col, typ in [(r[0], r[1]) for r in con.execute('DESCRIBE %s' % table).fetchall()]:
        name_hit = next((c for c, rx in BY_NAME if re.search(rx, col)), None)
        values = [r[0] for r in con.execute('SELECT %s FROM %s WHERE %s IS NOT NULL' % (col, table, col)).fetchall()] if typ == 'VARCHAR' else []
        counts = {c: sum(1 for v in values if re.search(rx, v)) for c, rx in BY_VALUE}
        seen = ', '.join('%s %d' % (c, n) for c, n in counts.items() if n)
        if name_hit or seen:
            print('pii: %s.%s | by its name: %s | by its values: %s | of %s' % (table, col, name_hit or 'nothing', seen or 'nothing', '%d values' % len(values) if values else 'a number column, not scanned'))

# ---- a token that still joins ---------------------------------------------------------------------------------------------------------------------------------
token = lambda v: hmac.new(KEY, v.lower().encode(), 'sha256').hexdigest()[:16]
con.execute('CREATE TABLE tokens (email VARCHAR, token VARCHAR)')
con.executemany('INSERT INTO tokens VALUES (?, ?)', [(e, token(e)) for (e,) in con.execute('SELECT email FROM raw_orders WHERE email IS NOT NULL UNION SELECT email FROM customers_pii').fetchall()])
con.execute('CREATE VIEW orders_t AS SELECT o.order_id, t.token AS email_token FROM raw_orders o JOIN tokens t USING (email)')
con.execute('CREATE VIEW customers_t AS SELECT c.customer_id, t.token AS email_token FROM customers_pii c JOIN tokens t USING (email)')
raw_join = one('SELECT count(*) FROM raw_orders o JOIN customers_pii c ON o.email = c.email')
tok_join = one('SELECT count(*) FROM orders_t o JOIN customers_t c ON o.email_token = c.email_token')
print('token: %s becomes %s' % ('customer17@mail.example', token('customer17@mail.example')))
print('token: orders joined to customers on the email %d rows, on the token %d rows' % (raw_join, tok_join))
print('token: the same email with another key gives %s, so two environments with two keys cannot be joined' % hmac.new(b'another-key', b'customer17@mail.example', 'sha256').hexdigest()[:16])
# somebody who knows the pattern of the emails tries them all
guesses = {hashlib.sha256(('customer%d@mail.example' % n).encode()).hexdigest(): 'customer%d@mail.example' % n for n in range(1, 1001)}
plain = [hashlib.sha256(e.encode()).hexdigest() for (e,) in con.execute('SELECT email FROM customers_pii').fetchall()]
tokens = [token(e) for (e,) in con.execute('SELECT email FROM customers_pii').fetchall()]
print('attack: 1,000 guessed emails against %d plain SHA-256 hashes: %d found' % (len(plain), sum(1 for h in plain if h in guesses)))
print('attack: the same guesses against %d keyed tokens: %d found' % (len(tokens), sum(1 for t in tokens if any(t == g[:16] for g in guesses))))

# ---- k-anonymity: how many people share the same quasi-identifiers -------------------------------------------------------------------------------------------
LEVELS = [('postcode and year of birth', 'postcode, birth_year'), ('3 digits of the postcode and the decade', "left(postcode, 3), birth_year // 10"),
          ('3 digits of the postcode and 20 years', "left(postcode, 3), birth_year // 20"), ('3 digits of the postcode only', 'left(postcode, 3)')]
K = 8                                                   # the rule of this team: nobody may sit in a group of fewer than 8 people
for label, grp in LEVELS:
    sizes = [r[0] for r in con.execute('SELECT count(*) FROM customers_pii GROUP BY %s' % grp).fetchall()]
    print('k: %s | groups %d | smallest group (k) %d | largest group %d | people in a group of fewer than %d: %d' % (label, len(sizes), min(sizes), max(sizes), K, sum(s for s in sizes if s < K)))
grp = LEVELS[1][1]
kept = one('SELECT count(*) FROM customers_pii WHERE (%s) IN (SELECT (%s) FROM customers_pii GROUP BY %s HAVING count(*) >= %d)' % (grp, grp, grp, K))
removed = one('SELECT count(*) FROM (SELECT count(*) FROM customers_pii GROUP BY %s HAVING count(*) < %d)' % (grp, K))
print('k: 3 digits and the decade, with the groups of fewer than %d people removed: %d groups removed, %d people left of 200' % (K, removed, kept))

# ---- erase one customer from every table, and prove it ------------------------------------------------------------------------------------------------------------
con.execute('CREATE TABLE customer_ltv AS SELECT customer_id, count(*) AS orders, sum(amount_cents) AS lifetime_cents FROM raw_orders WHERE customer_id IS NOT NULL GROUP BY customer_id')


def find(cid):
    """Every place that still holds customer cid, by the id and by the words (email and phone) in the text columns."""
    email, phone = 'customer%d@mail.example' % cid, '+1-555-%04d' % (100 + cid)
    hits = {}
    for table, where in (('customers_pii', "customer_id = %d OR email = '%s' OR phone = '%s'" % (cid, email, phone)), ('raw_orders', "customer_id = %d OR email = '%s'" % (cid, email)),
                         ('support_notes', "customer_id = %d OR note LIKE '%%%s%%' OR note LIKE '%%%s%%'" % (cid, email, phone)), ('customer_ltv', 'customer_id = %d' % cid)):
        n = one('SELECT count(*) FROM %s WHERE %s' % (table, where))
        if n:
            hits[table] = n
    return hits


print('erase: customer 17 before | %s' % ', '.join('%s %d' % kv for kv in find(17).items()))
n1 = con.execute('DELETE FROM customers_pii WHERE customer_id = 17').fetchone()[0]
n2 = con.execute('UPDATE raw_orders SET customer_id = NULL, email = NULL WHERE customer_id = 17').fetchone()[0]
n3 = con.execute('DELETE FROM support_notes WHERE customer_id = 17').fetchone()[0]
print('erase: deleted %d row of customers_pii, made %d orders anonymous (finance keeps the amounts), deleted %d row of support_notes' % (n1, n2, n3))
print('erase: customer 17 after the deletes | %s' % ', '.join('%s %d' % kv for kv in find(17).items()))
con.execute('DELETE FROM customer_ltv WHERE customer_id = 17')
con.execute("UPDATE support_notes SET note = replace(note, 'customer17@mail.example', '[removed]') WHERE note LIKE '%customer17@mail.example%'")
print('erase: customer 17 after the rebuild of customer_ltv and the scrub of the free text | %s' % (', '.join('%s %d' % kv for kv in find(17).items()) or 'nothing found'))
# retention: delete what is older than the rule says
print('retention: support_notes keep 365 days | before %d rows | deleted %d | after %d' % (one('SELECT count(*) FROM support_notes'),
      con.execute("DELETE FROM support_notes WHERE created_on < DATE '2026-04-01' - INTERVAL 365 DAY").fetchone()[0], one('SELECT count(*) FROM support_notes')))

# ---- mask for the analyst, show the steward everything -------------------------------------------------------------------------------------------------------------
con.execute("CREATE VIEW v_orders_analyst AS SELECT order_id, store_id, amount_cents, regexp_replace(email, '^(.)[^@]*(@.*)$', '\\1***\\2') AS email FROM raw_orders")
con.execute('CREATE VIEW v_orders_steward AS SELECT order_id, store_id, amount_cents, email FROM raw_orders')
for who in ('analyst', 'steward'):
    for r in con.execute("SELECT order_id, email FROM v_orders_%s WHERE order_id IN (1, 2, 4) ORDER BY order_id" % who).fetchall():
        print('view: %s sees order %d email %s' % (who, r[0], r[1]))
