-- name: stores
CREATE TABLE stores AS
SELECT * FROM (VALUES
  (1, 'Boston',        'East',    'America/New_York'),    (2, 'Philadelphia',  'East',    'America/New_York'),
  (3, 'New York',      'East',    'America/New_York'),    (4, 'Washington',    'East',    'America/New_York'),
  (5, 'Chicago',       'Central', 'America/Chicago'),     (6, 'Minneapolis',   'Central', 'America/Chicago'),
  (7, 'Dallas',        'Central', 'America/Chicago'),     (8, 'Austin',        'Central', 'America/Chicago'),
  (9, 'Seattle',       'West',    'America/Los_Angeles'), (10, 'Portland',     'West',    'America/Los_Angeles'),
  (11, 'San Francisco','West',    'America/Los_Angeles'), (12, 'Los Angeles',  'West',    'America/Los_Angeles')
) t(store_id, city, region, tz);

-- name: products
CREATE TABLE products AS
SELECT * FROM (VALUES
  ('ESP', 'Espresso',    'Coffee', 300),  ('LAT', 'Latte',       'Coffee', 450),  ('CAP', 'Cappuccino',  'Coffee', 450),  ('MOC', 'Mocha',       'Coffee', 500),
  ('TEA', 'Black tea',   'Tea',    300),  ('CHA', 'Chai latte',  'Tea',    480),  ('CRO', 'Croissant',   'Food',   350),  ('MUF', 'Muffin',      'Food',   320),
  ('BAG', 'Bagel',       'Food',   280),  ('BEA', 'Beans 250 g', 'Retail', 1400), ('MUG', 'Mug',         'Retail', 1200), ('CAR', 'Gift card',   'Retail', 2000)
) t(sku, name, category, price_cents);

-- name: customer_tier_log
CREATE TABLE customer_tier_log AS
SELECT customer_id, tier, changed_on FROM (
  SELECT c AS customer_id, 'bronze' AS tier, DATE '2025-12-31' AS changed_on FROM range(1, 201) t(c)
  UNION ALL SELECT c, 'silver', DATE '2026-02-01' FROM range(1, 201) t(c) WHERE c % 5 = 0
  UNION ALL SELECT c, 'gold',   DATE '2026-03-01' FROM range(1, 201) t(c) WHERE c % 10 = 0
  UNION ALL SELECT c, 'silver', DATE '2026-03-20' FROM range(1, 201) t(c) WHERE c % 50 = 0
);

-- name: customers
CREATE TABLE customers AS
SELECT customer_id, 'Customer ' || customer_id AS name,
       (['Boston','Chicago','Seattle','Dallas','Portland'])[1 + customer_id % 5] AS city,
       arg_max(tier, changed_on) AS tier
FROM customer_tier_log GROUP BY customer_id;

-- name: orders
CREATE TABLE orders AS
WITH base AS (
  SELECT i AS order_id,
         CASE WHEN i % 20 = 0 THEN NULL ELSE 1 + (i * 13) % 200 END AS customer_id,
         1 + CASE WHEN i % 10 < 4 THEN i % 3 ELSE (i * 7) % 12 END AS store_id,
         CASE i % 3 WHEN 0 THEN 'app' WHEN 1 THEN 'store' ELSE 'web' END AS channel,
         TIMESTAMP '2026-01-01 00:00:00' + to_days((i * 37) % 90) + to_hours(6 + (i * 5 + i // 7) % 14) + to_minutes((i * 11) % 60) AS local_ts
  FROM range(1, 2001) t(i)
)
SELECT b.order_id, b.customer_id, b.store_id, b.channel,
       timezone('UTC', timezone(s.tz, b.local_ts)) AS placed_at
FROM base b JOIN stores s ON s.store_id = b.store_id
ORDER BY b.order_id;

-- name: order_lines
CREATE TABLE order_lines AS
SELECT o.order_id, l AS line_no, p.sku, 1 + (o.order_id + l) % 3 AS qty, p.price_cents AS unit_price_cents
FROM orders o
JOIN range(1, 5) t(l) ON l <= 1 + o.order_id % 4
JOIN (SELECT sku, price_cents, row_number() OVER (ORDER BY sku) - 1 AS ix FROM products) p ON p.ix = (o.order_id * 5 + l * 7 + o.order_id // 12) % 12;

-- name: order_totals
ALTER TABLE orders ADD COLUMN order_total_cents BIGINT;
UPDATE orders SET order_total_cents = (SELECT sum(qty * unit_price_cents) FROM order_lines l WHERE l.order_id = orders.order_id);
ALTER TABLE orders ADD COLUMN discount_cents BIGINT;
UPDATE orders SET discount_cents = CASE WHEN order_id % 7 = 0 THEN (order_total_cents + 5) // 10 ELSE 0 END;

-- name: returns
CREATE TABLE returns AS
SELECT row_number() OVER (ORDER BY l.order_id) AS return_id, l.order_id, l.line_no,
       CAST(o.placed_at AS DATE) + 5 AS returned_on, l.qty, l.qty * l.unit_price_cents AS refund_cents
FROM order_lines l JOIN orders o USING (order_id)
WHERE l.line_no <= 2 AND l.order_id % 17 = 0;

-- name: promos
CREATE TABLE promos AS
SELECT * FROM (VALUES (1, 'Spring'), (2, 'Loyalty'), (3, 'App only')) t(promo_id, promo_name);

-- name: order_promos
CREATE TABLE order_promos AS
SELECT order_id, 3 AS promo_id FROM orders WHERE order_id % 3 = 0
UNION ALL SELECT order_id, 2 FROM orders WHERE order_id % 5 = 0
UNION ALL SELECT order_id, 1 FROM orders WHERE order_id % 11 = 0;

-- name: macros
CREATE MACRO local_date(ts, tz) AS CAST(timezone(tz, ts AT TIME ZONE 'UTC') AS DATE);
