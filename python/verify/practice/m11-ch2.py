# ---- tests
contract = {'order_id': 'str', 'store': 'str', 'qty': 'int', 'total_cents': 'int'}
clean = [{'order_id': 'O-1', 'store': 'London', 'qty': '2', 'total_cents': '1250'}, {'order_id': 'O-2', 'store': 'Singapore', 'qty': '1', 'total_cents': '475'}]
case('the contract and a clean file', 'check_schema(contract, clean)', lambda: you.check_schema(contract, clean), [], page=True, why='Nothing is wrong, so the list is empty.', data={'contract': contract, 'clean': clean})
renamed = [{'order_id': 'O-1', 'store': 'London', 'qty': '2', 'total': '1250'}]
case('a column with a new name', 'check_schema(contract, renamed)', lambda: you.check_schema(contract, renamed), [('missing', 'total_cents'), ('new', 'total')], page=True,
     why='`total_cents` is missing and `total` is new. The code cannot know that it is one change.', data={'renamed': renamed})
changed = [{'order_id': 'O-1', 'store': 'London', 'qty': '2', 'total_cents': '12.50'}, {'order_id': 'O-2', 'store': 'London', 'qty': 'two', 'total_cents': '475'}]
case('values of another type', 'check_schema(contract, changed)', lambda: you.check_schema(contract, changed), [('type', 'qty', 'int', 'str'), ('type', 'total_cents', 'int', 'float')], page=True,
     why='One `two` makes the whole column a text column. Look at every row, and keep the widest kind.', data={'changed': changed})
extra = [dict(clean[0], coupon='SPRING')]
case('one more column', 'check_schema(contract, extra)', lambda: you.check_schema(contract, extra), [('new', 'coupon')], page=True, why='A column that the contract does not know is a finding too.', data={'extra': extra})
prices = {'sku': 'str', 'price': 'float'}
whole = [{'sku': 'LATTE', 'price': '5'}, {'sku': 'MUFFIN', 'price': '3'}]
case('whole numbers in a float column', "check_schema({'sku': 'str', 'price': 'float'}, whole)", lambda: you.check_schema(prices, whole), [],
     why='Today every price is a whole number. An `int` is fine where the contract says `float`.', data={'whole': whole})
gaps = [{'sku': 'LATTE', 'price': ''}, {'sku': 'MUFFIN'}, {'sku': 'TEA', 'price': '2.5', 'size': 'L'}]
case('empty values, and a column that only one row has', "check_schema({'sku': 'str', 'price': 'float'}, gaps)", lambda: you.check_schema(prices, gaps), [('new', 'size')],
     why='An empty value says nothing about the type, so leave it out. The columns of the file are the columns of all rows, and not only those of the first row.', data={'gaps': gaps})
# ---- right: The widest kind of every column, over all rows
# ---- wrong: Look at the first row
def kind(value):
    for name, cast in (("int", int), ("float", float)):
        try:
            cast(value)
            return name
        except ValueError:
            pass
    return "str"


def check_schema(contract, rows):
    first = rows[0]
    findings = [("missing", c) for c in contract if c not in first]
    findings += [("new", c) for c in first if c not in contract]
    for c in contract:
        if c in first and kind(first[c]) != contract[c]:
            findings.append(("type", c, contract[c], kind(first[c])))
    return sorted(findings)
# ---- wrong: Compare the widest kind with the contract, and nothing else
def kind(value):
    for name, cast in (("int", int), ("float", float)):
        try:
            cast(value)
            return name
        except ValueError:
            pass
    return "str"


def check_schema(contract, rows):
    order = {"int": 0, "float": 1, "str": 2}
    columns = {c for row in rows for c in row}
    findings = [("missing", c) for c in contract if c not in columns] + [("new", c) for c in columns if c not in contract]
    for c in contract:
        if c in columns:
            seen = max((kind(row[c]) for row in rows if row.get(c)), key=order.get, default="int")
            if seen != contract[c]:
                findings.append(("type", c, contract[c], seen))
    return sorted(findings)
# ---- mutant: reports the types that are right
            if seen != contract[c] and
# =>
            if seen == contract[c] and
# ---- mutant: forgets the missing columns
[("missing", c) for c in contract if c not in columns] + 
# =>

# ---- mutant: forgets the new columns
 + [("new", c) for c in columns if c not in contract]
# =>

