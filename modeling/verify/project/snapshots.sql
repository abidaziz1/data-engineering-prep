-- name: stock_moves
CREATE TABLE stock_moves AS
SELECT s AS store_id, k AS sku, CAST(DATE '2026-01-01' + CAST(d AS INTEGER) AS DATE) AS move_date,
       CASE WHEN d % 10 = 0 THEN 30 ELSE -((s + ix + d) % 4) END AS delta
FROM (VALUES (1), (2), (3)) a(s)
CROSS JOIN (VALUES ('BEA', 0), ('MUG', 1), ('CAR', 2)) b(k, ix)
CROSS JOIN range(0, 30) c(d);

-- name: fact_inventory_daily
CREATE TABLE fact_inventory_daily AS
SELECT move_date AS snapshot_date, store_id, sku,
       40 + sum(delta) OVER (PARTITION BY store_id, sku ORDER BY move_date) AS on_hand
FROM stock_moves;

-- name: order_events
CREATE TABLE order_events AS
SELECT order_id, 'placed' AS event, placed_at AS event_ts FROM orders WHERE channel = 'web'
UNION ALL SELECT order_id, 'paid', placed_at + to_minutes(5 + order_id % 20)
          FROM orders WHERE channel = 'web'
UNION ALL SELECT order_id, 'shipped', placed_at + to_days(1 + order_id % 3)
          FROM orders WHERE channel = 'web' AND order_id % 10 <> 0
UNION ALL SELECT order_id, 'delivered', placed_at + to_days(3 + order_id % 5)
          FROM orders WHERE channel = 'web' AND order_id % 10 <> 0 AND order_id % 13 <> 0;

-- name: lifecycle_load_1
CREATE TABLE fact_order_lifecycle AS
SELECT order_id,
       min(event_ts) FILTER (WHERE event = 'placed') AS placed_at,
       min(event_ts) FILTER (WHERE event = 'paid') AS paid_at,
       min(event_ts) FILTER (WHERE event = 'shipped') AS shipped_at,
       min(event_ts) FILTER (WHERE event = 'delivered') AS delivered_at
FROM order_events WHERE event_ts < TIMESTAMP '2026-02-15' GROUP BY order_id;

-- name: lifecycle_load_2
MERGE INTO fact_order_lifecycle t
USING (SELECT order_id,
              min(event_ts) FILTER (WHERE event = 'placed') AS placed_at,
              min(event_ts) FILTER (WHERE event = 'paid') AS paid_at,
              min(event_ts) FILTER (WHERE event = 'shipped') AS shipped_at,
              min(event_ts) FILTER (WHERE event = 'delivered') AS delivered_at
       FROM order_events
       WHERE event_ts >= TIMESTAMP '2026-02-15' AND event_ts < TIMESTAMP '2026-03-15'
       GROUP BY order_id) s
ON t.order_id = s.order_id
WHEN MATCHED THEN UPDATE SET
  paid_at = coalesce(t.paid_at, s.paid_at),
  shipped_at = coalesce(t.shipped_at, s.shipped_at),
  delivered_at = coalesce(t.delivered_at, s.delivered_at)
WHEN NOT MATCHED THEN INSERT (order_id, placed_at, paid_at, shipped_at, delivered_at)
  VALUES (s.order_id, s.placed_at, s.paid_at, s.shipped_at, s.delivered_at);

-- name: lifecycle_load_2_insert
INSERT INTO fact_order_lifecycle_insert
SELECT order_id,
       min(event_ts) FILTER (WHERE event = 'placed') AS placed_at,
       min(event_ts) FILTER (WHERE event = 'paid') AS paid_at,
       min(event_ts) FILTER (WHERE event = 'shipped') AS shipped_at,
       min(event_ts) FILTER (WHERE event = 'delivered') AS delivered_at
FROM order_events
WHERE event_ts >= TIMESTAMP '2026-02-15' AND event_ts < TIMESTAMP '2026-03-15'
GROUP BY order_id;
