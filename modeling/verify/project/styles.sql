-- name: hub_customer
CREATE TABLE hub_customer AS
SELECT md5(CAST(customer_id AS VARCHAR)) AS customer_hk, customer_id,
       TIMESTAMP '2026-01-01 00:00:00' AS load_dts, 'crm' AS record_source
FROM (SELECT DISTINCT customer_id FROM customer_tier_log);

-- name: hub_order
CREATE TABLE hub_order AS
SELECT md5(CAST(order_id AS VARCHAR)) AS order_hk, order_id,
       placed_at AS load_dts, 'pos' AS record_source
FROM orders;

-- name: link_order_customer
CREATE TABLE link_order_customer AS
SELECT md5(order_id || '|' || customer_id) AS link_hk,
       md5(CAST(order_id AS VARCHAR)) AS order_hk,
       md5(CAST(customer_id AS VARCHAR)) AS customer_hk,
       placed_at AS load_dts, 'pos' AS record_source
FROM orders WHERE customer_id IS NOT NULL;

-- name: sat_customer_tier
CREATE TABLE sat_customer_tier AS
SELECT md5(CAST(customer_id AS VARCHAR)) AS customer_hk, changed_on AS effective_from,
       CAST(changed_on AS TIMESTAMP) AS load_dts,
       tier, md5(tier) AS hash_diff, 'crm' AS record_source
FROM customer_tier_log;

-- name: sat_order
CREATE TABLE sat_order AS
SELECT md5(CAST(o.order_id AS VARCHAR)) AS order_hk, o.placed_at AS load_dts,
       local_date(o.placed_at, s.tz) AS order_date,
       o.store_id, o.channel, o.order_total_cents, o.discount_cents, 'pos' AS record_source
FROM orders o JOIN stores s USING (store_id);

-- name: vault_by_tier
SELECT coalesce(t.tier, 'unknown') AS tier, sum(so.order_total_cents) AS gross_cents, count(*) AS orders
FROM hub_order ho
JOIN sat_order so ON so.order_hk = ho.order_hk
LEFT JOIN link_order_customer l ON l.order_hk = ho.order_hk
ASOF LEFT JOIN sat_customer_tier t ON t.customer_hk = l.customer_hk AND so.order_date >= t.effective_from
GROUP BY 1 ORDER BY 1;

-- name: star_by_tier
SELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders
FROM order_days o
LEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id
                          AND o.order_date >= d.valid_from AND o.order_date < d.valid_to
GROUP BY 1 ORDER BY 1;

-- name: obt_sales
CREATE TABLE obt_sales AS
SELECT f.order_id, f.line_no, d.date, d.year_month, d.weekday,
       s.store_id, s.city, s.region, p.sku, p.name AS product, p.category,
       c.customer_id, c.name AS customer, c.tier,
       f.quantity, f.gross_cents, f.discount_cents, f.net_cents
FROM fact_sales f
JOIN dim_date d USING (date_key)
JOIN dim_store s USING (store_key)
JOIN dim_product p USING (product_key)
JOIN dim_customer c USING (customer_key);
