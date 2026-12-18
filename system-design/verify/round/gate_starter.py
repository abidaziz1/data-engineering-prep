def consume(log, db, broker):
    # log[offset] is (order_id, amount). len(log) is the number of messages.
    # db.execute(sql, params) runs one statement at once.
    #   sink(order_id, amount) is the table to fill. It has no key.
    #   progress(next_offset) is a table with one row: 0.
    # broker.committed is the offset that the broker remembers, 0 at first.
    # broker.commit(next_offset) changes it.
    raise NotImplementedError
