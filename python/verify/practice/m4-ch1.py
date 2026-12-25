# ---- tests
order = {
    'order_id': 'O-1',
    'customer': {'id': 'C-7', 'tier': 'gold'},
    'lines': [{'sku': 'LATTE', 'qty': 2}, {'sku': 'MUFFIN', 'qty': 1}],
    'note': None,
}
case('the order of this page', 'list(flatten(order))', lambda: listed(you.flatten(order)),
     [('order_id', 'O-1'), ('customer.id', 'C-7'), ('customer.tier', 'gold'), ('lines.0.sku', 'LATTE'), ('lines.0.qty', 2), ('lines.1.sku', 'MUFFIN'), ('lines.1.qty', 1), ('note', None)], page=True,
     why='A list adds the number of the item to the path, as in `lines.0.sku`. An empty note is a value too, so it stays.')
tags = {'order_id': 'O-2', 'tags': ['new', 'web'], 'paid': False, 'tip': 0}
case('a list of plain texts, a False and a 0', 'list(flatten(tags))', lambda: listed(you.flatten(tags)), [('order_id', 'O-2'), ('tags.0', 'new'), ('tags.1', 'web'), ('paid', False), ('tip', 0)],
     why='The items of a list can be dicts or plain values. `False` and `0` are values, so keep them.', data={'tags': tags})
deep = {'a': {'b': {'c': {'d': [[1, 2], [3]]}}}}
case('five levels deep, with a list in a list', 'list(flatten(deep))', lambda: listed(you.flatten(deep)), [('a.b.c.d.0.0', 1), ('a.b.c.d.0.1', 2), ('a.b.c.d.1.0', 3)],
     why='Let the function call itself for each child. Then the depth does not matter.', data={'deep': deep})


class Watched(dict):
    """A dict that counts how many of its keys were read."""
    read = 0

    def _count(self, items):
        for x in items:
            Watched.read += 1
            yield x

    def items(self):
        return self._count(super().items())

    def values(self):
        return self._count(super().values())

    def keys(self):
        return self._count(super().keys())

    def __iter__(self):
        return self._count(super().__iter__())


def first():
    Watched.read = 0
    pair = next(iter(you.flatten(Watched((f'k{n}', n) for n in range(1000)))))
    return pair, 'read at most 2 of the 1000 keys' if Watched.read <= 2 else f'read {Watched.read} of the 1000 keys'


case('the first pair of a dict with 1000 keys', 'next(iter(flatten(big)))', first, (('k0', 0), 'read at most 2 of the 1000 keys'),
     why='The task asks for a generator. It gives the first pair before it reads the rest. A list of everything needs the memory for everything.')
# ---- right: Call flatten again for each child, with yield from
# ---- wrong: Join the keys, and skip the number of a list item
def flatten(obj, prefix=""):
    if isinstance(obj, dict):
        for key, value in obj.items():
            yield from flatten(value, f"{prefix}{key}.")
    elif isinstance(obj, list):
        for value in obj:
            yield from flatten(value, prefix)
    else:
        yield prefix.rstrip("."), obj
# ---- wrong: Go through the keys, and expect a dict in every list
def flatten(obj, prefix=""):
    for key, value in obj.items():
        if isinstance(value, dict):
            yield from flatten(value, f"{prefix}{key}.")
        elif isinstance(value, list):
            for i, item in enumerate(value):
                yield from flatten(item, f"{prefix}{key}.{i}.")
        else:
            yield f"{prefix}{key}", value
# ---- mutant: makes a list first
        for key, value in obj.items():
# =>
        for key, value in list(obj.items()):
