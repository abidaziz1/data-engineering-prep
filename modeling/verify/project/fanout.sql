-- name: tiny
CREATE TABLE t_orders AS SELECT * FROM (VALUES
  (1001, 'Boston', 1500), (1002, 'Boston', 900), (1003, 'Austin', 700)) t(order_id, store, order_total_cents);
CREATE TABLE t_lines AS SELECT * FROM (VALUES
  (1001, 1, 'LAT', 500), (1001, 2, 'MUF', 400), (1001, 3, 'BEA', 600),
  (1002, 1, 'ESP', 900), (1003, 1, 'MUG', 300), (1003, 2, 'CRO', 400)) t(order_id, line_no, sku, amount_cents);

-- name: tiny_wrong
SELECT o.store, sum(o.order_total_cents) AS sales_cents
FROM t_orders o JOIN t_lines l ON l.order_id = o.order_id
GROUP BY o.store ORDER BY o.store;

-- name: tiny_right
SELECT o.store, sum(l.amount_cents) AS sales_cents
FROM t_orders o JOIN t_lines l ON l.order_id = o.order_id
GROUP BY o.store ORDER BY o.store;

-- name: wrong_total
SELECT sum(o.order_total_cents) FROM orders o JOIN order_lines l ON l.order_id = o.order_id;

-- name: right_total
SELECT sum(order_total_cents) FROM orders;

-- name: wrong_count
SELECT count(*) FROM orders o JOIN order_lines l ON l.order_id = o.order_id;

-- name: right_count
SELECT count(DISTINCT o.order_id) FROM orders o JOIN order_lines l ON l.order_id = o.order_id;

-- name: chasm_wrong
SELECT sum(l.qty * l.unit_price_cents) AS sales_cents, sum(r.refund_cents) AS refund_cents
FROM orders o
JOIN order_lines l ON l.order_id = o.order_id
LEFT JOIN returns r ON r.order_id = o.order_id;

-- name: chasm_right
WITH s AS (SELECT order_id, sum(qty * unit_price_cents) AS sales_cents FROM order_lines GROUP BY order_id),
     r AS (SELECT order_id, sum(refund_cents) AS refund_cents FROM returns GROUP BY order_id)
SELECT sum(s.sales_cents) AS sales_cents, sum(coalesce(r.refund_cents, 0)) AS refund_cents
FROM s LEFT JOIN r USING (order_id);

-- name: promo_wrong
SELECT p.promo_name, sum(o.order_total_cents) AS sales_cents
FROM order_promos op JOIN promos p USING (promo_id) JOIN orders o USING (order_id)
GROUP BY p.promo_name ORDER BY p.promo_name;

-- name: promo_bridge
CREATE TABLE bridge_order_promo AS
SELECT order_id, promo_id, 1.0 / count(*) OVER (PARTITION BY order_id) AS weight FROM order_promos;

-- name: promo_right
SELECT p.promo_name, round(sum(o.order_total_cents * b.weight)) AS sales_cents
FROM bridge_order_promo b JOIN promos p USING (promo_id) JOIN orders o USING (order_id)
GROUP BY p.promo_name ORDER BY p.promo_name;
