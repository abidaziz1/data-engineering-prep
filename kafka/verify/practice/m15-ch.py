# ---- tests
import json


class Message:
    def __init__(self, partition, offset, value):
        self._partition, self._offset, self._value = partition, offset, value

    def partition(self):
        return self._partition

    def offset(self):
        return self._offset

    def value(self):
        return self._value

    def __repr__(self):
        return 'Message(partition %d, offset %d)' % (self._partition, self._offset)


def order(n, cents=None, partition=0, offset=None):
    return Message(partition, n if offset is None else offset, json.dumps({'order_id': n, 'total_cents': 100 + n if cents is None else cents}).encode())


FIRST = [order(0), order(1), order(2), Message(0, 3, b'not json'), order(4), order(5), order(6)]
AGAIN = [order(n) for n in range(4, 10)]
AFTER_FIRST = {0: 100, 1: 101, 2: 102, 4: 104, 5: 105, 6: 106}


def told(bad):
    return [(m.partition(), m.offset()) if isinstance(m, Message) else m for m in bad]


def feed(*batches):
    state, applied, aside = {}, {}, []
    for batch in batches:
        aside.append(told(you.apply(list(batch), state, applied)))
    return {'state': state, 'applied': applied, 'set aside': aside}


def expect(state, applied, aside):
    return {'state': state, 'applied': applied, 'set aside': aside}


def ask(label, call, run, want, why, page=False, data=None):
    case(label, call, run, want, why=why, page=page, data=data)


RUN_ONCE = {'first batch': [('offset', m.offset(), m.value()) for m in FIRST]}
ask('the first run', 'apply(first_batch, state, applied)', lambda: feed(FIRST), expect(AFTER_FIRST, {0: 6}, [[(0, 3)]]),
    'The message at offset 3 is not JSON. Set it aside and go on with the rest.', page=True)
ask('then the batch after the restart', 'apply(first_batch, ...), then apply(second_batch, state, applied)', lambda: feed(FIRST, AGAIN),
    expect({**AFTER_FIRST, 7: 107, 8: 108, 9: 109}, {0: 9}, [[(0, 3)], []]),
    'The second batch reads offsets 4, 5 and 6 again. Skip what `applied` already covers.', page=True)
ask('the same batch twice', 'apply(first_batch, ...), then apply(first_batch, ...) again', lambda: feed(FIRST, FIRST), expect(AFTER_FIRST, {0: 6}, [[(0, 3)], []]),
    'Reading a message twice must change nothing, the bad one included.')
ask('two partitions', 'apply([partition 0, partition 1, ...], state, applied)',
    lambda: feed([order(1, partition=0, offset=0), order(2, partition=1, offset=0), order(3, partition=1, offset=1), order(4, partition=0, offset=1)]),
    expect({1: 101, 2: 102, 3: 103, 4: 104}, {0: 1, 1: 1}, [[]]),
    'Offsets count separately in each partition. Keep one position for each.')
ask('one order sent twice by the producer', 'apply([order 7 at offset 0, order 7 at offset 1, order 8], state, applied)',
    lambda: feed([order(7, offset=0), order(7, offset=1), order(8, offset=2)]), expect({7: 107, 8: 108}, {0: 2}, [[]]),
    'A producer retry puts one order at two offsets. Write by key, so the second write changes nothing.')
ask('values that are not orders', 'apply([no order id, a list, no value, one order], state, applied)',
    lambda: feed([Message(0, 0, b'{"total_cents": 5}'), Message(0, 1, b'[1, 2]'), Message(0, 2, None), order(3, offset=3)]),
    expect({3: 103}, {0: 3}, [[(0, 0), (0, 1), (0, 2)]]),
    'Not JSON is one case. JSON without an order id, a list and an empty value are others.')
# ---- right: Skip what was applied, write by key and set bad messages aside
# ---- wrong: Add each total to the order
import json


def apply(batch, state, applied):
    bad = []
    for m in batch:
        try:
            order = json.loads(m.value())
            order_id, cents = order['order_id'], order['total_cents']
        except (ValueError, KeyError, TypeError):
            bad.append(m)
        else:
            state[order_id] = state.get(order_id, 0) + cents
        applied[m.partition()] = m.offset()
    return bad
# ---- wrong: Keep one position for all partitions
import json


def apply(batch, state, applied):
    bad = []
    for m in batch:
        if m.offset() <= applied.get(0, -1):
            continue
        try:
            order = json.loads(m.value())
            order_id, cents = order['order_id'], order['total_cents']
        except (ValueError, KeyError, TypeError):
            bad.append(m)
        else:
            state[order_id] = cents
        applied[0] = m.offset()
    return bad
# ---- mutant: forgets the bad messages
bad.append(m)                               # set it aside, and go on with the rest
# =>
pass
# ---- mutant: catches the JSON error only
except (ValueError, KeyError, TypeError):
# =>
except ValueError:
