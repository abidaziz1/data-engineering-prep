-- one row for each order: the first copy that arrived, with the status in lower case and the day of the order
CREATE OR REPLACE TABLE stg_orders AS
SELECT order_id, customer_id, store_id, lower(trim(status)) AS status, placed_at, CAST(placed_at AS DATE) AS order_date, amount_cents
FROM raw_orders
QUALIFY row_number() OVER (PARTITION BY order_id ORDER BY loaded_at) = 1;
