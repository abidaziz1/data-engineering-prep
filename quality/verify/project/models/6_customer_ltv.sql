-- the table behind the weekly marketing email
CREATE OR REPLACE TABLE customer_ltv AS
SELECT customer_id, count(*) AS orders, sum(amount_cents) AS lifetime_cents, min(order_date) AS first_order_date
FROM stg_orders
WHERE status = 'completed' AND customer_id IS NOT NULL
GROUP BY customer_id;
