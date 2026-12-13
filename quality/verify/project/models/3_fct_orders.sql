-- an order next to its payment, and the cents that are not paid
CREATE OR REPLACE TABLE fct_orders AS
SELECT o.order_id, o.store_id, o.order_date, o.status, o.amount_cents, p.paid_cents, o.amount_cents - coalesce(p.paid_cents, 0) AS unpaid_cents
FROM stg_orders o
LEFT JOIN stg_payments p USING (order_id);
