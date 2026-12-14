import duckdb

import shop_api


def run(day, warehouse):
    con = duckdb.connect(warehouse, read_only=True)
    shop = shop_api.orders_on(day)
    # your checks here: print one line for each, and return True only if all six pass
    return True
