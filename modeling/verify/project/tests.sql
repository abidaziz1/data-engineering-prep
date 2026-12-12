-- name: grain
SELECT order_id, line_no, count(*) AS n FROM fact_sales GROUP BY order_id, line_no HAVING count(*) > 1;

-- name: null_keys
SELECT * FROM fact_sales
WHERE date_key IS NULL OR store_key IS NULL OR product_key IS NULL OR customer_key IS NULL;

-- name: orphan_store
SELECT f.* FROM fact_sales f LEFT JOIN dim_store d USING (store_key) WHERE d.store_key IS NULL;

-- name: orphan_product
SELECT f.* FROM fact_sales f LEFT JOIN dim_product d USING (product_key) WHERE d.product_key IS NULL;

-- name: orphan_customer
SELECT f.* FROM fact_sales f LEFT JOIN dim_customer d USING (customer_key) WHERE d.customer_key IS NULL;

-- name: orphan_date
SELECT f.* FROM fact_sales f LEFT JOIN dim_date d USING (date_key) WHERE d.date_key IS NULL;

-- name: reconcile_rows
SELECT (SELECT count(*) FROM fact_sales) AS in_fact, (SELECT count(*) FROM order_lines) AS in_source
WHERE (SELECT count(*) FROM fact_sales) <> (SELECT count(*) FROM order_lines);

-- name: reconcile_gross
SELECT (SELECT sum(gross_cents) FROM fact_sales) AS in_fact,
       (SELECT sum(qty * unit_price_cents) FROM order_lines) AS in_source
WHERE (SELECT sum(gross_cents) FROM fact_sales) <> (SELECT sum(qty * unit_price_cents) FROM order_lines);

-- name: net_adds_up
SELECT * FROM fact_sales WHERE gross_cents - discount_cents <> net_cents;

-- name: one_current
SELECT customer_id, count(*) FILTER (WHERE is_current) AS current_rows
FROM dim_customer_2
GROUP BY customer_id
HAVING count(*) FILTER (WHERE is_current) <> 1;

-- name: overlap
SELECT a.customer_id, a.valid_from AS a_from, b.valid_from AS b_from
FROM dim_customer_2 a
JOIN dim_customer_2 b ON a.customer_id = b.customer_id AND a.customer_key < b.customer_key
                     AND a.valid_from < b.valid_to AND b.valid_from < a.valid_to;

-- name: gap
SELECT customer_id, valid_to, next_from FROM (
  SELECT customer_id, valid_to,
         lead(valid_from) OVER (PARTITION BY customer_id ORDER BY valid_from) AS next_from
  FROM dim_customer_2)
WHERE next_from IS NOT NULL AND next_from <> valid_to;

-- name: revenue_by_category_inner
SELECT p.category, sum(f.gross_cents) AS gross_cents
FROM fact_sales f JOIN dim_product p USING (product_key)
GROUP BY 1 ORDER BY 1;

-- name: revenue_by_category_left
SELECT coalesce(p.category, 'no product') AS category, sum(f.gross_cents) AS gross_cents
FROM fact_sales f LEFT JOIN dim_product p USING (product_key)
GROUP BY 1 ORDER BY 1;
