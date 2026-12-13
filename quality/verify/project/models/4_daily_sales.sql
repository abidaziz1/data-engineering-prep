-- the sales of each store and day, completed orders only
CREATE OR REPLACE TABLE daily_sales AS
SELECT order_date, store_id, count(*) AS orders, sum(amount_cents) AS revenue_cents
FROM fct_orders
WHERE status = 'completed'
GROUP BY order_date, store_id;
