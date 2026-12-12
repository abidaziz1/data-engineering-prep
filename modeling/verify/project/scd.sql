-- name: dim_customer_1
CREATE TABLE dim_customer_1 AS SELECT customer_id, tier FROM customers;

-- name: dim_customer_2
CREATE TABLE dim_customer_2 AS
SELECT left(md5(customer_id || '|' || changed_on), 8) AS customer_key,
       customer_id, tier,
       changed_on AS valid_from,
       coalesce(lead(changed_on) OVER w, DATE '9999-12-31') AS valid_to,
       lead(changed_on) OVER w IS NULL AS is_current
FROM customer_tier_log
WINDOW w AS (PARTITION BY customer_id ORDER BY changed_on);

-- name: dim_customer_3
CREATE TABLE dim_customer_3 AS
SELECT customer_id, tier, coalesce(previous_tier, 'none') AS previous_tier FROM (
  SELECT customer_id, tier,
         lag(tier) OVER (PARTITION BY customer_id ORDER BY changed_on) AS previous_tier,
         row_number() OVER (PARTITION BY customer_id ORDER BY changed_on DESC) AS rn
  FROM customer_tier_log) WHERE rn = 1;

-- name: order_days
CREATE TABLE order_days AS
SELECT o.order_id, o.customer_id, local_date(o.placed_at, s.tz) AS order_date,
       sum(l.qty * l.unit_price_cents) AS gross_cents
FROM orders o
JOIN stores s USING (store_id)
JOIN order_lines l USING (order_id)
GROUP BY o.order_id, o.customer_id, local_date(o.placed_at, s.tz);

-- name: by_tier_1
SELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders
FROM order_days o LEFT JOIN dim_customer_1 d USING (customer_id)
GROUP BY 1 ORDER BY 1;

-- name: by_tier_2
SELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders
FROM order_days o
LEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id
                          AND o.order_date >= d.valid_from AND o.order_date < d.valid_to
GROUP BY 1 ORDER BY 1;

-- name: by_tier_2_asof
SELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders
FROM order_days o
ASOF LEFT JOIN dim_customer_2 d ON o.customer_id = d.customer_id AND o.order_date >= d.valid_from
GROUP BY 1 ORDER BY 1;

-- name: by_tier_2_inclusive
SELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders
FROM order_days o
LEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id
                          AND o.order_date BETWEEN d.valid_from AND d.valid_to
GROUP BY 1 ORDER BY 1;

-- name: by_tier_2_no_dates
SELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders
FROM order_days o LEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id
GROUP BY 1 ORDER BY 1;

-- name: close_and_insert
UPDATE dim_customer_2 SET valid_to = DATE '2026-04-01', is_current = false
WHERE customer_id = 17 AND is_current;
INSERT INTO dim_customer_2
VALUES (left(md5('17|2026-04-01'), 8), 17, 'silver', DATE '2026-04-01', DATE '9999-12-31', true);

-- name: key_build_unstable
CREATE TABLE keyed_unstable AS
SELECT row_number() OVER (ORDER BY customer_id, valid_from) AS customer_key,
       customer_id, valid_from
FROM dim_customer_2;
