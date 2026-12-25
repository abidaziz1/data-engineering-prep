# ---- says
`http` is a small stand-in for `requests`. Its answers have `status_code`, `headers`, `json()` and `raise_for_status()`, and nothing goes over the network.
# ---- tests
class HTTPError(Exception):
    pass


class Answer:
    def __init__(self, status, body, headers=None):
        self.status_code, self.body, self.headers, self.ok = status, body, headers or {}, status < 400

    def json(self):
        return self.body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise HTTPError(f'{self.status_code} for this url')


class Api:
    """23 orders behind a cursor. It writes down every request."""

    def __init__(self, busy=(), late=0, short=False, orders=23):
        self.orders, self.asked = [f'O-{n}' for n in range(100, 100 + orders)], []
        self.busy, self.late, self.short = dict(busy), late, short

    def get(self, url, params=None, **other):
        params = dict(params or {})
        self.asked.append(params)
        if len(self.asked) > 60:
            raise RuntimeError('60 requests and no end')
        if len(self.asked) in self.busy:
            return Answer(429, {'error': 'slow down'}, {'Retry-After': self.busy[len(self.asked)]})
        if not url.endswith('/orders'):
            return Answer(404, {'error': 'no such page'})
        if len(self.asked) == 2 and self.late:
            self.orders += [f'O-{n}' for n in range(200, 200 + self.late)]
        after = params.get('after')
        start = self.orders.index(after) + 1 if after else 0
        size = int(params.get('limit', 5))
        if self.short and start == 0:
            size -= 2                                             # the server may send less than you asked for
        page = self.orders[start:start + size]
        more = start + size < len(self.orders)
        return Answer(200, {'items': [{'id': i} for i in page], 'next_cursor': page[-1] if more else None})


def read(api, url='https://api.brewline.example/orders', **more):
    waits = []
    rows = you.fetch_all(api, url, sleep=waits.append, **more)
    ids = [r['id'] for r in rows] if isinstance(rows, list) else rows
    if not isinstance(ids, list):
        return ids
    return {'orders': len(ids), 'different': len(set(ids)), 'last': ids[-1] if ids else None, 'requests': len(api.asked), 'waits': waits}


case('a quiet API with 23 orders', "fetch_all(http, url)", lambda: read(Api()), {'orders': 23, 'different': 23, 'last': 'O-122', 'requests': 5, 'waits': []}, page=True,
     why='Five pages of up to 5 orders. Send the `next_cursor` of one answer as `after` in the next request.')
case('3 orders arrive while you read', "fetch_all(http, url)", lambda: read(Api(late=3)), {'orders': 26, 'different': 26, 'last': 'O-202', 'requests': 6, 'waits': []}, page=True,
     why='A cursor stands behind the last order that you read, so new orders at the end do not move it.')
case('the server says 429 once', "fetch_all(http, url, sleep=waits.append)", lambda: read(Api(busy={3: '2'})), {'orders': 23, 'different': 23, 'last': 'O-122', 'requests': 6, 'waits': [2.0]}, page=True,
     why='Wait for the seconds in the header `Retry-After`, a text that holds a number, and ask for the same page again. The test hands in its own `sleep`, so nobody waits.')
case('a 404', "fetch_all(http, 'https://api.brewline.example/order')", lambda: raised(lambda: read(Api(), 'https://api.brewline.example/order')), Raises('HTTPError'), page=True,
     why='Call `raise_for_status()` before you read the body. The body of an error is not a page of orders.')
case('a page with less than you asked for', "fetch_all(http, url)", lambda: read(Api(short=True)), {'orders': 23, 'different': 23, 'last': 'O-122', 'requests': 5, 'waits': []},
     why='The first page has 3 orders in place of 5, and it still has a `next_cursor`. Only `None` means the end.')
case('two 429 with different waits, and the default of the header', "fetch_all(http, url, limit=10, sleep=waits.append)", lambda: read(Api(busy={1: '0.5', 3: '7'}), limit=10), {'orders': 23, 'different': 23, 'last': 'O-122', 'requests': 5, 'waits': [0.5, 7.0]},
     why='The server decides how long to wait. A fixed number of seconds is too short on one day and too long on another.')


def with_store():
    api = Api(orders=7)
    read(api, store='SG-01')
    return [(p.get('store'), p.get('limit'), p.get('after')) for p in api.asked]


case('a filter goes with every request', "fetch_all(http, url, store='SG-01')", with_store, [('SG-01', 5, None), ('SG-01', 5, 'O-104')],
     why='`**params` holds the filters. Send them with every page, or the second page has the orders of all stores.')
# ---- right: Follow next_cursor until it is None
# ---- wrong: Read the body first, and look at the status never
import time


def fetch_all(http, url, limit=5, sleep=time.sleep, **params):
    items, after = [], None
    while True:
        query = dict(params, limit=limit)
        if after:
            query["after"] = after
        r = http.get(url, params=query, timeout=5)
        if r.status_code == 429:
            sleep(float(r.headers.get("Retry-After", 1)))
            continue
        data = r.json()
        items += data["items"]
        after = data["next_cursor"]
        if after is None:
            return items
# ---- wrong: Stop at the first page that is not full
import time


def fetch_all(http, url, limit=5, sleep=time.sleep, **params):
    items, after = [], None
    while True:
        query = dict(params, limit=limit)
        if after:
            query["after"] = after
        r = http.get(url, params=query, timeout=5)
        if r.status_code == 429:
            sleep(float(r.headers.get("Retry-After", 1)))
            continue
        r.raise_for_status()
        data = r.json()
        items += data["items"]
        after = data["next_cursor"]
        if len(data["items"]) < limit:
            return items
# ---- mutant: forgets the last page
        items += data["items"]
        after = data["next_cursor"]
        if after is None:
            return items
# =>
        after = data["next_cursor"]
        if after is None:
            return items
        items += data["items"]
# ---- mutant: always waits one second
sleep(float(r.headers.get("Retry-After", 1)))
# =>
sleep(1.0)
# ---- mutant: sends the filter once
dict(params, limit=limit)
# =>
dict(params if after is None else {}, limit=limit)
