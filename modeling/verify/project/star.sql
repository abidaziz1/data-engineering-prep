-- name: dim_date
CREATE TABLE dim_date AS
SELECT CAST(strftime(d, '%Y%m%d') AS INTEGER) AS date_key, d AS date,
       year(d) AS year, month(d) AS month, strftime(d, '%Y-%m') AS year_month,
       dayname(d) AS weekday, isodow(d) IN (6, 7) AS is_weekend
FROM (SELECT CAST(x AS DATE) AS d
      FROM generate_series(DATE '2026-01-01', DATE '2026-04-10', INTERVAL 1 DAY) t(x));

-- name: dim_store
CREATE TABLE dim_store AS
SELECT row_number() OVER (ORDER BY store_id) AS store_key, store_id, city, region, tz FROM stores;

-- name: dim_product
CREATE TABLE dim_product AS
SELECT row_number() OVER (ORDER BY sku) AS product_key, sku, name, category FROM products;

-- name: dim_customer
CREATE TABLE dim_customer AS
SELECT 0 AS customer_key, NULL::INTEGER AS customer_id,
       'Guest checkout' AS name, 'n/a' AS city, 'n/a' AS tier
UNION ALL
SELECT row_number() OVER (ORDER BY customer_id), customer_id, name, city, tier FROM customers;

-- name: fact_sales
CREATE TABLE fact_sales AS
WITH base AS (
  SELECT l.order_id, l.line_no, o.order_total_cents, o.discount_cents,
         CAST(strftime(local_date(o.placed_at, s.tz), '%Y%m%d') AS INTEGER) AS date_key,
         s.store_key, p.product_key, COALESCE(c.customer_key, 0) AS customer_key,
         l.qty AS quantity, l.qty * l.unit_price_cents AS gross_cents,
         (o.discount_cents * l.qty * l.unit_price_cents) // o.order_total_cents AS share_cents
  FROM order_lines l
  JOIN orders o ON o.order_id = l.order_id
  JOIN dim_store s ON s.store_id = o.store_id
  JOIN dim_product p ON p.sku = l.sku
  LEFT JOIN dim_customer c ON c.customer_id = o.customer_id
), rest AS (
  SELECT order_id, any_value(discount_cents) - sum(share_cents) AS remainder FROM base GROUP BY order_id
)
SELECT b.order_id, b.line_no, b.date_key, b.store_key, b.product_key, b.customer_key,
       b.quantity, b.gross_cents,
       b.share_cents + CASE WHEN b.line_no = 1 THEN r.remainder ELSE 0 END AS discount_cents,
       b.gross_cents - b.share_cents - CASE WHEN b.line_no = 1 THEN r.remainder ELSE 0 END AS net_cents
FROM base b JOIN rest r USING (order_id);

-- name: sales_by_region_category
SELECT s.region, p.category, sum(f.gross_cents) AS gross_cents, count(DISTINCT f.order_id) AS orders
FROM fact_sales f JOIN dim_store s USING (store_key) JOIN dim_product p USING (product_key)
GROUP BY s.region, p.category ORDER BY s.region, p.category;

-- name: sales_by_region_category_source
SELECT s.region, p.category,
       sum(l.qty * l.unit_price_cents) AS gross_cents, count(DISTINCT o.order_id) AS orders
FROM order_lines l
JOIN orders o ON o.order_id = l.order_id
JOIN stores s ON s.store_id = o.store_id
JOIN products p ON p.sku = l.sku
GROUP BY s.region, p.category ORDER BY s.region, p.category;
